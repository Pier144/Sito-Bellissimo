// Parti mobili di tutti i veicoli, poi l'ala della Fendente: bassa da fermi, alta in corsa, impennata in frenata, per tutto un giro vero e senza scatti.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { LUNGHEZZA, punto, lim } from '../js/pista.js'
import { nuovaAuto, passo } from '../js/guida.js'
import { VEICOLI } from '../js/veicoli.js'
import { Aerodinamica } from '../js/aerodinamica.js'
const testa = id => { const d = gunzipSync(readFileSync(new URL(`../dati/${id}.bin.gz`, import.meta.url))); return JSON.parse(d.subarray(4, 4 + d.readUInt32LE(0)).toString()) }
for (const v of VEICOLI) { const H = testa(v.id); if (H.aero) test('parti mobili, ' + v.nome, t => {
  const nomi = new Set(H.parti.map(p => p.nome.replace('_vetro', ''))), A = new Aerodinamica(H.aero, {}, 1.5), fermo = A.M.map(m => m.slice()), mosso = H.aero.map(() => 0); H.aero.forEach((p, i) => assert.ok(nomi.has('mobile' + i), p.nome))
  // da fermi, sulla sabbia, nel fango al buio, in curva
  for (const [vel, s, a] of [[0, 8, {}], [20, 5, { sterrato: 1, gas: 1 }], [20, 5, { fango: 1, notte: 1, sterzo: 1, mira: 1, gas: 1, neve: 1 }], [38, 5, { gas: 1 }]]) for (let i = 0; i < s * 60; i++) { A.passo(1 / 60, vel, 0, 0, a); A.M.forEach((m, j) => { mosso[j] = Math.max(mosso[j], ...m.map((x, k) => Math.abs(x - fermo[j][k]))); assert.ok(m.every(Number.isFinite)) }) }
  H.aero.forEach((p, i) => assert.ok(mosso[i] > .02, p.nome + ' non si muove')); t.diagnostic(H.aero.map(p => p.nome).join(' '))
}) }
test('nove veicoli hanno parti mobili', () => assert.deepEqual(VEICOLI.filter(v => testa(v.id).aero).map(v => v.id).sort(), ['auriga', 'corvo', 'falarica', 'fendente', 'karst', 'mulo', 'onagro', 'scuto', 'velite']))
test('in un giro si alza, si impenna e non scatta mai', t => {
  const H = testa('fendente'), A = new Aerodinamica(H.aero, {}, 1.5), i = H.aero.findIndex(p => p.nome === 'ala_gira'), P = H.aero[i].punto, dt = 1 / 60, o = nuovaAuto(-16, VEICOLI.find(v => v.id === 'fendente').c), alta = () => { const m = A.M[i]; return m[1] * P[0] + m[5] * P[1] + m[9] * P[2] + m[13] - P[1] }, gradi = () => Math.atan2(-A.M[i][1], A.M[i][0]) * 57.3
  const h0 = alta(); let su = h0, max = 0, freni = 0, prima = false, era = h0, durata = 0
  while (o.prog < LUNGHEZZA && durata < 400) { const p = punto(o.s + 9 + o.v * .55), a = Math.atan2(p.z - o.z, p.x - o.x) - o.a; passo(o, { via: true, sterzo: lim(Math.atan2(Math.sin(a), Math.cos(a)) * 3.2, -1, 1) }, dt); A.passo(dt, o.v, o.frena ? 1 : 0, o.turbo > 0 ? 1 : 0); durata += dt; const h = alta(), g = gradi(); assert.ok(Math.abs(h - era) < .01); era = h; su = Math.max(su, h); max = Math.max(max, g); if (g > 25 && !prima) freni++; prima = g > 25 }
  t.diagnostic(`l'ala sale di ${((su - h0) * 1000).toFixed(0)} mm, arriva a ${max.toFixed(0)} gradi e fa da freno ${freni} volte in ${durata.toFixed(0)} s`); assert.ok(su - h0 > .14); assert.ok(max > 30); assert.ok(freni > 1)
})
