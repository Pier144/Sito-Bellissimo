// Le due scene speciali del circo come pura logica, si provano con node: il cannone che spara l'auto e il buio in sala. passoScene si chiama dopo passo() e passoFrana(); la parte visiva sta in teatro.js.
import { punto, quotaA, mescola } from './pista.js'
export { creaTeatro } from './teatro.js'

// ---------- cannone: la canna parte a `canna`, l'auto si ferma a `carica`, esce da `bocca` e atterra ad `arrivo` ----------
export const CANNONE = { da: 1632, canna: 1650, carica: 1662, bocca: 1681, arrivo: 1798, pendenza: .42, arco: 15 }
/** quota dell'auto dentro la canna e in volo */
export function quotaTiro(s) {
  const C = CANNONE, y0 = quotaA(C.canna); if (s <= C.canna) return quotaA(s); const su = y0 + (Math.min(s, C.bocca) - C.canna) * C.pendenza; if (s <= C.bocca) return su
  const u = (s - C.bocca) / (C.arrivo - C.bocca); return mescola(su, quotaA(C.arrivo), u) + 4 * C.arco * u * (1 - u)
}
// ---------- buio ----------
export const BUIO = { da: 2338, a: 2612 }

export function nuoveScene() {
  return { eventi: [], can: { stato: 0, t: 0, s: 0, lato: 0, v: 0, conta: 0 }, buio: { stato: 0, k: 0 } }
}
function cannone(f, o, dt) {
  const c = f.can, C = CANNONE, dice = (tipo, n) => f.eventi.push({ scena: 'cannone', tipo, n, x: o.x, y: o.y, z: o.z }); if (c.stato === 5) return
  if (!c.stato) { if (o.prog < C.da || o.prog > C.canna + 8) return; Object.assign(c, { stato: 1, t: 0, s: o.prog, lato: o.lato, v: Math.max(8, o.v) }); dice('carica') }
  c.t += dt
  if (c.stato === 1) { const manca = C.carica - c.s; c.v = Math.min(c.v, Math.max(1.6, Math.sqrt(2 * 13 * Math.max(0, manca)))); c.s = Math.min(C.carica, c.s + c.v * dt); c.lato *= Math.exp(-dt * 3.4); if (manca < .05) { c.stato = 2; c.t = 0; c.v = 0 } }
  else if (c.stato === 2) { const n = Math.floor(c.t / .62); if (n > c.conta - 1 && c.conta < 3) { c.conta++; dice('conta', 4 - c.conta) } if (c.t > 1.98) { c.stato = 3; c.t = 0; c.v = 64; dice('botto') } }
  else { c.v = mescola(c.v, 41, Math.min(1, dt * (c.s > C.bocca ? 2.6 : 0))); c.s += c.v * dt; if (c.stato === 3 && c.s > C.bocca) { c.stato = 4; c.t = 0; dice('volo') } }
  const p = punto(c.s, c.lato), y = quotaTiro(c.s), e = .5, pend = (quotaTiro(c.s + e) - quotaTiro(c.s - e)) / (2 * e), dentro = c.s > C.canna + .2
  Object.assign(o, { x: p.x, z: p.z, a: p.a, y, v: c.v, vx: Math.cos(p.a) * c.v, vz: Math.sin(p.a) * c.v, prog: c.s, s: c.s, lato: c.lato, d: Math.abs(c.lato), deriva: 0, volta: 0, sterzo: 0, carica: 0, traverso: 0, urto: 0, aria: dentro, stacco: false, atterra: 0, scatto: 0, vy: dentro ? Math.tan(Math.atan(pend) / .75) * Math.max(8, c.v) : 0 }); o.turbo = c.stato === 4 ? .3 : 0
  if (c.s >= C.arrivo) { c.stato = 5; o.y = quotaA(C.arrivo, c.lato) + .04; o.vy = -11.5; o.v = 33; o.vx = Math.cos(p.a) * 33; o.vz = Math.sin(p.a) * 33; o.turbo = 1.1; dice('arrivo') }
}
function buio(f, o, dt) {
  const b = f.buio, B = BUIO, dice = tipo => f.eventi.push({ scena: 'buio', tipo, x: o.x, y: o.y, z: o.z }); if (!b.stato && o.prog > B.da && o.prog < B.a) { b.stato = 1; dice('spento') } else if (b.stato === 1 && o.prog >= B.a) { b.stato = 2; dice('acceso') }
  b.k += ((b.stato === 1 ? 1 : 0) - b.k) * Math.min(1, dt * (b.stato === 1 ? 9 : 5)); if (b.k < .002) b.k = 0
}
/** da chiamare a ogni passo della fisica; restituisce quello che e' appena successo */
export function passoScene(f, o, dt) { f.eventi.length = 0; cannone(f, o, dt); buio(f, o, dt); return f.eventi }
