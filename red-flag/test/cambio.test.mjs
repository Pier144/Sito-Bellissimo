import test from 'node:test'
import assert from 'node:assert/strict'
import { LUNGHEZZA, punto, lim } from '../js/pista.js'
import { nuovaAuto, passo } from '../js/guida.js'
import { nuovoCambio, cambia } from '../js/cambio.js'

test('le marce salgono in partenza e non rimbalzano durante il giro', t => {
  const o = nuovaAuto(), c = nuovoCambio(), E = []; let T = 0, min = 9e9, max = 0
  while (o.prog < LUNGHEZZA) { const p = punto(o.s + 22), a = Math.atan2(p.z - o.z, p.x - o.x) - o.a; passo(o, { via: true, sterzo: lim(Math.atan2(Math.sin(a), Math.cos(a)) * 3, -1, 1) }, 1 / 60); const e = cambia(c, o.v, o.acc, 0, 1 / 60); T += 1 / 60; if (e) E.push([T, e, c.m + 1]); if (T > 12) { min = Math.min(min, c.giri); max = Math.max(max, c.giri) } }
  const rimbalzi = E.filter((e, i) => i && e[1] !== E[i - 1][1] && e[0] - E[i - 1][0] < 1).length
  t.diagnostic(`${E.length} cambiate, le prime a ${E.slice(0, 4).map(e => e[0].toFixed(1)).join(', ')} s, giri da ${min.toFixed(0)} a ${max.toFixed(0)}, rimbalzi ${rimbalzi}`)
  assert.deepEqual(E.slice(0, 4).map(e => e[1]), [1, 1, 1, 1]); assert.equal(rimbalzi, 0); assert.ok(max < 6500)
})
