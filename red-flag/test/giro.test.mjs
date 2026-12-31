import test from 'node:test'
import assert from 'node:assert/strict'
import { LUNGHEZZA, STRADA, RAMPE, RAMPA, CONCHE, CONCA, conca, TRATTO as T, punto, quota, sullaPista, lim } from '../js/pista.js'
import { nuovaFrana, passoFrana, FRANA, OSTACOLI, PIEDE, ARRIVO } from '../js/frana.js'
import { nuovaAuto, passo, nuoveBandiere, tocca, BANDIERE, FINALE, VMAX } from '../js/guida.js'

const DT = 1 / 60
/** corre un giro intero con un pilota finto e racconta com'e' andata */
function giro(pilota, max = 420) {
  const o = nuovaAuto(), b = nuoveBandiere(), prese = [], voli = [], turbi = [], f = nuovaFrana(), ev = {}; let vicino = 99, t = 0, dMax = 0, urti = 0, fuori = 0, vs = 0, n = 0
  while (o.prog < LUNGHEZZA && t < max) { passo(o, { via: true, ...pilota(o, b, t) }, DT); passoFrana(f, o, DT); for (const e of f.eventi) { ev[e.tipo] = (ev[e.tipo] || 0) + 1; if (e.tipo === 'schianto') ev.dopo = o.prog - FRANA.pilastro } for (const m of [...f.ostacoli, ...f.schegge]) if (m.stato && m.y < o.y + 3) vicino = Math.min(vicino, Math.hypot(o.x - m.x, o.z - m.z) - m.r * .85 - 1.05); t += DT; n++; vs += o.v; dMax = Math.max(dMax, o.d - o.w); if (o.urto > 1) urti++; if (o.stacco) voli.push({ da: o.prog, t }); if (o.atterra) { const v = voli.at(-1); v.t = t - v.t; v.m = o.prog - v.da } if (o.scatto) turbi.push(o.turbo); if (o.fuori > .5) fuori += DT; b.forEach((x, i) => { if (tocca(x, o)) prese.push(i) }) }
  return { t, prese, dMax, urti, fuori, media: vs / n * 3.6, voli, turbi, ev, vicino, prog: o.prog }
}
const verso = (o, lato) => { const p = punto(o.s + 9 + o.v * .55, lato), a = Math.atan2(p.z - o.z, p.x - o.x) - o.a; return { sterzo: lim(Math.atan2(Math.sin(a), Math.cos(a)) * 3.2, -1, 1) } }
const mostra = (t, r) => t.diagnostic(`${r.t.toFixed(1)} s, media ${r.media.toFixed(0)} km/h, prese ${r.prese}, fuori strada ${r.fuori.toFixed(1)} s, urti ${r.urti}, oltre il bordo ${r.dMax.toFixed(1)} m, salti ${r.voli.map(v => v.t.toFixed(2) + ' s ' + v.m.toFixed(0) + ' m')}, turbo ${r.turbi.length}, frana ${r.ev.botta || 0} massi, urti ${r.ev.urto || 0}, sfiorata a ${r.vicino.toFixed(1)} m, pilastro ${r.ev.dopo?.toFixed(1)} m dietro`)

