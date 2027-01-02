// Parti mobili: decide quanto si muove ogni pezzo secondo velocita', freno, nitro e quello che c'e' attorno (terreno, fango, buio, salita, soste). Solo calcoli, si prova con node.
// Lo stesso file sta nel Red Flag Rally del sito (red-flag/js/aerodinamica.js): chi lo cambia qui lo copia anche la'.
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), liscio = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** km/h fra cui ogni canale passa da 0 a 1. Si cambiano in esporta.json, guida.aero */
export const SOGLIE = { ala: [60, 150], incidenza: [110, 210], scia: [265, 310], lama: [90, 200], griglia: [80, 170], lame: [100, 240], freno: [90, 130] }
// quanto corrono i martinetti, in corse al secondo: a salire e a scendere
const CORSA = { ala: [1.5, .7], incidenza: [1.4, 1.4], scia: [2.6, 3.5], lama: [1.1, .8], griglia: [1.8, 2.6], lame: [1, .6], freno: [6, 2.6], sterrato: [.75, .6], fango: [.9, .5], notte: [.55, .55], sosta: [.7, 2.2], volo: [.42, .8], neve: [.8, .8], sforzo: [1.1, .5], sterzo: [2.6, 2.6], mira: [.9, .9] }
// secondi di attesa prima di muoversi e prima di tornare indietro: una pozza o un semaforo non devono far ballare tutto
const ATTESA = { sterrato: [.35, 2.5], fango: [.15, 4], sosta: [1.3, 0], volo: [1.8, .1], notte: [.3, .3] }
const MUTI = new Set(['sterzo', 'mira', 'volo'])     // si muovono di continuo o hanno la loro voce

