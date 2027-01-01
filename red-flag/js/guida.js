// Guida arcade: l'auto accelera e frena da sola, chi gioca sterza. Pura, si prova con node.
import { KARST } from './veicoli.js'
import { punto, sullaPista, quota, quotaA, conca, LUNGHEZZA, STRADA, RAMPE, RAMPA, lim, liscio } from './pista.js'
export const VMAX = 28.5, PESO = 13, SOGLIA = .4, PASSO_AUTO = 3.02
// ---- bandiere: stanno ferme; passandoci accanto, a qualunque distanza, sono loro a volare sull'auto ----
export const BANDIERE = [{ s: .155 * LUNGHEZZA, lato: 4.4 }, { s: RAMPE[1] + 17, lato: 0 }, { s: .64 * LUNGHEZZA, lato: 4.2 }, { s: .885 * LUNGHEZZA, lato: -4.4 }]
/** presa l'ultima bandiera il nitro resta acceso fino al traguardo */
export const FINALE = BANDIERE[3].s + 6
const giro = a => Math.atan2(Math.sin(a), Math.cos(a))

/** c = carattere del veicolo, vedi veicoli.js */
export function nuovaAuto(s = -16, c = KARST.c) {
  const p = punto(s), q = { s: s < 0 ? s + LUNGHEZZA : s }; sullaPista(p.x, p.z, q); return { c, x: p.x, z: p.z, a: p.a, y: quotaA(s), vx: 0, vz: 0, v: 0, deriva: 0, sterzo: 0, volta: 0, acc: 0, fuori: 0, urto: 0, frena: false, vy: 0, aria: false, stacco: false, atterra: 0, traverso: 0, carica: 0, turbo: 0, extra: 0, finale: 0, fango: 0, scatto: 0, prog: s, s: s < 0 ? s + LUNGHEZZA : s, lato: 0, d: 0, w: 40, q }
}
/** velocita' giusta per le curve in arrivo */
export function velocitaCurva(s, max = VMAX, presa = 7.6) {
  let m = max; for (let d = 0; d < 70; d += 5) { const k = Math.abs(punto(s + d).k), vc = Math.sqrt(presa / Math.max(k, 1e-4)); m = Math.min(m, Math.sqrt(vc * vc + 2 * 7 * d)) } return Math.max(9, m)
}
/** c = { sterzo -1..1, freno 0..1, via bool } */
export function passo(o, c, dt) {
  const M = o.c, VMAX = M.vmax, prima = o.prog, q = sullaPista(o.x, o.z, o.q); if (q.d < 500) { let ds = q.s - ((o.prog % LUNGHEZZA) + LUNGHEZZA) % LUNGHEZZA; if (ds > LUNGHEZZA / 2) ds -= LUNGHEZZA; if (ds < -LUNGHEZZA / 2) ds += LUNGHEZZA; if (Math.abs(ds) < 60) o.prog += ds }
  o.s = q.s; o.lato = q.lato; o.d = q.d; o.w = q.w
  o.stacco = false; o.atterra = 0; o.scatto = 0
  // sul ciglio di una rampa si decolla con la pendenza che si ha sotto le ruote
  if (!o.aria && o.v > 13 && q.d < RAMPA.larga + 1) for (const r of RAMPE) if (prima < r && o.prog >= r && o.prog - r < 5) { o.aria = o.stacco = true; o.vy = o.v * 2 * RAMPA.alta / RAMPA.lunga }
  // tratto finale: nitro sempre acceso, con piu' presa e meno castigo fuori strada per reggerlo
  if (c.via && o.prog >= FINALE) { if (!o.finale) { o.finale = 1; o.scatto = 1 } o.turbo = Math.max(o.turbo, .5); o.carica = 0 }
  // fango: qualche chilometro all'ora in meno e il posteriore che scivola
  o.fango = o.aria ? 0 : liscio(.3, .7, conca(q.s, q.lato))
  const t = punto(o.s), fuori = o.aria ? 0 : liscio(STRADA + .5, STRADA + 4, q.d), max = VMAX + (o.extra = o.turbo > 0 ? M.turbo : Math.max(0, o.extra - 7 * dt)) - M.fango * o.fango; o.fuori = fuori
  // motore
  const vc = velocitaCurva(o.s, max, o.finale ? 23 : 7.6 * M.presa); let vt = c.via ? Math.min(vc, max - (max - (o.finale ? M.fuori + 11 : M.fuori)) * fuori) : 0; vt *= 1 - .85 * (c.freno || 0)
  let acc = lim((vt - o.v) * 2.2, c.via ? -11 : -8, o.turbo > 0 ? 13 * M.spinta : (6.5 - 3.6 * (o.v / VMAX)) * M.spinta); if (o.aria) acc = 0; o.acc = acc; o.frena = acc < -2.5 && !(c.via && (o.extra > 0 || o.fango > 0 || o.finale) && vc >= max - 5) || (c.freno || 0) > .2
  // sterzo: piu' duro in velocita', con un aiuto che raddrizza quando non si tocca niente
  o.sterzo += (lim(c.sterzo, -1, 1) - o.sterzo) * Math.min(1, dt * 9)
  // turbo: si carica tenendo la curva di traverso, parte raddrizzando
  const piega = Math.abs(o.sterzo), dietro = c.via && !o.finale && !o.aria && o.v > 12 && piega > .58 && q.d < STRADA + 2.5
  o.traverso += ((dietro ? 1 : 0) - o.traverso) * Math.min(1, dt * 5); o.turbo = Math.max(0, o.turbo - dt)
  if (dietro) o.carica = Math.min(1, o.carica + dt * (.18 + .42 * piega)); else if (piega < .28 && !o.aria) { if (o.carica >= SOGLIA) { o.scatto = o.carica; o.turbo = .8 + 1.4 * o.carica } o.carica = 0 }
  const err = giro(t.a - lim(q.lato * .03, -.5, .5) * liscio(3, 12, q.d) - o.a), curva = (1 + .22 * o.traverso) / (13 + o.v * o.v * (o.finale ? .040 / Math.max(1, M.presa) : .062 / M.presa)), quieto = 1 - Math.min(1, Math.abs(o.sterzo) * 1.6), contro = Math.abs(err) > 1.25 ? 1 : 0
  let w = o.sterzo * curva * o.v; w += t.k * o.v * .25 * quieto + err * (.6 * quieto + 1.8 * contro) * Math.min(1, o.v / 6)
  if (o.aria) w *= .3; o.volta += (w - o.volta) * Math.min(1, dt * 8); o.a = giro(o.a + o.volta * dt)
  // le gomme riallineano la velocita' al muso: quel che resta e' la derapata
  const fx = Math.cos(o.a), fz = Math.sin(o.a); let vf = o.vx * fx + o.vz * fz, vl = -o.vx * fz + o.vz * fx
  vf = Math.max(0, vf + acc * dt); vl *= Math.exp(-dt * (o.aria ? .2 : 4.6 - 1.6 * fuori - 2.3 * o.traverso - 1.9 * o.fango * (1 - o.traverso)))
  // pareti morbide: rimandano dentro senza fermare
  const orlo = q.w - 2.35 - M.corpo; o.urto = 0
  if (q.d > orlo) { const l = Math.sign(q.lato), nx = -Math.sin(t.a) * -l, nz = Math.cos(t.a) * -l, p = Math.min(3, q.d - orlo); let ux = vf * fx - vl * fz, uz = vf * fz + vl * fx; const e = -(ux * nx + uz * nz); if (e > 0) { ux += nx * e * 1.15; uz += nz * e * 1.15; o.urto = e }
    o.x += nx * p * Math.min(1, dt * 5); o.z += nz * p * Math.min(1, dt * 5); o.a = giro(o.a + giro(t.a - l * .06 - o.a) * Math.min(1, dt * 3)); vf = (ux * fx + uz * fz) * (1 - Math.min(.5, dt * 1.2)); vl = -ux * fz + uz * fx }
  o.vx = vf * fx - vl * fz; o.vz = vf * fz + vl * fx; o.x += o.vx * dt; o.z += o.vz * dt; o.v = vf; o.deriva = vl
  const g = quota(o.x, o.z); if (o.aria) { o.vy -= PESO * dt; o.y += o.vy * dt; if (o.y <= g) { o.atterra = Math.max(.5, -o.vy); o.aria = false; o.vy = 0; o.y = g } } else o.y = g; return o
}


export const nuoveBandiere = () => BANDIERE.map(b => { const p = punto(b.s, b.lato); return { ...b, x: p.x, z: p.z, y: quotaA(b.s, b.lato), presa: false } })
/** true nel momento in cui viene presa */
export function tocca(b, o) { if (b.presa || (Math.hypot(o.x - b.x, o.z - b.z) > 2.9 && o.prog < b.s - .3)) return false; b.presa = true; return true }
