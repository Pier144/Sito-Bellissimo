// La frana tra le montagne: massi che cadono dalle pareti, un pilastro che crolla sopra la strada. Pura, si prova con node.
// Tutto e' legato al tempo che manca all'auto per arrivare, cosi' si passa sempre per un soffio.
import { punto, quota, quotaA, ZONA_FRANA, lim, liscio, mescola } from './pista.js'
export const FRANA = ZONA_FRANA, SCHEGGE = 26, PEZZI = 5, ALTO = 34
let seme; const caso = () => (seme = Math.imul(seme, 48271) & 0x7fffffff) / 0x7fffffff, tra = (a, b) => a + (b - a) * caso()

// i massi che restano sulla strada: distanza dall'inizio, lato di arrivo, raggio
export const OSTACOLI = [[44, 3.6, 1.6], [56, 7.4, 1.2], [70, -7.8, 1.5], [100, -3.5, 1.8], [118, -8.2, 1.3], [138, 8.6, 1.6], [150, -8.8, 1.8], [182, 3.6, 1.8], [194, 7.6, 1.1], [212, -8.0, 1.5], [238, -3.5, 1.9], [262, 8.4, 1.4], [284, -8.6, 1.7]]     // i quattro a meno di 4 m dal centro sono sui rettilinei

