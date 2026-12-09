/* BIW Field Tools (Oman) — shared parts list for the Time Sheet, Empty TS and Installation Report.
   - One list for everyone, kept on the server (biw-parts edge function) and copied on the phone so it works offline.
   - The list built into each page is only the fallback for a device that never reached the server.
   - A part an engineer types by hand (Manual Entry) is added to the list for everyone; made offline it waits and goes up when the internet is back.
   - Management adds / edits / deletes parts from the admin page.
   - Order never changes (server id). A deleted part stays in the list hidden, so a report already made with it still shows it. */
(function (g) {
  'use strict';
  if (g.OMParts) return;

  var FN = 'https://szomlyrlpznrdyewknec.supabase.co/functions/v1/biw-parts';
  var TOKEN = 'biw-fss-2026';
  var CACHE = 'biw_parts_cache', PENDING = 'biw_parts_pending', IDK = 'biw_identity';
  var ENGINEERS = ['Mohammed Mujaini', 'Said Mujaini', 'Hamed Sadi', 'Mohammed Busaidi', 'Omar Al Husaini'];

  function getJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function setJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pkey(v) { return String(v == null ? '' : v).replace(/[\s'"`<>\\]+/g, '').toUpperCase().slice(0, 40); }
  function dclean(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 90); }
  function norm(x) {
    return { desc: dclean(x.desc), part: pkey(x.part), serialRequired: x.serialRequired !== false, id: x.id, deleted: !!x.deleted };
  }
  function me() { var n = null; try { n = localStorage.getItem(IDK); } catch (e) {} return ENGINEERS.indexOf(n) !== -1 ? n : null; }

  var target = null;        /* the page's own parts array (filled in place) */
  var server = null;        /* last list from the server (or null = never reached it) */
  var listeners = [];
  var c = getJSON(CACHE, null);
  if (c && Array.isArray(c.items) && c.items.length) server = c.items.map(norm);

  /* server list + parts still waiting to go up */
  function compose() {
    var base = server ? server.map(function (x) { return norm(x); })
                      : (target ? target.filter(function (x) { return !x.pending; }).map(function (x, i) { var y = norm(x); if (y.id == null) y.id = i + 1; return y; }) : []);
    getJSON(PENDING, []).forEach(function (p) {
      var k = pkey(p.part), live = null, dead = null;
      base.forEach(function (x) { if (x.part === k) { if (x.deleted) { if (!dead) dead = x; } else if (!live) live = x; } });
      if (live) return;
      if (dead) { dead.deleted = false; dead.desc = dclean(p.desc); dead.serialRequired = p.serialRequired !== false; return; }
      base.push({ desc: dclean(p.desc), part: k, serialRequired: p.serialRequired !== false, id: 'L' + p.lid, deleted: false, pending: true });
    });
    return base;
  }

  /* puts the list into the page array in place; tells the page where each old row moved to */
  function apply() {
    if (!target) return;
    var next = compose();
    var old = target.map(function (x) { return { id: x.id, part: x.part }; });
    var map = {}, changed = old.length !== next.length;
    old.forEach(function (o, i) {
      var j = -1, k;
      if (o.id != null) for (k = 0; k < next.length; k++) if (next[k].id === o.id) { j = k; break; }
      if (j === -1) for (k = 0; k < next.length; k++) if (next[k].part === o.part && !next[k].deleted) { j = k; break; }
      if (j === -1) for (k = 0; k < next.length; k++) if (next[k].part === o.part) { j = k; break; }
      map[i] = j;
      if (j !== i) changed = true;
    });
    if (!changed) {
      for (var i = 0; i < next.length; i++) {
        var a = target[i], b = next[i];
        if (!a || a.part !== b.part || a.desc !== b.desc || a.serialRequired !== b.serialRequired || !!a.deleted !== b.deleted || a.id !== b.id) { changed = true; break; }
      }
    }
    if (!changed) return;
    Array.prototype.splice.apply(target, [0, target.length].concat(next));
    listeners.forEach(function (f) { try { f(map); } catch (e) {} });
  }

  function post(action, body, ms) {
    var ctl = ('AbortController' in g) ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 12000) : null;
    return fetch(FN + '?a=' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-app-token': TOKEN },
      body: JSON.stringify(body || {}), signal: ctl ? ctl.signal : undefined, cache: 'no-store'
    }).then(function (r) {
      if (t) clearTimeout(t);
      return r.json().catch(function () { return {}; }).then(function (j) { j.__status = r.status; return j; });
    }, function (e) { if (t) clearTimeout(t); throw e; });
  }

  function accept(j) {
    if (!j || !j.ok || !Array.isArray(j.items) || !j.items.length) return false;
    server = j.items.map(norm);
    setJSON(CACHE, { items: server, at: Date.now() });
    apply();
    return true;
  }

  var flushing = null;
  function flush() {
    if (flushing) return flushing;
    if (g.navigator && navigator.onLine === false) return Promise.resolve(false);
    flushing = (function next() {
      var q = getJSON(PENDING, []);
      if (!q.length) return Promise.resolve(true);
      var p = q[0];
      return post('add', { by: p.by, part: p.part, desc: p.desc, serialRequired: p.serialRequired !== false }).then(function (j) {
        if (j && (j.ok || (j.__status >= 400 && j.__status < 500))) {   /* done, or refused for good: take it off the queue */
          var cur = getJSON(PENDING, []);
          if (cur.length && cur[0].lid === p.lid) { cur.shift(); setJSON(PENDING, cur); }
          if (!(j.ok && accept(j))) apply();
          return next();
        }
        return false;
      }, function () { return false; });
    })().then(function (r) { flushing = null; return r; }, function () { flushing = null; return false; });
    return flushing;
  }

  function refresh() {
    if (g.navigator && navigator.onLine === false) return Promise.resolve(false);
    return flush().then(function () { return post('list', {}).then(accept, function () { return false; }); });
  }

  var api = {
    /* the page hands over its built-in list; it is replaced (in place) by the shared list */
    bind: function (arr) { target = arr; apply(); return arr; },
    /* live parts only (for search lists) */
    live: function () { return (target || []).filter(function (x) { return !x.deleted; }); },
    /* index of a live part by Part Number (falls back to a hidden one) */
    indexOf: function (part) {
      var k = pkey(part), arr = target || [], i;
      for (i = 0; i < arr.length; i++) if (arr[i].part === k && !arr[i].deleted) return i;
      for (i = 0; i < arr.length; i++) if (arr[i].part === k) return i;
      return -1;
    },
    /* engineer typed a part by hand: add it for everyone (registered engineers only) */
    add: function (part, desc, serialRequired) {
      var by = me(), k = pkey(part), d = dclean(desc);
      if (!by || k.length < 2 || d.length < 2) return false;
      if ((target || []).some(function (x) { return x.part === k && !x.deleted; })) return false;
      if (getJSON(PENDING, []).some(function (p) { return pkey(p.part) === k; })) return false;
      var q = getJSON(PENDING, []);
      q.push({ lid: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), by: by, part: k, desc: d, serialRequired: serialRequired !== false, at: Date.now() });
      setJSON(PENDING, q);
      apply();
      setTimeout(flush, 300);
      return true;
    },
    /* management page: put a fresh server list in (after add / edit / delete) */
    setServerList: function (items) { return accept({ ok: true, items: items }); },
    onChange: function (f) { if (typeof f === 'function') listeners.push(f); },
    refresh: refresh,
    flush: flush,
    pending: function () { return getJSON(PENDING, []).length; },
    url: FN, token: TOKEN, post: post, partKey: pkey, descClean: dclean
  };
  g.OMParts = api;

  g.addEventListener('online', function () { setTimeout(refresh, 700); });
  try { document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(refresh, 900); }); } catch (e) {}
  setTimeout(refresh, 600);
})(window);
