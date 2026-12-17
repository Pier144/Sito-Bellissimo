/* Fiori vettoriali disegnati in canvas.
   Non si vedono mai così come sono: la pagina li disegna su una tela nascosta
   (LARGO x ALTO) e poi la ricampiona in caratteri ASCII o in punti e linee. */
(function () {
  'use strict';

  const LARGO = 700, ALTO = 1000;
  // punto in cui i gambi si raccolgono (il "manico" del mazzo)
  const MANICO = { x: 350, y: 905 };

  // generatore casuale con seme: lo stesso mazzo esce sempre uguale
  function casuale(seme) {
    let s = seme >>> 0 || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- gambi e foglie ---------- */

  function gambo(ctx, x0, y0, x1, y1, spessore, piega, colore) {
    // dal fiore (x0,y0) al manico (x1,y1), curvo di "piega"
    const cx = (x0 + x1) / 2 + piega, cy = (y0 + y1) / 2;
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, colore || '#5fae3c');
    g.addColorStop(1, '#2f6e22');
    ctx.save();
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    // un tratto unico che si allarga verso il basso: piu' passate sovrapposte
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = spessore * (1 - i * 0.28);
      ctx.globalAlpha = i === 0 ? 1 : 0.5;
      if (i === 2) ctx.strokeStyle = 'rgba(190,240,150,.55)';
      ctx.beginPath();
      ctx.moveTo(x0 + (i === 2 ? -spessore * 0.2 : 0), y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    }
    ctx.restore();
    return { x0, y0, cx, cy, x1, y1 };
  }

  // punto e direzione sul gambo (curva quadratica) al parametro t
  function suGambo(g, t) {
    const u = 1 - t;
    const x = u * u * g.x0 + 2 * u * t * g.cx + t * t * g.x1;
    const y = u * u * g.y0 + 2 * u * t * g.cy + t * t * g.y1;
    const dx = 2 * u * (g.cx - g.x0) + 2 * t * (g.x1 - g.cx);
    const dy = 2 * u * (g.cy - g.y0) + 2 * t * (g.y1 - g.cy);
    return { x, y, a: Math.atan2(dy, dx) };
  }

  // foglia lanceolata: base in (0,0), punta verso (0,-lungo)
  function foglia(ctx, x, y, angolo, lungo, largo, chiara, scura) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angolo);
    const piega = largo * 0.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(largo, -lungo * 0.2, largo * 0.8, -lungo * 0.7, piega, -lungo);
    ctx.bezierCurveTo(-largo * 0.3, -lungo * 0.7, -largo * 0.9, -lungo * 0.25, 0, 0);
    const g = ctx.createLinearGradient(-largo, 0, largo, 0);
    g.addColorStop(0, scura || '#2d7a2a');
    g.addColorStop(0.55, chiara || '#5cb84a');
    g.addColorStop(1, scura || '#2d7a2a');
    ctx.fillStyle = g;
    ctx.fill();
    // nervatura centrale
    ctx.strokeStyle = 'rgba(200,250,170,.6)';
    ctx.lineWidth = Math.max(1.2, largo * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(largo * 0.35, -lungo * 0.5, piega, -lungo);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- giglio ---------- */

  const GIGLI = {
    stargazer: { base: '#f3e37a', centro: '#e0245e', punta: '#f6a6c4', bordo: '#ffffff', macchie: '#8a0d36', antere: '#b5441c' },
    rosso:     { base: '#f7c64a', centro: '#d3122a', punta: '#ff5a4a', bordo: '#ffb0a0', macchie: '#5a0610', antere: '#7a2a10' },
    bianco:    { base: '#d9f0a0', centro: '#fbf6ee', punta: '#ffffff', bordo: '#ffffff', macchie: '#c9a0b0', antere: '#c0651e' },
    giallo:    { base: '#f2a21e', centro: '#ffd23a', punta: '#fff07a', bordo: '#fff6c0', macchie: '#b05a10', antere: '#8a3a10' },
    arancio:   { base: '#f7b02e', centro: '#f26a12', punta: '#ff9a3a', bordo: '#ffd090', macchie: '#4a1a08', antere: '#6a2208' },
    rosa:      { base: '#f7e27a', centro: '#f27ab0', punta: '#fbd0e4', bordo: '#ffffff', macchie: '#b02a6a', antere: '#b5441c' },
  };

  function petaloGiglio(ctx, r, lungo, largo, piega, col, retro) {
    ctx.beginPath();
    ctx.moveTo(-largo * 0.18, 0);
    ctx.bezierCurveTo(-largo * 0.95, -lungo * 0.18, -largo * 0.75, -lungo * 0.72, piega, -lungo);
    ctx.bezierCurveTo(largo * 0.75, -lungo * 0.7, largo * 0.95, -lungo * 0.18, largo * 0.18, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, piega, -lungo);
    g.addColorStop(0, col.base);
    g.addColorStop(0.22, col.centro);
    g.addColorStop(0.7, col.centro);
    g.addColorStop(1, col.punta);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // bordi piu' chiari: tratto largo sul contorno, metà cade dentro
    ctx.strokeStyle = col.bordo;
    ctx.globalAlpha = retro ? 0.25 : 0.5;
    ctx.lineWidth = largo * 0.45;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // fascia centrale piu' scura
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = largo * 0.28;
    ctx.beginPath();
    ctx.moveTo(0, -lungo * 0.08);
    ctx.quadraticCurveTo(piega * 0.3, -lungo * 0.55, piega, -lungo);
    ctx.stroke();
    // nervatura
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -lungo * 0.05);
    ctx.quadraticCurveTo(piega * 0.3, -lungo * 0.55, piega, -lungo);
    ctx.stroke();
    // macchie (puntini scuri) nella metà bassa
    ctx.fillStyle = col.macchie;
    for (let i = 0; i < 26; i++) {
      const t = 0.12 + r() * 0.5;
      const lato = (r() - 0.5) * largo * 0.9 * Math.sin(Math.PI * Math.min(1, t * 1.6));
      const rr = 0.9 + r() * 2.2;
      ctx.beginPath();
      ctx.ellipse(lato + piega * t * t, -lungo * t, rr, rr * 1.6, 0, 0, TAU);
      ctx.fill();
    }
    // papille sulla base
    ctx.fillStyle = 'rgba(255,240,140,.5)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc((r() - 0.5) * largo * 0.4, -lungo * (0.04 + r() * 0.15), 1.2, 0, TAU);
      ctx.fill();
    }
    if (retro) {
      ctx.fillStyle = 'rgba(40,0,20,.22)';
      ctx.fillRect(-largo, -lungo, largo * 2, lungo);
    }
    ctx.restore();
  }

  function giglio(ctx, x, y, s, rot, inclina, colore, seme) {
    const r = casuale(seme);
    const col = GIGLI[colore] || GIGLI.stargazer;
    const lungo = 120 * s, largo = 46 * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, inclina); // vista di tre quarti
    // sei petali: tre esterni piu' stretti, tre interni piu' larghi
    const petali = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + (r() - 0.5) * 0.18 - Math.PI / 2;
      petali.push({
        a,
        lungo: lungo * (i % 2 ? 0.95 : 1.04) * (0.92 + r() * 0.12),
        largo: largo * (i % 2 ? 1.12 : 0.86),
        piega: (r() - 0.5) * largo * 0.9,
        dietro: Math.sin(a) < -0.2,
      });
    }
    // prima quelli dietro (verso l'alto), poi gli altri
    petali.sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
    for (const p of petali) {
      ctx.save();
      ctx.rotate(p.a + Math.PI / 2);
      petaloGiglio(ctx, r, p.lungo, p.largo, p.piega, col, p.dietro);
      ctx.restore();
    }
    // gola verde-gialla
    const gola = ctx.createRadialGradient(0, 0, 0, 0, 0, lungo * 0.22);
    gola.addColorStop(0, '#d8f07a');
    gola.addColorStop(1, 'rgba(216,240,122,0)');
    ctx.fillStyle = gola;
    ctx.beginPath();
    ctx.arc(0, 0, lungo * 0.22, 0, TAU);
    ctx.fill();
    ctx.restore();

    // stami: fuori dalla prospettiva, sporgono verso chi guarda
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const pistillo = i === 6;
      const a = pistillo ? -Math.PI / 2 + (r() - 0.5) * 0.3 : (i / 6) * TAU + r() * 0.6;
      const l = lungo * (pistillo ? 0.78 : 0.55 + r() * 0.15);
      const ex = Math.cos(a) * l * 0.85, ey = Math.sin(a) * l * 0.6 * inclina - l * 0.25;
      ctx.strokeStyle = pistillo ? '#9ccf5a' : '#c9e88a';
      ctx.lineWidth = (pistillo ? 3.2 : 2) * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(ex * 0.4, ey * 0.2 - l * 0.35, ex, ey);
      ctx.stroke();
      if (pistillo) {
        ctx.fillStyle = '#5f8f2a';
        ctx.beginPath();
        ctx.arc(ex, ey, 5 * s, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = col.antere;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 9 * s, 3.6 * s, a + Math.PI / 2 + (r() - 0.5), 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,170,80,.7)';
        ctx.beginPath();
        ctx.arc(ex + 2 * s, ey - 1 * s, 2 * s, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function boccioloGiglio(ctx, x, y, s, rot, colore) {
    const col = GIGLI[colore] || GIGLI.stargazer;
    const l = 95 * s, w = 20 * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(w * 1.3, -l * 0.3, w * 0.9, -l * 0.8, w * 0.2, -l);
    ctx.bezierCurveTo(-w * 0.6, -l * 0.8, -w * 1.2, -l * 0.3, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, -l);
    g.addColorStop(0, '#5aa83a');
    g.addColorStop(0.55, '#b8d860');
    g.addColorStop(1, col.punta);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,90,20,.5)';
    ctx.lineWidth = 1.5;
    for (const k of [-0.45, 0.1, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(w * k * 0.4, -l * 0.08);
      ctx.quadraticCurveTo(w * k, -l * 0.55, w * 0.2, -l * 0.97);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- rosa ---------- */

  const ROSE = {
    rossa:  ['#5a0414', '#a80c26', '#e8304a', '#ff7a8a'],
    rosa:   ['#8a2a5a', '#e0609a', '#f7a0c4', '#ffe0ec'],
    bianca: ['#4e4a3e', '#b3ab98', '#e8e0cf', '#ffffff'],
    avorio: ['#5e4832', '#ccb798', '#f0e2cc', '#fffaf0'],
    cipria: ['#64403f', '#d2aea8', '#f2ddd8', '#fff8f6'],
    pesca:  ['#a04a2a', '#f08a5a', '#ffbe94', '#fff0e0'],
  };

  function rosa(ctx, x, y, s, rot, colore, seme) {
    const r = casuale(seme);
    const [buio, scuro, medio, chiaro] = ROSE[colore] || ROSE.rossa;
    const R = 62 * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, 0.82);
    // ombra scura sotto la rosa: la stacca da quelle vicine (sulle rose
    // chiare, senza, i caratteri e i punti si fondono in una macchia unica)
    const om = ctx.createRadialGradient(0, R * 0.08, R * 0.92, 0, R * 0.08, R * 1.42);
    om.addColorStop(0, 'rgba(6,5,4,.97)');
    om.addColorStop(0.55, 'rgba(6,5,4,.8)');
    om.addColorStop(1, 'rgba(6,5,4,0)');
    ctx.fillStyle = om;
    ctx.beginPath();
    ctx.arc(0, R * 0.08, R * 1.42, 0, TAU);
    ctx.fill();
    // sepali verdi sotto
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + r();
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = '#3c8a30';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(R * 0.4, R * 0.6, 0, R * 1.18);
      ctx.quadraticCurveTo(-R * 0.4, R * 0.6, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    // corone di petali dall'esterno all'interno
    const giri = 6;
    for (let g = 0; g < giri; g++) {
      const t = g / (giri - 1);
      const n = Math.max(3, Math.round(lerp(7, 3, t)));
      const raggio = R * lerp(1, 0.22, t);
      const off = r() * TAU;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * TAU;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(0, -raggio * 0.35);
        const pw = raggio * lerp(1.15, 0.95, t), ph = raggio * 0.85;
        ctx.beginPath();
        ctx.moveTo(-pw, ph * 0.2);
        ctx.bezierCurveTo(-pw * 1.05, -ph * 0.9, pw * 1.05, -ph * 0.9, pw, ph * 0.2);
        ctx.quadraticCurveTo(0, ph * 0.55, -pw, ph * 0.2);
        const gr = ctx.createLinearGradient(0, ph * 0.4, 0, -ph * 0.7);
        gr.addColorStop(0, buio);
        gr.addColorStop(0.45, lerp(0, 1, t) > 0.6 ? scuro : medio);
        gr.addColorStop(1, t > 0.75 ? medio : chiaro);
        ctx.fillStyle = gr;
        ctx.fill();
        // orlo chiaro arrotolato
        ctx.strokeStyle = chiaro;
        ctx.globalAlpha = 0.75 - t * 0.35;
        ctx.lineWidth = Math.max(1.2, 3.2 * s * (1 - t * 0.5));
        ctx.beginPath();
        ctx.moveTo(-pw * 0.92, -ph * 0.1);
        ctx.bezierCurveTo(-pw * 0.9, -ph * 0.72, pw * 0.9, -ph * 0.72, pw * 0.92, -ph * 0.1);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }
    // spirale al centro (sulle rose chiare piu' tenue, se no sembra un occhio)
    const chiara = colore === 'bianca' || colore === 'avorio' || colore === 'cipria';
    ctx.strokeStyle = chiara ? scuro : buio;
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    for (let k = 0; k < 60; k++) {
      const a = k * 0.32, rr = R * 0.02 + k * R * 0.0035;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- giglio ragno (Lycoris) ---------- */

  function ragno(ctx, x, y, s, seme, colore) {
    const r = casuale(seme);
    const rosso = colore || '#e01a2e';
    const fiori = 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = 'round';
    for (let f = 0; f < fiori; f++) {
      const a = -Math.PI / 2 + (f / fiori - 0.5) * Math.PI * 1.7 + (r() - 0.5) * 0.3;
      const d = 26 * s;
      const fx = Math.cos(a) * d, fy = Math.sin(a) * d * 0.7;
      // peduncolo
      ctx.strokeStyle = '#4e9a34';
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      // petali stretti, ondulati e ripiegati all'indietro
      for (let p = 0; p < 6; p++) {
        const b = a + (p / 6 - 0.5) * 2.4 + (r() - 0.5) * 0.3;
        const l = (40 + r() * 14) * s;
        const ex = fx + Math.cos(b) * l, ey = fy + Math.sin(b) * l * 0.8;
        const ricciolo = (r() < 0.5 ? -1 : 1) * 14 * s;
        ctx.strokeStyle = rosso;
        ctx.lineWidth = 6 * s;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.bezierCurveTo(
          fx + Math.cos(b) * l * 0.4 + ricciolo * 0.6, fy + Math.sin(b) * l * 0.4 - 6 * s,
          ex - ricciolo, ey - 18 * s,
          ex, ey + 4 * s);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,150,150,.6)';
        ctx.lineWidth = 1.6 * s;
        ctx.stroke();
      }
      // stami lunghissimi che salgono ad arco
      for (let k = 0; k < 7; k++) {
        const b = a + (k / 6 - 0.5) * 1.1;
        const l = (95 + r() * 35) * s;
        const ex = fx + Math.cos(b) * l * 0.9, ey = fy + Math.sin(b) * l * 0.55 - l * 0.45;
        ctx.strokeStyle = '#ff3a48';
        ctx.lineWidth = 1.4 * s;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(fx + Math.cos(b) * l * 0.35, fy - l * 0.55, ex, ey);
        ctx.stroke();
        ctx.fillStyle = '#ffd060';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 3.2 * s, 1.6 * s, b, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ---------- girasole ---------- */

  function girasole(ctx, x, y, s, rot, seme) {
    const r = casuale(seme);
    const R = 58 * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, 0.88);
    for (let giro = 0; giro < 2; giro++) {
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + giro * (TAU / n / 2) + (r() - 0.5) * 0.08;
        const l = R * (giro ? 0.95 : 1.05) * (0.9 + r() * 0.2);
        ctx.save();
        ctx.rotate(a);
        ctx.translate(0, -R * 0.62);
        const w = R * 0.2;
        ctx.beginPath();
        ctx.moveTo(-w * 0.6, 0);
        ctx.bezierCurveTo(-w * 1.1, -l * 0.4, -w * 0.4, -l * 0.9, (r() - 0.5) * w, -l);
        ctx.bezierCurveTo(w * 0.4, -l * 0.9, w * 1.1, -l * 0.4, w * 0.6, 0);
        const g = ctx.createLinearGradient(0, 0, 0, -l);
        g.addColorStop(0, giro ? '#c46a08' : '#d88a0a');
        g.addColorStop(0.35, '#f5b400');
        g.addColorStop(1, '#ffe066');
        ctx.fillStyle = g;
        if (giro === 0) ctx.globalAlpha = 0.85;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(160,80,0,.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(0, -l * 0.85);
        ctx.stroke();
        ctx.restore();
      }
    }
    // disco con i semi a spirale (angolo aureo)
    const dR = R * 0.68;
    const dg = ctx.createRadialGradient(-dR * 0.2, -dR * 0.25, 0, 0, 0, dR);
    dg.addColorStop(0, '#6a3a0a');
    dg.addColorStop(0.6, '#3a1c06');
    dg.addColorStop(1, '#22110a');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(0, 0, dR, 0, TAU);
    ctx.fill();
    const aureo = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 260; i++) {
      const rr = dR * 0.96 * Math.sqrt(i / 260), a = i * aureo;
      const t = rr / dR;
      ctx.fillStyle = t < 0.3 ? '#a8c040' : t < 0.75 ? '#8a4a10' : '#c47a20';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, (1 + t * 1.6) * s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function fogliaCuore(ctx, x, y, angolo, l) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angolo);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(l * 0.9, -l * 0.05, l * 0.6, -l * 0.9, 0, -l);
    ctx.bezierCurveTo(-l * 0.6, -l * 0.9, -l * 0.9, -l * 0.05, 0, 0);
    const g = ctx.createLinearGradient(-l * 0.5, 0, l * 0.5, -l);
    g.addColorStop(0, '#2a6a22');
    g.addColorStop(1, '#6ab84a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,250,170,.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -l * 0.95);
    for (let k = 1; k < 5; k++) {
      ctx.moveTo(0, -l * k * 0.18);
      ctx.lineTo(l * 0.35, -l * (k * 0.18 + 0.12));
      ctx.moveTo(0, -l * k * 0.18);
      ctx.lineTo(-l * 0.35, -l * (k * 0.18 + 0.12));
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- lavanda ---------- */

  function lavanda(ctx, x0, y0, x1, y1, piega, seme) {
    const r = casuale(seme);
    const g = gambo(ctx, x0, y0, x1, y1, 3.2, piega, '#7fae5a');
    // spiga: verticilli di boccioli nella parte alta del gambo
    for (let i = 0; i < 16; i++) {
      const t = 0.01 + i * 0.022;
      const p = suGambo(g, t);
      const gr = 1 - i / 22;
      const n = 6;
      for (let k = 0; k < n; k++) {
        const lato = (k / (n - 1) - 0.5) * 2;
        const bx = p.x + lato * 7 * gr + (r() - 0.5) * 3;
        const by = p.y + (r() - 0.5) * 4;
        const c = ['#6a48b8', '#8a64d8', '#a888ee', '#5a3a9a', '#c0a8f8'][Math.floor(r() * 5)];
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(bx, by, 3.4 * gr + 1.2, 5 * gr + 1.6, lato * 0.6 + p.a + Math.PI / 2, 0, TAU);
        ctx.fill();
      }
    }
  }

  /* ---------- ortensia ---------- */

  const ORTENSIE = {
    blu:    [[90, 130, 230], [150, 120, 230], [120, 190, 250]],
    viola:  [[160, 100, 220], [210, 130, 230], [120, 90, 200]],
    rosa:   [[240, 130, 190], [250, 180, 210], [210, 110, 200]],
  };

  function ortensia(ctx, x, y, R, colore, seme) {
    const r = casuale(seme);
    const tav = ORTENSIE[colore] || ORTENSIE.blu;
    // ombra della palla
    const om = ctx.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.1, x, y, R * 1.05);
    om.addColorStop(0, 'rgba(255,255,255,.08)');
    om.addColorStop(1, 'rgba(0,0,0,.0)');
    const fiorellini = [];
    const n = Math.round(R * R / 55);
    for (let i = 0; i < n; i++) {
      const rr = R * Math.sqrt(r()), a = r() * TAU;
      fiorellini.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.9, z: 1 - rr / R });
    }
    fiorellini.sort((p, q) => p.z - q.z);
    for (const f of fiorellini) {
      const c = tav[Math.floor(r() * tav.length)];
      // luce dall'alto a sinistra
      const luce = 0.55 + 0.45 * Math.max(0, Math.min(1, 1 - ((f.x - x) + (f.y - y)) / (R * 2.2))) * (0.6 + f.z * 0.6);
      const col = `rgb(${c[0] * luce | 0},${c[1] * luce | 0},${c[2] * luce | 0})`;
      const s = 7 + r() * 4;
      const rot = r() * TAU;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      for (let k = 0; k < 4; k++) {
        ctx.rotate(TAU / 4);
        ctx.beginPath();
        ctx.ellipse(0, -s * 0.55, s * 0.5, s * 0.6, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath();
      ctx.arc(0, 0, 1.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function fogliaLarga(ctx, x, y, angolo, l) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angolo);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    // bordo seghettato
    const passi = 9;
    for (let i = 0; i <= passi; i++) {
      const t = i / passi;
      const w = Math.sin(Math.PI * t) * l * 0.42;
      ctx.lineTo(w + (i % 2) * 3, -l * t);
    }
    for (let i = passi; i >= 0; i--) {
      const t = i / passi;
      const w = Math.sin(Math.PI * t) * l * 0.42;
      ctx.lineTo(-w - (i % 2) * 3, -l * t);
    }
    const g = ctx.createLinearGradient(-l * 0.4, 0, l * 0.4, 0);
    g.addColorStop(0, '#24601e');
    g.addColorStop(0.5, '#4f9e3a');
    g.addColorStop(1, '#24601e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,160,.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -l);
    for (let k = 1; k < 6; k++) {
      ctx.moveTo(0, -l * k * 0.15);
      ctx.lineTo(l * 0.28, -l * (k * 0.15 + 0.1));
      ctx.moveTo(0, -l * k * 0.15);
      ctx.lineTo(-l * 0.28, -l * (k * 0.15 + 0.1));
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- nastro ---------- */

  function nastro(ctx, x, y, colore) {
    const c = colore || '#f48fb8';
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = c;
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    // fascia
    ctx.beginPath();
    ctx.roundRect(-26, -12, 52, 24, 6);
    ctx.fill();
    // due asole
    for (const lato of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(lato * 30, -42, lato * 78, -22, lato * 62, 6);
      ctx.bezierCurveTo(lato * 52, 20, lato * 20, 10, 0, 0);
      ctx.fill();
      ctx.stroke();
      // code
      ctx.beginPath();
      ctx.moveTo(lato * 4, 6);
      ctx.quadraticCurveTo(lato * 24, 40, lato * 18, 78);
      ctx.lineTo(lato * 32, 70);
      ctx.quadraticCurveTo(lato * 30, 36, lato * 10, 4);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TAU);
    ctx.fill();
    ctx.restore();
  }


  /* ---------- verde e fiorellini di contorno ---------- */

  function boccioloRosa(ctx, x, y, s, rot, colore) {
    const [buio, scuro, medio, chiaro] = ROSE[colore] || ROSE.bianca;
    const l = 46 * s, w = 17 * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // petali chiusi a goccia
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(w * 1.4, -l * 0.25, w * 0.8, -l * 0.85, 0, -l);
    ctx.bezierCurveTo(-w * 0.8, -l * 0.85, -w * 1.4, -l * 0.25, 0, 0);
    const g = ctx.createLinearGradient(-w, 0, w, -l);
    g.addColorStop(0, scuro);
    g.addColorStop(0.6, medio);
    g.addColorStop(1, chiaro);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = buio;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -l * 0.15);
    ctx.quadraticCurveTo(w * 0.3, -l * 0.5, -w * 0.1, -l * 0.95);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // sepali che abbracciano il bocciolo
    ctx.fillStyle = '#3f8a34';
    for (const lato of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(lato * w * 1.3, -l * 0.25, lato * w * 0.5, -l * (lato ? 0.6 : 0.45));
      ctx.quadraticCurveTo(lato * w * 0.4, -l * 0.2, 0, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // nebbiolina (gypsophila): rametti sottili pieni di puntini bianchi
  function nebbiolina(ctx, x0, y0, x1, y1, seme, colore) {
    const r = casuale(seme);
    const fiore = colore || '#fbf7f0';
    ctx.save();
    ctx.lineCap = 'round';
    function ramo(ax, ay, ang, lung, liv) {
      const bx = ax + Math.cos(ang) * lung, by = ay + Math.sin(ang) * lung;
      ctx.strokeStyle = liv ? '#9ab27e' : '#7f9a68';
      ctx.lineWidth = Math.max(0.8, 2 - liv * 0.5);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      if (liv >= 3) {
        // grappolo di fiorellini
        const n = 3 + Math.floor(r() * 5);
        for (let i = 0; i < n; i++) {
          const rr = 1.6 + r() * 2.2;
          const px = bx + (r() - 0.5) * 9, py = by + (r() - 0.5) * 9;
          ctx.fillStyle = r() < 0.15 ? '#f4e3e6' : fiore;
          ctx.beginPath();
          ctx.arc(px, py, rr, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(200,190,150,.8)';
          ctx.beginPath();
          ctx.arc(px, py, rr * 0.35, 0, TAU);
          ctx.fill();
        }
        return;
      }
      const figli = 2 + (r() < 0.5 ? 1 : 0);
      for (let i = 0; i < figli; i++) {
        ramo(bx, by, ang + (r() - 0.5) * 1.5, lung * (0.55 + r() * 0.2), liv + 1);
      }
    }
    // gambo principale fino al punto di partenza della nuvola
    ctx.strokeStyle = '#7f9a68';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 40, (y0 + y1) / 2, x0, y0);
    ctx.stroke();
    const su = Math.atan2(y0 - y1, x0 - x1);
    for (let i = 0; i < 4; i++) ramo(x0, y0, su + (r() - 0.5) * 1.6, 34 + r() * 18, 1);
    ctx.restore();
  }

  // eucalipto: rametto curvo con foglie tonde grigio-verdi
  function eucalipto(ctx, x0, y0, x1, y1, piega, seme) {
    const r = casuale(seme);
    const g = { x0, y0, x1, y1, cx: (x0 + x1) / 2 + piega, cy: (y0 + y1) / 2 };
    ctx.save();
    ctx.strokeStyle = '#7c6a5a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(g.cx, g.cy, x1, y1);
    ctx.stroke();
    for (let i = 0; i < 13; i++) {
      // foglie nella parte che sporge dal mazzo, piu' piccole verso la punta
      const t = 0.4 + i * 0.047;
      const p = suGambo(g, t);
      const raggio = 15 + r() * 4 - i * 0.6;
      const lato = i % 2 ? 1 : -1;
      const ax = p.x + Math.cos(p.a + lato * Math.PI / 2) * raggio * 0.9;
      const ay = p.y + Math.sin(p.a + lato * Math.PI / 2) * raggio * 0.9;
      const gr = ctx.createRadialGradient(ax - raggio * 0.3, ay - raggio * 0.3, 1, ax, ay, raggio);
      gr.addColorStop(0, '#c7d8cc');
      gr.addColorStop(0.7, '#8fae9e');
      gr.addColorStop(1, '#5f7f70');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(ax, ay, raggio, raggio * 0.86, p.a, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,240,230,.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ax, ay);
      ctx.stroke();
    }
    ctx.restore();
  }

  // spiga di grano
  function spiga(ctx, x0, y0, x1, y1, seme) {
    const r = casuale(seme);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c9a24e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x0, y0);
    ctx.stroke();
    const a = Math.atan2(y0 - y1, x0 - x1);
    const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    for (let i = 0; i < 11; i++) {
      for (const lato of [-1, 1]) {
        const d = i * 6.2;
        const cx = x0 - ux * d + nx * lato * 4.5, cy = y0 - uy * d + ny * lato * 4.5;
        ctx.fillStyle = ['#e7c66a', '#d8ad48', '#f2d88a'][Math.floor(r() * 3)];
        ctx.beginPath();
        ctx.ellipse(cx, cy, 6.2, 3.4, a + lato * 0.45, 0, TAU);
        ctx.fill();
        // reste
        ctx.strokeStyle = 'rgba(240,215,140,.7)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a + lato * 0.35) * 22, cy + Math.sin(a + lato * 0.35) * 22);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // margheritina di contorno
  function margherita(ctx, x, y, s, seme) {
    const r = casuale(seme);
    const n = 16;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.85);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r() * 0.1;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = r() < 0.5 ? '#ffffff' : '#f3efe6';
      ctx.beginPath();
      ctx.ellipse(0, -11 * s, 2.8 * s, 9 * s, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(-1, -1, 0, 0, 0, 5.5 * s);
    g.addColorStop(0, '#ffe066');
    g.addColorStop(1, '#e0a010');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // carta che avvolge i gambi: due fogli con le pieghe
  function carta(ctx, colori) {
    const [dietro, davanti, piega] = colori;
    ctx.save();
    // foglio dietro, che si apre a ventaglio
    ctx.beginPath();
    ctx.moveTo(MANICO.x - 40, MANICO.y + 8);
    ctx.lineTo(120, 560);
    ctx.quadraticCurveTo(200, 520, 260, 545);
    ctx.quadraticCurveTo(350, 500, 440, 545);
    ctx.quadraticCurveTo(500, 520, 580, 560);
    ctx.lineTo(MANICO.x + 40, MANICO.y + 8);
    ctx.closePath();
    ctx.fillStyle = dietro;
    ctx.fill();
    ctx.restore();
  }

  function cartaDavanti(ctx, colori) {
    const [dietro, davanti, piega] = colori;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(MANICO.x - 38, MANICO.y + 8);
    ctx.lineTo(165, 650);
    ctx.quadraticCurveTo(260, 690, 350, 660);
    ctx.quadraticCurveTo(440, 690, 535, 650);
    ctx.lineTo(MANICO.x + 38, MANICO.y + 8);
    ctx.closePath();
    const g = ctx.createLinearGradient(165, 0, 535, 0);
    g.addColorStop(0, piega);
    g.addColorStop(0.35, davanti);
    g.addColorStop(0.5, piega);
    g.addColorStop(0.65, davanti);
    g.addColorStop(1, piega);
    ctx.fillStyle = g;
    ctx.fill();
    // pieghe della carta
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 2;
    for (const [xa, xb] of [[230, 335], [350, 350], [470, 365]]) {
      ctx.beginPath();
      ctx.moveTo(xa, 668);
      ctx.lineTo(xb, MANICO.y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(165, 650);
    ctx.quadraticCurveTo(260, 690, 350, 660);
    ctx.quadraticCurveTo(440, 690, 535, 650);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- composizioni ---------- */

  function fogliaSulGambo(ctx, g, t, lato, lungo, largo) {
    const p = suGambo(g, t);
    foglia(ctx, p.x, p.y, p.a - Math.PI / 2 + lato * 0.75, lungo, largo);
  }

  const MAZZI = {
    giglio(ctx) {
      const fiori = [
        { x: 300, y: 300, s: 1.45, rot: -0.25, inc: 0.78, c: 'stargazer', seme: 11, piega: -40 },
        { x: 490, y: 440, s: 1.3, rot: 0.35, inc: 0.72, c: 'stargazer', seme: 23, piega: 50 },
        { x: 220, y: 580, s: 1.2, rot: -0.55, inc: 0.8, c: 'stargazer', seme: 37, piega: -30 },
      ];
      const g1 = gambo(ctx, 455, 150, MANICO.x, MANICO.y, 7, 60);
      boccioloGiglio(ctx, 455, 155, 1.2, 0.2, 'stargazer');
      const g2 = gambo(ctx, 575, 660, MANICO.x, MANICO.y, 6, 0);
      boccioloGiglio(ctx, 575, 665, 1.05, 0.75, 'giallo');
      const gambi = fiori.map(f => gambo(ctx, f.x, f.y + 20, MANICO.x, MANICO.y, 8, f.piega));
      for (const [g, t, l] of [[g1, 0.45, 1], [g1, 0.7, -1], [gambi[0], 0.5, -1], [gambi[1], 0.55, 1], [gambi[2], 0.45, -1], [g2, 0.4, 1]]) {
        fogliaSulGambo(ctx, g, t, l, 130, 24);
      }
      for (const f of fiori) giglio(ctx, f.x, f.y, f.s, f.rot, f.inc, f.c, f.seme);
    },

    rosa(ctx) {
      const fiori = [
        { x: 350, y: 300, s: 1.25, c: 'rossa', piega: 0 },
        { x: 220, y: 380, s: 1.05, c: 'rossa', piega: -40 },
        { x: 480, y: 390, s: 1.1, c: 'rossa', piega: 40 },
        { x: 290, y: 500, s: 1.0, c: 'rosa', piega: -20 },
        { x: 430, y: 520, s: 1.0, c: 'rossa', piega: 25 },
        { x: 200, y: 590, s: 0.85, c: 'rosa', piega: -40 },
        { x: 510, y: 610, s: 0.85, c: 'rosa', piega: 40 },
      ];
      const gambi = fiori.map(f => gambo(ctx, f.x, f.y, MANICO.x, MANICO.y, 7, f.piega));
      gambi.forEach((g, i) => {
        fogliaSulGambo(ctx, g, 0.3, i % 2 ? 1 : -1, 80, 30);
        if (i % 3 === 0) fogliaSulGambo(ctx, g, 0.55, i % 2 ? -1 : 1, 70, 26);
      });
      fiori.slice().sort((a, b) => a.y - b.y).forEach((f, i) => rosa(ctx, f.x, f.y, f.s, i * 0.7, f.c, 100 + i));
      nastro(ctx, MANICO.x, 760, '#f06090');
    },

    ragno(ctx) {
      const teste = [
        { x: 345, y: 250, s: 1.25, piega: 10, seme: 5 },
        { x: 205, y: 430, s: 1.05, piega: -45, seme: 9 },
        { x: 500, y: 455, s: 1.1, piega: 45, seme: 13 },
      ];
      for (const t of teste) gambo(ctx, t.x, t.y, MANICO.x, MANICO.y, 6, t.piega);
      for (const t of teste) ragno(ctx, t.x, t.y, t.s, t.seme);
    },

    girasole(ctx) {
      const fiori = [
        { x: 330, y: 290, s: 1.45, rot: -0.1, piega: -20 },
        { x: 505, y: 470, s: 1.15, rot: 0.25, piega: 50 },
        { x: 200, y: 520, s: 1.1, rot: -0.3, piega: -50 },
      ];
      const gambi = fiori.map(f => gambo(ctx, f.x, f.y, MANICO.x, MANICO.y, 11, f.piega));
      for (const [g, t, l] of [[gambi[0], 0.42, 1], [gambi[1], 0.5, 1], [gambi[2], 0.5, -1], [gambi[0], 0.65, -1]]) {
        const p = suGambo(g, t);
        fogliaCuore(ctx, p.x, p.y, p.a - Math.PI / 2 + l * 0.9, 95);
      }
      for (const f of fiori) girasole(ctx, f.x, f.y, f.s, f.rot, 300 + f.x);
    },

    lavanda(ctx) {
      const n = 15;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) - 0.5;
        const x = 350 + t * 420 + Math.sin(i * 7.3) * 18;
        const y = 210 + Math.abs(t) * 260 + Math.cos(i * 3.1) * 30;
        lavanda(ctx, x, y, MANICO.x, MANICO.y, t * 60, 700 + i);
      }
      nastro(ctx, MANICO.x, 770, '#b9a0f0');
    },

    ortensia(ctx) {
      const palle = [
        { x: 350, y: 330, R: 150, c: 'blu', piega: 0 },
        { x: 205, y: 520, R: 115, c: 'rosa', piega: -40 },
        { x: 505, y: 540, R: 120, c: 'viola', piega: 40 },
      ];
      for (const p of palle) gambo(ctx, p.x, p.y, MANICO.x, MANICO.y, 10, p.piega);
      fogliaLarga(ctx, 300, 690, -0.9, 150);
      fogliaLarga(ctx, 410, 700, 0.85, 150);
      fogliaLarga(ctx, 350, 720, 0.1, 120);
      for (const p of palle) ortensia(ctx, p.x, p.y, p.R, p.c, 900 + p.x);
    },

    // un mazzo grande e caldo: girasoli, margherite, grano, eucalipto, nebbiolina
    solare(ctx) {
      // eucalipto che esce ai lati, oltre i fiori
      for (const [x, y, sm] of [[40, 400, 1], [660, 400, 2], [95, 235, 3], [605, 235, 4]]) {
        eucalipto(ctx, MANICO.x, MANICO.y, x, y, (x - 350) * 0.25, 40 + sm);
      }
      for (let i = 0; i < 7; i++) {
        const t = i / 6 - 0.5;
        spiga(ctx, 350 + t * 470 + (i % 2) * 14, 190 + Math.abs(t) * 170 + (i % 3) * 18, MANICO.x, MANICO.y, 60 + i);
      }
      const girasoli = [
        { x: 350, y: 330, s: 1.45, rot: 0.05 },
        { x: 190, y: 300, s: 0.95, rot: -0.5 },
        { x: 515, y: 295, s: 1.0, rot: 0.45 },
        { x: 230, y: 470, s: 1.15, rot: -0.3 },
        { x: 470, y: 465, s: 1.2, rot: 0.3 },
        { x: 350, y: 560, s: 1.05, rot: 0.0 },
        { x: 115, y: 445, s: 0.78, rot: -0.8 },
        { x: 590, y: 440, s: 0.8, rot: 0.8 },
        { x: 350, y: 175, s: 0.8, rot: 0.0 },
      ];
      carta(ctx, ['#8a6440', '#c79a68', '#a87a4c']);
      for (const f of girasoli) gambo(ctx, f.x, f.y, MANICO.x, MANICO.y, 9, (f.x - 350) * 0.15);
      for (const [x, y, a] of [[200, 600, -0.9], [500, 600, 0.9], [290, 640, -0.4], [410, 640, 0.4]]) fogliaCuore(ctx, x, y, a, 90);
      for (const [x, y, sm] of [[270, 230, 3], [430, 225, 4], [140, 360, 5], [560, 360, 6], [300, 410, 7], [410, 400, 8], [150, 540, 9], [550, 540, 10]]) {
        nebbiolina(ctx, x, y, MANICO.x, MANICO.y, 500 + sm);
      }
      girasoli.slice().sort((a, b) => a.y - b.y).forEach((f, i) => girasole(ctx, f.x, f.y, f.s, f.rot, 800 + i));
      for (const [x, y, sm] of [[275, 395, 1], [425, 390, 2], [285, 560, 3], [418, 565, 4], [140, 370, 5], [565, 370, 6], [350, 450, 7], [255, 175, 8], [445, 170, 9]]) {
        margherita(ctx, x, y, 1.15, 900 + sm);
      }
      cartaDavanti(ctx, ['#8a6440', '#d4a874', '#a87a4c']);
      nastro(ctx, MANICO.x, 790, '#f3e7c9');
    },

    // rose bianche e avorio con boccioli, eucalipto e nebbiolina
    rosebianche(ctx) {
      for (const [x, y, sm] of [[30, 440, 1], [670, 440, 2], [65, 270, 3], [635, 270, 4], [165, 150, 5], [535, 150, 6]]) {
        eucalipto(ctx, MANICO.x, MANICO.y, x, y, (x - 350) * 0.25, 70 + sm);
      }
      carta(ctx, ['#5a4a4c', '#d8c3c0', '#b8a09c']);
      const rose = [
        { x: 350, y: 300, s: 1.25, c: 'bianca' },
        { x: 230, y: 330, s: 1.1, c: 'avorio' },
        { x: 470, y: 325, s: 1.12, c: 'bianca' },
        { x: 290, y: 430, s: 1.18, c: 'cipria' },
        { x: 415, y: 435, s: 1.2, c: 'bianca' },
        { x: 165, y: 440, s: 1.0, c: 'bianca' },
        { x: 540, y: 440, s: 1.0, c: 'avorio' },
        { x: 350, y: 540, s: 1.1, c: 'avorio' },
        { x: 230, y: 545, s: 1.0, c: 'bianca' },
        { x: 470, y: 548, s: 1.0, c: 'cipria' },
        { x: 290, y: 210, s: 0.9, c: 'avorio' },
        { x: 415, y: 205, s: 0.92, c: 'bianca' },
      ];
      for (const f of rose) gambo(ctx, f.x, f.y, MANICO.x, MANICO.y, 7, (f.x - 350) * 0.12);
      const boccioli = [[350, 160, 0.95, 0.05], [175, 300, 0.85, -0.6], [530, 295, 0.9, 0.6], [110, 520, 0.8, -1.0], [595, 520, 0.8, 1.0]];
      for (const [x, y, sc, a] of boccioli) gambo(ctx, x, y, MANICO.x, MANICO.y, 5, (x - 350) * 0.1);
      for (const [x, y, sm] of [[240, 220, 1], [460, 215, 2], [130, 380, 3], [575, 375, 4], [350, 420, 5], [160, 560, 6], [545, 565, 7], [300, 120, 8], [400, 118, 9]]) {
        nebbiolina(ctx, x, y, MANICO.x, MANICO.y, 600 + sm);
      }
      for (const [x, y, sc, a] of boccioli) boccioloRosa(ctx, x, y, sc, a, 'avorio');
      rose.slice().sort((a, b) => a.y - b.y).forEach((f, i) => rosa(ctx, f.x, f.y, f.s * 0.9, i * 0.9, f.c, 200 + i));
      cartaDavanti(ctx, ['#5a4a4c', '#e6d4d0', '#b8a09c']);
      nastro(ctx, MANICO.x, 790, '#fbf4ea');
    },

    mazzo(ctx) {
      // dietro: lavanda e ortensia
      for (let i = 0; i < 7; i++) {
        const t = i / 6 - 0.5;
        lavanda(ctx, 350 + t * 520, 220 + Math.abs(t) * 180 + (i % 2) * 40, MANICO.x, MANICO.y, t * 70, 50 + i);
      }
      gambo(ctx, 205, 560, MANICO.x, MANICO.y, 9, -30);
      gambo(ctx, 505, 580, MANICO.x, MANICO.y, 9, 30);
      fogliaLarga(ctx, 300, 700, -0.8, 130);
      fogliaLarga(ctx, 405, 705, 0.8, 130);
      ortensia(ctx, 205, 560, 95, 'blu', 3);
      ortensia(ctx, 505, 580, 95, 'viola', 4);
      // gigli di colori diversi, come un mazzo vero
      const gigli = [
        { x: 330, y: 270, s: 1.0, rot: -0.15, inc: 0.78, c: 'rosso', piega: -10 },
        { x: 470, y: 340, s: 0.9, rot: 0.4, inc: 0.74, c: 'rosa', piega: 40 },
        { x: 210, y: 370, s: 0.88, rot: -0.5, inc: 0.76, c: 'bianco', piega: -40 },
        { x: 360, y: 450, s: 0.85, rot: 0.1, inc: 0.8, c: 'giallo', piega: 0 },
        { x: 545, y: 470, s: 0.72, rot: 0.6, inc: 0.75, c: 'arancio', piega: 50 },
      ];
      for (const f of gigli) gambo(ctx, f.x, f.y + 20, MANICO.x, MANICO.y, 7, f.piega);
      for (const f of gigli) giglio(ctx, f.x, f.y, f.s, f.rot, f.inc, f.c, 70 + f.x);
      // davanti: rose
      gambo(ctx, 265, 560, MANICO.x, MANICO.y, 6, -20);
      gambo(ctx, 425, 580, MANICO.x, MANICO.y, 6, 20);
      rosa(ctx, 265, 560, 0.85, 0.4, 'rossa', 61);
      rosa(ctx, 430, 585, 0.8, 1.3, 'rosa', 62);
      nastro(ctx, MANICO.x, 790, '#f06090');
    },
  };

  // disegna il mazzo "tipo" su un canvas LARGO x ALTO (sfondo trasparente)
  function disegna(tipo, canvas) {
    canvas.width = LARGO;
    canvas.height = ALTO;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, LARGO, ALTO);
    (MAZZI[tipo] || MAZZI.giglio)(ctx);
    return canvas;
  }

  window.Disegni = { LARGO, ALTO, disegna, tipi: Object.keys(MAZZI) };
})();