/** un volo: parte dalla parete in alto, picchia a terra, rimbalza e si ferma */
function lancia(m, s, lato, r, da, tempo) {
  const p = punto(s, lato), w = punto(s).w, q = punto(s + tra(-7, 7), da * (w + tra(3, 7))), b = punto(s + tra(-2, 2), mescola(da * w, lato, .62))
  Object.assign(m, { r, s, preme: 0, t: 0, tempo, stato: 1, ax: q.x, az: q.z, ay: Math.max(quota(q.x, q.z), punto(s).y + 9) + r * .5, bx: b.x, bz: b.z, by: quota(b.x, b.z) + r * .6, x: q.x, y: 0, z: q.z, fx: p.x, fz: p.z, fy: quota(p.x, p.z) + r * .45, g: tra(3, 7) * (caso() < .5 ? -1 : 1), g2: tra(-4, 4), rx: tra(0, 6), rz: tra(0, 6), colpo: 0 }); m.y = m.ay
}
export function nuovaFrana() {
  seme = 4711; const vuoto = () => ({ stato: 0, r: 1, x: 0, y: -99, z: 0, rx: 0, rz: 0, colpo: 0 })
  return { attiva: false, finita: false, t: 0, ostacoli: OSTACOLI.map(([d, l, r]) => ({ ...vuoto(), s: FRANA.da + d, lato: l, r })), schegge: Array.from({ length: SCHEGGE }, vuoto), volanti: [[86, 1, 2.3], [166, -1, 2.6], [226, 1, 2.4]].map(([d, da, r]) => ({ ...vuoto(), s: FRANA.da + d, da, r, tempo: 1.5 })), quale: 0, attesa: 0, pilastro: { stato: 0, t: 0, angolo: 0, pezzi: Array.from({ length: PEZZI }, (_, i) => ({ i, y: 0, v: 0, a: 0, giu: false })) }, eventi: [] }
}
function muovi(m, dt, f) {
  if (m.stato !== 1) return; m.t += dt; const k = m.t / m.tempo, c = .66; m.rx += m.g * dt; m.rz += m.g2 * dt
  if (k < c) { const u = k / c; m.x = mescola(m.ax, m.bx, u); m.z = mescola(m.az, m.bz, u); m.y = mescola(m.ay, m.by, u * u) + Math.sin(u * Math.PI) * 1.2 }
  else { if (!m.colpo) { m.colpo = 1; f.eventi.push({ tipo: 'botta', x: m.bx, y: m.by, z: m.bz, r: m.r }) } const u = Math.min(1, (k - c) / (1 - c)); m.x = mescola(m.bx, m.fx, u); m.z = mescola(m.bz, m.fz, u); m.y = mescola(m.by, m.fy, u) + 4 * u * (1 - u) * 1.5; if (u >= 1) { m.stato = 2; f.eventi.push({ tipo: 'posa', x: m.fx, y: m.fy, z: m.fz, r: m.r }) } }
}
/** un masso non ferma l'auto: la fa rimbalzare di lato e le toglie un po' di slancio */
function urta(m, o, f, dt) {
  if (!m.stato || m.r < .25 || m.y > o.y + 2.4 + m.r) return; const M = o.c, ca = Math.cos(o.a), sa = Math.sin(o.a), q = M.semi ? lim((m.x - o.x) * ca + (m.z - o.z) * sa, -M.semi, M.semi) : 0, dx = o.x + ca * q - m.x, dz = o.z + sa * q - m.z, d = Math.hypot(dx, dz), R = m.r * .85 + M.corpo; if (d >= R || d < 1e-3) return
  if (M.peso >= 3 || m.preme > FRANA.scoppia) { f.eventi.push({ tipo: 'schiaccia', x: m.x, y: m.y, z: m.z, r: m.r }); m.r = .2; m.stato = 3; o.vx *= .97; o.vz *= .97; o.v *= .97; return }     // i mezzi pesanti ci passano sopra; nel circo le palle scoppiano anche a chi ci resta contro
  m.preme = (m.preme || 0) + dt; if (m.preme > .45) { m.r *= Math.exp(-dt * 3.2); if (Math.random() < dt * 14) f.eventi.push({ tipo: 'posa', x: m.x, y: m.y, z: m.z, r: m.r }) }     // chi ci resta contro lo sbriciola: nessuno rimane incastrato
  const c = Math.cos(o.a), s = Math.sin(o.a), l = Math.abs(-dx * s + dz * c) < .15 ? (o.lato > 0 ? -1 : 1) : Math.sign(-dx * s + dz * c), nx = mescola(dx / d, -s * l, .55), nz = mescola(dz / d, c * l, .55), n = Math.hypot(nx, nz) || 1, e = -(o.vx * nx + o.vz * nz) / n
  o.x += nx / n * (R - d) * 1.02; o.z += nz / n * (R - d) * 1.02; if (e > 0) { o.vx += nx / n * e * 1.12; o.vz += nz / n * e * 1.12; o.vx *= .93; o.vz *= .93; if (e > 1.5) f.eventi.push({ tipo: 'urto', x: (o.x + m.x) / 2, y: o.y + .8, z: (o.z + m.z) / 2, r: e }) } o.v = Math.max(0, o.vx * c + o.vz * s)
}
export function passoFrana(f, o, dt) {
  f.eventi.length = 0; if (!f.attiva) { if (f.finita || o.prog < FRANA.da - 14 || o.prog > FRANA.a) return f; f.attiva = true; f.eventi.push({ tipo: 'inizio' }) } f.t += dt
  const v = Math.max(12, o.v)
  // massi in strada: atterrano poco prima che arrivi l'auto, sempre con una via libera
  for (const m of f.ostacoli) { if (!m.stato && m.s - o.prog < v * 2.15) { lancia(m, m.s, m.lato, m.r, Math.sign(m.lato), 1.35); f.eventi.push({ tipo: 'stacco', x: m.ax, y: m.ay, z: m.az, r: m.r }) } muovi(m, dt, f); urta(m, o, f, dt) }
  // schegge: cadono appena dietro o di fianco all'auto, dove sta passando adesso
  if (o.prog < FRANA.a - 8 && o.v > 13) { f.attesa -= dt; if (f.attesa <= 0) { f.attesa = tra(.13, .30); const m = f.schegge[f.quale++ % SCHEGGE], T = tra(.8, 1.1), lato = caso() < .5 ? -1 : 1, r = tra(.5, 1.9), meta = lato * tra(5.6 + r * .7, Math.max(8, o.w - 1.5)); lancia(m, o.prog + v * T + tra(4, 17), meta, r, lato, T); f.eventi.push({ tipo: 'stacco', x: m.ax, y: m.ay, z: m.az, r }) } }
  // tre massi enormi saltano da una parete all'altra proprio sopra il tetto
  for (const m of f.volanti) {
    if (!m.stato && (m.s - o.prog) / v < m.tempo * .5 + .16) { const w = punto(m.s).w, a = punto(m.s, m.da * (w + 6)), b = punto(m.s, -m.da * (w - .5)); Object.assign(m, { stato: 1, t: 0, ax: a.x, az: a.z, ay: punto(m.s).y + 15, bx: b.x, bz: b.z, by: quota(b.x, b.z) + m.r * .5 }); f.eventi.push({ tipo: 'volo', x: a.x, y: m.ay, z: a.z, r: m.r }) }
    if (m.stato === 1) { m.t += dt; const k = Math.min(1, m.t / m.tempo); m.rx += 4 * dt; m.rz += 2.6 * dt; m.x = mescola(m.ax, m.bx, k); m.z = mescola(m.az, m.bz, k); m.y = mescola(m.ay, m.by, k) + 9 * k * (1 - k); if (k >= 1) { m.stato = 2; f.eventi.push({ tipo: 'botta', x: m.bx, y: m.by, z: m.bz, r: m.r * 1.5 }) } }
  }
  for (const m of f.schegge) { muovi(m, dt, f); if (m.stato === 2) urta(m, o, f, dt) }
  // il pilastro si inclina mentre l'auto arriva, tocca la parete opposta quando e' appena passata, poi si spezza
  const p = f.pilastro, manca = (FRANA.pilastro - o.prog) / v; if (FRANA.torre && !p.stato && manca < 3.1) { p.stato = 1; f.eventi.push({ tipo: 'pilastro' }) }
  if (p.stato === 1) { p.t += dt; const meta = lim((3.1 - manca) / 3.32, 0, 1); p.angolo = Math.max(p.angolo, ARRIVO * meta ** 2.1); if (!p.rallenta && manca < .42) { p.rallenta = true; f.eventi.push({ tipo: 'rallenta' }) } if (p.angolo >= ARRIVO * .995) { p.stato = 2; p.t = 0; f.eventi.push({ tipo: 'schianto' }) } }
  else if (p.stato === 2) { p.t += dt; for (const z of p.pezzi) { if (z.giu || p.t < .10 + z.i * .07) continue; z.v += 15 * dt; z.y -= z.v * dt; z.a += dt * (z.i % 2 ? 1.1 : -.9); const h = (z.i + .5) * ALTO / PEZZI * Math.cos(ARRIVO); if (z.y < -h + 1.4) { z.y = -h + 1.4; z.giu = true; f.eventi.push({ tipo: 'pezzo', i: z.i }) } } }
  if (o.prog > FRANA.a + 60) { f.attiva = false; f.finita = true; f.eventi.push({ tipo: 'fine' }) } return f
}
// il pilastro sta sul bordo sinistro e la punta arriva sulla parete destra
export const PIEDE = (() => { const p = punto(FRANA.pilastro), l = -(p.w - 1.2), q = punto(FRANA.pilastro, l); return { x: q.x, z: q.z, y: quotaA(FRANA.pilastro, l) - 1, a: p.a, lato: l } })(), ARRIVO = Math.asin(Math.min(.96, (Math.abs(PIEDE.lato) * 2 - 1.5) / ALTO))
