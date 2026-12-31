// L'auto: legge dati/<nome>.bin.gz (vedi strumenti/esporta_auto.py) e la anima.
import * as T from 'three'
import { U, NEBBIA, LUCI } from './mondo.js'
export const UA = { polvere: { value: .25 }, fango: { value: 0 }, stop: { value: 0 }, tP: { value: null } }

const TESTA_V = 'attribute vec4 mat; attribute vec4 tinta; varying vec4 vMt, vTi; varying vec3 vL;\n'
function innesta(m, vetro) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSoleVista: U.soleVista, uTr: U.tramonto, uFari: U.fari, uOmbra: U.ombra, uPolvere: UA.polvere, uFango: UA.fango, uStop: UA.stop, tP: UA.tP })
    s.vertexShader = TESTA_V + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMt = mat; vTi = tinta; vL = position;')
    s.fragmentShader = 'varying vec4 vMt, vTi; varying vec3 vL; uniform vec3 uSoleVista; uniform float uTr, uFari, uOmbra, uPolvere, uFango, uStop; uniform sampler2D tP; float sp_, patina_, fg_;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec3 c_ = pow(vTi.rgb, vec3(2.2)); float pk = floor(vMt.z * 255. + .5); patina_ = floor(pk / 16.) / 15.;
        float gr = texture2D(tP, vL.xy * 1.4).b * .5 + texture2D(tP, vL.zy * 1.1 + .3).b * .5; sp_ = clamp(mod(pk, 16.) / 15. * uPolvere * (.35 + 1.25 * (1. - smoothstep(-.35, .55, vL.y))) * (.35 + 1.5 * gr), 0., .92);
        diffuseColor.rgb = ${vetro ? 'c_ * .35' : 'mix(c_, vec3(.40, .265, .16), sp_)'};
        { float g2 = texture2D(tP, vL.xy * 3.1 + .2).b * .5 + texture2D(tP, vL.zy * 2.7 + .6).b * .5, q = uFango * 1.35 * (1. - smoothstep(.02, .46, vL.y)) + (gr - .5) * .55 + (g2 - .5) * .9 - .42; fg_ = smoothstep(0., .10, q) * step(.01, uFango); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.125, .070, .036) * (.75 + .6 * g2), fg_); sp_ *= 1. - fg_; }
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

export async function caricaAuto(nome, avanza) {
  const d = await scarica(`dati/${nome}.bin.gz`, avanza), n = new DataView(d).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 4, n))), o0 = 4 + n, k = H.raggio
  UA.tP.value = new T.TextureLoader().load('img/terreno_rilievo.webp', t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true })
  const opaco = innesta(new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .05, side: T.DoubleSide, envMapIntensity: 1.15 })), vetro = innesta(new T.MeshPhysicalMaterial({ transparent: true, depthWrite: false, clearcoat: 0, envMapIntensity: 1.3 }), true)
  const G = {}; for (const p of H.parti) {
    const g = new T.BufferGeometry(), a = (T_, q, m, i, norm = true) => new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new T_(d, o0 + q, p.nv * m), m), i, 0, norm)
    g.setAttribute('position', a(Int16Array, p.pos, 4, 3)); g.setAttribute('normal', a(Int8Array, p.nor, 4, 3)); g.setAttribute('tinta', new T.BufferAttribute(new Uint8Array(d, o0 + p.col, p.nv * 4), 4, true)); g.setAttribute('mat', new T.BufferAttribute(new Uint8Array(d, o0 + p.mat, p.nv * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(d, o0 + p.idx, p.ni), 1)); g.computeBoundingSphere(); G[p.nome] = g }
  const tutto = new T.Group(), cassa = new T.Group(), giu = -.44; tutto.add(cassa)          // la cassa ruota attorno all'altezza dei mozzi
  const pezzo = (g, m, dove) => { const x = new T.Mesh(g, m); x.scale.setScalar(k); x.castShadow = m === opaco; x.receiveShadow = m === opaco; dove.add(x); return x }
  const dentro = new T.Group(); dentro.position.y = giu; cassa.position.y = -giu; cassa.add(dentro)
  for (const q in G) if (q.startsWith('corpo')) pezzo(G[q], opaco, dentro)
  pezzo(G.vetri, vetro, dentro).renderOrder = 3
  const ruote = ['AS', 'AD', 'PS', 'PD'].map(q => { const s = new T.Group(), r = new T.Group(), m = pezzo(G.ruota, opaco, r); if (q[1] === 'D') m.rotation.y = Math.PI; s.add(r); s.position.fromArray(H.ruote[q]); tutto.add(s); return { s, r, y0: H.ruote[q][1], x: H.ruote[q][0], z: H.ruote[q][2], ant: q[0] === 'A' } })
  const sc = pezzo(G.ruota, opaco, dentro); sc.matrixAutoUpdate = false; sc.matrix.fromArray(H.scorta).scale(new T.Vector3(k, k, k))
  return { tutto, cassa, dentro, ruote, raggio: .44 }
}
