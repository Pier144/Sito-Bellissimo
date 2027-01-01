// Voce del motore, campione per campione. Classe pura: la usano il processore audio della pagina e le prove.
// Termico: a ogni scoppio un impulso di scarico (apertura della valvola, poi la spinta del pistone) entra nella tubazione della sua bancata; le due bancate
// si uniscono in un tubo comune e nel silenziatore. Sotto carico il gas e' turbolento e il rumore segue gli impulsi, in rilascio la combustione si spegne,
// resta il soffio dell'aria e, nei motori aperti, partono gli scoppiettii. Aspirazione, punterie, battito diesel e turbina escono su un secondo canale,
// cosi' chi mescola puo' cambiare prospettiva: dietro si sente lo scarico, davanti e dentro il motore.
// Elettrico: ordini del rotore, denti del riduttore e bande dell'inverter. Fonti in CLAUDE.md, sezione Audio.
const pari = (n, b = 2) => Array.from({ length: n }, (_, i) => [i / n, i % b])
// V8 a croce: ordine 1-5-4-8-6-3-7-2, i cilindri da 5 a 8 stanno sulla seconda bancata, quindi ogni lato scoppia a intervalli irregolari
const V8 = [1, 5, 4, 8, 6, 3, 7, 2].map((c, i) => [i / 8, c > 4 ? 1 : 0])
export const VOCI = {
  v12: { tipo: 'termico', cilindri: 12, scoppi: pari(12), minimo: 950, massimo: 8700, rapporti: [.24, .37, .50, .64, .79, .93, 1.07], sale: .0030, cade: .021, spinta: .16, tubi: [.00062, .00094], comune: .0037, ritorno: .46, ritorno2: .34, sbilancia: .55, cupo: 9500, irregolare: .05, turbolenza: .85, soffio: .10, aspira: [.55, 410, 1.6], punterie: [.10, 5200], scoppiettii: 1, spinge: 2.1, volume: 1.0 },
  v8: { tipo: 'termico', cilindri: 8, scoppi: V8, minimo: 720, massimo: 6800, rapporti: [.26, .42, .60, .80, 1.05], sale: .006, cade: .042, spinta: .30, tubi: [.0021, .0034], comune: .0058, sbilancia: .62, ritorno: .58, ritorno2: .40, cupo: 5200, irregolare: .09, turbolenza: .7, soffio: .10, aspira: [.42, 230, 1.4], punterie: [.10, 4200], scoppiettii: .8, spinge: 2.0, volume: .8 },
  diesel: { tipo: 'termico', cilindri: 6, scoppi: pari(6, 1), minimo: 640, massimo: 2350, rapporti: [.13, .22, .35, .53, .76, 1.05], sale: .007, cade: .040, spinta: .42, tubi: [.0046, .0046], comune: .0088, ritorno: .50, ritorno2: .42, cupo: 2700, irregolare: .07, turbolenza: .8, soffio: .12, aspira: [.30, 150, 1.2], punterie: [.10, 2600], batte: .55, turbina: { f: [1700, 5200], volume: .055, ritardo: .55, sfiato: .5 }, spinge: 1.8, volume: .85 },
  // dodici cilindri lenti e grossi: un carro. La turbina si sente quasi quanto lo scarico
  diesel_v12: { tipo: 'termico', cilindri: 12, scoppi: pari(12), minimo: 560, massimo: 2600, rapporti: [.16, .27, .41, .60, .80, 1.05], sale: .006, cade: .034, spinta: .50, tubi: [.0063, .0071], comune: .0127, sbilancia: .72, ritorno: .56, ritorno2: .48, cupo: 2300, irregolare: .10, turbolenza: 1.0, soffio: .16, aspira: [.34, 96, 1.3], punterie: [.10, 1900], batte: .42, turbina: { f: [1150, 6400], volume: .085, ritardo: .9, sfiato: .7 }, spinge: 2.3, volume: .9 },
  // voce delle KARST, la stessa del Red Flag Rally: elettriche con motore a scoppi e marce simulati. pieni: m/s a 6000 giri per marcia
  karst: { tipo: 'registrato', pieni: [8, 13.5, 20, 28, 39, 53, 72], intona: 1 },
  karst_corsa: { tipo: 'registrato', pieni: [9.5, 16, 24, 34, 46, 61, 84], intona: 1.07 },
  // il ricognitore leggero: stessa famiglia, un tono piu' su e marce corte
  velite: { tipo: 'registrato', pieni: [7, 11.5, 17, 24, 33, 45, 60], intona: 1.13 },
  elettrico: { tipo: 'elettrico', giro: 31, ordini: [[1, .34], [2.01, .22], [3, .16], [6.02, .07], [8, .05]], denti: [11.3, .05], ringhio: .30, inverter: 3150, volume: .5 },
  elettrico_pesante: { tipo: 'elettrico', giro: 19, ordini: [[.5, .34], [1, .40], [1.5, .22], [2, .16], [3.01, .10], [5, .05]], denti: [8.7, .05], ringhio: .62, inverter: 1450, volume: .95 },
}
const NT = 1024, FIN = .30, tavole = new Map()
/** Forma dell'impulso di scarico in frazioni di ciclo: scarica rapida (tavola 0) e spinta lenta del pistone (tavola 1). */
function tavola(c) {
  const k = c.sale + '|' + c.cade; if (tavole.has(k)) return tavole.get(k); const a = new Float32Array(NT + 1), b = new Float32Array(NT + 1); let mx = 0; for (let i = 0; i <= NT; i++) { const f = i / NT * FIN, chiude = Math.min(1, (NT - i) / (NT * .15)); a[i] = (1 - Math.exp(-f / c.sale)) * Math.exp(-f / c.cade) * chiude; b[i] = f < .25 ? Math.sin(Math.PI * f / .25) ** 1.5 : 0; mx = Math.max(mx, a[i]) } for (let i = 0; i <= NT; i++) a[i] /= mx; const t = [a, b]; tavole.set(k, t); return t
}
class Tubo {   // tubo con riflessione invertita all'uscita: risonanza e colore dello scarico
  constructor(t, sr, rit, liscia) { this.n = Math.max(2, Math.round(t * sr)); this.d = new Float32Array(this.n); this.i = 0; this.l = 0; this.rit = rit; this.liscia = liscia }
  passa(x) { const r = this.d[this.i]; this.l += (r - this.l) * this.liscia; const y = x - this.l * this.rit; this.d[this.i] = y; this.i = (this.i + 1) % this.n; return y }
}
class Banda {   // passabanda a stato variabile, stabile anche quando la frequenza si muove
  constructor(f, q, sr) { this.sr = sr; this.a = this.b = 0; this.su(f, q) }
  su(f, q) { this.g = Math.tan(Math.PI * Math.min(f, this.sr * .45) / this.sr); this.k = 1 / q; this.n = 1 / (1 + this.g * (this.g + this.k)) }
  passa(x) { const v = this.n * (this.a + this.g * (x - this.b)), w = this.b + this.g * v; this.a = 2 * v - this.a; this.b = 2 * w - this.b; return v * this.k }
}
export class Motore {
  constructor(voce, sr) {
    this.c = VOCI[voce] || VOCI.elettrico; if (this.c.tipo === 'registrato') this.c = VOCI.elettrico; this.sr = sr; this.giri = this.c.minimo || 0; this.carico = 0; this.v = 0; this.f = 0; this.k = 0; this.s = 1234567; const c = this.c
    if (c.tipo === 'termico') {
      this.T = tavola(c); this.ev = c.scoppi.map(([q, b]) => ({ q, b, spost: 0, forza: 1, prima: 0 })); this.t0 = new Tubo(c.tubi[0], sr, c.ritorno, .62); this.t1 = new Tubo(c.tubi[1], sr, c.ritorno, .55); this.tc = new Tubo(c.comune, sr, c.ritorno2, .30); this.asp = new Banda(c.aspira[1], c.aspira[2], sr); this.pun = new Banda(c.punterie[1], 1.3, sr); this.bat = new Banda(1350, 1.6, sr); this.sof = new Banda(900, .6, sr); this.tur = new Banda(3000, 1.2, sr)
      this.ep = this.eb = this.caldo = this.tu = this.ft = this.ft2 = this.sfi = this.botto = 0; this.kp = 0; this.deriva = 0
    } else { this.fasi = c.ordini.map(() => 0); this.den = this.ri = 0; this.rin = new Banda(140, .9, sr); this.pn = 0 }
    this.hp = this.hx = this.y1 = this.y2 = this.n1 = this.hp2 = this.hx2 = this.inv = this.t = 0
  }
  caso() { this.s = (this.s * 16807) % 2147483647; return this.s / 1073741823.5 - 1 }
  /** giri al minuto (o velocita' in m/s per l'elettrico) e carico tra 0 e 1, raggiunti in modo morbido. out riceve lo scarico; se c'e' `out2` riceve il motore, altrimenti tutto finisce in out. */
  riempi(out, giri, carico, out2) { return this.c.tipo === 'elettrico' ? this.corrente(out, giri, carico, out2) : this.scoppio(out, giri, carico, out2) }
  corrente(out, giri, carico, out2) {
    const { c, sr } = this, liscio = 1 - Math.exp(-1 / (sr * .012)); this.rin.su(70 + Math.abs(giri) * c.giro * .35, .9)
    for (let i = 0; i < out.length; i++) {
      this.v += (giri - this.v) * liscio; this.k += (carico - this.k) * liscio; const v = Math.abs(this.v), k = this.k, f0 = 26 + v * c.giro, pres = Math.min(1, v / 3) * (.22 + .78 * k); let y = 0, mod = 0
      for (let j = 0; j < c.ordini.length; j++) { const o = c.ordini[j], f = f0 * o[0]; let q = this.fasi[j] + f / sr; q -= Math.floor(q); this.fasi[j] = q; if (f < sr * .45) { const x = Math.sin(q * 6.283185); y += x * o[1] / (1 + f / 2200); if (j < 2) mod += x } }
      // il ringhio: rumore modulato dalla coppia, da' corpo al sibilo che da solo suona vuoto
      const w = this.caso(), r = this.rin.passa(w) * (1 + .8 * mod) * c.ringhio * pres * 1.6; this.den += f0 * c.denti[0] / sr; this.den -= Math.floor(this.den); const fd = f0 * c.denti[0], d = fd < sr * .4 ? Math.sin(this.den * 6.283185) * c.denti[1] * 2.2 / (1 + fd / 3000) * k : 0
      this.inv += (c.inverter + 2 * f0 * Math.sign(Math.sin(this.t * 6.283185))) / sr; this.inv -= Math.floor(this.inv); this.t += 17 / sr; this.t -= Math.floor(this.t); const inv = Math.sin(this.inv * 6.283185) * .05 * k * (1 - Math.min(1, v / 22)), a = Math.tanh((y * pres + r) * 1.5) * .74 * c.volume, b = (d * pres + inv) * c.volume; if (out2) { out[i] = a; out2[i] = b } else out[i] = a + b
    } return out
  }
  scoppio(out, giri, carico, out2) {
    const { c, sr, T, ev } = this, liscio = 1 - Math.exp(-1 / (sr * .012)), nc = ev.length, gm = c.massimo, tb = c.turbina, fr = Math.min(1, this.giri / gm), dt = out.length / sr
    // cose lente, una volta per blocco
    this.deriva += (this.caso() * .018 * (1 - fr) - this.deriva) * Math.min(1, dt * 7); this.caldo += ((this.k > .55 ? fr : 0) - this.caldo) * Math.min(1, dt * (this.k > .55 ? 1.6 : .8)); this.asp.su(c.aspira[1] * (.8 + .9 * fr), c.aspira[2]); this.sof.su(420 + 1500 * fr, .6)
    if (tb) { const m = (.18 + .82 * this.k) * Math.min(1, fr * 1.15); if (this.kp - carico > .35 && this.tu > .35) this.sfi = tb.sfiato * this.tu; this.kp = carico; this.tu += (m - this.tu) * Math.min(1, dt / (m > this.tu ? tb.ritardo : tb.ritardo * 1.7)); this.tur.su(1500 + 5200 * this.tu, 1.1) }
    const dp = Math.exp(-1 / (sr * .0035)), db = Math.exp(-1 / (sr * .0060)), ds = Math.exp(-1 / (sr * .16)), dbo = Math.exp(-1 / (sr * .0045)), apre = 1 - Math.exp(-6.283 * c.cupo * (.36 + .64 * this.k) * (.55 + .45 * fr) / sr), poppa = c.scoppiettii && this.k < .14 && this.giri > gm * .36 ? c.scoppiettii * this.caldo * 15 / sr : 0
    for (let i = 0; i < out.length; i++) {
      this.giri += (giri - this.giri) * liscio; this.k += (carico - this.k) * liscio; const k = this.k, passo = this.giri * (1 + this.deriva) / 120 / sr; let f = this.f + passo; if (f >= 1) f -= 1; this.f = f; const w = this.caso(), vivo = .40 + .60 * k; let a = 0, b = 0, sp = 0
      for (let j = 0; j < nc; j++) {
        const e = ev[j]; let q = f - e.q - e.spost; q -= Math.floor(q); if (q < e.prima - .5) { e.spost = this.caso() * c.irregolare * .06; e.forza = 1 + this.caso() * c.irregolare * (1.6 - k) * 1.6; this.ep = .5 + .5 * k; this.eb = (1 - .35 * k) * e.forza } e.prima = q
        if (q < FIN) { const x = q / FIN * NT, n = x | 0, h = x - n, s = (T[0][n] + (T[0][n + 1] - T[0][n]) * h) * e.forza, l = T[1][n] * c.spinta * (.35 + .65 * k), p = s * vivo * (1 + w * c.turbolenza * k) + l; if (e.b) b += p; else a += p; sp += s }
        const qi = q > .5 ? q - .5 : q + .5; if (qi < .25) this._i = (this._i || 0) + T[1][(qi / FIN * NT) | 0]
      }
      if (poppa && Math.random() < poppa) this.botto = 1.1 + Math.random() * 1.7; if (this.botto > .001) { const z = this.botto * w * 1.6; a += z; b += z * .6; this.botto *= dbo }
      const so = this.sof.passa(w) * c.soffio * (.25 + 1.6 * (1 - k) * fr), y0 = this.t0.passa(a + so) + this.t1.passa(b * (c.sbilancia || 1) + so); let y = this.tc.passa(y0); this.hp = .9968 * (this.hp + y - this.hx); this.hx = y; y = Math.tanh(this.hp * c.spinge * .42); this.y1 += (y - this.y1) * apre; this.y2 += (this.y1 - this.y2) * Math.min(1, apre * 1.7); const sca = this.y2 * c.volume * (.80 + .20 * k)
      // secondo canale: respiro dell'aspirazione, punterie, battito e turbina
      const as = this._i || 0; this._i = 0; this.hp2 = .996 * (this.hp2 + as - this.hx2); this.hx2 = as; let m = this.asp.passa(this.hp2 * (1 + w * .22 * k)) * c.aspira[0] * (.12 + .88 * k * k) * 5.5; this.ep *= dp; this.eb *= db; m += this.pun.passa(w * this.ep) * c.punterie[0] * (1.5 + 2.2 * fr); if (c.batte) m += this.bat.passa(w * this.eb) * c.batte * (1.9 - .8 * fr)
      if (tb) { const ft = tb.f[0] + tb.f[1] * this.tu; this.ft += ft / sr; this.ft -= Math.floor(this.ft); this.ft2 += ft * 1.503 / sr; this.ft2 -= Math.floor(this.ft2); const u2 = this.tu * this.tu; m += (Math.sin(this.ft * 6.283185) + .35 * Math.sin(this.ft2 * 6.283185)) * tb.volume * u2 + this.tur.passa(w) * tb.volume * 1.5 * u2; if (this.sfi > .002) { m += this.tur.passa(w * this.sfi) * .5 * (.7 + .3 * Math.sin(this.sfi * 180)); this.sfi *= ds } }
      const mo = Math.tanh(m) * .72 * c.volume; if (out2) { out[i] = sca; out2[i] = mo } else out[i] = sca + mo
    } return out
  }
}
/** Un giro di scoppi a un certo regime: 8 cilindri un po' diversi tra loro, ripetibile senza giunta. */
export function scoppi(sr, regime, asprezza) {
  const cicli = 14, giro = 120 / regime * sr, n = Math.round(cicli * giro), d = new Float32Array(n), forza = [1, .74, .93, .62, 1.06, .70, .88, .80], ritardo = [0, .012, -.008, .018, 0, -.014, .010, -.006]
  const voci = [[62, .026, 1], [118, .020, .85], [236, .012, .55], [470, .007, .30 * asprezza], [980, .004, .20 * asprezza]], L = Math.round(sr * .085); let seme = 77; const caso = () => (seme = Math.imul(seme, 48271) & 0x7fffffff) / 0x7fffffff * 2 - 1
  for (let c = 0; c < cicli; c++) for (let k = 0; k < 8; k++) { const da = Math.round((c + (k + ritardo[k] * 8) / 8) * giro), f = forza[k] * (1 + caso() * .09), w = 1 + caso() * .025; for (let i = 0; i < L; i++) { const t = i / sr; let s = 0; for (const [h, z, a] of voci) s += a * Math.exp(-t / z) * Math.sin(6.2832 * h * w * t); s += caso() * .34 * asprezza * Math.exp(-t / .0045); d[((da + i) % n + n) % n] += s * f * Math.min(1, i / 24) } }
  let e = 0; for (let i = 0; i < n; i++) { d[i] = Math.tanh(d[i] * .62); e += d[i] * d[i] } const k = .26 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= k; return d
}
export const STRATI = [[1100, .45], [2700, .8], [5000, 1.15]]
/** Volume di ogni registrazione a un certo regime: si passano il testimone senza buchi. */
export function pesi(giri) { const x = Math.log2(giri); return STRATI.map(([r], i) => { const giu = i ? Math.log2(STRATI[i - 1][0]) : -9, su = i < 2 ? Math.log2(STRATI[i + 1][0]) : 99, q = Math.log2(r), w = x < q ? (x - giu) / (q - giu) : (su - x) / (su - q); return Math.sin(Math.min(1, Math.max(0, w)) * 1.5708) }) }
/** Marce simulate delle KARST. passo restituisce +1 o -1 nell'istante della cambiata, altrimenti 0. */
export class CambioKarst {
  constructor(voce) { this.p = VOCI[voce].pieni; this.m = 0; this.giri = 850; this.carico = 0; this.calma = 0; this.salto = 0; this.da = 9 }
  passo(dt, v, acc, slitta) {
    const lim = (x, a, b) => Math.min(b, Math.max(a, x)), a = i => v / this.p[i] * 6000, tira = acc > 1.2; let evento = 0; this.calma -= dt; this.da += dt; this.salto = Math.max(0, this.salto - dt)
    if (this.calma <= 0) { if (this.m < this.p.length - 1 && a(this.m) > (tira ? 5500 : this.da > 1.8 ? 4500 : 5600)) { this.m++; evento = 1 } else if (this.m > 0 && a(this.m) < (acc < -1.5 ? 3600 : tira && this.da > 1.2 ? 3300 : 2100) && a(this.m - 1) < 5150) { this.m--; evento = -1 } if (evento) { this.calma = this.da < 1 ? .42 : .7; this.da = 0; this.salto = .11 } }
    const meta = lim(Math.max(850 + (tira ? 900 * Math.max(0, 1 - v / 4) : 0), a(this.m)) + slitta * 420, 850, 6400); this.giri += (meta - this.giri) * Math.min(1, dt * (evento || this.salto ? 22 : 13)); const k = this.salto > 0 ? .12 : lim(.42 + acc * .13, .05, 1); this.carico += (k - this.carico) * Math.min(1, dt * 11); return evento
  }
}
/** Cambio automatico immaginario: serve solo a dare i giri giusti alla voce termica. */
export class Cambio {
  constructor(voce, vmax) { this.c = VOCI[voce]; this.vmax = vmax; this.m = 0; this.stacco = 0; this.giri = this.c.minimo; this.da = 0 }
  passo(dt, v, gas) { const c = this.c, R = c.rapporti, g = i => v / (R[i] * this.vmax) * c.massimo; this.stacco = Math.max(0, this.stacco - dt); this.da += dt; if (!this.stacco && this.da > .35) { if (g(this.m) > c.massimo * (.72 + .25 * gas) && this.m < R.length - 1) { this.m++; this.stacco = c.massimo > 5000 ? .07 : .22; this.da = 0 } else if (this.m > 0 && g(this.m - 1) < c.massimo * (.52 + .24 * gas)) { this.m--; this.stacco = .06; this.da = 0 } } const parte = this.m === 0 && v < R[0] * this.vmax * .4 ? c.minimo + gas * c.massimo * .16 : c.minimo, b = Math.min(c.massimo * 1.03, Math.max(parte, g(this.m))); this.giri += (b - this.giri) * (1 - Math.exp(-dt * 16)); return { giri: this.giri, carico: this.stacco ? .05 : gas } }
}
