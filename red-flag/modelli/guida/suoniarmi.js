// Suoni delle armi. Ogni colpo e' un campione calcolato in anticipo in piu' varianti (onde.js), la coda la fa lo spazio attorno.
// Da lontano il suono arriva in ritardo, perde le alte e lascia sentire piu' riverbero che colpo.
import * as O from './onde.js'
const st = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), VEL = 343
export class SuoniArmi {
  constructor(suono, armi) { this.s = suono; this.armi = armi; this.ultimo = {}; this.B = new Map(); this.pan = 0; const tc = armi?.cannone.tono || 1, tm = armi?.coassiale.tono || 1
    this.ricette = { cannone: [5, (r, k) => O.cannone(r, tc, k)], coassiale: [7, (r, k) => O.mitraglia(r, tm, k)], scoppio: [4, (r, k) => O.scoppio(r, 1, k)], grande: [3, (r, k) => O.scoppio(r, 1.7, k)], terra: [4, (r, k) => O.impatto(r, 'terra', k)], pietra: [5, (r, k) => O.impatto(r, 'pietra', k)], legno: [4, (r, k) => O.impatto(r, 'legno', k)], acciaio: [4, (r, k) => O.impatto(r, 'acciaio', k)], gong: [3, O.gong], bossolone: [3, (r, k) => O.bossolo(r, 1, k)], bossolino: [4, (r, k) => O.bossolo(r, 0, k)], fumogeno: [3, O.fumogeno], ...(armi?.cannone.razzo ? { razzo: [5, O.razzo] } : {}), sbuffo: [3, O.sbuffo], albero: [2, O.albero], tonfo: [2, O.tonfo], scatto: [3, (r, k) => O.scatto(r, 950, k)] }; this.coda = Object.entries(this.ricette).flatMap(([n, [q]]) => Array.from({ length: q }, (_, i) => [n, i])) }
  get c() { const c = this.s.ctx; return c && c.state === 'running' && this.s.eco ? c : null }
  /** Un campione per volta, fra un fotogramma e l'altro: niente scatti all'inizio. */
  prepara() { const c = this.c; if (!c || !this.coda.length) return; const [n, i] = this.coda.shift(); this.campione(n, i) }
  campione(n, i) { const L = this.B.get(n) || this.B.set(n, []).get(n); return L[i] ||= this.s.tampone([this.ricette[n][1](this.s.ctx.sampleRate, i + 1)]) }
  /** Al massimo un suono di questo tipo ogni `ogni` secondi: le raffiche non devono intasare la scheda audio. */
  raro(k, ogni) { const t = performance.now() / 1000; if (t - (this.ultimo[k] || -9) < ogni) return true; this.ultimo[k] = t; return false }
  /** Posizione stereo dei prossimi suoni, tra -1 e 1. */
  da(pan) { this.pan = st(pan, -.85, .85) }
  suona(b, { vol = 1, rate = 1, d = 0, quando = 0, eco = .35, pan = this.pan, bus = this.s.b.armi } = {}) {
    const c = this.c; if (!c || vol < .002) return; const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + quando + Math.min(2, d / VEL); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; let u = s; if (d > 12) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(320, 17000 / (1 + d / 28)); f.Q.value = .3; s.connect(f); u = f } u.connect(g); let v = g; if (Math.abs(pan) > .03) { v = c.createStereoPanner(); v.pan.value = pan; g.connect(v) } v.connect(bus); if (eco) { const e = c.createGain(); e.gain.value = eco * (1 + Math.min(2.2, d / 90)); v.connect(e).connect(this.s.eco) } s.start(t)
  }
  tira(n, o = {}) { if (!this.c) return; const L = this.ricette[n][0]; let i = Math.random() * L | 0; if (L > 1 && i === this.ultimo['_' + n]) i = (i + 1) % L; this.ultimo['_' + n] = i; this.suona(this.campione(n, i), { ...o, rate: (o.rate || 1) * (.965 + Math.random() * .07) }) }
  cannone(tono = 1) { const grosso = tono < .8; this.tira('cannone', { vol: grosso ? 2.8 : tono > 1.1 ? .62 : .85, eco: grosso ? 1.1 : .55, pan: 0 }); this.s.abbassa(grosso ? .86 : .32, grosso ? .45 : .09, grosso ? .7 : .22) }
  razzo() { this.tira('razzo', { vol: 1.5, eco: .9, pan: 0 }); this.s.abbassa(.5, .25, .5) }
  coassiale() { this.tira('coassiale', { vol: .40, eco: .30, pan: 0 }); this.s.abbassa(.18, .06, .18) }
  esplosione(d, k = 1) { const g = k > 1.3; this.tira(g ? 'grande' : 'scoppio', { vol: 1.25 * Math.min(1.3, k) / (1 + d / 85), d, eco: .8, rate: g ? 1 : 1.18 - .18 * k }); if (d < 160) this.s.abbassa(st(.55 * k / (1 + d / 60)), .15, .5) }
  impatto(d, cosa, forza) { if (this.raro('i' + cosa, forza ? .03 : .06)) return; this.tira(this.ricette[cosa] ? cosa : 'terra', { vol: (forza ? 1 : .36) / (1 + d / 48), d, rate: forza ? .82 : 1.15, eco: .3 }); if (forza) this.tira('scoppio', { vol: .42 / (1 + d / 60), d, rate: 1.7, eco: .4 }) }
  gong(d, k = 1) { if (this.raro('g', .06)) return; this.tira('gong', { vol: .42 * k / (1 + d / 120), d, eco: .5 }) }
  schianto(d) { this.tira('tonfo', { vol: .5 / (1 + d / 60), d }); this.gong(d, .7) }
  albero(d) { this.tira('albero', { vol: .8 / (1 + d / 55), d, eco: .4 }) }
  tonfo(d) { this.tira('tonfo', { vol: .95 / (1 + d / 60), d }) }
  fumogeno() { this.tira('fumogeno', { vol: .55, eco: .4, pan: 0 }) }
  sbuffo(d) { this.tira('sbuffo', { vol: .40 / (1 + d / 45), d, eco: .3 }) }
  bossolo(k) { if (this.raro('b', .045)) return; this.tira(k ? 'bossolone' : 'bossolino', { vol: k ? .10 : .055, rate: .9 + Math.random() * .2, eco: .12, pan: Math.random() * .8 - .1 }) }
  vuoto() { if (!this.raro('v', .22)) this.tira('scatto', { vol: .30, rate: 1.5, eco: 0, pan: 0 }) }
  scatto(f = 1200) { this.tira('scatto', { vol: .22, rate: f / 1100, eco: 0, pan: 0 }) }
  /** Conferma del colpo a segno: suono d'interfaccia, corto e sempre uguale. */
  segno(caduto) { this.B.get('segno') || this.B.set('segno', [this.s.ctx && this.s.tampone([O.interfaccia(this.s.ctx.sampleRate, 'tocca')])]); const b = this.B.get('segno')[0]; if (!b) return; this.suona(b, { vol: .16, rate: caduto ? 2 : 2.6, eco: 0, pan: 0 }); if (caduto) this.suona(b, { vol: .18, rate: 2.67, eco: 0, pan: 0, quando: .07 }) }
  lunga(n, t) { const k = n + t.toFixed(2); if (!this.B.has(k)) this.B.set(k, [this.s.tampone([O[n](this.s.ctx.sampleRate, t, 3)])]); return this.B.get(k)[0] }
  ricarica(t) { if (this.c) this.suona(this.lunga('ricarica', t), { vol: .34, eco: .08, pan: 0 }) }
  otturatore(t) { if (this.c) this.suona(this.lunga('otturatore', Math.max(2, t)), { vol: .42, eco: .06, pan: 0 }) }
  /** Motori di puntamento: due toni che seguono la velocita' vera e il fruscio degli ingranaggi. */
  servo(v, alza) {
    const c = this.c; if (!c) return; if (!this.m) { const o = c.createOscillator(), p = c.createOscillator(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; p.type = 'triangle'; f.type = 'bandpass'; f.Q.value = 1.1; n.buffer = this.s.rumore; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 3; ng.gain.value = .5; g.gain.value = 0; o.connect(f); p.connect(f); n.connect(nf).connect(ng).connect(g); f.connect(g).connect(this.s.b.armi); o.start(); p.start(); n.start(); this.m = { o, p, f, nf, g } }
    const t = c.currentTime, k = st(v / 1.1), q = st(alza / .7), m = this.m, gr = this.armi?.cannone.tono < .8 ? .55 : 1; m.o.frequency.setTargetAtTime((70 + 240 * k) * gr, t, .05); m.p.frequency.setTargetAtTime((190 + 480 * Math.max(k, q)) * gr, t, .05); m.f.frequency.setTargetAtTime((420 + 1000 * k + 500 * q) * gr, t, .05); m.nf.frequency.setTargetAtTime(900 + 1900 * k, t, .05); m.g.gain.setTargetAtTime(k + q > .015 ? .014 + .060 * Math.max(k, q * .7) : 0, t, .04)
  }
}
