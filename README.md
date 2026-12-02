# Phoenix FBI - Violent Crime Squad

Campaign website for a tabletop RPG campaign.

The site's own text is in Danish. The sourcebooks and the handouts are in English.

**URL:** https://medesen.github.io/delta-green-phoenix-fbi/

## Where things open

Everything on the site opens in the same window, search results included. A picture, a map, a PDF, a summary or a transcription is shown on its page in place of the list or the text, with "← Tilbage" above it, and "Tilbage" returns to the place the reader left (or to the search, if the reader came from there). How pictures and PDFs are shown is in `viewer.js`, which most pages load.

Three things open a new tab or window: a link to another website, the investigation board (menu item "Efterforskningsgraf"), and "Åbn PDF'en" above a PDF.

## Editing content

All page content lives in the `content/` folder as plain markdown files. To edit a page, go to that file on GitHub and click the pencil icon. Changes go live within ~30 seconds.

## Dramatis Personae

Everyone on the Dramatis Personae page comes from one file: `assets/dramatis_personae/dramatis_personae.csv`. Each row is one person.

- `group` decides which fold-out the person appears under. A new group name creates a new fold-out. The fold-outs appear in the order their names first occur in the file.
- `age` can be a number, a phrase such as `early 30s`, or empty.
- `portrait` is optional. It is the path to a picture in `assets/portraits/`, for example `assets/portraits/troy-hendricks.jpg`. Upright pictures (3:4) fit best. A click on a portrait shows it large on the page, with the person's name as heading.
- A description that contains a comma must be wrapped in double quotes.
- `tag` holds the person's tags, separated by commas (see "Tags and search" below).
- `aliases` holds extra words that should link to this person, separated by semicolons (see "Links in the text" below). It is usually empty.

## Session logs

Each session is one Markdown file in `assets/session_logs/`. The Sessions page shows every `.md` file it finds there as a fold-out, with two items inside: "Referat", which opens the summary, and "Transkription", which opens the session's transcriptions.

Both open on the Sessions page itself, in place of the list, with "← Tilbage" above the text. "Tilbage" goes one step back: to the list, or to the summary when the transcription was opened from a link in it. It returns to the place the reader was at. The address says what is shown, so a view can be linked to: `session-logs.html?session=01&view=referat` and `session-logs.html?session=01&view=transkription`. The two older addresses, `session-log.html` and `session-transcripts.html`, only send the reader on to these.

- The file name sets the name on the fold-out: `01_session_log_2026-11-28.md` is shown as "Session 01 (2026-11-28)".
- The file starts with a short header block between two `---` lines. `title` becomes the heading of the page. `tags` are what the search box finds, for example `#session_1`.
- Pictures used in a log go in `assets/session_logs/images/`. Portraits are shared with the Dramatis Personae page and stay in `assets/portraits/`.
- A picture is written as an HTML tag, with `class="log-portrait"` for a small portrait or `class="log-map"` for a full-width map. Tables and quoted speech (lines starting with `>`) are styled automatically.
- A picture in a summary opens large on the Sessions page with "← Tilbage til referatet" (`session-logs.html?session=01&view=billede&picture=...`). Its heading is the image's `alt` text. A picture that is not already a link (a portrait) is made one when the summary is shown, so nothing needs writing into the file.
- A paragraph can point to the place in the transcription where it happens. Write the time of the turn, as it stands in the transcription, in double square brackets at the end of the paragraph: `[[01:15:15]]`. It is shown as a small arrow (↗) that opens the shared transcription at that turn. Keep it to one arrow for each paragraph, so that the text stays easy to read. The arrows lead only to the shared transcription (GM, 2 December 2026): a paragraph that happens only in one player's solo scene gets none. (The page can still read `[[Sean 00:10:39]]`, which opens that player's own transcription, but the shared summary must not use it.)

### Transcriptions

