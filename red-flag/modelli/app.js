import * as T from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; import { preparaSuoni, pronto as firmaPronta } from './interfaccia.js'; import { preparaGarage, preparaTelefono, mostraGarage, vicino } from './garage.js'; import { LEGGERO, TOCCO, intero } from './leggero.js'; import { scene, giro, RIPOSO } from './scene.js'
const $ = s => document.querySelector(s), y = ([a, b, c]) => new T.Vector3(a, c, -b), num = n => n.toLocaleString('it-IT')
const NOMI = { esterni: 'Carrozzeria', interni: 'Interni', ruote: 'Ruote', meccanica: 'Meccanica', carico: 'Portapacchi e carico', vetri: 'Vetri' }
const CARTA = new T.Color('#d8d1c2')
const st = { dove: 'fuori', superficie: 'materiali', texture: 'claude', linee: false, mondo: false, fari: true, giro: false, polvere: .25, taglio: .5, parti: {}, scena: null, ritmo: 'normale' }
const R = new T.WebGLRenderer({ canvas: $('#tela'), antialias: true, powerPreference: 'high-performance' }); R.toneMapping = T.AgXToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false; R.setPixelRatio(Math.min(devicePixelRatio, LEGGERO ? 1.6 : 2))
const S = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .03, 6000), C = new OrbitControls(cam, R.domElement); C.enableDamping = true; C.dampingFactor = .08
const U = { polvere: { value: st.polvere }, occl: { value: 1 }, sporco: { value: new T.Color(.36, .245, .15) }, fz: { value: new T.Vector4(0, 0, 0, 0) }, fw: { value: new T.Vector4(0, 0, 0, 0) }, fc: { value: new T.Color() }, fb: { value: 0 }, fx: { value: new T.Vector2() }, fn: { value: null } }   // fz, fw, fc, fb, fx, fn: fango della prova di guida. Gli zeri vanno scritti, un Vector4 nasce con w a 1
const sole = new T.DirectionalLight(0xffffff, 0); sole.castShadow = true; sole.shadow.mapSize.setScalar(LEGGERO ? 2048 : 4096); Object.assign(sole.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 40 }); sole.shadow.bias = -.0004; sole.shadow.normalBias = .012; S.add(sole, sole.target)
const cielo = new T.HemisphereLight(0xffffff, 0xb9ad98, 0); S.add(cielo)
const PLAF = [[.05, 1.78, 0], [-1.0, 1.76, 0]], plaf = PLAF.map(p => { const l = new T.PointLight(0xffe6cc, 0, 2.4, 1.6); l.position.set(...p); S.add(l); return l }), spot = []
let pronto = false, V, J, gruppo, mondo, linee = {}, mat = {}, tex = {}, luci = {}, pavimento, sporca = true, viaggio, guida = null, parco = [], anima = null
const carica = { b: 0, tot: 1 }
function fase(t, p) { if (t) $('#fase').textContent = t; if (p != null) $('#percento').textContent = Math.round(p * 100) }
async function scarica(url, da, a, tipo = 'arrayBuffer') {
  const r = await fetch(url); if (!r.ok) throw new Error('Manca il file ' + url.split('?')[0].split('/').pop()); const tot = +r.headers.get('x-peso') || +r.headers.get('content-length') || 1, rd = r.body.getReader(), pz = []; let n = 0
  for (;;) { const { done, value } = await rd.read(); if (done) break; pz.push(value); n += value.length; fase(null, da + (a - da) * n / tot) }
  const u = new Uint8Array(n); let o = 0; for (const p of pz) { u.set(p, o); o += p.length } return tipo === 'json' ? JSON.parse(new TextDecoder().decode(u)) : u.buffer
}
const via = f => `veicoli/${encodeURIComponent(V.cartella)}/${f}`, vv = f => via(f) + '?v=' + V.versione

