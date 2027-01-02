// Il mondo attorno al veicolo: tessere di terreno a dettaglio variabile, strada, vegetazione. Si genera mentre si viaggia.
import * as T from 'three'; import { creaTerreno, BIOMI, PISTA, STRADA } from './terreno.js'; import { conFoschia, uni } from './cielo.js'; import { creaNatura, rumore } from './natura.js'; import { Solidi } from './ostacoli.js'
const v3 = a => new T.Vector3(...a), RADICE = 4096, PASSO = 1024, M4 = new T.Matrix4()
let trame   // le trame di rumore servono a tutti i mondi, si calcolano una volta sola

function matTerreno(B, uR, uRn, leggero) {
  const m = new T.MeshStandardMaterial({ roughness: 1 }); m.onBeforeCompile = s => {
    conFoschia(s); Object.assign(s.uniforms, { uR: { value: uR }, uRn: { value: uRn }, g1: { value: v3(B.grana) }, g2: { value: v3(B.grana2) }, r1: { value: v3(B.roccia) }, r2: { value: v3(B.roccia2) }, uCima: { value: v3(B.cima) }, uDati: { value: new T.Vector3(B.quota, B.strati, B.conifere + B.alberi * .6) }, uPista: { value: v3(B.pista) }, uFango: { value: v3(B.fangoColore) }, uFoglia: { value: v3(B.foglia) }, uNeve: { value: B === BIOMI.neve ? 1 : 0 } })
    s.vertexShader = 'attribute vec3 strada; varying vec3 vS; varying vec3 vP, vNw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = strada; vP = (modelMatrix * vec4(position, 1.)).xyz; vNw = normal;')
    s.fragmentShader = 'varying vec3 vS; varying vec3 vP, vNw; uniform sampler2D uR, uRn; uniform vec3 g1, g2, r1, r2, uCima, uDati, uPista, uFoglia, uFango; uniform float uNeve;\n' + s.fragmentShader.replace('#include <map_fragment>', `
     vec2 w_ = vP.xz; float di = length(vViewPosition), vic = 1. - smoothstep(25., 160., di), med = 1. - smoothstep(300., 1600., di); vec3 nw = normalize(vNw);
     vec4 a1 = texture2D(uR, w_ / 2.), a2 = texture2D(uR, w_ / 16.), a3 = texture2D(uR, w_ / 128.), a4 = texture2D(uR, w_ / 1024.);
     float ripido = 1. - nw.y, macchia = clamp(a3.r * .55 + a4.r * .35 + a2.a * .22 - .06, 0., 1.);
     vec3 c = mix(g1, g2, smoothstep(.30, .72, macchia)); c *= mix(1., .70 + .60 * a1.g, vic * (1. - uNeve * .75)) * mix(1., (.74 + .52 * a2.r) * (.80 + .40 * a2.a), med * (1. - uNeve * .75)); if(uNeve > .5) c *= mix(vec3(.86, .91, 1.), vec3(1.), smoothstep(.2, .7, a2.r));
     // roccia proiettata sui tre piani, con gli strati orizzontali degli altopiani
     vec3 pw = pow(abs(nw), vec3(4.)); pw /= pw.x + pw.y + pw.z; vec4 q = texture2D(uR, vP.zy / 16.) * pw.x + texture2D(uR, w_ / 16.) * pw.y + texture2D(uR, vP.xy / 16.) * pw.z, q0 = texture2D(uR, vP.zy / 4.) * pw.x + texture2D(uR, w_ / 4.) * pw.y + texture2D(uR, vP.xy / 4.) * pw.z;
     float st = texture2D(uR, vec2(vP.y / 46., .31 + a4.r * .06)).r * .6 + texture2D(uR, vec2(vP.y / 11., .73)).a * .4, ro = smoothstep(.13, .27, ripido + (q.r - .5) * .16 + (a3.a - .5) * .07);
     vec3 rc = mix(r1, r2, clamp(mix(q.b * .75 + a3.r * .35 - .1, smoothstep(.34, .66, st), uDati.y), 0., 1.)) * mix(1., .58 + .55 * q0.b + .25 * q.a, med);
     // bosco lontano, dove gli alberi non si disegnano piu'
     float bo = smoothstep(500., 1050., di) * smoothstep(.40, .62, a3.r * .5 + a4.a * .5) * (1. - smoothstep(.13, .24, ripido)) * clamp(uDati.z, 0., 1.) * .75; c = mix(c, mix(uFoglia * .75, c, uNeve * .45), bo);
     c = mix(c, rc, ro); float ci = smoothstep(uDati.x, uDati.x + 70., vP.y + (a3.r - .5) * 90.) * (1. - smoothstep(.22, .40, ripido + (q.r - .5) * .1)); c = mix(c, uCima, ci);
     // sterrato, ghiaia sul bordo e asfalto visto da lontano
     float pi = (1. - smoothstep(${(PISTA.mezza - .9).toFixed(1)}, ${(PISTA.mezza + .5).toFixed(1)}, vS.y + (a2.g - .5) * 1.3 + (a1.r - .5) * .6)) * smoothstep(4.6, 6.4, vS.x); float sol = 1. - smoothstep(.30, .72, abs(vS.y - 1.05) + (a2.a - .5) * .25); vec3 pc = uPista * (.74 + .42 * a1.g) * (.9 + .2 * a2.r); pc *= mix(1., uNeve > .5 ? .86 : .80, sol); pc *= 1. - .30 * smoothstep(.5, .75, a2.b) * a1.r; c = mix(c, pc, pi * (.80 + .20 * sol));
     // fango: scuro e lucido dove e' bagnato, acqua torbida nelle pozze
     float fan = clamp(vS.z, 0., 1.), ba = smoothstep(.08, .55, fan + (a2.r - .5) * .35 + (a1.g - .5) * .18) * smoothstep(4.6, 6.4, vS.x), acq = smoothstep(1.004, 1.045, vS.z); vec3 fc = uFango * (.62 + .80 * a1.g) * (.75 + .5 * a2.a); c = mix(c, fc, ba * .95); c = mix(c, uFango * 1.05, acq * .95);
     float gh = 1. - smoothstep(4.9, 6.9, vS.x + (a2.g - .5) * 1.8); c = mix(c, mix(mix(vec3(.23, .21, .185), g2, .35), vec3(.72, .76, .82), uNeve * .8) * (.62 + .76 * a1.g), gh * .92); c = mix(c, vec3(.062), 1. - smoothstep(4.1, 4.3, vS.x));
     diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.97, .82, ro); roughnessFactor = mix(roughnessFactor, .72, uNeve * (1. - ro) * .5); roughnessFactor = mix(roughnessFactor, mix(.70, .36, smoothstep(.35, .75, a2.r + (1. - a1.g) * .3)), ba); roughnessFactor = mix(roughnessFactor, .13, acq);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectSpecular *= mix(1., .55, max(acq, ba * .5));').replace('#include <normal_fragment_maps>', `{ vec4 p1 = texture2D(uRn, w_ / 2.) - .5, p2 = texture2D(uRn, w_ / 16.) - .5, px = texture2D(uRn, vP.zy / 16.) - .5, pz = texture2D(uRn, vP.xy / 16.) - .5; vec3 k = vec3(p1.r, 0., p1.g) * vic * mix(1.05, .35, uNeve) + vec3(p2.r + p2.b * .6, 0., p2.g + p2.a * .6) * med * mix(.8, .38, uNeve); vec3 kr = (vec3(0., px.a, px.b) * pw.x + vec3(pz.b, pz.a, 0.) * pw.z + vec3(p2.b, 0., p2.a) * pw.y) * 3.4 * med; k *= 1. + .9 * pi; vec3 n_ = normalize(nw + mix(k, kr, ro) * (1. - acq * .96)); normal = normalize((viewMatrix * vec4(n_, 0.)).xyz); }`)
    // telefono: meta' delle letture di trama, la differenza si nota solo sulle pareti di roccia
    if (leggero) { const f = s.fragmentShader, q = [['vec4 q = texture2D(uR, vP.zy / 16.) * pw.x + texture2D(uR, w_ / 16.) * pw.y + texture2D(uR, vP.xy / 16.) * pw.z, q0 = texture2D(uR, vP.zy / 4.) * pw.x + texture2D(uR, w_ / 4.) * pw.y + texture2D(uR, vP.xy / 4.) * pw.z;', 'vec4 q = mix(a2, texture2D(uR, vec2(vP.x + vP.z, vP.y) / 16.), 1. - pw.y), q0 = q;'], ["px = texture2D(uRn, vP.zy / 16.) - .5, pz = texture2D(uRn, vP.xy / 16.) - .5;", 'px = p2, pz = p2;']]; s.fragmentShader = q.reduce((x, [a, b]) => { if (!x.includes(a)) console.warn('Riduzione del terreno non applicata'); return x.replace(a, b) }, f) }
  }; return m
}
function matStrada(neve, uR, uRn) {
  const m = new T.MeshStandardMaterial({ roughness: .86, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.onBeforeCompile = s => {
    conFoschia(s); Object.assign(s.uniforms, { uR: { value: uR }, uRn: { value: uRn }, uNeve: { value: neve ? 1 : 0 } }); s.vertexShader = 'attribute vec2 corsia; varying vec2 vC; varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vC = corsia; vP = (modelMatrix * vec4(position, 1.)).xyz;')
    s.fragmentShader = 'varying vec2 vC; varying vec3 vP; uniform sampler2D uR, uRn; uniform float uNeve; float ne_, ri_;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 a1 = texture2D(uR, vP.xz / 1.), a2 = texture2D(uR, vP.xz / 16.), a3 = texture2D(uR, vP.xz / 128.), al = texture2D(uR, vec2(vC.x / 9., vC.y / 60.)); float di = length(vViewPosition), vic = 1. - smoothstep(12., 90., di), c = abs(vC.x), aa = fwidth(vC.x) * .8 + .004;
      vec3 k = vec3(.052, .052, .054) * (.80 + .45 * a3.r) * (.86 + .28 * a2.r) * mix(1., .52 + .96 * a1.g, vic); float ro = exp(-pow((abs(c - 1.9) - .78) / .30, 2.)); k *= 1. - .16 * ro; k *= 1. - .30 * exp(-pow((c - 1.9) / .22, 2.)) * smoothstep(.4, .7, al.r);
      float cr = smoothstep(.90, .97, a2.b) * smoothstep(.45, .7, a3.a); k *= 1. - .55 * cr * (1. - smoothstep(40., 120., di));
      float us = .55 + .45 * smoothstep(.28, .55, a2.r + a1.g * .35 - .1); float bor = 1. - smoothstep(.06, .06 + aa, abs(c - 3.86)); float tr = 1. - smoothstep(.06, .06 + aa, c); tr *= smoothstep(0., .1, mod(vC.y, 7.5)) * (1. - smoothstep(3., 3.1, mod(vC.y, 7.5))); ri_ = clamp(bor + tr, 0., 1.) * us; k = mix(k, vec3(.60, .60, .57), ri_);
      ne_ = uNeve * clamp(smoothstep(3.1, 4.3, c + (a2.r - .5) * 1.7) + .55 * smoothstep(.42, .75, al.r) * (1. - ro) * smoothstep(.3, .6, a2.r), 0., .95); k = mix(k, vec3(.72, .77, .84), ne_); diffuseColor.rgb = k;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.80 + .16 * a1.g, .55, ri_), .9, ne_) - .10 * smoothstep(.55, .8, a3.r);').replace('#include <normal_fragment_maps>', '{ vec4 p_ = texture2D(uRn, vP.xz) - .5; normal = normalize(normal + (viewMatrix * vec4(p_.r, 0., p_.g, 0.)).xyz * .85 * vic); }')
  }; return m
}

export class Mondo {
  constructor(R, seme, bioma, leggero, opz = {}) {
    this.T = creaTerreno(seme, bioma, opz); this.B = this.T.B; this.radice = new T.Group(); this.origine = new T.Vector2(0, 0); trame ||= rumore(); this.trame = trame; uni.uR.value = trame[0]; this.natura = creaNatura(R, this.B, bioma, trame)
    this.mTerra = matTerreno(this.B, ...trame, leggero); this.mStrada = matStrada(bioma === 'neve', ...trame); this.indici = new T.BufferAttribute(this.T.indici(), 1); this.indiciPista = new T.BufferAttribute(this.T.indiciSentiero(), 1); const I = [], M = this.T.TRATTO / 4 + 1; for (let j = 0; j < M - 1; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5) } this.indiciNastro = new T.BufferAttribute(new Uint16Array(I), 1)
    this.levati = new Set(); this.fissi = []; this.fuoco = null; this.pezzi = new Map(); this.chiesti = new Map(); this.volo = 0; this.id = 0; this.giro = 0; this.solidi = new Solidi(128); this.raggio = leggero ? 560 : 1150; this.sotto = leggero ? 72 : 125; this.dettaglio = leggero ? 1 : 1.3; this.presto = leggero ? [95, 125] : [215, 250];
    const n = Math.min(leggero ? 3 : 6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2)); this.operai = Array.from({ length: n }, () => { const w = new Worker(new URL('./operaio.js', import.meta.url), { type: 'module' }); w.carico = 0; w.lavori = new Map(); w.postMessage({ avvia: 1, seme, bioma, opz }); w.onmessage = ({ data }) => { const f = w.lavori.get(data.id); w.lavori.delete(data.id); w.carico--; if (!this.chiuso) { f(data.r); this.assegna() } }; w.onerror = e => { this.errore = e.message || 'errore in un operaio' }; return w })
  }
  chiedi(chiave, lavoro, peso, fatto) { const c = this.chiesti.get(chiave); if (c) { c.peso = peso; c.giro = this.giro; return } this.chiesti.set(chiave, { lavoro, peso, fatto, giro: this.giro, chiave }) }
  assegna() { for (;;) { const w = this.operai.reduce((a, b) => b.carico < a.carico ? b : a); if (w.carico >= 2) return; let m = null; for (const c of this.chiesti.values()) if (!c.via && (!m || c.peso < m.peso)) m = c; if (!m) return; m.via = true; const id = ++this.id; w.carico++; w.lavori.set(id, r => { this.chiesti.delete(m.chiave); m.fatto(r) }); w.postMessage({ id, ...m.lavoro }) } }
  posa(o, x, z) { o.userData.x = x; o.userData.z = z; o.position.set(x - this.origine.x, 0, z - this.origine.y); o.matrixAutoUpdate = false; o.updateMatrix(); o.updateMatrixWorld(true); this.radice.add(o) }
  geo(d, extra) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(d.p, 3)); g.setAttribute('normal', new T.BufferAttribute(d.n, 3)); g.setAttribute(extra, d.s ? new T.BufferAttribute(d.s, 3) : new T.BufferAttribute(d.uv, 2)); return g }

  tessera(x, z, lato, dist) {
    const k = 't' + lato + ':' + x + ':' + z, p = this.pezzi.get(k); if (p) { p.giro = this.giro; return p }
    this.chiedi(k, { tipo: 'tessera', x, z, lato }, dist * .5 + (lato === RADICE ? -9000 : 0), d => { const g = this.geo(d, 'strada'); g.setIndex(this.indici); g.boundingBox = new T.Box3(new T.Vector3(0, d.lo, 0), new T.Vector3(lato, d.hi, lato)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); const o = new T.Mesh(g, this.mTerra); o.visible = false; o.receiveShadow = true; o.castShadow = lato <= 256; this.posa(o, x, z); this.pezzi.set(k, { o, giro: this.giro, geo: g }) }); return null
  }
  scendi(x, z, lato, px, pz) {
    const dx = Math.max(x - px, 0, px - x - lato), dz = Math.max(z - pz, 0, pz - z - lato), F0 = this.fuoco, d = Math.min(Math.hypot(dx, dz), F0 ? 40 + Math.hypot(Math.max(x - F0[0], 0, F0[0] - x - lato), Math.max(z - F0[2], 0, F0[2] - z - lato)) : 1e9), io = this.tessera(x, z, lato, d); if (!io) return false
    if (lato > 64 && d < lato * this.dettaglio) { const h = lato / 2, F = [[x, z], [x + h, z], [x, z + h], [x + h, z + h]]; let ok = true; for (const [a, b] of F) if (!this.tessera(a, b, h, d)) ok = false; if (ok) { for (const [a, b] of F) this.scendi(a, b, h, px, pz); return true } }
    io.o.visible = true; return true
  }
  /** Una volta per fotogramma: decide cosa serve attorno a (px, pz). */
  aggiorna(px, pz) {
    this.giro++; const ox = Math.round(px / PASSO) * PASSO, oz = Math.round(pz / PASSO) * PASSO; if (Math.abs(px - this.origine.x) > PASSO * .8 || Math.abs(pz - this.origine.y) > PASSO * .8 || this.giro === 1) { this.origine.set(ox, oz); for (const o of this.radice.children) { o.position.set(o.userData.x - ox, 0, o.userData.z - oz); o.updateMatrix(); o.updateMatrixWorld(true) } }
    if (this.giro % 3 === 1 || !this.pronto) this.scegli(px, pz); return this.origine
  }
  scegli(px, pz) {
    for (const [k, p] of this.pezzi) if (k[0] === 't') p.o.visible = false
    let tutto = true; const rx = Math.floor(px / RADICE), rz = Math.floor(pz / RADICE); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!this.scendi((rx + i) * RADICE, (rz + j) * RADICE, RADICE, px, pz)) tutto = false
    const Q = this.T.TRATTO, kk = Math.round(pz / STRADA.passo); for (let k = kk - 1; k <= kk + 1; k++) for (let i = Math.floor(px / Q) - 12; i <= Math.floor(px / Q) + 12; i++) { const d = Math.hypot((i + .5) * Q - px, k * STRADA.passo - pz); if (d > 3000) continue; const n = 'n' + k + ':' + i, p = this.pezzi.get(n); if (p) { p.giro = this.giro; continue } if (d < 500) tutto = false; this.chiedi(n, { tipo: 'nastro', k, i }, d * .4, r => { const g = this.geo(r, 'corsia'); g.setIndex(this.indiciNastro); const o = new T.Mesh(g, this.mStrada); o.receiveShadow = true; o.renderOrder = 1; this.posa(o, i * Q, k * STRADA.passo); this.pezzi.set(n, { o, giro: this.giro, geo: g }) }) }
    // piste: mesh fitta fin dove il terreno sotto e' abbassato
    const { lungo } = this.T.SENTIERO, kp = Math.round((px - 640) / PISTA.passo); for (let k = kp - 1; k <= kp + 1; k++) for (let i = Math.floor(pz / lungo) - 7; i <= Math.floor(pz / lungo) + 7; i++) { const zc = (i + .5) * lungo, d = Math.hypot(this.T.assePista(k, zc) - px, zc - pz), n = 'p' + k + ':' + i, p = this.pezzi.get(n); if (p) { p.giro = this.giro; p.o.visible = d < 460; continue } if (d > 430) continue; if (d < 200) tutto = false; this.chiedi(n, { tipo: 'sentiero', k, i }, d * .35, r => { const g = this.geo(r, 'strada'); g.setIndex(this.indiciPista); g.boundingBox = new T.Box3(new T.Vector3(-90, r.lo, -4), new T.Vector3(90, r.hi, lungo + 4)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); const o = new T.Mesh(g, this.mTerra); o.receiveShadow = o.castShadow = true; this.posa(o, r.x0, r.z0); this.pezzi.set(n, { o, giro: this.giro, geo: g }) }) }
    tutto = this.celle('b', 128, this.raggio, px, pz) && tutto; tutto = this.celle('s', 32, this.sotto, px, pz) && tutto
    for (const [k, c] of this.chiesti) if (!c.via && c.giro < this.giro - 6) this.chiesti.delete(k)
    if (this.pezzi.size > 900) for (const [k, p] of this.pezzi) if (p.giro < this.giro - 500) this.togli(k, p)
    // alla partenza bastano le tessere vicine gia' al dettaglio pieno
    if (!this.pronto) { this.pronto = tutto && this.pezzi.has('t64:' + Math.floor(px / 64) * 64 + ':' + Math.floor(pz / 64) * 64) && !this.chiesti.size; const f = this.pezzi.size; this.avanzamento = this.pronto ? 1 : f / (f + this.chiesti.size + 8) } this.assegna()
  }
  celle(t, lato, raggio, px, pz) {
    let ok = true; const ci = Math.floor(px / lato), cj = Math.floor(pz / lato), n = Math.ceil(raggio / lato); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const I = ci + i, J = cj + j, d = Math.hypot((I + .5) * lato - px, (J + .5) * lato - pz); if (d > raggio + lato * .5) continue; const k = t + I + ':' + J, p = this.pezzi.get(k); if (p) { p.giro = this.giro; if (p.vicino !== undefined) { const F0 = this.fuoco, v = (F0 ? Math.min(d, Math.hypot((I + .5) * lato - F0[0], (J + .5) * lato - F0[2]) + 60) : d) < (p.vicino ? this.presto[1] : this.presto[0]); if (v !== p.vicino) { p.vicino = v; for (const m of p.o.children) m.visible = m.userData.lod === undefined || m.userData.lod === (v ? 0 : 1) } } p.o.visible = true; continue }
      if (d < 260) ok = false; this.chiedi(k, { tipo: t === 'b' ? 'boschi' : 'sottobosco', i: I, j: J }, d + (t === 'b' ? 40 : 0), r => this.semina(k, t, I, J, lato, r, d))
    }
    for (const [k, p] of this.pezzi) if (k[0] === t && p.giro !== this.giro) p.o.visible = false; return ok
  }
  semina(k, t, I, J, lato, r, d) {
    const g = new T.Group(), libera = [], vicino = d < this.presto[0]; let lo = 1e9, hi = -1e9
    if (this.levati.size && r.ostacoli) { r.ostacoli = r.ostacoli.filter(o => !this.levati.has(o.x.toFixed(1) + ':' + o.z.toFixed(1))); for (const ty in r.liste) { const m = r.liste[ty].m; for (let i = 0; i < m.length; i += 16) if (this.levati.has((m[i + 12] + I * lato).toFixed(1) + ':' + (m[i + 14] + J * lato).toFixed(1))) m.fill(0, i, i + 11) } }
    for (const ty in r.liste) { const { m, c } = r.liste[ty], F = this.natura.forme[ty], im = new T.InstancedBufferAttribute(m, 16), ic = new T.InstancedBufferAttribute(c, 3), n = m.length / 16; let a = 1e9, b = -1e9; for (let i = 0; i < n; i++) { a = Math.min(a, m[i * 16 + 13]); b = Math.max(b, m[i * 16 + 13]) } const sf = new T.Sphere(new T.Vector3(lato / 2, (a + b) / 2 + 4, lato / 2), Math.hypot(lato * .71, (b - a) / 2 + 9) + 4)
      const metti = (L, lod) => { for (const [geo, mat] of L) { const o = new T.InstancedMesh(geo, mat, 0); o.instanceMatrix = im; o.instanceColor = ic; o.count = n; o.boundingSphere = sf; o.castShadow = ty < 3 || ty == 4 || ty == 5 || ty == 8; o.receiveShadow = true; o.userData.lod = lod; o.userData.tipo = +ty; o.visible = lod === undefined || lod === (vicino ? 0 : 1); o.matrixAutoUpdate = false; g.add(o); libera.push(o) } }
      if (F.lontano) { metti(F.parti, 0); metti(F.lontano, 1) } else metti(F.parti) }
    this.posa(g, I * lato, J * lato); g.traverse(o => o.updateMatrixWorld()); if (r.ostacoli) this.solidi.metti(I, J, r.ostacoli); this.pezzi.set(k, { o: g, giro: this.giro, vicino: t === 'b' ? vicino : undefined, libera, cella: I + ':' + J })
  }
  togli(k, p) { this.radice.remove(p.o); p.geo?.dispose(); p.libera?.forEach(o => o.dispose()); if (k[0] === 'b') this.solidi.togli(p.cella); this.pezzi.delete(k) }
  /** Alberi, massi e tronchi attorno a un punto, come solidi. */
  ostacoli(x, z, r) { const L = this.solidi.vicini(x, z, r); for (const o of this.fissi) if (Math.hypot(o.x - x, o.z - z) < r + o.r) L.push(o); return L }
  /** Toglie dal mondo un albero, un masso o un tronco. Rende la sua forma, cosi' chi lo abbatte puo' farlo cadere. Non ricresce. */
  abbatti(o) {
    const l = this.solidi.lato, i = Math.floor(o.x / l), j = Math.floor(o.z / l), p = this.pezzi.get('b' + i + ':' + j); this.levaSolido(o); if (o.caduto) return { parti: [] }; if (!p) return null; this.levati.add(o.x.toFixed(1) + ':' + o.z.toFixed(1)); let r = null
    for (const m of p.o.children) { if (m.userData.tipo !== o.tipo) continue; if (!r) { const a = m.instanceMatrix.array; for (let k = 0; k < a.length; k += 16) if (Math.abs(a[k + 12] + i * l - o.x) < .06 && Math.abs(a[k + 14] + j * l - o.z) < .06 && a[k + 5]) { r = { m4: new T.Matrix4().fromArray(a, k), colore: [...m.instanceColor.array.slice(k / 16 * 3, k / 16 * 3 + 3)], parti: this.natura.forme[o.tipo].parti }; a.fill(0, k, k + 11); break } if (!r) return null } m.instanceMatrix.needsUpdate = true }
    return r
  }
  levaSolido(o) { const l = this.solidi.lato, L = this.solidi.celle.get(Math.floor(o.x / l) + ':' + Math.floor(o.z / l)), k = L ? L.indexOf(o) : -1; if (k >= 0) L.splice(k, 1) }
  aggiungi(o) { const l = this.solidi.lato, k = Math.floor(o.x / l) + ':' + Math.floor(o.z / l), L = this.solidi.celle.get(k); L ? L.push(o) : this.solidi.celle.set(k, [o]) }
  chiudi() { this.chiuso = true; this.operai.forEach(w => w.terminate()); for (const [k, p] of this.pezzi) this.togli(k, p); this.natura.libera(); this.mTerra.dispose(); this.mStrada.dispose() }
}
