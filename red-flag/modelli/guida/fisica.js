// Dinamica del veicolo: corpo rigido a sei gradi di liberta', una sospensione e uno pneumatico per ruota.
// Nessuna dipendenza e nessun caso particolare per veicolo: tutto deriva da guida.json. Assi x avanti, y in alto, z a destra.

const GOMME = {   // aderenza su asfalto e fattore fuori strada, scorrimento di picco, resistenza al rotolamento
  sportive: { asfalto: 1.42, fuori: .62, picco: .085, deriva: .115, attrito: .010 },
  stradali: { asfalto: 1.05, fuori: .82, picco: .10, deriva: .14, attrito: .011 },
  miste: { asfalto: 1.00, fuori: 1.02, picco: .11, deriva: .15, attrito: .013 },
  fuoristrada: { asfalto: .90, fuori: 1.18, picco: .12, deriva: .17, attrito: .016 },
  cingoli: { asfalto: .84, fuori: 1.34, picco: .10, deriva: .16, attrito: .020 },
  camion: { asfalto: .80, fuori: .86, picco: .11, deriva: .15, attrito: .008 },
}
import { cima, dentro } from './ostacoli.js'
const DISCO = [-.92, -.69, -.46, -.23, 0, .23, .46, .69, .92], ARCO = DISCO.map(u => Math.sqrt(1 - u * u)), PASSO_D = .23
const RAMPA = [.44, .60, .78]
export const ROCCIA = { nome: 'Roccia', aderenza: .84, cedevole: .012, affonda: 0, dura: false, polvere: 0 }, LEGNO = { nome: 'Tronco', aderenza: .62, cedevole: .012, affonda: 0, dura: false, polvere: 0 }, ACCIAIO = { nome: 'Ponte', aderenza: .86, cedevole: .010, affonda: 0, dura: true, polvere: 0 }
const g0 = 9.81, stringi = (x, a, b) => x < a ? a : x > b ? b : x
const curva = r => Math.sin(1.42 * Math.atan(1.99 * r))        // sale fino a 1 allo scorrimento di picco, poi cala poco alla volta

export function datiCompleti(G) {
  const d = { ...G.dati }, L = G.max[0] - G.min[0], W = G.semilarghezza * 2, H = Math.min(G.max[1], Math.max(...G.tetto.map(p => p[1]), 1)); const vol = L * W * H
  d.lunghezza = L; d.larghezza = W; d.altezza = H; d.massa ??= Math.round(vol * 125); d.potenza ??= Math.round(d.massa * .13); d.velocita ??= 180; d.trazione ??= 'integrale'; d.gomme ??= G.cingoli ? 'cingoli' : 'miste'; d.molle ??= 1.7; d.escursione ??= .13; d.deportanza ??= 0; d.baricentro ??= Math.max(.36 * H, Math.max(...G.ruote.map(r => r.raggio)) * .95); return d
}