// ---------- materiali ----------
const TL = new T.TextureLoader()
function immagine(set, m, k, passo) {
  const id = `${set}/${m}/${k}/${passo}`; if (tex[id]) return tex[id]
  const base = `${set}/${m}/${k}`; const t = tex[id] = TL.load(via(`texture/${base}.jpg?v=${V.versione}`), () => { sporca = true; if (LEGGERO) riduci(t); if (k === 'colore') media(t, t.image) }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(1 / passo); t.anisotropy = 8; if (k === 'colore') t.colorSpace = T.SRGBColorSpace; t.userData.media = { value: new T.Color(.3, .22, .15) }; return t
}
/** Sul telefono le trame si dimezzano prima di finire sulla scheda video. */
function riduci(t, lato = 512) { const i = t.image; if (i.width <= lato) return; const c = document.createElement('canvas'); c.width = lato; c.height = Math.round(lato * i.height / i.width); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true }
function media(t, i) { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; const p = document.createElement('canvas'); p.width = p.height = 32; p.getContext('2d').drawImage(i, 0, 0, 32, 32); const d = p.getContext('2d').getImageData(0, 0, 32, 32).data; const s = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) s[j] += (d[k + j] / 255) ** 2.2; t.userData.media.value.setRGB(...s.map(v => v / 1024)) }
function innesta(m, opz = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.uPolvere = U.polvere; s.uniforms.uOccl = U.occl; s.uniforms.uSporco = U.sporco; Object.assign(s.uniforms, { uFz: U.fz, uFw: U.fw, uFc: U.fc, uFb: U.fb, uFx: U.fx, uFn: U.fn })
    s.vertexShader = 'attribute vec4 cotto; varying vec3 vCotto, vPm, vNm;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCotto = cotto.rgb; vPm = position; vNm = normal;')
    s.fragmentShader = 'varying vec3 vCotto, vPm, vNm; uniform float uPolvere, uOccl, uFb; uniform vec3 uSporco, uFc; uniform vec4 uFz, uFw; uniform vec2 uFx; uniform sampler2D uFn; float fg_ = 0., fh_ = 0.;\n' + s.fragmentShader
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n float vSp = clamp(vCotto.g * uPolvere * 1.7, 0., .92); diffuseColor.rgb = mix(diffuseColor.rgb, uSporco, vSp); roughnessFactor = mix(roughnessFactor, .95, vSp); metalnessFactor *= 1. - vSp;
 // fango: cotto.b dice quanto il punto prende gli schizzi, 1 per le ruote e 0 per gli interni. Il rumore decide dove si attacca e dove si stacca prima
 if (dot(uFz + uFw, vec4(1.)) > .004 && vCotto.b > .02) {
  vec4 am = vCotto.b > .985 ? uFw : uFz; float da = smoothstep(-.5, .5, vPm.z), qu = mix(mix(am.z, am.w, da), mix(am.x, am.y, da), smoothstep(-uFx.y, uFx.y, vPm.x - uFx.x))${opz.vetro ? ' * .52' : ''};
  vec3 pw = abs(vNm); pw *= pw; pw /= pw.x + pw.y + pw.z + 1e-4; vec4 f1 = texture2D(uFn, vPm.zy * .55) * pw.x + texture2D(uFn, vPm.xz * .55) * pw.y + texture2D(uFn, vPm.xy * .55) * pw.z, f2 = texture2D(uFn, vPm.zy * 2.3) * pw.x + texture2D(uFn, vPm.xz * 2.3) * pw.y + texture2D(uFn, vPm.xy * 2.3) * pw.z;
  float no = clamp((f1.r * .34 + f1.a * .26 + f2.a * .40 - .5) * 2.6 + .5, 0., 1.), orlo = qu * (.40 + 1.25 * vCotto.b) - (1. - no) * .52; fg_ = smoothstep(.17, .25, orlo) * smoothstep(0., .05, qu); fh_ = smoothstep(.15, .60, orlo) * (.55 + .45 * f2.a) + .22 * f2.g * fg_;
  vec3 fo = uFc * mix(mix(vec3(2.7, 2.65, 2.6), vec3(1.9), .4), vec3(.80), uFb) * (.62 + .50 * f2.g + .32 * f1.a); diffuseColor.rgb = mix(diffuseColor.rgb, fo, fg_); diffuseColor.a = max(diffuseColor.a, fg_ * .96); roughnessFactor = mix(roughnessFactor, mix(.96, .34 + .3 * f2.g, uFb), fg_); metalnessFactor *= 1. - fg_; vSp *= 1. - fg_; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 if (fg_ > .001) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float de = dot(sx, r1), al = fh_ * .011; vec3 gr = sign(de) * (dFdx(al) * r1 + dFdy(al) * r2); normal = normalize(mix(normal, normalize(abs(de) * normal - gr), .85 * fg_)); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= (1. - vSp) * (1. - fg_);\n #endif')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n float ao_ = mix(1., vCotto.r, uOccl); reflectedLight.indirectDiffuse *= ao_; reflectedLight.indirectSpecular *= ao_; ${opz.dentro ? 'reflectedLight.directDiffuse *= mix(1., ao_, .6);' : ''}\n #ifdef USE_CLEARCOAT\n clearcoatSpecularIndirect *= ao_;\n #endif`)
    if (opz.vetro) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * .9, 0., 1.);\n#include <opaque_fragment>')
  }; m.customProgramCacheKey = () => 'v' + (opz.dentro ? 1 : 0) + (opz.vetro ? 1 : 0); return m
}
const LUCE = new Set(['LedCaldo']), OPAC = { Vetro: .2, VetroScuro: .74, Lente: .1, LenteRossa: .72, LenteAmbra: .7 }
function crea(nome, set, dentro) {
  const p = J.materiali[nome], c = new T.Color().setRGB(...p.colore)
  if (p.immagine) { const t = TL.load(vv(p.immagine), () => sporca = true); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 16; t.flipY = false; return new T.MeshBasicMaterial({ map: t, color: new T.Color(1.35, 1.35, 1.35) }) }
  if (p.tipo === 'luce') { const m = new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(1 / Math.max(...p.colore)), toneMapped: false }); m.userData.acceso = m.color.clone(); m.userData.spento = c.clone().multiplyScalar(.10); return m }
  if (p.tipo === 'vetro') return innesta(new T.MeshPhysicalMaterial({ color: nome.startsWith('Lente') && nome !== 'Lente' ? c.multiplyScalar(.5) : c.multiplyScalar(.12), roughness: .03, metalness: 0, transparent: true, opacity: OPAC[nome] ?? .3, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.1 }), { vetro: 1 })
  const m = new T.MeshPhysicalMaterial({ color: c, roughness: p.ruvido, metalness: p.metallo, clearcoat: p.patina, clearcoatRoughness: .03, side: T.DoubleSide, envMapIntensity: dentro ? .65 : 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  const mp = J.mappe[nome]
  if (mp) { const s = V.set[set]?.includes(mp[0]) ? set : 'claude'; if (V.set[s]?.includes(mp[0])) { m.color.set(0xffffff); m.roughness = 1; m.map = immagine(s, mp[0], 'colore', mp[1]); m.normalMap = immagine(s, mp[0], 'normali', mp[1]); m.roughnessMap = immagine(s, mp[0], 'rugosita', mp[1]); m.normalScale.setScalar(mp[0] === 'Vernice' ? .25 : .9); if (mp[0] === 'Vernice' && p.patina > .3) { m.metalness = .25; m.clearcoat = 1 } } }
  if (nome === 'Riflettore') { m.emissive.setRGB(.85, .93, 1); m.userData.riflesso = 1.5 }
  return innesta(m, { dentro })
}
const argilla = innesta(new T.MeshPhysicalMaterial({ color: '#b9ab95', roughness: .82, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })), argillaV = innesta(new T.MeshPhysicalMaterial({ color: '#b9ab95', roughness: .2, transparent: true, opacity: .25, depthWrite: false }), { vetro: 1 })
const piatto = new T.MeshBasicMaterial({ color: CARTA, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }), invisibile = new T.MeshBasicMaterial({ visible: false })
const penna = new T.LineBasicMaterial({ color: '#1d1f1c', transparent: true, opacity: .36 }), pennaChiara = new T.LineBasicMaterial({ color: '#ffb48a', transparent: true, opacity: .42 })

function applica(set) {
  for (const o of anima ? anima.mesh : gruppo.children) { const { gruppo: g, materiale: m, vetro } = o.userData
    o.material = st.superficie === 'argilla' ? (vetro ? argillaV : argilla) : st.superficie === 'topologia' ? (vetro ? invisibile : piatto) : mat[set][o.name] }
  if (mondo) for (const o of mondo.children) o.material = o.userData.mat[set]
}

// ---------- pavimento da rilievo ----------
function rilievo() {
  const g = new T.Group(), P = [], ANG = 256; for (let r = 1; r <= 12; r++) for (let i = 0; i < ANG; i++) for (const k of [i, i + 1]) P.push(Math.cos(k / ANG * 6.28318) * r, 0, Math.sin(k / ANG * 6.28318) * r)
  const Q = []; for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, b = i % 6 ? 11.75 : 11.2; Q.push(Math.cos(a) * b, 0, Math.sin(a) * b, Math.cos(a) * 12, 0, Math.sin(a) * 12) } Q.push(-12, 0, 0, 12, 0, 0, 0, 0, -12, 0, 0, 12)
  for (const [p, o] of [[P, .13], [Q, .4]]) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.add(new T.LineSegments(b, new T.LineBasicMaterial({ color: '#1d1f1c', transparent: true, opacity: o, depthWrite: false }))) }
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(26px)'; x.fillStyle = '#17140fcc'; x.fillRect(92, 66, 328, 124); x.filter = 'blur(9px)'; x.fillStyle = '#0d0b08e0'; for (const [a, b] of [[127, 62], [127, 194], [373, 62], [373, 194]]) x.fillRect(a - 26, b - 13, 52, 26); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
  const o = new T.Mesh(new T.PlaneGeometry(6.3, 3.36), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); o.rotation.x = -Math.PI / 2; o.position.y = .002; g.add(o); const om = new T.Mesh(new T.CircleGeometry(12, 64), new T.ShadowMaterial({ opacity: .16, depthWrite: false })); om.rotation.x = -Math.PI / 2; om.receiveShadow = true; g.add(om); return g
}

