// Le tre scene del circo come pura logica, si provano con node: il cannone che spara l'auto, l'elefante sulla palla
// che la insegue, il buio in sala. passoScene si chiama dopo passo() e passoFrana(); la parte visiva sta in teatro.js.
import { SCENE, TRATTI, punto, quota, quotaA, lim, liscio, mescola } from './pista.js'
export { SCENE, TRATTI }
export { creaTeatro } from './teatro.js'

// ---------- cannone: la canna parte a `canna`, l'auto si ferma a `carica`, esce da `bocca` e atterra ad `arrivo` ----------
export const CANNONE = { da: 1632, canna: 1650, carica: 1662, bocca: 1681, arrivo: 1798, pendenza: .42, arco: 15 }
/** quota dell'auto dentro la canna e in volo */
export function quotaTiro(s) {
  const C = CANNONE, y0 = quotaA(C.canna); if (s <= C.canna) return quotaA(s); const su = y0 + (Math.min(s, C.bocca) - C.canna) * C.pendenza; if (s <= C.bocca) return su
  const u = (s - C.bocca) / (C.arrivo - C.bocca); return mescola(su, quotaA(C.arrivo), u) + 4 * C.arco * u * (1 - u)
}
// ---------- elefante: la palla cade dietro, insegue, travolge i birilli e salta di sotto ----------
export const ELEFANTE = { da: 1958, via: 2146, raggio: 5, birilli: [[2036, -6.5], [2040, 6.2], [2052, -4.6], [2056, 7.4], [2068, 4.4], [2071, -7.6], [2084, -5.0], [2088, 5.4], [2099, 7.8], [2102, -7.2], [2114, 4.6], [2118, -4.4]] }
// ---------- buio ----------
export const BUIO = { da: 2338, a: 2612 }

export function nuoveScene() {
  return { eventi: [], can: { stato: 0, t: 0, s: 0, lato: 0, v: 0, conta: 0 }, buio: { stato: 0, k: 0 },
    ele: { stato: 0, t: 0, s: 0, d: 60, lato: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, giro: 0, a: 0, birilli: ELEFANTE.birilli.map(([s, lato]) => { const p = punto(s, lato); return { s, lato, x: p.x, y: quotaA(s, lato), z: p.z, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, gx: 0, gz: 0, giu: false } }) } }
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
/** fa volare un birillo nella direzione di chi lo urta */
function abbatti(b, vx, vz, f) { const k = .7 + .6 * Math.abs(Math.sin(b.s * 7)); b.giu = true; b.vx = vx * .75 * k + Math.sin(b.s) * 4; b.vz = vz * .75 * k + Math.cos(b.s * 3) * 4; b.vy = 6 + 5 * k; b.gx = 5 * Math.sin(b.s * 5); b.gz = 7 * k; f.eventi.push({ scena: 'elefante', tipo: 'birillo', x: b.x, y: b.y + 1, z: b.z }) }
function elefante(f, o, dt) {
  const e = f.ele, K = ELEFANTE, M = o.c, dice = tipo => f.eventi.push({ scena: 'elefante', tipo, x: e.x, y: e.y, z: e.z }); if (!e.stato) { if (o.prog < K.da || o.prog > K.via) return; Object.assign(e, { stato: 1, t: 0, d: 30 + 2.5 * M.semi, lato: lim(o.lato, -4, 4), y: quotaA(o.prog - 30) + 36, vy: -20 }); dice('inizio') }
  e.t += dt; const minimo = 18 + 3 * M.semi
  if (e.stato < 3) {
    e.d += (minimo - e.d) * Math.min(1, dt * .55); e.s = o.prog - e.d; e.lato += (lim(o.lato, -6, 6) - e.lato) * Math.min(1, dt * .9); const p = punto(e.s, e.lato), g = quota(p.x, p.z) + K.raggio; e.vy -= 30 * dt; e.y += e.vy * dt; if (e.y < g) { if (e.vy < -5) { dice('rimbalzo'); e.vy *= -.42; e.stato = 2 } else e.vy = 0; e.y = g }
    e.x = p.x; e.z = p.z; e.a = p.a; e.giro += o.v / K.raggio * dt; e.v = o.v; if (e.s > K.via) { const l = -1, v = Math.max(16, o.v * .8); e.stato = 3; e.t = 0; e.vx = Math.cos(p.a) * v - Math.sin(p.a) * l * 15; e.vz = Math.sin(p.a) * v + Math.cos(p.a) * l * 15; e.vy = 15; dice('salto') }
  } else if (e.stato === 3) { e.vy -= 20 * dt; e.x += e.vx * dt; e.z += e.vz * dt; e.y += e.vy * dt; e.giro += 5 * dt; if (e.y < K.raggio) { e.y = K.raggio; if (e.vy < -6) { dice('tonfo'); e.vy *= -.5; e.vx *= .6; e.vz *= .6 } else { e.vy = 0; e.vx *= Math.exp(-dt); e.vz *= Math.exp(-dt) } } }
  const ca = Math.cos(o.a), sa = Math.sin(o.a)
  for (const b of e.birilli) {
    if (!b.giu) { if (o.prog > b.s - 30) { const q = lim((b.x - o.x) * ca + (b.z - o.z) * sa, -M.semi - .9, M.semi + .9); if (Math.hypot(o.x + ca * q - b.x, o.z + sa * q - b.z) < M.corpo + .55 && Math.abs(o.y - b.y) < 2.5) { abbatti(b, o.vx, o.vz, f); o.vx *= .985; o.vz *= .985 } else if (e.stato === 2 && e.s > b.s - 4 && Math.abs(e.lato - b.lato) < K.raggio + 4) abbatti(b, Math.cos(e.a) * o.v, Math.sin(e.a) * o.v, f) } }
    else if (b.y > -20) { b.vy -= 18 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.gx * dt; b.rz += b.gz * dt }
  }
}
function buio(f, o, dt) {
  const b = f.buio, B = BUIO, dice = tipo => f.eventi.push({ scena: 'buio', tipo, x: o.x, y: o.y, z: o.z }); if (!b.stato && o.prog > B.da && o.prog < B.a) { b.stato = 1; dice('spento') } else if (b.stato === 1 && o.prog >= B.a) { b.stato = 2; dice('acceso') }
  b.k += ((b.stato === 1 ? 1 : 0) - b.k) * Math.min(1, dt * (b.stato === 1 ? 9 : 5)); if (b.k < .002) b.k = 0
}
/** da chiamare a ogni passo della fisica; restituisce quello che e' appena successo */
export function passoScene(f, o, dt) { f.eventi.length = 0; if (SCENE.has('cannone')) cannone(f, o, dt); if (SCENE.has('elefante')) elefante(f, o, dt); if (SCENE.has('buio')) buio(f, o, dt); return f.eventi }
