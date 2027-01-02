// Ogni veicolo di garage/ deve finire il giro con tutte le bandiere, comunque lo si guidi, e avere il suo carattere.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { LUNGHEZZA, punto, lim } from '../js/pista.js'
import { nuovaFrana, passoFrana } from '../js/frana.js'
import { nuovaAuto, passo, nuoveBandiere, tocca } from '../js/guida.js'
import { VEICOLI, CARTELLE, pregi } from '../js/veicoli.js'

const DT = 1 / 60, verso = (o, l) => { const p = punto(o.s + 9 + o.v * .55, l), a = Math.atan2(p.z - o.z, p.x - o.x) - o.a; return lim(Math.atan2(Math.sin(a), Math.cos(a)) * 3.2, -1, 1) }
function giro(c, pilota) {
  const o = nuovaAuto(-16, c), b = nuoveBandiere(), f = nuovaFrana(), r = { t: 0, prese: 0, urti: 0, massi: 0, salti: 0, max: 0, fermo: 0, oltre: 0, freni: 0 }; let lento = 0
  while (o.prog < LUNGHEZZA && r.t < 420) { passo(o, { via: true, sterzo: pilota(o) }, DT); passoFrana(f, o, DT); for (const e of f.eventi) if (e.tipo === 'urto') r.urti++; else if (e.tipo === 'schiaccia') r.massi++; r.t += DT; r.max = Math.max(r.max, o.v); r.oltre = Math.max(r.oltre, o.d - o.w); if (o.stacco) r.salti++; lento = o.v < 2 && r.t > 4 ? lento + DT : 0; r.fermo = Math.max(r.fermo, lento); for (const x of b) if (tocca(x, o)) r.prese++ }
  return { ...r, arriva: o.prog >= LUNGHEZZA }
}
const caso = g => { let x = g * 9973, s = 0; const c = () => (x = Math.imul(x, 48271) & 0x7fffffff) / 0x7fffffff; return () => { if (c() < .03) s = c() * 2 - 1; return s } }
const T = {}
for (const v of VEICOLI) test(v.nome, t => {
  for (const f of [`dati/${v.id}.bin.gz`, `img/garage/${v.id}.webp`]) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f)
  const P = { bene: o => verso(o, 0), nulla: () => 0, sabbia: o => verso(o, 12), ...Object.fromEntries([1, 2, 3, 4].map(g => ['caso' + g, caso(g)])) }
  for (const [n, p] of Object.entries(P)) { const r = giro(v.c, p); (T[n] ??= {})[v.id] = r.t; if (n[0] !== 'c' || n === 'caso1') t.diagnostic(`${n} ${r.t.toFixed(0)} s, punta ${(r.max * 3.6).toFixed(0)} km/h, salti ${r.salti}, urti ${r.urti}, massi sbriciolati ${r.massi}, oltre il bordo ${r.oltre.toFixed(1)} m`); assert.ok(r.arriva, n + ' non arriva'); assert.equal(r.prese, 4, n); assert.ok(r.fermo < 3, `${n} fermo ${r.fermo}`); assert.ok(r.oltre < 3, n); if (n === 'bene') { assert.equal(r.salti, 4); assert.ok(r.t > 130 && r.t < 225) } }
  for (const [, k] of pregi(v)) assert.ok(k > 0 && k <= 1)
})
test('ognuno ha il suo carattere', t => {
  const s = Object.entries(T.bene).sort((a, b) => a[1] - b[1]).map(x => x[0]); t.diagnostic('in strada ' + s.join(', ')); assert.equal(s[0], 'fendente')
  const q = Object.keys(T.bene).map(k => [k, T.sabbia[k] / T.bene[k]]).sort((a, b) => a[1] - b[1]); t.diagnostic('quanto perdono sulla sabbia ' + q.map(([k, x]) => `${k} ${((x - 1) * 100).toFixed(0)}%`).join(', ')); assert.equal(q.at(-1)[0], 'fendente'); assert.ok(['onagro', 'corvo', 'velite'].includes(q[0][0]))
})
// da computer si usa il modello intero: deve avere le stesse ruote, parti mobili e cingoli di quello leggero, e indici che stanno nei vertici
for (const id of Object.keys(CARTELLE)) test('modello intero di ' + id, t => {
  const leggi = f => { const d = gunzipSync(readFileSync(new URL(`../dati/${f}.bin.gz`, import.meta.url))), n = d.readUInt32LE(0); return { H: JSON.parse(d.subarray(4, 4 + n).toString()), d, o: 4 + n } }, L = leggi(id).H, { H, d, o } = leggi('pieni/' + id), tri = h => h.parti.reduce((s, p) => s + p.ni / 3, 0)
  assert.ok(H.pieno); assert.equal(H.ruote.length, L.ruote.length); H.ruote.forEach((r, i) => assert.ok(Math.hypot(...r.pos.map((v, k) => v - L.ruote[i].pos[k])) < .01 && r.gira === L.ruote[i].gira && !!r.sterza === !!L.ruote[i].sterza, 'ruota ' + i)); assert.equal(H.aero?.length, L.aero?.length); assert.equal(H.cingoli?.maglie, L.cingoli?.maglie); H.tetto.forEach((p, i) => assert.ok(Math.abs(p[1] - L.tetto[i][1]) < .06, 'bandiera ' + i))
  for (const p of H.parti) { const I = new Uint32Array(d.buffer.slice(d.byteOffset + o + p.idx, d.byteOffset + o + p.idx + p.ni * 4)); let m = 0; for (const i of I) if (i > m) m = i; assert.equal(m, p.nv - 1, p.nome) } for (const p of L.parti) assert.ok(H.parti.some(q => q.nome.replace(/\d+$/, '') === p.nome.replace(/\d+$/, '')), p.nome)
  assert.ok(tri(H) > tri(L) * 3); t.diagnostic(`${Math.round(tri(H) / 1e3)} mila triangoli contro ${Math.round(tri(L) / 1e3)}`)
})
