// L'auto: legge dati/<nome>.bin.gz (vedi strumenti/esporta_auto.py ed esporta_leggera.py) e la anima.
import * as T from 'three'
import { U, NEBBIA, LUCI, TINTA } from './mondo.js'
import { Aerodinamica } from './aerodinamica.js'
export const UA = { polvere: { value: .25 }, fango: { value: 0 }, stop: { value: 0 }, tP: { value: null }, scala: { value: 1 } }

const TESTA_V = 'uniform float uScala; attribute vec4 mat; attribute vec4 tinta; varying vec4 vMt, vTi; varying vec3 vL;\n'
function innesta(m, vetro) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSoleVista: U.soleVista, uTr: U.tramonto, uFari: U.fari, uOmbra: U.ombra, uPolvere: UA.polvere, uFango: UA.fango, uStop: UA.stop, tP: UA.tP, uScala: UA.scala })
    s.vertexShader = TESTA_V + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMt = mat; vTi = tinta; vL = position;\n #ifdef USE_INSTANCING\n vL = (instanceMatrix * vec4(position, 1.)).xyz;\n #endif\n vL *= uScala;')
    s.fragmentShader = 'varying vec4 vMt, vTi; varying vec3 vL; uniform vec3 uSoleVista; uniform float uTr, uFari, uOmbra, uPolvere, uFango, uStop; uniform sampler2D tP; float sp_, patina_, fg_;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec3 c_ = pow(vTi.rgb, vec3(2.2)); float pk = floor(vMt.z * 255. + .5); patina_ = floor(pk / 16.) / 15.;
        float gr = texture2D(tP, vL.xy * 1.4).b * .5 + texture2D(tP, vL.zy * 1.1 + .3).b * .5; sp_ = clamp(mod(pk, 16.) / 15. * uPolvere * (.35 + 1.25 * (1. - smoothstep(-.35, .55, vL.y))) * (.35 + 1.5 * gr), 0., .92);
        diffuseColor.rgb = ${vetro ? 'c_ * .35' : 'mix(c_, vec3(.40, .265, .16), sp_)'};
        { float g2 = texture2D(tP, vL.xy * 3.1 + .2).b * .5 + texture2D(tP, vL.zy * 2.7 + .6).b * .5, q = uFango * 1.35 * (1. - smoothstep(.02, .46, vL.y)) + (gr - .5) * .55 + (g2 - .5) * .9 - .42; fg_ = smoothstep(0., .10, q) * step(.01, uFango); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${TINTA.sporco.map(v => v.toFixed(3))}) * (.75 + .6 * g2), fg_); sp_ *= 1. - fg_; }
        ${vetro ? 'float lu = dot(c_, vec3(.33)); diffuseColor.a = mix(.80, .14, smoothstep(.04, .5, lu)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40,.265,.16), sp_ * .5); diffuseColor.a = max(diffuseColor.a, sp_ * .5); if (c_.r > c_.g * 3.) { diffuseColor.a = .42; } diffuseColor.a = max(diffuseColor.a, fg_ * .96);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${vetro ? '.04' : 'mix(mix(vMt.x, .95, sp_), .38, fg_)'};`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = ${vetro ? '0.' : 'vMt.y * (1. - sp_) * (1. - fg_)'};`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat = patina_ * (1. - sp_) * (1. - fg_);\n #endif')
      .replace('#include <emissivemap_fragment>', vetro ? '' : 'if (vMt.w > .75) totalEmissiveRadiance += vec3(1., .03, .015) * mix(mix(1.1, 2.6, uFari), 7.5, uStop); else if (vMt.w > .25) totalEmissiveRadiance += c_ * mix(1.8, 6., uFari);')
      .replace('#include <lights_fragment_begin>', 'float ombra_ = uOmbra;\n' + LUCI)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float ao_ = ${vetro ? '1.' : 'vTi.a'}; reflectedLight.indirectDiffuse *= ao_; reflectedLight.indirectSpecular *= ao_;
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= ao_;
        #endif`)
      .replace('#include <opaque_fragment>', (vetro ? 'diffuseColor.a = clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * .8, 0., 1.);\n' : '') + '#include <opaque_fragment>')
      .replace('#include <fog_fragment>', NEBBIA)
  }
  m.customProgramCacheKey = () => 'auto' + !!vetro; return m
}

async function scarica(url, avanza) {
  const r = await fetch(url); if (!r.ok) throw new Error('auto'); const tot = +r.headers.get('content-length') || 1.5e6, l = r.body.getReader(), p = []; let n = 0
  for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); n += value.length; avanza(Math.min(1, n / tot)) }
  const b = new Blob(p), t = new Uint8Array(await b.slice(0, 2).arrayBuffer())
  return t[0] === 0x1f && t[1] === 0x8b ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.arrayBuffer()
}

