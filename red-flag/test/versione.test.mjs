// Le due pagine devono chiedere tutti i file con la stessa versione, altrimenti il browser mescola copie vecchie e nuove.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
const leggi = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
test('le pagine e i moduli hanno la stessa versione', () => {
  const P = ['index.html', 'circo/index.html'].map(leggi), v = P[0].match(/gioco\.js\?v=(\w+)/)[1], usati = new Set()
  for (const f of readdirSync(new URL('../js/', import.meta.url))) if (f.endsWith('.js') && f !== 'voce.worker.js') for (const m of leggi('js/' + f).matchAll(/from '\.\/(\w+)\.js'/g)) usati.add(m[1])
  P.forEach((s, i) => { assert.ok(s.includes(`stile.css?v=${v}"`) && s.includes(`js/gioco.js?v=${v}"`)); const M = JSON.parse(s.match(/importmap">([^<]+)</)[1]).imports, circo = i === 1 ? ['pista', 'mondo', 'crollo', 'scene', 'teatro'] : []; for (const m of usati) assert.equal(M[`./js/${m}.js`], `./js/${circo.includes(m) ? 'circo/' : ''}${m}.js?v=${v}`, m); for (const m of circo) assert.equal(M[`./js/circo/${m}.js`], `./js/circo/${m}.js?v=${v}`, m) })
})
test('il vecchio indirizzo del garage porta alla pagina principale con lo stesso veicolo', () => { const s = leggi('garage/index.html'); assert.ok(s.includes("location.replace('../' + location.search + location.hash)")); assert.ok(!s.includes('gioco.js')) })