// ---------- caricamento ----------
/** Libera tutto quello che il veicolo precedente occupava sulla scheda video: con tanti veicoli conta. */
function svuota() {
  togliAnima(); const via_ = m => { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose() }
  if (gruppo) { S.remove(gruppo); gruppo.traverse(o => o.geometry?.dispose()); gruppo = null } if (mondo) { S.remove(mondo); mondo.userData.libera?.(); for (const o of mondo.children) { o.geometry.dispose(); o.dispose?.(); Object.values(o.userData.mat).forEach(via_) } } for (const l of Object.values(linee)) { S.remove(l); l.geometry.dispose() }
  for (const s in mat) Object.values(mat[s]).forEach(via_); Object.values(tex).forEach(t => t.dispose()); for (const l of Object.values(luci)) { l.fondo.dispose(); l.pmrem.dispose() } S.environment = null; S.background = CARTA; mondo = null; linee = {}; mat = {}; tex = {}; luci = {}; spot.splice(0).forEach(l => { S.remove(l, l.target); l.dispose() })
}
async function apri(v) {
  V = v; pronto = false; $('#attesa').classList.remove('via'); fase('Leggo la scheda di ' + v.nome, 0); J = await scarica(vv('veicolo.json'), 0, .02, 'json'); document.title = J.nome; U.sporco.value.setRGB(...(J.polvere || [.36, .245, .15])); plaf.forEach((l, i) => l.position.set(...(J.plafoniere || PLAF)[i]))
  svuota(); $('#provaGuida').disabled = !v.guida; $('#provaGuida').title = v.guida ? '' : 'Per guidarlo va esportato con la parte guida'
  $('#nome').textContent = J.nome; $('#descrizione').textContent = J.descrizione; $('#scheda').innerHTML = ''; for (const [a, b] of J.misure) { const d = document.createElement('div'); d.innerHTML = '<dt></dt><dd></dd>'; d.children[0].textContent = a; d.children[1].textContent = b; $('#scheda').append(d) }
  fase('Carico il modello'); const buf = await scarica(LEGGERO && v.leggero ? via('modello_tel.glb?v=' + v.leggero) : vv('modello.glb'), .02, .8), g = await new GLTFLoader().parseAsync(buf, ''); gruppo = new T.Group(); const pezzi = []; g.scene.traverse(o => o.isMesh && pezzi.push(o))
  for (const o of pezzi) { const u = o.userData; o.geometry.setAttribute('cotto', o.geometry.attributes.color); o.geometry.deleteAttribute('color'); const p = J.materiali[u.materiale]; u.vetro = p.tipo === 'vetro'; o.name = u.gruppo + '|' + u.materiale; o.castShadow = !u.vetro && p.tipo !== 'luce'; o.receiveShadow = p.tipo !== 'luce'; o.renderOrder = u.vetro ? 5 : 0; gruppo.add(o) }
  S.add(gruppo); fase('Preparo materiali e luce', .82); for (const s of ['claude', 'comfy']) { mat[s] = {}; for (const o of gruppo.children) { const k = o.userData.materiale; const ug = Object.values(mat[s]).find(m => m.userData.id === k + (o.userData.gruppo === 'interni')); mat[s][o.name] = ug || crea(k, s, o.userData.gruppo === 'interni'); mat[s][o.name].userData.id = k + (o.userData.gruppo === 'interni') } }
  luci = {}; const LU = LEGGERO ? Object.keys(J.luci).slice(0, 1) : Object.keys(J.luci); for (let i = 0; i < LU.length; i++) await caricaLuce(LU[i], .82 + .16 / LU.length * i, .82 + .16 / LU.length * (i + 1))
  for (const f of J.fari) { const p = y(f), l = new T.SpotLight(0xe8f0ff, 0, 40, .42, .7, 1.4); l.position.copy(p).add(new T.Vector3(.06, 0, 0)); l.target.position.set(p.x + 10, -.4, p.z * 1.3); S.add(l, l.target); spot.push(l) }
  if (!pavimento) S.add(pavimento = rilievo())
  const comfy = V.set.comfy || [], tutti = [...new Set(Object.values(J.mappe).map(m => m[0]))], fatti = tutti.filter(m => comfy.includes(m)).length; for (const k of ['comfy', 'confronto']) $(`[data-c=texture] [data-v=${k}]`).disabled = !fatti
  $('#notaTexture').textContent = !fatti ? 'Le texture di ComfyUI non sono ancora state generate.' : fatti < tutti.length ? `ComfyUI copre ${fatti} materiali su ${tutti.length}, gli altri restano quelli di Claude.` : 'Entrambi i set coprono tutti i materiali.'
  if (!fatti) st.texture = 'claude'
  const gr = [...new Set(gruppo.children.map(o => o.userData.gruppo))]; $('#parti').innerHTML = ''; st.parti = {}; for (const k of [...gr, 'vetri']) { st.parti[k] = true; const l = document.createElement('label'); l.className = 'leva'; l.innerHTML = '<input type="checkbox" checked><span></span>'; l.children[1].textContent = NOMI[k] || k; l.children[0].onchange = e => { st.parti[k] = e.target.checked; aggiorna() }; $('#parti').append(l) }
  $('#mondo').disabled = !J.mondo; $('#nomeMondo').textContent = J.mondo ? 'Mondo, ' + J.mondo.nome.toLowerCase() : 'Nessun mondo per questo veicolo'; if (!J.mondo) st.mondo = false
  await preparaAnimazioni(v); fase('Pronto', 1); vista(0, true); await aggiorna(); pronto = true; $('#attesa').classList.add('via')
}
const ULTRA = () => !LEGGERO && J.mondo?.ultra   // mondo in ultra risoluzione, solo da computer
async function caricaLuce(n, da, a) {
  const pm = new T.PMREMGenerator(R), leggi = async f => { const h = new HDRLoader().parse(await scarica(vv(f), da, a)), t = new T.DataTexture(h.data, h.width, h.height, T.RGBAFormat, h.type); t.colorSpace = T.LinearSRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.flipY = true; t.mapping = T.EquirectangularReflectionMapping; t.needsUpdate = true; return t }
  const u = n === 'mondo' && ULTRA(), luce = await leggi(u ? 'mondo/ambiente.hdr' : `luce_${n}.hdr`), pmrem = pm.fromEquirectangular(luce), fondo = u ? await leggi('mondo/cielo.hdr') : luce; if (u) luce.dispose(); luci[n] = { env: pmrem.texture, pmrem, fondo, ...J.luci[n] }; pm.dispose()
}
const versoSole = () => { const s = J.mondo.sole, e = s.alto * Math.PI / 180, r = s.rotazione * Math.PI / 180; return y([Math.sin(r) * Math.cos(e), Math.cos(r) * Math.cos(e), Math.sin(e)]) }
async function caricaMondo() {
  if (mondo || !J.mondo) return; if (!luci.mondo && J.luci.mondo) { $('#attesa').classList.remove('via'); fase('Carico la luce del mondo', 0); await caricaLuce('mondo', 0, 1) } $('#attesa').classList.remove('via'); fase('Carico il mondo', 0)
  if (ULTRA()) { const { mondoUltra } = await import('./mondo_ultra.js'), q = J.mondo.ultra; mondo = await mondoUltra({ R, fase, carro: gruppo, url: f => via(`mondo/${f}?v=${q}`), sole: versoSole() }); S.add(mondo); $('#attesa').classList.add('via'); return }
  const g = await new GLTFLoader().parseAsync(await scarica(vv('mondo.glb'), 0, .9), ''), ist = await scarica(vv('istanze.json'), .9, 1, 'json'); mondo = new T.Group(); const pezzi = []; g.scene.traverse(o => o.isMesh && pezzi.push(o)); const M = new T.Matrix4()
  for (const o of pezzi) {
    const nm = o.name, terra = nm === 'Terreno', roccia = /^Roccia/.test(nm), acqua = /^Acqua/.test(nm), tinta = o.material.color.clone(); let k = o
    if (!terra) { const L = ist[nm] || ist[nm.replace(/_/g, '.')] || []; k = new T.InstancedMesh(o.geometry, null, L.length); L.forEach((m, i) => k.setMatrixAt(i, M.fromArray(m))); k.computeBoundingSphere(); k.castShadow = roccia }
    k.name = nm; k.receiveShadow = true; k.userData.mat = {}
    for (const s of ['claude', 'comfy']) { const mt = J.mondo.ultra && !terra && J.mappe[o.material.name], b = terra ? 'Terreno' : roccia ? 'Roccia' : mt ? mt[0] : null, mp = mt || b && J.mappe[b], q = b && (V.set[s]?.includes(b) ? s : 'claude'); const m = new T.MeshStandardMaterial({ roughness: 1, side: terra || roccia ? T.FrontSide : T.DoubleSide }); if (b) { m.map = immagine(q, b, 'colore', mp[1]); m.normalMap = immagine(q, b, 'normali', mp[1]); m.roughnessMap = immagine(q, b, 'rugosita', mp[1]) } else m.color.copy(tinta)
      if (acqua) { m.color.setRGB(.020, .030, .028); m.roughness = .04; m.metalness = 0; m.transparent = true; m.opacity = .80; m.depthWrite = false; m.envMapIntensity = 1.6 }
      if (terra) { m.vertexColors = true; m.onBeforeCompile = h => { h.uniforms.uMedia = m.map.userData.media; h.uniforms.uTinta = J.mondo.tinta === 'media' ? m.map.userData.media : { value: new T.Vector3(...(J.mondo.tinta || [.40, .262, .163])) }; h.fragmentShader = 'uniform vec3 uMedia, uTinta;\nvec3 fondo_(vec3 c) { return max(c, vec3(.3 * max(c.r, max(c.g, c.b)))); } // un canale quasi nullo, diviso per la sua media, farebbe puntini colorati\n' + h.fragmentShader.replace('#include <map_fragment>', `float d_ = length(vViewPosition), f_ = 1. - smoothstep(14., 70., d_); vec3 t1 = texture2D(map, vMapUv).rgb, t2 = texture2D(map, vMapUv * .137 + .31).rgb; vec3 t_ = t1 * mix(vec3(1.), min(t2 / fondo_(uMedia), vec3(2.5)), .45); diffuseColor.rgb *= mix(uMedia, t_, f_);`).replace('#include <color_fragment>', 'vec3 vc_ = pow(vColor.rgb, vec3(2.2)); diffuseColor.rgb *= vc_ / fondo_(uTinta);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(nonPerturbedNormal, normal, f_ * .9));') } }
      k.userData.mat[s] = m }
    mondo.add(k)
  }
  S.add(mondo); $('#attesa').classList.add('via')
}
async function caricaLinee() {
  if (Object.keys(linee).length) return; $('#attesa').classList.remove('via'); fase('Carico la topologia', 0); const b = await scarica(vv('topologia.bin'), 0, 1); for (const [k, h] of Object.entries(J.topologia)) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(b, h.pos, h.nv * 3), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(b, h.idx, h.ne * 2), 1)); linee[k] = new T.LineSegments(g, penna); linee[k].renderOrder = 3; S.add(linee[k]) } $('#attesa').classList.add('via')
}