/** i cingoli: una maglia sola ripetuta lungo il percorso, che scorre con la strada fatta da ogni lato */
function cingoli(G, m, H, k) {
  const c = H.cingoli, via = c.via.map(([x, y]) => [x / k, y / k]), N = via.length, n = c.maglie, lu = [0]; for (let i = 0; i < N; i++) { const a = via[i], b = via[(i + 1) % N]; lu.push(lu[i] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const L = lu[N], pa = L / n, I = new T.InstancedMesh(G.maglia, m, n * 2), A = new T.Matrix4(), B = new T.Matrix4(), M0 = new T.Matrix4(), q = [0, 0], r = [0, 0], t = [0, 0]; I.scale.setScalar(k); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const dove = (s, o) => { s = ((s % L) + L) % L; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (lu[m] <= s) a = m; else b = m } const u = (s - lu[a]) / Math.max(1e-6, lu[a + 1] - lu[a]), p = via[a], z = via[(a + 1) % N]; o[0] = p[0] + (z[0] - p[0]) * u; o[1] = p[1] + (z[1] - p[1]) * u }
  const posa = (s, M) => { dove(s, q); dove(s - .05 / k, r); dove(s + .05 / k, t); let x = t[0] - r[0], y = t[1] - r[1]; const d = Math.hypot(x, y) || 1; x /= d; y /= d; return M.set(x, -y, 0, q[0], y, x, 0, q[1], 0, 0, 1, 0, 0, 0, 0, 1) }
  posa(0, M0).invert(); const y = Math.min(...via.map(p => p[1])), i0 = via.findIndex((p, i) => Math.abs(p[1] - y) < .01 / k && Math.abs(via[(i + 1) % N][1] - y) < .01 / k), verso = via[(i0 + 1) % N][0] < via[i0][0] ? 1 : -1
  return { I, muovi(sin, des) { [sin, des].forEach((g, j) => { const f = g / k / pa, s0 = (f - Math.floor(f)) * pa * verso; for (let i = 0; i < n; i++) { A.makeTranslation(0, 0, j ? 2 * c.mezzeria / k : 0).multiply(posa(i * pa + s0, B)).multiply(M0); I.setMatrixAt(j * n + i, A) } }); I.instanceMatrix.needsUpdate = true } }
}

let opaco, vetro
/** intero: il modello completo di dati/pieni/, per i computer. Stesso formato, con normali a 16 bit e indici a 32. */
export async function caricaAuto(nome, avanza, intero = false) {
  const d = await scarica(`dati/${intero ? 'pieni/' : ''}${nome}.bin.gz`, avanza), n = new DataView(d).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 4, n))), o0 = 4 + n, k = H.raggio
  UA.tP.value ??= new T.TextureLoader().load('img/terreno_rilievo.webp', t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true })
  opaco ??= innesta(new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .05, side: T.DoubleSide, envMapIntensity: 1.15 })); vetro ??= innesta(new T.MeshPhysicalMaterial({ transparent: true, depthWrite: false, clearcoat: 0, envMapIntensity: 1.3 }), true)
  const G = {}; for (const p of H.parti) {
    const g = new T.BufferGeometry(), a = (T_, q, m, i, norm = true) => new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new T_(d, o0 + q, p.nv * m), m), i, 0, norm)
    g.setAttribute('position', a(Int16Array, p.pos, 4, 3)); g.setAttribute('normal', a(H.pieno ? Int16Array : Int8Array, p.nor, 4, 3)); g.setAttribute('tinta', new T.BufferAttribute(new Uint8Array(d, o0 + p.col, p.nv * 4), 4, true)); g.setAttribute('mat', new T.BufferAttribute(new Uint8Array(d, o0 + p.mat, p.nv * 4), 4, true)); g.setIndex(new T.BufferAttribute(new (H.pieno ? Uint32Array : Uint16Array)(d, o0 + p.idx, p.ni), 1)); g.computeBoundingSphere(); G[p.nome] = g }
  // il file del KARST X4 e' il primo fatto e ha le quattro ruote per nome, gli altri hanno un elenco
  const R = Array.isArray(H.ruote) ? H.ruote : ['AS', 'AD', 'PS', 'PD'].map(q => ({ tipo: 'ruota', pos: H.ruote[q], r: .44, gira: q[1] === 'D', sterza: q[0] === 'A' })), portanti = R.filter(r => !r.folle), raggio = Array.isArray(H.ruote) ? portanti[0].pos[1] : .44, X = [...new Set(portanti.map(r => r.pos[0]))], x0 = Math.max(...X), x1 = Math.min(...X), fermi = portanti.filter(r => !r.sterza).map(r => r.pos[0]), xf = fermi.reduce((a, b) => a + b, 0) / fermi.length
  const min = H.dati?.min ?? [-2.67, .27, -1.09], max = H.dati?.max ?? [2.5, 2.3, 1.09]
  const tutto = new T.Group(), cassa = new T.Group(); tutto.add(cassa)          // la cassa ruota attorno all'altezza dei mozzi
  const pezzo = (g, m, dove) => { const x = new T.Mesh(g, m); x.scale.setScalar(k); x.castShadow = m === opaco; x.receiveShadow = m === opaco; dove.add(x); return x }
  const dentro = new T.Group(); dentro.position.y = -raggio; cassa.position.y = raggio; cassa.add(dentro)
  // un mezzo articolato ha la parte dietro, cassa e ruote, che gira attorno allo snodo
  const S = H.snodo, code = [], coda = dove => { const g = new T.Group(), q = new T.Group(); g.position.set(S[0], 0, S[2]); q.position.set(-S[0], 0, -S[2]); g.add(q); dove.add(g); code.push(g); return q }, dietro = S && coda(dentro), sotto = S && coda(tutto)
  for (const q in G) if (q.startsWith('corpo')) pezzo(G[q], opaco, dentro); else if (/^coda/.test(q)) pezzo(G[q], opaco, dietro)
  if (G.vetri) pezzo(G.vetri, vetro, dentro).renderOrder = 3; if (G.vetri_coda) pezzo(G.vetri_coda, vetro, dietro).renderOrder = 3
  const tutte = R.map(q => { const s = new T.Group(), r = new T.Group(), m = pezzo(G[q.tipo], opaco, r); if (q.gira) m.rotation.y = Math.PI; s.add(r); s.position.fromArray(q.pos); (q.dietro ? sotto : tutto).add(s); return { s, r, y0: q.pos[1], x: q.pos[0], z: q.pos[2], raggio: q.r, folle: !!q.folle, interna: !!q.interna, sterza: q.sterza ? (q.pos[0] - xf) / (x0 - xf) : 0 } })
  if (H.scorta) { const sc = pezzo(G.ruota, opaco, dentro); sc.matrixAutoUpdate = false; sc.matrix.fromArray(H.scorta).scale(new T.Vector3(k, k, k)) }
  // pezzi che si muovono da soli: la chiavetta gira, i palloncini ondeggiano
  const mobili = (H.mobili ?? []).map(q => { const g = new T.Group(); g.position.fromArray(q.pos); pezzo(G[q.nome], opaco, g); dentro.add(g); return { g, gira: q.gira } })
  // parti mobili: seguono velocita', terreno, buio e soste. Nel gioco si va piano, quindi 160 km/h valgono i 240 del veicolo vero
  const aero = H.aero && new Aerodinamica(H.aero, {}, 1.5), ali = (H.aero ?? []).map((q, i) => { const g = new T.Group(); g.matrixAutoUpdate = false; if (G['mobile' + i]) pezzo(G['mobile' + i], opaco, g); if (G[`mobile${i}_vetro`]) pezzo(G[`mobile${i}_vetro`], vetro, g).renderOrder = 3; (q.dietro ? dietro : dentro).add(g); return g })
  if (H.assetto) aero?.usa.add('sterrato')
  const aria = (dt, v, freno, nitro, attorno) => { if (!aero) return; aero.passo(dt, v, freno, nitro, attorno); ali.forEach((g, i) => { g.matrix.fromArray(aero.M[i]); g.matrixWorldNeedsUpdate = true }) }; aria(0, 0, 0, 0)
  const ruote = tutte.filter(r => !r.folle && !r.interna), est = x => [-1, 1].map(s => ruote.find(r => r.x === x && r.z * s > 0)), piste = H.cingoli && cingoli(G, opaco, H, k); if (piste) { tutto.add(piste.I); piste.muovi(0, 0) }
  return { intero, tutto, cassa, dentro, mobili, aero, aria, assetto: H.assetto ?? 0, tutte, ruote, raggio, code, piste, angoli: [...est(x0), ...est(x1)], passo: x0 - x1, carreggiata: Math.abs(est(x0)[1].z - est(x0)[0].z), molle: piste ? 0 : .13 * Math.min(1.5, raggio / .44), scala: k / 3.2, muso: max[0], lungo: min[0] / -2.67, largo: max[2] / 1.09, tetto: H.tetto ?? [[-.14, 1.99, .63], [-1.76, 1.99, .63], [-.14, 1.99, -.63], [-1.76, 1.99, -.63]] }
}
