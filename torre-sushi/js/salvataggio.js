// Progressi della Torre di Sushi nel localStorage del telefono.
// #reset nell'URL azzera tutto, #livello4 apre tutti i livelli (per provare il finale).
(function () {
  'use strict';

  var T = window.TORRE = window.TORRE || {};
  var CHIAVE = 'torre-sushi';

  function vuoto() { return { sbloccato: 1, record: {}, buono: false, suono: true }; }

  function leggi() {
    var d = vuoto();
    try {
      var x = JSON.parse(localStorage.getItem(CHIAVE));
      if (x && typeof x === 'object') {
        d.sbloccato = Math.min(4, Math.max(1, Number(x.sbloccato) || 1));
        if (x.record && typeof x.record === 'object') {
          for (var k in x.record) if (Number(x.record[k]) > 0) d.record[k] = Number(x.record[k]);
        }
        d.buono = !!x.buono;
        d.suono = x.suono !== false;
      }
    } catch (e) { /* localStorage assente o rovinato: si riparte da zero */ }
    return d;
  }

  function salva(d) {
    try { localStorage.setItem(CHIAVE, JSON.stringify(d)); } catch (e) { /* niente salvataggio */ }
  }

  T.salvataggio = {
    salva: salva,
    carica: function () {
      var h = location.hash, d;
      if (h === '#reset') {
        try { localStorage.removeItem(CHIAVE); } catch (e) { /* ignora */ }
        d = vuoto();
      } else {
        d = leggi();
      }
      if (h === '#livello4') d.sbloccato = 4;
      if (h === '#reset' || h === '#livello4') {
        salva(d);
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignora */ }
      }
      return d;
    }
  };
})();