// ---------- stato ----------
let turno = Promise.resolve()
function aggiorna() { return turno = turno.then(_aggiorna).catch(e => { console.error(e); fase(e.message); }) }
async function _aggiorna() {
  if (!gruppo) return; const top = st.superficie === 'topologia', L = top || st.linee; if (st.mondo) await caricaMondo(); if (L) await caricaLinee()
  const w = st.mondo && !top, l = luci[w ? 'mondo' : 'studio'] || Object.values(luci)[0], dentro = st.dove === 'dentro'
  S.environment = l.env; S.background = w ? l.fondo : CARTA; S.backgroundIntensity = 1; S.fog = w ? new T.FogExp2(new T.Color(.40, .35, .335), .00034) : null; const lu = w && ULTRA() && J.mondo.luce_ultra; S.environmentIntensity = lu ? lu.ambiente : w ? 1 : 1.25; R.toneMappingExposure = lu ? lu.esposizione : l.esposizione * (w ? 1.05 : 1.15)
  if (w) { const s = lu || J.mondo.sole; sole.position.copy(versoSole()).multiplyScalar(18); sole.color.setRGB(...s.colore); sole.intensity = s.forza } else { sole.position.set(4, 14, 7); sole.color.set(0xfff6ea); sole.intensity = 1.9 }
  cielo.intensity = w ? 0 : .45; if (mondo) mondo.visible = w; pavimento.visible = !w; plaf.forEach(p => p.intensity = st.fari ? .8 : .15); spot.forEach(s => s.intensity = st.fari && w ? 26 : 0)
  for (const s in mat) for (const m of Object.values(mat[s])) { if (m.userData.acceso) m.color.copy(st.fari ? m.userData.acceso : m.userData.spento); if (m.userData.riflesso) m.emissiveIntensity = st.fari ? m.userData.riflesso : 0 }
  for (const o of gruppo.children) o.visible = st.parti[o.userData.gruppo] && (!o.userData.vetro || st.parti.vetri); piatto.color.copy(CARTA); const tratto = top || st.superficie === 'argilla' ? penna : pennaChiara; for (const k in linee) { linee[k].visible = L && st.parti[k] && !anima; linee[k].material = tratto }
  if (anima) { anima.fari = st.fari; for (const o of anima.mesh) o.visible = st.parti[o.userData.gruppo] && (!o.userData.vetro || st.parti.vetri); for (const o of anima.sagome) if (o.geometry.type === 'CylinderGeometry') o.visible = st.parti.ruote !== false; if (L) anima.lineeDi(linee); anima.fili?.forEach(o => { o.visible = L && st.parti[o.userData.parte]; o.material = tratto }) }
  U.polvere.value = st.polvere; U.occl.value = 1; $('#taglio').hidden = !(st.texture === 'confronto' && st.superficie === 'materiali'); document.body.dataset.sfondo = dentro && !top ? 'dentro' : w ? 'mondo' : 'carta'
  document.querySelectorAll('#banco .scelta').forEach(d => d.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', st[d.dataset.c] === b.dataset.v))); $('#sTexture').style.opacity = st.superficie === 'materiali' ? 1 : .45; for (const k of ['linee', 'mondo', 'fari', 'giro']) $('#' + k).checked = st[k]
  const q = { oggetti: 0, facce: 0, triangoli: 0, vertici: 0 }; for (const [k, v] of Object.entries(J.statistiche)) if (st.parti[k]) for (const c in q) q[c] += v[c]; $('#conta').innerHTML = L ? Object.entries(q).map(([k, v]) => `<span><b>${num(v)}</b> ${k}</span>`).join('') : ''
  R.shadowMap.needsUpdate = true; sporca = true
}
function pulsantiera() { const V_ = J.viste[st.dove]; $('#viste').innerHTML = ''; V_.forEach((v, i) => { const b = document.createElement('button'); b.textContent = v[0]; b.onclick = () => vista(i); $('#viste').append(b) }) }
// i conteggi stanno sopra i pulsanti delle viste, su quante righe vadano a finire
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--viste', e.target.offsetHeight + 'px')).observe($('#viste'))
function vista(i, subito) {
  const v = J.viste[st.dove][i], dentro = st.dove === 'dentro', p = y(v[1]), t = y(v[2]); let f = v[3]; if (dentro) t.sub(p).setLength(.06).add(p); else { const asp = (innerWidth - (innerWidth > 820 ? 290 : 0)) / innerHeight; if (asp < 1.6) f = Math.min(88, f * Math.min(3.1, 1.6 / asp)) }
  pulsantiera(); $('#viste').children[i].setAttribute('aria-pressed', true); C.enabled = false; C.minDistance = dentro ? .01 : 1.6; C.maxDistance = dentro ? .2 : 45; C.rotateSpeed = dentro ? -.32 : .8; C.enableZoom = !dentro; C.enablePan = !dentro; C.maxPolarAngle = dentro ? Math.PI : 1.56
  const a = { p: cam.position.clone(), t: C.target.clone(), f: cam.fov }, salto = subito || viaggio?.salto || st._cambio || matchMedia('(prefers-reduced-motion:reduce)').matches; st._cambio = false; const t0 = performance.now(), D = salto ? 1 : 900
  viaggio = { passo(n) { const k = Math.min(1, (n - t0) / D), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; cam.position.lerpVectors(a.p, p, e); C.target.lerpVectors(a.t, t, e); cam.fov = a.f + (f - a.f) * e; cam.updateProjectionMatrix(); cam.lookAt(C.target); if (k >= 1) { viaggio = null; C.enabled = true; C.update() } } }; sporca = true
}
// ---------- animazioni ----------
// scene.js dice che cosa succede, animazioni.js muove i pezzi. Il modello si divide in parti solo alla prima scena scelta.
let GV = null, SC = [], tScena = 0, attuale = null, _bin = null, mano = { ...RIPOSO }
const LEVE = [['freno', 'Freno', () => 1], ['nitro', 'Nitro', () => 1], ['sterrato', 'Sterrato', (u, D) => u.has('sterrato') || D.assetto], ['fango', 'Fango', u => u.has('fango')], ['notte', 'Notte', u => u.has('notte') || u.has('sterzo')], ['neve', 'Neve', u => u.has('neve')], ['volo', 'Drone in volo', u => u.has('quota')], ['rampa', 'Rampa aperta', (u, D, G) => Object.keys(G.chiudi || {}).length], ['ponte', 'Ponte steso', (u, D, G) => G.ponte]]
async function preparaAnimazioni(v) {
  GV = null; SC = []; _bin = null; st.scena = null; attuale = null; $('#sAnimazioni').hidden = !v.guida; if (!v.guida) return
  GV = await scarica(vv('guida.json') + '-' + v.versioneImmagini, .98, .99, 'json'); SC = scene(GV); const u = new Set((GV.aero || []).flatMap(p => Object.keys(p.moto))); mano = { ...RIPOSO }
  $('#scene').innerHTML = ''; for (const q of [{ id: 'tutto', nome: 'Tutte di seguito' }, ...SC]) { const b = document.createElement('button'); b.dataset.v = q.id; b.textContent = q.nome; b.onclick = () => st.scena === q.id ? fermaScena() : avviaScena(q.id); $('#scene').append(b) }
  $('#mVelocita').max = GV.dati.velocita || 180; $('#mLeve').innerHTML = ''; for (const [k, nome, serve] of LEVE) if (serve(u, GV.dati, GV)) { const l = document.createElement('label'); l.className = 'leva'; l.innerHTML = '<input type="checkbox"><span></span>'; l.children[0].dataset.k = k; l.children[1].textContent = nome; l.children[0].onchange = e => aMano(k, e.target.checked ? 1 : 0); $('#mLeve').append(l) } mostraScena()
}
/** Divide il modello e lo mette sul banco. Ci vuole un attimo solo la prima volta. */
async function creaAnima() {
  if (anima) { anima.esce = false; return } const chi = V, leggera = LEGGERO && V.leggero; $('#notaScena').textContent = 'Un attimo, divido il modello nelle sue parti.'; await new Promise(r => setTimeout(r, 30)); const { Animazioni } = await import('./animazioni.js'); if (!leggera) _bin ||= new Uint8Array(await scarica(vv('guida.bin') + '-' + V.versioneImmagini, 0, 1)); if (chi !== V || guida) return
  anima = new Animazioni({ S, gruppo, G: GV, bin: leggera ? null : _bin, materiale: n => mat.claude[n], rilievo: pavimento, leggero: LEGGERO, mat })
}
let inCoda = Promise.resolve(); const conAnima = f => inCoda = inCoda.then(async () => { await creaAnima(); if (anima) { f?.(); mostraScena(); await aggiorna() } }).catch(rotto)
function avviaScena(id) { st.scena = id; tScena = 0; attuale = null; if (st.ritmo === 'pausa') st.ritmo = 'normale'; if (st.mondo && id !== 'rampa' && id !== 'ponte' && id !== 'torretta' && id !== 'volo') st.mondo = false; conAnima() }   // le ruote girano sul posto: con il paesaggio fermo attorno sembrerebbero slittare
function fermaScena() { st.scena = null; attuale = null; if (st.ritmo === 'pausa') st.ritmo = 'normale'; if (anima) anima.esce = true; mostraScena(); aggiorna() }
function aMano(k, v) { if (st.scena !== 'mano') { mano = { ...RIPOSO, v: anima ? Math.round(anima.com.v) : 0 }; if (st.ritmo === 'pausa') st.ritmo = 'normale' } mano[k] = v; if (k === 'v' && v) st.mondo = false; if (st.scena === 'mano' && anima && !anima.esce) return mostraScena(); st.scena = 'mano'; attuale = null; conAnima() }
function togliAnima() { if (!anima) return; anima.chiudi(); anima = null; st.scena = null; attuale = null; mostraScena(); R.shadowMap.needsUpdate = true; sporca = true }
function mostraScena() {
  const s = st.scena, m = s === 'mano', q = attuale; $('#sRitmo').hidden = !s; $('#notaScena').textContent = !s ? 'Scegli una scena, si ripete finché non la fermi.' : m ? 'Il veicolo segue i comandi a mano.' : q ? (s === 'tutto' ? q.nome + '. ' : '') + q.nota : ''
  document.querySelectorAll('#scene button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === s)); document.querySelectorAll('#mLeve input').forEach(i => { i.checked = !!(m ? mano : anima && s ? anima.com : RIPOSO)[i.dataset.k] })
}
let _quando = 0
function muoviAnima(dt) {
  const ritmo = anima.esce ? 1 : { pausa: 0, lento: .25, normale: 1 }[st.ritmo]; if (!ritmo) return; dt *= ritmo; let com = mano
  if (st.scena === 'mano') com = { ...mano, v: mano.freno ? 0 : mano.v, gas: mano.v ? .5 : 0, fermo: 1 }
  else if (st.scena) { const tutte = st.scena === 'tutto', G = tutte && giro(SC); let q = tutte ? null : SC.find(k => k.id === st.scena), t; tScena += dt; if (tutte) { tScena %= G.durata; [q, t] = G.quale(tScena) } else t = tScena %= q.durata; if (q !== attuale) { attuale = q; mostraScena() } com = q.passo(t) }
  anima.passo(dt, com, st.dove === 'dentro'); if (anima.finita) { togliAnima(); aggiorna(); return } R.shadowMap.needsUpdate = true; sporca = true
  const n = performance.now(); if (n - _quando > 90) { _quando = n; const k = Math.round(anima.v * 3.6); $('#mKmh').textContent = k + ' km/h'; if (st.scena !== 'mano') { $('#mVelocita').value = k; $('#mSterzo').value = -(anima.com.sterzo || 0); $('#mBuche').value = anima.buche; document.querySelectorAll('#mLeve input').forEach(i => { i.checked = !!anima.com[i.dataset.k] }) } }
}
$('#mVelocita').oninput = e => aMano('v', +e.target.value); $('#mSterzo').oninput = e => aMano('sterzo', -e.target.value); $('#mBuche').oninput = e => aMano('buche', +e.target.value); $('#fermaScena').onclick = fermaScena

// ---------- ciclo ----------
function misura() { if (guida) return guida.attiva && guida.misura(); const w = innerWidth, h = innerHeight, lato = w > 820 && !document.body.classList.contains('pulito') ? 290 : 0; R.setSize(w, h, false); cam.aspect = w / h; if (lato) cam.setViewOffset(w, h, lato / 2, 0, w, h); else if (w <= 820 && !document.body.classList.contains('pulito')) cam.setViewOffset(w, h, 0, h * .12, w, h);   // il pannello occupa la parte bassa
   else cam.clearViewOffset(); cam.updateProjectionMatrix(); sporca = true }
const tasti = new Set(); let prima = performance.now()
function disegna() { anima?.scena(pavimento && !pavimento.visible); if (mondo?.visible) mondo.userData.passo?.(cam); const w = innerWidth, h = innerHeight, conf = st.texture === 'confronto' && st.superficie === 'materiali'; if (conf) { const x = Math.round(w * st.taglio); R.setScissorTest(true); R.setScissor(0, 0, x, h); applica('claude'); R.render(S, cam); R.setScissor(x, 0, w - x, h); applica('comfy'); R.render(S, cam); R.setScissorTest(false) } else { applica(st.texture === 'comfy' ? 'comfy' : 'claude'); R.render(S, cam) } }
function ciclo(n) {
  requestAnimationFrame(ciclo); if (guida) { prima = n; return guida.passo(n) } if (!$('#garage').hidden) { prima = n; return } const dt = Math.min(.05, (n - prima) / 1000); prima = n; if (!gruppo) return; if (viaggio) { viaggio.passo(n); sporca = true } else { C.autoRotate = st.giro && st.dove === 'fuori'; C.autoRotateSpeed = .7
    if (tasti.size && st.dove === 'dentro') { const f = new T.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize(); const r = new T.Vector3(-f.z, 0, f.x), m = new T.Vector3().addScaledVector(f, (tasti.has('w') - tasti.has('s'))).addScaledVector(r, (tasti.has('d') - tasti.has('a'))); m.y = tasti.has('e') - tasti.has('q'); m.multiplyScalar(dt * .6); const p = cam.position.clone().add(m).clamp(new T.Vector3(-2.0, .8, -.65), new T.Vector3(.45, 1.75, .65)); m.subVectors(p, cam.position); cam.position.add(m); C.target.add(m); sporca = true }
    if (C.update()) sporca = true }
  if (anima) muoviAnima(dt)
  if (sporca && pronto) { sporca = false; disegna() }
}
C.addEventListener('change', () => sporca = true); addEventListener('resize', misura); misura()
$('#tela').addEventListener('wheel', e => { if (st.dove !== 'dentro') return; e.preventDefault(); cam.fov = T.MathUtils.clamp(cam.fov + e.deltaY * .025, 18, 85); cam.updateProjectionMatrix(); sporca = true }, { passive: false })
document.querySelectorAll('#banco .scelta button').forEach(b => b.onclick = async () => { const c = b.parentElement.dataset.c; if (st[c] === b.dataset.v) return; st[c] = b.dataset.v; if (c === 'dove') { st._cambio = true; vista(0) } await aggiorna() })
for (const k of ['linee', 'mondo', 'fari', 'giro']) $('#' + k).onchange = e => { st[k] = e.target.checked; aggiorna() }
$('#polvere').oninput = e => { st.polvere = +e.target.value; U.polvere.value = st.polvere; sporca = true }
$('#apriScheda').onclick = e => { const s = $('#scheda'); s.hidden = !s.hidden; e.target.setAttribute('aria-expanded', !s.hidden) }
const pulisci = () => { document.body.classList.toggle('pulito'); misura() }; $('#nascondi').onclick = pulisci
const taglia = x => { st.taglio = T.MathUtils.clamp(x, .02, .98); $('#taglio').style.setProperty('--x', st.taglio * 100 + '%'); $('#maniglia').setAttribute('aria-valuenow', Math.round(st.taglio * 100)); sporca = true }
$('#maniglia').onpointerdown = e => { e.target.setPointerCapture(e.pointerId); e.target.onpointermove = m => taglia(m.clientX / innerWidth); e.target.onpointerup = () => e.target.onpointermove = null }
$('#maniglia').onkeydown = e => { if (e.key === 'ArrowLeft') taglia(st.taglio - .02); if (e.key === 'ArrowRight') taglia(st.taglio + .02) }
const altrove = () => guida || !$('#garage').hidden || !$('#attesa').classList.contains('via')
$('#tela').tabIndex = -1
addEventListener('keydown', e => { if (e.target.type === 'range' || altrove() || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape') return location.hash = ''; const k = e.key.toLowerCase(); if ('wasdqe'.includes(k)) tasti.add(k); if (k === 'h') pulisci(); const n = +e.key; if (n && J?.viste[st.dove][n - 1]) vista(n - 1) }); addEventListener('keyup', e => tasti.delete(e.key.toLowerCase())); addEventListener('blur', () => tasti.clear())
window.veicoli = { get anima() { return anima }, get scene() { return SC }, muovi: muoviAnima, avviaScena, fermaScena, st, aggiorna, vista, cam, C, R, S, get guida() { return guida }, scatta: () => { disegna(); return R.info.render } }
requestAnimationFrame(ciclo)

// ---------- percorsi: garage, #VEICOLO e #VEICOLO/guida ----------
const chiudiGuida = () => { if (!guida) return; intero(false); guida.chiudi(); guida = null; C.enabled = !viaggio; misura(); aggiorna() }
async function entraInGuida() {
  togliAnima();   $('#attesa').classList.remove('via'); fase('Preparo la prova di guida', 0); const { Guida } = await import('./guida/guida.js'); C.enabled = false; const set = st.texture === 'comfy' ? 'comfy' : 'claude'
  guida = new Guida({ leggero: LEGGERO, tocco: TOCCO, R, J, V, gruppo, uOccl: U.occl, U, fase, rotto, materiale: n => mat[set][n], scarica: (f, a, b) => scarica(vv(f) + '-' + V.versioneImmagini, a, b), esci: () => { location.hash = V.cartella } }); await guida.apri(); $('#attesa').classList.add('via')
}
async function vai() {
  const [c, g] = decodeURIComponent(location.hash.slice(1)).split('/'), v = parco.find(p => p.cartella === c); $('#ritorna').hidden = true; $('#percento').style.fontSize = ''
  if (!v) { chiudiGuida(); document.title = 'Garage'; mostraGarage(true, V?.cartella); $('#attesa').classList.add('via'); return }
  if (guida && (g !== 'guida' || V !== v)) chiudiGuida(); mostraGarage(false, v.cartella); const nuovo = V !== v || !pronto; if (nuovo) await apri(v); if (nuovo && g !== 'guida') firmaPronta(v); document.title = J.nome; $('#attesa').classList.add('via'); sporca = true; if (g === 'guida' && v.guida && !guida) await entraInGuida()
}
let corsa = Promise.resolve(); const segui = () => corsa = corsa.then(vai).catch(rotto), verso = h => { if (decodeURIComponent(location.hash.slice(1)) === h) segui(); else location.hash = h }
addEventListener('hashchange', segui); $('#vaiGarage').onclick = $('#ritorna').onclick = () => verso(''); $('#provaGuida').onclick = () => { intero(true); verso(V.cartella + '/guida') }; $('#prima').onclick = () => verso(vicino(V.cartella, -1).cartella); $('#dopo').onclick = () => verso(vicino(V.cartella, 1).cartella)
try { preparaSuoni(); parco = await (await fetch('elenco.json?v=12')).json(); if (!parco.length) throw new Error('Nessun veicolo esportato, segui le istruzioni nel file CLAUDE.md della cartella Veicoli.'); $('#prima').hidden = $('#dopo').hidden = parco.length < 2; preparaGarage(parco, { apri: v => verso(v.cartella), guida: v => { intero(true); verso(v.cartella + '/guida') } }); segui(); if (!TOCCO) preparaTelefono() } catch (e) { rotto(e) }
function rotto(e) { console.error(e); pronto = false; try { chiudiGuida() } catch { guida = null } $('#attesa').classList.remove('via'); $('#percento').textContent = 'Fermo'; $('#percento').style.fontSize = '18vw'; $('#fase').textContent = e.message; $('#ritorna').hidden = !parco.length }
