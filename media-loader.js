/* Lists a folder under assets/ on a page: Handouts, Kort and Diverse.

   What a folder shows, in this order:
     1. its Markdown files, written out in full (a list of links, a note);
     2. its sub-folders, each as a fold-out that starts closed. A fold-out
        fetches its content the first time it is opened, and may hold
        fold-outs of its own;
     3. its other files (pictures, PDFs, sound), one row each, with the
        caption from the folder's metadata.csv. */
(function () {
  var REPO = 'Medesen/delta-green-phoenix-fbi';
  var RAW  = 'https://raw.githubusercontent.com/' + REPO + '/main/';
  var API  = 'https://api.github.com/repos/' + REPO + '/contents/';

  function parseFrontmatter(text) {
    var match = text.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/);
    if (!match) return { meta: {}, body: text };
    var meta = {};
    match[1].split(/\r?\n/).forEach(function (line) {
      var i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    });
    return { meta: meta, body: text.slice(match[0].length).trim() };
  }

  function splitCSVLine(line) {
    var fields = [], cur = '', inQ = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (inQ) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') { inQ = false; }
        else { cur += c; }
      } else {
        if (c === '"') { inQ = true; }
        else if (c === ',') { fields.push(cur); cur = ''; }
        else { cur += c; }
      }
    }
    fields.push(cur);
    return fields;
  }

  function parseMetaCSV(text) {
    var result = {};
    var lines = text.split(/\r?\n/);
    if (!lines.length) return result;
    var headers = splitCSVLine(lines[0]);
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var vals = splitCSVLine(lines[i]);
      var row = {};
      headers.forEach(function (h, idx) {
        row[h.trim()] = (vals[idx] || '').trim();
      });
      var fname = (row.filename || '').trim();
      if (fname) result[fname] = row;
    }
    return result;
  }

  function fileType(name) {
    var ext = name.split('.').pop().toLowerCase();
    if (['jpg','jpeg','png','gif','webp'].indexOf(ext) >= 0) return 'image';
    if (ext === 'pdf') return 'pdf';
    if (['mp3','ogg','wav','m4a','flac'].indexOf(ext) >= 0) return 'audio';
    if (ext === 'md') return 'markdown';
    return 'other';
  }

  function fetchIgnoreList(folder) {
    return fetch(RAW + folder + '/.mediaignore')
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (text) {
        return text.split(/\r?\n/)
          .map(function (l) { return l.trim(); })
          .filter(function (l) { return l && !l.startsWith('#'); });
      })
      .catch(function () { return []; });
  }

  function fetchMetaCSV(folder) {
    return fetch(RAW + folder + '/metadata.csv')
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(parseMetaCSV)
      .catch(function () { return {}; });
  }

  // A sub-folder: a fold-out with the folder's name. open() is called the
  // first time it is unfolded, with the element to fill.
  function renderFolder(name, open) {
    var group = document.createElement('details');
    group.className = 'person-group media-folder';
    var bar = document.createElement('summary');
    var label = document.createElement('span');
    label.className = 'group-title';
    label.textContent = name;
    bar.appendChild(label);
    group.appendChild(bar);
    var body = document.createElement('div');
    body.className = 'person-group-body media-folder-body';
    group.appendChild(body);
    var asked = false;
    group.addEventListener('toggle', function () {
      if (!group.open || asked) return;
      asked = true;
      // If the content cannot be fetched, the next unfolding tries again.
      open(body, function () { asked = false; });
    });
    return group;
  }

  function renderMediaItem(fileName, meta, folder) {
    var url     = RAW + folder + '/' + encodeURIComponent(fileName);
    var caption = meta.caption || fileName;
    var type    = fileType(fileName);
    var wrap    = document.createElement('div');
    wrap.className = 'media-item';

    if (type === 'image') {
      var a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.className = 'media-thumb-link';
      var img = document.createElement('img');
      // A very large picture can name a small preview of itself in the "thumb"
      // column of metadata.csv. The thumbnail then shows the preview, and the
      // links still open the full picture.
      img.src = meta.thumb ? RAW + folder + '/' + encodeURIComponent(meta.thumb) : url;
      img.alt = caption;
      a.appendChild(img);
      wrap.appendChild(a);
      var cap = document.createElement('div');
      cap.className = 'media-caption';
      var capLink = document.createElement('a');
      capLink.href = url; capLink.target = '_blank'; capLink.rel = 'noopener';
      capLink.textContent = caption;
      cap.appendChild(capLink);
      wrap.appendChild(cap);

    } else if (type === 'pdf') {
      var cap = document.createElement('div');
      cap.className = 'media-caption';
      var a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = caption;
      cap.appendChild(a);
      var note = document.createElement('span');
      note.className = 'note'; note.textContent = ' PDF';
      cap.appendChild(note);
      wrap.appendChild(cap);

    } else if (type === 'audio') {
      var cap = document.createElement('div');
      cap.className = 'media-caption'; cap.textContent = caption;
      wrap.appendChild(cap);
      var audio = document.createElement('audio');
      audio.controls = true; audio.style.width = '100%'; audio.style.marginTop = '6px';
      var src = document.createElement('source'); src.src = url;
      audio.appendChild(src);
      wrap.appendChild(audio);

    } else {
      var cap = document.createElement('div');
      cap.className = 'media-caption';
      var a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = caption;
      cap.appendChild(a);
      wrap.appendChild(cap);
    }

    return wrap;
  }

  function renderMarkdownSection(htmlContent) {
    var wrap = document.createElement('div');
    wrap.className = 'media-section';
    wrap.innerHTML = htmlContent;
    wrap.querySelectorAll('a').forEach(function (a) {
      a.target = '_blank'; a.rel = 'noopener';
    });
    return wrap;
  }

  window.initMediaSection = function (rootFolder, containerEl) {

    // Fills holder with the content of folder. onFail is called if the
    // content could not be fetched.
    function loadFolder(folder, holder, onFail) {
      holder.innerHTML = '<p>Indlæser…</p>';

      Promise.all([
        fetchIgnoreList(folder),
        fetch(API + folder)
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
        fetchMetaCSV(folder)
      ]).then(function (results) {
        var ignored  = results[0];
        var allItems = results[1];
        var metaMap  = results[2];

        var skip = ignored.concat(['.gitkeep', '.mediaignore', 'metadata.csv']);
        var visible = allItems.filter(function (f) { return skip.indexOf(f.name) === -1; });

        var dirs      = visible.filter(function (f) { return f.type === 'dir'; });
        var fileItems = visible.filter(function (f) { return f.type === 'file'; });

        var standaloneMd = fileItems.filter(function (f) { return f.name.endsWith('.md'); });
        var mediaFiles   = fileItems.filter(function (f) { return !f.name.endsWith('.md'); });

        dirs.sort(function (a, b) { return a.name.localeCompare(b.name); });
        standaloneMd.sort(function (a, b) { return a.name.localeCompare(b.name); });
        mediaFiles.sort(function (a, b) { return a.name.localeCompare(b.name); });

        // Fetch standalone .md content for rendering
        var mdPromises = standaloneMd.map(function (file) {
          return fetch(RAW + folder + '/' + encodeURIComponent(file.name))
            .then(function (r) { return r.text(); })
            .then(function (text) {
              return { kind: 'section', html: marked.parse(parseFrontmatter(text).body) };
            });
        });

        return Promise.all(mdPromises).then(function (mdResolved) {
          holder.innerHTML = '';

          if (visible.length === 0) {
            var empty = document.createElement('p');
            empty.textContent = 'Her er ikke noget endnu.';
            holder.appendChild(empty);
            return;
          }

          // 1. Standalone .md sections
          if (mdResolved.length) {
            var sections = document.createElement('div');
            sections.className = 'media-grid';
            mdResolved.forEach(function (item) {
              sections.appendChild(renderMarkdownSection(item.html));
            });
            holder.appendChild(sections);
          }

          // 2. Sub-folders, each a fold-out
          dirs.forEach(function (dir) {
            holder.appendChild(renderFolder(dir.name, function (body, failed) {
              loadFolder(folder + '/' + dir.name, body, failed);
            }));
          });

          // 3. Media files, with metadata from the CSV
          if (mediaFiles.length) {
            var grid = document.createElement('div');
            grid.className = 'media-grid';
            mediaFiles.forEach(function (file) {
              var meta = metaMap[file.name] || {};
              grid.appendChild(renderMediaItem(file.name, meta, folder));
            });
            holder.appendChild(grid);
          }
        });

      }).catch(function () {
        holder.innerHTML = '<p style="color:#888">Indholdet kunne ikke hentes. Prøv at genindlæse siden.</p>';
        if (onFail) onFail();
      });
    }

    loadFolder(rootFolder, containerEl);
  };
})();