A session's transcriptions are Markdown files in `assets/session_logs/transcripts/`. A file belongs to a session when its name starts with the session's number and an underscore: `01_1_sean-doyle.md`, `01_2_roberta-benally.md` and `01_3_faelles.md` all belong to session 01. They are shown in the order of their names, each as a fold-out that starts closed. A session with one transcription shows it open. "Transkription" only appears on the Sessions page when the session has at least one file.

- Each file starts with a header block between two `---` lines: `title` is the name on the fold-out, and `note` is one line shown above the text. The transcription that both players read also has the line `shared: yes`. It is the one a time link without a name leads to, and the one the search covers.
- Each turn at the table starts with a line such as `**[00:47:53] GM:** ...`. The page draws the time small and grey.
- A session can have one transcription for each player, covering scenes that player had alone, and one for both. The players know to read only their own and the shared one.
- The site is public, so the transcriptions on it name no real people. The players' first names are replaced (the speaker becomes the character, "Sean" or "Roberta"; other mentions become "Seans spiller" or "Robertas spiller"), other real people named at the table are masked ("Tobias" is always "T..ias"), and private asides are replaced by a marker. All of this is done by `transcripts_to_site.py` in the campaign skill; the GM's own transcripts are never changed.
- The shared transcription is searched. A player's own transcription is not, because a hit would point the other player at it.

## Steder, Genstande and Alfabetsuppe

Each of these three pages is one Markdown file: `content/steder.md`, `content/genstande.md` and `content/alfabetsuppe.md`.

- A line starting with `## ` is a category. Each category is shown as a fold-out, in the order they stand in the file.
- A line starting with `### ` is one entry. Its text runs until the next heading.
- The line `<!-- tags: #one, #two -->` under an entry's heading gives the entry its tags. They are shown as a row of small links at the bottom of the entry.
- The line `<!-- aliases: one; two -->` lists extra words that should link to this entry, and `<!-- heading-link: off -->` stops the heading itself from being a link word (see "Links in the text" below). Neither is shown on the page.
- A case gets its own numbered category on both pages, for example `## Sag 01 - Beeline Highway-drabssagen`.
- A picture is written as an HTML tag, with `class="entry-picture"` for a small picture beside the text or `class="entry-map"` for a full-width map.
- A picture that should open large is a link around the image, `<a href="assets/objects/nikon-fm2.jpg"><img ...></a>`. On Genstande and Steder a click shows it on the page itself, with "← Tilbage" (`Viewer.initPictureView` in `viewer.js`). Its heading and the notes under it come from the folder's `metadata.csv`, or else the image's `alt` text is the heading. Alfabetsuppe has no pictures and does not load the view; add the same line as in `objects.html` if it gets one.
- A link to another website opens in a new tab. A link within the site opens in the same one.

## Links in the text

Every person, place, object and abbreviation that has its own entry is a link target. Wherever its name stands in a text on the site, the name becomes a link to the entry. This happens by itself when the page is shown: nothing is written into the texts. It covers the Forside, the Persongalleri, Steder, Genstande, Alfabetsuppe and the session summaries.

The words that lead to an entry:

- **A person:** the name as written, the name without the nickname, the nickname with the surname, and the surname alone. `Charles "Chuck" Brody` is reached by "Charles Brody", "Chuck Brody" and "Brody". A first name alone only works if it is listed in the `aliases` column ("Sean", "Roberta", "Trina").
- **An entry on Steder or Genstande:** its heading, without a bracket at the end. "Bureau of Indian Affairs (BIA)" is reached by "Bureau of Indian Affairs".
- **An abbreviation on Alfabetsuppe:** the abbreviation, and the full name in bold at the start of its text.
- **Extra words:** whatever is listed under `aliases`, separated by semicolons.

Rules worth knowing:

- Matching is exact, capital letters included. "det føderale domhus" and "Det føderale domhus" are two words, so list both if both occur.
- A genitive ending is allowed and stays outside the link: "Brodys", "Jones'".
- An abbreviation always leads to the Alfabetsuppe ("BIA", "MCSO"). The name written out leads to the entry under Steder, if there is one.
- A heading that is too ordinary a word gets `<!-- heading-link: off -->`. "Hovedkvarteret", "Radio" and "Colorado River" (which is also a river) have it.
- When two entries claim the same word, a listed alias beats an automatic one, and after that a person beats a place, a place beats an object, and an object beats an abbreviation. A word still claimed twice is dropped, and the build prints a warning.
- Two people with the same surname: the surname alone then links to neither. List it under `aliases` for the one it should mean.

The list of link words is built by `scripts/build_index.py` into `link_index.json` at each publish. `autolink.js` reads it. To make only the first mention in each entry a link, set `FIRST_MENTION_ONLY` to `true` at the top of `autolink.js`.

## Tags and search

A tag is a lower-case English word with `#` in front and underscores for spaces. Tags are shown under each person, entry and session, and a click on one lists everything that carries it. The search box does the same, and also finds names and text.

The tags in use, by kind:

| Kind | Examples | Goes on |
|---|---|---|
| A person | `#brody`, `#phillips`, `#lenora` (the surname, or the only name) | the person, each session they appear in, and objects that are theirs |
| A case | `#beeline_highway_case` | everyone and everything tied to the case, and its sessions |
| A session | `#session_1` | the session, and everyone and everything that first came up or appeared in it |
| An organisation | `#fbi`, `#violent_crime_squad`, `#front_office`, `#evidence_response_team`, `#swat`, `#fort_mcdowell_pd`, `#bia`, `#mcso`, `#medical_examiner`, `#phoenix_pd`, `#dps`, `#usao`, `#doj`, `#treasury`, `#dod` | its people, its places, its equipment and its abbreviation |
| A place | `#fort_mcdowell`, `#fountain_hills`, `#san_carlos`, `#maricopa_county`, `#arizona`, `#reservation` | the place, and people and things that belong there |
| A role | `#victim`, `#witness`, `#next_of_kin`, `#support_staff` | people |
| A kind of thing | `#equipment`, `#weapon`, `#vehicle`, `#evidence`, `#crime_scene`, `#crime_lab`, `#court`, `#prosecutor` | objects and places |

Conventions:

- The two agents are in every session and every case, so they carry neither session tags nor case tags.
- A case tag also answers to the case's Danish name, so a search for "sag 01" finds everything tagged `#beeline_highway_case`. That link between tag and name is the table `TAG_NAMES` at the top of `scripts/build_index.py`. Add a line there when a new case begins.

How a search works:

1. Entries whose name is the word searched for come first.
2. Then entries that carry it as a tag, or stand in a group or category of that name.
3. Then texts that mention it, marked "nævnt i teksten". A search for a person, place or object also finds the texts that mention it under another form of its name: "Chuck Brody" finds the session where he is called "Brody".
4. Last, under "Transkription", the places in a shared transcription where the word is said. A transcription is too long to be one result, so the index holds it in stretches of a few turns (about 150 words). Each result shows the words around the hit and opens the transcription at that stretch, with the word marked. The first five are listed, and the rest wait in a fold-out.

Every result opens in the same window. A page reached from the results has a bar at the top, "← Tilbage til søgningen", which stays in view and leads back to them (`search.js`). A page that shows its own "Tilbage" bar (a picture, a PDF, a summary, a transcription) hides that bar while its own is shown, and its own then reads "← Tilbage til søgningen". A page that scrolls to an entry leaves room for the bar.

A word starting with `#` must be a whole tag. Several tags narrow the search: `#crime_scene #evidence` finds what carries both. While you type, the box suggests entries (a click opens the entry) and tags (a click searches for the tag).

## Efterforskningsgraf (the investigation board)

The board is the small app in `investigation/`. What players see when they open it is `assets/graph/graph.json`.

