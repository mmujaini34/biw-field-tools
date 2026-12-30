/* BIW Field Tools — links the Time Sheet / Empty TS to the engineer's stock (v3.19.0).
   Runs after the PDF is made and never delays or blocks it. Silent when there is no stock on the phone. */
(function (g) {
  'use strict';
  var S = g.BIWStock; if (!S) return;
  var box = null;
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function val(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
  function sheet() {
    var client = ''; try { client = String(selectedClient || ''); } catch (e) {}
    var items = g.TS_ITEMS_FINAL && g.TS_ITEMS_FINAL.length ? g.TS_ITEMS_FINAL : null;
    if (!items) { try { items = savedItemRows; } catch (e) { items = []; } }
    var m = val('motorTypeInput');
    return { well: val('wellInput'), from: val('dateFromInput'), to: val('dateToInput') || val('dateFromInput'), client: client, items: items || [], pmm: /^pmm$/i.test(m) ? 'YES' : (m ? 'NO' : '') };
  }
  function css() {
    if (document.getElementById('stkCss')) return;
    var s = el('style'); s.id = 'stkCss';
    s.textContent = '#stkBox{position:fixed;left:0;right:0;bottom:0;z-index:2147482000;direction:rtl;text-align:right;background:#fff;color:#17262B;border-top:3px solid #0E6B57;' +
      'border-radius:18px 18px 0 0;box-shadow:0 -14px 40px rgba(0,0,0,.28);padding:16px 16px calc(16px + env(safe-area-inset-bottom));max-height:72vh;overflow:auto;font:15px/1.6 -apple-system,"Segoe UI",Tahoma,Arial,sans-serif}' +
      '#stkBox .in{max-width:640px;margin:0 auto}#stkBox h4{margin:0 0 6px;font-size:18px;color:#17262B}#stkBox .l{margin:3px 0;color:#17262B}#stkBox .w{color:#8A4A00}' +
      '#stkBox bdi{direction:ltr;unicode-bidi:isolate;font-weight:700;white-space:nowrap}#stkBox .q{margin-top:10px;padding-top:10px;border-top:1px solid #D6DDD8}' +
      '#stkBox .o{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}#stkBox button{font:inherit;font-weight:700;min-height:44px;padding:8px 16px;border-radius:12px;border:1.5px solid #17262B;background:#fff;color:#17262B;cursor:pointer}' +
      '#stkBox button.on{background:#0E6B57;border-color:#0E6B57;color:#fff}#stkBox button.go{width:100%;margin-top:10px;background:#17262B;color:#fff}#stkBox label{display:flex;gap:8px;align-items:center;margin:6px 0;color:#17262B}#stkBox input{width:20px;height:20px}' +
      'body.generating-pdf #stkBox{display:none}';
    document.head.appendChild(s);
  }
  function close() { if (box) { box.remove(); box = null; } }
  function line(parent, cls, before, rows) {
    if (!rows.length) return;
    var n = {}, order = [];
    rows.forEach(function (r) { var k = r.pn + (r.sn ? ' · ' + r.sn : ''); if (!n[k]) order.push(k); n[k] = (n[k] || 0) + 1; });
    var p = el('div', 'l' + (cls ? ' ' + cls : ''), before + ' ');
    order.forEach(function (k, i) { if (i) p.appendChild(document.createTextNode('، ')); p.appendChild(el('bdi', '', k + (n[k] > 1 ? ' ×' + n[k] : ''))); });
    parent.appendChild(p);
  }
  function variants(d) {   /* SST المقاسات الموجودة فعلاً في ستوكه */
    var o = {}; d.rows.forEach(function (r) { if (/^SST/.test(S.pnKey(r.pn))) o[r.pn] = (o[r.pn] || 0) + (r.status === S.ST.TRUCK ? 1 : 0); });
    return Object.keys(o).sort().map(function (k) { return { pn: k, left: o[k] }; });
  }
  function show(s, res, d) {
    css(); close();
    var opts = res.ask.length ? variants(d) : [];
    if (!res.done.length && !res.freed.length && !res.missing.length && !res.busy.length && !opts.length) return;
    box = el('div'); box.id = 'stkBox'; box.setAttribute('role', 'status'); var w = el('div', 'in'); box.appendChild(w);
    var h = el('h4'); h.appendChild(document.createTextNode(res.done.length || res.freed.length ? 'الستوك تحدّث — حفرة ' : 'الستوك — حفرة ')); h.appendChild(el('bdi', '', s.well)); w.appendChild(h);
    line(w, '', 'انخصم:', res.done.filter(function (r) { return res.auto.indexOf(r) === -1; }));
    line(w, '', 'انخصم معه تلقائي:', res.done.filter(function (r) { return res.auto.indexOf(r) !== -1; }));
    line(w, '', 'رجع للسيارة (انشال من التايم شيت):', res.freed);
    line(w, 'w', 'مب موجود في ستوكك، ما انخصم:', res.missing);
    line(w, 'w', 'مسجل قبل إنه مركب أو طالع، ما تغير:', res.busy);
    if (opts.length) {
      var q = el('div', 'q'), pick = {}; w.appendChild(q);
      var t = el('div', 'l', 'أي SST ركبت مع '); res.ask.forEach(function (x, i) { if (i) t.appendChild(document.createTextNode('، ')); t.appendChild(el('bdi', '', x)); }); t.appendChild(document.createTextNode('؟ كل ضغطة = حبة.')); q.appendChild(t);
      var o = el('div', 'o'); q.appendChild(o);
      opts.forEach(function (v) {
        var b = el('button'); b.type = 'button';
        function draw() { b.textContent = ''; b.appendChild(el('bdi', '', v.pn + (pick[v.pn] ? ' ×' + pick[v.pn] : ''))); b.appendChild(document.createTextNode(' (باقي ' + v.left + ')')); b.className = pick[v.pn] ? 'on' : ''; }
        b.onclick = function () { pick[v.pn] = ((pick[v.pn] || 0) + 1) % (Math.min(v.left, 9) + 1); draw(); }; b.disabled = !v.left; draw(); o.appendChild(b);
      });
      var one = res.ask.length === 1 && s.items.filter(function (i) { return S.cleanPn(i.part) === res.ask[0]; }).reduce(function (a, i) { return a + (parseInt(i.qty, 10) || 1); }, 0) === 1;
      var chk = el('input'); chk.type = 'checkbox';
      if (one) { var lb = el('label'); lb.appendChild(chk); var sp = el('span', '', 'خليها تلقائي كل مرة مع '); sp.appendChild(el('bdi', '', res.ask[0])); lb.appendChild(sp); q.appendChild(lb); }
      var go = el('button', 'go', 'تأكيد'); go.type = 'button'; w.appendChild(go);
      go.onclick = function () {
        var ex = Object.keys(pick).filter(function (k) { return pick[k]; }).map(function (k) { return { pn: k, qty: pick[k] }; });
        run(s, ex, one && chk.checked ? res.ask[0] : null);
      };
      var no = el('button', 'go', 'بدون SST'); no.type = 'button'; no.style.cssText = 'background:#fff;color:#17262B'; no.onclick = function () { run(s, [], null); close(); }; w.appendChild(no);
    } else { var c = el('button', 'go', 'تمام'); c.type = 'button'; c.onclick = close; w.appendChild(c); }
    document.body.appendChild(box);
  }
  function run(s, extra, rulePn) {
    var d = S.load(); if (!d.rows.length) return;
    if (rulePn) d.rules[S.pnKey(rulePn)] = extra;
    var well = S.wellKey(s.well);
    if (!well) { return; }
    var res = S.applySheet(d, s, extra || null);
    try { S.save(d); } catch (e) { alert('الستوك ما انحفظ: ذاكرة التليفون ممتلئة.'); return; }
    if (extra) { var done = res.done; if (!done.length && !res.freed.length && !res.missing.length) { close(); return; } }
    show(s, res, d);
  }
  function hook() {
    var prev = g.createPdfBlob; if (typeof prev !== 'function' || prev.__stk) return;
    var w = async function () {
      var out = await prev.apply(this, arguments);
      try { var s = JSON.parse(JSON.stringify(sheet())); setTimeout(function () { try { run(s); } catch (e) { console.warn('stock', e); } }, 900); } catch (e) {}
      return out;
    };
    w.__stk = 1; g.createPdfBlob = w;
  }
  if (document.readyState === 'complete') hook(); else g.addEventListener('load', hook);
})(window);
