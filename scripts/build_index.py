#!/usr/bin/env python3
"""Build the site's two index files from all content in the repo.

search_index.json  everything the search page can find: one item per person,
                   place, object, abbreviation, session and media file, and
                   one per stretch of a shared transcription.
link_index.json    the words that become links in running text, each with the
                   address of the entry it points to. autolink.js reads it.

Both files are made at each publish, and git ignores them.

How a word becomes a link
-------------------------
Every person, place, object and abbreviation that has its own entry is a link
target. The words that point to it are:

  * its name. For a person that also means the name without the nickname, the
    nickname with the surname, and the surname alone ("Charles "Chuck" Brody",
    "Charles Brody", "Chuck Brody", "Brody"). For an entry on Steder, Genstande
    or Alfabetsuppe it is the heading without a bracket at the end
    ("Bureau of Indian Affairs (BIA)" gives "Bureau of Indian Affairs");
  * for an abbreviation, also the full name in bold at the start of its text;
  * any extra words listed for it: the "aliases" column in the persongalleri
    file, or a line  <!-- aliases: one; two; three -->  under an entry's
    heading. Separate them with semicolons.

A heading that is too ordinary a word to be a link ("Hovedkvarteret", "Radio")
gets the line  <!-- heading-link: off -->  and is then reached only through
its aliases.

Matching is exact, capital letters included. When two entries claim the same
word, a listed alias beats an automatic one, and after that a person beats a
place, a place beats an object, and an object beats an abbreviation. A word
that is still claimed twice is dropped, with a warning.
"""
import csv
import json
import os
import re
from urllib.parse import quote

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Tags that stand for a case, with the case's name on the site. A search for
# the name or the number ("sag 01") then finds everything that carries the
# tag. Add a line here when a new case begins.
TAG_NAMES = {
    '#beeline_highway_case': 'Sag 01 - Beeline Highway-drabssagen',
}

def parse_frontmatter(text):
    match = re.match(r'^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?', text)
    if not match:
        return {}, text
    meta = {}
    for line in match.group(1).splitlines():
        i = line.find(':')
        if i > 0:
            meta[line[:i].strip()] = line[i + 1:].strip()
    return meta, text[match.end():].strip()


def parse_tags(tag_str):
    if not tag_str:
        return []
    tags = []
    for t in tag_str.split(','):
        t = t.strip()
        if not t:
            continue
        if not t.startswith('#'):
            t = '#' + t
        tags.append(t.lower())
    return tags


def parse_session_filename(name):
    m = re.match(r'^(\d+)_session_log_(\d{4})-(\d{2})-(\d{2})\.md$', name)
    if not m:
        return name.replace('.md', '')
    return f"Session {int(m.group(1)):02d} ({m.group(2)}-{m.group(3)}-{m.group(4)})"


def session_number(name):
    """ "01_session_log_2026-11-28.md" and "01_3_faelles.md" -> "01". """
    m = re.match(r'^(\d+)_', name)
    return f'{int(m.group(1)):02d}' if m else ''


def name_to_id(name):
    slug = re.sub(r'[^a-z0-9\s]', '', name.lower())
    slug = re.sub(r'\s+', '-', slug.strip())
    return slug


def split_tags_line(line):
    """The contents of a control comment such as <!-- tags: #a, #b -->."""
    m = re.match(r'^<!--\s*([a-z-]+):\s*(.*?)\s*-->$', line.strip())
    return (m.group(1), m.group(2)) if m else (None, None)


def split_aliases(text):
    return [a.strip() for a in (text or '').split(';') if a.strip()]


# ── Link words ───────────────────────────────────────────────────────────────
# claims[word] = list of (rank, url). The lowest rank wins the word.
TYPE_RANK = {'character': 0, 'location': 1, 'object': 2, 'agency': 3}
claims = {}


def claim(word, url, item_type, listed):
    word = ' '.join(word.split())
    if len(word) < 2:
        return
    rank = TYPE_RANK[item_type] + (0 if listed else 10)
    claims.setdefault(word, []).append((rank, url))