export class Veicolo {
  constructor(G, T) {
    this.G = G; this.T = T; const d = this.dati = datiCompleti(G), M = this.M = d.massa, L = d.lunghezza, W = d.larghezza, H = d.altezza; this.gomma = GOMME[d.gomme] || GOMME.miste
    const mx = G.ruote.reduce((s, r) => s + r.centro[0], 0) / G.ruote.length; this.cg = [mx + (d.avanti || 0), d.baricentro, 0]
    this.I = [M / 12 * (W * W + H * H) * .95, M / 12 * (L * L + W * W), M / 12 * (L * L + H * H)]
    const xf = G.ruote.filter(r => !r.sterza).map(r => r.centro[0]), xs = G.ruote.map(r => r.centro[0]); this.xFisso = xf.length ? xf.reduce((a, b) => a + b, 0) / xf.length : mx; this.passo = Math.max(...xs) - this.xFisso || 2.8
    // cingoli: niente ruote che sterzano, si gira con la differenza fra i due lati. Alle estremita' il cingolo sale come una rampa
    this.cing = !!G.cingoli; this.volta = 0; this.piste = [{ w: 0, giro: 0 }, { w: 0, giro: 0 }]
    // carico statico: lineare lungo x, cosi' forze e momenti si annullano da fermo
    const n = xs.length, s1 = xs.reduce((a, x) => a + x - this.cg[0], 0), s2 = xs.reduce((a, x) => a + (x - this.cg[0]) ** 2, 0), q = n * s2 - s1 * s1 || 1
    const w2 = 2 * Math.PI * d.molle; this.ruote = G.ruote.map((r, i) => {
      const W0 = M * g0 * (s2 - s1 * (xs[i] - this.cg[0])) / q, m = W0 / g0, k = m * w2 * w2, mr = 28 * (r.raggio / .4) ** 3 * (r.larghezza / .3), motrice = d.trazione === 'integrale' || (d.trazione === 'posteriore') === (r.centro[0] < mx)
      return { ...r, c: [r.centro[0] - this.cg[0], r.centro[1] - this.cg[1], r.centro[2]], W0, k, cc: 2 * .32 * Math.sqrt(k * m), ce: 2 * .62 * Math.sqrt(k * m), su: d.escursione, giu: Math.min(d.escursione * 1.4, W0 / k * 1.02), preme: this.cing ? .7 : stringi((W0 / (r.raggio * r.larghezza) / 60000) ** .4, .7, 1.25), punta: !this.cing ? 0 : r.centro[0] > Math.max(...xs) - .05 ? 1 : r.centro[0] < Math.min(...xs) + .05 ? -1 : 0, I: Math.max(.6, .72 * mr * r.raggio ** 2), motrice, d: 0, w: 0, giro: 0, sterzo: 0, N: W0, slitta: 0, tocca: false, p: [0, 0, 0], suolo: null }
    })
    this.nMotrici = this.ruote.filter(r => r.motrice).length; const assi = {}; this.ruote.forEach(r => (assi[r.centro[0].toFixed(1)] ||= []).push(r)); this.assi = Object.values(assi)
    const mezza = Math.max(...G.ruote.map(r => Math.abs(r.centro[2]))); this.gLat = .74 * mezza / d.baricentro   // accelerazione laterale oltre la quale si alza una ruota
    this.vmax = d.velocita / 3.6; const P = d.potenza * 1000 * .9, rot = this.gomma.attrito + .012; this.P = P; this.cx = Math.max(.25, (P / this.vmax - M * g0 * rot) / this.vmax ** 2) * .97; this.spunto = d.spunto || Math.min(this.gomma.asfalto * g0 * 1.02, P / M / 5.2)
    this.nitro = d.nitro || stringi(this.spunto * .9, 4.5, 7.5); this.urti = [...G.fondo, ...G.tetto].concat([.3, .62].flatMap(k => [[G.fondo.at(-1)[0], k * H], [G.fondo[0][0], k * H]].flatMap(([x, y]) => [-.42, 0, .42].map(z => [x, y, z * W])))).concat([1, 22].flatMap(i => [-.45, .45].map(z => [G.fondo[i][0], G.fondo[i][1], z * W / 2]))).map(p => [p[0] - this.cg[0], p[1] - this.cg[1], p[2], p[0] >= G.fondo.at(-1)[0] - .01 ? 1 : p[0] <= G.fondo[0][0] + .01 ? -1 : 0]); this.E = new Float64Array(9); this.conta = 0; this._O = []; this._f = [0, 0, 0, 0]
    this.aiuti = true; this.ostacoli = null; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.R = new Float64Array(9); this.marcia = 1; this.sterzo = 0; this.colpo = 0; this.acc = [0, 0, 0]; this.fermo = null; this.suolo = null; this.striscia = 0
  }
  metti(x, z, yaw) {
    const T = this.T; let c = Math.cos(yaw), s = Math.sin(yaw); let hm = -1e9
    // assetto iniziale: piano medio sotto le ruote
    let a = 0, b = 0, h0 = 0, n = this.ruote.length, sx = 0, sz = 0; const H = this.ruote.map(r => { const X = r.c[0], Z = r.c[2]; const h = T.altezza(x + c * X + s * Z, z - s * X + c * Z); h0 += h / n; sx += X * X; sz += Z * Z; return h }); this.ruote.forEach((r, i) => { a += H[i] * r.c[0] / sx; b += H[i] * r.c[2] / sz })
    const f = [c, a, -s], nf = Math.hypot(...f), F = f.map(v => v / nf), rg = [s, b, c]; let U = [rg[1] * F[2] - rg[2] * F[1], rg[2] * F[0] - rg[0] * F[2], rg[0] * F[1] - rg[1] * F[0]]; const nu = Math.hypot(...U); U = U.map(v => v / nu); const Z = [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]]
    const m = [F[0], U[0], Z[0], F[1], U[1], Z[1], F[2], U[2], Z[2]], t = m[0] + m[4] + m[8]; let q; if (t > 0) { const k = .5 / Math.sqrt(t + 1); q = [(m[7] - m[5]) * k, (m[2] - m[6]) * k, (m[3] - m[1]) * k, .25 / k] } else if (m[0] > m[4] && m[0] > m[8]) { const k = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); q = [.25 * k, (m[1] + m[3]) / k, (m[2] + m[6]) / k, (m[7] - m[5]) / k] } else if (m[4] > m[8]) { const k = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); q = [(m[1] + m[3]) / k, .25 * k, (m[5] + m[7]) / k, (m[2] - m[6]) / k] } else { const k = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); q = [(m[2] + m[6]) / k, (m[5] + m[7]) / k, .25 * k, (m[3] - m[1]) / k] }
    this.q = q; this.p = [x, h0 + this.cg[1] * U[1] + .02, z]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.sterzo = 0; this.marcia = 1; this.fermo = null; this.colpo = 0; this.volta = 0; for (const r of this.ruote) { r.w = 0; r.d = 0; r.N = r.W0; r.slitta = 0 } this.matrice()
  }
  /** Solidi attorno al veicolo, ricercati ogni pochi passi. */
  solidi() { if (this.ostacoli && this.conta++ % 6 === 0) this._O = [...this.ostacoli(this.p[0], this.p[2], Math.hypot(this.dati.lunghezza, this.dati.larghezza) / 2 + 2)]; return this._O }
  /** Quota del suolo con massi e tronchi compresi; `sopra` dice su quale solido si e'. */
  quota(x, z, O) { let h = this.T.altezza(x, z); this.sopra = 0; for (const o of O) if (o.tipo > 1) { const c = cima(o, x, z); if (c > h && (o.tipo !== 9 || c < this.p[1] - this.cg[1] + 1.2)) { h = c; this.sopra = o.tipo } } return h }
  matrice() { const [x, y, z, w] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y) }
  /** Velocita' lungo il muso, in m/s. */
  get avanti() { const R = this.R, v = this.v; return v[0] * R[0] + v[1] * R[3] + v[2] * R[6] }
  get velocita() { return Math.hypot(...this.v) }
  get diritto() { return this.R[4] }
  /** Tutte le ruote e le misure del mezzo intero: un articolato (snodo.js) ci mette anche il corpo dietro. */
  get tutte() { return this.ruote }
  get misure() { return this.dati }
  /** Angolo massimo utile alla velocita' attuale: con la tastiera evita di chiedere alle gomme l'impossibile. */
  limiteSterzo(mu) { mu = this.aiuti ? Math.min(mu, this.gLat) : mu; const v = Math.abs(this.avanti), m = .62; return this.aiuti ? Math.min(m, Math.atan(this.passo * mu * g0 * 1.05 / Math.max(9, v * v)) + this.gomma.deriva * .75) : Math.min(m, Math.atan(this.passo * mu * g0 * 1.6 / Math.max(9, v * v)) + .2) }

  /** Comandi: gas, freno, mano e nitro tra 0 e 1, sterzo tra -1 (destra) e 1 (sinistra). */
  passoFisico(dt, com) {
    const { R, p, v, w, cg, T, M } = this, U = [R[1], R[4], R[7]], F = [0, -M * g0, 0], Q = [0, 0, 0]
    const spingi = (fx, fy, fz, rx, ry, rz) => { F[0] += fx; F[1] += fy; F[2] += fz; Q[0] += ry * fz - rz * fy; Q[1] += rz * fx - rx * fz; Q[2] += rx * fy - ry * fx }
    const va = this.avanti, vel = Math.hypot(v[0], v[1], v[2]); let toccano = 0, muM = 0, NT = 0, slitta = 0
    // sterzo: bersaglio limitato, con la velocita' di rotazione di un volante vero
    const mu0 = this.muMedio || 1, bers = com.sterzo * this.limiteSterzo(mu0), rate = (1.9 - 1.1 * Math.min(1, vel / 45)) * dt; this.sterzo += stringi(bers - this.sterzo, -rate, rate); const tg = Math.tan(this.sterzo)
    if (com.marcia) this.marcia = com.marcia
    const vlim = this.marcia > 0 ? this.vmax * 1.03 : 9, tira = com.gas > .02 && Math.abs(va) < vlim ? com.gas : 0, Fm = tira * Math.min(this.spunto * M, this.P / Math.max(2, Math.abs(va))) * this.marcia * (this.marcia < 0 ? .5 : 1)
    // sospensioni
    const O = this.solidi(); let bloccate = 0
    for (const r of this.ruote) {
      const c = r.c, x = R[0] * c[0] + R[1] * c[1] + R[2] * c[2], y = R[3] * c[0] + R[4] * c[1] + R[5] * c[2], z = R[6] * c[0] + R[7] * c[1] + R[8] * c[2], X = p[0] + x, Yc = p[1] + y, Z = p[2] + z, ra = r.raggio, n = r.n ||= [0, 1, 0]
      const cs = Math.cos(r.sterzo), sn = Math.sin(r.sterzo); let fx = R[0] * cs - R[2] * sn, fz = R[6] * cs - R[8] * sn; const lf = Math.hypot(fx, fz) || 1; fx /= lf; fz /= lf; const vero = Yc + r.d * U[1]
      // la ruota e' un disco: il centro deve stare sopra ogni punto del suolo di quanto vuole la sua circonferenza
      let mig = -1e9, im = 0, muro = 0; const E = this.E; for (let i = 0; i < 9; i++) { const u = DISCO[i], h = this.quota(X + fx * u * ra, Z + fz * u * ra, O); if (h > vero + (this.cing ? r.punta * u > 0 ? .85 : .30 : .04) * ra && Math.abs(u) > .4 && U[1] > .5) { E[i] = -1e9; if (!muro || Math.abs(u) < Math.abs(muro)) muro = u; continue } E[i] = h + ARCO[i] * ra; if (E[i] > mig) { mig = E[i]; im = i } }
      let u = DISCO[im]; if (im > 0 && im < 8 && E[im - 1] > -1e8 && E[im + 1] > -1e8) { const a = E[im - 1], b = E[im], d = E[im + 1], q = a - 2 * b + d; if (q < -1e-7) { const k = stringi(.5 * (a - d) / q, -.5, .5); u += k * PASSO_D; mig = b - .25 * (a - d) * k } }
      if (r.punta) for (let k = 0; k < 3; k++) { const l = RAMPA[k], h = this.quota(X + fx * r.punta * l, Z + fz * r.punta * l, O); if (h > vero + .62) { muro = r.punta * .92; continue } const e = h + ra - (l - .16) * .50; if (e > mig) { mig = e; u = r.punta * .44 } }
      const su = Math.sqrt(1 - u * u), px = X + fx * u * ra, pz = Z + fz * u * ra, lg = r.larghezza * .38, hl = this.quota(px + fz * lg, pz - fx * lg, O), hr = this.quota(px - fz * lg, pz + fx * lg, O), lat = stringi((hl - hr) / (2 * lg), -.9, .9) * su   // pendenza di traverso
      n[0] = -fx * u - fz * lat; n[1] = su; n[2] = -fz * u + fx * lat; const nl = Math.hypot(n[0], n[1], n[2]); n[0] /= nl; n[1] /= nl; n[2] /= nl; this.quota(px, pz, O); r.suolo = this.sopra ? (this.sopra === 8 ? LEGNO : this.sopra === 9 ? ACCIAIO : ROCCIA) : T.suolo(px, pz); mig -= (r.suolo.affonda || 0) * r.preme
      const un = Math.max(.34, U[0] * n[0] + U[1] * n[1] + U[2] * n[2]); let d = U[1] > .25 ? (mig - Yc) / U[1] : -9; r.rc = [x + U[0] * d - n[0] * ra, y + U[1] * d - n[1] * ra, z + U[2] * d - n[2] * ra]; if (d < -r.giu || d > r.su) { const k = stringi(d, -r.giu, r.su); r.rc = [x + U[0] * k - n[0] * ra, y + U[1] * k - n[1] * ra, z + U[2] * k - n[2] * ra] }
      r.tocca = d > -r.giu; r.dv = 0; r.un = un
      if (r.tocca) { const q = r.rc, vx = v[0] + this.w[1] * q[2] - this.w[2] * q[1], vy = v[1] + this.w[2] * q[0] - this.w[0] * q[2], vz = v[2] + this.w[0] * q[1] - this.w[1] * q[0]; r.vc = [vx, vy, vz]; r.dv = stringi(-(vx * n[0] + vy * n[1] + vz * n[2]) / un, -6, 3.2); toccano++ } else d = -r.giu
      // gradino piu' alto del mozzo: la ruota non ci sale, si appoggia e spinge indietro
      if (muro) { let a = Math.abs(muro) - PASSO_D, b = Math.abs(muro); const g = Math.sign(muro); for (let k = 0; k < 3; k++) { const m = (a + b) / 2; if (this.quota(X + fx * g * m * ra, Z + fz * g * m * ra, O) > vero + (this.cing ? .85 : .04) * ra) b = m; else a = m } const pe = (.97 - b) * ra, vv = (v[0] * fx + v[2] * fz) * g, N = stringi(r.W0 * (14 * pe / ra + .9 * vv), 0, r.W0 * 7); spingi(-fx * g * N, 0, -fz * g * N, x, y, z); bloccate++; if (vv > 2.5) this.colpo = Math.max(this.colpo, vv * .7) }
      r.vera = d; r.d += (stringi(d, -r.giu, r.su * 1.12) - r.d) * Math.min(1, dt * (r.tocca ? 160 : 14))
    } this.bloccate = bloccate
    const bar = this.cing ? .10 : this.dati.gomme === 'fuoristrada' ? .06 + .36 * stringi((vel - 6) / 12, 0, 1) : .42   // a passo d'uomo i fuoristrada liberano le barre antirollio
    for (const A of this.assi) { const L = A.filter(r => r.c[2] < 0), D = A.filter(r => r.c[2] >= 0), m = Z => Z.reduce((s, r) => s + stringi(r.vera, -r.giu, r.su), 0) / (Z.length || 1), dif = m(L) - m(D); for (const r of A) r.barra = r.k * bar * dif * (r.c[2] < 0 ? 1 : -1) }
    for (const r of this.ruote) {
      if (!r.tocca) { r.N = 0; continue }
      let f = r.W0 + r.k * r.vera + (r.dv > 0 ? r.cc : r.ce) * r.dv + r.barra; if (r.vera > r.su) f += r.k * 9 * (r.vera - r.su) + (r.dv > 0 ? r.ce * 1.5 * r.dv : 0); r.N = stringi(f / r.un, 0, r.W0 * 7); NT += r.N
      spingi(r.n[0] * r.N, r.n[1] * r.N, r.n[2] * r.N, r.rc[0], r.rc[1], r.rc[2])
    }
    // pneumatici
    const gira = this.cing ? w[0] * U[0] + w[1] * U[1] + w[2] * U[2] : 0   // un cingolo che gira striscia di fianco: quella parte dello scorrimento oppone poca resistenza
    for (const r of this.ruote) {
      let st = 0; if (r.sterza && Math.abs(tg) > 1e-5) { const Rg = this.passo / tg; st = Math.atan((r.centro[0] - this.xFisso) / (Rg - -r.centro[2])) } r.sterzo += stringi(st - r.sterzo, -6 * dt, 6 * dt)
      const mot = r.motrice ? Fm * (this.aiuti && NT > 0 ? r.N / Math.max(1, this.NM || NT) : 1 / this.nMotrici) : 0; let Td = mot * r.raggio, Tf = com.freno * r.W0 * 1.25 * r.raggio + (com.mano && !r.sterza ? r.W0 * 1.6 * r.raggio : 0)
      if (!r.tocca || r.N < 1) { const w1 = r.w + dt * Td / r.I * .35; r.w = Math.sign(w1) * Math.max(0, Math.abs(w1) - dt * (Tf / r.I + .6)); r.w = stringi(r.w, -this.vmax * 1.7 / r.raggio, this.vmax * 1.7 / r.raggio); r.giro += r.w * dt; r.slitta = 0; continue }
      const s_ = r.suolo, G = this.gomma, mu = r.mu = s_.aderenza * (s_.dura ? G.asfalto : G.fuori * 1.02), pk = G.picco * (s_.dura ? 1 : 1.9), dr = G.deriva * (s_.dura ? 1 : 1.7); muM += mu
      const cs = Math.cos(r.sterzo), sn = Math.sin(r.sterzo), n = r.n; let fx = R[0] * cs - R[2] * sn, fy = R[3] * cs - R[5] * sn, fz = R[6] * cs - R[8] * sn; const k = fx * n[0] + fy * n[1] + fz * n[2]; fx -= k * n[0]; fy -= k * n[1]; fz -= k * n[2]; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const sx = fy * n[2] - fz * n[1], sy = fz * n[0] - fx * n[2], sz = fx * n[1] - fy * n[0]
      const V = r.vc, vx = V[0] * fx + V[1] * fy + V[2] * fz, vy = V[0] * sx + V[1] * sy + V[2] * sz + gira * r.c[0] * .86, ref = Math.max(Math.abs(vx), 2.6), max = mu * r.N, b = Math.min(1.4, Math.abs(vy) / ref / dr)
      if (this.aiuti) { const lib = max * r.raggio * .97 * Math.sqrt(Math.max(.12, 1 - (.8 * b) ** 2)); Td = stringi(Td, -lib, lib) * (Math.abs(r.w * r.raggio) - Math.abs(vx) > 3.5 + Math.abs(vx) * .3 ? .25 : 1); if (!com.mano || r.sterza) Tf = Math.min(Tf, lib) }
      // scorrimento combinato: la velocita' della ruota si risolve in modo implicito, resta stabile anche con gomme rigide
      const ay = -vy / ref / dr, forza = om => { const ax = (om * r.raggio - vx) / ref / pk, ro = Math.hypot(ax, ay), g = ro > 1e-6 ? max * curva(ro) / ro : max * 2.8; return [g * ax, g * ay, ro] }
      let om = r.w; const f0 = forza(om), Gx = max * 2.8 * r.raggio / (ref * pk) * dt, den = r.I + Gx * r.raggio; let o1 = om + dt * (Td - f0[0] * r.raggio) / den; const df = dt * Tf / den, lib = Math.abs(o1) <= df && Tf > 0; o1 = lib ? 0 : o1 - Math.sign(o1) * df
      const f1 = forza(o1), Fx = stringi(.5 * f1[0] + .5 * f0[0], -max, max); let Fy = .5 * f1[1] + .5 * f0[1]; r.w = stringi(o1, -this.vmax * 1.7 / r.raggio, this.vmax * 1.7 / r.raggio); r.giro += r.w * dt
      const rot = (G.attrito + s_.cedevole * r.preme) * r.N * stringi(vx / .6, -1, 1), Ft = Fx - rot; r.slitta = Math.max(0, f1[2] - 1) * Math.min(1, (Math.abs(vy) + Math.abs(r.w * r.raggio - vx)) / 3); slitta += r.slitta
      const q = r.rc; spingi(fx * Ft + sx * Fy, fy * Ft + sy * Fy, fz * Ft + sz * Fy, q[0], q[1], q[2]); r.p[0] = p[0] + q[0]; r.p[1] = p[1] + q[1]; r.p[2] = p[2] + q[2]
    }
    if (this.cing) this.accoppia(dt)
    this.NM = this.ruote.reduce((s, r) => s + (r.motrice ? r.N : 0), 0); if (toccano) this.muMedio = mu0 + (muM / toccano - mu0) * Math.min(1, dt * 6); this.toccano = toccano; this.slitta = slitta / this.ruote.length
    // aria
    const A = this.cx * vel; F[0] -= A * v[0]; F[1] -= A * v[1]; F[2] -= A * v[2]; const dep = this.dati.deportanza * vel * vel; F[0] -= U[0] * dep; F[1] -= U[1] * dep; F[2] -= U[2] * dep
    if (!toccano) { Q[0] -= w[0] * this.I[0] * .5; Q[2] -= w[2] * this.I[2] * .5 }
    // nitro: spinta lungo il muso che non passa dalle gomme, si esaurisce solo con la velocita'
    if (com.nitro) { const r = Math.max(0, va) / this.vmax, s = M * this.nitro * com.nitro * (r < 1.1 ? 1 : Math.max(0, 1 - (r - 1.1) / .35)); F[0] += R[0] * s; F[1] += R[3] * s; F[2] += R[6] * s }
    // controllo di stabilita'
    if (this.cing && toccano > 3) {
      this.volta += stringi(com.sterzo - this.volta, -3.2 * dt, 3.2 * dt); const mu = Math.min(this.muMedio, this.gLat), lim = Math.min(.95, (this.aiuti ? .78 : 1) * mu * g0 / Math.max(1, Math.abs(va))), vuole = this.volta * lim * (va < -.6 ? -1 : 1), tetto = M * g0 * this.muMedio * .95 * Math.abs(this.ruote[0].c[2]), m = stringi((vuole - gira) * this.I[1] * 6, -tetto, tetto); Q[0] += U[0] * m; Q[1] += U[1] * m; Q[2] += U[2] * m
      const fr = M * g0 * .055 * Math.abs(this.volta) * stringi(va / 2, -1, 1); F[0] -= R[0] * fr; F[1] -= R[3] * fr; F[2] -= R[6] * fr   // curvando si perde slancio
    }
    if (!this.cing && !this.snodato && this.aiuti && toccano > 2 && Math.abs(va) > 5 && !com.mano) { const yaw = w[0] * U[0] + w[1] * U[1] + w[2] * U[2], lim = Math.min(this.muMedio, this.gLat) * g0 / Math.abs(va), vuole = stringi(va * tg / (this.passo + .0028 * va * va), -lim, lim), m = stringi((vuole - yaw) * this.I[1] * 5, -M * g0 * this.muMedio * .3, M * g0 * this.muMedio * .3); Q[0] += U[0] * m; Q[1] += U[1] * m; Q[2] += U[2] * m }
    // scocca contro il terreno
    let striscia = 0; for (const u of this.urti) {
      const x = R[0] * u[0] + R[1] * u[1] + R[2] * u[2], y = R[3] * u[0] + R[4] * u[1] + R[5] * u[2], z = R[6] * u[0] + R[7] * u[1] + R[8] * u[2], su_ = T.altezza(p[0] + x, p[2] + z) - (p[1] + y); if (su_ <= 0) continue; const sc = T.suolo(p[0] + x, p[2] + z), h = su_ - (sc.affonda || 0) * .8, fa = sc.fango || 0; if (h <= 0) { spingi(-vel * v[0] * M * .012 * fa, 0, -vel * v[2] * M * .012 * fa, x, y, z); continue }   // il fango cede anche sotto la scocca
      const n = T.normale(p[0] + x, p[2] + z), pe = Math.min(.5, h * n[1]), vx = v[0] + w[1] * z - w[2] * y, vy = v[1] + w[2] * x - w[0] * z, vz = v[2] + w[0] * y - w[1] * x, vn = vx * n[0] + vy * n[1] + vz * n[2], N = Math.max(0, M * 260 * pe - M * 9 * vn), tx = vx - vn * n[0], ty = vy - vn * n[1], tz = vz - vn * n[2], vt = Math.hypot(tx, ty, tz), at = (.45 - .27 * fa) * N / Math.max(vt, .4)
      spingi(n[0] * N - tx * at, n[1] * N - ty * at, n[2] * N - tz * at, x, y, z); striscia = Math.max(striscia, Math.min(1, vt / 12)); if (vn < -2.2) this.colpo = Math.max(this.colpo, -vn)
    }
    // scocca contro massi e tronchi
    const f = this._f; for (const o of O) if (o.tipo > 1) for (const u of this.urti) {
      const x = R[0] * u[0] + R[1] * u[1] + R[2] * u[2], y = R[3] * u[0] + R[4] * u[1] + R[5] * u[2], z = R[6] * u[0] + R[7] * u[1] + R[8] * u[2]; if (!dentro(o, p[0] + x, p[1] + y, p[2] + z, f)) continue
      // il paraurti e' una faccia verticale: se il sasso sporge sopra il labbro non ci si scivola su, ci si sbatte
      if (u[3] && cima(o, p[0] + x, p[2] + z) > p[1] + y + .07) { const l = Math.hypot(R[0], R[6]) || 1; f[0] = Math.min(.3, f[0]); f[1] = -u[3] * R[0] / l; f[2] = 0; f[3] = -u[3] * R[6] / l }
      const [pe, nx, ny, nz] = f, vx = v[0] + w[1] * z - w[2] * y, vy = v[1] + w[2] * x - w[0] * z, vz = v[2] + w[0] * y - w[1] * x, vn = vx * nx + vy * ny + vz * nz, N = Math.max(0, M * 230 * Math.min(.6, pe) - M * 9 * vn), tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, vt = Math.hypot(tx, ty, tz), at = .62 * N / Math.max(vt, .4)
      spingi(nx * N - tx * at, ny * N - ty * at, nz * N - tz * at, x, y, z); striscia = Math.max(striscia, Math.min(1, vt / 6 + .12 * (vt > .1))); if (vn < -1.6) this.colpo = Math.max(this.colpo, -vn)
    } this.striscia = striscia
    // fermo: la gomma tiene la posizione invece di scivolare piano sulle pendenze
    const sosta = com.gas < .02 && !com.nitro && !(this.cing && Math.abs(com.sterzo) > .03) && !com.piega && vel < .45 && toccano > 2 && Math.hypot(...w) < .3; if (sosta) { this.fermo ||= [...p]; const max = this.muMedio * M * g0 * .9; let hx = -M * 40 * (p[0] - this.fermo[0]) - M * 11 * v[0], hy = -M * 40 * (p[1] - this.fermo[1]) * .0, hz = -M * 40 * (p[2] - this.fermo[2]) - M * 11 * v[2]; const l = Math.hypot(hx, hz), s = l > max ? max / l : 1; F[0] += hx * s; F[1] += hy; F[2] += hz * s } else this.fermo = null
    // integrazione
    for (let i = 0; i < 3; i++) { const a = F[i] / M; this.acc[i] += (a - this.acc[i]) * Math.min(1, dt * 9); v[i] += a * dt; p[i] += v[i] * dt }
    const L = [0, 1, 2].map(i => (R[i] * Q[0] + R[3 + i] * Q[1] + R[6 + i] * Q[2]) / this.I[i]); for (let i = 0; i < 3; i++) w[i] = stringi(w[i] + (R[i * 3] * L[0] + R[i * 3 + 1] * L[1] + R[i * 3 + 2] * L[2]) * dt, -9, 9)
    const [a, b, c, e] = this.q, h = dt / 2; this.q = [a + h * (w[0] * e + w[1] * c - w[2] * b), b + h * (w[1] * e + w[2] * a - w[0] * c), c + h * (w[2] * e + w[0] * b - w[1] * a), e - h * (w[0] * a + w[1] * b + w[2] * c)]; const l = Math.hypot(...this.q); for (let i = 0; i < 4; i++) this.q[i] /= l; this.matrice()
    if (this.ostacoli) this.sbatti()
    if (!Number.isFinite(p[0] + p[1] + p[2] + this.q[0])) throw new Error('La simulazione è diventata instabile')
  }
  /** Le ruote dello stesso lato poggiano su un solo cingolo: hanno la stessa velocita' periferica. */
  accoppia(dt) { for (const s of [0, 1]) { let q = 0, n = 0; for (const r of this.ruote) if ((r.c[2] > 0) === !!s) { const k = r.tocca ? Math.max(.05, r.N / r.W0) : .05; q += r.w * r.raggio * k; n += k } const v = q / n, p = this.piste[s]; p.w = v; p.giro += v * dt; for (const r of this.ruote) if ((r.c[2] > 0) === !!s) { r.w = v / r.raggio; r.giro = p.giro / r.raggio } } }
  /** Gli alberi in piedi sono cilindri verticali, il veicolo e' un rettangolo orientato. */
  sbatti() {
    const { R, p, v, w, dati, G, cg, M } = this, x0 = G.min[0] - cg[0], x1 = G.max[0] - cg[0], W = dati.larghezza / 2, r0 = Math.hypot(Math.max(-x0, x1), W)
    for (const o of this._O) {
      if (o.tipo > 1) continue
      const dx = o.x - p[0], dz = o.z - p[2]; if (dx * dx + dz * dz > (r0 + o.r) ** 2 || p[1] - cg[1] + .25 > o.y + o.h || p[1] + 2 < o.y) continue
      const fl = Math.hypot(R[0], R[6]) || 1, ax = R[0] / fl, az = R[6] / fl, lx = dx * ax + dz * az, lz = -dx * az + dz * ax, qx = stringi(lx, x0, x1), qz = stringi(lz, -W, W); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez); if (d >= o.r) continue
      let nx, nz, pen; if (d > 1e-4) { nx = -ex / d; nz = -ez / d; pen = o.r - d } else { const s = [[lx - x0, 1, 0], [x1 - lx, -1, 0], [lz + W, 0, 1], [W - lz, 0, -1]].sort((a, b) => a[0] - b[0])[0]; nx = s[1]; nz = s[2]; pen = s[0] + o.r }
      const NX = nx * ax - nz * az, NZ = nx * az + nz * ax, rx = qx * ax - qz * az, rz = qx * az + qz * ax, vx = v[0] + w[1] * rz, vz = v[2] - w[1] * rx, vn = vx * NX + vz * NZ; p[0] += NX * pen; p[2] += NZ * pen; if (vn >= 0) continue
      const c = rz * NX - rx * NZ, j = -(1.18) * vn / (1 / M + c * c / this.I[1]); v[0] += NX * j / M; v[2] += NZ * j / M; w[1] += c * j / this.I[1]; this.colpo = Math.max(this.colpo, -vn); this.fermo = null
    }
  }
}
