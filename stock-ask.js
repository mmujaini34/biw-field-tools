/* BIW Field Tools — "did you install these?" (v3.20.0). Shown on the home page and the Stock page after a time sheet.
   The stock changes only when the engineer presses the confirm button. */
(function (g) {
  'use strict';
  var S = g.BIWStock; if (!S) return;
  var box = null, later = {};
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function css() {
    if (document.getElementById('stkCss')) return;
    var s = el('style'); s.id = 'stkCss';
    s.textContent = '#stkAsk{position:fixed;top:0;left:0;right:0;bottom:0;z-index:90;display:flex;align-items:flex-end;justify-content:center;background:rgba(12,18,20,.6);direction:rtl;text-align:right;font:16px/1.55 -apple-system,"SF Arabic","Segoe UI",Tahoma,Arial,sans-serif;color:#17262B}' +
      '#stkAsk *{box-sizing:border-box}#stkAsk .in{width:100%;max-width:640px;max-height:90vh;overflow:auto;background:#F3F5F2;border-radius:18px 18px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}' +
      '#stkAsk h2{margin:0 0 2px;font-size:21px}#stkAsk p{margin:0 0 10px;color:#5B6B6E}#stkAsk bdi{direction:ltr;unicode-bidi:isolate;white-space:nowrap;font-weight:700}' +
      '#stkAsk label{display:flex;align-items:center;gap:12px;min-height:48px;padding:8px 12px;margin:6px 0;background:#fff;border:1px solid #D6DDD8;border-radius:12px;color:#17262B}#stkAsk label input{width:22px;height:22px;flex:none}' +
      '#stkAsk small{display:block;color:#8A4A00;font-size:14px}#stkAsk .q{margin-top:14px;padding-top:12px;border-top:1px solid #D6DDD8;font-weight:700}#stkAsk .o{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}' +
      '#stkAsk button{font:inherit;font-weight:700;min-height:48px;padding:8px 16px;border-radius:12px;border:1.5px solid #17262B;background:#fff;color:#17262B;cursor:pointer}#stkAsk button.on{background:#17262B;color:#fff}' +
      '#stkAsk .sn{font-weight:400}#stkAsk .pi{margin-inline-start:auto;min-height:44px;padding:4px 10px;font-size:13px;flex:none}#stkAsk .pi.on{background:#B5533C;border-color:#B5533C}#stkAsk .e{display:flex;gap:8px;margin-top:14px}#stkAsk .e button{flex:1}#stkAsk .e .go{flex:2;background:#0E6B57;border-color:#0E6B57;color:#fff}#stkAsk [hidden]{display:none}#stkAsk .er{color:#B3122A;font-weight:700;margin-top:10px}#stkAsk .w{color:#8A4A00;margin:6px 0}';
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
    var s = p.s, job = S.findJob(d, s), w = frame(), off = {}, bad = {}, sst = {}, L = S.lines(s.items), need = {};
    var h = el('h2'); h.appendChild(document.createTextNode('ركبت هذي القطع في حفرة ')); h.appendChild(el('bdi', '', String(s.well).toUpperCase())); h.appendChild(document.createTextNode('؟')); w.appendChild(h);
    w.appendChild(el('p', '', 'من التايم شيت ' + dmy(s.to || s.from) + '. شيل الصح عن اللي ما ركبته. بتنكتب SIGNED OFF، إلا اللي تضغط عليها PENDING ISSUE.'));
    var qs = el('div'), er = el('div', 'er'); er.hidden = true;
    function questions() {
      need = {}; L.forEach(function (x, i) { var k = S.sstFor(x.pn); if (k && !off[i]) (need[k] = need[k] || []).push(x.pn); });
      L.forEach(function (x) { var k = S.canon(x.pn).pn; if (/^SST /.test(k)) delete need[k]; });   /* كتبه بيده في التايم شيت */
      Object.keys(sst).forEach(function (k) { if (!need[k]) delete sst[k]; });
      qs.textContent = '';
      Object.keys(need).sort().forEach(function (k) {
        var q = el('div', 'q'), left = d.rows.filter(function (r) { return S.pnKey(r.pn) === S.pnKey(k) && (r.status === S.ST.TRUCK && !S.isIssue(r) || job && r.ts === job.id); }).length;
        q.appendChild(document.createTextNode('هل ركبت ')); q.appendChild(el('bdi', '', k)); q.appendChild(document.createTextNode('؟ لأن فيه ')); q.appendChild(el('bdi', '', need[k][0])); qs.appendChild(q);
        qs.appendChild(el('p', '', 'باقي عندك ' + left));
        var o = el('div', 'o'), top = Math.max(2, Math.min(left, 6));
        for (var n = 0; n <= top; n++) (function (n) {
          var b = el('button', sst[k] === n ? 'on' : '', n === 0 ? 'لا' : n === 1 ? 'نعم، 1' : 'نعم، ' + n); b.type = 'button'; b.setAttribute('aria-pressed', sst[k] === n);
          b.onclick = function () { sst[k] = n; er.hidden = true; questions(); }; b.disabled = n > left; o.appendChild(b);
        })(n);
        qs.appendChild(o);
      });
    }
    var used = {};
    L.forEach(function (x, i) {
      var l = el('label'), c = el('input'), t = el('span'); c.type = 'checkbox'; c.checked = true; t.appendChild(el('bdi', '', x.pn)); if (x.sn) { t.appendChild(el('br')); t.appendChild(el('bdi', 'sn', 'S/N ' + x.sn)); }
      var r = null, why = '';
      if (x.sn) { r = S.bySn(d, x.sn, x.pn, job && job.id); if (r && !(job && r.ts === job.id && r.status === S.ST.INST)) { if (S.isIssue(r)) why = 'عليها PENDING ISSUE، ما بتنخصم'; else if (r.status !== S.ST.TRUCK) why = 'مب في السيارة: ' + r.status + (r.well ? ' ' + r.well : ''); } }
      else { r = d.rows.filter(function (y) { return !used[y.id] && !y.sn && S.pnKey(y.pn) === S.pnKey(x.pn) && (y.status === S.ST.TRUCK && !S.isIssue(y) || job && y.ts === job.id); })[0]; if (r) used[r.id] = 1; }
      if (!r) why = 'مب موجودة في ستوكك، ما بتنخصم';
      if (why) t.appendChild(el('small', '', why));
      c.onchange = function () { if (c.checked) delete off[i]; else off[i] = 1; questions(); };
      l.appendChild(c); l.appendChild(t);
      if (!why) { if (job && r.ts === job.id && S.isIssue(r)) bad[i] = 1;
        var pb = el('button', 'pi' + (bad[i] ? ' on' : ''), 'PENDING ISSUE'); pb.type = 'button'; pb.setAttribute('aria-pressed', !!bad[i]);
        pb.onclick = function (ev) { ev.preventDefault(); if (bad[i]) delete bad[i]; else bad[i] = 1; pb.className = 'pi' + (bad[i] ? ' on' : ''); pb.setAttribute('aria-pressed', !!bad[i]); }; l.appendChild(pb); }
      w.appendChild(l);
    });
    if (job && job.sst) Object.keys(job.sst).forEach(function (k) { sst[k] = job.sst[k]; });
    w.appendChild(qs); questions();
    w.appendChild(er);
    var e = el('div', 'e'), go = el('button', 'go', 'نعم، متأكد'), no = el('button', '', 'بعدين'); go.type = no.type = 'button';
    go.onclick = function () {
      var miss = Object.keys(need).filter(function (k) { return sst[k] === undefined; });
      if (miss.length) { er.textContent = 'جاوب على سؤال ' + miss.join(' و ') + ' أول.'; er.hidden = false; return; }
      var x = S.load(); if (!x.pending.some(function (y) { return y.id === p.id; })) { close(); return; }
      S.applySheet(x, s, { off: off, sst: sst, bad: bad }); x.pending = x.pending.filter(function (y) { return y.id !== p.id; });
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
})(window);