def person_words(name):
    """The automatic forms of a person's name."""
    words = [name]
    nick = re.search(r'"([^"]+)"', name)
    plain = ' '.join(re.sub(r'"[^"]+"', ' ', name).split())
    parts = plain.split()
    words.append(plain)
    words.append(' '.join(p for p in parts if not re.fullmatch(r'[A-Z]\.', p)))
    if len(parts) > 1:
        if nick:
            words.append(nick.group(1) + ' ' + parts[-1])
        words.append(parts[-1])
    seen, out = set(), []
    for w in words:
        if w and w not in seen:
            seen.add(w)
            out.append(w)
    return out


def read_text(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def read_ignore(folder):
    path = os.path.join(folder, '.mediaignore')
    ignored = {'.gitkeep', '.mediaignore', 'metadata.csv'}
    if os.path.exists(path):
        for line in read_text(path).splitlines():
            line = line.strip()
            if line and not line.startswith('#'):
                ignored.add(line)
    return ignored


def read_meta_csv(folder):
    path = os.path.join(folder, 'metadata.csv')
    if not os.path.exists(path):
        return {}
    meta_map = {}
    with open(path, encoding='utf-8') as f:
        for row in csv.DictReader(f):
            fname = row.get('filename', '').strip()
            if fname:
                meta_map[fname] = row
    return meta_map


items = []
all_tags = set()


# ── Session logs ────────────────────────────────────────────────────────────
session_dir = os.path.join(REPO_ROOT, 'assets', 'session_logs')
if os.path.isdir(session_dir):
    for fname in sorted(os.listdir(session_dir)):
        if not fname.endswith('.md'):
            continue
        meta, body = parse_frontmatter(read_text(os.path.join(session_dir, fname)))
        tags = parse_tags(meta.get('tags', ''))
        all_tags.update(tags)
        # [[01:15:15]] in a summary is a link into the transcription, not text.
        body = re.sub(r'\s*\[\[[^\[\]]*\d{1,2}:\d{2}:\d{2}\]\]', '', body)
        number = session_number(fname)
        items.append({
            'type': 'session',
            'title': parse_session_filename(fname),
            'name': meta.get('title', ''),
            'url': f'session-logs.html?session={number}&view=referat' if number
                   else 'session-logs.html',
            'new_tab': True,
            'body': body,
            'tags': tags,
        })


# ── Transcriptions ───────────────────────────────────────────────────────────
# Only a transcription that both players read is searched: its header says
# "shared: yes". A player's own transcription is left out, since a hit would
# point the other player at it.
#
# A transcription is far too long to be one search result. It is cut into
# stretches of a few turns each, about TRANSCRIPT_WORDS words, and each
# stretch is a result that opens the transcription at its first turn.
TRANSCRIPT_WORDS = 150
TURN = re.compile(r'^\*\*\[(\d{1,2}:\d{2}:\d{2})\] ([^*\n]+?):\*\*[ \t]*', re.M)

transcript_dir = os.path.join(session_dir, 'transcripts')
if os.path.isdir(transcript_dir):
    for fname in sorted(os.listdir(transcript_dir)):
        number = session_number(fname)
        if not fname.endswith('.md') or not number:
            continue
        meta, body = parse_frontmatter(read_text(os.path.join(transcript_dir, fname)))
        if meta.get('shared', '').lower() not in ('yes', 'ja'):
            continue
        part = re.sub(r'^\d+_(\d+_)?', '', fname[:-3]).lower()

        marks = list(TURN.finditer(body))
        turns = []
        for i, m in enumerate(marks):
            end = marks[i + 1].start() if i + 1 < len(marks) else len(body)
            said = ' '.join(body[m.end():end].replace('*', '').split())
            turns.append((m.group(1), m.group(2).strip() + ': ' + said))

        stretch, start, words = [], None, 0
        for i, (time, text) in enumerate(turns):
            if start is None:
                start = time
            stretch.append(text)
            words += len(text.split())
            if words >= TRANSCRIPT_WORDS or i == len(turns) - 1:
                items.append({
                    'type': 'transcript',
                    'title': f'Session {number}, {start}',
                    'url': f'session-logs.html?session={number}&view=transkription&part={part}&t={start}',
                    'new_tab': True,
                    'body': ' '.join(stretch),
                    'tags': [],
                })
                stretch, start, words = [], None, 0


# ── Dramatis personae ────────────────────────────────────────────────────────
csv_path = os.path.join(REPO_ROOT, 'assets', 'dramatis_personae', 'dramatis_personae.csv')
if os.path.exists(csv_path):
    with open(csv_path, encoding='utf-8') as f:
        for row in csv.DictReader(f):
            tags = parse_tags(row.get('tag', ''))
            all_tags.update(tags)
            age = row.get('age', '').strip()
            title_part = row.get('title', '').strip()
            heading = row.get('name', '').strip()
            if age:
                heading += f' ({age})'
            if title_part:
                heading += f', {title_part}'
            name = row.get('name', '').strip()
            slug = name_to_id(name)
            url = 'dramatis-personae.html#' + slug
            auto = person_words(name)
            listed = split_aliases(row.get('aliases', ''))
            for w in auto:
                claim(w, url, 'character', False)
            for w in listed:
                claim(w, url, 'character', True)
            items.append({
                'type': 'character',
                'title': heading,
                'name': name,
                'group': row.get('group', '').strip(),
                'url': url,
                'new_tab': True,
                'body': title_part + '. ' + row.get('description', '').strip(),
                'tags': tags,
                'aliases': auto[1:] + listed,
            })


# ── Media folders ────────────────────────────────────────────────────────────
IMAGE_TYPES = ('.jpg', '.jpeg', '.png', '.gif', '.webp')


def scan_folder(folder, page_url, view_root=None, picture_page=False):
    """One search result per file.

    view_root: the folder of a page that shows its files itself (Kort,
    Diverse, Handouts). A picture or a PDF there leads to the page's view,
    page.html?file=<path inside view_root>.
    picture_page: the folder's pictures stand in the text of page_url
    (Genstande), which shows a picture at page.html?picture=<path in the site>.

    Such a result opens in the same tab, like a click on the page itself;
    "Tilbage" there returns to the search. Any other file leads to the file
    itself, in a new tab."""
    if not os.path.isdir(folder):
        return
    ignored = read_ignore(folder)
    meta_map = read_meta_csv(folder)

    all_names = [n for n in os.listdir(folder) if n not in ignored and not n.startswith('.')]
    subdirs = [n for n in all_names if os.path.isdir(os.path.join(folder, n))]
    files = [n for n in all_names if os.path.isfile(os.path.join(folder, n))]

    standalone_md = [n for n in files if n.endswith('.md')]
    media_files = [n for n in files if not n.endswith('.md')]

    # Standalone .md files — link to the containing page (rendered inline there)
    for fname in sorted(standalone_md):
        row = meta_map.get(fname, {})
        tags = parse_tags(row.get('tags', ''))
        all_tags.update(tags)
        _, body = parse_frontmatter(read_text(os.path.join(folder, fname)))
        items.append({
            'type': 'media',
            'title': row.get('caption', fname[:-3]),
            'url': page_url,
            'new_tab': False,
            'body': body,
            'tags': tags,
        })

    # Media files — link directly to the file so it opens like clicking on it
    for fname in sorted(media_files):
        row = meta_map.get(fname, {})
        tags = parse_tags(row.get('tags', ''))
        all_tags.update(tags)
        rel = os.path.relpath(os.path.join(folder, fname), REPO_ROOT).replace(os.sep, '/')
        url = quote(rel, safe='/')
        new_tab = True
        if view_root and fname.lower().endswith(IMAGE_TYPES + ('.pdf',)):
            inside = os.path.relpath(os.path.join(folder, fname), view_root).replace(os.sep, '/')
            url = page_url + '?file=' + quote(inside, safe='/')
            new_tab = False
        elif picture_page and fname.lower().endswith(IMAGE_TYPES):
            url = page_url + '?picture=' + quote(rel, safe='/')
            new_tab = False
        items.append({
            'type': 'media',
            'title': row.get('caption', fname),
            'url': url,
            'new_tab': new_tab,
            'body': row.get('notes', ''),
            'tags': tags,
        })

    for d in sorted(subdirs):
        scan_folder(os.path.join(folder, d), page_url, view_root, picture_page)


def media_folder(name):
    return os.path.join(REPO_ROOT, 'assets', name)


scan_folder(media_folder('handouts'), 'handouts.html', media_folder('handouts'))
scan_folder(media_folder('maps'), 'maps.html', media_folder('maps'))
scan_folder(media_folder('locations'), 'locations.html')
scan_folder(media_folder('objects'), 'objects.html', picture_page=True)
scan_folder(media_folder('miscellaneous'), 'miscellaneous.html', media_folder('miscellaneous'))


# ── Steder, Genstande and Alfabetsuppe (one Markdown file each) ──────────────
def scan_entry_page(md_rel, page_url, item_type):
    """One search result per entry. An entry starts at a "### " heading."""
    path = os.path.join(REPO_ROOT, md_rel)
    if not os.path.exists(path):
        return
    current = None

    def finish():
        if not current:
            return
        title = current['title']
        url = page_url + '#' + name_to_id(title)
        raw = '\n'.join(current['lines'])
        text = ' '.join(re.sub(r'<[^>]+>', ' ', raw).split())

        auto = []
        if current['heading_link']:
            auto.append(re.sub(r'\s*\([^)]*\)\s*$', '', title))
        if item_type == 'agency':
            # The full name stands in bold at the start of the entry's text.
            m = re.match(r'\*\*(.+?)\*\*', text)
            if m:
                auto.append(m.group(1).strip().rstrip('.'))
        for w in auto:
            claim(w, url, item_type, False)
        for w in current['aliases']:
            claim(w, url, item_type, True)

        all_tags.update(current['tags'])
        items.append({
            'type': item_type,
            'title': title + ' (' + current['category'] + ')',
            'name': title,
            'group': current['category'],
            'url': url,
            'new_tab': True,
            'body': (current['category'] + '. ' + text.replace('**', '')).strip(),
            'tags': current['tags'],
            'aliases': [w for w in auto + current['aliases'] if w != title],
        })

    category = ''
    for line in read_text(path).splitlines():
        if line.startswith('## '):
            finish()
            current = None
            category = line[3:].strip()
        elif line.startswith('### '):
            finish()
            current = {'title': line[4:].strip(), 'category': category, 'lines': [],
                       'tags': [], 'aliases': [], 'heading_link': True}
        elif current is not None:
            key, value = split_tags_line(line)
            if key == 'tags':
                current['tags'] = parse_tags(value)
            elif key == 'aliases':
                current['aliases'] = split_aliases(value)
            elif key == 'heading-link':
                current['heading_link'] = value.strip().lower() not in ('off', 'no', 'nej')
            else:
                current['lines'].append(line)
    finish()


scan_entry_page('content/steder.md', 'locations.html', 'location')
scan_entry_page('content/genstande.md', 'objects.html', 'object')
scan_entry_page('content/alfabetsuppe.md', 'alfabetsuppe.html', 'agency')


# ── Settle who owns each link word ───────────────────────────────────────────
links = {}
for word, owners in claims.items():
    best = min(rank for rank, _ in owners)
    urls = sorted({url for rank, url in owners if rank == best})
    if len(urls) == 1:
        links[word] = urls[0]
    else:
        print(f'WARNING: "{word}" could link to {", ".join(urls)}. It is not made a link.')

# Longest first, so that "Fort McDowell-kasinoet" is tried before "Fort McDowell".
link_list = sorted(links.items(), key=lambda kv: (-len(kv[0]), kv[0]))

# The same rule as autolink.js uses: the word must not be glued to other
# letters, but it may carry a genitive ending ("Brodys", "Jones'").
if link_list:
    matcher = re.compile(
        r'(?<![\w])(' + '|'.join(re.escape(w) for w, _ in link_list) + r")(?=(?:'s|’s|s|'|’)?(?![\w]))")
else:
    matcher = None

# For each item, the entries its text mentions. The search page uses this to
# show everything that mentions a person, place or object.
for item in items:
    refs = []
    if matcher:
        plain = re.sub(r'<[^>]+>', ' ', item.get('body', ''))
        for m in matcher.finditer(plain):
            url = links[m.group(1)]
            if url != item['url'] and url not in refs:
                refs.append(url)
    item['refs'] = refs


# ── Write output ─────────────────────────────────────────────────────────────
index = {
    'items': items,
    'tags': sorted(all_tags),
    'tag_names': TAG_NAMES,
}

out_path = os.path.join(REPO_ROOT, 'search_index.json')
with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(index, f, ensure_ascii=False, separators=(',', ':'))

link_path = os.path.join(REPO_ROOT, 'link_index.json')
with open(link_path, 'w', encoding='utf-8') as f:
    json.dump({'links': [[w, u] for w, u in link_list]}, f, ensure_ascii=False, separators=(',', ':'))

print(f'Built index: {len(items)} items, {len(all_tags)} unique tags -> {out_path}')
print(f'Built links: {len(link_list)} link words -> {link_path}')