- Each node has a name, a type (person, sted, handout, genstand or organisation), a note, and optionally a link to its entry on the website. Right-click a node and choose "Åbn på hjemmesiden" to follow the link. If the website is open in a tab, that tab shows the entry and comes to the front; if not, a new tab opens. This works because every page of the website names its tab `phoenix-fbi-site` (top of `search.js`) and the board asks for a tab of that name. A browser only finds a tab by name when the two tabs are related, which they are when the board was opened from the website's menu: that link has `rel="opener"` on every page. A board opened on its own opens one website tab at the first click and reuses it after that.
- Each case has its own area of the canvas, so that cases stay apart as the graph grows. Case 01 is centred on the point 0,0. Its nodes have ids that begin with `sag01-`. Put the next case well away from it, for example 2,500 units to the right.
- The players' "Gem kladde" writes `assets/graph/graph_draft.json`. The GM's "Udgiv som officiel version" copies that draft over `graph.json`. Both go through the Cloudflare Worker (`cloudflare/worker.js`), which commits to this repository.
- The Worker as deployed in May 2026 turns æ, ø and å into gibberish when it reads a saved file back ("grå" arrives as "grÃ¥"). The board repairs such text itself when it loads a graph (`repairGraph` in `investigation/app.js`), so the letters can be used freely. `cloudflare/worker.js` also has a fix at the source, which takes effect if that file is pasted into the Worker in the Cloudflare dashboard and deployed (see `cloudflare/DEPLOY.md`, step 2). That is optional. `graph.json` is written with `\u` escapes, which every version reads correctly.

## Sourcebooks

The Sourcebooks page is a list written by hand in `sourcebooks.html`, in categories. Each line links to a PDF in `assets/sourcebooks/`; the comment at the end of the list says how to add one.

A click on a book shows it on the same page, in place of the list, with "← Tilbage" above it. The address names the book: `sourcebooks.html?book=Forensics_for_FBI_Agents.pdf`. Only a book on the list can be opened this way, and its title is the text of its link.

- On a computer the PDF sits in a frame, so the browser's own PDF reader gives page numbers, zoom and search. It starts at the width of the page. A link above the frame, "Åbn PDF'en", opens the book on its own in a new window, for printing or saving. (The PDF view is `Viewer.showPdf` in `viewer.js`; Diverse and Handouts use it too.)
- A telephone or tablet mostly cannot show a PDF inside a page, so there the view shows a button, "Åbn PDF'en", in place of the frame.

## Adding files (handouts, maps, images)

Drop files into the appropriate subfolder under `assets/` and give each one a row in that folder's `metadata.csv` (`filename`, `caption`, `tags`, `notes`). The publish fails if a file has no row.

A folder inside one of these folders is shown as a fold-out with the folder's name, closed at first, and its files are listed inside it when it is opened. It needs its own `metadata.csv`. The maps, for example, are all in `assets/maps/Arizona/`, so the Kort page shows one fold-out, "Arizona". A Markdown file in a folder is written out in full above the fold-outs: `assets/miscellaneous/reference_links.md` is the list of links on the Diverse page.

On Kort, Diverse and Handouts a click on a picture or a PDF shows it on the page itself, in place of the list, with "← Tilbage" above it. A PDF is shown as on Sourcebooks. The picture first fits the window; a click shows it at full size around the spot clicked, the mouse drags it about, and a click fits it again. Its caption is the heading and its notes stand under it. The address names the picture, `maps.html?file=Arizona/Arizona_map.jpg`, so a picture can be linked to, and the search leads there too. The view fetches the picture from the site itself: GitHub's file server hands a very large file to the browser as a download. A sound file plays in the list. The view is switched on for a page in its call to `initMediaSection` (see the top of `media-loader.js`); such a page must load `viewer.js` before `media-loader.js`.

A very large picture, such as a detailed map, should not be loaded just to draw its small thumbnail in the list. Make a small copy of it, put the copy's file name in the optional `thumb` column of `metadata.csv`, and list the copy in the folder's `.mediaignore` file so that it is not shown as an entry of its own. The map view on Kort also shows the small copy at once, while the large picture loads. `assets/maps/Arizona/` has an example.
