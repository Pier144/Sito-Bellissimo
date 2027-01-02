// Mondo in ultra risoluzione, solo da computer. Legge web/mondo/, scritto da strumenti/mondo_ultra.py e dallo script delle mappe del veicolo.
// Il telefono resta su mondo.glb. Qui: pezzi in tre dettagli scelti secondo la distanza, terreno con colore e rilievo a 8192, trame a 4096,
// ombre del sole su tutto il mondo in una mappa fissa e luce del cielo misurata in un volume, cosi' gli angoli fra le pareti sono scuri davvero.
import * as T from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const GR = 4200, GK = 7.5, VOL = { n: [320, 320, 44], da: [-80, -80, -1.5], a: [80, 80, 33.7] }          // uguali a suolo.py e cava_mappe.py
const RICETTE = { Marmo: 'MARMO', MarmoBlocco: 'MARMO', LegnoTravi: 'LEGNO' }                              // gli altri materiali restano a tinta unita
const AREA = { x: 84, su: 64, giu: 38, prof: 170 }                                                        // mappa delle ombre, in metri nel riferimento del sole

const LUCE = `
uniform highp sampler3D uCielo; uniform highp sampler2DShadow uOmbra; uniform mat4 uOmbraM; uniform sampler2D uLuce; uniform vec4 uCarro; varying vec3 vW;
// dai metri alla griglia deformata. Non si usa asinh: sui numeri negativi la scheda video perde precisione e le mappe lontane si riempiono di puntini
vec2 gri_(vec2 p) { vec2 a = abs(p) * ${(Math.sinh(GK) / GR).toFixed(9)}; return sign(p) * log(a + sqrt(a * a + 1.)) * ${(.5 / GK).toFixed(9)} + .5; }
float sole_(vec3 n) {
  float l = texture2D(uLuce, gri_(vec2(vW.x, -vW.z))).r; vec3 q = (uOmbraM * vec4(vW + n * .09, 1.)).xyz * .5 + .5; vec2 b = min(q.xy, 1. - q.xy); float d = smoothstep(0., .02, min(b.x, b.y)); if (d <= 0. || q.z >= 1.) return l;
  float a = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0.; vec2 r = vec2(${(.05 / (2 * AREA.x)).toFixed(8)}, ${(.05 / (AREA.su + AREA.giu)).toFixed(8)});
  for (int i = 0; i < 16; i++) { float k = float(i) + .5, t = k * 2.3999632 + a; s += textureLod(uOmbra, vec3(q.xy + vec2(cos(t), sin(t)) * sqrt(k / 16.) * r, q.z - .00016), 0.); } return l * mix(1., s / 16., d); }
vec3 cielo_(vec3 n) {   // quanta luce arriva dal cielo: il resto sono pareti chiare, che ne rimandano circa meta'
  vec3 w = vW + n * .5, b = vec3(w.x, -w.z, w.y), nb = vec3(n.x, -n.z, n.y), u = (b - vec3(${VOL.da.map(v => v.toFixed(2))})) / vec3(${VOL.a.map((v, i) => (v - VOL.da[i]).toFixed(2))}); vec2 e = min(u.xy, 1. - u.xy); float f = smoothstep(0., .06, min(e.x, e.y)) * (1. - smoothstep(.95, 1., u.z));
  vec4 q = texture(uCielo, clamp(u, .002, .998)); float o = clamp(q.r * .5 + dot(q.gba - .5, nb), 0., 1.) * f; o = max(o, (1. - texture2D(uLuce, gri_(vec2(vW.x, -vW.z))).g) * (1. - f) * .8); return 1. - o * (1. - vec3(.54, .50, .44)); }
`
/** Sole e cielo del mondo dentro un materiale standard. ao_ e' l'occlusione fine, decisa da chi chiama. */
function innestaLuce(s, U, extra = 'vec3(1.)') {
  Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LUCE)
    .replace('#include <lights_fragment_begin>', 'vec3 gn_ = inverseTransformDirection(nonPerturbedNormal, viewMatrix); float so_ = sole_(gn_);\n' + T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= so_;'))
    .replace('#include <aomap_fragment>', `vec3 ci_ = cielo_(gn_) * ${extra}; reflectedLight.indirectDiffuse *= ci_; reflectedLight.indirectSpecular *= ci_;`)
}

