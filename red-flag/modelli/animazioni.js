// Animazioni nella pagina del veicolo: il mezzo sta su un banco prova, il suolo gli scorre sotto e ogni pezzo si muove come nella prova di guida.
// I comandi arrivano da scene.js oppure dai cursori. Quando tutto e' tornato a posto il modello di partenza riprende il suo posto.
import * as T from 'three'; import { smonta } from './guida/guida.js'; import { Aerodinamica } from './guida/aerodinamica.js'; import { Portellone } from './guida/portellone.js'; import { Ponte } from './guida/ponte.js'; import { Fiamme } from './guida/effetti.js'; import { Vampa } from './guida/esplosioni.js'; import { Servo, minimo, armamento, GRADO } from './guida/balistica.js'; import { datiCompleti } from './guida/fisica.js'; import { RIPOSO, SCATTO, FRENA } from './scene.js'
const lim = T.MathUtils.clamp, Y = new T.Vector3(0, 1, 0), DUE = 2 * Math.PI, liscio = (t, a = 0, b = 1) => { t = lim((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }, quinta = t => { t = lim(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10) }
const A = new T.Matrix4(), B = new T.Matrix4(), attorno = (m, p, asse, a) => m.multiply(B.makeTranslation(...p)).multiply(B.makeRotationAxis(asse, a)).multiply(B.makeTranslation(-p[0], -p[1], -p[2]))
const CAMPATA = .80, SPESSORE = .15     // come in ponte.js: quota della corsa in cui le campate si aprono, e spessore del ponte a terra

/** Le parti mobili con due aggiunte: K porta dalla posa modellata a quella di marcia, e da fermi si muove qualcosa solo se la scena lo chiede. */
class Parti extends Aerodinamica {
  constructor(parti, soglie) { super(parti.map(p => ({ ...p, base: [...p.base] })), soglie); this.basi = parti.map(p => p.base); this.K = 0; this.fermo = this.decolla = 0 }
  meta(...a) { const m = super.meta(...a); if (!this.fermo) m.sosta = 0; if (!this.decolla) m.volo = 0; return m }
  valore(k) { return super.valore(k) * (this.K ?? 0) }
  posa() { if (this.basi) this.parti.forEach((p, i) => { for (let j = 0; j < 4; j++) p.base[j] = this.basi[i][j] * this.K }); super.posa() }
}

/** Fiamme e vampe sono fatte per sommarsi a un fondo scuro. Sul fondo chiaro della pagina sbiancherebbero: qui coprono quello che hanno dietro in proporzione a quanto brillano. */
function suChiaro(m) { m.fragmentShader = m.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)) * 1.5, 0., 1.);\n#include <colorspace_fragment>'); m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.toneMapped = false; m.needsUpdate = true }

