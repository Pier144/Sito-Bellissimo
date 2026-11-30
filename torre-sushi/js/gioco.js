// Torre di Sushi: canvas, ciclo, input, telecamera e schermate (menu, partita, buono).
(function () {
  'use strict';

  var T = window.TORRE, D = T.disegno, A = T.audio;
  var cv = document.getElementById('gioco'), c = cv.getContext('2d');
  var v = { W: 360, H: 640, k: 1 };
  var dati = T.salvataggio.carica();
  A.attivo = dati.suono;

  var G = {
    schermata: 'menu', s: null, n: 1, cam: 0, base: 0, t: 0, fineT: 0, pausa: false,
    detriti: [], popups: [], coriandoli: [], zone: [], misura: ''
  };

  var SPECIALI = { gigante: 'uramaki gigante!', wasabi: 'wasabi!', bacchette: "bacchette d'oro!" };

  // ---------- dimensioni ----------

  function adatta() {
    var r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    v.k = cv.width / v.W;
    v.H = cv.height / v.k;
    if (G.s) G.base = D.base(v, G.s.liv.sfondo);
  }

  // ---------- partita ----------

  function inizia(n) {
    G.n = n;
    G.s = T.nuovaPartita(n, Math.random);
    G.base = D.base(v, G.s.liv.sfondo);
    G.cam = 0;
    G.fineT = 0;
    G.pausa = false;
    G.detriti = [];
    G.popups = [];
    G.coriandoli = [];
    G.schermata = 'gioco';
  }

  function salvaEsito() {
    var s = G.s, n = G.n;
    if ((dati.record[n] || 0) < s.punti) dati.record[n] = s.punti;
    if (s.stato === 'vinto') {
      if (n < T.LIVELLI.length) dati.sbloccato = Math.max(dati.sbloccato, n + 1);
      else dati.buono = true;
    }
    T.salvataggio.salva(dati);
  }

  function popup(testo, y) {
    G.popups.push({ testo: testo, x: v.W / 2, y: y, age: 0 });
  }

  function leggiEventi() {
    var s = G.s;
    s.eventi.forEach(function (e) {
      if (e.tipo === 'caduta') {
        A.suona('caduta');
      } else if (e.tipo === 'perfetto') {
        A.suona('perfetto', 1 + Math.min(6, e.combo - 1) * 0.06);
        popup(e.combo > 1 ? 'perfetto! x' + e.combo : 'perfetto!', T.cima(s).y - 24);
      } else if (e.tipo === 'taglio') {
        A.suona('taglio');
        var d = e.detrito;
        G.detriti.push({
          tipo: d.tipo, x: d.x, y: d.y, w: d.w, h: d.h, senzaFaccia: true,
          vx: d.lato * 70, vy: -90, rot: 0, vr: d.lato * 3
        });
      } else if (e.tipo === 'posato') {
        A.suona('posato');
      } else if (e.tipo === 'speciale') {
        A.suona('speciale');
        popup(SPECIALI[e.nome] || '', s.mobile ? s.mobile.y - 6 : T.cima(s).y - 60);
      } else if (e.tipo === 'crollo') {
        A.suona('crollo');
        popup('oh no!', T.cima(s).y - 24);
        salvaEsito();
      } else if (e.tipo === 'vittoria') {
        A.suona('vittoria');
        salvaEsito();
        G.coriandoli = D.nuoviCoriandoli(v, 140);
      }
    });
    s.eventi.length = 0;
  }

  function aggiorna(dt) {
    G.t += dt;
    var i;
    if (G.schermata === 'gioco' && !G.pausa) {
      var s = G.s;
      T.passo(s, dt);
      leggiEventi();
      if (s.stato === 'crollo' || s.stato === 'vinto') G.fineT += dt;

      for (i = G.detriti.length - 1; i >= 0; i--) {
        var d = G.detriti[i];
        d.vy += T.C.GRAVITA * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vr * dt;
        if (G.base + d.y + G.cam > v.H + 120) G.detriti.splice(i, 1);
      }
      for (i = G.popups.length - 1; i >= 0; i--) {
        G.popups[i].age += dt;
        if (G.popups[i].age >= 1) G.popups.splice(i, 1);
      }
      var target = Math.max(0, v.H * 0.45 - (G.base + T.cima(s).y));
      G.cam += (target - G.cam) * Math.min(1, dt * 5);
    }
    for (i = G.coriandoli.length - 1; i >= 0; i--) {
      G.coriandoli[i].y += G.coriandoli[i].vy * dt;
      if (G.coriandoli[i].y > v.H + 20) G.coriandoli.splice(i, 1);
    }
  }

  // ---------- disegno ----------

  var tmp = {};
  function sulloSchermo(p, by) {
    tmp.tipo = p.tipo;
    tmp.x = p.x;
    tmp.w = p.w;
    tmp.umore = p.umore;
    tmp.senzaFaccia = p.senzaFaccia;
    tmp.rot = p.rot || 0;
    var sq = p.sqT > 0 ? 1 - 0.18 * Math.sin((p.sqT / 0.25) * Math.PI) : 1;
    tmp.h = p.h * sq;
    tmp.y = by + p.y + p.h * (1 - sq);
    return tmp;
  }

  function zona(r, azione) { r.azione = azione; G.zone.push(r); }

  function dueTasti(y, a, b) {
    zona(D.pulsante(c, v, a[0], v.W / 2 - 136, y, 128, 44, a[1]), a[2]);
    zona(D.pulsante(c, v, b[0], v.W / 2 + 8, y, 128, 44, b[1]), b[2]);
  }

  function disegnaPartita() {
    var s = G.s, L = s.liv, by = G.base + G.cam, y;
    D.sfondo(c, v, L.sfondo, G.cam);
    D.piatto(c, v, by);

    var trema = s.wasabi > 0 ? Math.sin(G.t * 45) * 4 * Math.min(1, s.wasabi) : 0;
    c.save();
    c.translate(trema, 0);
    s.torre.forEach(function (p) {
      var py = by + p.y;
      if (py < v.H && py > -p.h) D.pezzo(c, sulloSchermo(p, by));
    });
    if (s.mobile && by + s.mobile.y < v.H + 40) {
      var m = sulloSchermo(s.mobile, by);
      if (s.bacchette && s.stato === 'gioca') D.aura(c, m, G.t);
      D.pezzo(c, m);
    }
    c.restore();

    G.detriti.forEach(function (d) { D.pezzo(c, sulloSchermo(d, by)); });
    G.popups.forEach(function (p) { D.popup(c, v, p.testo, p.x, by + p.y, p.age); });

    var rec = Math.max(dati.record[G.n] || 0, s.punti);
    var inCorso = (s.stato === 'gioca' || s.stato === 'cade') && !G.pausa;
    var pausa = D.hud(c, v, s.punti, L.obiettivo, rec, inCorso);
    if (pausa) zona(pausa, { tipo: 'pausa' });
    D.coriandoli(c, G.coriandoli, G.t);

    if (G.pausa) {
      y = D.pannello(c, v, 'pausa', [L.n + ' ' + L.nome, s.punti + ' / ' + L.obiettivo + ' pezzi']);
      dueTasti(y, ['riprendi', 'rosso', { tipo: 'riprendi' }], ['menu', 'scuro', { tipo: 'menu' }]);
    } else if (s.stato === 'crollo' && G.fineT > 0.9) {
      y = D.pannello(c, v, 'crollata!', [s.punti + ' / ' + L.obiettivo + ' pezzi', 'record ' + (dati.record[G.n] || 0)]);
      dueTasti(y, ['riprova', 'rosso', { tipo: 'riprova' }], ['menu', 'scuro', { tipo: 'menu' }]);
    } else if (s.stato === 'vinto' && G.fineT > 1.4) {
      if (G.n < T.LIVELLI.length) {
        var dopo = T.LIVELLI[G.n];
        y = D.pannello(c, v, 'livello superato!', [L.nome + ' completato', 'si apre: ' + dopo.nome], '#2f8f4f');
        dueTasti(y, ['avanti', 'rosso', { tipo: 'avanti' }], ['menu', 'scuro', { tipo: 'menu' }]);
      } else {
        y = D.pannello(c, v, "ce l'hai fatta!", ['torre completata!', 'ti aspetta un premio...'], '#2f8f4f');
        zona(D.pulsante(c, v, 'il premio', v.W / 2 - 110, y, 220, 44, 'oro'), { tipo: 'buono' });
      }
    }
  }

  function disegna() {
    c.setTransform(v.k, 0, 0, v.k, 0, 0);
    G.zone = [];
    if (G.schermata === 'menu') {
      D.menu(c, v, dati, G.t).forEach(function (z) { G.zone.push(z); });
    } else if (G.schermata === 'buono') {
      var yb = Math.min(D.buono(c, v) + 24, v.H - 52);
      zona(D.pulsante(c, v, 'condividi', 14, yb, 180, 44, 'oro'), { tipo: 'condividi' });
      zona(D.pulsante(c, v, 'menu', 206, yb, 140, 44, 'scuro'), { tipo: 'menu' });
    } else {
      disegnaPartita();
    }
    if (G.schermata !== 'gioco') D.coriandoli(c, G.coriandoli, G.t);
  }

  // ---------- buono da condividere ----------

  function condividi() {
    var off = document.createElement('canvas');
    off.width = 720;
    off.height = 1280;
    var oc = off.getContext('2d');
    oc.setTransform(2, 0, 0, 2, 0, 0);
    D.buono(oc, { W: 360, H: 640, k: 2 });
    off.toBlob(function (b) {
      if (!b) return;
      var nome = 'buono-sushi.png';
      var file = typeof File === 'function' ? new File([b], nome, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Buono premio' }).catch(function () { /* annullato */ });
        return;
      }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = nome;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
    }, 'image/png');
  }

  // ---------- input ----------

  function azione(a) {
    A.suona('clic');
    if (a.tipo === 'livello') inizia(a.n);
    else if (a.tipo === 'riprova') inizia(G.n);
    else if (a.tipo === 'avanti') inizia(G.n + 1);
    else if (a.tipo === 'pausa') G.pausa = true;
    else if (a.tipo === 'riprendi') G.pausa = false;
    else if (a.tipo === 'menu') { G.schermata = 'menu'; G.s = null; G.coriandoli = []; }
    else if (a.tipo === 'buono') { G.schermata = 'buono'; G.coriandoli = D.nuoviCoriandoli(v, 90); }
    else if (a.tipo === 'condividi') condividi();
    else if (a.tipo === 'suono') {
      dati.suono = !dati.suono;
      A.attivo = dati.suono;
      T.salvataggio.salva(dati);
    }
  }

  function tocco(x, y) {
    A.sblocca();
    for (var i = G.zone.length - 1; i >= 0; i--) {
      var z = G.zone[i];
      if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) { azione(z.azione); return; }
    }
    if (G.schermata === 'gioco' && !G.pausa) T.tocca(G.s);
  }

  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    var r = cv.getBoundingClientRect();
    tocco((e.clientX - r.left) * v.W / r.width, (e.clientY - r.top) * v.W / r.width);
  });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      A.sblocca();
      if (G.schermata === 'gioco' && !G.pausa) T.tocca(G.s);
    } else if (e.code === 'Escape' && G.schermata === 'gioco' && G.s && (G.s.stato === 'gioca' || G.s.stato === 'cade')) {
      G.pausa = !G.pausa;
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && G.schermata === 'gioco' && G.s && (G.s.stato === 'gioca' || G.s.stato === 'cade')) G.pausa = true;
  });

  // ---------- ciclo ----------

  var ultimo = 0;
  function frame(ts) {
    var m = cv.clientWidth + 'x' + cv.clientHeight;
    if (m !== G.misura) { G.misura = m; adatta(); }
    var dt = ultimo ? Math.min(0.05, (ts - ultimo) / 1000) : 0;
    ultimo = ts;
    aggiorna(dt);
    disegna();
    requestAnimationFrame(frame);
  }

  D.carica().then(function () { requestAnimationFrame(frame); });

  // per le prove dal browser (non usato dal gioco)
  T._stato = G;
})();
