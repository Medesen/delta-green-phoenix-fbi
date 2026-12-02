/* Showing one picture or one PDF on a page, in place of the page's list or
   text, with "← Tilbage" above it.

   Several pages use this file:
     - media-loader.js (Kort, Diverse, Handouts) and sourcebooks.html call
       Viewer.showPicture and Viewer.showPdf to fill their view;
     - session-logs.html does the same for a picture in a summary;
     - Genstande, Steder and the Persongalleri call
       Viewer.initPictureView(element), which makes every link around a
       picture inside the element open the picture on the page, at an
       address such as objects.html?picture=assets/objects/nikon-fm2.jpg.

   A picture first fits the window; a click shows it at full size around the
   spot clicked, the mouse drags it about, and a click fits it again. A PDF
   sits in a frame on a computer, where the browser's own PDF reader gives
   page numbers, zoom and search; a telephone or tablet mostly cannot show a
   PDF inside a page, so there it gets a button, "Åbn PDF'en", instead.

   Pictures and PDFs are fetched from the site itself, never from GitHub's
   file server, which hands very large files to the browser as a download.

   "Tilbage": after a click on the same page it goes one step back. A view
   reached from another page of the site (a search result, say) goes back to
   that page; any other view goes to the page's own list. */
(function () {
  var REPO = 'Medesen/delta-green-phoenix-fbi';
  var RAW  = 'https://raw.githubusercontent.com/' + REPO + '/main/';
  var IMAGE = /\.(jpe?g|png|gif|webp)$/i;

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

  // A folder's metadata.csv as { file name: row }, fetched once per folder.
  // A folder without one gives {}.
  var metaCache = {};
  function fetchMeta(folder) {
    if (!metaCache[folder]) {
      metaCache[folder] = fetch(RAW + folder + '/metadata.csv')
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (text) {
          var rows = {};
          var lines = text.split(/\r?\n/);
          var head = splitCSVLine(lines[0] || '').map(function (h) { return h.trim(); });
          lines.slice(1).forEach(function (line) {
            if (!line.trim()) return;
            var vals = splitCSVLine(line), row = {};
            head.forEach(function (h, i) { row[h] = (vals[i] || '').trim(); });
            if (row.filename) rows[row.filename] = row;
          });
          return rows;
        })
        .catch(function () { return {}; });
    }
    return metaCache[folder];
  }

  // A path inside the site, written out for a web address: each part
  // encoded, the slashes kept.
  function encodePath(path) {
    return path.split('/').map(encodeURIComponent).join('/');
  }

  // "assets/objects/nikon-fm2.jpg": a picture under assets/, with no way out
  // of the site's folders.
  function isPicture(path) {
    var parts = (path || '').split('/');
    return parts[0] === 'assets' && parts.length > 2 && IMAGE.test(path) &&
           !parts.some(function (p) { return !p || p === '.' || p === '..' || p.charAt(0) === '.'; });
  }

  // The picture a link points to, if it is a picture on this site; else ''.
  function pictureOf(a) {
    var href = a.getAttribute('href') || '';
    if (/^[a-z]+:|^\/\//i.test(href)) return '';
    var path = href.split('#')[0].split('?')[0];
    try { path = decodeURIComponent(path); } catch (e) { return ''; }
    return isPicture(path) ? path : '';
  }

  // Was this page reached from another page of the site? Then "Tilbage"
  // can simply go back there.
  function cameFromSite() {
    var ref = document.referrer;
    if (!ref || window.history.length < 2) return false;
    var u;
    try { u = new URL(ref); } catch (e) { return false; }
    var base = window.location.pathname.replace(/[^\/]*$/, '');
    return u.origin === window.location.origin && u.pathname.indexOf(base) === 0 &&
           u.pathname !== window.location.pathname;
  }

  function backLabel() {
    if (cameFromSite() && /\/search\.html$/.test(new URL(document.referrer).pathname)) {
      return '← Tilbage til søgningen';
    }
    return '← Tilbage';
  }

  // ── A picture ────────────────────────────────────────────────────────────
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

  // Fills el with a picture. o.src: the picture's path in the site; o.thumb:
  // a small copy shown while a large picture loads (optional); o.caption;
  // o.notes (shown under the picture); o.noun: "kortet" or "billedet".
  function showPicture(el, o) {
    var noun = o.noun || 'billedet';
    var hint = document.createElement('p');
    hint.className = 'viewer-hint';
    el.appendChild(hint);

    var box = document.createElement('div');
    box.className = 'viewer-box fit';
    var img = document.createElement('img');
    img.alt = o.caption || '';
    img.draggable = false;
    box.appendChild(img);
    el.appendChild(box);

    // The notes go under the picture, so that the picture fits the window.
    if (o.notes) {
      var notes = document.createElement('p');
      notes.className = 'viewer-notes';
      notes.textContent = o.notes;
      el.appendChild(notes);
    }

    var full = encodePath(o.src);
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
    if (o.thumb) {
      img.src = encodePath(o.thumb);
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
  }

  // ── A PDF ────────────────────────────────────────────────────────────────
  // A computer shows the PDF in a frame; a touch screen gets the button.
  function canShowPdfInPage() {
    if (navigator.pdfViewerEnabled === false) return false;
    return !window.matchMedia('(pointer: coarse)').matches;
  }

  // Fills el with a PDF. o.src: its path in the site; o.title; o.notes.
  function showPdf(el, o) {
    var pdf = encodePath(o.src);
    var open = document.createElement('a');
    open.href = pdf;
    open.target = '_blank';
    open.rel = 'noopener';
    open.textContent = "Åbn PDF'en";

    if (canShowPdfInPage()) {
      var line = document.createElement('p');
      line.className = 'book-open';
      line.appendChild(open);
      line.appendChild(document.createTextNode(' i et nyt vindue, for eksempel for at udskrive eller gemme den.'));
      el.appendChild(line);
      var frame = document.createElement('iframe');
      frame.className = 'book-frame';
      frame.title = o.title || '';
      // Ask the reader to start at the width of the page, without the panel
      // of page thumbnails: "navpanes" and "view" are read by Chrome and
      // Edge, "pagemode" and "zoom" by Firefox. A reader ignores what it
      // does not know.
      frame.src = pdf + '#navpanes=0&view=FitH&pagemode=none&zoom=page-width';
      el.appendChild(frame);
    } else {
      var note = document.createElement('p');
      note.textContent = "PDF'en kan ikke vises her på siden på en telefon eller en tablet. Tryk på knappen for at åbne den.";
      el.appendChild(note);
      open.className = 'book-button';
      el.appendChild(open);
    }
    if (o.notes) {
      var notes = document.createElement('p');
      notes.className = 'viewer-notes';
      notes.textContent = o.notes;
      el.appendChild(notes);
    }
  }

  // ── Pictures in the text of a page ───────────────────────────────────────
  // textEl holds the page's text (Genstande, Steder, the Persongalleri). A
  // picture there is a link around a small image:
  //     <a href="assets/objects/nikon-fm2.jpg"><img ...></a>
  // A click on it shows the picture in place of the text. The heading is the
  // caption from the folder's metadata.csv, else the image's alt text; the
  // notes from metadata.csv (source, licence) stand under the picture.
  function initPictureView(textEl) {
    var content = document.getElementById('content');
    var h2 = content.querySelector('h2');
    var pageHeading = h2 ? h2.textContent : '';
    var pageTitle = document.title;
    var site = pageTitle.indexOf(' | ') >= 0 ? pageTitle.slice(pageTitle.indexOf(' | ') + 3) : '';
    var page = window.location.pathname.replace(/.*\//, '') || 'index.html';

    var backBar = document.createElement('div');
    backBar.id = 'media-back';
    backBar.hidden = true;
    var backLink = document.createElement('a');
    backLink.href = page;
    backLink.textContent = '← Tilbage';
    backBar.appendChild(backLink);
    content.insertBefore(backBar, h2 || textEl);

    var viewEl = document.createElement('div');
    viewEl.id = 'media-viewer';
    viewEl.hidden = true;
    textEl.parentNode.insertBefore(viewEl, textEl.nextSibling);

    function address(path) {
      return page + (path ? '?picture=' + encodePath(path) : '');
    }

    // The picture the address asks for; '?' when it asks for something
    // that is not a picture.
    function wanted() {
      var path = new URLSearchParams(window.location.search).get('picture') || '';
      return isPicture(path) ? path : (path ? '?' : '');
    }

    function setHeading(text) {
      if (h2) h2.textContent = text;
      document.title = site ? text + ' | ' + site : text;
    }

    // Where the reader is, kept with each step in the browser's history.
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

    function go(path) {
      window.clearTimeout(scrolled);
      remember();
      window.history.pushState({ inPage: true }, '', address(path));
      render(false);
    }

    content.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest('a') : null;
      if (!a) return;
      if (a === backLink) {
        e.preventDefault();
        var state = window.history.state;
        if ((state && state.inPage) || cameFromSite()) window.history.back();
        else go('');
        return;
      }
      if (!textEl.contains(a)) return;
      var path = pictureOf(a);
      if (!path) return;
      e.preventDefault();
      go(path);
    });

    window.addEventListener('popstate', function () { render(true); });

    // The text arrives a moment after the page. Waits for the link to path
    // (up to ten seconds) and shows the entry that holds it.
    function showInText(path) {
      var tries = 0;
      (function look() {
        var links = textEl.querySelectorAll('a[href]');
        for (var i = 0; i < links.length; i++) {
          if (pictureOf(links[i]) === path) {
            var group = links[i].closest('details');
            if (group) group.open = true;
            var entry = links[i].closest('.entry-card, .person-entry') || links[i];
            var top = entry.getBoundingClientRect().top + window.scrollY - 110;
            window.scrollTo(0, Math.max(0, top));
            return;
          }
        }
        if (++tries < 50) window.setTimeout(look, 200);
      })();
    }

    // The image's alt text, from the link in the text, once the text is in.
    function altFor(path) {
      var links = textEl.querySelectorAll('a[href]');
      for (var i = 0; i < links.length; i++) {
        if (pictureOf(links[i]) === path) {
          var img = links[i].querySelector('img');
          if (img && img.alt) return img.alt;
        }
      }
      return '';
    }

    function waitForAlt(path) {
      return new Promise(function (resolve) {
        var tries = 0;
        (function look() {
          var alt = altFor(path);
          if (alt || ++tries >= 25) resolve(alt);
          else window.setTimeout(look, 200);
        })();
      });
    }

    var lastShown = '';
    var drawing = 0;

    function render(restore) {
      var mine = ++drawing;
      var state = window.history.state;
      var wasAt = (restore && state && typeof state.y === 'number') ? state.y : null;
      var path = wanted();

      if (!path) {
        setHeading(pageHeading);
        viewEl.hidden = true;
        viewEl.innerHTML = '';
        backBar.hidden = true;
        textEl.hidden = false;
        if (wasAt !== null) window.scrollTo(0, wasAt);
        else if (lastShown) showInText(lastShown);
        return;
      }

      textEl.hidden = true;
      backBar.hidden = false;
      backLink.textContent = (state && state.inPage) ? '← Tilbage' : backLabel();
      viewEl.hidden = false;
      viewEl.innerHTML = '';
      window.scrollTo(0, wasAt || 0);

      if (path === '?') {
        setHeading('Intet billede');
        var none = document.createElement('p');
        none.style.color = '#888';
        none.textContent = 'Linket peger ikke på et billede.';
        viewEl.appendChild(none);
        return;
      }

      lastShown = path;
      var folder = path.slice(0, path.lastIndexOf('/'));
      var name = path.slice(path.lastIndexOf('/') + 1);
      setHeading(name);
      Promise.all([fetchMeta(folder), waitForAlt(path)]).then(function (r) {
        if (mine !== drawing) return;
        var meta = r[0][name] || {};
        var caption = meta.caption || r[1] || name;
        setHeading(caption);
        showPicture(viewEl, { src: path, thumb: meta.thumb ? folder + '/' + meta.thumb : '',
                              caption: caption, notes: meta.notes });
        if (wasAt) window.scrollTo(0, wasAt);
      });
    }

    render(true);
  }

  // ── Links to other websites ──────────────────────────────────────────────
  // A link to another website opens in a new tab; a link within the site
  // opens in the same one.
  function markLinks(root) {
    root.querySelectorAll('a[href]').forEach(function (a) {
      var external = /^https?:$/.test(a.protocol) && a.host !== window.location.host;
      if (external) {
        a.target = '_blank';
        a.rel = 'noopener';
      } else if (a.target === '_blank') {
        a.removeAttribute('target');
        a.removeAttribute('rel');
      }
    });
  }

  window.Viewer = {
    fetchMeta: fetchMeta,
    encodePath: encodePath,
    isPicture: isPicture,
    pictureOf: pictureOf,
    cameFromSite: cameFromSite,
    backLabel: backLabel,
    showPicture: showPicture,
    showPdf: showPdf,
    initPictureView: initPictureView,
    markLinks: markLinks
  };
})();