const PIETRA_V = `varying vec3 vLP, vLN; varying mat3 vR; varying vec2 vOff; varying vec2 vUs; attribute vec4 usura;`
const PIETRA_V2 = `#include <project_vertex>
 { mat4 im = modelMatrix * instanceMatrix; vec3 sc = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz)); vW = (im * vec4(position, 1.)).xyz; vLP = position * sc; vLN = normal; vR = mat3(im[0].xyz / sc.x, im[1].xyz / sc.y, im[2].xyz / sc.z); vOff = fract(sin(vec2(dot(im[3].xyz, vec3(1.29, 3.71, 7.82)), dot(im[3].xyz, vec3(2.69, 8.33, 1.83)))) * 437.585); vUs = usura.rg; }`
const PIETRA_F = `varying vec3 vLP, vLN; varying mat3 vR; varying vec2 vOff; varying vec2 vUs; vec3 nl_; float ru_;
vec2 pend_(vec4 t) { vec2 n = t.rg * 2. - 1.; n.y = -n.y; return n / sqrt(max(1. - dot(n, n), .05)); }
// proiezione sui tre assi dell'oggetto: colore, pendenze e rugosita' di una trama larga m metri
void tre_(sampler2D c, sampler2D r, float m, vec3 p, vec3 w, vec2 o, inout vec3 co, inout vec3 pe, inout float ru, float k) {
  vec3 dx = dFdx(p) / m, dy = dFdy(p) / m, q = p / m;
#ifdef LEGNO
  if (w.x > .01) { vec2 u = q.zy + o; vec2 a = dx.zy, b = dy.zy; co += textureGrad(c, u, a, b).rgb * w.x * k; vec4 t = textureGrad(r, u, a, b); vec2 s = pend_(t); pe += vec3(0., s.y, s.x) * w.x * k; ru += t.b * w.x * k; }
#else
  if (w.x > .01) { vec2 u = q.yz + o; vec2 a = dx.yz, b = dy.yz; co += textureGrad(c, u, a, b).rgb * w.x * k; vec4 t = textureGrad(r, u, a, b); vec2 s = pend_(t); pe += vec3(0., s) * w.x * k; ru += t.b * w.x * k; }
#endif
  if (w.y > .01) { vec2 u = q.xz + o.yx; vec2 a = dx.xz, b = dy.xz; co += textureGrad(c, u, a, b).rgb * w.y * k; vec4 t = textureGrad(r, u, a, b); vec2 s = pend_(t); pe += vec3(s.x, 0., s.y) * w.y * k; ru += t.b * w.y * k; }
  if (w.z > .01) { vec2 u = q.xy + o; vec2 a = dx.xy, b = dy.xy; co += textureGrad(c, u, a, b).rgb * w.z * k; vec4 t = textureGrad(r, u, a, b); vec2 s = pend_(t); pe += vec3(s, 0.) * w.z * k; ru += t.b * w.z * k; } }
`
function pietra(tipo, U, tex) {
  const m = new T.MeshStandardMaterial({ roughness: 1 }); m.defines = { ...m.defines, [tipo]: 1 }
  const corpo = tipo === 'LEGNO' ? `
 vec3 p = vec3(vLP.x, -vLP.z, vLP.y), n0 = normalize(vec3(vLN.x, -vLN.z, vLN.y)), w = pow(abs(n0), vec3(6.)); w /= w.x + w.y + w.z; vec3 co = vec3(0.), pe = vec3(0.); ru_ = 0.; tre_(uSegC, uSegR, 1., p, w, vOff, co, pe, ru_, 1.);
 nl_ = normalize(n0 + pe * .8); diffuseColor.rgb = co * (.8 + .4 * vOff.x);` : `
 vec3 p = vec3(vLP.x, -vLP.z, vLP.y), b = vec3(vW.x, -vW.z, vW.y), n0 = normalize(vec3(vLN.x, -vLN.z, vLN.y)), nw = normalize(vR * normalize(vLN)), w = pow(abs(n0), vec3(8.)); w /= w.x + w.y + w.z; float su = smoothstep(.75, .95, nw.y), ver = 1. - smoothstep(.25, .6, abs(nw.y));
 // le vene stanno nel monte, non nel blocco: un solo piano obliquo, continuo anche girando lo spigolo
 vec2 pv = vec2(b.x * .8 + b.y * .62, b.z + .21 * b.x - .33 * b.y); vec4 v1 = texture2D(uVene, pv / 44.), v2 = texture2D(uVene, pv.yx / 11.3 + .37); float cola = texture2D(uVene, vec2(pv.x / 15., b.z / 60. + .2)).b;
 float rott = smoothstep(.25, .75, vUs.x + (v2.g - .5) * .5); rott = max(rott, su * .75); vec3 co = vec3(0.), pe = vec3(0.); ru_ = 0.;
 if (rott < .99) tre_(uSegC, uSegR, 4., p, w, vOff, co, pe, ru_, 1. - rott); if (rott > .01) tre_(uRotC, uRotR, 2.2, p, w, vOff.yx, co, pe, ru_, rott);
 co *= mix(.80, 1.16, smoothstep(.25, .75, v1.g)) * mix(.95, 1.05, v2.g); co = mix(co, co * vec3(.46, .48, .53), clamp(pow(v1.r, .8) * 1.5 + v2.r * .62, 0., .92)); co = mix(co, co * vec3(.93, .74, .50), cola * ver * .48);
 // polvere sui ripiani e sporco al piede delle pareti
 float pie = mod(b.z + .06, 5.5); pie = (1. - smoothstep(0., .25 + .75 * v2.g, pie)) * ver; co = mix(co, vec3(.50, .465, .41) * (.8 + .4 * v2.g), su * .55 + pie * .38); ru_ = mix(ru_, .96, su * .6);
 nl_ = normalize(n0 + pe * mix(.85, .6, su)); diffuseColor.rgb = co;`
  m.onBeforeCompile = s => {
    innestaLuce(s, U, 'mix(.35, 1., vUs.y)'); Object.assign(s.uniforms, tex); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + PIETRA_V).replace('#include <project_vertex>', PIETRA_V2)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSegC, uSegR, uRotC, uRotR, uVene;\n' + PIETRA_F).replace('#include <map_fragment>', corpo)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(ru_, .2, 1.);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(vR * vec3(nl_.x, nl_.z, -nl_.y), 0.)).xyz);')
  }; m.customProgramCacheKey = () => 'ultra' + tipo; return m
}
function tinta(c, U) { const m = new T.MeshStandardMaterial({ roughness: .7 }); m.color.setRGB(...c); m.onBeforeCompile = s => { innestaLuce(s, U); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;') }; m.customProgramCacheKey = () => 'ultraTinta'; return m }
function suolo(U, tex, medie) {
  const m = new T.MeshStandardMaterial({ roughness: 1 }), v3 = a => `vec3(${a.map(v => v.toFixed(4))})`
  m.onBeforeCompile = s => {
    innestaLuce(s, U, 'ca_'); Object.assign(s.uniforms, tex); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <project_vertex>', '#include <project_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uTerC, uTerN, uPiaC, uPiaR, uMonC, uMonR; vec3 ng_, nm_, ca_; float ru_; vec2 pend_(vec4 t) { vec2 n = t.rg * 2. - 1.; n.y = -n.y; return n / sqrt(max(1. - dot(n, n), .05)); }`).replace('#include <map_fragment>', `
 vec2 b = vec2(vW.x, -vW.z), g = gri_(b); float r = length(b), lon = smoothstep(90., 240., r); vec3 C = texture2D(uTerC, g).rgb; nm_ = normalize(texture2D(uTerN, g).xyz * 2. - 1.); vec3 pe = vec3(0.); vec3 rap = vec3(1.); ru_ = .95;
 if (lon < 1.) { // piazzale: due campioni ruotati fra loro, scelti a chiazze, cosi' la tessera non si riconosce
  vec2 u1 = b / 3., u2 = mat2(.7986, .6018, -.6018, .7986) * b / 4.3 + .37; float k = smoothstep(.35, .65, .5 + .5 * sin(b.x * .9 + 2. * sin(b.y * .57)) * cos(b.y * .83 + 1.7 * sin(b.x * .41))); vec2 a1 = dFdx(u1), a2 = dFdy(u1), c1 = dFdx(u2), c2 = dFdy(u2);
  vec3 c = mix(textureGrad(uPiaC, u1, a1, a2).rgb, textureGrad(uPiaC, u2, c1, c2).rgb, k) / ${v3(medie.piazzale)}; vec4 t1 = textureGrad(uPiaR, u1, a1, a2), t2 = textureGrad(uPiaR, u2, c1, c2); rap = mix(rap, c, 1. - lon); pe.xy += mix(pend_(t1), pend_(t2) * mat2(.7986, .6018, -.6018, .7986), k) * (1. - lon) * .9; ru_ = mix(mix(t1.b, t2.b, k), .95, lon); }
 if (lon > 0.) { // monti: roccia a due scale, sul bosco la stessa trama piu' contrastata fa da chiome
  vec3 pv = vec3(b, vW.y), an = abs(nm_), dx = dFdx(pv), dy = dFdy(pv), pw = pow(an, vec3(5.)); pw /= pw.x + pw.y + pw.z; float bo = smoothstep(.0, .03, C.g - C.r); vec3 a = vec3(0.), c = vec3(0.), s = vec3(0.);
#define PIANO(P, W, S) if (W > .02) { a += textureGrad(uMonC, pv.P / 61., dx.P / 61., dy.P / 61.).rgb * W; c += textureGrad(uMonC, pv.P / 233. + .3, dx.P / 233., dy.P / 233.).rgb * W; vec2 z = pend_(textureGrad(uMonR, pv.P / 61., dx.P / 40., dy.P / 40.)) + .7 * pend_(textureGrad(uMonR, pv.P / 233. + .3, dx.P / 150., dy.P / 150.)); s += S * W; }
  PIANO(yz, pw.x, vec3(0., z)) PIANO(xz, pw.y, vec3(z.x, 0., z.y)) PIANO(xy, pw.z, vec3(z, 0.))
  vec3 x = pow(a * c / ${v3(medie.monte.map(v => v * v))}, vec3(.75)); if (bo > .01) { // viste da lontano le scaglie del piazzale, ingrandite, sono chiome d'albero
   vec2 f1 = b / 74., f2 = mat2(.7986, .6018, -.6018, .7986) * b / 131.; float h1 = textureGrad(uPiaC, f1, dFdx(f1), dFdy(f1)).g, h2 = textureGrad(uPiaC, f2, dFdx(f2), dFdy(f2)).g; x = mix(x, vec3(pow(h1 * h2 / ${(medie.piazzale[1] ** 2).toFixed(4)}, 1.7)), bo); s = mix(s, vec3(pend_(textureGrad(uPiaR, f1, dFdx(f1), dFdy(f1))) * 1.6, 0.), bo); }
  rap = mix(rap, x, lon); pe += s * lon * mix(.30, .40, bo); }
 ng_ = normalize(nm_ / max(nm_.z, .25) + pe); diffuseColor.rgb = C * clamp(rap, .2, 2.4);
 vec2 dc = abs(b - uCarro.xy) - uCarro.zw; float fuori = length(max(dc, 0.)) + min(max(dc.x, dc.y), 0.); ca_ = vec3(mix(.16, 1., smoothstep(-.9, 1.5, fuori)));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(ru_, .3, 1.);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(ng_.x, ng_.z, -ng_.y, 0.)).xyz); nonPerturbedNormal = normalize((viewMatrix * vec4(nm_.x, nm_.z, -nm_.y, 0.)).xyz);')
  }; m.customProgramCacheKey = () => 'ultraSuolo'; return m
}