test('la pista e\' chiusa, liscia e senza incroci', t => {
  let k = 0, p = 0, sep = 1e9
  for (let i = 0; i < T.N; i++) { k = Math.max(k, Math.abs(T.K[i])); p = Math.max(p, Math.abs(T.Y[(i + 5) % T.N] - T.Y[i]) / (5 * T.h)); for (let j = i + 150; j < T.N - 150 + Math.min(i, 150); j += 3) if (Math.min(j - i, T.N - j + i) > 150) sep = Math.min(sep, Math.hypot(T.X[i] - T.X[j], T.Z[i] - T.Z[j])) }
  t.diagnostic(`lunga ${LUNGHEZZA.toFixed(0)} m, raggio minimo ${(1 / k).toFixed(0)} m, pendenza massima ${(p * 100).toFixed(1)}%, tratti lontani almeno ${sep.toFixed(0)} m`)
  assert.ok(1 / k > 22); assert.ok(p < .16); assert.ok(sep > 105)
})
test('il punto piu\' vicino ritrova s e lato', () => { for (let s = 3; s < LUNGHEZZA; s += 37) for (const l of [-11, -3, 4, 12]) { const p = punto(s, l), q = sullaPista(p.x, p.z); assert.ok(Math.abs(q.lato - l) < .5, `${s} ${l} ${q.lato}`) } })
test('il terreno e\' continuo e la strada resta libera', () => {
  for (let s = 0; s < LUNGHEZZA; s += 3) { if (RAMPE.some(r => s > r - RAMPA.lunga - 1 && s < r + RAMPA.dopo + 1) || CONCHE.some(c => Math.abs(s - c) < CONCA.lunga * 1.3)) continue; for (const l of [-STRADA, 0, STRADA]) { const p = punto(s, l); assert.ok(Math.abs(quota(p.x, p.z) - p.y) < .5, `strada a ${s}`) } 
    let q = null; const p0 = punto(s); for (let l = -84; l <= 84; l += .5) { const p = punto(s, l), h = quota(p.x, p.z); assert.ok(Number.isFinite(h)); if (Math.abs(l) < p0.w - 3.4 && q !== null && Math.abs(h - q) > 1.2) assert.fail(`scalino nel corridoio a s=${s} lato=${l}`); if (q !== null && Math.abs(h - q) > 22) assert.fail(`salto di ${(h - q).toFixed(1)} a s=${s} lato=${l}`); q = h } }
})
test('chi guida bene fa il giro in circa 3 minuti', t => { const r = giro(o => verso(o, 0)); mostra(t, r); assert.ok(r.t > 150 && r.t < 200); assert.equal(r.prese.length, 4); assert.equal(r.voli.length, 4); for (const v of r.voli) assert.ok(v.t > .8 && v.t < 1.7 && v.m < 60) })
test('chi prova a schivarle le prende lo stesso', t => { for (const m of [6, 9]) { const r = giro((o, b) => { const x = b.find(x => !x.presa); if (!x || x.s - o.prog > 80) return verso(o, 0); return verso(o, sullaPista(x.x, x.z).lato > o.lato ? -m : m) }); mostra(t, r); assert.equal(r.prese.length, 4) } })
test('chi butta l\'auto nelle curve si guadagna il turbo', t => { let b = 0; const r = giro(o => { const p = punto(o.s + 14, 0), k = punto(o.s + 6).k, a = Math.atan2(p.z - o.z, p.x - o.x) - o.a, e = Math.atan2(Math.sin(a), Math.cos(a)); return { sterzo: Math.abs(k) > 1 / 110 && Math.abs(e) > .02 ? Math.sign(e) * .9 : lim(e * 2.4, -.25, .25) } }); mostra(t, r); assert.ok(r.turbi.length >= 4); assert.ok(r.t > 140); assert.equal(r.prese.length, 4) })
test('chi guida a caso arriva comunque in fondo con tutte', t => { for (let g = 1; g < 7; g++) { let x = g * 9973, st = 0; const c = () => (x = Math.imul(x, 48271) & 0x7fffffff) / 0x7fffffff; const r = giro((o, b, t) => { if (c() < .03) st = c() * 2 - 1; return { sterzo: st } }); mostra(t, r); assert.ok(r.prog >= LUNGHEZZA, 'non arriva'); assert.equal(r.prese.length, 4); assert.ok(r.dMax < 3) } })
test('chi non tocca niente arriva in fondo', t => { const r = giro(() => ({ sterzo: 0 })); mostra(t, r); assert.ok(r.prog >= LUNGHEZZA); assert.equal(r.prese.length, 4) })
test('le bandiere partono sulla strada', () => BANDIERE.forEach(b => assert.ok(Math.abs(b.lato) < STRADA)))
test('la frana si schiva per un soffio e non blocca nessuno', t => {
  // pilota che guarda i massi e sceglie il lato libero
  const r = giro((o, b, tt) => { const s = o.s; let l = 0; if (o.prog > FRANA.da && o.prog < FRANA.a) { const n = OSTACOLI.find(d => Math.abs(d[1]) < 4 && FRANA.da + d[0] > o.prog - 3); if (n) l = -Math.sign(n[1]) * 1.6 } return verso(o, l) })
  mostra(t, r); assert.ok((r.ev.urto || 0) <= 1); assert.ok(r.vicino < 2.5); assert.ok(r.ev.dopo > 0 && r.ev.dopo < 16); assert.equal(r.ev.schianto, 1); assert.equal(r.ev.fine, 1); assert.ok(ARRIVO > .6 && ARRIVO < 1.3)
})
test('le conche di fango rallentano poco e il finale e\' tutto nitro', t => {
  for (const c of CONCHE) { assert.ok(conca(c, 0) > .95); assert.ok(RAMPE.every(r => Math.abs(r - c) > 60) && (c < FRANA.da - 60 || c > FRANA.a + 60) && BANDIERE.every(b => Math.abs(b.s - c) > 60)) }
  const o = nuovaAuto(), giu = [], prima = []; let tt = 0, spento = 0, min = 99, fuori = 0, dentro = false, v0 = 0, freni = 0, urti = 0, t0 = 0
  while (o.prog < LUNGHEZZA && tt < 300) { passo(o, { via: true, ...verso(o, 0) }, DT); tt += DT; if (o.fango > .05) { if (!dentro) { dentro = true; v0 = o.v; min = o.v } min = Math.min(min, o.v); if (o.frena) freni++ } else if (dentro) { dentro = false; giu.push(v0 - min); prima.push(v0) }
    if (o.prog > FINALE + 1) { t0 += DT; if (o.turbo <= 0) spento++; if (o.fuori > .5) fuori += DT; if (o.urto > 1) urti++; if (o.frena) freni++ } }
  t.diagnostic(`nel fango perde ${giu.map((g, i) => (g * 3.6).toFixed(0) + ' km/h su ' + (prima[i] * 3.6).toFixed(0))}; finale di ${t0.toFixed(1)} s, all'arrivo ${(o.v * 3.6).toFixed(0)} km/h, fuori strada ${fuori.toFixed(1)} s, urti ${urti}`)
  assert.equal(giu.length, 3); for (const g of giu) assert.ok(g > .3 && g < 5); assert.equal(spento, 0); assert.equal(freni, 0); assert.ok(o.v > VMAX + 4); assert.ok(fuori < 1); assert.equal(urti, 0)
})
