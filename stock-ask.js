/* BIW Field Tools — "did you install these?" (v3.22.0). Shown on the home page and the Stock page after a time sheet.
   The stock changes only when the engineer presses the confirm button. */
(function (g) {
  'use strict';
  var S = g.BIWStock; if (!S) return;
  var box = null, later = {};
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function css() {
    if (document.getElementById('stkCss')) return;
    var s = el('style'); s.id = 'stkCss';
    s.textContent = '#stkAsk{position:fixed;top:0;left:0;right:0;bottom:0;z-index:90;display:flex;align-items:flex-end;justify-content:center;background:rgba(15,23,25,.6);direction:rtl;text-align:right;font:16px/1.55 -apple-system,"SF Arabic","Segoe UI",Tahoma,Arial,sans-serif;color:#17262B}' +
      '#stkAsk *{box-sizing:border-box}#stkAsk .in{width:100%;max-width:640px;max-height:90vh;overflow:auto;background:#F3F5F2;border-radius:18px 18px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}' +
      '#stkAsk h2{margin:0 0 2px;font-size:20px}#stkAsk p{margin:0 0 10px;color:#5B6B6E}#stkAsk bdi{direction:ltr;unicode-bidi:isolate;white-space:nowrap;font-weight:700}' +
      '#stkAsk label{display:flex;align-items:center;gap:12px;min-height:48px;padding:8px 12px;margin:6px 0;background:#fff;border:1px solid #D6DDD8;border-radius:12px;color:#17262B}#stkAsk label input{width:22px;height:22px;flex:none}' +
      '#stkAsk small{display:block;color:#8A4A00;font-size:14px}#stkAsk .q{margin-top:14px;padding-top:12px;border-top:1px solid #D6DDD8;font-weight:700}#stkAsk .o{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}' +
      '#stkAsk button{font:inherit;font-weight:600;min-height:48px;padding:8px 16px;border-radius:12px;border:1.5px solid #17262B;background:#fff;color:#17262B;cursor:pointer}#stkAsk button.on{background:#17262B;color:#fff}' +
      '#stkAsk .sn{font-weight:400}#stkAsk .c{background:#fff;border:1.5px solid #8A4A00;border-radius:12px;padding:12px;margin:8px 0}#stkAsk .c p{margin:4px 0}#stkAsk .c .o{margin:6px 0}#stkAsk .t{font-weight:700}#stkAsk button:disabled{opacity:.4}#stkAsk .tx{width:100%;min-height:48px;font:inherit;padding:8px 12px;border:1.5px solid #AEBBB6;border-radius:10px;background:#fff;color:#17262B}#stkAsk .pi{margin-inline-start:auto;min-height:44px;padding:4px 10px;font-size:13px;flex:none}#stkAsk .pi.on{background:#B5533C;border-color:#B5533C}#stkAsk .e{display:flex;gap:8px;margin-top:14px}#stkAsk .e button{flex:1}#stkAsk .e .go{flex:2;background:#F59E0B;border-color:#F59E0B;color:#17262B}#stkAsk [hidden]{display:none}#stkAsk .er{color:#B3122A;font-weight:700;margin-top:10px}#stkAsk .w,#stkAsk p.w{color:#8A4A00;margin:6px 0}';
    document.head.appendChild(s);
  }
  function close() { if (box) { box.remove(); box = null; } }
  function frame() { css(); close(); box = el('div'); box.id = 'stkAsk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); var w = el('div', 'in'); box.appendChild(w); document.body.appendChild(box); return w; }
  function dmy(s) { return s ? s.slice(8) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }
  function next() {
    if (box) return; var d = S.load();
    var p = d.pending.filter(function (x) { return !later[x.id]; })[0];
    if (p) ask(d, p);
  }
  function ask(d, p) {
    var s = p.s, job = S.findJob(d, s), w = frame(), me = S.me(), L = S.lines(s.items), mem = (job && job.mem) || {}, sst = {}, Q = [], er = el('div', 'er'); er.hidden = true;
    var mates = (s.eng || []).filter(function (n) { return n && n !== me; }), used = {};
    if (job && job.sst) Object.keys(job.sst).forEach(function (k) { sst[k] = job.sst[k]; });
    var h = el('h2'); h.appendChild(document.createTextNode('ركبت هذي القطع في حفرة ')); h.appendChild(el('bdi', '', String(s.well).toUpperCase())); h.appendChild(document.createTextNode('؟')); w.appendChild(h);
    w.appendChild(el('p', '', 'من التايم شيت ' + dmy(s.to || s.from) + (mates.length ? '. معك في الجوب: ' + mates.map(S.short).join('، ') + '. ينخصم اللي من عندك بس.' : '.') + ' بتنكتب SIGNED OFF، إلا اللي تضغط عليها PENDING ISSUE.'));
    function mineNow(r) { return !!(job && r.ts === job.id && r.status === S.ST.INST); }
    function free(r) { return !used[r.id] && (r.status === S.ST.TRUCK && !S.isIssue(r) || mineNow(r)); }
    function pill(parent, text, on, f) { var b = el('button', on ? 'on' : '', text); b.type = 'button'; b.setAttribute('aria-pressed', !!on); b.onclick = function () { er.hidden = true; f(); }; parent.appendChild(b); return b; }
    function piece(q) {   /* قطعة مؤكدة إنها في ستوكه */
      var l = el('label'), c = el('input'), t = el('span'), b = el('button', 'pi' + (q.bad ? ' on' : ''), 'PENDING ISSUE'); c.type = 'checkbox'; c.checked = q.on; b.type = 'button'; b.setAttribute('aria-pressed', !!q.bad);
      t.appendChild(el('bdi', '', q.pn)); if (q.sn) { t.appendChild(el('br')); t.appendChild(el('bdi', 'sn', 'S/N ' + q.sn)); }
      c.onchange = function () { q.on = c.checked; ssts(); };
      b.onclick = function (ev) { ev.preventDefault(); q.bad = !q.bad; b.className = 'pi' + (q.bad ? ' on' : ''); b.setAttribute('aria-pressed', !!q.bad); };
      l.appendChild(c); l.appendChild(t); l.appendChild(b); w.appendChild(l);
    }
    function where(box, q) {   /* وين جايبنها؟ */
      box.appendChild(el('p', '', 'من وين جبتها؟')); var o = el('div', 'o'); box.appendChild(o);
      ['IBD Store'].concat(S.ENGINEERS.filter(function (n) { return n !== me; }).map(S.short)).forEach(function (n) { pill(o, n, q.from === n, function () { q.from = n; q.other = false; q.draw(); }); });
      pill(o, 'أخرى', q.other, function () { q.other = true; q.from = ''; q.draw(); });
      if (q.other) { var i = el('input', 'tx'); i.type = 'text'; i.maxLength = 60; i.value = q.from; i.setAttribute('aria-label', 'من وين جبتها'); i.placeholder = 'اكتب من وين'; i.oninput = function () { q.from = i.value.trim(); }; box.appendChild(i); }
    }
    function others() { return mates.length ? mates.map(function (n) { return 'من عند ' + S.short(n); }) : ['مب من عندي']; }

    /* 1) اللي لها سيريال */
    L.filter(function (x) { return x.sn; }).forEach(function (x) {
      var r = S.bySn(d, x.sn, x.pn, job && job.id), key = x.pn + '|' + x.sn;
      if (r && free(r)) { used[r.id] = 1; var a = { pn: x.pn, sn: x.sn, on: true, bad: mineNow(r) && S.isIssue(r) }; Q.push(a); piece(a); return; }
      if (r && r.status === S.ST.TRUCK) { var wn = el('div', 'w', ''); wn.appendChild(el('bdi', '', x.pn + ' ' + x.sn)); wn.appendChild(document.createTextNode(' عليها PENDING ISSUE، ما بتنخصم.')); w.appendChild(wn); return; }
      var q = { pn: x.pn, sn: x.sn, ask: 1, act: mem[key] || '', from: '', key: key }; Q.push(q);
      var c = el('div', 'c'); w.appendChild(c);
      q.draw = function () {
        c.textContent = ''; var t = el('div', 't'); t.appendChild(el('bdi', '', x.pn)); t.appendChild(el('br')); t.appendChild(el('bdi', 'sn', 'S/N ' + x.sn)); c.appendChild(t);
        c.appendChild(el('p', 'w', r ? 'هذا السيريال مكتوب عندك ' + r.status + (r.well ? ' · ' + r.well : '') + (r.note ? ' · ' + r.note : '') + '. إيش الصحيح؟' : 'هذا السيريال مب موجود في ستوكك. إيش الصحيح؟'));
        var o = el('div', 'o'); c.appendChild(o);
        others().forEach(function (n) { pill(o, n, q.act === n, function () { q.act = n; q.draw(); ssts(); }); });
        pill(o, 'السيريال غلط', q.act === 'fix', function () { q.act = 'fix'; q.fix = ''; q.draw(); ssts(); });
        pill(o, 'من عندي، سجله', q.act === 'add', function () { q.act = 'add'; q.draw(); ssts(); });
        if (q.act === 'fix') {
          var mine = d.rows.filter(function (y) { return y.sn && free(y) && S.pnKey(y.pn) === S.pnKey(x.pn); }); c.appendChild(el('p', '', mine.length ? 'أي واحد ركبت؟ هذي ' + x.pn + ' اللي عندك:' : 'ما عندك ولا ' + x.pn + ' في السيارة. اكتب السيريال الصحيح:'));
          if (mine.length) { var m = el('div', 'o'); c.appendChild(m); mine.forEach(function (y) { pill(m, y.sn, q.fix === y.sn, function () { q.fix = y.sn; q.draw(); }); }); }
          else { var i = el('input', 'tx'); i.type = 'text'; i.inputMode = 'numeric'; i.setAttribute('aria-label', 'السيريال الصحيح'); i.value = q.fix || ''; i.oninput = function () { q.fix = S.cleanSn(i.value); }; c.appendChild(i); }
          c.appendChild(el('p', '', 'وصحح السيريال في التايم شيت بعد، وطلعه مرة ثانية.'));
        }
        if (q.act === 'add') where(c, q);
      }; q.draw();
    });

    /* 2) اللي بدون سيريال */
    var by = {}, ord = []; L.filter(function (x) { return !x.sn; }).forEach(function (x) { var k = S.pnKey(x.pn); if (!by[k]) { by[k] = { pn: x.pn, n: 0 }; ord.push(k); } by[k].n++; });
    ord.forEach(function (k) {
      var g0 = by[k], have = d.rows.filter(function (r) { return !r.sn && S.pnKey(r.pn) === k && free(r); });
      if (mates.length) {   /* جوب مشترك: ما نقدر نعرف من عند من، فنسأل */
        var q = { pn: g0.pn, cnt: 1, n: mem['#' + k], key: '#' + k }; Q.push(q); var c = el('div', 'c'); w.appendChild(c);
        q.draw = function () {
          c.textContent = ''; var t = el('div', 't'); t.appendChild(document.createTextNode('كم من عندك من ')); t.appendChild(el('bdi', '', g0.pn)); t.appendChild(document.createTextNode('؟')); c.appendChild(t);
          c.appendChild(el('p', '', 'في التايم شيت ' + g0.n + '، وباقي عندك ' + have.length)); var o = el('div', 'o'); c.appendChild(o);
          for (var n = 0; n <= g0.n; n++) (function (n) { pill(o, n ? String(n) : 'ولا وحدة', q.n === n, function () { q.n = n; q.draw(); ssts(); }).disabled = n > have.length; })(n);
        }; if (q.n > have.length) q.n = undefined; q.draw(); return;
      }
      have.sort(function (a, b) { return (mineNow(b) ? 1 : 0) - (mineNow(a) ? 1 : 0); });
      for (var i = 0; i < Math.min(g0.n, have.length); i++) { var a = { pn: g0.pn, sn: '', on: true, bad: mineNow(have[i]) && S.isIssue(have[i]) }; Q.push(a); piece(a); }
      var miss = g0.n - have.length;
      if (miss > 0) { var z = { pn: g0.pn, sn: '', ask: 1, act: mem['-' + k] || '', from: '', times: miss, key: '-' + k }; Q.push(z); var c2 = el('div', 'c'); w.appendChild(c2);
        z.draw = function () { c2.textContent = ''; var t = el('div', 't'); t.appendChild(el('bdi', '', g0.pn + ' ×' + miss)); c2.appendChild(t); c2.appendChild(el('p', 'w', 'زيادة عن اللي في ستوكك. إيش الصحيح؟')); var o = el('div', 'o'); c2.appendChild(o);
          pill(o, 'مب من عندي', z.act === 'مب من عندي', function () { z.act = 'مب من عندي'; z.draw(); }); pill(o, miss > 1 ? 'من عندي، سجلهن' : 'من عندي، سجله', z.act === 'add', function () { z.act = 'add'; z.draw(); }); if (z.act === 'add') where(c2, z); }; z.draw(); }
    });

    /* 3) الـSST: ما ينكتب في التايم شيت */
    var need = {}, qs = el('div'); w.appendChild(qs);
    function ssts() {
      need = {}; L.forEach(function (x) { var k = S.sstFor(x.pn); if (!k) return; var gone = Q.some(function (q) { return q.sn && q.sn === x.sn && q.pn === x.pn && q.on === false; }); if (!gone) need[k] = need[k] || x.pn; });
      L.forEach(function (x) { var k = S.canon(x.pn).pn; if (/^SST /.test(k)) delete need[k]; });   /* كتبه بيده في التايم شيت */
      Object.keys(sst).forEach(function (k) { if (!need[k]) delete sst[k]; });
      qs.textContent = '';
      Object.keys(need).sort().forEach(function (k) {
        var q = el('div', 'q'), left = d.rows.filter(function (r) { return S.pnKey(r.pn) === S.pnKey(k) && (r.status === S.ST.TRUCK && !S.isIssue(r) || mineNow(r)); }).length;
        q.appendChild(document.createTextNode(mates.length ? 'هل ركبت من عندك ' : 'هل ركبت ')); q.appendChild(el('bdi', '', k)); q.appendChild(document.createTextNode('؟ لأن فيه ')); q.appendChild(el('bdi', '', need[k])); qs.appendChild(q);
        qs.appendChild(el('p', '', 'باقي عندك ' + left)); var o = el('div', 'o'), top = Math.max(2, Math.min(left, 6)); qs.appendChild(o);
        for (var n = 0; n <= top; n++) (function (n) { pill(o, n === 0 ? 'لا' : 'نعم، ' + n, sst[k] === n, function () { sst[k] = n; er.hidden = true; ssts(); }).disabled = n > left; })(n);
      });
    }
    ssts(); w.appendChild(er);
    var e = el('div', 'e'), go = el('button', 'go', 'نعم، متأكد'), no = el('button', '', 'بعدين'); go.type = no.type = 'button';
    function stop(x) { er.textContent = x; er.hidden = false; er.scrollIntoView({ block: 'nearest' }); }
    go.onclick = function () {
      var want = [], add = [], keep = {}, fixed = {}, i, q;
      for (i = 0; i < Q.length; i++) {
        q = Q[i]; var nm = q.pn + (q.sn ? ' ' + q.sn : '');
        if (q.cnt) { if (q.n === undefined) return stop('جاوب كم من عندك من ' + nm + '.'); keep[q.key] = q.n; for (var n = 0; n < q.n; n++) want.push({ pn: q.pn, sn: '' }); continue; }
        if (!q.ask) { if (q.on) want.push({ pn: q.pn, sn: q.sn, job: q.bad ? 'PENDING ISSUE' : 'SIGNED OFF' }); continue; }
        if (!q.act) return stop('جاوب عن ' + nm + ' أول.');
        if (q.act === 'fix') {
          if (!q.fix) return stop('اختر السيريال الصحيح بدل ' + q.sn + '.');
          var r = S.bySn(d, q.fix, q.pn, job && job.id); if (!r || !free(r) || fixed[q.fix]) return stop('السيريال ' + q.fix + ' مب موجود في سيارتك. إذا هو من عندك اختر «من عندي، سجله».');
          fixed[q.fix] = 1; want.push({ pn: q.pn, sn: q.fix, job: 'SIGNED OFF' });
        } else if (q.act === 'add') {
          if (!q.from) return stop('قل من وين جبت ' + nm + '.');
          for (n = 0; n < (q.times || 1); n++) { add.push({ pn: q.pn, sn: q.sn, from: q.from }); want.push({ pn: q.pn, sn: q.sn, job: 'SIGNED OFF' }); }
        } else keep[q.key] = q.act;
      }
      var left = Object.keys(need).filter(function (k) { return sst[k] === undefined; });
      if (left.length) return stop('جاوب على سؤال ' + left.join(' و ') + ' أول.');
      var x = S.load(); if (!x.pending.some(function (y) { return y.id === p.id; })) { close(); return; }
      if (add.length) { var dt = s.from || S.today(), bt = S.batch(x, dt); add.forEach(function (a) { x.rows.push(S.makeRow({ b: bt, pn: S.canon(a.pn).how === 'ok' ? S.canon(a.pn).pn : a.pn, sn: a.sn, recv: dt, note: 'From ' + a.from, first: 'From ' + a.from })); }); }
      S.applySheet(x, s, { want: want, sst: sst, mem: keep }); x.pending = x.pending.filter(function (y) { return y.id !== p.id; });
      try { S.save(x); } catch (err) { alert('ما انحفظ: ذاكرة التليفون ممتلئة.'); return; }
      close(); try { g.dispatchEvent(new Event('biw-stock')); } catch (err) {} next();
    };
    no.onclick = function () { later[p.id] = 1; close(); next(); };
    e.appendChild(go); e.appendChild(no); w.appendChild(e);
  }
  function start() { setTimeout(function () { var id = null; try { id = localStorage.getItem('biw_identity'); } catch (e) {} if (id) next(); }, 500); }
  if (document.readyState === 'complete') start(); else g.addEventListener('load', start);
  g.addEventListener('pageshow', function (e) { if (e.persisted) { later = {}; close(); start(); } });
  g.addEventListener('online', start);
  g.BIWStockAsk = function () { later = {}; close(); next(); };
})(window);
