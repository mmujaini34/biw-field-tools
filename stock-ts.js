/* BIW Field Tools — links the Time Sheet / Empty TS to the engineer's stock (v3.20.0).
   After the PDF is made it leaves a question for the engineer (stock-ask.js shows it when he is back in the app).
   Nothing is deducted here. Silent when there is no stock on the phone. */
(function (g) {
  'use strict';
  var S = g.BIWStock; if (!S) return;
  function val(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
  function sheet() {
    var client = '', co = ''; try { client = String(selectedClient || ''); co = String(selectedCompany || ''); } catch (e) {}
    co = /^baker/i.test(co) ? 'BH' : co; if (co && client.toUpperCase() !== co.toUpperCase()) client = client ? client + '/' + co : co;   /* مثل الشيت: PDO/BH */
    var items = g.TS_ITEMS_FINAL && g.TS_ITEMS_FINAL.length ? g.TS_ITEMS_FINAL : null;
    if (!items) { try { items = savedItemRows; } catch (e) { items = []; } }
    var m = val('motorTypeInput'), eng = []; try { eng = selectedEngineerNames.slice(); } catch (e) {}
    return { well: val('wellInput'), from: val('dateFromInput'), to: val('dateToInput') || val('dateFromInput'), client: client, items: items || [], eng: eng, pmm: /^pmm$/i.test(m) || (items || []).some(function (i) { return i && S.pnKey(i.part) === 'PMM001'; }) ? 'YES' : (m ? 'NO' : '') };
  }
  function run(s) {
    var d = S.load(); if (!S.queueSheet(d, s)) return;
    try { S.save(d); } catch (e) { alert('الستوك ما انحفظ: ذاكرة التليفون ممتلئة.'); }
  }
  function hook() {
    var prev = g.createPdfBlob; if (typeof prev !== 'function' || prev.__stk) return;
    var w = async function () {
      var out = await prev.apply(this, arguments);
      try { var s = JSON.parse(JSON.stringify(sheet())); try { run(s); } catch (e2) { console.warn('stock', e2); }
        if (S.wellKey(s.well)) out = await S.stampPdf(out, S.cleanSheet(s)).catch(function () { return out; }); } catch (e) {}
      return out;
    };
    w.__stk = 1; g.createPdfBlob = w;
  }
  if (document.readyState === 'complete') hook(); else g.addEventListener('load', hook);
})(window);
