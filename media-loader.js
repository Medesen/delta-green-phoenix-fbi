/* Lists a folder under assets/ on a page: Handouts, Kort and Diverse.

   What a folder shows, in this order:
     1. its Markdown files, written out in full (a list of links, a note);
     2. its sub-folders, each as a fold-out that starts closed. A fold-out
        fetches its content the first time it is opened, and may hold
        fold-outs of its own;
     3. its other files (pictures, PDFs, sound), one row each, with the
        caption from the folder's metadata.csv.

   A page can ask for a picture view:
       initMediaSection('assets/maps', element, { viewer: true, noun: 'kortet' })
   A click on a picture then shows it on the same page, in place of the list,
   with "← Tilbage" above it. The address says which picture is shown, as a
   path inside the page's folder: maps.html?file=Arizona/Arizona_map.jpg.
   The picture first fits the window; a click shows it at full size around
   the spot clicked, the mouse drags it about, and a click fits it again.
   The picture is fetched from the site itself, not from GitHub's file
   server, which hands very large files to the browser as a download.
   Kort uses the view; Handouts and Diverse do not (yet). */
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
  // first time it is unfolded, with the element to fill, and returns a
  // promise for the content. group.load() starts that at once, if it has
  // not started, and returns the promise: the browser only reports an
  // unfolding a moment after it happens, too late for code that opens a
  // fold-out and then waits for its content.
  function renderFolder(name, path, open) {
    var group = document.createElement('details');
    group.className = 'person-group media-folder';
    group.setAttribute('data-folder', path);
    var bar = document.createElement('summary');
    var label = document.createElement('span');
    label.className = 'group-title';
    label.textContent = name;
    bar.appendChild(label);
    group.appendChild(bar);
    var body = document.createElement('div');
    body.className = 'person-group-body media-folder-body';
    group.appendChild(body);
    var ready = null;
    group.load = function () {
      if (!ready) {
        ready = open(body).catch(function (err) {
          // If the content cannot be fetched, the next unfolding tries again.
          ready = null;
          throw err;
        });
        ready.catch(function () {});
      }
      return ready;
    };
    group.addEventListener('toggle', function () {
      if (group.open) group.load();
    });
    return group;
  }

  // viewHref: the address of the picture view, or null to open the file
  // itself in a new window.
  function renderMediaItem(fileName, meta, folder, viewHref) {
    var url     = RAW + folder + '/' + encodeURIComponent(fileName);
    var caption = meta.caption || fileName;
    var type    = fileType(fileName);
    var wrap    = document.createElement('div');
    wrap.className = 'media-item';

    function pointTo(a) {
      if (viewHref) {
        a.href = viewHref;
        a.classList.add('in-page');
      } else {
        a.href = url; a.target = '_blank'; a.rel = 'noopener';
      }
    }

    if (type === 'image') {
      var a = document.createElement('a');
      a.className = 'media-thumb-link';
      pointTo(a);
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
      pointTo(capLink);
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

  // A path inside a folder, written out for a web address: each part
  // encoded, the slashes kept.
  function encodePath(path) {
    return path.split('/').map(encodeURIComponent).join('/');
  }

  window.initMediaSection = function (rootFolder, containerEl, options) {
    options = options || {};
    var viewer = !!options.viewer;
    var noun = options.noun || 'billedet';
    var page = window.location.pathname.replace(/.*\//, '') || 'index.html';

    // Fills holder with the content of folder. Returns a promise that
    // settles when the content is in place, and fails if it could not be
    // fetched.
    function loadFolder(folder, holder) {
      holder.innerHTML = '<p>Indlæser…</p>';

      return Promise.all([
        fetchIgnoreList(folder),
        fetch(API + folder)
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
        fetchMeta(folder)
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
            var path = folder + '/' + dir.name;
            holder.appendChild(renderFolder(dir.name, path, function (body) {
              return loadFolder(path, body);
            }));
          });

          // 3. Media files, with metadata from the CSV
          if (mediaFiles.length) {
            var grid = document.createElement('div');
            grid.className = 'media-grid';
            mediaFiles.forEach(function (file) {
              var meta = metaMap[file.name] || {};
              var href = null;
              if (viewer && fileType(file.name) === 'image') {
                href = address(relative(folder + '/' + file.name));
              }
              var item = renderMediaItem(file.name, meta, folder, href);
              item.setAttribute('data-file', folder + '/' + file.name);
              grid.appendChild(item);
            });
            holder.appendChild(grid);
          }
        });

      }).catch(function (err) {
        holder.innerHTML = '<p style="color:#888">Indholdet kunne ikke hentes. Prøv at genindlæse siden.</p>';
        throw err;
      });
    }

    // Each folder's metadata.csv is fetched once.
    var metaCache = {};
    function fetchMeta(folder) {
      if (!metaCache[folder]) metaCache[folder] = fetchMetaCSV(folder);
      return metaCache[folder];
    }

    var listReady = loadFolder(rootFolder, containerEl);
    listReady.catch(function () {});
    if (!viewer) return;

    // ── The picture view ─────────────────────────────────────────────────
    var h2 = document.querySelector('#content h2');
    var pageHeading = h2 ? h2.textContent : '';
    var pageTitle = document.title;
    var site = pageTitle.indexOf(' | ') >= 0 ? pageTitle.slice(pageTitle.indexOf(' | ') + 3) : '';

    var backBar = document.createElement('div');
    backBar.id = 'media-back';
    backBar.hidden = true;
    var backLink = document.createElement('a');
    backLink.href = page;
    backLink.textContent = '← Tilbage';
    backBar.appendChild(backLink);
    var top = h2 || containerEl;
    top.parentNode.insertBefore(backBar, top);

    var viewEl = document.createElement('div');
    viewEl.id = 'media-viewer';
    viewEl.hidden = true;
    containerEl.parentNode.insertBefore(viewEl, containerEl.nextSibling);

    // "assets/maps/Arizona/x.jpg" <-> "Arizona/x.jpg"
    function relative(path) { return path.slice(rootFolder.length + 1); }

    function address(file) {
      return page + (file ? '?file=' + encodeURIComponent(file).replace(/%2F/g, '/') : '');
    }

    function wantedFile() {
      var file = new URLSearchParams(window.location.search).get('file') || '';
      var parts = file.split('/');
      var bad = !file || parts.some(function (p) { return !p || p === '.' || p === '..' || p.charAt(0) === '.'; });
      return bad ? '' : file;
    }

    function setHeading(text) {
      if (h2) h2.textContent = text;
      document.title = site ? text + ' | ' + site : text;
    }

    // Where the reader is, kept with each step in the browser's history, so
    // that "Tilbage" returns to the same place.
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    function remember() {
      var state = window.history.state || {};
      state.y = window.scrollY;
      try { window.history.replaceState(state, ''); } catch (e) {}
    }
    var scrolled = null;
    window.addEventListener('scroll', function () {
      window.clearTimeout(scrolled);
      scrolled = window.setTimeout(remember, 200);
    });
    window.addEventListener('pagehide', remember);

    function go(file) {
      window.clearTimeout(scrolled);
      remember();
      window.history.pushState({ inPage: true }, '', address(file));
      render(false);
    }

    document.getElementById('content').addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest('a') : null;
      if (!a) return;
      if (a === backLink) {
        e.preventDefault();
        var state = window.history.state;
        if (state && state.inPage) window.history.back();
        else go('');
        return;
      }
      if (!a.classList.contains('in-page')) return;
      e.preventDefault();
      go(new URLSearchParams(new URL(a.href, window.location.href).search).get('file') || '');
    });

    window.addEventListener('popstate', function () { render(true); });

    // Opens the fold-outs down to the folder that holds file, and returns
    // the file's row in the list (or null).
    function unfoldTo(file) {
      var parts = file.split('/');
      var chain = listReady;
      var path = rootFolder;
      parts.slice(0, -1).forEach(function (part) {
        chain = chain.then(function () {
          path += '/' + part;
          var group = containerEl.querySelector('details.media-folder[data-folder="' + path.replace(/"/g, '\\"') + '"]');
          if (!group) return;
          group.open = true;
          return group.load();
        });
      });
      return chain.then(function () {
        var rows = containerEl.querySelectorAll('[data-file]');
        for (var i = 0; i < rows.length; i++) {
          if (rows[i].getAttribute('data-file') === rootFolder + '/' + file) return rows[i];
        }
        return null;
      });
    }

    var lastShown = '';
    var drawing = 0;

    function render(restore) {
      var mine = ++drawing;
      var state = window.history.state;
      var wasAt = (restore && state && typeof state.y === 'number') ? state.y : null;
      var file = wantedFile();

      if (!file) {
        setHeading(pageHeading);
        viewEl.hidden = true;
        viewEl.innerHTML = '';
        backBar.hidden = true;
        containerEl.hidden = false;
        if (wasAt !== null) {
          window.scrollTo(0, wasAt);
          // After a reload the list is still on its way.
          listReady.then(function () { if (mine === drawing) window.scrollTo(0, wasAt); }).catch(function () {});
        } else if (lastShown) {
          // Back from a picture that was opened directly: show it in the list.
          unfoldTo(lastShown).then(function (row) {
            if (mine === drawing && row) row.scrollIntoView({ block: 'center' });
          }).catch(function () {});
        } else {
          window.scrollTo(0, 0);
        }
        return;
      }

      lastShown = file;
      containerEl.hidden = true;
      backBar.hidden = false;
      viewEl.hidden = false;
      viewEl.innerHTML = '<p>Indlæser…</p>';
      setHeading(file.split('/').pop());
      window.scrollTo(0, wasAt || 0);

      var folder = rootFolder + '/' + file.split('/').slice(0, -1).join('/');
      folder = folder.replace(/\/$/, '');
      var name = file.split('/').pop();
      if (fileType(name) !== 'image') {
        viewEl.innerHTML = '<p style="color:#888">Linket peger ikke på et billede.</p>';
        return;
      }
      fetchMeta(folder).then(function (metaMap) {
        if (mine !== drawing) return;
        showPicture(folder, name, metaMap[name] || {});
        if (wasAt) window.scrollTo(0, wasAt);
      });
    }

    function showPicture(folder, name, meta) {
      var caption = meta.caption || name;
      setHeading(caption);
      viewEl.innerHTML = '';

      var hint = document.createElement('p');
      hint.className = 'viewer-hint';
      viewEl.appendChild(hint);

      var box = document.createElement('div');
      box.className = 'viewer-box fit';
      var img = document.createElement('img');
      img.alt = caption;
      img.draggable = false;
      box.appendChild(img);
      viewEl.appendChild(box);

      // The note goes under the picture, so that the picture fits the window.
      if (meta.notes) {
        var notes = document.createElement('p');
        notes.className = 'viewer-notes';
        notes.textContent = meta.notes;
        viewEl.appendChild(notes);
      }

      var full = encodePath(folder) + '/' + encodeURIComponent(name);
      if (meta.thumb) {
        // A large picture shows its small preview first.
        img.src = encodePath(folder) + '/' + encodeURIComponent(meta.thumb);
        hint.textContent = 'Henter ' + noun + ' i fuld størrelse…';
        var big = new Image();
        big.onload = function () { img.src = full; ready(); };
        big.onerror = failed;
        big.src = full;
      } else {
        img.onload = ready;
        img.onerror = failed;
        img.src = full;
      }

      function failed() {
        hint.textContent = '';
        box.innerHTML = '<p style="color:#888; padding: 12px">Billedet kunne ikke hentes. Prøv at genindlæse siden.</p>';
      }

      // Once the whole picture is in: if it is larger than the window shows
      // it, a click shows it at full size.
      function ready() {
        img.onload = null;
        var bigger = img.naturalWidth > img.clientWidth + 1 || img.naturalHeight > img.clientHeight + 1;
        if (!bigger) { hint.textContent = ''; return; }
        box.classList.add('zoomable');
        hint.textContent = 'Klik på ' + noun + ' for at se det i fuld størrelse. Træk så med musen for at flytte rundt, og klik igen for at se hele ' + noun + '.';
        zoom(box, img);
      }
    }

    // Fit to the window, or full size in a box that can be dragged about.
    function zoom(box, img) {
      var drag = null;
      var dragged = false;

      box.addEventListener('click', function (e) {
        if (dragged) { dragged = false; return; }
        if (box.classList.contains('fit')) {
          var rect = img.getBoundingClientRect();
          var fx = (e.clientX - rect.left) / rect.width;
          var fy = (e.clientY - rect.top) / rect.height;
          box.classList.remove('fit');
          box.classList.add('full');
          box.scrollLeft = fx * img.naturalWidth - box.clientWidth / 2;
          box.scrollTop = fy * img.naturalHeight - box.clientHeight / 2;
          var r = box.getBoundingClientRect();
          if (r.bottom > window.innerHeight || r.top < 60) box.scrollIntoView({ block: 'end' });
        } else {
          box.classList.remove('full');
          box.classList.add('fit');
        }
      });

      box.addEventListener('mousedown', function (e) {
        dragged = false;
        if (e.button !== 0 || !box.classList.contains('full')) return;
        drag = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop };
        box.classList.add('dragging');
        e.preventDefault();
      });
      window.addEventListener('mousemove', function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) dragged = true;
        box.scrollLeft = drag.left - dx;
        box.scrollTop = drag.top - dy;
      });
      window.addEventListener('mouseup', function () {
        if (!drag) return;
        drag = null;
        box.classList.remove('dragging');
      });
    }

    render(true);
  };
})();
