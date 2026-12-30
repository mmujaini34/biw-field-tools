/* BIW Field Tools — engineer's own stock (v3.19.1).
   - Everything stays on this phone (localStorage). Nothing here is uploaded.
   - One row = one physical piece, also for parts without a serial number (S/N "1" on the sheet).
   - A time sheet PDF moves its pieces to "Installed" with well, client and date. The same time sheet
     generated again is corrected, never deducted twice. */
(function (g) {
  'use strict';
  if (g.BIWStock) return;
  var KEY = 'biw_stock_v1', PREV = 'biw_stock_prev';
  var ST = { TRUCK: 'In Truck', INST: 'Installed', OUT: 'Removed from Truck', NA: 'N/A' };
  var ENGINEERS = ['Mohammed Mujaini', 'Said Mujaini', 'Hamed Sadi', 'Mohammed Busaidi', 'Omar Al Husaini'];

  /* ---------- أدوات ---------- */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function today() { return iso(new Date()); }
  function isIso(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function latin(v) {
    return String(v == null ? '' : v)
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); });
  }
  function cleanPn(v) { return latin(v).replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 40); }
  function rawKey(v) { return latin(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function pnKey(v) { var k = rawKey(v); return ALIAS[k] || k; }
  /* أرقام مكتوبة غلط في شيتات قديمة: القائمة هي المرجع */
  var ALIAS = { 'A170295': 'A1770295', 'WKSPT120F9F99': 'WKSPT120F99F99' };

  /* ---------- قائمة القطع: المرجع للأرقام ---------- */
  var BASE = ['ULK55-04', 'ULK55-02', 'ULK56-04', 'ULK56-02', 'SPT120-F99-F99', 'ULK5302-CD2', 'P300-0220-40', 'P300-0220-45', 'P300-0220-50', 'P300-0220-60', 'P300-0220-20', 'P300-0220-10', 'P175-0089', 'A125-0047', 'TLK0077160-F99', 'TLK5302-CD2', 'P152-0301', 'RKTLK5302-CD2', 'P177-0237', 'A177-0295', 'WKTLK77160-F99', 'WKSPT120-F99-F99', 'SPT120-F45-R40', 'RKULK5302-CD2'];
  var EXTRA = ['P175-0105', 'SST 60', 'SST 120'];   /* في شيت الستوك ومب في قائمة التايم شيت */
  function catalog() {
    var live = []; try { live = g.OMParts ? g.OMParts.live().map(function (x) { return x.part; }) : []; } catch (e) {}
    var o = {}, out = [];
    BASE.concat(EXTRA, live).forEach(function (p) { var k = pnKey(p); if (k && !o[k]) { o[k] = 1; out.push(p); } });
    return out;
  }
  function dist(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
    return p[b.length];
  }
  function look(k) { return k.replace(/[OQD]/g, '0').replace(/[IL]/g, '1').replace(/B/g, '8').replace(/S/g, '5').replace(/G/g, '6').replace(/Z/g, '2'); }
  /* يرجّع {pn, how}: ok = موجود في القائمة، fix = انضبط على أقرب رقم وحيد، new = ما له شبيه واضح */
  function canon(v) {
    var pn = cleanPn(v), k = pnKey(pn), cat = catalog(), i, hit;
    for (i = 0; i < cat.length; i++) if (pnKey(cat[i]) === k) return { pn: cat[i], how: rawKey(pn) === rawKey(cat[i]) ? 'ok' : 'fix' };
    if (k.length < 4) return { pn: pn, how: 'new' };
    hit = cat.filter(function (c) { return look(pnKey(c)) === look(k); }); if (hit.length === 1) return { pn: hit[0], how: 'fix' };
    hit = cat.filter(function (c) { return pnKey(c).indexOf(k) !== -1; }); if (hit.length === 1) return { pn: hit[0], how: 'fix' };
    var r = cat.map(function (c) { return { c: c, d: dist(k, pnKey(c)) }; }).sort(function (a, b) { return a.d - b.d; });
    if (k.length >= 6 && r[0].d <= 2 && r[1].d > r[0].d) return { pn: r[0].c, how: 'fix' };
    return { pn: pn, how: 'new' };
  }
  function cleanSn(v) {
    var s = latin(v).trim().toUpperCase().replace(/\s+/g, '').replace(/\.0$/, '');
    return (s === '' || s === '1' || s === 'N/A' || s === 'NA' || s === '-' || s === '0') ? '' : s.slice(0, 30);
  }
  function wellKey(v) {
    var s = latin(v).toUpperCase().replace(/[^A-Z0-9]/g, ''), m = s.match(/^([A-Z]+)0*([0-9].*)$/);
    return m ? m[1] + m[2] : s;
  }
  function status(v) {
    var s = String(v || '').toLowerCase();
    if (s.indexOf('install') !== -1) return ST.INST;
    if (s.indexOf('remov') !== -1) return ST.OUT;
    if (s.replace(/\s/g, '') === 'n/a') return ST.NA;
    return ST.TRUCK;
  }
  function me() { var v = null; try { v = localStorage.getItem('biw_identity'); } catch (e) {} return ENGINEERS.indexOf(v) !== -1 ? v : ''; }

  /* ---------- الحفظ ---------- */
  function blank() { return { v: 1, rows: [], jobs: [], got: [], updated: '' }; }
  function load() {
    var d = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!d || !Array.isArray(d.rows)) return blank();
    d.jobs = d.jobs || []; d.got = d.got || []; delete d.rules;
    d.rows.forEach(function (r) { if (ALIAS[rawKey(r.pn)]) r.pn = canon(r.pn).pn; });
    return d;
  }
  /* يرمي خطأ لو الذاكرة ممتلئة: الصفحة لازم تقول للمهندس إنه ما انحفظ */
  function save(d) { d.updated = today(); localStorage.setItem(KEY, JSON.stringify(d)); return d; }
  function log(r, date, text) { r.hist = r.hist || []; r.hist.push({ d: date, t: text }); }

  function makeRow(x) {
    var r = {
      id: uid(), pn: cleanPn(x.pn), sn: cleanSn(x.sn), recv: isIso(x.recv) ? x.recv : '', status: x.status || ST.TRUCK,
      date: isIso(x.date) ? x.date : '', note: String(x.note || '').trim(), client: String(x.client || '').trim(),
      well: String(x.well || '').trim(), pmm: String(x.pmm || '').trim(), job: String(x.job || '').trim(), hist: []
    };
    log(r, r.recv || today(), x.first || 'دخلت الستوك');
    return r;
  }
  function bySn(d, sn, pn) {
    var s = cleanSn(sn); if (!s) return null;
    var hit = d.rows.filter(function (r) { return r.sn === s; });
    if (pn) { var k = pnKey(pn), same = hit.filter(function (r) { return pnKey(r.pn) === k; }); return same[0] || null; }
    return hit[0] || null;
  }

  /* ---------- الحركات ---------- */
  function toTruck(r) { r.status = ST.TRUCK; r.date = ''; r.client = ''; r.well = ''; r.pmm = ''; if (!r.issue) r.job = ''; r.note = r.keep || ''; delete r.keep; delete r.ts; }
  function leave(r) { if (r.status === ST.TRUCK) r.keep = r.note || ''; }
  function install(r, o) {
    leave(r); r.status = ST.INST; r.well = o.well; r.client = o.client || ''; r.date = o.date || today(); r.pmm = o.pmm || '';
    r.note = o.note || r.keep || ''; if (o.ts) r.ts = o.ts; else delete r.ts;
    log(r, r.date, 'تركبت في حفرة ' + o.well + (o.ts ? ' (من التايم شيت)' : ''));
  }
  function workshop(r, date) {
    leave(r); r.status = ST.OUT; r.date = date || today(); r.well = ''; r.client = ''; r.pmm = ''; r.note = 'Returned to workshop'; delete r.ts;
    log(r, r.date, 'رجعت للورشة');
  }
  function sent(r, who, date) {
    leave(r); r.status = ST.OUT; r.date = date || today(); r.well = ''; r.client = ''; r.pmm = ''; r.note = 'Sent to ' + who; delete r.ts;
    log(r, r.date, 'انرسلت إلى ' + who);
  }
  /* مشكلة أو ملاحظة حرة: تنكتب في خانة Note، والمشكلة معها PENDING ISSUE. القطعة تبقى مكانها */
  function remark(r, text, date, issue) {
    var t = (issue ? 'ISSUE: ' : '') + text;
    r.note = t; if (r.keep != null) r.keep = t;
    if (issue) { r.issue = 1; r.job = 'PENDING ISSUE'; }
    if (r.status === ST.TRUCK) r.date = date || today();
    log(r, date || today(), (issue ? 'فيها مشكلة: ' : '') + text);
  }
  function solved(r, date) {
    delete r.issue; if (r.job === 'PENDING ISSUE') r.job = '';
    if (/^ISSUE: /.test(r.note)) r.note = ''; if (/^ISSUE: /.test(r.keep || '')) r.keep = '';
    if (r.status === ST.TRUCK) r.date = ''; log(r, date || today(), 'انحلت المشكلة');
  }
  function back(r, date) { var w = r.well; toTruck(r); log(r, date || today(), w ? 'رجعت للسيارة من حفرة ' + w : 'رجعت للسيارة'); }

  /* ---------- رسالة التسليم بين مهندسين (نسخ/لصق من الواتساب) ---------- */
  function b64e(s) { var b = new TextEncoder().encode(s), o = ''; for (var i = 0; i < b.length; i++) o += String.fromCharCode(b[i]); return btoa(o).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var o = atob(s), b = new Uint8Array(o.length); for (var i = 0; i < o.length; i++) b[i] = o.charCodeAt(i); return new TextDecoder().decode(b); }
  function packTransfer(rows, from, to, date) {
    var c = b64e(JSON.stringify({ i: uid(), f: from, t: to, d: date, r: rows.map(function (r) { return [r.pn, r.sn]; }) }));
    return 'BIW STOCK\nFrom: ' + from + '\nTo: ' + to + '\nDate: ' + date + '\n' +
      rows.map(function (r) { return '- ' + r.pn + (r.sn ? '  S/N ' + r.sn : ''); }).join('\n') +
      '\n\nانسخ الرسالة كاملة وافتح: الستوك ← إضافة ← استلام من مهندس\n#BIWSTK:' + c + '#';
  }
  function readTransfer(text) {
    var m = /#BIWSTK:([A-Za-z0-9_\-\s]+)#/.exec(String(text || '')); if (!m) return null;
    try { var o = JSON.parse(b64d(m[1].replace(/\s+/g, ''))); return o && o.i && Array.isArray(o.r) && o.r.length ? o : null; } catch (e) { return null; }
  }
  function acceptTransfer(d, o) {
    if (d.got.indexOf(o.i) !== -1) return { again: true, added: 0, back: 0 };
    var n = 0, b = 0;
    o.r.forEach(function (x) {
      var old = bySn(d, x[1], x[0]);
      if (old) {
        if (old.status === ST.TRUCK) return;
        toTruck(old); old.recv = today(); old.note = 'Received from ' + o.f; log(old, today(), 'استلمتها من ' + o.f); b++; return;
      }
      d.rows.push(makeRow({ pn: x[0], sn: x[1], recv: today(), note: 'Received from ' + o.f, first: 'استلمتها من ' + o.f })); n++;
    });
    d.got.push(o.i); if (d.got.length > 200) d.got = d.got.slice(-200);
    return { added: n, back: b };
  }

  /* ---------- التايم شيت ---------- */
  function overlap(a, b) { return !!(a.from && b.from) && a.from <= (b.to || b.from) && b.from <= (a.to || a.from); }
  function lines(items) {
    var out = [];
    (items || []).forEach(function (it) {
      if (!it) return; var pn = cleanPn(it.part); if (!pn) return;
      var sns = String(it.serial || '').split(/[\/,\s]+/).map(cleanSn).filter(function (s) { return s && s !== 'N' && s !== 'A'; });
      if (it.serialRequired === false || /^n\/?a$/i.test(String(it.serial || '').trim())) sns = [];
      if (sns.length) sns.forEach(function (s) { out.push({ pn: pn, sn: s }); });
      else { var q = Math.max(1, Math.min(200, parseInt(latin(it.qty), 10) || 1)); for (var i = 0; i < q; i++) out.push({ pn: pn, sn: '' }); }
    });
    return out;
  }
  /* SST ما ينكتب في التايم شيت: مع كل TLK حبة SST 60، ومع كل SPT حبة SST 120 */
  function sstFor(pn) { var k = pnKey(pn); return k === 'TLK87101115' ? '' : /^TLK/.test(k) ? 'SST 60' : /^SPT/.test(k) ? 'SST 120' : ''; }

  function applySheet(d, s) {
    var res = { done: [], freed: [], missing: [], busy: [], auto: [], job: null };
    var want = lines(s.items), info = { well: String(s.well || '').trim().toUpperCase(), wk: wellKey(s.well), from: s.from || '', to: s.to || s.from || '' };
    var sns = want.filter(function (w) { return w.sn; }).map(function (w) { return w.sn; });
    var job = null;
    d.jobs.forEach(function (j) {
      if (job) return;
      var near = overlap(j, info), same = j.wk === info.wk;
      if (near && same) { job = j; return; }
      if (!near && !same) return;
      /* نفس التايم شيت بعد تصحيح رقم البئر أو التاريخ (واحد منهم بس): السيريال نفسه مركب منه */
      if (sns.length && d.rows.some(function (r) { return r.ts === j.id && r.status === ST.INST && r.sn && sns.indexOf(r.sn) !== -1; })) job = j;
    });
    if (!job) { job = { id: uid() }; d.jobs.push(job); }
    job.well = info.well; job.wk = info.wk; job.from = info.from; job.to = info.to;

    var o = { well: info.well, client: s.client || '', date: info.to || today(), pmm: s.pmm || '', ts: job.id };
    /* ركبها بيده في نفس الحفرة قبل ما يطلع التايم شيت: نربطها به وما نخصم ثانية */
    function byHand(r) {
      if (r.status !== ST.INST || r.ts || wellKey(r.well) !== info.wk) return false;
      var a = Date.parse(info.from || o.date) - 7 * 864e5, b = Date.parse(o.date) + 7 * 864e5, t = Date.parse(r.date);
      return !(t < a || t > b);
    }
    /* سيريال مسجل مركب في مكان ثاني أو طالع: ما نخصم له توابع */
    function taken(w) {
      var r = w.sn && bySn(d, w.sn, w.pn);
      return !!r && r.status !== ST.TRUCK && !(r.ts === job.id && r.status === ST.INST) && !byHand(r);
    }
    var need = {};
    want.forEach(function (w) { var x = sstFor(w.pn); if (x && !taken(w)) need[x] = (need[x] || 0) + 1; });
    Object.keys(need).forEach(function (pn) {
      var listed = want.filter(function (w) { return pnKey(w.pn) === pnKey(pn); }).length;   /* إذا كتبه بيده ما ينخصم مرتين */
      for (var i = listed; i < need[pn]; i++) want.push({ pn: pn, sn: '', auto: true });
    });

    var mine = d.rows.filter(function (r) { return r.ts === job.id && r.status === ST.INST; }), used = {};
    function take(r, w) {
      used[r.id] = 1;
      if (byHand(r)) r.ts = job.id;
      if (r.ts === job.id && r.status === ST.INST) {
        if (r.well !== o.well || r.date !== o.date) log(r, o.date, 'تعدل التايم شيت: حفرة ' + o.well);
        r.well = o.well; r.client = o.client; r.date = o.date; r.pmm = o.pmm;
      } else { install(r, o); res.done.push(r); }
      if (w.auto) res.auto.push(r);
    }
    want.forEach(function (w) {
      if (w.sn) {
        var r = bySn(d, w.sn, w.pn);
        if (!r) { res.missing.push(w); return; }
        if (used[r.id]) return;
        if (taken(w)) { res.busy.push(r); used[r.id] = 1; return; }
        take(r, w); return;
      }
      var k = pnKey(w.pn), hit = mine.filter(function (r) { return !used[r.id] && !r.sn && pnKey(r.pn) === k; })[0] ||
        d.rows.filter(function (r) { return !used[r.id] && !r.sn && pnKey(r.pn) === k && byHand(r); })[0] ||
        d.rows.filter(function (r) { return !used[r.id] && !r.sn && r.status === ST.TRUCK && pnKey(r.pn) === k; }).sort(function (a, b) { return (a.issue ? 1 : 0) - (b.issue ? 1 : 0); })[0];
      if (hit) take(hit, w); else res.missing.push(w);
    });
    /* انشالت من التايم شيت بعد التعديل: ترجع للسيارة */
    mine.forEach(function (r) { if (!used[r.id]) { toTruck(r); log(r, today(), 'انشالت من التايم شيت: رجعت للسيارة'); res.freed.push(r); } });
    if (!d.rows.some(function (r) { return r.ts === job.id; })) d.jobs = d.jobs.filter(function (j) { return j !== job; });
    if (d.jobs.length > 300) d.jobs = d.jobs.slice(-300);
    res.job = job.id;
    return res;
  }

  g.BIWStock = {
    KEY: KEY, PREV: PREV, ST: ST, ENGINEERS: ENGINEERS, load: load, save: save, blank: blank, uid: uid, today: today, iso: iso, isIso: isIso,
    cleanPn: cleanPn, cleanSn: cleanSn, pnKey: pnKey, wellKey: wellKey, status: status, me: me, makeRow: makeRow, bySn: bySn, log: log,
    install: install, workshop: workshop, sent: sent, back: back, packTransfer: packTransfer, readTransfer: readTransfer, acceptTransfer: acceptTransfer,
    applySheet: applySheet, remark: remark, solved: solved, canon: canon, catalog: catalog, latin: latin
  };
})(window);
