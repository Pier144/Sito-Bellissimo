/* Modello 3D dei girasoli: una nuvola di punti costruita una volta sola.
   Ogni punto ha posizione, normale (per la luce), tangente (la direzione di
   petalo, gambo, nervatura: serve a scegliere - / | \), colore, materiale, se la
   superficie si vede da tutte e due le parti, la distanza dal seme piu' vicino
   (sui dischi) e, su alcuni bordi dei petali, una fibra.

   Il mazzo: tre girasoli (tre giri di petali con venature, anello di fiorellini
   attorno al disco, calice a due giri di sepali), margherite, rametti di
   nebbiolina, due boccioli di girasole ancora chiusi, foglie seghettate con le
   nervature.

   Sboccio: le teste ricordano la forma "locale" (disco di raggio 1 centrato
   nell'origine, che guarda verso +z) e la parte di ogni punto; sboccia(m, b, out)
   le richiude (b = 0, bocciolo) o le apre (b = 1, com'e' il modello; poco oltre 1
   i petali si piegano un filo all'indietro, per il rimbalzo).

   Unita' del mondo: il manico e' in (0, 0, 0), y in alto, z verso chi guarda.
   Niente DOM: si usa dal browser (window.Modello3D) e dai test (require). */
(function (radice) {
  'use strict';

  const MAT = { DISCO: 0, PETALO: 1, GAMBO: 2, FOGLIA: 3, CALICE: 4, ANELLO: 5, NEBBIA: 6, NASTRO: 7 };
  // parte di una testa, per lo sboccio
  const PARTE = { NESSUNA: 0, DISCO: 1, CALICE: 2, SEPALO: 3, PETALO1: 4, PETALO2: 5, PETALO3: 6 };
  const PERNO = 0.9; // raggio dove nascono petali e sepali

  /* ---------- vettori ---------- */

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const somma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const per = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // matrice 3x3 (per righe) di una testa: prima rollio (z), poi beccheggio (x), poi imbardata (y)
  function matrice(imb, becc, roll) {
    const cy = Math.cos(imb), sy = Math.sin(imb), cx = Math.cos(becc), sx = Math.sin(becc), cz = Math.cos(roll), sz = Math.sin(roll);
    const f = v => {
      const x1 = v[0] * cz - v[1] * sz, y1 = v[0] * sz + v[1] * cz, z1 = v[2];
      const y2 = y1 * cx - z1 * sx, z2 = y1 * sx + z1 * cx;
      return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy];
    };
    const a = f([1, 0, 0]), b = f([0, 1, 0]), c = f([0, 0, 1]);
    return [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
  }
  const applica = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];

  // numeri casuali a seme fisso: lo stesso mazzo a ogni visita
  function casuale(seme) {
    let s = seme % 2147483647 || 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  // Bezier cubica e la sua derivata
  const bez = (a, b, c, d, t) => {
    const u = 1 - t;
    return [0, 1, 2].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
  };
  const bezD = (a, b, c, d, t) => {
    const u = 1 - t;
    return [0, 1, 2].map(k => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]));
  };

  /* ---------- sboccio di un punto (coordinate locali della testa) ---------- */

  // scrive in o[0..8] posizione, normale e tangente del punto con apertura b
  function piega(parte, ang, b, x, y, z, nx, ny, nz, tx, ty, tz, o) {
    const bb = b < 0 ? 0 : b > 1 ? 1 : b;
    const ds = 0.42 + 0.58 * bb; // il bocciolo e' piccolo
    if (parte === PARTE.DISCO || parte === PARTE.CALICE) {
      o[0] = x * ds; o[1] = y * ds; o[2] = z * ds;
      o[3] = nx; o[4] = ny; o[5] = nz; o[6] = tx; o[7] = ty; o[8] = tz;
      return;
    }
    const ca = Math.cos(ang), sa = Math.sin(ang);
    // rispetto al perno; chiusi i petali sono piu' corti
    const lg = parte === PARTE.SEPALO ? 1 : 0.5 + 0.5 * bb;
    const vx = (x - PERNO * ca) * lg, vy = (y - PERNO * sa) * lg, vz = z * lg;
    const fi = (1 - b) * (parte === PARTE.SEPALO ? 1.3 : parte === PARTE.PETALO1 ? 1.75 : parte === PARTE.PETALO2 ? 1.95 : 2.15);
    // Rodrigues attorno all'asse tangente k = (-sa, ca, 0), angolo -fi: le punte vanno verso +z
    const c = Math.cos(fi), s = -Math.sin(fi), c1 = 1 - c;
    const rot = (ux, uy, uz, i) => {
      const kv = -sa * ux + ca * uy;
      o[i] = ux * c + ca * uz * s + -sa * kv * c1;
      o[i + 1] = uy * c + sa * uz * s + ca * kv * c1;
      o[i + 2] = uz * c + (-sa * uy - ca * ux) * s;
    };
    rot(vx, vy, vz, 0);
    o[0] += PERNO * ca * ds; o[1] += PERNO * sa * ds;
    rot(nx, ny, nz, 3);
    rot(tx, ty, tz, 6);
  }

  /* ---------- costruzione ---------- */

  function girasoli(opzioni) {
    const densita = (opzioni && opzioni.densita) || 1;
    // in piu' solo su disco e petali dei girasoli (calice e sepali stanno dietro)
    const fittiGirasoli = (opzioni && opzioni.fittiGirasoli) || 1;
    const P = [], N = [], T = [], C = [], F = [], mat = [], due = [], seme = [];
    const testaDi = [], parteDi = [], angDi = [], LP = [], LN = [], LT = [];
    const teste = [];
    const NIENTE = [0, 0, 0];
    const o9 = new Float64Array(9);

    // h: indice della testa (o -1), loc: { p, n, t, parte, ang } locali
    function punto(p, n, t, c, m, d, s, f, h, loc) {
      P.push(p[0], p[1], p[2]);
      N.push(n[0], n[1], n[2]);
      T.push(t[0], t[1], t[2]);
      C.push(Math.round(clamp(c[0], 0, 255)), Math.round(clamp(c[1], 0, 255)), Math.round(clamp(c[2], 0, 255)));
      const ff = f || NIENTE;
      F.push(ff[0], ff[1], ff[2]);
      mat.push(m); due.push(d ? 1 : 0); seme.push(s || 0);
      testaDi.push(h == null ? -1 : h);
      parteDi.push(loc ? loc.parte : 0);
      angDi.push(loc ? loc.ang : 0);
      const lp = loc ? loc.p : NIENTE, ln = loc ? loc.n : NIENTE, lt = loc ? loc.t : NIENTE;
      LP.push(lp[0], lp[1], lp[2]); LN.push(ln[0], ln[1], ln[2]); LT.push(lt[0], lt[1], lt[2]);
    }

    // superficie parametrica f(u, v) con u e v in [0, 1]; dove(q) aggiunge il punto
    function superficie(f, nu, nv, dove) {
      const e = 1e-3;
      for (let i = 0; i <= nu; i++) {
        for (let j = 0; j <= nv; j++) {
          const u = i / nu, v = j / nv, p = f(u, v);
          // alla base e in punta i petali hanno larghezza zero: la normale si
          // prende poco piu' all'interno, dove la superficie c'e'
          let n = null;
          for (const uu of [u, clamp(u, 0.02, 0.98), clamp(u, 0.06, 0.94)]) {
            const du = sub(f(Math.min(1, uu + e), v), f(Math.max(0, uu - e), v));
            const dv = sub(f(uu, Math.min(1, v + e)), f(uu, Math.max(0, v - e)));
            const c = cross(du, dv);
            if (Math.hypot(c[0], c[1], c[2]) > 1e-12) { n = norm(c); break; }
          }
          if (!n) n = [0, 0, 1];
          const du = norm(sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)));
          const dv = norm(sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))));
          dove({ p, n, du, dv, u, v });
        }
      }
    }

    // semi a spirale di Fibonacci e distanza dal piu' vicino (1 ~ a meta' fra due semi)
    function campoSemi(ns) {
      const GA = Math.PI * (3 - Math.sqrt(5)), xy = new Float64Array(ns * 2);
      for (let k = 0; k < ns; k++) {
        const r = Math.sqrt((k + 0.5) / ns);
        xy[k * 2] = r * Math.cos(k * GA); xy[k * 2 + 1] = r * Math.sin(k * GA);
      }
      const passo = 0.5 * Math.sqrt(Math.PI / ns);
      return (x, y) => {
        let best = 9;
        for (let k = 0; k < xy.length; k += 2) {
          const dx = xy[k] - x, dy = xy[k + 1] - y, d2 = dx * dx + dy * dy;
          if (d2 < best) best = d2;
        }
        return Math.sqrt(best) / passo;
      };
    }

    /* ----- una testa: girasole, margherita o bocciolo ----- */

    // cfg: { tipo, centro, s, imb, su, roll, seme, b (apertura fissa, solo boccioli), ritardo }
    function testa(cfg) {
      const h = teste.length;
      const R = matrice(cfg.imb, -cfg.su, cfg.roll);
      const fiorisce = cfg.b == null;
      teste.push({ tipo: cfg.tipo, R, centro: cfg.centro, s: cfg.s, fiorisce, ritardo: cfg.ritardo || 0 });
      const margherita = cfg.tipo === 'margherita';
      // risoluzione costante a schermo; le margherite, piccole, ne hanno una minima
      const s = cfg.s, q = margherita ? densita * 0.7 : densita * s / 0.66;
      const qf = margherita ? q : q * fittiGirasoli; // disco e petali
      const rnd = casuale(cfg.seme);

      // un punto della testa: in locale, eventualmente gia' piegato (boccioli), poi nel mondo
      function aggiungi(p, n, t, col, m, d, sd, f, parte, ang) {
        let pp = p, nn = n, tt = t;
        if (!fiorisce) {
          piega(parte, ang, cfg.b, p[0], p[1], p[2], n[0], n[1], n[2], t[0], t[1], t[2], o9);
          pp = [o9[0], o9[1], o9[2]]; nn = [o9[3], o9[4], o9[5]]; tt = [o9[6], o9[7], o9[8]];
        }
        const w = somma(per(applica(R, pp), s), cfg.centro);
        punto(w, applica(R, nn), applica(R, tt), col, m, d, sd, f && fiorisce ? per(applica(R, f), s) : null, h, { p, n, t, parte, ang });
      }

      // disco a cupola: semi, centro verdastro, anello di fiorellini attorno
      const semi = campoSemi(margherita ? 70 : 380);
      const anelli = Math.max(4, Math.round((margherita ? 16 : 46) * qf));
      const alto = margherita ? 0.38 : 0.2;
      for (let ir = 0; ir <= anelli; ir++) {
        const r = ir / anelli, nphi = Math.max(1, Math.round(r * (margherita ? 110 : 300) * qf));
        for (let k = 0; k < nphi; k++) {
          const a = k / nphi * Math.PI * 2 + ir * 0.37, x = r * Math.cos(a), y = r * Math.sin(a);
          const sd = semi(x, y);
          const anello = !margherita && r > 0.78 && r < 0.97;
          // cupola + rilievo dell'anello; la normale segue la pendenza
          const g = anello ? 0.05 * Math.exp(-(((r - 0.87) / 0.07) ** 2)) : 0;
          const dz = -2 * alto * r + (anello ? -2 * (r - 0.87) / 0.0049 * g : 0);
          const z = alto * (1 - r * r) + g;
          const n = r > 1e-6 ? norm([-dz * x / r, -dz * y / r, 1]) : [0, 0, 1];
          let col;
          if (margherita) col = mix([255, 214, 60], [232, 160, 20], r).map(v => v * (sd < 0.5 ? 1.08 : 0.9));
          else if (anello) col = sd < 0.5 ? [255, 172, 44] : [214, 112, 22];
          else col = r < 0.3 ? mix([96, 88, 30], [72, 46, 18], r / 0.3) : mix([72, 46, 18], [118, 64, 22], (r - 0.3) / 0.48);
          aggiungi([x, y, z], n, norm([-y, x, 0]), col, anello ? MAT.ANELLO : MAT.DISCO, false, sd, null, PARTE.DISCO, 0);
        }
      }

      // cupola verde del calice, dietro il disco
      // la cupola del calice sta dietro il disco: bastano pochi punti
      const anelliC = Math.max(4, Math.round(16 * q));
      for (let ir = 0; ir <= anelliC; ir++) {
        const r = ir / anelliC * 1.04, nphi = Math.max(1, Math.round(r * 110 * q));
        for (let k = 0; k < nphi; k++) {
          const a = k / nphi * Math.PI * 2, x = r * Math.cos(a), y = r * Math.sin(a);
          const g = Math.max(0, 1 - (r / 1.04) ** 2);
          const verde = mix([52, 96, 36], [74, 122, 46], 0.5 + 0.5 * Math.sin(a * 9 + r * 6));
          aggiungi([x, y, -0.04 - 0.32 * Math.pow(g, 0.7)], norm([0.7 * x, 0.7 * y, -1]), norm([-y, x, 0]), verde, MAT.CALICE, false, 0, null, PARTE.CALICE, 0);
        }
      }

      // un giro di petali (o di sepali)
      function giro(nPet, z0, L, W, curl, colBase, colPunta, m, parte, fase, opz) {
        const o = opz || {};
        for (let i = 0; i < nPet; i++) {
          const th = (i + fase) / nPet * Math.PI * 2 + (rnd() - 0.5) * 0.12;
          const Li = L * (0.9 + rnd() * 0.2), tw = (rnd() - 0.5) * 0.5, cu = curl * (0.8 + rnd() * 0.4);
          const cs = Math.cos(th), sn = Math.sin(th);
          const tinta = 0.94 + rnd() * 0.12, onda = rnd() * 6.3;
          const forma = (u, v) => {
            const vv = v * 2 - 1;
            // bordo un po' mosso, solco lungo il centro, punta che si gira
            const sh = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.85) * (1 + (o.mosso || 0) * Math.sin(u * 17 + onda));
            const rad = PERNO + u * Li, acr = vv * W * sh;
            const z = z0 + cu * u * u * Li * 0.45 + 0.07 * vv * vv * sh + acr * tw * u - (o.solco || 0) * Math.exp(-((vv / 0.18) ** 2)) * sh;
            return [cs * rad - sn * acr, sn * rad + cs * acr, z];
          };
          const qp = parte === PARTE.SEPALO ? q : qf;
          superficie(forma, Math.max(6, Math.round((o.nu || 30) * qp)), Math.max(4, Math.round((o.nv || 8) * qp)), qq => {
            const vv = qq.v * 2 - 1;
            // venature: righe appena piu' scure lungo il petalo
            const vena = o.vene ? 0.9 + 0.1 * Math.cos(vv * Math.PI * 4) : 1;
            const col = per(mix(colBase, colPunta, qq.u), tinta * vena);
            let f = null;
            if (o.fibre) {
              // fibre chiare che escono da alcuni bordi e dalle punte
              const bordo = Math.abs(vv) > 0.75 && qq.u > 0.15 && qq.u < 0.97, punta = qq.u > 0.93;
              if ((bordo && rnd() < 0.35) || (punta && rnd() < 0.4)) {
                const lato = vv < 0 ? -1 : 1, l = 0.06 + rnd() * 0.16;
                f = per(norm([-sn * lato + cs * 0.4, cs * lato + sn * 0.4, (rnd() - 0.5) * 0.4]), l);
              }
            }
            aggiungi(qq.p, qq.n, qq.du, col, m, true, 0, f, parte, th);
          });
        }
      }

      if (margherita) {
        giro(12, -0.1, 0.5, 0.16, -0.8, [60, 110, 40], [90, 140, 55], MAT.CALICE, PARTE.SEPALO, 0.3, { nu: 14, nv: 4 });
        giro(19, 0.02, 1.9, 0.2, -0.25, [236, 232, 214], [255, 252, 246], MAT.PETALO, PARTE.PETALO1, 0, { nu: 22, nv: 4, solco: 0.02 });
      } else {
        // calice: due giri di sepali
        giro(13, -0.2, 0.42, 0.2, -1.1, [44, 86, 32], [70, 118, 44], MAT.CALICE, PARTE.SEPALO, 0.5, { nu: 14, nv: 5 });
        giro(16, -0.14, 0.58, 0.17, -0.9, [50, 95, 35], [84, 134, 52], MAT.CALICE, PARTE.SEPALO, 0.25, { nu: 18, nv: 5 });
        // tre giri di petali, dal piu' esterno al piu' interno
        giro(21, 0.0, 1.2, 0.27, -0.45, [228, 132, 0], [255, 208, 46], MAT.PETALO, PARTE.PETALO1, 0, { fibre: true, vene: true, mosso: 0.06, solco: 0.025 });
        giro(21, 0.07, 1.0, 0.25, -0.2, [236, 146, 0], [255, 216, 74], MAT.PETALO, PARTE.PETALO2, 0.5, { fibre: true, vene: true, mosso: 0.05, solco: 0.02 });
        giro(13, 0.13, 0.55, 0.19, 0.12, [240, 150, 10], [255, 196, 50], MAT.PETALO, PARTE.PETALO3, 0.25, { nu: 16, nv: 6, vene: true, mosso: 0.04 });
      }

      // dove si attacca il gambo: dietro il disco
      return somma(per(applica(R, [0, 0, -0.35]), s), cfg.centro);
    }

    /* ----- gambo: tubo lungo una Bezier, dalla testa al manico ----- */

    function gambo(a, b, c, d, raggio) {
      const r0 = raggio || 0.06;
      const lungo = Math.hypot(...sub(d, a)) * 1.2;
      const nt = Math.max(8, Math.round(lungo * 30 * densita * Math.min(1, r0 / 0.05))), na = Math.max(5, Math.round(12 * densita * Math.min(1, r0 / 0.05)));
      superficie((u, v) => {
        const p = bez(a, b, c, d, u), t = norm(bezD(a, b, c, d, u));
        // riferimento per la sezione del tubo, mai parallelo al gambo
        const n1 = norm(cross(t, Math.abs(t[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])), n2 = cross(t, n1);
        const ang = v * Math.PI * 2, r = r0 * (1 + 0.3 * u);
        return somma(p, somma(per(n1, Math.cos(ang) * r), per(n2, Math.sin(ang) * r)));
      }, nt, na, qq => {
        // righine scure lungo il gambo
        const col = per(mix([74, 124, 46], [50, 95, 35], qq.u), 0.92 + 0.08 * Math.cos(qq.v * Math.PI * 12));
        punto(qq.p, per(qq.n, -1), qq.du, col, MAT.GAMBO, false, 0, null, -1, null); // normale verso l'esterno
      });
      return { a, b, c, d };
    }

    /* ----- foglia a cuore, seghettata, con le nervature ----- */

    // B: dove nasce; th: verso dove va (attorno al mazzo); piegaF: quanto scende
    function foglia(B, th, L, W, piegaF) {
      const dir = norm([Math.sin(th), -Math.sin(piegaF) * 0.3, Math.cos(th)]);
      const su = [0, 1, 0];
      // quasi verticale e girata verso l'esterno, un po' di traverso
      const lato = norm(cross(su, dir));
      const attraverso = norm(mix(lato, su, 0.55));
      superficie((u, v) => {
        const vv = v * 2 - 1;
        const sh = (Math.pow(Math.sin(Math.PI * u), 0.7) * (1 - 0.35 * u) + 0.22 * Math.exp(-(((u - 0.14) / 0.09) ** 2))) * (1 + 0.07 * Math.sin(u * 30));
        const acr = vv * W * sh;
        return somma(B, somma(somma(per(dir, u * L), per(su, 0.2 * u * L - 0.5 * u * u * L)), somma(per(attraverso, acr), per(dir, 0.1 * Math.abs(acr)))));
      }, Math.max(10, Math.round(44 * densita)), Math.max(6, Math.round(18 * densita)), qq => {
        const vv = qq.v * 2 - 1, av = Math.abs(vv);
        // nervatura centrale e laterali (oblique verso la punta)
        const fase = qq.u * 7 - av * 1.6, laterale = av > 0.08 && av < 0.9 && fase - Math.floor(fase) < 0.14;
        const centrale = av < 0.09;
        let col = mix([44, 96, 36], [80, 146, 54], 1 - av * 0.6), tan = qq.du;
        if (centrale) col = [118, 176, 78];
        else if (laterale) {
          col = [100, 164, 66];
          tan = norm(somma(per(qq.du, 0.23), per(qq.dv, vv < 0 ? -1 : 1)));
        }
        punto(qq.p, qq.n, tan, col, MAT.FOGLIA, true, 0, null, -1, null);
      });
    }

    /* ----- nebbiolina: rametti con grappoli di fiorellini ----- */

    function nebbiolina(cima, base, sm) {
      const rnd = casuale(sm);
      const g = gambo(cima, mix(cima, base, 0.35), mix(cima, base, 0.7), base, 0.014);
      for (let k = 0; k < 4; k++) {
        const da = bez(g.a, g.b, g.c, g.d, 0.05 + k * 0.09);
        const fine = somma(da, [(rnd() - 0.5) * 0.6, (rnd() - 0.3) * 0.4, (rnd() - 0.5) * 0.6]);
        gambo(fine, mix(fine, da, 0.4), mix(fine, da, 0.7), da, 0.01);
        for (let j = 0; j < 7; j++) {
          const c = somma(fine, [(rnd() - 0.5) * 0.26, (rnd() - 0.4) * 0.22, (rnd() - 0.5) * 0.26]);
          const rr = 0.035 + rnd() * 0.02, nf = Math.max(4, Math.round(5 * densita));
          for (let a = 0; a <= nf; a++) {
            for (let b = 0; b < nf * 2; b++) {
              const th = a / nf * Math.PI, ph = b / (nf * 2) * Math.PI * 2;
              const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
              punto(somma(c, per(n, rr)), n, norm([-n[2], 0, n[0]]), mix([236, 236, 228], [255, 250, 244], rnd()), MAT.NEBBIA, false, 0, null, -1, null);
            }
          }
        }
      }
    }

    /* ----- nastro che lega i gambi ----- */

    function nastro(y, r) {
      superficie((u, v) => {
        const a = u * Math.PI * 2, h = (v - 0.5) * 0.28;
        const rr = r * (1 + 0.04 * Math.sin(a * 3));
        return [Math.sin(a) * rr, y + h, Math.cos(a) * rr];
      }, Math.max(24, Math.round(90 * densita)), Math.max(4, Math.round(8 * densita)), qq => {
        const col = per([244, 226, 196], 0.9 + 0.1 * Math.cos(qq.v * Math.PI * 2));
        punto(qq.p, per(qq.n, -1), qq.du, col, MAT.NASTRO, false, 0, null, -1, null);
      });
      // il fiocco: due code che scendono davanti
      for (const lato of [-1, 1]) {
        superficie((u, v) => {
          const w = (v - 0.5) * 0.16;
          return [lato * (0.05 + u * 0.32) + w * 0.3, y - 0.05 - u * 0.9, r + 0.03 + u * 0.12 + w * lato * 0.2];
        }, Math.max(8, Math.round(26 * densita)), Math.max(3, Math.round(5 * densita)), qq => {
          punto(qq.p, qq.n, qq.du, [236, 214, 182], MAT.NASTRO, true, 0, null, -1, null);
        });
      }
    }

    /* ----- il mazzo: tondo, fiori tutt'intorno su una cupola ----- */

    // ogni fiore sta sulla cupola e guarda verso l'esterno: da qualunque lato lo
    // si giri il mazzo e' pieno
    const CUPOLA = [0, 4.3, 0], RC = 1.75, LEGATURA = 1.45, MANICO = [0, 0, 0];
    const direzione = (th, fi) => [Math.cos(fi) * Math.sin(th), Math.sin(fi), Math.cos(fi) * Math.cos(th)];
    const suCupola = (th, fi, d) => somma(CUPOLA, per(direzione(th, fi), RC + (d || 0)));
    // da dove si attacca un fiore fino al manico, passando dentro la legatura
    const gamboDa = (att, th, r) => {
      const d = direzione(th, 0);
      return gambo(att, mix(att, [d[0] * 0.3, LEGATURA + 1.2, d[2] * 0.3], 0.5), [d[0] * 0.18, LEGATURA + 0.4, d[2] * 0.18], [d[0] * 0.09, MANICO[1], d[2] * 0.09], r);
    };
    const DUE_PI = Math.PI * 2;
    let semeN = 301;
    const fiore = (tipo, th, fi, s, extra) => {
      const d = direzione(th, fi);
      return Object.assign({ tipo, centro: suCupola(th, fi, (extra && extra.fuori) || 0), s, imb: th, su: fi, roll: (semeN % 7) * 0.4, seme: semeN += 37, th }, extra);
    };

    const girasoliCfg = [fiore('girasole', 0.15, 1.05, 0.58, { ritardo: 0 })];
    // un giro di sei a meta' altezza, uno di tre piu' in basso: sbocciano a onda
    for (let k = 0; k < 6; k++) {
      const th = k / 6 * DUE_PI;
      girasoliCfg.push(fiore('girasole', th, 0.36, k % 2 ? 0.5 : 0.54, { ritardo: 0.35 + k * 0.18 }));
    }
    for (let k = 0; k < 3; k++) {
      const th = (k + 0.5) / 3 * DUE_PI;
      girasoliCfg.push(fiore('girasole', th, -0.3, 0.46, { ritardo: 0.7 + k * 0.25 }));
    }
    const altri = [];
    // margherite fra i girasoli, in due giri
    for (let k = 0; k < 6; k++) altri.push(fiore('margherita', (k + 0.5) / 6 * DUE_PI, 0.05, 0.17, { ritardo: 1.5 + k * 0.12, fuori: 0.2 }));
    for (let k = 0; k < 4; k++) altri.push(fiore('margherita', (k + 0.25) / 4 * DUE_PI, 0.78, 0.16, { ritardo: 1.7 + k * 0.12, fuori: 0.15 }));
    // boccioli di girasole ancora chiusi, in alto
    for (const [th, b] of [[2.2, 0.08], [3.75, 0.3], [5.1, 0.12]]) altri.push(fiore('girasole', th, 0.98, 0.3, { b, fuori: 0.35 }));

    const tutti = girasoliCfg.concat(altri);
    for (const cfg of tutti) {
      const att = testa(cfg);
      gamboDa(att, cfg.th, cfg.tipo === 'margherita' ? 0.022 : cfg.b != null ? 0.04 : 0.055);
    }
    // foglie a raggiera sotto la cupola, a due altezze
    for (let k = 0; k < 8; k++) {
      const th = (k + (k % 2) * 0.3) / 8 * DUE_PI;
      const y = LEGATURA + 0.75 + (k % 2) * 0.45;
      foglia([Math.sin(th) * 0.22, y, Math.cos(th) * 0.22], th, 1.25 - (k % 2) * 0.15, 0.6, 0.55);
    }
    // nebbiolina che sporge fra i fiori, tutt'intorno
    for (let k = 0; k < 12; k++) {
      const th = (k + 0.5) / 12 * DUE_PI + 0.13, fi = [0.05, 0.55, 0.95][k % 3];
      nebbiolina(suCupola(th, fi, 0.55), [Math.sin(th) * 0.15, LEGATURA + 0.5, Math.cos(th) * 0.15], 61 + k * 6);
    }
    nastro(LEGATURA, 0.2);

    /* ----- in array compatti ----- */

    const n = mat.length;
    const m = {
      MAT, PARTE, n,
      P: Float32Array.from(P), N: Float32Array.from(N), T: Float32Array.from(T), F: Float32Array.from(F),
      C: Uint8Array.from(C), mat: Uint8Array.from(mat), due: Uint8Array.from(due), seme: Float32Array.from(seme),
      alt: new Float32Array(n),
      testa: Int16Array.from(testaDi), parte: Uint8Array.from(parteDi), ang: Float32Array.from(angDi),
      LP: Float32Array.from(LP), LN: Float32Array.from(LN), LT: Float32Array.from(LT),
      teste,
    };
    // il mazzo gira attorno all'asse verticale della cupola
    const asse = { x: CUPOLA[0], z: CUPOLA[2] };
    let ymin = Infinity, ymax = -Infinity, raggio = 0;
    for (let i = 0; i < n; i++) {
      const y = m.P[i * 3 + 1];
      if (y < ymin) ymin = y;
      if (y > ymax) ymax = y;
      const r = Math.hypot(m.P[i * 3] - asse.x, m.P[i * 3 + 2] - asse.z);
      if (r > raggio) raggio = r;
    }
    for (let i = 0; i < n; i++) m.alt[i] = clamp((m.P[i * 3 + 1] - ymin) / (ymax - ymin), 0, 1);
    m.asse = asse;
    m.limiti = { ymin, ymax, raggio };
    m.cupola = { centro: CUPOLA, raggio: RC };
    return m;
  }

  /* ---------- sboccio a ogni fotogramma ---------- */

  // una copia del modello in cui sboccia() riscrive posizioni, normali e tangenti
  function copiaPerSboccio(m) {
    const v = Object.assign({}, m);
    v.P = Float32Array.from(m.P); v.N = Float32Array.from(m.N); v.T = Float32Array.from(m.T);
    v.chiuso = new Float32Array(m.n); // 0 aperto, 1 chiuso (per tingere di verde il bocciolo)
    return v;
  }

  // b[h]: apertura di ogni testa (le teste che non fioriscono si ignorano)
  function sboccia(m, b, out) {
    const o = new Float64Array(9);
    const { LP, LN, LT, testa, parte, ang, teste, n } = m;
    for (let i = 0; i < n; i++) {
      const h = testa[i];
      if (h < 0 || !teste[h].fiorisce) continue;
      const j = i * 3, bh = b[h];
      if (bh === 1) {
        out.P[j] = m.P[j]; out.P[j + 1] = m.P[j + 1]; out.P[j + 2] = m.P[j + 2];
        out.N[j] = m.N[j]; out.N[j + 1] = m.N[j + 1]; out.N[j + 2] = m.N[j + 2];
        out.T[j] = m.T[j]; out.T[j + 1] = m.T[j + 1]; out.T[j + 2] = m.T[j + 2];
        out.chiuso[i] = 0;
        continue;
      }
      piega(parte[i], ang[i], bh, LP[j], LP[j + 1], LP[j + 2], LN[j], LN[j + 1], LN[j + 2], LT[j], LT[j + 1], LT[j + 2], o);
      const t = teste[h], R = t.R, s = t.s, c = t.centro;
      out.P[j] = (R[0] * o[0] + R[1] * o[1] + R[2] * o[2]) * s + c[0];
      out.P[j + 1] = (R[3] * o[0] + R[4] * o[1] + R[5] * o[2]) * s + c[1];
      out.P[j + 2] = (R[6] * o[0] + R[7] * o[1] + R[8] * o[2]) * s + c[2];
      out.N[j] = R[0] * o[3] + R[1] * o[4] + R[2] * o[5];
      out.N[j + 1] = R[3] * o[3] + R[4] * o[4] + R[5] * o[5];
      out.N[j + 2] = R[6] * o[3] + R[7] * o[4] + R[8] * o[5];
      out.T[j] = R[0] * o[6] + R[1] * o[7] + R[2] * o[8];
      out.T[j + 1] = R[3] * o[6] + R[4] * o[7] + R[5] * o[8];
      out.T[j + 2] = R[6] * o[6] + R[7] * o[7] + R[8] * o[8];
      out.chiuso[i] = parte[i] >= PARTE.PETALO1 ? clamp(1 - bh, 0, 1) : 0;
    }
  }

  const Modello3D = { MAT, PARTE, girasoli, piega, copiaPerSboccio, sboccia };
  radice.Modello3D = Modello3D;
  if (typeof module === 'object' && module.exports) module.exports = Modello3D;
})(typeof window !== 'undefined' ? window : globalThis);
