// Il circo: piani che non si toccano, e ogni veicolo che finisce il giro comunque lo si guidi.
import './circo.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const { LUNGHEZZA, TRATTO: T, STRADA, RAMPE, RAMPA, CONCHE, CONCA, GOBBE, ZONA_FRANA, punto, quota, quotaA, sullaPista, conca, lim } = await import('../js/pista.js')
const { nuoveScene, passoScene, SCENE, CANNONE, ELEFANTE, BUIO, quotaTiro } = await import('../js/scene.js'), { nuovaFrana, passoFrana } = await import('../js/frana.js'), { nuovaAuto, passo, nuoveBandiere, tocca, BANDIERE, FINALE } = await import('../js/guida.js'), { VEICOLI } = await import('../js/veicoli.js')
const DT = 1 / 60, verso = (o, l) => { const p = punto(o.s + 9 + o.v * .55, l), a = Math.atan2(p.z - o.z, p.x - o.x) - o.a; return lim(Math.atan2(Math.sin(a), Math.cos(a)) * 3.2, -1, 1) }
const giri = s => Math.min(...RAMPE.map(r => Math.abs(r - s)))
function giro(c, pilota) {
  const o = nuovaAuto(-16, c), b = nuoveBandiere(), f = nuovaFrana(), sc = nuoveScene(), r = { ev: {}, t: 0, prese: 0, urti: 0, massi: 0, voli: [], max: 0, fermo: 0, oltre: 0, salto: 0, freno: 0 }; let lento = 0, s0 = o.prog
  while (o.prog < LUNGHEZZA && r.t < 420) { passo(o, { via: true, sterzo: pilota(o) }, DT); passoFrana(f, o, DT); for (const e of f.eventi) { if (e.tipo === 'urto') r.urti++; else if (e.tipo === 'schiaccia') r.massi++; } for (const e of passoScene(sc, o, DT)) r.ev[e.scena + ' ' + e.tipo] = (r.ev[e.scena + ' ' + e.tipo] ?? 0) + 1
    r.t += DT; r.max = Math.max(r.max, o.v); r.oltre = Math.max(r.oltre, o.d - o.w); r.salto = Math.max(r.salto, Math.abs(o.prog - s0)); s0 = o.prog; if (o.stacco) r.voli.push({ da: o.prog, t: r.t }); if (o.atterra && r.voli.length && !(r.voli.at(-1).m >= 0)) { const v = r.voli.at(-1); v.t = r.t - v.t; v.m = o.prog - v.da; v.d = o.d; v.w = o.w }
    lento = o.v < 2 && r.t > 4 && sc.can.stato !== 2 ? lento + DT : 0; r.fermo = Math.max(r.fermo, lento); for (const x of b) if (tocca(x, o)) r.prese++ }
  return { ...r, arriva: o.prog >= LUNGHEZZA }
}
test('i piani hanno aria in mezzo e le curve si fanno', t => {
  let k = 0, p = 0, aria = 99, ps = 0; for (let i = 0; i < T.N; i++) { if (Math.abs(T.K[i]) > k) k = Math.abs(T.K[i]); const q = Math.abs(T.Y[(i + 5) % T.N] - T.Y[i]) / (5 * T.h); if (q > p) { p = q; ps = i * T.h }; for (let j = i + 50; j < T.N - 50 + Math.min(i, 50); j += 2) if (Math.min(j - i, T.N - j + i) > 40 && Math.hypot(T.X[i] - T.X[j], T.Z[i] - T.Z[j]) < T.W[i] + T.W[j % T.N] + 2) aria = Math.min(aria, Math.abs(T.Y[i] - T.Y[j % T.N])) }
  t.diagnostic(`lunga ${LUNGHEZZA.toFixed(0)} m, raggio minimo ${(1 / k).toFixed(0)} m, pendenza massima ${(p * 100).toFixed(1)}% a ${ps.toFixed(0)}, aria tra i piani ${aria.toFixed(1)} m, cima ${Math.max(...T.Y).toFixed(0)} m`); assert.ok(1 / k > 30); assert.ok(p < .13); assert.ok(aria > 11)
  t.diagnostic('raggio alle rampe e dopo ' + RAMPE.map(r => [0, 25, 50].map(d => Math.min(999, 1 / Math.abs(punto(r + d).k)).toFixed(0)).join('/')).join('  '))
})
test('il punto piu\' vicino resta sul piano giusto', () => { for (let s = 3; s < LUNGHEZZA; s += 23) for (const l of [-11, -3, 4, 11]) { const p = punto(s, l), q = sullaPista(p.x, p.z, { s: s + 9 }); assert.ok(Math.abs(q.lato - l) < .5 && Math.abs(q.y - p.y) < .5, `${s} ${l} ${q.lato} ${q.y} ${p.y}`); assert.ok(Math.abs(quota(p.x, p.z) - quotaA(s, l)) < .25, `quota a ${s} ${l}`) } })
test('ostacoli, torte, rampe e bandiere non si pestano i piedi', () => {
  for (const c of CONCHE) { assert.ok(conca(c, 0) > .95); assert.ok(giri(c) > 60 && BANDIERE.every(b => Math.abs(b.s - c) > 50), 'torta ' + c) } for (const r of RAMPE) assert.ok(r < ZONA_FRANA.da - 60 || r > ZONA_FRANA.a + 60, 'rampa ' + r); BANDIERE.forEach((b, i) => { assert.ok(Math.abs(b.lato) < STRADA); if (i !== 1) assert.ok(giri(b.s) > 40, `bandiera ${i} a ${b.s}`) })
})
const caso = g => { let x = g * 9973, s = 0; const c = () => (x = Math.imul(x, 48271) & 0x7fffffff) / 0x7fffffff; return () => { if (c() < .03) s = c() * 2 - 1; return s } }
for (const v of VEICOLI) test('nel circo ' + v.nome, t => {
  for (const [n, p] of Object.entries({ bene: o => verso(o, 0), nulla: () => 0, bordo: o => verso(o, 8), ...Object.fromEntries([1, 2, 3].map(g => ['caso' + g, caso(g)])) })) {
    const r = giro(v.c, p); if (n[0] !== 'c') t.diagnostic(`${n} ${r.t.toFixed(0)} s, punta ${(r.max * 3.6).toFixed(0)}, voli ${r.voli.map(q => q.t.toFixed(1) + 's/' + (q.m | 0) + 'm/' + q.d?.toFixed(0)).join(' ')}, urti ${r.urti}, palle ${r.massi}`)
    for (const e of ['cannone carica', 'cannone botto', 'cannone arrivo', 'elefante inizio', 'elefante salto', 'buio spento', 'buio acceso']) assert.equal(r.ev[e], 1, n + ' ' + e); assert.equal(r.ev['cannone conta'], 3); assert.ok(r.ev['elefante birillo'] >= 5, 'birilli ' + r.ev['elefante birillo']); assert.ok(r.arriva, n + ' non arriva'); assert.equal(r.prese, 4, n); assert.ok(r.fermo < 3, n + ' fermo'); assert.ok(r.oltre < 1, `${n} oltre ${r.oltre}`); assert.ok(r.salto < 6, `${n} cambia piano, ${r.salto}`); if (n === 'bene') { assert.equal(r.voli.length, RAMPE.length); assert.ok(r.t > 100 && r.t < 185); for (const q of r.voli) assert.ok(q.t > .6 && q.t < 2.6 && q.d < q.w - 3, JSON.stringify(q)) }
  }
})
test('le scene hanno posto: cielo libero sopra, niente rampe, torte o bandiere in mezzo', t => {
  const sopra = (s, l, y) => { let m = 999; const p = punto(s, l); for (let i = 0; i < T.N; i++) if (T.Y[i] > y + 1 && Math.abs(i * T.h - s) > 60 && Math.hypot(T.X[i] - p.x, T.Z[i] - p.z) < T.W[i] + 6) m = Math.min(m, T.Y[i] - y); return m }
  for (let s = CANNONE.canna; s < CANNONE.arrivo; s += 4) assert.ok(sopra(s, 0, quotaTiro(s)) > 9, `cannone a ${s}`); for (let s = ELEFANTE.da - 40; s < ELEFANTE.via + 20; s += 5) assert.ok(sopra(s, 0, punto(s).y) > 20, `elefante a ${s}`)
  for (const [a, b] of [[CANNONE.da, CANNONE.arrivo + 30], [ELEFANTE.da, ELEFANTE.via], [BUIO.da, BUIO.a]]) { for (const r of RAMPE) assert.ok(r < a - 15 || r > b + 15, `rampa ${r} in ${a}`); BANDIERE.forEach(q => assert.ok(q.s < a || q.s > b, `bandiera a ${q.s}`)) }
  t.diagnostic(`cima del volo a ${Math.max(...Array.from({ length: 40 }, (_, i) => quotaTiro(CANNONE.bocca + i * 3))).toFixed(0)} m, volo di ${CANNONE.arrivo - CANNONE.bocca} m`); assert.equal(SCENE.size, 3)
})
