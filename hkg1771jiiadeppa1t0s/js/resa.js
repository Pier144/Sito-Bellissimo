/* Resa dei fiori: prende il disegno (Disegni, o una foto in img/) da una tela
   nascosta e lo ridisegna, a ogni fotogramma, come caratteri ASCII colorati
   oppure come nuvola di punti con fibre e linee.

   La parte comune (costruzione, movimento, effetti) chiama un "pennello" con
   tre gesti: punto, linea, glifo. Due pennelli:
   - cpu: scrive i pixel a mano in un ImageData (il motore di sempre);
   - gl:  WebGL, punti e caratteri sulla scheda grafica, bagliore vero.

   Opzioni (dal link, vedi pagina.js): motore 'cpu'|'gl', fine (piu' dettaglio),
   forma (caratteri che seguono i contorni), profondita (inclinazione),
   petali (petali che cadono), foto (usa img/<fiore>.webp se c'e'),
   tre (i girasoli come modello 3D vero: modello3d.js e vista3d.js). */
(function () {
  'use strict';

  const D = window.Disegni;
  const CARATTERI = '.,:;\'-~=+*!ilcrxoeasz%#&@WMB8$';
  const GLITCH = '|/\\-_=';
  const BORDI = '-\\|/'; // contorno orizzontale, in discesa, verticale, in salita
  const MATERIA = '@o:.*^+'; // semi, fra i semi, calice, fiorellini e nebbiolina (stile "Materia" del 3D)
  const TRE = ['girasole']; // mazzi che hanno il modello 3D
  const COLONNE_ATLANTE = 16;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  /* ======================= pennello CPU ======================= */

  function PennelloCPU(tela, bagliore) {
    const ctx = tela.getContext('2d');
    const gctx = bagliore.getContext('2d');
    let W = 1, H = 1, img = null, d = null, d32 = null, masc = null, gw = 0, gh = 0;

    return {
      nome: 'cpu',
      dimensioni(w, h) {
        W = w; H = h;
        tela.width = W; tela.height = H;
        bagliore.width = Math.max(1, W >> 2);
        bagliore.height = Math.max(1, H >> 2);
        img = ctx.createImageData(W, H);
        d = img.data;
        d32 = new Uint32Array(d.buffer);
      },
      glifi(g) { masc = g.maschere; gw = g.gw; gh = g.gh; },
      inizio() { d32.fill(0xff000000); },
      punto(px, py, s, r, g, b) {
        px |= 0; py |= 0;
        if (px < 0 || py < 0 || px + s > W || py + s > H) return;
        for (let yy = 0; yy < s; yy++) {
          let j = ((py + yy) * W + px) * 4;
          for (let xx = 0; xx < s; xx++, j += 4) { d[j] += r; d[j + 1] += g; d[j + 2] += b; }
        }
      },
      linea(x0, y0, x1, y1, r, g, b, a0, a1) {
        const dx = x1 - x0, dy = y1 - y0;
        const passi = Math.max(Math.abs(dx), Math.abs(dy)) | 0;
        if (passi < 1) return;
        const ix = dx / passi, iy = dy / passi, ia = (a1 - a0) / passi;
        let x = x0, y = y0, al = a0;
        for (let s = 0; s <= passi; s++, x += ix, y += iy, al += ia) {
          const px = x | 0, py = y | 0;
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const j = (py * W + px) * 4;
          d[j] += r * al; d[j + 1] += g * al; d[j + 2] += b * al;
        }
      },
      glifo(i, px, py, r, g, b) {
        const m = masc[i];
        px = Math.round(px - gw / 2); py = Math.round(py - gh / 2);
        if (px < 0 || py < 0 || px + gw > W || py + gh > H) return;
        for (let yy = 0, k = 0; yy < gh; yy++) {
          let j = ((py + yy) * W + px) * 4;
          for (let xx = 0; xx < gw; xx++, k++, j += 4) {
            const v = m[k];
            if (v) { d[j] += (r * v) >> 8; d[j + 1] += (g * v) >> 8; d[j + 2] += (b * v) >> 8; }
          }
        }
      },
      fine() {
        ctx.putImageData(img, 0, 0);
        // bagliore: copia piccola e sfocata, ingrandita sopra con "screen"
        gctx.clearRect(0, 0, bagliore.width, bagliore.height);
        gctx.filter = 'blur(2px) saturate(1.3)';
        gctx.drawImage(tela, 0, 0, bagliore.width, bagliore.height);
        gctx.filter = 'none';
      },
      foto() {
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const x = c.getContext('2d');
        x.fillStyle = '#000';
        x.fillRect(0, 0, W, H);
        x.drawImage(tela, 0, 0);
        x.globalCompositeOperation = 'screen';
        x.globalAlpha = 0.85;
        x.drawImage(bagliore, 0, 0, W, H);
        return c;
      },
    };
  }

  /* ======================= pennello WebGL ======================= */

  function PennelloGL(tela) {
    const gl = tela.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false });
    if (!gl) return null;

    function programma(vs, fs) {
      const p = gl.createProgram();
      for (const [tipo, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, a = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n);
      }
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) {
        const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n);
      }
      return { p, u, a };
    }

    let prSprite, prLinee, prGiu, prSfoca, prUnisci;
    try {
      prSprite = programma(`
        attribute vec2 aPos; attribute float aSize; attribute vec3 aCol; attribute float aGlifo;
        uniform vec2 uRis;
        varying vec3 vCol; varying float vGlifo;
        void main() {
          vec2 c = aPos / uRis * 2.0 - 1.0;
          gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
          gl_PointSize = aSize;
          vCol = aCol; vGlifo = aGlifo;
        }`, `
        precision mediump float;
        uniform sampler2D uAtlante; uniform vec2 uAtlanteDim; uniform vec2 uCella; uniform float uLato;
        varying vec3 vCol; varying float vGlifo;
        void main() {
          if (vGlifo < 0.0) { gl_FragColor = vec4(vCol, 1.0); return; }
          vec2 q = gl_PointCoord * uLato - (vec2(uLato) - uCella) * 0.5;
          if (q.x < 0.0 || q.y < 0.0 || q.x >= uCella.x || q.y >= uCella.y) discard;
          float col = mod(vGlifo, ${COLONNE_ATLANTE}.0), riga = floor(vGlifo / ${COLONNE_ATLANTE}.0 + 0.001);
          float a = texture2D(uAtlante, (vec2(col, riga) * uCella + floor(q) + 0.5) / uAtlanteDim).a;
          gl_FragColor = vec4(vCol * a, 1.0);
        }`);
      prLinee = programma(`
        attribute vec2 aPos; attribute vec3 aCol; uniform vec2 uRis; varying vec3 vCol;
        void main() { vec2 c = aPos / uRis * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); vCol = aCol; }`, `
        precision mediump float; varying vec3 vCol;
        void main() { gl_FragColor = vec4(vCol, 1.0); }`);
      const QUAD = `attribute vec2 aPos; varying vec2 vUv; void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
      prGiu = programma(QUAD, `
        precision mediump float; uniform sampler2D uTex; uniform vec2 uTexel; varying vec2 vUv;
        void main() {
          vec3 c = texture2D(uTex, vUv + vec2(-1.0, -1.0) * uTexel).rgb + texture2D(uTex, vUv + vec2(1.0, -1.0) * uTexel).rgb
                 + texture2D(uTex, vUv + vec2(-1.0, 1.0) * uTexel).rgb + texture2D(uTex, vUv + vec2(1.0, 1.0) * uTexel).rgb;
          gl_FragColor = vec4(c * 0.25, 1.0);
        }`);
      prSfoca = programma(QUAD, `
        precision mediump float; uniform sampler2D uTex; uniform vec2 uDir; varying vec2 vUv;
        void main() {
          vec3 c = texture2D(uTex, vUv).rgb * 0.227027;
          c += (texture2D(uTex, vUv + uDir).rgb + texture2D(uTex, vUv - uDir).rgb) * 0.1945946;
          c += (texture2D(uTex, vUv + uDir * 2.0).rgb + texture2D(uTex, vUv - uDir * 2.0).rgb) * 0.1216216;
          c += (texture2D(uTex, vUv + uDir * 3.0).rgb + texture2D(uTex, vUv - uDir * 3.0).rgb) * 0.054054;
          c += (texture2D(uTex, vUv + uDir * 4.0).rgb + texture2D(uTex, vUv - uDir * 4.0).rgb) * 0.016216;
          gl_FragColor = vec4(c, 1.0);
        }`);
      prUnisci = programma(QUAD, `
        precision mediump float; uniform sampler2D uScena; uniform sampler2D uAlone; uniform float uForza; varying vec2 vUv;
        void main() {
          vec3 s = texture2D(uScena, vUv).rgb;
          vec3 b = texture2D(uAlone, vUv).rgb;
          float l = dot(b, vec3(0.299, 0.587, 0.114));
          b = clamp(mix(vec3(l), b, 1.35) * uForza, 0.0, 1.0);
          gl_FragColor = vec4(1.0 - (1.0 - s) * (1.0 - b), 1.0);
        }`);
    } catch (err) {
      tela.__senzaGL = true; // la tela ha gia' un contesto webgl: non si puo' riusare
      return null;
    }

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const bufSprite = gl.createBuffer(), bufLinee = gl.createBuffer();
    let sprite = new Float32Array(7 * 65536), ns = 0;
    let linee = new Float32Array(5 * 65536), nl = 0;

    let W = 1, H = 1, w4 = 1, h4 = 1;
    let scena = null, A = null, B = null;
    let atlante = null, gw = 1, gh = 1, lato = 1, atlanteDim = [1, 1];

    function bersaglio(w, h, vecchio) {
      if (vecchio) { gl.deleteTexture(vecchio.tex); gl.deleteFramebuffer(vecchio.fb); }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fb, w, h };
    }

    function cresci(arr, n) {
      if (n <= arr.length) return arr;
      const nuovo = new Float32Array(Math.max(n, arr.length * 2));
      nuovo.set(arr);
      return nuovo;
    }

    function passaggioQuad(pr) {
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(pr.a.aPos);
      gl.vertexAttribPointer(pr.a.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function componi() {
      // giu' di 4 volte, sfocatura in due passate, poi scena + alone
      gl.disable(gl.BLEND);
      gl.useProgram(prGiu.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb);
      gl.viewport(0, 0, w4, h4);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scena.tex);
      gl.uniform1i(prGiu.u.uTex, 0);
      gl.uniform2f(prGiu.u.uTexel, 1 / W, 1 / H);
      passaggioQuad(prGiu);
      gl.useProgram(prSfoca.p);
      gl.uniform1i(prSfoca.u.uTex, 0);
      for (const [da, a, dx, dy] of [[A, B, 1.4 / w4, 0], [B, A, 0, 1.4 / h4]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb);
        gl.bindTexture(gl.TEXTURE_2D, da.tex);
        gl.uniform2f(prSfoca.u.uDir, dx, dy);
        passaggioQuad(prSfoca);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.useProgram(prUnisci.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scena.tex);
      gl.uniform1i(prUnisci.u.uScena, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, A.tex);
      gl.uniform1i(prUnisci.u.uAlone, 1);
      gl.uniform1f(prUnisci.u.uForza, 0.95);
      passaggioQuad(prUnisci);
      gl.activeTexture(gl.TEXTURE0);
    }

    return {
      nome: 'gl',
      dimensioni(w, h) {
        W = w; H = h;
        tela.width = W; tela.height = H;
        w4 = Math.max(1, W >> 2); h4 = Math.max(1, H >> 2);
        scena = bersaglio(W, H, scena);
        A = bersaglio(w4, h4, A);
        B = bersaglio(w4, h4, B);
      },
      glifi(g) {
        gw = g.gw; gh = g.gh; lato = Math.max(gw, gh);
        if (!atlante) atlante = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, atlante);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, g.atlante);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        atlanteDim = [g.atlante.width, g.atlante.height];
      },
      inizio() { ns = 0; nl = 0; },
      punto(px, py, s, r, g, b) {
        sprite = cresci(sprite, (ns + 1) * 7);
        const o = ns * 7;
        sprite[o] = (px | 0) + s / 2; sprite[o + 1] = (py | 0) + s / 2; sprite[o + 2] = s;
        sprite[o + 3] = r / 255; sprite[o + 4] = g / 255; sprite[o + 5] = b / 255; sprite[o + 6] = -1;
        ns++;
      },
      glifo(i, px, py, r, g, b) {
        sprite = cresci(sprite, (ns + 1) * 7);
        const o = ns * 7;
        sprite[o] = Math.round(px - gw / 2) + lato / 2 - (lato - gw) / 2;
        sprite[o + 1] = Math.round(py - gh / 2) + lato / 2 - (lato - gh) / 2;
        sprite[o + 2] = lato;
        sprite[o + 3] = r / 255; sprite[o + 4] = g / 255; sprite[o + 5] = b / 255; sprite[o + 6] = i;
        ns++;
      },
      linea(x0, y0, x1, y1, r, g, b, a0, a1) {
        linee = cresci(linee, (nl + 2) * 5);
        const o = nl * 5;
        linee[o] = x0 + 0.5; linee[o + 1] = y0 + 0.5;
        linee[o + 2] = r * a0 / 255; linee[o + 3] = g * a0 / 255; linee[o + 4] = b * a0 / 255;
        linee[o + 5] = x1 + 0.5; linee[o + 6] = y1 + 0.5;
        linee[o + 7] = r * a1 / 255; linee[o + 8] = g * a1 / 255; linee[o + 9] = b * a1 / 255;
        nl += 2;
      },
      fine() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, scena.fb);
        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        if (nl) {
          gl.useProgram(prLinee.p);
          gl.uniform2f(prLinee.u.uRis, W, H);
          gl.bindBuffer(gl.ARRAY_BUFFER, bufLinee);
          gl.bufferData(gl.ARRAY_BUFFER, linee.subarray(0, nl * 5), gl.DYNAMIC_DRAW);
          gl.enableVertexAttribArray(prLinee.a.aPos);
          gl.vertexAttribPointer(prLinee.a.aPos, 2, gl.FLOAT, false, 20, 0);
          gl.enableVertexAttribArray(prLinee.a.aCol);
          gl.vertexAttribPointer(prLinee.a.aCol, 3, gl.FLOAT, false, 20, 8);
          gl.drawArrays(gl.LINES, 0, nl);
          gl.disableVertexAttribArray(prLinee.a.aCol);
        }
        if (ns) {
          gl.useProgram(prSprite.p);
          gl.uniform2f(prSprite.u.uRis, W, H);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, atlante);
          gl.uniform1i(prSprite.u.uAtlante, 0);
          gl.uniform2f(prSprite.u.uAtlanteDim, atlanteDim[0], atlanteDim[1]);
          gl.uniform2f(prSprite.u.uCella, gw, gh);
          gl.uniform1f(prSprite.u.uLato, lato);
          gl.bindBuffer(gl.ARRAY_BUFFER, bufSprite);
          gl.bufferData(gl.ARRAY_BUFFER, sprite.subarray(0, ns * 7), gl.DYNAMIC_DRAW);
          const a = prSprite.a;
          gl.enableVertexAttribArray(a.aPos); gl.vertexAttribPointer(a.aPos, 2, gl.FLOAT, false, 28, 0);
          gl.enableVertexAttribArray(a.aSize); gl.vertexAttribPointer(a.aSize, 1, gl.FLOAT, false, 28, 8);
          gl.enableVertexAttribArray(a.aCol); gl.vertexAttribPointer(a.aCol, 3, gl.FLOAT, false, 28, 12);
          gl.enableVertexAttribArray(a.aGlifo); gl.vertexAttribPointer(a.aGlifo, 1, gl.FLOAT, false, 28, 24);
          gl.drawArrays(gl.POINTS, 0, ns);
          gl.disableVertexAttribArray(a.aSize); gl.disableVertexAttribArray(a.aCol); gl.disableVertexAttribArray(a.aGlifo);
        }
        componi();
      },
      foto() {
        // il buffer dello schermo non si conserva: ricompongo e copio subito
        componi();
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        c.getContext('2d').drawImage(tela, 0, 0);
        return c;
      },
    };
  }

  /* ======================= parte comune ======================= */

  function Resa(tela, bagliore, opzioni) {
    const opz = Object.assign({ motore: 'cpu', fine: false, forma: false, profondita: false, petali: false, foto: false, tre: false }, opzioni);
    const V3 = window.Vista3D, M3 = window.Modello3D;
    let pennello = opz.motore === 'gl' ? PennelloGL(tela) : null;
    if (!pennello && tela.__senzaGL) {
      // niente WebGL utilizzabile: tela nuova e si torna al motore a mano
      const nuova = tela.cloneNode(false);
      tela.replaceWith(nuova);
      tela = nuova;
    }
    if (!pennello) pennello = PennelloCPU(tela, bagliore);
    // il dettaglio in piu' lo regge solo la scheda grafica: a mano si resta leggeri
    if (pennello.nome !== 'gl') opz.fine = false;
    bagliore.style.display = pennello.nome === 'gl' ? 'none' : '';

    const fonte = document.createElement('canvas');
    const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cssW = 0, cssH = 0, dpr = 1, W = 0, H = 0;
    let margini = { alto: 0, basso: 0 };
    let tipo = 'mazzo', modo = 'ascii';
    let fonteDati = null, bbox = null;
    let el = null;          // elementi visibili (celle o punti)
    let glifi = null;       // caratteri per la dimensione attuale
    let tInizio = 0;        // inizio dell'animazione d'ingresso
    let spegni = 0;         // inizio della dissolvenza prima di cambiare mazzo
    let prossimo = null;    // cambio in attesa della dissolvenza
    let t = 0, tPrec = 0;
    let stelle = [];
    const petali = [];
    let prossimoPetalo = 0;
    const dito = { x: 0, y: 0, vx: 0, vy: 0, attivo: false, ultimo: 0, forza: 1 };
    const incl = { x: 0, y: 0, mx: 0, my: 0 }; // inclinazione: voluta e attuale
    const stat = { fps: 60, ms: 0 };
    const foto = {};        // immagini caricate da img/
    // 3D: il modello si costruisce una volta (per densita'); la posa la gira il dito
    const modelli3 = {}; // per densita'
    const posa3 = { imb: 0, becc: 0, vi: 0, vb: 0, tiene: false, ultimo: 0, lasciato: -1e9 };

    /* ---------- dimensioni ---------- */

    function misura() {
      const r = tela.getBoundingClientRect();
      cssW = Math.max(1, r.width);
      cssH = Math.max(1, r.height);
      // a mano (cpu) al massimo ~3,2 milioni di pixel; la scheda grafica regge di piu'
      const tetto = pennello.nome === 'gl' ? 6e6 : 3.2e6;
      dpr = Math.min(window.devicePixelRatio || 1, pennello.nome === 'gl' ? 3 : 2, Math.sqrt(tetto / (cssW * cssH)));
      W = Math.round(cssW * dpr);
      H = Math.round(cssH * dpr);
      pennello.dimensioni(W, H);
      creaStelle();
    }

    function creaStelle() {
      stelle = [];
      const n = Math.round(cssW * cssH / 5200);
      for (let i = 0; i < n; i++) {
        stelle.push({ x: Math.random() * cssW, y: Math.random() * cssH, v: 4 + Math.random() * 10, f: Math.random() * 6.3, c: Math.random() < 0.8 ? 0 : 1 });
      }
    }

    /* ---------- disegno sorgente ---------- */

    function caricaFoto() {
      for (const t of D.tipi) {
        const prova = (estensioni) => {
          if (!estensioni.length) return;
          const im = new Image();
          im.onload = () => {
            foto[t] = im;
            // se e' il mazzo che si sta guardando, lo rifaccio con la foto
            if (t === tipo && el && !prossimo) mostra(tipo, modo);
          };
          im.onerror = () => prova(estensioni.slice(1));
          im.src = `img/${t}.${estensioni[0]}`;
        };
        prova(['webp', 'png', 'jpg']);
      }
    }

    function disegnaFoto(im) {
      fonte.width = D.LARGO; fonte.height = D.ALTO;
      const x = fonte.getContext('2d', { willReadFrequently: true });
      x.clearRect(0, 0, D.LARGO, D.ALTO);
      const k = Math.min(D.LARGO / im.width, D.ALTO / im.height);
      const w = im.width * k, h = im.height * k;
      x.drawImage(im, (D.LARGO - w) / 2, D.ALTO - h, w, h);
      const dati = x.getImageData(0, 0, D.LARGO, D.ALTO);
      const p = dati.data;
      // foto su sfondo nero (senza trasparenza): il nero diventa trasparente
      if (p[3] === 255 && p[(D.LARGO * (D.ALTO - 1)) * 4 + 3] === 255) {
        for (let i = 0; i < p.length; i += 4) {
          const m = Math.max(p[i], p[i + 1], p[i + 2]);
          const a = clamp((m - 14) / 50, 0, 1);
          p[i + 3] = a * 255;
          if (a > 0) { p[i] = Math.min(255, p[i] / Math.max(a, 0.35)); p[i + 1] = Math.min(255, p[i + 1] / Math.max(a, 0.35)); p[i + 2] = Math.min(255, p[i + 2] / Math.max(a, 0.35)); }
        }
        x.putImageData(dati, 0, 0);
      }
    }

    function preparaFonte() {
      if (opz.foto && foto[tipo]) disegnaFoto(foto[tipo]);
      else D.disegna(tipo, fonte);
      const fx = fonte.getContext('2d', { willReadFrequently: true });
      fonteDati = fx.getImageData(0, 0, D.LARGO, D.ALTO).data;
      // rettangolo che contiene davvero il disegno
      let x0 = D.LARGO, y0 = D.ALTO, x1 = 0, y1 = 0;
      for (let y = 0; y < D.ALTO; y += 2) {
        for (let x = 0; x < D.LARGO; x += 2) {
          if (fonteDati[(y * D.LARGO + x) * 4 + 3] > 20) {
            if (x < x0) x0 = x; if (x > x1) x1 = x;
            if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
      }
      if (x1 < x0) { x0 = 0; y0 = 0; x1 = D.LARGO - 1; y1 = D.ALTO - 1; }
      bbox = { x: x0 - 4, y: y0 - 4, w: x1 - x0 + 8, h: y1 - y0 + 8 };
    }

    // da coordinate del disegno a pixel CSS dello schermo
    function adattamento() {
      const alto = margini.alto, areaH = Math.max(100, cssH - margini.alto - margini.basso);
      // a schermo intero il mazzo puo' sfiorare i bordi (si tagliano solo le punte)
      const k = Math.min(cssW * (margini.pieno ? 1.1 : 0.96) / bbox.w, areaH / bbox.h);
      const ox = (cssW - bbox.w * k) / 2 - bbox.x * k;
      const oy = alto + (areaH - bbox.h * k) / 2 - bbox.y * k;
      // il manico (perno del vento) e' il fondo del disegno
      const manicoY = oy + (bbox.y + bbox.h - 8) * k, cimaY = oy + bbox.y * k;
      return { k, ox, oy, manicoY, cimaY, centroX: ox + (bbox.x + bbox.w / 2) * k, mezzaL: bbox.w * k / 2 };
    }

    function alfa(x, y) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= D.LARGO || y >= D.ALTO) return 0;
      return fonteDati[(y * D.LARGO + x) * 4 + 3];
    }

    /* ---------- caratteri ---------- */

    function preparaGlifi(gw, gh) {
      const c = document.createElement('canvas');
      c.width = gw; c.height = gh;
      const x = c.getContext('2d', { willReadFrequently: true });
      const corpo = Math.max(6, Math.round(gh * 0.9));
      x.font = `bold ${corpo}px ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#fff';
      const maschera = ch => {
        x.clearRect(0, 0, gw, gh);
        x.fillText(ch, gw / 2, gh / 2 + gh * 0.05);
        const px = x.getImageData(0, 0, gw, gh).data;
        const m = new Uint8Array(gw * gh);
        let somma = 0;
        for (let i = 0; i < m.length; i++) { m[i] = px[i * 4 + 3]; somma += m[i]; }
        return { m, somma };
      };
      const densita = [];
      for (const ch of CARATTERI) {
        const g = maschera(ch);
        if (g.somma > 0) densita.push(g);
      }
      densita.sort((a, b) => a.somma - b.somma);
      const maschere = densita.map(g => g.m);
      const nG = maschere.length, iGlitch = maschere.length;
      for (const ch of GLITCH) maschere.push(maschera(ch).m);
      const iBordi = maschere.length;
      for (const ch of BORDI) maschere.push(maschera(ch).m);
      // per il 3D: dal carattere all'indice della sua maschera
      const car = {};
      BORDI.split('').forEach((ch, i) => { car[ch] = iBordi + i; });
      for (const ch of MATERIA) { car[ch] = maschere.length; maschere.push(maschera(ch).m); }
      // atlante per la scheda grafica: tutti i caratteri in una griglia
      const righe = Math.ceil(maschere.length / COLONNE_ATLANTE);
      const atl = new ImageData(gw * COLONNE_ATLANTE, gh * righe);
      maschere.forEach((m, i) => {
        const ox = (i % COLONNE_ATLANTE) * gw, oy = Math.floor(i / COLONNE_ATLANTE) * gh;
        for (let yy = 0; yy < gh; yy++) {
          for (let xx = 0; xx < gw; xx++) {
            const j = ((oy + yy) * atl.width + ox + xx) * 4;
            atl.data[j] = atl.data[j + 1] = atl.data[j + 2] = 255;
            atl.data[j + 3] = m[yy * gw + xx];
          }
        }
      });
      return { gw, gh, maschere, nG, iGlitch, nGlitch: GLITCH.length, iBordi, car, atlante: atl };
    }

    /* ---------- costruzione degli elementi ---------- */

    function base(n) {
      return {
        n,
        hx: new Float32Array(n), hy: new Float32Array(n),   // posizione di riposo
        sx: new Float32Array(n), sy: new Float32Array(n),   // partenza dell'ingresso
        ox: new Float32Array(n), oy: new Float32Array(n),   // spostamento (molla)
        vx: new Float32Array(n), vy: new Float32Array(n),
        x: new Float32Array(n), y: new Float32Array(n),     // posizione disegnata
        r: new Uint8Array(n), g: new Uint8Array(n), b: new Uint8Array(n),
        q: new Uint8Array(n),                               // carattere o grandezza del punto
        rit: new Float32Array(n),                           // ritardo d'ingresso
        fase: new Float32Array(n),
        alt: new Float32Array(n),                           // 0 al manico, 1 in cima
        z: new Float32Array(n),                             // profondita' (1 = davanti)
      };
    }

    function costruisciAscii(a) {
      const larghezza = bbox.w * a.k;
      const cw0 = opz.fine ? clamp(larghezza / 175, 2.4, 5) : clamp(larghezza / 125, 3, 7);
      const gw = Math.max(4, Math.round(cw0 * dpr));
      const gh = Math.max(6, Math.round(cw0 * 1.55 * dpr));
      const cw = gw / dpr, ch = gh / dpr;
      glifi = preparaGlifi(gw, gh);
      pennello.glifi(glifi);
      const nG = glifi.nG;
      const cols = Math.ceil(larghezza / cw), rows = Math.ceil(bbox.h * a.k / ch);
      const x0 = a.ox + bbox.x * a.k, y0 = a.oy + bbox.y * a.k;
      const passo = Math.max(1, Math.floor(cw / a.k / 4));
      // prima passata: colore medio e "valore" di ogni cella
      const V = new Float32Array(cols * rows), col = new Float32Array(cols * rows * 3);
      for (let rI = 0; rI < rows; rI++) {
        for (let cI = 0; cI < cols; cI++) {
          const sx0 = (x0 + cI * cw - a.ox) / a.k, sy0 = (y0 + rI * ch - a.oy) / a.k;
          const sx1 = sx0 + cw / a.k, sy1 = sy0 + ch / a.k;
          let sr = 0, sg = 0, sb = 0, sa = 0, n = 0;
          for (let y = sy0 | 0; y < sy1; y += passo) {
            if (y < 0 || y >= D.ALTO) continue;
            for (let x = sx0 | 0; x < sx1; x += passo) {
              n++;
              if (x < 0 || x >= D.LARGO) continue;
              const j = (y * D.LARGO + x) * 4, al = fonteDati[j + 3];
              if (!al) continue;
              sr += fonteDati[j] * al; sg += fonteDati[j + 1] * al; sb += fonteDati[j + 2] * al; sa += al;
            }
          }
          if (!n || !sa) continue;
          const cop = sa / (n * 255);
          const R = sr / sa, G = sg / sa, B = sb / sa;
          const k = rI * cols + cI;
          V[k] = cop < 0.07 ? 0 : Math.pow(cop, 0.7) * (0.25 + 0.75 * Math.max(R, G, B) / 255);
          col[k * 3] = R; col[k * 3 + 1] = G; col[k * 3 + 2] = B;
        }
      }
      // seconda passata: carattere; con "forma" sui contorni va un tratto orientato
      const val = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows) ? 0 : V[r * cols + c];
      const celle = [];
      for (let rI = 0; rI < rows; rI++) {
        for (let cI = 0; cI < cols; cI++) {
          const k = rI * cols + cI, v = V[k];
          if (v <= 0) continue;
          let q = clamp(Math.round(v * (nG - 1)), 0, nG - 1);
          if (opz.forma) {
            const gx = (val(cI + 1, rI - 1) + 2 * val(cI + 1, rI) + val(cI + 1, rI + 1)) - (val(cI - 1, rI - 1) + 2 * val(cI - 1, rI) + val(cI - 1, rI + 1));
            const gy = (val(cI - 1, rI + 1) + 2 * val(cI, rI + 1) + val(cI + 1, rI + 1)) - (val(cI - 1, rI - 1) + 2 * val(cI, rI - 1) + val(cI + 1, rI - 1));
            // le celle sono piu' alte che larghe: pendenze in pixel veri
            const ex = gx / cw, ey = gy / ch;
            const forza = Math.hypot(gx, gy);
            if (forza > 0.85) {
              // direzione del contorno = perpendicolare alla pendenza
              let ang = Math.atan2(ex, -ey); // (lx, ly) = (-ey, ex)
              if (ang < 0) ang += Math.PI;
              const settore = Math.round(ang / (Math.PI / 4)) % 4; // 0 '-', 1 '\', 2 '|', 3 '/'
              q = glifi.iBordi + settore;
            }
          }
          const sp = 1.12; // un filo piu' vivi
          celle.push([x0 + (cI + 0.5) * cw, y0 + (rI + 0.5) * ch,
            Math.min(255, col[k * 3] * sp), Math.min(255, col[k * 3 + 1] * sp), Math.min(255, col[k * 3 + 2] * sp), q]);
        }
      }
      const e = base(celle.length);
      e.tipo = 'ascii';
      riempi(e, celle, a, (i, c) => { e.q[i] = c[5]; });
      // ingresso: crescono dal manico verso l'alto, cadendo un poco a posto
      for (let i = 0; i < e.n; i++) {
        e.rit[i] = (movimentoRidotto ? 0.3 : 1.25) * e.alt[i] + Math.random() * 0.35;
        e.sx[i] = e.hx[i] + (Math.random() - 0.5) * 90;
        e.sy[i] = e.hy[i] + 30 + Math.random() * 70;
      }
      return e;
    }

    function costruisciPunti(a) {
      // quanti pixel del disegno sono pieni
      let pieni = 0;
      for (let y = bbox.y; y < bbox.y + bbox.h; y += 2) {
        for (let x = bbox.x; x < bbox.x + bbox.w; x += 2) if (alfa(x, y) > 40) pieni += 4;
      }
      const areaCss = pieni * a.k * a.k;
      const N = opz.fine ? clamp(Math.round(areaCss / 1.7), 15000, 140000) : clamp(Math.round(areaCss / 4.2), 6000, 42000);
      const passo = Math.sqrt(pieni / N);
      const punti = [], fibre = [];
      const pFibra = opz.fine ? 0.45 : 0.8;
      // piu' punti vicini sommano piu' luce: con "fine" ognuno e' piu' tenue
      const luceP = opz.fine ? 0.72 : 1.2;
      for (let y = bbox.y; y < bbox.y + bbox.h; y += passo) {
        for (let x = bbox.x; x < bbox.x + bbox.w; x += passo) {
          const px = x + Math.random() * passo, py = y + Math.random() * passo;
          const al = alfa(px, py);
          if (al < 30 || Math.random() * 255 > al + 60) continue;
          const j = ((py | 0) * D.LARGO + (px | 0)) * 4;
          const R = fonteDati[j], G = fonteDati[j + 1], B = fonteDati[j + 2];
          // bordo: dove l'alfa cambia in fretta escono le fibre
          const gx = alfa(px + 3, py) - alfa(px - 3, py), gy = alfa(px, py + 3) - alfa(px, py - 3);
          const forza = Math.hypot(gx, gy) / 510;
          const grande = Math.random() < 0.07 ? 2 : 1;
          const idx = punti.length;
          punti.push([a.ox + px * a.k, a.oy + py * a.k, Math.min(255, R * luceP), Math.min(255, G * luceP), Math.min(255, B * luceP), grande]);
          if (forza > 0.22 && Math.random() < pFibra) {
            const quante = Math.random() < 0.35 ? 2 : 1;
            for (let f = 0; f < quante; f++) {
              const ang = Math.atan2(-gy, -gx) + (Math.random() - 0.5) * 0.9;
              const l = (4 + Math.random() * 14) * a.k * (0.6 + forza);
              // fibre chiare, tra il colore del petalo e il bianco
              fibre.push(idx, Math.cos(ang) * l, Math.sin(ang) * l, (R + 255 * 1.2) / 2.2, (G + 255 * 1.2) / 2.2, (B + 255 * 1.2) / 2.2);
            }
          }
        }
      }
      const e = base(punti.length);
      e.tipo = 'punti';
      riempi(e, punti, a, (i, c) => { e.q[i] = c[5]; });
      const nf = fibre.length / 6;
      e.fibre = { n: nf, p: new Uint32Array(nf), dx: new Float32Array(nf), dy: new Float32Array(nf), r: new Uint8Array(nf), g: new Uint8Array(nf), b: new Uint8Array(nf) };
      for (let i = 0; i < nf; i++) {
        const o = i * 6;
        e.fibre.p[i] = fibre[o]; e.fibre.dx[i] = fibre[o + 1]; e.fibre.dy[i] = fibre[o + 2];
        e.fibre.r[i] = Math.min(255, fibre[o + 3]); e.fibre.g[i] = Math.min(255, fibre[o + 4]); e.fibre.b[i] = Math.min(255, fibre[o + 5]);
      }
      // ingresso: uno sciame da tutto lo schermo che si posa sul mazzo
      for (let i = 0; i < e.n; i++) {
        e.rit[i] = movimentoRidotto ? Math.random() * 0.2 : Math.random() * 0.55 + e.alt[i] * 0.6;
        e.sx[i] = Math.random() * cssW;
        e.sy[i] = Math.random() * cssH;
      }
      return e;
    }

    function riempi(e, lista, a, extra) {
      const alto = Math.max(1, a.manicoY - a.cimaY);
      // centro delle corolle: un po' sopra la meta' del mazzo
      const cy = a.cimaY + alto * 0.38;
      for (let i = 0; i < lista.length; i++) {
        const c = lista[i];
        e.hx[i] = c[0]; e.hy[i] = c[1];
        e.r[i] = c[2]; e.g[i] = c[3]; e.b[i] = c[4];
        e.fase[i] = Math.random() * Math.PI * 2;
        e.alt[i] = clamp((a.manicoY - c[1]) / alto, 0, 1);
        // profondita': il mazzo e' una cupola, le corolle al centro sporgono
        const dx = (c[0] - a.centroX) / Math.max(1, a.mezzaL), dy = (c[1] - cy) / alto * 1.6;
        e.z[i] = clamp(1 - (dx * dx + dy * dy) * 1.25, -0.7, 1);
        extra(i, c);
      }
      e.adatta = a;
    }

    /* ---------- 3D: i punti del modello sono gli elementi ---------- */

    function usa3D() {
      return !!(opz.tre && V3 && M3 && TRE.includes(tipo) && !(opz.foto && foto[tipo]));
    }

    function modello() {
      // in Punti i punti si sommano: ne bastano meno che in ASCII
      const d = modo === 'ascii' ? (opz.fine ? 0.65 : 0.6) : (opz.fine ? 0.55 : 0.5);
      // in Punti disco e petali dei girasoli un po' piu' fitti
      const fitti = modo === 'ascii' ? 1 : 1.35, chiave = d + '/' + fitti;
      return modelli3[chiave] || (modelli3[chiave] = M3.girasoli({ densita: d, fittiGirasoli: fitti }));
    }

    function costruisci3d() {
      const m = modello();
      const a = V3.adatta(m, { w: cssW, h: cssH, alto: margini.alto, basso: margini.basso, pieno: margini.pieno });
      // arrivando da un altro mazzo il girasole parte di fronte
      if (!el || !el.tre) Object.assign(posa3, { imb: 0, becc: 0, vi: 0, vb: 0, tiene: false });
      const n = m.n, e = base(n);
      e.tipo = modo;
      e.tre = m;
      e.adatta = a;
      e.px = new Float32Array(n); e.py = new Float32Array(n); // riposo proiettato + vento
      e.on = new Uint8Array(n);   // gia' entrato
      e.vis = new Uint8Array(n);  // visibile in questo fotogramma
      // tremolio: ampiezza e fase di ogni punto, cosi' a ogni fotogramma basta
      // sin(a + b) = sin a cos b + cos a sin b, senza un seno per punto
      e.ts = new Float32Array(n); e.tc = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        e.r[i] = m.C[i * 3]; e.g[i] = m.C[i * 3 + 1]; e.b[i] = m.C[i * 3 + 2];
        e.alt[i] = m.alt[i];
        e.fase[i] = Math.random() * Math.PI * 2;
        const ph = e.fase[i] * 0.2 + e.alt[i] * 3, amp = e.alt[i] * e.alt[i] * 1.6;
        e.ts[i] = Math.sin(ph) * amp; e.tc[i] = Math.cos(ph) * amp;
      }
      if (modo === 'ascii') {
        const cw0 = opz.fine ? clamp(a.larghezza / 175, 2.4, 5) : clamp(a.larghezza / 125, 3, 7);
        const gw = Math.max(4, Math.round(cw0 * dpr)), gh = Math.max(6, Math.round(cw0 * 1.55 * dpr));
        glifi = preparaGlifi(gw, gh);
        pennello.glifi(glifi);
        e.cw = gw / dpr; e.ch = gh / dpr;
        e.cols = Math.ceil(cssW / e.cw); e.rows = Math.ceil(cssH / e.ch);
        e.vinc = new Int32Array(e.cols * e.rows);
        e.prof = new Float32Array(e.cols * e.rows);
        // ingresso: crescono dal manico verso l'alto; partenza relativa al posto
        // (che col 3D si muove), cadendo un poco a posto
        for (let i = 0; i < n; i++) {
          e.rit[i] = (movimentoRidotto ? 0.3 : 1.25) * e.alt[i] + Math.random() * 0.35;
          e.sx[i] = (Math.random() - 0.5) * 90;
          e.sy[i] = 30 + Math.random() * 70;
        }
      } else {
        const fibre = [];
        for (let i = 0; i < n; i++) {
          // sul disco i semi brillano un poco, fra i semi e' piu' scuro
          if (m.mat[i] === m.MAT.DISCO) {
            const f = m.seme[i] < 0.45 ? 1.3 : 0.75;
            e.r[i] = Math.min(255, e.r[i] * f); e.g[i] = Math.min(255, e.g[i] * f); e.b[i] = Math.min(255, e.b[i] * f);
          }
          e.q[i] = Math.random() < 0.07 ? 2 : 1;
          e.rit[i] = movimentoRidotto ? Math.random() * 0.2 : Math.random() * 0.55 + e.alt[i] * 0.6;
          e.sx[i] = Math.random() * cssW;
          e.sy[i] = Math.random() * cssH;
          if (m.F[i * 3] || m.F[i * 3 + 1] || m.F[i * 3 + 2]) fibre.push(i);
        }
        e.fibre3 = Uint32Array.from(fibre);
        e.zbuf = null;
      }
      // sboccio: ogni testa parte bocciolo e si apre col suo ritardo; finito,
      // si torna al modello fisso (mv = m) e non costa piu' nulla
      e.mv = m;
      e.sb = null;
      if (!movimentoRidotto) {
        const v = M3.copiaPerSboccio(m);
        // si aprono dopo che il mazzo si e' posato: prima si vedono i boccioli
        e.sb = { v, b: new Float32Array(m.teste.length), inizio: modo === 'ascii' ? 1.7 : 2.2 };
        M3.sboccia(m, e.sb.b, v);
        e.mv = v;
      }
      return e;
    }

    // apertura lenta e morbida, con un piccolo rimbalzo alla fine (i petali vanno
    // un filo oltre e tornano)
    const apertura = p => {
      const base = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      return base + 0.07 * Math.sin(Math.PI * clamp((p - 0.55) / 0.45, 0, 1));
    };

    function aggiornaSboccio() {
      const e = el, sb = e.sb;
      if (!sb) return;
      const m = e.tre, tt = t - tInizio;
      let finite = true;
      m.teste.forEach((h, k) => {
        if (!h.fiorisce) { sb.b[k] = 1; return; }
        const durata = h.tipo === 'margherita' ? 1.8 : 2.6;
        const p = (tt - sb.inizio - h.ritardo) / durata;
        sb.b[k] = p <= 0 ? 0 : p >= 1 ? 1 : apertura(p);
        if (p < 1) finite = false;
      });
      M3.sboccia(m, sb.b, sb.v);
      if (finite) { e.sb = null; e.mv = m; }
    }

    // colore di un punto: i petali ancora chiusi tendono al verde del bocciolo
    function tinta(e, i, out) {
      const c = e.mv.chiuso ? e.mv.chiuso[i] * 0.65 : 0;
      out[0] = e.r[i] + (86 - e.r[i]) * c;
      out[1] = e.g[i] + (138 - e.g[i]) * c;
      out[2] = e.b[i] + (46 - e.b[i]) * c;
      return out;
    }
    const col3 = [0, 0, 0];

    // lasciato dal dito: per un secondo il mazzo resta dov'e' (lo slancio del
    // lancio si spegne piano), poi una molla lenta e morbida lo riporta di fronte
    function aggiornaPosa(dt) {
      if (posa3.tiene) return;
      if (t - posa3.lasciato < 1) {
        const attrito = Math.exp(-2.5 * dt);
        posa3.vi *= attrito; posa3.vb *= attrito;
      } else {
        const om = movimentoRidotto ? 3 : 1.1, ze = movimentoRidotto ? 1 : 0.85;
        posa3.vi += (-om * om * posa3.imb - 2 * ze * om * posa3.vi) * dt;
        posa3.vb += (-om * om * posa3.becc - 2 * ze * om * posa3.vb) * dt;
      }
      posa3.imb += posa3.vi * dt;
      posa3.becc += posa3.vb * dt;
    }

    function aggiorna3d(dt) {
      const e = el, a = e.adatta, m = e.tre;
      aggiornaPosa(dt);
      aggiornaSboccio();
      // il dito gira; giroscopio o mouse inclinano; fermo, il mazzo respira appena
      const tilt = opz.profondita && !movimentoRidotto;
      const imb = posa3.imb + (tilt ? incl.mx * 0.35 : 0) + (movimentoRidotto ? 0 : 0.1 * Math.sin(t * 0.4));
      const becc = 0.06 + posa3.becc - (tilt ? incl.my * 0.25 : 0);
      e.posa = V3.posa(imb, becc, m);
      V3.proietta(e.mv, e.posa, a, e.hx, e.hy, e.z);
      const ascii = e.tipo === 'ascii';
      const durata = ascii ? 0.9 : 1.7;
      const tt = t - tInizio;
      const ampiezza = movimentoRidotto ? 0.2 : 1;
      const ang = ampiezza * (0.018 * Math.sin(t * 0.62) + 0.008 * Math.sin(t * 1.37 + 1));
      const raggio = dito.forza < 1 ? 55 : 78, r2 = raggio * raggio;
      const dAttivo = dito.attivo && t - dito.ultimo < 0.25;
      const K = 55, C = 7.5;
      const st = Math.sin(t * 1.9) * ampiezza, ct = Math.cos(t * 1.9) * ampiezza;
      const ox = e.ox, oy = e.oy, vx = e.vx, vy = e.vy;
      for (let i = 0; i < e.n; i++) {
        const dentro = tt - e.rit[i];
        const p = dentro >= durata ? 1 : dentro <= 0 ? 0 : dentro / durata;
        const k = p === 1 ? 1 : easeOut(p);
        e.on[i] = dentro > 0 ? 1 : 0;
        // vento: il mazzo oscilla attorno al manico, le teste tremano un poco
        const hx = e.hx[i], hy = e.hy[i];
        const tremo = st * e.tc[i] + ct * e.ts[i];
        const px = hx + ang * (a.manicoY - hy) + tremo, py = hy - ang * (hx - a.centroX) * 0.3;
        e.px[i] = px; e.py[i] = py;
        const bx = k === 1 ? px : ascii ? px + e.sx[i] * (1 - k) : e.sx[i] + (px - e.sx[i]) * k;
        const by = k === 1 ? py : ascii ? py + e.sy[i] * (1 - k) : e.sy[i] + (py - e.sy[i]) * k;
        // fermo e lontano dal dito: niente molla da calcolare
        if (ox[i] === 0 && oy[i] === 0 && vx[i] === 0 && vy[i] === 0 && !dAttivo) {
          e.x[i] = bx; e.y[i] = by;
          continue;
        }
        let fx = -K * e.ox[i] - C * e.vx[i];
        let fy = -K * e.oy[i] - C * e.vy[i];
        if (dAttivo) {
          const dx = bx + e.ox[i] - dito.x, dy = by + e.oy[i] - dito.y;
          const q = dx * dx + dy * dy;
          if (q < r2) {
            const dd = Math.sqrt(q) || 1, f = 1 - dd / raggio;
            const spinta = 5200 * f * f * dito.forza;
            fx += dx / dd * spinta + dito.vx * 9 * f * dito.forza;
            fy += dy / dd * spinta + dito.vy * 9 * f * dito.forza;
          }
        }
        vx[i] += fx * dt; vy[i] += fy * dt;
        ox[i] += vx[i] * dt; oy[i] += vy[i] * dt;
        // tornato a posto: si ferma del tutto
        if (Math.abs(ox[i]) + Math.abs(oy[i]) < 0.02 && Math.abs(vx[i]) + Math.abs(vy[i]) < 0.05) ox[i] = oy[i] = vx[i] = vy[i] = 0;
        e.x[i] = bx + ox[i];
        e.y[i] = by + oy[i];
      }
    }

    function disegnaAscii3d() {
      const e = el, m = e.mv, po = e.posa, luce = luceGenerale(), tt = t - tInizio;
      const nG = glifi.nG, car = glifi.car, cols = e.cols, cw = e.cw, ch = e.ch;
      const sc = scansione();
      V3.griglia(e.px, e.py, e.z, e.on, e.n, cols, e.rows, cw, ch, e.vinc, e.prof);
      e.vis.fill(0);
      for (let cella = 0; cella < e.vinc.length; cella++) {
        const i = e.vinc[cella];
        if (i < 0) continue;
        e.vis[i] = 1;
        const lum = V3.luce(m, po, i);
        let q = car[V3.carattere(m, po, i, lum)];
        // stile "Materia": la luce cambia solo il colore
        // i tratti sottili hanno poco inchiostro: un po' piu' di luce che nel piatto
        let br = luce * (0.9 + 0.1 * Math.sin(t * 2.2 + e.fase[i])) * (0.35 + 0.85 * lum) * 1.45;
        const p = (tt - e.rit[i]) / 0.9;
        if (p < 1) {
          if (Math.random() > p) q = (Math.random() * nG) | 0;
          br *= Math.min(1, p * 2.2);
        }
        const sp = Math.abs(e.ox[i]) + Math.abs(e.oy[i]);
        if (sp > 3) br *= 1 + Math.min(0.6, sp / 40);
        // la cella sta ferma nella griglia; si sposta con la molla e l'ingresso del suo punto
        let x = (cella % cols + 0.5) * cw + (e.x[i] - e.px[i]);
        const y = (((cella / cols) | 0) + 0.5) * ch + (e.y[i] - e.py[i]);
        if (sc) {
          const dx = Math.abs(x - sc.x);
          if (dx < sc.banda) {
            const f = 1 - dx / sc.banda;
            if (Math.random() < f * 0.7) q = glifi.iGlitch + ((Math.random() * glifi.nGlitch) | 0);
            br *= 1 + f * 0.9;
            x -= f * 6;
          }
        }
        tinta(e, i, col3);
        pennello.glifo(q, x * dpr, y * dpr, col3[0] * br, col3[1] * br, col3[2] * br);
      }
    }

    function disegnaPunti3d() {
      const e = el, m = e.mv, po = e.posa, a = e.adatta, luce = luceGenerale(), tt = t - tInizio;
      const sc = scansione();
      const s1 = Math.max(1, Math.round(dpr)), s2 = Math.max(2, Math.round(dpr * 1.8));
      const P = pennello;
      // chi sta dietro (rispetto alla sua cella di ~3 px) non si vede
      e.zbuf = V3.visibili(e.x, e.y, e.z, e.on, e.n, cssW, cssH, 3, 0.12, e.vis, e.zbuf);
      const luceP = opz.fine ? 0.5 : 0.8;
      for (let i = 0; i < e.n; i++) {
        if (!e.vis[i]) continue;
        const p = (tt - e.rit[i]) / 1.7;
        let br = luce * (0.82 + 0.18 * Math.sin(t * 2.6 + e.fase[i])) * luceP * (0.25 + 0.95 * V3.luce(m, po, i));
        if (p < 1) br *= 0.35 + 0.65 * p;
        const x = e.x[i] * dpr, y = e.y[i] * dpr;
        tinta(e, i, col3);
        const R = col3[0] * br, G = col3[1] * br, B = col3[2] * br;
        P.punto(x, y, e.q[i] === 2 ? s2 : s1, R, G, B);
        const vx = e.vx[i], vy = e.vy[i];
        const vel = Math.abs(vx) + Math.abs(vy);
        if (vel > 60) {
          const lun = Math.min(0.09, vel / 9000);
          P.linea(x, y, x - vx * lun * dpr, y - vy * lun * dpr, (R + 200) / 2, (G + 200) / 2, (B + 200) / 2, 0.7, 0);
        } else if (p < 1 && p > 0.05 && (i & 1) === 0) {
          // durante l'ingresso, filamenti di luce dietro i punti in volo
          const k = easeOut(clamp(p, 0, 1)), k2 = easeOut(clamp(p - 0.06, 0, 1));
          const qx = (e.sx[i] + (e.px[i] - e.sx[i]) * k2) * dpr, qy = (e.sy[i] + (e.py[i] - e.sy[i]) * k2) * dpr;
          if (k - k2 > 0.004) P.linea(x, y, qx, qy, R, G, B, 0.5, 0);
        }
        if (sc && (i & 3) === 0) {
          const dx = Math.abs(e.x[i] - sc.x);
          if (dx < sc.banda) {
            const f = 1 - dx / sc.banda;
            const l = (18 + 50 * (e.fase[i] / 6.3)) * f * dpr;
            P.linea(x, y, x - l, y, R * 0.25 + 150, G * 0.25 + 150, B * 0.25 + 155, 0.32 * f * luce, 0);
          }
        }
      }
      // fibre chiare sui bordi dei petali, girate col mazzo (a fiori aperti)
      const v = [0, 0, 0];
      for (let j = 0; !e.sb && j < e.fibre3.length; j++) {
        const i = e.fibre3[j];
        if (!e.vis[i]) continue;
        const p = (tt - e.rit[i]) / 1.7;
        if (p <= 0.6) continue;
        V3.ruota(po, m.F[i * 3], m.F[i * 3 + 1], m.F[i * 3 + 2], v);
        const f = a.k * a.D / (a.D - e.z[i]) * (1 + 0.18 * Math.sin(t * 1.8 + e.fase[i])) * dpr;
        const x = e.x[i] * dpr, y = e.y[i] * dpr;
        const al = luce * Math.min(1, (p - 0.6) * 2.5) * 0.5;
        P.linea(x, y, x + v[0] * f, y - v[1] * f, (e.r[i] + 306) / 2.2, (e.g[i] + 306) / 2.2, (e.b[i] + 306) / 2.2, al, 0);
      }
    }

    function costruisci() {
      const a = adattamento();
      el = usa3D() ? costruisci3d() : modo === 'ascii' ? costruisciAscii(a) : costruisciPunti(a);
      if (modo !== 'ascii' && !glifi) { glifi = preparaGlifi(6, 9); pennello.glifi(glifi); }
      tInizio = t;
      spegni = 0;
      petali.length = 0;
    }

    /* ---------- movimento ---------- */

    function aggiorna(dt) {
      const e = el, a = e.adatta;
      const durata = e.tipo === 'ascii' ? 0.9 : 1.7;
      const tt = t - tInizio;
      // il mazzo oscilla tutto insieme attorno al manico, piu' un tremolio in cima
      const ampiezza = movimentoRidotto ? 0.2 : 1;
      const ang = ampiezza * (0.018 * Math.sin(t * 0.62) + 0.008 * Math.sin(t * 1.37 + 1));
      // il mouse che passa sopra sposta meno e su un'area piu' piccola del dito
      const raggio = dito.forza < 1 ? 55 : 78, r2 = raggio * raggio;
      const dAttivo = dito.attivo && t - dito.ultimo < 0.25;
      const K = 55, C = 7.5;
      // inclinazione: piccola rotazione 3D del mazzo attorno al suo centro, con
      // prospettiva. La cupola (z) fa sporgere le corolle e arretrare i bordi.
      const tre = opz.profondita && !movimentoRidotto;
      let ca = 1, sa = 0, cb = 1, sb = 0, cy0 = 0, prof = 0, occhio = 1;
      if (tre) {
        const imbardata = incl.mx * 0.2, beccheggio = -incl.my * 0.13; // radianti (~11 e ~7 gradi)
        ca = Math.cos(imbardata); sa = Math.sin(imbardata);
        cb = Math.cos(beccheggio); sb = Math.sin(beccheggio);
        cy0 = (a.cimaY + a.manicoY) / 2;
        prof = a.mezzaL * 0.75;
        occhio = Math.max(cssW, cssH) * 1.5;
      }
      for (let i = 0; i < e.n; i++) {
        const p = clamp((tt - e.rit[i]) / durata, 0, 1);
        const k = easeOut(p);
        const hx = e.hx[i], hy = e.hy[i];
        const bx = e.sx[i] + (hx - e.sx[i]) * k;
        const by = e.sy[i] + (hy - e.sy[i]) * k;
        // vento
        const leva = a.manicoY - hy;
        const tremo = ampiezza * e.alt[i] * e.alt[i] * 1.6 * Math.sin(t * 1.9 + hx * 0.035 + e.fase[i] * 0.2);
        const wx = ang * leva + tremo;
        const wy = -ang * (hx - a.centroX) * 0.3;
        let X = bx + wx, Y = by + wy;
        if (tre) {
          const X0 = X - a.centroX, Y0 = Y - cy0, Z0 = e.z[i] * prof;
          const X1 = X0 * ca + Z0 * sa, Z1 = Z0 * ca - X0 * sa;
          const Y1 = Y0 * cb - Z1 * sb, Z2 = Y0 * sb + Z1 * cb;
          // prospettiva relativa: a riposo (z invariata) il mazzo resta identico
          const f = (occhio - Z0) / (occhio - Z2);
          X = a.centroX + X1 * f;
          Y = cy0 + Y1 * f;
        }
        // molla verso il riposo, il dito spinge via
        let fx = -K * e.ox[i] - C * e.vx[i];
        let fy = -K * e.oy[i] - C * e.vy[i];
        if (dAttivo) {
          const dx = bx + e.ox[i] - dito.x, dy = by + e.oy[i] - dito.y;
          const q = dx * dx + dy * dy;
          if (q < r2) {
            const dd = Math.sqrt(q) || 1, f = 1 - dd / raggio;
            const spinta = 5200 * f * f * dito.forza;
            fx += dx / dd * spinta + dito.vx * 9 * f * dito.forza;
            fy += dy / dd * spinta + dito.vy * 9 * f * dito.forza;
          }
        }
        e.vx[i] += fx * dt; e.vy[i] += fy * dt;
        e.ox[i] += e.vx[i] * dt; e.oy[i] += e.vy[i] * dt;
        e.x[i] = X + e.ox[i];
        e.y[i] = Y + e.oy[i];
      }
    }

    // spinta forte (tocco veloce): i fiori si sparpagliano e tornano
    function scoppio(x, y, forza) {
      if (!el) return;
      const e = el, R = 150;
      for (let i = 0; i < e.n; i++) {
        const dx = e.x[i] - x, dy = e.y[i] - y, dd = Math.hypot(dx, dy) || 1;
        if (dd > R) continue;
        const f = (1 - dd / R) * (forza || 900) * (0.6 + Math.random() * 0.8);
        e.vx[i] += dx / dd * f + (Math.random() - 0.5) * 120;
        e.vy[i] += dy / dd * f + (Math.random() - 0.5) * 120;
      }
      if (opz.petali) for (let k = 0; k < 8; k++) nuovoPetalo(x, y);
    }

    /* ---------- petali che cadono ---------- */

    function nuovoPetalo(x, y) {
      const e = el;
      if (!e || petali.length > 70) return;
      // un elemento a caso di una corolla (niente verde)
      let i = -1;
      for (let tentativi = 0; tentativi < 30; tentativi++) {
        const j = (Math.random() * e.n) | 0;
        if (e.alt[j] < 0.3 || (e.g[j] > e.r[j] && e.g[j] > e.b[j])) continue;
        if (e.tre && !e.vis[j]) continue; // nel 3D solo dai petali che si vedono
        if (x != null && Math.hypot(e.x[j] - x, e.y[j] - y) > 90) continue;
        i = j; break;
      }
      if (i < 0) return;
      petali.push({
        x: e.x[i], y: e.y[i], vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 20,
        r: e.r[i], g: e.g[i], b: e.b[i], vita: 0, durata: 5 + Math.random() * 4,
        fase: Math.random() * 6.3, giro: Math.random() * 6.3, vg: (Math.random() - 0.5) * 4,
        q: el.tipo === 'ascii' ? Math.min(glifi.nG - 1, ((glifi.nG * (0.55 + Math.random() * 0.35)) | 0)) : 0,
      });
    }

    function disegnaPetali(dt) {
      if (!opz.petali || !el || movimentoRidotto) return;
      if (t - tInizio > 3 && t > prossimoPetalo) {
        nuovoPetalo();
        prossimoPetalo = t + 0.35 + Math.random() * 0.6;
      }
      const luce = luceGenerale();
      for (let k = petali.length - 1; k >= 0; k--) {
        const p = petali[k];
        p.vita += dt;
        if (p.vita > p.durata || p.y > cssH + 20) { petali.splice(k, 1); continue; }
        // cade piano, ondeggiando come una foglia
        p.vy = Math.min(55, p.vy + 30 * dt);
        p.vx += Math.sin(t * 1.7 + p.fase) * 40 * dt - p.vx * 0.6 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.giro += p.vg * dt;
        const al = luce * Math.min(1, p.vita * 2) * Math.min(1, (p.durata - p.vita) / 1.2);
        const R = p.r * al, G = p.g * al, B = p.b * al;
        if (el.tipo === 'ascii') {
          pennello.glifo(p.q, p.x * dpr, p.y * dpr, R, G, B);
        } else {
          // petalo: piccola ellisse di punti che gira su se' stessa
          const c = Math.cos(p.giro), s = Math.sin(p.giro), sc = Math.abs(Math.cos(p.giro * 0.7)) * 0.7 + 0.3;
          const passo = Math.max(1, Math.round(dpr));
          for (let u = -4; u <= 4; u++) {
            const w = Math.sqrt(1 - (u / 4.6) ** 2) * 2.8 * sc;
            for (let v = -w; v <= w; v += 0.9) {
              const lx = u * 1.5, ly = v;
              pennello.punto((p.x + lx * c - ly * s) * dpr, (p.y + lx * s + ly * c) * dpr, passo, R * 0.8, G * 0.8, B * 0.8);
            }
          }
        }
      }
    }

    /* ---------- disegno ---------- */

    function luceGenerale() {
      // dissolvenza prima di un cambio di mazzo
      return spegni ? clamp(1 - (t - spegni) / 0.45, 0, 1) : 1;
    }

    // banda di "scansione" che ogni tanto attraversa il mazzo
    function scansione() {
      // nei girasoli 3D niente banda che scorre
      if (movimentoRidotto || !el || el.tre) return null;
      const ciclo = 9, u = ((t - tInizio - 2.5) % ciclo) / 2.4;
      if (t - tInizio < 2.5 || u < 0 || u > 1) return null;
      const a = el.adatta;
      const sx = (el.tre ? a.sinistra : a.ox + bbox.x * a.k) - 80, larg = (el.tre ? a.larghezza : bbox.w * a.k) + 160;
      return { x: sx + larg * u, banda: 34 };
    }

    function disegnaStelle(dt) {
      // le stelle sono lontane: con l'inclinazione si spostano al contrario
      const px = opz.profondita ? -incl.mx * 8 : 0, py = opz.profondita ? -incl.my * 5 : 0;
      for (const s of stelle) {
        s.y -= s.v * dt;
        if (s.y < -4) { s.y = cssH + 4; s.x = Math.random() * cssW; }
        const l = 0.25 + 0.25 * Math.sin(t * 1.3 + s.f);
        const r = s.c ? 255 : 200, g = s.c ? 200 : 210, b = s.c ? 220 : 255;
        const x = (s.x + px) * dpr, y = (s.y + py) * dpr;
        if (modo === 'ascii' && glifi) pennello.glifo(0, x, y, r * l, g * l, b * l);
        else pennello.punto(x, y, Math.max(1, Math.round(dpr)), r * l, g * l, b * l);
      }
    }

    function disegnaAscii() {
      const e = el, luce = luceGenerale(), tt = t - tInizio;
      const nG = glifi.nG;
      const sc = scansione();
      for (let i = 0; i < e.n; i++) {
        const p = (tt - e.rit[i]) / 0.9;
        if (p <= 0) continue;
        let q = e.q[i];
        let br = luce * (0.86 + 0.14 * Math.sin(t * 2.2 + e.fase[i]));
        // in volo: caratteri a caso che si fermano sul loro
        if (p < 1) {
          if (Math.random() > p) q = (Math.random() * nG) | 0;
          br *= Math.min(1, p * 2.2);
        }
        // spostati dal dito: si accendono un poco
        const sp = Math.abs(e.ox[i]) + Math.abs(e.oy[i]);
        if (sp > 3) br *= 1 + Math.min(0.6, sp / 40);
        let x = e.x[i];
        if (sc) {
          const dx = Math.abs(x - sc.x);
          if (dx < sc.banda) {
            const f = 1 - dx / sc.banda;
            if (Math.random() < f * 0.7) q = glifi.iGlitch + ((Math.random() * glifi.nGlitch) | 0);
            br *= 1 + f * 0.9;
            x -= f * 6;
          }
        }
        pennello.glifo(q, x * dpr, e.y[i] * dpr, e.r[i] * br, e.g[i] * br, e.b[i] * br);
      }
    }

    function disegnaPunti() {
      const e = el, luce = luceGenerale(), tt = t - tInizio;
      const sc = scansione();
      const s1 = Math.max(1, Math.round(dpr)), s2 = Math.max(2, Math.round(dpr * 1.8));
      const P = pennello;
      for (let i = 0; i < e.n; i++) {
        const p = (tt - e.rit[i]) / 1.7;
        if (p <= 0) continue;
        let br = luce * (0.82 + 0.18 * Math.sin(t * 2.6 + e.fase[i]));
        if (p < 1) br *= 0.35 + 0.65 * p;
        const x = e.x[i] * dpr, y = e.y[i] * dpr;
        const R = e.r[i] * br, G = e.g[i] * br, B = e.b[i] * br;
        P.punto(x, y, e.q[i] === 2 ? s2 : s1, R, G, B);
        // scie: chi si muove in fretta lascia una riga
        const vx = e.vx[i], vy = e.vy[i];
        const vel = Math.abs(vx) + Math.abs(vy);
        if (vel > 60) {
          const lun = Math.min(0.09, vel / 9000);
          P.linea(x, y, x - vx * lun * dpr, y - vy * lun * dpr, (R + 200) / 2, (G + 200) / 2, (B + 200) / 2, 0.7, 0);
        } else if (p < 1 && p > 0.05) {
          // durante l'ingresso, filamenti di luce dietro i punti in volo
          const k = easeOut(clamp(p, 0, 1)), k2 = easeOut(clamp(p - 0.06, 0, 1));
          const qx = (e.sx[i] + (e.hx[i] - e.sx[i]) * k2) * dpr, qy = (e.sy[i] + (e.hy[i] - e.sy[i]) * k2) * dpr;
          if (k - k2 > 0.004) P.linea(x, y, qx, qy, R, G, B, 0.5, 0);
        }
        if (sc && (i & 3) === 0) {
          const dx = Math.abs(e.x[i] - sc.x);
          if (dx < sc.banda) {
            const f = 1 - dx / sc.banda;
            // righe orizzontali grigio-perla, solo un punto su quattro
            const l = (18 + 50 * (e.fase[i] / 6.3)) * f * dpr;
            P.linea(x, y, x - l, y, R * 0.25 + 150, G * 0.25 + 150, B * 0.25 + 155, 0.32 * f * luce, 0);
          }
        }
      }
      // fibre sui bordi dei petali
      const f = e.fibre;
      for (let i = 0; i < f.n; i++) {
        const pi = f.p[i];
        const p = (tt - e.rit[pi]) / 1.7;
        if (p <= 0.6) continue;
        const ondeggia = 1 + 0.18 * Math.sin(t * 1.8 + e.fase[pi]);
        const x = e.x[pi] * dpr, y = e.y[pi] * dpr;
        const al = luce * Math.min(1, (p - 0.6) * 2.5) * 0.5;
        P.linea(x, y, x + f.dx[i] * ondeggia * dpr, y + f.dy[i] * ondeggia * dpr, f.r[i], f.g[i], f.b[i], al, 0);
      }
    }

    /* ---------- ciclo ---------- */

    function fotogramma(ora) {
      t = ora / 1000;
      const vero = Math.max(0.001, t - tPrec);
      const dt = Math.min(0.05, vero);
      tPrec = t;
      stat.fps = stat.fps * 0.95 + (1 / vero) * 0.05;
      const t0 = performance.now();
      if (prossimo && t - spegni > 0.45) {
        tipo = prossimo.tipo; modo = prossimo.modo; prossimo = null;
        preparaFonte();
        costruisci();
      }
      // l'inclinazione arriva a scatti dal sensore: la ammorbidisco
      incl.mx += (incl.x - incl.mx) * Math.min(1, dt * 6);
      incl.my += (incl.y - incl.my) * Math.min(1, dt * 6);
      pennello.inizio();
      disegnaStelle(dt);
      if (el) {
        if (el.tre) {
          aggiorna3d(dt);
          el.tipo === 'ascii' ? disegnaAscii3d() : disegnaPunti3d();
        } else {
          aggiorna(dt);
          el.tipo === 'ascii' ? disegnaAscii() : disegnaPunti();
        }
        disegnaPetali(dt);
      }
      pennello.fine();
      stat.ms = stat.ms * 0.9 + (performance.now() - t0) * 0.1;
      requestAnimationFrame(fotogramma);
    }

    /* ---------- verso la pagina ---------- */

    function mostra(nuovoTipo, nuovoModo) {
      if (el && !spegni) {
        spegni = t;
        // i vecchi fiori si disperdono mentre si spengono
        for (let i = 0; i < el.n; i++) {
          el.vx[i] += (Math.random() - 0.5) * 500;
          el.vy[i] += -Math.random() * 300 - 100;
        }
      }
      prossimo = { tipo: nuovoTipo || tipo, modo: nuovoModo || modo };
      if (!el) spegni = t - 1; // primo avvio: subito
    }

    function ridimensiona(nuoviMargini) {
      if (nuoviMargini) margini = nuoviMargini;
      misura();
      if (glifi) pennello.glifi(glifi);
      if (fonteDati) costruisci();
    }

    // forza: 1 col dito o tenendo premuto, meno col mouse che passa sopra
    function muoviDito(x, y, attivo, forza) {
      const ora = performance.now() / 1000;
      const dt = Math.max(0.008, ora - (dito.ultimo || ora));
      if (dito.attivo && attivo) {
        dito.vx = dito.vx * 0.5 + (x - dito.x) / dt * 0.5;
        dito.vy = dito.vy * 0.5 + (y - dito.y) / dt * 0.5;
      } else {
        dito.vx = dito.vy = 0;
      }
      dito.x = x; dito.y = y; dito.attivo = attivo; dito.ultimo = ora;
      dito.forza = forza == null ? 1 : forza;
      dito.vx = clamp(dito.vx, -1500, 1500); dito.vy = clamp(dito.vy, -1500, 1500);
    }

    // trascinando sui girasoli 3D il mazzo gira (dx, dy in pixel CSS)
    function ruota(dx, dy) {
      if (!el || !el.tre) return;
      const ora = performance.now() / 1000, dtt = Math.max(0.008, ora - (posa3.ultimo || ora));
      posa3.ultimo = ora;
      posa3.tiene = true;
      const di = dx * 0.011, db = dy * 0.007;
      posa3.imb += di;
      posa3.becc = clamp(posa3.becc + db, -0.7, 0.7);
      posa3.vi = posa3.vi * 0.5 + di / dtt * 0.5;
      posa3.vb = posa3.vb * 0.5 + db / dtt * 0.5;
    }

    // lasciato, torna di fronte dalla parte piu' corta, con lo slancio del lancio
    function lascia() {
      if (!posa3.tiene) return;
      posa3.tiene = false;
      posa3.lasciato = performance.now() / 1000;
      posa3.imb = Math.atan2(Math.sin(posa3.imb), Math.cos(posa3.imb));
      const fermo = performance.now() / 1000 - posa3.ultimo > 0.08;
      posa3.vi = fermo ? 0 : clamp(posa3.vi, -9, 9);
      posa3.vb = fermo ? 0 : clamp(posa3.vb, -5, 5);
    }

    // inclinazione tra -1 e 1 (giroscopio o mouse)
    function inclina(x, y) {
      incl.x = clamp(x, -1, 1);
      incl.y = clamp(y, -1, 1);
    }

    misura();
    if (opz.foto) caricaFoto();
    requestAnimationFrame(o => { tPrec = o / 1000; fotogramma(o); });

    return {
      mostra,
      ridimensiona,
      muoviDito,
      scoppio,
      inclina,
      ruota,
      lascia,
      // il mazzo che si vede adesso e' un modello 3D (il dito lo gira)
      get tre() { return !!(el && el.tre && !prossimo); },
      foto() { return { canvas: pennello.foto(), dpr }; },
      get tipo() { return prossimo ? prossimo.tipo : tipo; },
      get modo() { return prossimo ? prossimo.modo : modo; },
      get statistiche() {
        return { fps: stat.fps, ms: stat.ms, n: el ? el.n : 0, fibre: el && el.fibre ? el.fibre.n : 0, motore: pennello.nome, dpr, foto: !!(opz.foto && foto[tipo]), incl: [incl.mx, incl.my], tre: !!(el && el.tre) };
      },
    };
  }

  window.Resa = Resa;
})();
