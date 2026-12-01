/* The search box in the menu, and the results page (search.html).

   What a search finds, best matches first within each kind:
     1. entries whose name is the word searched for ("Brody", "Fort McDowell");
     2. entries that carry it as a tag ("fbi" finds everything tagged #fbi);
     3. entries and sessions whose text mentions it. A search for a person,
        place or object also finds the texts that mention it under another
        form of its name: "Chuck Brody" finds the session where he is "Brody".

   A word that starts with # must be a whole tag: "#fbi" finds only what is
   tagged #fbi. Several words narrow the search: each must match. */
(function () {
  var INDEX_URL = 'search_index.json';
  var _index = null;
  var _loadPromise = null;

  function loadIndex() {
    if (_index) return Promise.resolve(_index);
    if (_loadPromise) return _loadPromise;
    _loadPromise = fetch(INDEX_URL)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) { _index = data; return data; });
    return _loadPromise;
  }

  // The kinds of result, in the order they are listed.
  var KINDS = [
    { type: 'character', one: 'Person',      many: 'Personer' },
    { type: 'location',  one: 'Sted',        many: 'Steder' },
    { type: 'object',    one: 'Genstand',    many: 'Genstande' },
    { type: 'agency',    one: 'Forkortelse', many: 'Alfabetsuppe' },
    { type: 'session',   one: 'Session',     many: 'Sessions' },
    { type: 'media',     one: 'Materiale',   many: 'Materiale' }
  ];

  function kindOf(type) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].type === type) return KINDS[i];
    return KINDS[KINDS.length - 1];
  }

  function lower(s) { return String(s || '').toLowerCase(); }

  // Does the text hold the phrase at the start of a word? "sag" is found in
  // "sagen" but not in "drabssagen".
  function holds(text, phrase) {
    var from = 0;
    while (true) {
      var i = text.indexOf(phrase, from);
      if (i < 0) return false;
      if (i === 0 || !/[\p{L}\p{N}]/u.test(text.charAt(i - 1))) return true;
      from = i + 1;
    }
  }

  // How well one item answers one phrase:
  //   3 = it is the item's name, or another form of the name
  //   2 = it is one of the item's tags, or its group or category
  //   1 = it stands in the item's text
  //   0 = not at all
  // A phrase that starts with # must be a whole tag.
  function scorePhrase(item, phrase, tagNames) {
    var tags = (item.tags || []).map(lower);
    if (phrase.charAt(0) === '#') return tags.indexOf(phrase) >= 0 ? 2 : 0;
    var names = [item.name || item.title].concat(item.aliases || []).map(lower);
    if (names.some(function (n) { return holds(n, phrase); })) return 3;
    var asTag = phrase.replace(/\s+/g, '_');
    if (tags.some(function (t) { return t.indexOf(asTag) >= 0; })) return 2;
    // A case tag also answers to the case's name: "sag 01".
    if (tags.some(function (t) { return tagNames[t] && holds(lower(tagNames[t]), phrase); })) return 2;
    if (holds(lower(item.group), phrase)) return 2;
    if (holds(lower(item.title), phrase)) return 2;
    if (holds(lower(item.body), phrase)) return 1;
    return 0;
  }

  function search(data, q) {
    var phrase = lower(q).trim().replace(/\s+/g, ' ');
    if (!phrase) return [];
    var items = data.items || [];
    var tagNames = data.tag_names || {};
    var words = phrase.split(' ');

    // First the words as one phrase. Several tags are always taken one by one.
    var severalTags = words.length > 1 && words.every(function (w) { return w.charAt(0) === '#'; });
    var scores = items.map(function (item) { return severalTags ? 0 : scorePhrase(item, phrase, tagNames); });

    // If nothing holds the whole phrase, each word must match on its own,
    // and the weakest word decides.
    if (words.length > 1 && !scores.some(function (s) { return s > 0; })) {
      scores = items.map(function (item) {
        var worst = 3;
        for (var i = 0; i < words.length; i++) {
          var s = scorePhrase(item, words[i], tagNames);
          if (s === 0) return 0;
          if (s < worst) worst = s;
        }
        return worst;
      });
    }

    // Texts that mention an entry found by name, whatever form of the name
    // they use.
    var named = {};
    items.forEach(function (item, i) { if (scores[i] === 3) named[item.url] = true; });
    items.forEach(function (item, i) {
      if (scores[i] > 0) return;
      if ((item.refs || []).some(function (url) { return named[url]; })) scores[i] = 1;
    });

    var results = [];
    items.forEach(function (item, i) {
      if (scores[i] > 0) results.push({ item: item, score: scores[i], order: i });
    });
    results.sort(function (a, b) { return (b.score - a.score) || (a.order - b.order); });
    return results;
  }

  var input = document.getElementById('search-input');
  var dropdown = document.getElementById('search-dropdown');

  if (!input) return;

  function goToResults(q) {
    window.location.href = 'search.html?q=' + encodeURIComponent(q);
  }

  // Enter shows the full list of results.
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      var q = input.value.trim();
      if (q) goToResults(q);
    } else if (e.key === 'Escape') {
      dropdown.style.display = 'none';
    }
  });

  function addSuggestion(text, note, onPick) {
    var div = document.createElement('div');
    div.className = 'search-dropdown-item';
    div.textContent = text;
    if (note) {
      var span = document.createElement('span');
      span.className = 'search-dropdown-note';
      span.textContent = note;
      div.appendChild(span);
    }
    div.addEventListener('mousedown', function (e) {
      e.preventDefault();
      dropdown.style.display = 'none';
      onPick();
    });
    dropdown.appendChild(div);
  }

  // Suggestions while typing: entries whose name matches, which a click
  // opens directly, and tags, which a click searches for.
  input.addEventListener('input', function () {
    var val = input.value.trim();
    if (val.length < 2) {
      dropdown.style.display = 'none';
      return;
    }
    loadIndex().then(function (data) {
      if (input.value.trim() !== val) return;
      var q = lower(val);
      dropdown.innerHTML = '';
      var shown = 0;

      if (q.charAt(0) !== '#') {
        var starts = [], contains = [];
        (data.items || []).forEach(function (item) {
          if (item.type === 'media' || item.type === 'session') return;
          var forms = [item.name || item.title].concat(item.aliases || []).map(lower);
          if (forms.some(function (f) { return f.indexOf(q) === 0; })) starts.push(item);
          else if (forms.some(function (f) { return f.indexOf(q) > 0; })) contains.push(item);
        });
        starts.concat(contains).slice(0, 8).forEach(function (item) {
          addSuggestion(item.name || item.title, kindOf(item.type).one, function () {
            window.location.href = item.url;
          });
          shown++;
        });
      }

      var bare = q.replace(/^#/, '');
      (data.tags || []).filter(function (t) {
        return lower(t).indexOf(bare) >= 0;
      }).slice(0, 6).forEach(function (tag) {
        addSuggestion(tag, 'tag', function () { goToResults(tag); });
        shown++;
      });

      dropdown.style.display = shown ? 'block' : 'none';
    }).catch(function () {
      dropdown.style.display = 'none';
    });
  });

  input.addEventListener('blur', function () {
    setTimeout(function () { dropdown.style.display = 'none'; }, 150);
  });

  // The rest only runs on the results page.
  if (window.location.pathname.replace(/.*\//, '') !== 'search.html') return;

  var params = new URLSearchParams(window.location.search);
  var q = (params.get('q') || '').trim();
  var resultsEl = document.getElementById('search-results');
  var headingEl = document.querySelector('#content h2');

  if (!q || !resultsEl) return;

  input.value = q;
  resultsEl.innerHTML = '<p>Søger…</p>';

  function renderResult(result) {
    var item = result.item;
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = item.url;
    a.textContent = item.title;
    if (item.type === 'session' && item.name) a.textContent = item.title + ': ' + item.name.replace(/^Session \d+:\s*/, '');
    if (item.new_tab) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    li.appendChild(a);
    if (result.score === 1) {
      var note = document.createElement('span');
      note.className = 'note';
      note.textContent = 'nævnt i teksten';
      li.appendChild(note);
    }
    var tags = window.renderTagList ? window.renderTagList(item.tags) : null;
    if (tags) li.appendChild(tags);
    return li;
  }

  loadIndex().then(function (data) {
    var results = search(data, q);
    var label = results.length + (results.length === 1 ? ' resultat' : ' resultater');
    if (headingEl) headingEl.textContent = 'Søgning: ' + q + ' (' + label + ')';

    resultsEl.innerHTML = '';
    if (results.length === 0) {
      var p = document.createElement('p');
      p.textContent = 'Ingen resultater for »' + q + '«.';
      resultsEl.appendChild(p);
      return;
    }

    KINDS.forEach(function (kind) {
      var mine = results.filter(function (r) { return kindOf(r.item.type) === kind; });
      if (!mine.length) return;
      var h3 = document.createElement('h3');
      h3.textContent = kind.many + ' (' + mine.length + ')';
      resultsEl.appendChild(h3);
      var ul = document.createElement('ul');
      ul.className = 'file-list search-list';
      mine.forEach(function (r) { ul.appendChild(renderResult(r)); });
      resultsEl.appendChild(ul);
    });
  }).catch(function () {
    resultsEl.innerHTML = '<p style="color:#888">Søgeindekset kunne ikke hentes. Prøv at genindlæse siden.</p>';
  });
})();