export class Aerodinamica {
  /** parti viene da guida.json (voce aero): { nome, punto, asse, padre, base, moto }. scala porta la velocita' del gioco a quella vera del veicolo. */
  constructor(parti, soglie = {}, scala = 1) {
    this.parti = parti; this.soglie = { ...SOGLIE, ...soglie }; this.scala = scala; this.c = Object.fromEntries(Object.keys(CORSA).map(k => [k, 0])); this.da = {}; this.t = 0; this.strada = 0; this.giri = 0; this.lavoro = 0
    this.M = parti.map(() => new Float32Array(16)); this.indice = parti.map(p => parti.findIndex(q => q.nome === p.padre)); const fondo = i => i < 0 ? 0 : 1 + fondo(this.indice[i]); this.ordine = parti.map((_, i) => i).sort((a, b) => fondo(a) - fondo(b)); this.usa = new Set(parti.flatMap(p => Object.keys(p.moto))); this.posa()
  }
  /** dove vorrebbe stare ogni canale; v in m/s, freno e nitro fra 0 e 1. a dice cosa c'e' attorno: sterrato, fango, notte, neve, gas fra 0 e 1, salita (seno), sterzo e mira fra -1 e 1, positivi a sinistra */
  meta(v, freno = 0, nitro = 0, a = {}) {
    const S = this.soglie, k = Math.abs(v) * 3.6 * this.scala, s = n => liscio(...S[n], k), f = freno > .25 ? s('freno') * lim(freno * 1.4, 0, 1) : 0, notte = a.notte > .5 ? 1 : 0, vero = Math.abs(v) * 3.6
    // in frenata l'ala resta alta e si impenna, le alette si riaprono per raffreddare. Nitro e velocita' massima la spianano
    return { ala: Math.max(s('ala'), f), incidenza: s('incidenza'), scia: f > 0 ? 0 : Math.max(s('scia'), liscio(.3, .8, nitro) * s('ala')), lama: s('lama'), griglia: s('griglia') * (1 - f), lame: Math.max(s('lame'), liscio(.3, .8, nitro) * s('ala')), freno: f,
      sterrato: a.sterrato > .5 || a.fango > .3 ? 1 : 0, fango: a.fango > .25 ? 1 : 0, notte, sosta: vero < 1.5 ? 1 : 0, volo: vero < (this.c.volo > .5 ? 24 : 15) ? 1 : 0, neve: a.neve ? 1 : 0, sforzo: lim((a.gas || 0) * .75 + Math.max(0, a.salita || 0) * 2.4 + nitro * .3, 0, 1), sterzo: lim(a.sterzo || 0, -1, 1) * notte, mira: lim(a.mira || 0, -1, 1) }
  }
  passo(dt, v, freno, nitro, a) {
    const m = this.meta(v, freno, nitro, a), c = this.c; let mosso = 0; this.t += dt; this.strada += Math.abs(v) * dt; this._v = Math.abs(v) / 7; this.giri = c.volo < .3 ? 0 : (this.giri + dt * 7.3 * liscio(.3, .5, c.volo)) % 1
    for (const k in c) {
      if (ATTESA[k]) { const q = this.da[k] ??= { v: 0, t: 0 }; if (m[k] === q.v) q.t = 0; else if ((q.t += dt) >= ATTESA[k][m[k] > q.v ? 0 : 1]) { q.v = m[k]; q.t = 0 } m[k] = q.v }
      const d = m[k] - c[k], r = CORSA[k][d > 0 ? 0 : 1], e = lim(d * Math.min(1, dt * 9), -r * dt, r * dt); c[k] += e; if (this.usa.has(k) && !MUTI.has(k) && dt > 0) mosso = Math.max(mosso, Math.abs(e) / dt / r)
    }
    this.lavoro += (mosso - this.lavoro) * Math.min(1, dt * 12); this.posa()
  }
  /** Canali ricavati dagli altri. L'ala ruota solo quando e' abbastanza alta da non toccare la coda; onda e giro fanno librare il drone, oscilla0-2 fanno ballare i lembi di gomma con la strada fatta. */
  valore(k) {
    const c = this.c, t = this.t; if (k === 'freno' || k === 'incidenza') return c[k] * liscio(.25, .8, c.ala)
    if (k === 'elica') return this.giri; if (k === 'onda') return c.volo * Math.sin(t * 1.9) * liscio(.6, 1, c.volo); if (k === 'deriva') return c.volo * Math.sin(t * .83 + 1) * liscio(.6, 1, c.volo); if (k === 'uscita') return liscio(0, .34, c.volo); if (k === 'bracci') return liscio(.27, .46, c.volo); if (k === 'quota') return liscio(.42, 1, c.volo)
    if (k.startsWith('oscilla')) { const i = +k[7]; return Math.min(1, this._v || 0) * (.62 * Math.sin(this.strada * 1.35 + i * 2.1) + .38 * Math.sin(this.strada * 3.1 + i * 1.3)) }
    return c[k] ?? 0
  }
  /** matrici per colonne, da applicare alle parti nella posa in cui sono modellate */
  posa() {
    for (const i of this.ordine) {     // prima chi porta, poi chi e' portato
      const p = this.parti[i]
      const s = [...p.base]; for (const k in p.moto) { const u = this.valore(k); for (let j = 0; j < 4; j++) s[j] += u * p.moto[k][j] }
      const a = s[3] * Math.PI / 180, C = Math.cos(a), N = Math.sin(a), T = 1 - C, [x, y, z] = p.asse, [px, py, pz] = p.punto, R = [T * x * x + C, T * x * y + N * z, T * x * z - N * y, T * x * y - N * z, T * y * y + C, T * y * z + N * x, T * x * z + N * y, T * y * z - N * x, T * z * z + C], M = this.M[i]
      M.set([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, px + s[0] - R[0] * px - R[3] * py - R[6] * pz, py + s[1] - R[1] * px - R[4] * py - R[7] * pz, pz + s[2] - R[2] * px - R[5] * py - R[8] * pz, 1])
      const q = this.indice[i]; if (q >= 0) { const A = this.M[q], B = M.slice(); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) M[c * 4 + r] = A[r] * B[c * 4] + A[4 + r] * B[c * 4 + 1] + A[8 + r] * B[c * 4 + 2] + A[12 + r] * B[c * 4 + 3] }
    }
  }
}
