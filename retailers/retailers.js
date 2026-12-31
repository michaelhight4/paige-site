// Authorized Retailers directory. The list lives in retailers.json so retailers can be added there.
(function () {
  var list = document.getElementById('rt-list');
  var q = document.getElementById('rt-q');
  var count = document.getElementById('rt-count');
  var empty = document.getElementById('rt-empty');
  var updated = document.getElementById('rt-updated');
  var viewBtns = Array.prototype.slice.call(document.querySelectorAll('.rt-views button'));
  var data = null;
  var view = 'grouped';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(href, text, cls) {
    var a = el('a', cls, text);
    a.href = href;
    if (/^https?:/.test(href) && href.indexOf('paigegames.net') === -1) { a.rel = 'noopener'; a.target = '_blank'; }
    return a;
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function gameNames(g) { return [g.title].concat(g.aliases || []); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  function retailerMatches(r, term) {
    if (!term) return true;
    if (norm(r.name).indexOf(term) !== -1) return true;
    // An all-projects retailer belongs in the results whenever the search names a game.
    if (r.scope === 'all' && data.retailers.some(function (o) {
      return (o.games || []).some(function (g) { return gameNames(g).some(function (n) { return norm(n).indexOf(term) !== -1; }); });
    })) return true;
    return (r.games || []).some(function (g) {
      return gameNames(g).some(function (n) { return norm(n).indexOf(term) !== -1; });
    });
  }

  function card(r, term) {
    var c = el('article', 'rt-card' + (r.scope === 'all' ? ' all' : ''));
    var head = el('div', 'rt-head');
    head.appendChild(el('div', 'rt-badge', r.name.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase() || 'P'));
    var t = el('div');
    var h = el('h3', 'rt-name');
    h.appendChild(link(r.url, r.name));
    t.appendChild(h);
    t.appendChild(el('span', 'rt-tag', r.scope === 'all' ? 'All Paige Industries projects' : 'Specific games only'));
    head.appendChild(t);
    c.appendChild(head);
    if (r.note) c.appendChild(el('p', 'rt-note', r.note));
    if (r.scope === 'all') {
      c.appendChild(el('p', 'rt-allgames', 'Authorized for every Paige Industries game and app.'));
    } else {
      var ul = el('ul', 'rt-games');
      var retailerHit = !term || norm(r.name).indexOf(term) !== -1;
      (r.games || []).forEach(function (g) {
        var hit = retailerHit || gameNames(g).some(function (n) { return norm(n).indexOf(term) !== -1; });
        if (!hit) return;
        var li = el('li');
        var a = link(g.url, g.title);
        a.appendChild(el('span', 'ext', host(g.url) + ' \u2197'));
        li.appendChild(a);
        ul.appendChild(li);
      });
      c.appendChild(ul);
    }
    return c;
  }

  function group(title, sub, items, term) {
    var s = el('section', 'rt-group');
    s.appendChild(el('h2', null, title));
    s.appendChild(el('p', 'rt-sub', sub));
    var grid = el('div', 'rt-cards');
    items.forEach(function (r) { grid.appendChild(card(r, term)); });
    s.appendChild(grid);
    return s;
  }

  function byGame(term) {
    var map = {};
    var order = [];
    function key(g) { return g.key || norm((g.aliases && g.aliases[0]) || g.title); }
    data.retailers.forEach(function (r) {
      if (r.scope === 'all') return;
      (r.games || []).forEach(function (g) {
        var k = key(g);
        if (!map[k]) { map[k] = { title: g.display || g.title, names: gameNames(g).slice(), entries: [] }; order.push(k); }
        gameNames(g).forEach(function (n) { if (map[k].names.indexOf(n) === -1) map[k].names.push(n); });
        map[k].entries.push({ retailer: r, game: g });
      });
    });
    var allScope = data.retailers.filter(function (r) { return r.scope === 'all'; });
    var wrap = el('div', 'rt-bygame');
    var shown = 0;
    order.sort(function (a, b) { return map[a].title.localeCompare(map[b].title); }).forEach(function (k) {
      var item = map[k];
      var gameHit = !term || item.names.some(function (n) { return norm(n).indexOf(term) !== -1; });
      var entries = item.entries.filter(function (e) { return gameHit || norm(e.retailer.name).indexOf(term) !== -1; });
      if (!entries.length) return;
      shown++;
      var box = el('div', 'rt-game');
      box.appendChild(el('h3', null, item.title));
      var ul = el('ul');
      allScope.forEach(function (r) {
        var li = el('li');
        li.appendChild(link(r.url, r.name));
        li.appendChild(el('small', null, 'Authorized for all projects'));
        ul.appendChild(li);
      });
      entries.forEach(function (e) {
        var li = el('li');
        li.appendChild(link(e.game.url, e.retailer.name));
        li.appendChild(el('small', null, e.game.title));
        ul.appendChild(li);
      });
      box.appendChild(ul);
      wrap.appendChild(box);
    });
    return { node: wrap, shown: shown };
  }

  function render() {
    if (!data) return;
    var term = norm(q.value);
    list.innerHTML = '';
    var shown = 0;
    if (view === 'games') {
      var res = byGame(term);
      shown = res.shown;
      if (shown) list.appendChild(res.node);
      count.textContent = shown + (shown === 1 ? ' game' : ' games') + ' shown';
    } else {
      var matches = data.retailers.filter(function (r) { return retailerMatches(r, term); });
      var all = matches.filter(function (r) { return r.scope === 'all'; });
      var some = matches.filter(function (r) { return r.scope !== 'all'; });
      if (all.length) list.appendChild(group('Authorized for all Paige Industries projects', 'These sources may distribute every Paige Industries game and app.', all, term));
      if (some.length) list.appendChild(group('Authorized for specific games only', 'Each retailer below is authorized only for the games listed under it.', some, term));
      shown = matches.length;
      count.textContent = shown + (shown === 1 ? ' retailer' : ' retailers') + ' shown';
    }
    empty.hidden = shown !== 0;
  }

  viewBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      view = b.getAttribute('data-view');
      viewBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      render();
    });
  });
  q.addEventListener('input', render);

  fetch('/retailers/retailers.json', { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) throw new Error('retailers.json ' + r.status);
    return r.json();
  }).then(function (d) {
    data = d;
    if (d.updated) updated.textContent = 'List last updated ' + d.updated + '.';
    render();
  }).catch(function () {
    list.innerHTML = '';
    list.appendChild(el('p', 'rt-empty', 'The retailer list could not be loaded. Please refresh the page.'));
  });
})();
