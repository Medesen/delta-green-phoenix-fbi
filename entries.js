/* Steder, Genstande and Alfabetsuppe: one Markdown file per page, shown as
   fold-out categories.

   In the file, a line starting with "## " is a category and a line starting
   with "### " is one entry. Everything after an entry's heading, up to the
   next heading, belongs to that entry and is drawn as one box. Text between
   a category's heading and its first entry is an introduction to the category.

   Each category is a fold-out that starts closed. A direct link such as
   locations.html#fort-mcdowell (the search page makes these) opens the right
   fold-out and scrolls to the entry.

   Under an entry's heading there can be control lines, which are not shown:
     <!-- tags: #one, #two -->        the entry's tags, drawn as a row of
                                      small links at the bottom of its box
     <!-- aliases: one; two -->       other words that link to this entry
     <!-- heading-link: off -->       the heading itself is not a link word
   The last two are read by scripts/build_index.py.

   Names of people, places, objects and abbreviations in the text become
   links to their entries (see autolink.js). */
(function () {
  var REPO = 'Medesen/delta-green-phoenix-fbi';
  var RAW  = 'https://raw.githubusercontent.com/' + REPO + '/main/';

  // The same rule as scripts/build_index.py uses, so that search links match.
  function nameToId(name) {
    return name.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .trim()
      .replace(/\s+/g, '-');
  }

  function showLinkedEntry() {
    var id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    var group = target.closest('details');
    if (group) group.open = true;
    // Room for the page's header, and for the bar back to the search
    // (search.js), which stays at the top of the window.
    var bar = document.getElementById('search-back');
    var room = 70 + (bar && bar.offsetParent ? bar.offsetHeight : 0);
    var top = target.getBoundingClientRect().top + window.scrollY - room;
    window.scrollTo({ top: top, behavior: 'smooth' });
  }

  // One fold-out: a title bar that opens and closes what is beneath it.
  function makeGroup(title) {
    var group = document.createElement('details');
    group.className = 'person-group';
    group.id = 'kategori-' + nameToId(title);

    var bar = document.createElement('summary');
    var label = document.createElement('span');
    label.className = 'group-title';
    label.textContent = title;
    bar.appendChild(label);
    var count = document.createElement('span');
    count.className = 'group-count';
    bar.appendChild(count);
    group.appendChild(bar);

    var body = document.createElement('div');
    body.className = 'person-group-body';
    group.appendChild(body);
    return { group: group, body: body, count: count, entries: 0 };
  }

  window.initEntryPage = function (file, container) {
    fetch(RAW + file)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (text) {
        var holder = document.createElement('div');
        holder.innerHTML = marked.parse(text);
        container.innerHTML = '';

        var page = window.location.pathname.replace(/.*\//, '') || 'index.html';
        var current = null;   // the fold-out being filled
        var box = null;       // the entry being filled
        var boxes = [];
        var loose = [];       // introductions, outside any entry
        Array.prototype.slice.call(holder.childNodes).forEach(function (node) {
          var tag = node.nodeType === 1 ? node.tagName : '';
          if (node.nodeType === 8) {
            // A control line. Only the tags are of use here.
            var m = /^\s*tags:\s*(.*?)\s*$/.exec(node.nodeValue);
            if (m && box) box.tagText = m[1];
            return;
          }
          if (tag === 'H2') {
            current = makeGroup(node.textContent);
            container.appendChild(current.group);
            box = null;
          } else if (tag === 'H3' && current) {
            box = document.createElement('div');
            box.className = 'entry-card';
            box.id = nameToId(node.textContent);
            box.appendChild(node);
            current.body.appendChild(box);
            boxes.push(box);
            current.entries += 1;
            current.count.textContent = current.entries;
          } else if (box) {
            box.appendChild(node);
          } else if (current) {
            current.body.appendChild(node);
            if (node.nodeType === 1) loose.push(node);
          } else {
            container.appendChild(node);
            if (node.nodeType === 1) loose.push(node);
          }
        });

        boxes.forEach(function (b) {
          var tags = window.renderTagList ? window.renderTagList(b.tagText || '') : null;
          if (tags) b.appendChild(tags);
        });

        // A link to another website opens in a new tab; a link within the
        // site opens in the same one. A picture in an entry is a link within
        // the site: on Genstande and Steder, viewer.js shows it on the page.
        container.querySelectorAll('a[href]').forEach(function (a) {
          if (/^https?:$/.test(a.protocol) && a.host !== window.location.host) {
            a.target = '_blank';
            a.rel = 'noopener';
          } else {
            a.removeAttribute('target');
            a.removeAttribute('rel');
          }
        });

        // Links to other entries. An entry does not link to itself.
        if (window.autolink) {
          boxes.forEach(function (b) {
            // A heading such as "Bureau of Indian Affairs (BIA)": the entry
            // leaves its own abbreviation alone.
            var own = /\(([^)]+)\)\s*$/.exec(b.firstChild.textContent || '');
            window.autolink(b, page + '#' + b.id, own ? [own[1]] : []);
          });
          loose.forEach(function (el) { window.autolink(el, ''); });
        }

        showLinkedEntry();
        window.addEventListener('hashchange', showLinkedEntry);
      })
      .catch(function () {
        container.innerHTML =
          '<p style="color:#888">Indholdet kunne ikke hentes. Prøv at genindlæse siden.</p>';
      });
  };
})();
