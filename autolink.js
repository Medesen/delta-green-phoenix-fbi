/* Links in running text, and the row of tags under an entry.

   Every person, place, object and abbreviation with its own entry is a link
   target. Wherever one of them is named in a text on the site, the name
   becomes a link to that entry: "Chuck Brody" leads to his entry in the
   Persongalleri, "Fort McDowell" to the reservation under Steder, "DEA" to
   the Alfabetsuppe.

   The list of words and where each one leads is link_index.json. It is made
   by scripts/build_index.py at each publish; that file's opening comment
   explains how a word gets onto the list.

   A page calls  autolink(element, ownAddress, ownWords)  when its text is in
   place. ownAddress is the entry the text belongs to, such as
   "dramatis-personae.html#sean-doyle", so that an entry never links to
   itself. ownWords is an optional list of words to leave alone as well: the
   entry "Bureau of Indian Affairs (BIA)" under Steder does not send its own
   "BIA" off to the Alfabetsuppe. */
(function () {
  // false: every mention becomes a link.
  // true:  only the first mention of each entry within one call to autolink().
  var FIRST_MENTION_ONLY = false;

  // Text inside these is left alone.
  var SKIP = { A: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, SUMMARY: 1,
               CODE: 1, PRE: 1, SCRIPT: 1, STYLE: 1, TEXTAREA: 1 };

  var ready = null;

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // The list arrives longest word first. The pattern keeps that order, so
  // "Fort McDowell-kasinoet" is tried before "Fort McDowell".
  //
  // A word only counts when it is not glued to other letters. It may carry a
  // genitive ending, which stays outside the link: "Brodys", "Jones'".
  function load() {
    if (!ready) {
      ready = fetch('link_index.json')
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) {
          var map = {};
          var parts = [];
          (data.links || []).forEach(function (pair) {
            map[pair[0]] = pair[1];
            parts.push(escapeRe(pair[0]));
          });
          if (!parts.length) return null;
          var pattern = '(^|[^\\p{L}\\p{N}_])(' + parts.join('|') + ')' +
                        "(?=(?:'s|’s|s|'|’)?(?![\\p{L}\\p{N}_]))";
          return { map: map, re: new RegExp(pattern, 'gu') };
        })
        .catch(function () { return null; });
    }
    return ready;
  }

  function thisPage() {
    return window.location.pathname.replace(/.*\//, '') || 'index.html';
  }

  function skipped(node, root) {
    for (var el = node.parentNode; el && el !== root.parentNode; el = el.parentNode) {
      if (el.nodeType !== 1) continue;
      if (SKIP[el.tagName]) return true;
      if (el.classList && (el.classList.contains('tag-list') || el.classList.contains('no-autolink'))) return true;
    }
    return false;
  }

  function linkTextNode(node, index, ownAddress, ownWords, seen) {
    var text = node.nodeValue;
    var re = index.re;
    re.lastIndex = 0;
    var out = null;
    var last = 0;
    var m;
    while ((m = re.exec(text)) !== null) {
      var word = m[2];
      var start = m.index + m[1].length;
      var end = start + word.length;
      re.lastIndex = end;
      var address = index.map[word];
      if (!address || address === ownAddress || ownWords.indexOf(word) >= 0) continue;
      if (FIRST_MENTION_ONLY) {
        if (seen[address]) continue;
        seen[address] = true;
      }
      if (!out) out = document.createDocumentFragment();
      if (start > last) out.appendChild(document.createTextNode(text.slice(last, start)));
      var a = document.createElement('a');
      a.className = 'autolink';
      // A link within the same page only changes the part after the #. The
      // page then opens the right fold-out and scrolls to the entry.
      var parts = address.split('#');
      a.href = (parts[0] === thisPage() && parts[1]) ? '#' + parts[1] : address;
      a.textContent = word;
      out.appendChild(a);
      last = end;
    }
    if (!out) return;
    if (last < text.length) out.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(out, node);
  }

  window.autolink = function (root, ownAddress, ownWords) {
    if (!root) return Promise.resolve();
    return load().then(function (index) {
      if (!index) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var nodes = [];
      var n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue.trim() && !skipped(n, root)) nodes.push(n);
      }
      var seen = {};
      nodes.forEach(function (node) { linkTextNode(node, index, ownAddress || '', ownWords || [], seen); });
    });
  };

  // "#fbi, #equipment" or ["#fbi", "#equipment"] -> a row of small links.
  // A click on one shows everything on the site that carries that tag.
  window.renderTagList = function (tags) {
    if (typeof tags === 'string') tags = tags.split(',');
    var clean = [];
    (tags || []).forEach(function (t) {
      t = String(t).trim().toLowerCase();
      if (!t) return;
      if (t.charAt(0) !== '#') t = '#' + t;
      if (clean.indexOf(t) < 0) clean.push(t);
    });
    if (!clean.length) return null;
    var row = document.createElement('div');
    row.className = 'tag-list';
    clean.forEach(function (t) {
      var a = document.createElement('a');
      a.className = 'tag-chip';
      a.href = 'search.html?q=' + encodeURIComponent(t);
      a.textContent = t;
      row.appendChild(a);
    });
    return row;
  };
})();