/** Costruisce il mondo. url(file) da' l'indirizzo in web/mondo/, sole e' la posizione della luce, carro il gruppo del veicolo. */
export async function mondoUltra({ R, url, fase, sole, carro }) {
  const via = [], tieni = x => (via.push(x), x), prendi = async f => { const r = await fetch(url(f)); if (!r.ok) throw new Error('Manca il file mondo/' + f); return r }; let fatti = 0; const passo = () => fase(null, Math.min(.97, ++fatti / 19))
  async function trama(f, colore, gira) {
    const i = await createImageBitmap(await (await prendi(f)).blob(), { imageOrientation: gira ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = tieni(new T.Texture(i)); t.flipY = false; t.anisotropy = R.capabilities.getMaxAnisotropy(); t.wrapS = t.wrapT = /^terreno/.test(f) ? T.ClampToEdgeWrapping : T.RepeatWrapping; if (colore) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; i.close() }; R.initTexture(t); passo(); return { value: t }
  }
  const [J, medie, ist, tb, vol, glb] = await Promise.all([prendi('ultra.json').then(r => r.json()), prendi('trame.json').then(r => r.json()), prendi('istanze.bin').then(r => r.arrayBuffer()), prendi('terreno.bin').then(r => r.arrayBuffer()), prendi('cielo.bin').then(r => r.arrayBuffer()), prendi('pezzi.glb').then(r => r.arrayBuffer()).then(b => new GLTFLoader().parseAsync(b, ''))]); passo()
  const NOMI = [['uTerC', 'terreno_c.jpg', 1, 1], ['uTerN', 'terreno_n.jpg'], ['uLuce', 'terreno_luce.jpg'], ['uVene', 'vene.jpg'], ['uPiaC', 'piazzale_c.jpg', 1], ['uPiaR', 'piazzale_r.jpg'], ['uMonC', 'monte_c.jpg', 1], ['uMonR', 'monte_r.jpg'], ['uSegC', 'segato_c.jpg', 1], ['uSegR', 'segato_r.jpg'], ['uRotC', 'rotto_c.jpg', 1], ['uRotR', 'rotto_r.jpg'], ['legC', 'legno_c.jpg', 1], ['legR', 'legno_r.jpg']], X = {}
  await Promise.all(NOMI.map(async ([k, ...a]) => X[k] = await trama(...a)))
  const c3 = tieni(new T.Data3DTexture(new Uint8Array(vol), ...VOL.n)); c3.format = T.RGBAFormat; c3.minFilter = c3.magFilter = T.LinearFilter; c3.unpackAlignment = 1; c3.needsUpdate = true
  // ---- ombre del sole: una sola volta, viste dal sole, su un riquadro che copre tutta la cava
  const L = 8192, H = 4096, oc = new T.OrthographicCamera(-AREA.x, AREA.x, AREA.su, -AREA.giu, 1, 2 * AREA.prof), dir = sole.clone().normalize(); oc.position.copy(dir).multiplyScalar(AREA.prof); oc.lookAt(0, 0, 0); oc.updateMatrixWorld(true)
  const dt = new T.DepthTexture(L, H, T.UnsignedIntType); dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter; const rt = tieni(new T.WebGLRenderTarget(L, H, { depthTexture: dt, generateMipmaps: false })); via.push(dt)
  const bx = new T.Box3().setFromObject(carro), ce = bx.getCenter(new T.Vector3()), me = bx.getSize(new T.Vector3()); me.x = Math.min(me.x, 7.6)
  const U = { uCielo: { value: c3 }, uOmbra: { value: dt }, uOmbraM: { value: new T.Matrix4().multiplyMatrices(oc.projectionMatrix, oc.matrixWorldInverse) }, uLuce: X.uLuce, uCarro: { value: new T.Vector4(0, -ce.z, me.x / 2, me.z / 2 - .1) } }
  const G = new T.Group(), nuovo = (o, m) => { o.userData.mat = { claude: m, comfy: m }; o.material = m; o.receiveShadow = true; G.add(o); return o }
  // ---- terreno, 144 riquadri che condividono gli stessi vertici
  const n = J.terreno, q = new Float32Array(tb), P = new Float32Array(n * n * 3); for (let i = 0, k = 0; i < n; i++) for (let j = 0; j < n; j++) { P[k++] = q[i]; P[k++] = q[n + i * n + j]; P[k++] = -q[j] }
  const pa = new T.BufferAttribute(P, 3), ms = suolo(U, { uTerC: X.uTerC, uTerN: X.uTerN, uPiaC: X.uPiaC, uPiaR: X.uPiaR, uMonC: X.uMonC, uMonR: X.uMonR }, medie), D = 12, terra = []
  for (let a = 0; a < D; a++) for (let b = 0; b < D; b++) {
    const i0 = Math.round(a * (n - 1) / D), i1 = Math.round((a + 1) * (n - 1) / D), j0 = Math.round(b * (n - 1) / D), j1 = Math.round((b + 1) * (n - 1) / D), I = new Uint32Array((i1 - i0) * (j1 - j0) * 6); let k = 0, lo = 1e9, hi = -1e9
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) { const s = i * n + j, h = P[s * 3 + 1]; if (h < lo) lo = h; if (h > hi) hi = h; I[k++] = s; I[k++] = s + n; I[k++] = s + n + 1; I[k++] = s; I[k++] = s + n + 1; I[k++] = s + 1 }
    const g = new T.BufferGeometry(); g.setAttribute('position', pa); g.setIndex(new T.BufferAttribute(I, 1)); const B = new T.Box3(new T.Vector3(q[i0], lo - 20, -q[j1]), new T.Vector3(q[i1], hi + 20, -q[j0])); g.boundingBox = B; g.boundingSphere = B.getBoundingSphere(new T.Sphere()); const o = nuovo(new T.Mesh(g), ms); o.name = 'Terreno'; terra.push(o)
  }
  // ---- pezzi
  const mat = {}, geo = {}, M = new Float32Array(ist), pezzi = []; glb.scene.traverse(o => { if (o.isMesh) { const g = o.geometry; if (g.attributes.color) { g.setAttribute('usura', g.attributes.color); g.deleteAttribute('color') } g.computeBoundingSphere(); geo[o.name] = g } })
  for (const [nome, d] of Object.entries(J.pezzi)) {
    const r = RICETTE[d.materiale], m = mat[d.materiale] ||= r ? pietra(r, U, r === 'LEGNO' ? { uSegC: X.legC, uSegR: X.legR } : { uSegC: X.uSegC, uSegR: X.uSegR, uRotC: X.uRotC, uRotR: X.uRotR, uVene: X.uVene }) : tinta(J.materiali[d.materiale].colore, U), g0 = geo[nome], N = d.n, a = new Float32Array(N * 16), c = new Float32Array(N * 4), s0 = g0.boundingSphere, v = new T.Vector3(), m4 = new T.Matrix4()
    for (let i = 0; i < N; i++) { const o = (d.da + i) * 12, f = k => M[o + k]; m4.set(f(0), f(2), -f(1), f(3), f(8), f(10), -f(9), f(11), -f(4), -f(6), f(5), -f(7), 0, 0, 0, 1); m4.toArray(a, i * 16); v.copy(s0.center).applyMatrix4(m4); c[i * 4] = v.x; c[i * 4 + 1] = v.y; c[i * 4 + 2] = v.z; c[i * 4 + 3] = s0.radius * Math.hypot(a[i * 16], a[i * 16 + 1], a[i * 16 + 2]) }
    const piccoli = /^(Sasso|Scaglia)/.test(nome), liv = ['', 'M', 'L'].filter(l => geo[nome + l]).map(l => { const k = nuovo(new T.InstancedMesh(geo[nome + l], null, N), m); k.instanceMatrix.setUsage(T.DynamicDrawUsage); k.frustumCulled = false; k.castShadow = piccoli; k.name = nome + l; return k }); pezzi.push({ a, c, N, liv, piccoli, soglie: liv.length === 3 ? [7, 21] : [nome[0] === 'S' && nome[1] === 'a' ? 160 : 48] })
  }
  // ---- dettaglio secondo la distanza, a ogni spostamento della vista
  const fr = new T.Frustum(), pv = new T.Matrix4(), sf = new T.Sphere(), ultima = new T.Matrix4(); let primo = true
  function scegli(cam) {
    cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (!primo && pv.equals(ultima)) return; primo = false; ultima.copy(pv); fr.setFromProjectionMatrix(pv, cam.coordinateSystem); const z = Math.tan(cam.fov * Math.PI / 360) / .4142, e = cam.matrixWorld.elements, ex = e[12], ey = e[13], ez = e[14]
    for (const p of pezzi) {
      const k = p.liv.map(() => 0), u = p.liv.length
      for (let i = 0; i < p.N; i++) { const o = i * 4, x = p.c[o], y = p.c[o + 1], w = p.c[o + 2], r = p.c[o + 3], d = Math.max(0, Math.hypot(x - ex, y - ey, w - ez) - r) * z / r; const ombra = p.piccoli && x * x + w * w < 144; if (!ombra) { if (d > 1500) continue; sf.center.set(x, y, w); sf.radius = r; if (!fr.intersectsSphere(sf)) continue }
        let l = 0; while (l < u - 1 && d > p.soglie[l]) l++; p.liv[l].instanceMatrix.array.set(p.a.subarray(i * 16, i * 16 + 16), k[l]++ * 16) }
      p.liv.forEach((m, l) => { m.count = k[l]; m.visible = k[l] > 0; m.instanceMatrix.clearUpdateRanges(); if (k[l]) { m.instanceMatrix.addUpdateRange(0, k[l] * 16); m.instanceMatrix.needsUpdate = true } })
    }
  }
  { const s = new T.Scene(), nero = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false }), tmp = []; for (const o of terra) { const k = new T.Mesh(o.geometry, nero); s.add(k) }
    for (const p of pezzi) { const k = new T.InstancedMesh(p.liv[p.piccoli ? p.liv.length - 1 : Math.min(1, p.liv.length - 1) * (p.liv.length === 3)].geometry, nero, p.N); k.instanceMatrix.array.set(p.a); k.frustumCulled = false; s.add(k); tmp.push(k) }
    const pr = R.getRenderTarget(), au = R.shadowMap.needsUpdate; R.setRenderTarget(rt); R.clear(); R.render(s, oc); R.setRenderTarget(pr); R.shadowMap.needsUpdate = au; tmp.forEach(k => k.dispose()); nero.dispose() }
  G.userData.passo = scegli; G.userData.libera = () => via.forEach(x => x.dispose()); return G
}
