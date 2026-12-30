/* BIW Field Tools — engineer's own stock (v3.20.0).
   - Everything stays on this phone (localStorage). Nothing here is uploaded.
   - One row = one physical piece, also for parts without a serial number (S/N "1" on the sheet).
   - A time sheet PDF only leaves a question: nothing is deducted until the engineer confirms what he installed
     (and how many SST). The same time sheet generated again is corrected, never deducted twice. */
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
  var ALIAS = { 'A170295': 'A1770295', 'WKSPT120F9F99': 'WKSPT120F99F99', 'WKSPTF99F99': 'WKSPT120F99F99', 'ULK5520': 'ULK5502', 'ULK5540': 'ULK5504', 'P1250301': 'P1520301' };

  /* ---------- قائمة القطع: المرجع للأرقام ---------- */
  var BASE = ['ULK55-04', 'ULK55-02', 'ULK56-04', 'ULK56-02', 'SPT120-F99-F99', 'ULK5302-CD2', 'P300-0220-40', 'P300-0220-45', 'P300-0220-50', 'P300-0220-60', 'P300-0220-20', 'P300-0220-10', 'P175-0089', 'A125-0047', 'TLK0077160-F99', 'TLK5302-CD2', 'P152-0301', 'RKTLK5302-CD2', 'P177-0237', 'A177-0295', 'WKTLK77160-F99', 'WKSPT120-F99-F99', 'SPT120-F45-R40', 'RKULK5302-CD2'];
  var EXTRA = ['P175-0105', 'TW87101-115', 'SST 60', 'SST 120'];   /* في شيت الستوك ومب في قائمة التايم شيت */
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
  function blank() { return { v: 1, rows: [], jobs: [], got: [], pending: [], batches: {}, updated: '' }; }
  function load() {
    var d = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!d || !Array.isArray(d.rows)) return blank();
    d.jobs = d.jobs || []; d.got = d.got || []; delete d.rules; d.pending = d.pending || []; d.batches = d.batches || {};
    d.rows.forEach(function (r) {
      if (r.note === 'Returned to workshop') r.note = 'In IBD Store';
      if (!isIso(r.at)) r.at = today();
      var m = /^(Sent to|Received from) (.+)$/.exec(r.note || ''); if (m) r.note = (m[1] === 'Sent to' ? 'To ' : 'From ') + short(m[2]);
      if (ALIAS[rawKey(r.pn)]) r.pn = canon(r.pn).pn; });
    var now = today(); d.rows = d.rows.filter(function (r) { return !yearOver(r, now); });
    return d;
  }
  /* كل حاجة تبقى سنة كاملة من آخر حركة (تركيب، رجوع، تسليم) وبعدها تنحذف. اللي في السيارة ما ينحذف أبدًا */
  /* رجعت أغراض مب مسجلة في الستوك: تنكتب طالعة من العهدة، تحت خط عريض بتاريخها */
  var OUTNOTE = 'Out from car to the store';
  function outRows(d, list, date) {
    var last = d.rows[d.rows.length - 1], lb = last && d.batches[last.b], id = lb && lb.out && lb.d === date ? last.b : uid();
    if (!d.batches[id]) d.batches[id] = { d: date, h: date.slice(8) + '/' + date.slice(5, 7) + '/' + date.slice(0, 4) + ' - OUT FROM CAR TO THE STORE', out: 1 };
    list.forEach(function (x) { d.rows.push(makeRow({ b: id, pn: x.pn, sn: x.sn, recv: x.recv, status: ST.OUT, date: date, note: OUTNOTE, first: OUTNOTE })); });
  }
  function yearOver(r, now) {
    if (r.status === ST.TRUCK) return false;
    var a = r.at && r.at > (r.date || '') ? r.at : r.date; if (!isIso(a)) return false;
    return iso(new Date(+a.slice(0, 4) + 1, +a.slice(5, 7) - 1, +a.slice(8))) <= now;
  }
  /* يرمي خطأ لو الذاكرة ممتلئة: الصفحة لازم تقول للمهندس إنه ما انحفظ */
  function save(d) { var live = {}; d.rows.forEach(function (r) { live[r.b] = 1; }); Object.keys(d.batches || {}).forEach(function (k) { if (!live[k]) delete d.batches[k]; }); d.updated = today(); localStorage.setItem(KEY, JSON.stringify(d)); return d; }
  function log(r, date, text) { r.at = today(); r.hist = r.hist || []; r.hist.push({ d: date, t: text }); }

  function makeRow(x) {
    var r = {
      id: uid(), b: x.b || '', pn: cleanPn(x.pn), sn: cleanSn(x.sn), recv: isIso(x.recv) ? x.recv : '', status: x.status || ST.TRUCK,
      date: isIso(x.date) ? x.date : '', note: String(x.note || '').trim(), client: String(x.client || '').trim(),
      well: String(x.well || '').trim(), pmm: String(x.pmm || '').trim(), job: String(x.job || '').trim(), at: today(), hist: []
    };
    log(r, r.recv || today(), x.first || 'دخلت الستوك');
    return r;
  }
  /* نفس السيريال ممكن يكون له أكثر من سطر: رجع للستور وانأخذ مرة ثانية. الأولوية للي في السيارة، وبعده آخر سطر */
  function bySn(d, sn, pn, ts) {
    var s = cleanSn(sn); if (!s) return null;
    var hit = d.rows.filter(function (r) { return r.sn === s && (!pn || pnKey(r.pn) === pnKey(pn)); });
    return (ts && hit.filter(function (r) { return r.ts === ts && r.status === ST.INST; })[0]) || hit.filter(function (r) { return r.status === ST.TRUCK; })[0] || hit[hit.length - 1] || null;
  }
  function inTruck(d, sn, pn) { var r = bySn(d, sn, pn); return !!r && r.status === ST.TRUCK; }
  /* الدفعة: قطع دخلت مع بعض. بين كل دفعة ودفعة الخط العريض في الشيت. h = الكلام المكتوب في الخط */
  function batch(d, date) {
    var last = d.rows[d.rows.length - 1], lb = last && d.batches[last.b];
    if (lb && lb.app && lb.d === date) return last.b;
    var id = uid(); d.batches[id] = { d: date, h: d.rows.length ? date.slice(8) + '/' + date.slice(5, 7) + '/' + date.slice(0, 4) : '', app: 1 }; return id;
  }

  /* ---------- الحركات ---------- */
  function toTruck(r) { r.status = ST.TRUCK; r.date = ''; r.client = ''; r.well = ''; r.pmm = ''; if (!isIssue(r)) r.job = ''; r.note = r.keep || ''; delete r.keep; delete r.ts; }
  function leave(r) { if (r.status === ST.TRUCK) r.keep = r.note || ''; }
  function install(r, o) {
    leave(r); r.status = ST.INST; r.well = o.well; r.client = o.client || ''; r.date = o.date || today(); r.pmm = o.pmm || '';
    r.note = o.note || r.keep || ''; if (o.ts) r.ts = o.ts; else delete r.ts;
    log(r, r.date, 'تركبت في حفرة ' + o.well + (o.ts ? ' (من التايم شيت)' : ''));
  }
  function workshop(r, date, note) {
    leave(r); r.status = ST.OUT; r.date = date || today(); r.well = ''; r.client = ''; r.pmm = ''; r.note = note || 'In IBD Store'; delete r.ts;
    log(r, r.date, r.note);
  }
  /* الأسماء مثل ما مكتوبة في الشيت: To Hamed / From Said */
  function short(n) { return { 'Mohammed Mujaini': 'Mohammed M', 'Mohammed Busaidi': 'Mohammed B', 'Said Mujaini': 'Said', 'Hamed Sadi': 'Hamed', 'Omar Al Husaini': 'Omar' }[n] || n; }
  function sent(r, who, date) {
    leave(r); r.status = ST.OUT; r.date = date || today(); r.well = ''; r.client = ''; r.pmm = ''; r.note = 'To ' + short(who); delete r.ts;
    log(r, r.date, 'To ' + short(who));
  }
  /* PENDING ISSUE: القطعة فيها مشكلة وما تتركب */
  function isIssue(r) { return r.job === 'PENDING ISSUE'; }
  function issue(r) { r.job = 'PENDING ISSUE'; if (r.status === ST.TRUCK) r.date = today(); log(r, today(), 'PENDING ISSUE'); }
  function signed(r) { r.job = 'SIGNED OFF'; log(r, today(), 'SIGNED OFF'); }
  /* أخرى: كلام المهندس في خانة Note */
  function remark(r, text, date) {
    r.note = text; if (r.keep != null) r.keep = text;
    if (r.status === ST.TRUCK) r.date = date || today();
    log(r, date || today(), text);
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
    if (d.got.indexOf(o.i) !== -1) return { again: true, added: 0 };
    var n = 0, bt = batch(d, today());
    o.r.forEach(function (x) {
      if (inTruck(d, x[1], x[0])) return;
      d.rows.push(makeRow({ b: bt, pn: x[0], sn: x[1], recv: today(), note: 'From ' + short(o.f), first: 'From ' + short(o.f) })); n++;
    });
    d.got.push(o.i); if (d.got.length > 200) d.got = d.got.slice(-200);
    return { added: n };
  }

  /* ---------- بيانات التايم شيت داخل ملف الـPDF ---------- */
  /* نفس المكتوب في الورقة، تنكتب كتعليق في آخر الملف، عشان تليفون المهندس الثاني يقراها بدون أي غلط */
  function stampPdf(blob, s) {
    return blob.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), t = ''; for (var i = Math.max(0, b.length - 1024); i < b.length; i++) t += String.fromCharCode(b[i]);
      var m = t.match(/startxref\s+(\d+)\s+%%EOF\s*$/); if (!m) return blob;
      return new Blob([buf, '\n%BIWTS:' + b64e(JSON.stringify(s)) + ':\nstartxref\n' + m[1] + '\n%%EOF\n'], { type: 'application/pdf' });
    });
  }
  function readPdf(buf) {
    var b = new Uint8Array(buf), t = '', from = Math.max(0, b.length - 60000);
    for (var i = from; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, Math.min(b.length, i + 8192)));
    var m = t.match(/%BIWTS:([A-Za-z0-9_\-]+):\s*startxref/); if (!m) return null;
    try { return cleanSheet(JSON.parse(b64d(m[1]))); } catch (e) { return null; }
  }
  function cleanSheet(o) {
    if (!o || !Array.isArray(o.items)) return null;
    var str = function (v, n) { return String(v == null ? '' : v).slice(0, n); };
    return { well: str(o.well, 30), from: isIso(o.from) ? o.from : '', to: isIso(o.to) ? o.to : '', client: str(o.client, 60).replace(/baker\s*hughes/i, 'BH').replace(/\s*\/\s*/g, '/'), pmm: o.pmm === 'YES' || o.pmm === 'NO' ? o.pmm : '',
      eng: (Array.isArray(o.eng) ? o.eng : []).filter(function (n) { return ENGINEERS.indexOf(n) !== -1; }),
      items: o.items.slice(0, 100).filter(Boolean).map(function (i) { return { qty: str(i.qty, 6), part: str(i.part, 40), serial: str(i.serial, 400), serialRequired: i.serialRequired !== false }; }) };
  }

  /* ---------- التايم شيت ---------- */
  function overlap(a, b) { return !!(a.from && b.from) && a.from <= (b.to || b.from) && b.from <= (a.to || a.from); }
  function lines(items) {
    var out = [];
    (items || []).forEach(function (it) {
      if (!it) return; var pn = cleanPn(it.part); if (!pn || pnKey(pn) === 'PMM001') return;   /* PMM001 نوع الموتور، مب قطعة ستوك: يعبي خانة PMM */
      var sns = String(it.serial || '').split(/[\/,\s]+/).map(cleanSn).filter(function (s) { return s && s !== 'N' && s !== 'A'; });
      if (it.serialRequired === false || /^n\/?a$/i.test(String(it.serial || '').trim())) sns = [];
      if (sns.length) sns.forEach(function (s) { out.push({ pn: pn, sn: s }); });
      else { var q = Math.max(1, Math.min(200, parseInt(latin(it.qty), 10) || 1)); for (var i = 0; i < q; i++) out.push({ pn: pn, sn: '' }); }
    });
    return out;
  }
  /* SST ما ينكتب في التايم شيت: مع كل TLK حبة SST 60، ومع كل SPT حبة SST 120 */
  function sstFor(pn) { var k = pnKey(pn); return k === 'TLK87101115' ? '' : /^TLK/.test(k) ? 'SST 60' : /^SPT/.test(k) ? 'SST 120' : ''; }

  function info0(s) { return { well: String(s.well || '').trim().toUpperCase(), wk: wellKey(s.well), from: s.from || '', to: s.to || s.from || '' }; }
  function sig(s) { var i = info0(s); return [i.well, i.from, i.to, s.client || '', s.pmm || '', lines(s.items).map(function (w) { return w.pn + ':' + w.sn; }).sort().join(',')].join('|'); }
  function sameJob(a, b, shared) {
    var near = overlap(a, b), same = a.wk === b.wk;
    if (near && same) return true;
    return (near || same) && shared();   /* نفس التايم شيت بعد تصحيح رقم البئر أو التاريخ (واحد منهم بس): سيريال مشترك */
  }
  function findJob(d, s) {
    var i = info0(s), sns = lines(s.items).map(function (w) { return w.sn; }).filter(Boolean);
    return d.jobs.filter(function (j) {
      return sameJob(j, i, function () { return d.rows.some(function (r) { return r.ts === j.id && r.status === ST.INST && r.sn && sns.indexOf(r.sn) !== -1; }); });
    })[0] || null;
  }
  /* طلع PDF: نسجل سؤال فقط. ما ينخصم شي قبل التأكيد */
  function queueSheet(d, s) {
    if (!d.rows.length || !wellKey(s.well) || !lines(s.items).length) return false;
    var i = info0(s), g0 = sig(s), sns = lines(s.items).map(function (w) { return w.sn; }).filter(Boolean), j = findJob(d, s);
    d.pending = d.pending.filter(function (p) {
      return !sameJob(info0(p.s), i, function () { return lines(p.s.items).some(function (w) { return w.sn && sns.indexOf(w.sn) !== -1; }); });
    });
    if (j && j.sig === g0) return true;   /* نفسه بالضبط وتأكد من قبل */
    d.pending.push({ id: uid(), s: s });
    return true;
  }

  /* ans.want: اللي أكد المهندس إنه ركبه من عنده [{pn, sn, job}], ans.sst: {'SST 60': 1}, ans.mem: جواباته، تنعرض له إذا طلع التايم شيت مرة ثانية */
  function applySheet(d, s, ans) {
    ans = ans || {}; var sst = ans.sst || {};
    var res = { done: [], freed: [], missing: [], busy: [], job: null };
    var want = (ans.want || []).slice(), info = info0(s), job = findJob(d, s);
    if (!job) { job = { id: uid() }; d.jobs.push(job); }
    job.well = info.well; job.wk = info.wk; job.from = info.from; job.to = info.to; job.sig = sig(s); job.sst = sst; job.mem = ans.mem || {};
    var o = { well: info.well, client: s.client || '', date: info.to || today(), pmm: s.pmm || '', ts: job.id };
    /* ركبها بيده في نفس الحفرة قبل ما يطلع التايم شيت: نربطها به وما نخصم ثانية */
    function byHand(r) {
      if (r.status !== ST.INST || r.ts || wellKey(r.well) !== info.wk) return false;
      var a = Date.parse(info.from || o.date) - 7 * 864e5, b = Date.parse(o.date) + 7 * 864e5, t = Date.parse(r.date);
      return !(t < a || t > b);
    }
    function taken(w) {
      var r = w.sn && bySn(d, w.sn, w.pn, job.id);
      if (!r || (r.ts === job.id && r.status === ST.INST) || byHand(r)) return false;
      return r.status !== ST.TRUCK || isIssue(r);
    }
    Object.keys(sst).forEach(function (pn) { for (var i = 0; i < sst[pn]; i++) want.push({ pn: pn, sn: '' }); });

    var mine = d.rows.filter(function (r) { return r.ts === job.id && r.status === ST.INST; }), used = {};
    function take(r, w) {
      used[r.id] = 1;
      if (byHand(r)) r.ts = job.id;
      if (r.ts === job.id && r.status === ST.INST) {
        if (r.well !== o.well || r.date !== o.date) log(r, o.date, 'تعدل التايم شيت: حفرة ' + o.well);
        r.well = o.well; r.client = o.client; r.date = o.date; r.pmm = o.pmm;
      } else { install(r, o); r.job = 'SIGNED OFF'; res.done.push(r); }
      if (w.job) r.job = w.job;
    }
    want.forEach(function (w) {
      if (w.sn) {
        var r = bySn(d, w.sn, w.pn, job.id);
        if (!r) { res.missing.push(w); return; }
        if (used[r.id]) return;
        if (taken(w)) { res.busy.push(r); used[r.id] = 1; return; }
        take(r, w); return;
      }
      var k = pnKey(w.pn), hit = mine.filter(function (r) { return !used[r.id] && !r.sn && pnKey(r.pn) === k; })[0] ||
        d.rows.filter(function (r) { return !used[r.id] && !r.sn && pnKey(r.pn) === k && byHand(r); })[0] ||
        d.rows.filter(function (r) { return !used[r.id] && !r.sn && r.status === ST.TRUCK && !isIssue(r) && pnKey(r.pn) === k; })[0];
      if (hit) take(hit, w); else res.missing.push(w);
    });
    /* انشالت من التايم شيت بعد التعديل: ترجع للسيارة */
    mine.forEach(function (r) { if (!used[r.id]) { toTruck(r); log(r, today(), 'انشالت من التايم شيت: رجعت للسيارة'); res.freed.push(r); } });
    if (d.jobs.length > 300) d.jobs = d.jobs.slice(-300);
    res.job = job.id;
    return res;
  }

  g.BIWStock = {
    KEY: KEY, PREV: PREV, ST: ST, ENGINEERS: ENGINEERS, load: load, save: save, blank: blank, uid: uid, today: today, iso: iso, isIso: isIso,
    cleanPn: cleanPn, cleanSn: cleanSn, pnKey: pnKey, wellKey: wellKey, status: status, me: me, makeRow: makeRow, bySn: bySn, log: log,
    install: install, workshop: workshop, sent: sent, back: back, packTransfer: packTransfer, readTransfer: readTransfer, acceptTransfer: acceptTransfer,
    applySheet: applySheet, queueSheet: queueSheet, outRows: outRows, OUTNOTE: OUTNOTE, stampPdf: stampPdf, readPdf: readPdf, cleanSheet: cleanSheet, findJob: findJob, lines: lines, sstFor: sstFor, remark: remark, issue: issue, signed: signed, short: short, batch: batch, inTruck: inTruck, isIssue: isIssue, canon: canon, catalog: catalog, latin: latin
  };
})(window);