/** Il suolo del banco: una quadrettatura che scorre, sfuma lontano e si confonde quando va troppo veloce per l'occhio. */
function suolo() {
  const u = { uP: { value: new T.Vector3() }, uV: { value: new T.Vector2() }, uS: { value: 0 }, uB: { value: 0 }, uO: { value: new T.Vector4(1, 1, 0, 0) }, uA: { value: 0 } }
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: 'uniform float uS, uB; uniform vec4 uO; varying vec2 vL; void main(){ vL = position.xz; vec3 p = position; float s = uS + p.x; p.y += uB * (1. - smoothstep(7., 11., length(vL))) * (.62 * sin(s * uO.x + p.z * .55) + .38 * sin(s * uO.y - p.z * .9)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: `uniform vec3 uP; uniform vec2 uV; uniform float uA; varying vec2 vL;
 float riga(float x, float v, float passo) { float d = abs(fract(x / passo + .5) - .5) * passo, w = fwidth(x), sp = max(.011, w * .6); float k = clamp(v / passo, 0., 1.); return mix(1. - smoothstep(sp, sp + w * 1.2, d), .05, smoothstep(.12, .42, k)); }
 void main(){ float c = cos(uP.z), s = sin(uP.z); vec2 q = vec2(uP.x + c * vL.x + s * vL.y, uP.y - s * vL.x + c * vL.y); float g = max(riga(q.x, uV.x, 1.), riga(q.y, uV.y, 1.)) * .34; g = max(g, max(riga(q.x, uV.x, 5.), riga(q.y, uV.y, 5.)) * .62); gl_FragColor = vec4(.0123, .0137, .0116, g * uA * (1. - smoothstep(5.5, 11.8, length(vL))));
#include <colorspace_fragment>
 }` })
  const o = new T.Mesh(new T.PlaneGeometry(24, 24, 120, 120).rotateX(-Math.PI / 2).translate(0, .004, 0), m); o.renderOrder = 1; o.frustumCulled = false; return { o, u, chiudi() { o.geometry.dispose(); m.dispose() } }
}

export class Animazioni {
  /** gruppo e' il modello della pagina, G guida.json, bin le etichette dei vertici (null nella versione da telefono), rilievo il pavimento fermo. */
  constructor({ S, gruppo, G, bin, materiale, rilievo, leggero, mat }) {
    Object.assign(this, { S, gruppo, G, rilievo }); const P = this.P = smonta(gruppo, G, bin, materiale), D = this.D = datiCompleti(G); P.auto.matrixAutoUpdate = P.corpo.matrixAutoUpdate = false; this.mesh = []; this.sagome = []; const ombre = new Map(gruppo.children.map(o => [o.name, o.castShadow]))
    P.auto.traverse(o => { if (!o.isMesh) return; if (o.userData.gruppo) { if (!leggero) o.castShadow = ombre.get(o.name) ?? o.castShadow; this.mesh.push(o) } else this.sagome.push(o) })
    this.aero = new Parti(G.aero || [], D.aero); this.portelli = Object.entries(P.chiusi).map(([k, g]) => new Portellone(g, G.chiudi[k])); if (G.ponte) this.ponte = new Ponte({}, G.ponte, P.campate.a, P.campate.b)
    // misure per il molleggio: la scocca e' appesa a tre molle, una in alto e in basso, una per il beccheggio e una per il rollio
    const xs = G.ruote.map(r => r.centro[0]), zs = G.ruote.map(r => Math.abs(r.centro[2])), fisse = G.ruote.filter(r => !r.sterza).map(r => r.centro[0]); this.cx = xs.reduce((a, b) => a + b, 0) / xs.length; this.mezzo = Math.max(1, (Math.max(...xs) - Math.min(...xs)) / 2); this.lato = Math.max(...zs); this.xf = fisse.length ? fisse.reduce((a, b) => a + b, 0) / fisse.length : this.cx; this.interasse = Math.max(1.5, G.snodo ? this.mezzo : Math.max(...xs) - this.xf || 2.8)
    this.om = DUE * D.molle; this.onda = [DUE / (2.7 * this.mezzo), DUE / (1.24 * this.mezzo)]; this.alta = Math.min(.17, D.escursione * .62); this.ruote = G.ruote.map(r => ({ ...r, d: 0, giro: 0, st: 0, su: D.escursione, giu: D.escursione * 1.3 })); this.finti = { ruote: this.ruote, piste: [{ giro: 0 }, { giro: 0 }] }
    const rr = G.ruote.at(-1).raggio, W = G.semilarghezza, sc = G.scarichi?.length ? G.scarichi : [[G.fondo[0][0] + .05, rr + .06, -W * .42], [G.fondo[0][0] + .05, rr + .06, W * .42]]; this.fiamme = new Fiamme(sc, lim(W, .95, 1.6)); this.fiamme.o.remove(this.fiamme.l); suChiaro(this.fiamme.m); P.corpo.add(this.fiamme.o)     // senza la loro luce: cambierebbe il numero di lampade e con quello tutti i materiali
    if (P.torre) this.armata(); this.suolo = suolo(); this.stop = ['claude', 'comfy'].flatMap(s => Object.values(mat[s] || {})).filter((m, i, L) => /LedRosso/.test(m.userData.id || '') && m.userData.acceso && L.indexOf(m) === i)
    Object.assign(this, { K: 0, v: 0, st: 0, acc: 0, h: [0, 0], p: [0, 0], r: [0, 0], strada: 0, buche: 0, moto: 0, rampa: 1, kp: 0, nitro: 0, freno: 0, com: { ...RIPOSO }, esce: false, finita: false }); gruppo.visible = false; S.add(P.auto, this.suolo.o); this.posa(0)
  }
  armata() {
    const t = this.G.torretta, mo = this.D.armi?.torretta || {}, arma = this.arma = armamento(this.D.armi).cannone, [bx, by, bz] = t.alzo.dir, vg = mo.giro ?? 1.25, va = mo.alza ?? .85; this.az0 = Math.atan2(-bz, bx); this.al0 = Math.asin(by); this.gira = new Servo(0, vg, vg * 2.72); this.alza = new Servo(this.riposo = arma.arco ? this.al0 : 1.5 * GRADO, va, va * 3.76); this.asse = new T.Vector3(Math.sin(this.az0), 0, Math.cos(this.az0)); this.corsa = arma.corsa || .10; this.rin = [0, 0]; this.rv = [0, 0]; this.scatto = 0; this.tocca = 0; this.nc = 0
    if (!arma.arco) { this.bocche = (t.bocche || [t.bocca]).map(b => { const v = new Vampa(arma.vampa || 1); suChiaro(v.m); const h = new T.Group(); h.position.set(...b.punto); h.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(...b.dir)); h.add(v.o); this.P.torre.canna.add(h); return v }) }
  }
  /** Comandi del momento. Chi guarda da dentro non deve vedere ballare l'abitacolo. */
  passo(dt, com, dentro) {
    const I = this.com = this.esce ? RIPOSO : { ...RIPOSO, ...com }, G = this.G; this.K = lim(this.K + (this.esce ? this.quieto() ? -dt / .9 : 0 : dt / .9), 0, 1); if (this.esce && this.K <= 0) { this.finita = true; return }
    const prima = this.v, meta = I.v / 3.6; this.v += lim(meta - this.v, -FRENA * dt, SCATTO * dt); if (dt > 0) this.acc += (lim((this.v - prima) / dt, -9, 9) * (I.freno ? 1 : .65) - this.acc) * Math.min(1, dt * 9); this.freno = I.freno; this.nitro += lim(I.nitro - this.nitro, -6 * dt, 9 * dt); this.buche += lim(I.buche - this.buche, -dt, dt)
    const v = this.v, tetto = G.cingoli ? 1 : Math.min(G.snodo ? (this.D.snodo?.piega ?? 38) * GRADO * .92 : .56, Math.atan(6.2 * this.interasse / Math.max(1, v * v))); this.st += lim(I.sterzo * tetto - this.st, -1.15 * dt, 1.15 * dt)
    const gira = G.cingoli ? this.st * lim(1 - v / 20, .25, 1) * .62 : v * Math.tan(this.st) / this.interasse; this.strada += v * dt
    // il suolo: posa del veicolo sul piano, e quanto si sposta in un fotogramma lungo i due versi delle righe
    const u = this.suolo.u, q = u.uP.value; q.z += gira * dt; const dx = Math.cos(q.z) * v * dt, dz = -Math.sin(q.z) * v * dt; q.x = (q.x + dx) % 5000; q.y = (q.y + dz) % 5000; u.uV.value.set(Math.abs(dx), Math.abs(dz)); u.uS.value = this.strada % 1e5; u.uB.value = this.alta * this.buche; u.uO.value.set(...this.onda, 0, 0); this.moto += ((v > .2 || Math.abs(gira) > .02 ? 1 : 0) - this.moto) * Math.min(1, dt * 3.5)
    // ruote e cingoli
    const gobba = (x, z) => { const s = this.strada + x; return this.alta * this.buche * (.62 * Math.sin(s * this.onda[0] + z * .55) + .38 * Math.sin(s * this.onda[1] - z * .9)) }
    for (const r of this.ruote) { const z = r.centro[2], w = G.cingoli ? v + gira * Math.sign(z) * (G.cingoli.mezzeria || this.lato) : v * (1 + Math.tan(G.snodo ? 0 : this.st) / this.interasse * z); r.g = gobba(r.centro[0], z); r.giro += w * dt / r.raggio; r.st = !r.sterza || Math.abs(this.st) < 1e-4 ? 0 : Math.atan((r.centro[0] - this.xf) / (this.interasse / Math.tan(this.st) + z)) }
    if (G.cingoli) this.finti.piste.forEach((p, j) => { p.giro += (v + gira * (j ? 1 : -1) * (G.cingoli.mezzeria || this.lato)) * dt })
    // scocca
    let h = 0, p = 0, r = 0, n = this.ruote.length, sx = 0, sz = 0; for (const k of this.ruote) { const x = k.centro[0] - this.cx, z = k.centro[2]; h += k.g / n; p += k.g * x; r -= k.g * z; sx += x * x; sz += z * z } p /= sx || 1; r /= sz || 1; const o2 = this.om ** 2, alto = this.D.baricentro
    p += this.acc * alto / (o2 * this.mezzo ** 2 * 1.3) + (this.nitro > .3 ? .004 : 0); r += v * gira * alto / (o2 * this.lato ** 2) * .38; for (let i = 0; i < 4; i++) for (const [s, m] of [[this.h, h], [this.p, lim(p, -.09, .09)], [this.r, lim(r, -.10, .10)]]) { const e = dt / 4; s[1] += (o2 * (m - s[0]) - 2 * .42 * this.om * s[1]) * e; s[0] += s[1] * e }
    // parti mobili, rampa, ponte e torretta
    this.aero.K = liscio(this.K); this.aero.fermo = I.fermo; this.aero.decolla = I.volo; this.aero.passo(dt, v, I.freno, I.nitro, { sterrato: I.sterrato, fango: I.fango, notte: I.notte, neve: I.neve, gas: I.gas, salita: I.salita, sterzo: G.cingoli ? I.sterzo : this.st / .34, mira: I.mira })
    this.rampa += lim((I.rampa ? 0 : 1) - this.rampa, -dt / 2.1, dt / 2.1); this.kp += lim((I.ponte ? 1 : 0) - this.kp, -dt / 11, dt / 11); if (this.P.torre) this.mira(dt, I); this.fiamme.passo(dt, this.nitro); for (const m of this.stop) this.rosso(m, I.freno > .05 ? 4 : 1); this.posa(dentro ? 0 : 1)
  }
  rosso(m, k) { m.color.copy(this.fari === false && k < 2 ? m.userData.spento : m.userData.acceso).multiplyScalar(k) }
  mira(dt, I) {
    const t = this.G.torretta, arco = this.arma.arco, az = lim(I.torre, -180, 180) * GRADO, giu = minimo(t.alzo_min, this.gira.a, -10 * GRADO), al = I.torre || I.alzo ? I.alzo * GRADO : this.riposo; this.gira.passo(dt, az, true); this.alza.passo(dt, Math.max(al, giu)); if (this.alza.a < giu) { this.alza.a = giu; this.alza.w = Math.max(0, this.alza.w) }
    this.tocca -= dt; if (I.spara && !arco && this.tocca <= 0 && Math.abs(this.gira.w) < .02) { const c = this.arma, b = this.nc++ % this.bocche.length; this.tocca = Math.max(1 / c.cadenza, .1); this.bocche[b].accendi(); this.rv[b === 1 && this.P.torre.canna2?.children.length ? 1 : 0] = 5.2 * Math.sqrt(this.corsa / .1); this.scatto = 1; if (c.raggio > 3) this.p[1] += .055 * Math.cos(this.gira.a) }
    for (const j of [0, 1]) for (let i = 0; i < 8; i++) { const e = dt / 8; this.rv[j] += (-1500 * .1 / this.corsa * this.rin[j] - 58 * Math.sqrt(.1 / this.corsa) * this.rv[j]) * e; this.rin[j] = lim(this.rin[j] + this.rv[j] * e, 0, this.corsa) } this.scatto *= Math.exp(-dt * 13); this.bocche?.forEach(v => v.passo(dt))
  }
  /** Prima di riprendere la posa modellata si aspetta che il mezzo sia fermo e che ponte, drone e rampa siano rientrati. */
  quieto() { const c = this.aero.c; return this.v < .05 && this.kp <= 0 && c.volo < .05 && Math.abs(this.st) < .02 }
  posa(balla) {
    const { P, G } = this, k = liscio(this.K), alza = (this.aero.c.sterrato || 0) * (this.D.assetto || 0) * k, h = this.h[0] * balla * k, p = this.p[0] * balla * k, r = this.r[0] * balla * k, met = G.snodo ? this.st * k : 0
    const M = P.auto.matrix.makeTranslation(this.cx, h + alza, 0).multiply(B.makeRotationZ(p)).multiply(B.makeRotationX(r)).multiply(B.makeTranslation(-this.cx, 0, 0)); if (met) attorno(M, G.snodo.punto, Y, met / 2); P.auto.matrixWorldNeedsUpdate = true
    if (G.snodo) { attorno(P.coda.matrix.identity(), G.snodo.punto, Y, -met); P.coda.matrixWorldNeedsUpdate = true; P.elastico?.passo(P.coda.matrix) }
    this.ruote.forEach((w, i) => {
      const c = w.centro, d = lim((w.g || 0) * k - h - (c[0] - this.cx) * p + c[2] * r, -w.giu, w.su); w.d = d; const st = w.sterzo0 * (1 - k) + w.st * k, g = k < 1 ? (w.giro - DUE * Math.round(w.giro / DUE)) * k : w.giro % DUE, q = P.ruote[i]; A.makeTranslation(c[0], c[1] + d - alza, c[2]).multiply(B.makeRotationY(st))
      q.sterza.matrix.copy(A).multiply(B.makeRotationY(-w.sterzo0)).multiply(B.makeTranslation(-c[0], -c[1], -c[2])); q.gira.matrix.copy(A).multiply(B.makeRotationZ(-g)).multiply(B.makeRotationY(-w.sterzo0)).multiply(B.makeTranslation(-c[0], -c[1], -c[2])); q.sterza.matrixWorldNeedsUpdate = q.gira.matrixWorldNeedsUpdate = true
    })
    if (P.cingoli) { const L = this.finti.piste, pa = G.cingoli.passo; if (k < 1) for (const s of L) s.giro = pa * Math.round(s.giro / pa) + (s.giro - pa * Math.round(s.giro / pa)) * k; P.cingoli.passo(this.finti) }
    if (G.volante) { const c = G.volante.centro; P.volante.matrix.makeTranslation(...c).multiply(B.makeRotationAxis(new T.Vector3(...G.volante.asse), -(G.cingoli ? this.st * .5 : this.st) * k * (this.D.volante ?? 7.5))).multiply(B.makeTranslation(-c[0], -c[1], -c[2])); P.volante.matrixWorldNeedsUpdate = true }
    P.aero.forEach((g, i) => { g.matrix.fromArray(this.aero.M[i]); g.matrixWorldNeedsUpdate = true }); for (const q of this.portelli) { q.s = this.rampa * k; q.posa() }
    if (this.ponte) { const s = quinta((this.kp - CAMPATA) / (1 - CAMPATA)), [a, b] = this.ponte.forbice(Math.PI * quinta(this.kp / CAMPATA)), giu = (SPESSORE - this.ponte.piano - h) * s; for (const [o, m] of [[P.campate.a, a], [P.campate.b, b]]) { o.matrix.makeTranslation(0, giu, 0).multiply(m); o.matrixWorldNeedsUpdate = true } }
    if (P.torre) { const t = G.torretta, Q = P.torre, g = attorno(Q.gira.matrix.identity(), t.perno.punto, Y, (this.gira.a - this.az0) * k); attorno(Q.culla.matrix.copy(g), t.alzo.punto, this.asse, (this.alza.a - this.al0) * k + this.scatto * .010); for (const [o, x] of [[Q.canna, this.rin[0]], [Q.canna2, this.rin[1]]]) o.matrix.copy(Q.culla.matrix).multiply(B.makeTranslation(...t.alzo.dir.map(v => -v * x))); Q.testa.matrix.copy(g); for (const n in Q) Q[n].matrixWorldNeedsUpdate = true }
  }
  /** Mostra il banco o il pavimento fermo. mondo e' vero quando attorno c'e' il paesaggio. */
  scena(mondo) { const a = this.moto * liscio(this.K); this.suolo.o.visible = !mondo && a > .01; this.suolo.u.uA.value = a; this.rilievo.children.forEach(o => { if (o.isLineSegments) { o.material.userData.o ??= o.material.opacity; o.material.opacity = o.material.userData.o * (1 - a) } }) }
  /** Le linee della topologia divise come il modello: ogni vertice cerca la sua parte per posizione. Quelle delle maglie restano fuori, perche' le maglie sono copie di una sola. */
  lineeDi(fisse) {
    if (this.fili) return this.fili; const chiave = (x, y, z) => (Math.round(x * 4000) + 65536) * 17179869184 + (Math.round(y * 4000) + 65536) * 131072 + Math.round(z * 4000) + 65536, dove = {}, capi = [], v = new T.Vector3(); this.P.auto.updateMatrixWorld(true)
    for (const o of this.mesh) { if (o.isInstancedMesh) continue; const k = o.userData.gruppo, c = o.parent, m = dove[k] ||= new Map(); if (c === this.P.corpo && !this.G.cingoli) continue; let i = capi.indexOf(c); if (i < 0) i = capi.push(c) - 1; const p = o.geometry.attributes.position; for (const j of o.geometry.index.array) { v.fromBufferAttribute(p, j); m.set(chiave(v.x, v.y, v.z), i) } }
    this.fili = []; for (const [k, l] of Object.entries(fisse)) {
      const p = l.geometry.attributes.position, I = l.geometry.index.array, m = dove[k] || new Map(), perde = !!this.G.cingoli && k === 'ruote', e = new Int16Array(p.count).fill(-2), di = i => { if (e[i] === -2) e[i] = m.get(chiave(p.getX(i), p.getY(i), p.getZ(i))) ?? -1; return e[i] }, per = new Map()
      for (let i = 0; i < I.length; i += 2) { const q = Math.max(di(I[i]), di(I[i + 1])); if (q < 0 && perde) continue; let a = per.get(q); if (!a) per.set(q, a = []); a.push(I[i], I[i + 1]) }
      for (const [q, a] of per) { const g = new T.BufferGeometry(); g.setAttribute('position', p); g.setIndex(new T.BufferAttribute(new Uint32Array(a), 1)); const o = new T.LineSegments(g, l.material); o.userData.parte = k; o.renderOrder = 3; o.frustumCulled = false; (q < 0 ? this.P.corpo : capi[q]).add(o); this.fili.push(o) }
    } return this.fili
  }
  chiudi() {
    this.moto = 0; this.scena(true); this.S.remove(this.P.auto, this.suolo.o); this.fili?.forEach(o => { o.removeFromParent(); o.geometry.deleteAttribute('position'); o.geometry.dispose() }); this.fiamme.chiudi(); this.bocche?.forEach(v => v.chiudi()); this.suolo.chiudi(); this.P.libera(); for (const m of this.stop) this.rosso(m, 1); this.gruppo.visible = true
  }
}
