// Torre di Sushi: regole pure (niente DOM, niente canvas). Il caso arriva da fuori
// come funzione rnd(), cosi' i test sono deterministici.
// Coordinate di mondo: larghezza 360, y = 0 e' il piano del piatto, verso l'alto negativo.
(function (root) {
  'use strict';

  var T = root.TORRE = root.TORRE || {};

  var C = T.C = {
    W: 360,
    H_PEZZO: 36,
    W_INIZIO: 200,
    STACCO: 70,        // distanza tra il pezzo che scorre e la cima della torre
    GRAVITA: 2600,
    PERFETTO: 5,       // scarto massimo per il "Perfetto!"
    ALLARGA: 10,       // quanto si riallarga la torre dalla terza combo
    GIGANTE: 40,       // quanto e' piu' largo l'uramaki gigante
    P_SPECIALE: 0.12,
    WASABI_S: 3
  };

  var TIPI = ['salmone', 'tonno', 'tamago', 'maki', 'uramaki'];

  T.LIVELLI = [
    { n: 1, nome: 'Mattina', sfondo: 'mattina', obiettivo: 12, vel: 140, acc: 6, velMax: 240, speciali: [], cambio: 0 },
    { n: 2, nome: 'Kaiten', sfondo: 'kaiten', obiettivo: 16, vel: 160, acc: 7, velMax: 280, speciali: ['gigante'], cambio: 0 },
    { n: 3, nome: 'Tramonto', sfondo: 'tramonto', obiettivo: 20, vel: 180, acc: 8, velMax: 310, speciali: ['gigante', 'wasabi', 'bacchette'], cambio: 0 },
    { n: 4, nome: 'Fiume', sfondo: 'fiume', obiettivo: 25, vel: 200, acc: 8, velMax: 340, speciali: ['gigante', 'wasabi', 'bacchette'], cambio: 0.25 }
  ];

  function cima(s) { return s.torre[s.torre.length - 1]; }

  function nuovoMobile(s) {
    var top = cima(s), L = s.liv, rnd = s.rnd;
    var i = Math.floor(rnd() * TIPI.length) % TIPI.length;
    if (TIPI[i] === top.tipo) i = (i + 1) % TIPI.length;
    var m = {
      tipo: TIPI[i], w: top.w, h: C.H_PEZZO, x: 0, y: top.y - C.H_PEZZO - C.STACCO,
      umore: 'neutro', vy: 0, speciale: null
    };

    var ammesso = L.speciali.length > 0 && s.torre.length > 1 && !s.ultimoSpeciale;
    if (ammesso && rnd() < C.P_SPECIALE) {
      m.speciale = L.speciali[Math.floor(rnd() * L.speciali.length) % L.speciali.length];
      if (m.speciale === 'gigante') {
        m.tipo = 'uramaki';
        m.w = Math.min(C.W_INIZIO, top.w + C.GIGANTE);
      } else {
        m.tipo = m.speciale;
      }
      s.eventi.push({ tipo: 'speciale', nome: m.speciale });
    }
    s.ultimoSpeciale = !!m.speciale;

    s.dir = s.torre.length % 2 ? 1 : -1;
    m.x = s.dir > 0 ? -m.w * 0.3 : C.W - m.w * 0.7;
    s.vel = Math.min(L.velMax, L.vel + L.acc * s.punti);
    s.cambioT = null;
    if (L.cambio && rnd() < L.cambio) s.cambioT = 0.3 + rnd() * 1.2;
    s.mobile = m;
  }

  T.nuovaPartita = function (n, rnd) {
    var L = T.LIVELLI[n - 1];
    var s = {
      liv: L, rnd: rnd || Math.random, t: 0,
      torre: [{ tipo: 'salmone', x: (C.W - C.W_INIZIO) / 2, y: -C.H_PEZZO, w: C.W_INIZIO, h: C.H_PEZZO, umore: 'neutro', umoreT: 0, sqT: 0 }],
      mobile: null, stato: 'gioca', punti: 0, combo: 0, dir: 1, vel: L.vel,
      wasabi: 0, bacchette: false, ultimoSpeciale: false, cambioT: null, eventi: []
    };
    nuovoMobile(s);
    return s;
  };

  T.tocca = function (s) {
    if (s.stato !== 'gioca') return;
    if (s.bacchette) s.mobile.x = cima(s).x + (cima(s).w - s.mobile.w) / 2;
    s.stato = 'cade';
    s.mobile.vy = 200;
    s.eventi.push({ tipo: 'caduta' });
  };

  function umore(p, u, t) { p.umore = u; p.umoreT = t; }

  function atterra(s) {
    var m = s.mobile, top = cima(s);
    var L = Math.max(m.x, top.x), R = Math.min(m.x + m.w, top.x + top.w), ov = R - L;
    if (ov <= 0) { crolla(s); return; }

    var pezzo = { tipo: m.tipo, y: top.y - m.h, h: m.h, umore: 'neutro', umoreT: 0, sqT: 0.25, speciale: m.speciale };
    var diff = m.x - top.x;
    var perfetto = s.bacchette || (Math.abs(diff) <= C.PERFETTO && m.w === top.w);

    if (m.speciale === 'gigante') {
      // l'uramaki gigante non si taglia: riallarga la torre
      pezzo.x = m.x;
      pezzo.w = m.w;
      umore(pezzo, 'felice', 0.8);
      s.eventi.push({ tipo: 'posato' });
    } else if (perfetto) {
      s.combo++;
      pezzo.x = top.x;
      pezzo.w = top.w;
      if (s.combo >= 3 && pezzo.w < C.W_INIZIO) {
        pezzo.w = Math.min(C.W_INIZIO, top.w + C.ALLARGA);
        pezzo.x -= (pezzo.w - top.w) / 2;
      }
      umore(pezzo, 'felice', 0.8);
      s.eventi.push({ tipo: 'perfetto', combo: s.combo });
    } else {
      s.combo = 0;
      pezzo.x = L;
      pezzo.w = ov;
      umore(pezzo, 'paura', 0.6);
      s.eventi.push({
        tipo: 'taglio',
        detrito: { tipo: m.tipo, x: diff > 0 ? R : m.x, y: pezzo.y, w: m.w - ov, h: m.h, lato: diff > 0 ? 1 : -1 }
      });
    }
    s.bacchette = false;
    s.torre.push(pezzo);
    s.punti++;

    if (m.speciale === 'wasabi') {
      s.wasabi = C.WASABI_S;
      s.torre.forEach(function (p) { umore(p, 'stordito', C.WASABI_S); });
    }
    if (m.speciale === 'bacchette') s.bacchette = true;

    if (s.punti >= s.liv.obiettivo) {
      s.stato = 'vinto';
      s.mobile = null;
      s.torre.forEach(function (p) { umore(p, 'felice', 99); });
      s.eventi.push({ tipo: 'vittoria' });
      return;
    }
    s.stato = 'gioca';
    nuovoMobile(s);
  }

  function crolla(s) {
    var m = s.mobile;
    s.stato = 'crollo';
    m.vx = m.x + m.w / 2 < C.W / 2 ? -50 : 50;
    m.vr = m.vx > 0 ? 2.5 : -2.5;
    m.rot = 0;
    m.umore = 'paura';
    s.torre.forEach(function (p) { umore(p, 'paura', 99); });
    s.eventi.push({ tipo: 'crollo' });
  }

  T.passo = function (s, dt) {
    s.t += dt;
    var m = s.mobile;

    if (s.stato === 'gioca') {
      var top = cima(s);
      if (s.cambioT != null) {
        s.cambioT -= dt;
        if (s.cambioT <= 0) { s.dir = -s.dir; s.cambioT = null; }
      }
      m.x += s.dir * s.vel * dt;
      var minX = -m.w * 0.3, maxX = C.W - m.w * 0.7;
      if (m.x < minX) { m.x = minX; s.dir = 1; }
      if (m.x > maxX) { m.x = maxX; s.dir = -1; }
      m.y = top.y - C.H_PEZZO - C.STACCO + Math.sin(s.t * 3) * 3;
    } else if (s.stato === 'cade') {
      m.vy += C.GRAVITA * dt;
      m.y += m.vy * dt;
      if (m.y + m.h >= cima(s).y) atterra(s);
    } else if (s.stato === 'crollo') {
      m.vy += C.GRAVITA * dt;
      m.y += m.vy * dt;
      m.x += m.vx * dt;
      m.rot += m.vr * dt;
    }

    if (s.wasabi > 0) s.wasabi = Math.max(0, s.wasabi - dt);
    s.torre.forEach(function (p) {
      if (p.sqT > 0) p.sqT = Math.max(0, p.sqT - dt);
      if (p.umoreT > 0) {
        p.umoreT -= dt;
        if (p.umoreT <= 0) { p.umoreT = 0; p.umore = 'neutro'; }
      }
    });
  };

  T.cima = cima;

  if (typeof module === 'object' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
