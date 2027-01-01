// Il canyon: terreno a blocchi, rocce, cielo, oggetti lungo la pista.
import * as T from 'three'
import { quota, altopiano, carattere, sullaPista, punto, rumore, LUNGHEZZA, RAMPE, RAMPA, CONCHE, CONCA, conca, lim, liscio, mescola } from './pista.js'

export const SOLE = new T.Vector3(-.62, .40, .52).normalize()
export const FOSCHIA = new T.Color('#e2b48c')
export const U = { tramonto: { value: 0 }, fari: { value: 0 }, tempo: { value: 0 }, soleVista: { value: new T.Vector3() }, ombra: { value: 1 } }
// il sole scende sempre dalla stessa parte: due ombre cotte (alto e basso) bastano a tutto il giro
const orizzonte = Math.hypot(SOLE.x, SOLE.z) / SOLE.y, BASSO = .115, AZ = [SOLE.x / Math.hypot(SOLE.x, SOLE.z), SOLE.z / Math.hypot(SOLE.x, SOLE.z)], F0 = FOSCHIA.clone(), F1 = new T.Color('#dd7a4c')
/** luci e colori che gioco.js ed effetti.js prendono dalla mappa; coppie pomeriggio, tramonto */
export const LUCE = { sole: ['#ffd3a0', '#ff7a38'], cielo: ['#b9d3e6', '#8584b4'], terra: ['#c08a62', '#a4583e'], forzaSole: [4.3, 3.7], forzaCielo: [1.15, .85], nebbia: [.00098, .0012], ambiente: [.95, .78], esposizione: [1.06, 1.14], suolo: ['#8f6443', '#6a3a2a'] }
export const TINTA = { polvere: [.84, .62, .43], sassi: [.34, .21, .13], sporco: [.125, .070, .036], fango: [.085, .046, .023], spruzzo: [.17, .098, .052] }
/** k da 0 (pomeriggio) a 1 (sole sull'orizzonte) */
export function tramonta(k) { U.tramonto.value = k; const p = mescola(1 / orizzonte, BASSO, 1 - (1 - k) ** 1.35); SOLE.set(AZ[0], p, AZ[1]).normalize(); FOSCHIA.lerpColors(F0, F1, k); U.fari.value = liscio(.45, .8, k) }
/** l'ombra dei monti tocca solo la luce del sole, non quella dei fari */
export const LUCI = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= ombra_;')
const TL = new T.TextureLoader()
const tex = (f, srgb) => { const t = TL.load('img/' + f + '.webp'); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 6; if (srgb) t.colorSpace = T.SRGBColorSpace; return t }

// foschia che si scalda guardando verso il sole, uguale per tutti i materiali
export const NEBBIA = `#ifdef USE_FOG
 float fogFactor = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
 float versoSole = pow(max(dot(-normalize(vViewPosition), uSoleVista), 0.), 5.);
 gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, mix(vec3(1., .80, .52), vec3(1., .46, .20), uTr), versoSole * .75), fogFactor);
#endif`

// ---------- roccia e terra ----------
const TT = { terra: { value: null }, terraR: { value: null }, roccia: { value: null }, rocciaR: { value: null } }
/** istanze: false il terreno, true le rocce ferme, 'mobile' quelle che cadono (il disegno viaggia con loro) */
export function materialeSuolo(istanze) {
  const mobile = istanze === 'mobile'
  const m = new T.MeshStandardMaterial({ roughness: .96, metalness: 0 }); m.envMapIntensity = .75
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tTerra: TT.terra, tTerraR: TT.terraR, tRoccia: TT.roccia, tRocciaR: TT.rocciaR, uSoleVista: U.soleVista, uTr: U.tramonto })
    s.vertexShader = (istanze ? 'attribute vec3 aIst; varying vec4 vD;' : 'attribute vec4 aDati; varying vec4 vD;') + 'varying vec3 vW, vNW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${istanze ? 'vec4 w_ = modelMatrix * instanceMatrix * vec4(position, 1.); vNW = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vD = vec4(90., aIst);' + (mobile ? ' w_.xyz = position * length(instanceMatrix[0].xyz) + instanceMatrix[0].w; vNW = normal;' : '') : 'vec4 w_ = modelMatrix * vec4(position, 1.); vNW = normal; vD = aDati;'} vW = w_.xyz;`)
    s.fragmentShader = `uniform sampler2D tTerra, tTerraR, tRoccia, tRocciaR; uniform vec3 uSoleVista; uniform float uTr; varying vec4 vD; varying vec3 vW, vNW;
      vec3 strati(float y){ float b = fract(y); vec3 a = vec3(.64,.37,.25), c = vec3(.74,.50,.36), d = vec3(.47,.25,.18), e = vec3(.82,.64,.49);
        return b < .28 ? mix(a, c, smoothstep(.20,.28,b)) : b < .5 ? mix(c, d, smoothstep(.44,.5,b)) : b < .68 ? mix(d, a, smoothstep(.62,.68,b)) : b < .8 ? mix(a, e, smoothstep(.76,.8,b)) : mix(e, a, smoothstep(.93,1.,b)); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
      vec3 nw = normalize(vNW); float lat = abs(vD.x); vec2 g = vW.xz;
      vec3 macro = texture2D(tRocciaR, g / 97.).rgb; float mac = macro.b;
      vec3 t1 = texture2D(tTerra, g / 3.1).rgb, t2 = texture2D(tTerra, mat2(.8,.6,-.6,.8) * g / 9.7).rgb; vec3 r1 = texture2D(tTerraR, g / 3.1).rgb;
      vec3 terra = mix(t1, t2, .42) * mix(vec3(1.10,.88,.78), vec3(1.26,1.07,.95), smoothstep(.3,.7,mac));
      vec3 b = pow(abs(nw), vec3(4.)); b.y = 0.; b /= max(b.x + b.z, 1e-4);
      vec3 rx = texture2D(tRoccia, vW.zy / vec2(8.5,7.)).rgb, rz = texture2D(tRoccia, vW.xy / vec2(8.5,7.)).rgb, qx = texture2D(tRocciaR, vW.zy / vec2(8.5,7.)).rgb, qz = texture2D(tRocciaR, vW.xy / vec2(8.5,7.)).rgb;
      vec3 rc = (rx * b.x + rz * b.z), rr = (qx * b.x + qz * b.z);
      // la stessa roccia a tre scale: grandi blocchi, strati, grana da vicino
      vec3 gx = texture2D(tRocciaR, vW.zy / vec2(31.,23.) + .37).rgb, gz = texture2D(tRocciaR, vW.xy / vec2(31.,23.) + .37).rgb, fx = texture2D(tRocciaR, vW.zy / 2.3).rgb, fz = texture2D(tRocciaR, vW.xy / 2.3).rgb;
      vec3 gg = gx * b.x + gz * b.z, ff = fx * b.x + fz * b.z; float vic = 1. - smoothstep(18., 60., vViewPosition.z), lungo = b.x > b.z ? vW.z : vW.x;
      float colata = texture2D(tRocciaR, vec2(lungo / 13., vW.y / 190.)).b * .6 + texture2D(tRocciaR, vec2(lungo / 4.7 + .4, vW.y / 90.)).b * .4;
      float rl = dot(rc, vec3(.33)) / .27; float ys = vW.y * .049 + sin(vW.x * .021) * .17 + sin(vW.z * .027 + 1.) * .17 + (gg.b - .5) * .20 + (rr.b - .5) * .09; vec3 roc = mix(strati(ys), strati(ys * 2.7 + .3), .34) * mix(.55, 1.12, clamp(rl * .72, 0., 1.)) * .80; roc = mix(roc, rc * 1.35, .30);
      roc *= mix(.50, 1.22, smoothstep(.22, .72, gg.b)) * mix(.62, 1.16, smoothstep(.25, .70, rr.b)) * mix(1., mix(.72, 1.14, ff.b), vic);
      roc = mix(roc, roc * vec3(.46, .40, .42), smoothstep(.56, .74, colata) * .62 * (1. - smoothstep(.2, .6, abs(nw.y))));
      float kr = 1. - smoothstep(.70, .86, nw.y + (r1.b - .5) * .22);
      ${istanze ? 'kr = max(kr, .72);' : ''}
      // strada battuta con le due carreggiate
      float bordo = lat + (mac - .5) * 5. + (r1.b - .5) * 1.4, str = 1. - smoothstep(5.2, 7.6, bordo), solco = 0., dS = 0.;
      { float l = vD.x + (texture2D(tRocciaR, g / 61.).r - .5) * 1.6; for (int i = 0; i < 4; i++) { float c = i == 0 ? -.95 : i == 1 ? .95 : i == 2 ? -3.3 : 2.9, f = i < 2 ? 1. : .55, q = (l - c) / .34, e = exp(-q * q) * f; solco += e; dS += -2. * q / .34 * e; } }
      vec3 battuta = mix(terra, vec3(.60,.425,.295) * (.82 + .36 * r1.b), .62); battuta *= 1. - .13 * solco * (.6 + .8 * r1.b);
      terra = mix(terra, battuta, str);
      vec3 suolo = mix(terra, roc, kr); diffuseColor.rgb = mix(vec3(dot(suolo, vec3(.35,.5,.15))), suolo, .97) * .94;`)
      .replace('#include <normal_fragment_maps>', `
      { vec2 a = r1.rg - .5, cx = qx.rg - .5, cz = qz.rg - .5; vec3 n = nw;
        n += (1. - kr) * vec3(a.x, 0., -a.y) * mix(1.5, .8, str);
        vec2 kx = gx.rg - .5, kz = gz.rg - .5, hx = fx.rg - .5, hz = fz.rg - .5;
        n += kr * (b.x * vec3(0., cx.y * 2.3 + kx.y * 2.6 + hx.y * 1.4 * vic, cx.x * 2.3 + kx.x * 2.6 + hx.x * 1.4 * vic) + b.z * vec3(cz.x * 2.3 + kz.x * 2.6 + hz.x * 1.4 * vic, cz.y * 2.3 + kz.y * 2.6 + hz.y * 1.4 * vic, 0.));
        vec3 dl = cross(dFdy(vViewPosition), normal), dm = cross(normal, dFdx(vViewPosition)); vec2 dq = vec2(dFdx(vD.x), dFdy(vD.x)); float dt_ = dot(dFdx(vViewPosition), dl);
        vec3 gr = abs(dt_) > 1e-9 ? (dl * dq.x + dm * dq.y) / dt_ : vec3(0.);
        normal = normalize((viewMatrix * vec4(normalize(n), 0.)).xyz - gr * clamp(dS, -3., 3.) * .11 * str * (1. - kr) * (1. - smoothstep(20., 90., vViewPosition.z))); }`)
      .replace('#include <lights_fragment_begin>', 'float ombra_ = mix(vD.y, vD.w, uTr);\n' + LUCI)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse *= vD.z; reflectedLight.indirectSpecular *= vD.z * .3;')
      .replace('#include <fog_fragment>', NEBBIA)
  }
  if (mobile) { const prima = m.onBeforeCompile; m.onBeforeCompile = s => { prima(s); s.fragmentShader = s.fragmentShader.replace('normal = normalize((viewMatrix *', '#if 0\n normal = normalize((viewMatrix *').replace('(1. - smoothstep(20., 90., vViewPosition.z))); }', '(1. - smoothstep(20., 90., vViewPosition.z)));\n#endif\n }') } }
  m.customProgramCacheKey = () => 'suolo' + istanze; return m
}

// ---------- cielo ----------
export function cielo() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uS: { value: SOLE }, uF: { value: FOSCHIA }, uT: U.tempo, uTr: U.tramonto }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 uS, uF; uniform float uT, uTr;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return s; }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.), c = max(dot(v, uS), 0.);
        vec3 k = mix(uF, mix(vec3(.60,.70,.74), vec3(.80,.44,.36), uTr), smoothstep(.0,.16,y)); k = mix(k, mix(vec3(.20,.42,.62), vec3(.12,.13,.33), uTr), smoothstep(.10,mix(.62,.52,uTr),y));
        k = mix(k, mix(vec3(1.,.80,.52), vec3(1.25,.48,.14), uTr), pow(c, mix(5.,3.,uTr)) * .75 * (1. - smoothstep(.0,.6,y)));
        vec2 p = v.xz / (y + .13); float f = fb(p * vec2(.55,1.5) + uT * .004); float q = smoothstep(.50,.86,f) * smoothstep(.02,.20,y) * .75; k = mix(k, mix(mix(vec3(1.,.93,.86), vec3(.86,.40,.38), uTr), mix(vec3(1.,.84,.64), vec3(1.5,.58,.24), uTr), pow(c,mix(3.,1.5,uTr))), q);
        vec2 sg = v.xz / (y + .3) * 130., st = floor(sg); k += vec3(.9,.92,1.) * step(.992, h(st + 7.)) * (1. - smoothstep(.04, .24, length(fract(sg) - .5))) * smoothstep(.62,1.,uTr) * smoothstep(.22,.6,y) * (1. - q) * .55;
        k += mix(vec3(1.,.72,.40), vec3(1.,.42,.12), uTr) * pow(c, mix(60.,34.,uTr)) * mix(.5,.9,uTr) + mix(vec3(1.,.90,.70), vec3(1.,.50,.18), uTr) * smoothstep(mix(.9994,.9976,uTr), mix(.9998,.9984,uTr), c) * mix(14.,3.2,uTr);
        gl_FragColor = vec4(k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })
  const s = new T.Mesh(new T.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; return s
}

// ---------- mappa grezza: ombre dei monti e luce del cielo ----------
const X0 = -610, Z0 = -905, LATO = 1836, PG = 6, NG = LATO / PG + 1
let alt; const leggi = (x, z) => { const u = lim((x - X0) / PG, 0, NG - 1.001), v = lim((z - Z0) / PG, 0, NG - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NG + i; return mescola(mescola(alt[k], alt[k + 1], a), mescola(alt[k + NG], alt[k + NG + 1], a), b) }
const oriz = Math.hypot(SOLE.x, SOLE.z), sx = SOLE.x / oriz, sz = SOLE.z / oriz, ALTA = SOLE.y / oriz
export function soleggiato(x, y, z, pend = ALTA) { let m = 1; for (let t = 9; t < 330; t += 5 + t * .06) { const d = y + 1 + t * pend - leggi(x + sx * t, z + sz * t); m = Math.min(m, .5 + d / (1.2 + t * .035)); if (m <= 0) return 0 } return liscio(0, 1, m) }
const aperto = (x, y, z) => { let s = 0; for (let k = 0; k < 8; k++) { const a = k * .785, c = Math.cos(a), q = Math.sin(a); s += Math.max(0, (leggi(x + c * 13, z + q * 13) - y) / 13, (leggi(x + c * 32, z + q * 32) - y) / 32) } return lim(1.04 - s / 8 * .72, .28, 1) }

const indici = {}
function indice(n) { if (indici[n]) return indici[n]; const a = [], w = n + 3; for (let j = 0; j < n + 2; j++) for (let i = 0; i < n + 2; i++) { const k = j * w + i; a.push(k, k + w, k + 1, k + 1, k + w, k + w + 1) } return indici[n] = new T.BufferAttribute(new Uint16Array(a), 1) }
function blocco(x0, z0, lato, n) {        // griglia n x n con un bordo che scende, per nascondere le giunte
  const c = lato / n, w = n + 3, H = new Float32Array(w * w), P = new Float32Array(w * w * 3), N = new Float32Array(w * w * 3), D = new Float32Array(w * w * 4), r = {}
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = x0 + (i - 1) * c, z = z0 + (j - 1) * c, k = j * w + i; sullaPista(x, z, r); H[k] = quota(x, z, r); D[k * 4] = lim(r.lato, -90, 90) }
  let lo = 1e9, hi = -1e9
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const bordo = i === 0 || j === 0 || i === w - 1 || j === w - 1, a = lim(i, 1, w - 2), b = lim(j, 1, w - 2), k = j * w + i, q = b * w + a, y = H[q], x = x0 + (a - 1) * c, z = z0 + (b - 1) * c
    const nx = H[q - 1] - H[q + 1], nz = H[q - w] - H[q + w], l = Math.hypot(nx, 2 * c, nz); P.set([x, bordo ? y - 2 - c * .8 : y, z], k * 3); N.set([nx / l, 2 * c / l, nz / l], k * 3); D[k * 4] = D[q * 4]; D[k * 4 + 1] = soleggiato(x + nx / l * 3.5, y + 1.2, z + nz / l * 3.5); D[k * 4 + 2] = aperto(x, y, z); D[k * 4 + 3] = soleggiato(x + nx / l * 3.5, y + 1.2, z + nz / l * 3.5, BASSO); lo = Math.min(lo, y); hi = Math.max(hi, y)
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('aDati', new T.BufferAttribute(D, 4)); g.setIndex(indice(n))
  g.boundingSphere = new T.Sphere(new T.Vector3(x0 + lato / 2, (lo + hi) / 2, z0 + lato / 2), Math.hypot(lato * .72, (hi - lo) / 2 + 4)); return g
}

// ---------- pezzi sparsi ----------
let seme = 7; const caso = () => { seme = Math.imul(seme, 48271) >>> 0; return (seme % 2147483647) / 2147483647 }, tra = (a, b) => a + (b - a) * caso()
function masso(d, sch) { const g = new T.IcosahedronGeometry(1, d), p = g.attributes.position, v = new T.Vector3(); const o = tra(0, 90); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = .72 + .5 * rumore(v.x * 1.3 + o, v.y * 1.3 + v.z * 1.7 + o) + .16 * rumore(v.x * 4 + o, v.z * 4 + v.y * 3); v.multiplyScalar(f); v.y *= sch; const q = Math.round(v.y * 3.2) / 3.2; v.y = mescola(v.y, q, .45); p.setXYZ(i, v.x, v.y, v.z) } g.computeVertexNormals(); return g }
/** roccia spigolosa: una sfera tagliata da piani a caso */
export function scheggia(sx, sy, sz, tagli = 20) { const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new T.Vector3(), N = Array.from({ length: tagli }, () => [new T.Vector3(tra(-1, 1), tra(-.8, .8), tra(-1, 1)).normalize(), tra(.40, .74)]); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of N) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e) } p.setXYZ(i, v.x * sx * 1.5, v.y * sy * 1.5, v.z * sz * 1.5) } g.computeVertexNormals(); return g }
function ciuffo() { const P = [], C = [], N = []; for (let i = 0; i < 20; i++) { const a = tra(0, 6.28), r = tra(0, .12), h = tra(.35, .85), s = tra(.15, .55), c = Math.cos(a), q = Math.sin(a), w = tra(.012, .024), b = tra(.7, 1.1); const p0 = [c * r - q * w, 0, q * r + c * w], p1 = [c * r + q * w, 0, q * r - c * w], m = [c * (r + s * .4), h * .7, q * (r + s * .4)], t = [c * (r + s), h, q * (r + s)]; P.push(...p0, ...p1, ...m, ...p0, ...m, ...t); for (const k of [.35, .35, .8, .35, .8, 1.15]) { C.push(.24 * b * k, .19 * b * k, .075 * b * k); N.push(c * .3, .95, q * .3) } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g }
const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V1 = new T.Vector3(), V2 = new T.Vector3()
function istanzia(scena, geo, mat, L, ombra) {   // L = [x,y,z, rx,ry,rz, sx,sy,sz, sole, cielo]; raggruppate lungo la pista
  const zone = {}; for (const l of L) (zone[Math.floor((l[0] - X0) / 260) + '_' + Math.floor((l[2] - Z0) / 260)] ??= []).push(l)
  for (const z of Object.values(zone)) { const g = geo.clone(), m = new T.InstancedMesh(g, mat, z.length), a = new Float32Array(z.length * 3); z.forEach((l, i) => { m.setMatrixAt(i, M4.compose(V1.set(l[0], l[1], l[2]), Q.setFromEuler(EU.set(l[3], l[4], l[5])), V2.set(l[6], l[7], l[8]))); a[i * 3] = l[9] ?? soleggiato(l[0], l[1] + .6, l[2]); a[i * 3 + 1] = l[10] ?? aperto(l[0], l[1], l[2]); a[i * 3 + 2] = l[11] ?? soleggiato(l[0], l[1] + .6, l[2], BASSO) }); g.setAttribute('aIst', new T.InstancedBufferAttribute(a, 3)); m.computeBoundingSphere(); m.castShadow = ombra; m.receiveShadow = true; scena.add(m) }
}
/** materiale semplice che rispetta sole e foschia del canyon */
export function semplice(o, vento) { const m = new T.MeshStandardMaterial({ roughness: .8, ...o }); m.onBeforeCompile = s => { s.uniforms.uSoleVista = U.soleVista; s.uniforms.uTr = U.tramonto; s.uniforms.uT = U.tempo; s.vertexShader = '#ifdef USE_INSTANCING\nattribute vec3 aIst; varying vec3 vIst;\n#endif\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vIst = aIst;\n#endif'); if (vento) s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(uT * 2.3 + instanceMatrix[3].x + instanceMatrix[3].z) * .09 * position.y;'); s.fragmentShader = 'uniform vec3 uSoleVista; uniform float uTr;\n#ifdef USE_INSTANCING\nvarying vec3 vIst;\n#endif\n' + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifdef USE_INSTANCING\n reflectedLight.indirectDiffuse *= vIst.y;\n#endif').replace('#include <lights_fragment_begin>', 'float ombra_ = 1.;\n#ifdef USE_INSTANCING\n ombra_ = mix(vIst.x, vIst.z, uTr);\n#endif\n' + LUCI).replace('#include <fog_fragment>', NEBBIA) }; m.customProgramCacheKey = () => 'semplice' + !!vento; return m }
const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t }
export const CARATTERE = '"Avenir Next Condensed","Bahnschrift","Roboto Condensed","Arial Narrow",sans-serif'

function portale(scena) {
  const g = new T.Group(), p = punto(0), nero = semplice({ color: '#23211f', roughness: .5, metalness: .6 }), L = 9.6, asta = (a, b, r) => { const d = V1.copy(b).sub(a), m = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 6), nero); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V2.set(0, 1, 0), d.normalize()); m.castShadow = true; g.add(m) }, v = (x, y, z) => new T.Vector3(x, y, z)
  for (const s of [-1, 1]) { const z = s * L; for (const [a, b] of [[-.45, -.45], [.45, -.45], [.45, .45], [-.45, .45]]) asta(v(a, -1, z + b), v(a, 8.2, z + b), .06); for (let y = 0; y < 8; y += 1) { const f = y % 2 ? 1 : -1; for (const b of [-.45, .45]) { asta(v(-.45 * f, y, z + b), v(.45 * f, y + 1, z + b), .028); asta(v(b, y, z - .45 * f), v(b, y + 1, z + .45 * f), .028) } }
    const piede = new T.Mesh(new T.BoxGeometry(1.7, .5, 1.7), semplice({ color: '#b9b2a6' })); piede.position.set(0, .1, z); piede.castShadow = piede.receiveShadow = true; g.add(piede) }
  for (const [a, y] of [[-.45, 6.0], [.45, 6.0], [-.45, 8.2], [.45, 8.2]]) asta(v(a, y, -L), v(a, y, L), .06)
  const t = tela(2048, 232, (c, w, h) => { c.fillStyle = '#c3180f'; c.fillRect(0, 0, w, h); const q = h / 4; for (const x0 of [0, w - q * 6]) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#f4ead9' : '#17130f'; c.fillRect(x0 + i * q, j * q, q, q) } c.fillStyle = '#fff4e2'; c.font = `italic 900 172px ${CARATTERE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('RED FLAG RALLY', w / 2, h / 2 + 10, w - q * 13) })
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(L * 2 - .9, 2.1), semplice({ map: t, roughness: .75 })); m.position.set(s * .53, 7.1, 0); m.rotation.y = s * Math.PI / 2; m.castShadow = true; g.add(m) }
  g.position.set(p.x, p.y, p.z); g.rotation.y = -p.a; scena.add(g)
  // linea a scacchi per terra
  const w = 13, n = 12, P = [], UV = [], I = []; for (let i = 0; i <= n; i++) for (const [k, d] of [[0, -.75], [1, .75]]) { const l = (i / n - .5) * w, q = punto(d + LUNGHEZZA, l); P.push(q.x, quota(q.x, q.z) + .035, q.z); UV.push(i / n * w / 1.5, k) } for (let i = 0; i < n; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); b.setIndex(I); b.computeVertexNormals()
  const st = tela(64, 64, c => { c.fillStyle = '#e9dcc6'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#2a211a'; c.fillRect(0, 0, 32, 32); c.fillRect(32, 32, 32, 32) }); st.wrapS = T.RepeatWrapping; const lin = new T.Mesh(b, semplice({ map: st, side: T.DoubleSide, transparent: true, opacity: .82, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); lin.receiveShadow = true; scena.add(lin)
}
function arco(scena, mat, s) {
  const p = punto(s), R0 = p.w + 7, H = 19, n = 46, m = 18, P = [], I = []
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, c = Math.cos(a), q = Math.sin(a), sp = 4.6 + 3.6 * Math.abs(c) ** 2; for (let j = 0; j <= m; j++) { const b = j / m * 2 * Math.PI, f = sp * (.78 + .5 * rumore(i * .22 + 3, Math.cos(b) * 1.4 + 7) + .22 * rumore(i * .7, Math.sin(b) * 2.4 + 3)), cr = Math.cos(b) * f, cl = Math.sin(b) * f * .95; P.push(cl, q * (H + cr) - 4, c * (R0 + cr)) } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; I.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1) }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(Math.floor(n / 2) * (m + 1)) < 0) { g.setIndex(I.map((_, k) => I[k - k % 3 + [0, 2, 1][k % 3]])); g.computeVertexNormals() }
  istanzia(scena, g, mat, [[p.x, p.y, p.z, 0, -p.a + .12, 0, 1, 1, 1, .95, .9, .8]], true)
}
/** le rampe: assi di legno sopra il profilo di pista.js, con il fronte chiuso */
function rampe(scena) {
  const st = tela(512, 512, (c, w) => { for (let i = 0; i < 8; i++) { const v = 118 + ((i * 53) % 5) * 11; c.fillStyle = `rgb(${v + 70},${v + 14},${v - 40})`; c.fillRect(0, i * 64, w, 64); for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(${k % 2 ? '40,22,10' : '255,225,180'},.07)`; c.fillRect(0, i * 64 + (k * 37) % 62, w, 1.6) } c.fillStyle = 'rgba(25,14,8,.85)'; c.fillRect(0, i * 64, w, 4); for (const x of [40, 256, 472]) { c.beginPath(); c.arc(x, i * 64 + 34, 4, 0, 7); c.fill() } } c.globalAlpha = .88; c.fillStyle = '#d3160c'; c.beginPath(); c.moveTo(56, 330); c.lineTo(256, 90); c.lineTo(456, 330); c.lineTo(456, 470); c.lineTo(256, 230); c.lineTo(56, 470); c.fill(); c.globalAlpha = 1; c.fillStyle = 'rgba(25,14,8,.7)'; for (let i = 0; i < 8; i++) c.fillRect(0, i * 64, w, 4) }); st.wrapS = st.wrapT = T.RepeatWrapping
  const fr = tela(1024, 128, (c, w, h) => { for (let i = -2; i < 20; i++) { c.fillStyle = i % 2 ? '#d3160c' : '#fff1dc'; c.beginPath(); c.moveTo(i * 64, h); c.lineTo(i * 64 + 64, h); c.lineTo(i * 64 + 128, 0); c.lineTo(i * 64 + 64, 0); c.fill() } })
  const legno = semplice({ map: st, side: T.DoubleSide, roughness: .85 }), bordo = semplice({ map: fr, side: T.DoubleSide }), fianco = semplice({ color: '#5b3d27', side: T.DoubleSide }), L = RAMPA.lunga, w = RAMPA.larga
  const nastro = (righe, mat) => { const P = [], UV = [], I = []; righe.forEach(([a, b, v], i) => { P.push(...a, ...b); UV.push(0, v, 1, v); if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1) } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scena.add(m) }
  for (const r of RAMPE) {
    const su = (d, l, h) => { const p = punto(r + d, l); return [p.x, h ?? quota(p.x, p.z) + .07, p.z] }, passi = Array.from({ length: 29 }, (_, i) => -L * .86 + i / 28 * L * .86)
    nastro(passi.map(d => [su(d, -w), su(d, w), d / 4.2]), legno); const c = punto(r), cima = c.y + RAMPA.alta + .1
    nastro([[su(-.02, -w, cima), su(-.02, w, cima), 1], [su(.02, -w, cima - .62), su(.02, w, cima - .62), 0]], bordo); nastro([[su(.02, -w, cima - .62), su(.02, w, cima - .62), 1], [su(.05, -w, c.y - 1), su(.05, w, c.y - 1), 0]], fianco)
    for (const l of [-w, w]) nastro(passi.map(d => { const a = su(d, l); return [a, [a[0], a[1] - 2.2, a[2]], 0] }), fianco)
    for (const l of [-w - .25, w + .25]) for (const d of [-L * .86, -L * .43, -.2]) { const p = su(d, l), m = new T.Mesh(new T.CylinderGeometry(.09, .1, 2.6, 8), semplice({ color: '#d3160c' })), t = new T.Mesh(new T.CylinderGeometry(.105, .105, .3, 8), semplice({ color: '#fff1dc' })); m.position.set(p[0], p[1] + .7, p[2]); t.position.set(p[0], p[1] + 1.7, p[2]); m.castShadow = true; scena.add(m, t) }
  }
}
/** le conche di fango: una pelle lucida che riempie l'avvallamento, con l'orlo di terra bagnata e onde attorno all'auto */
export const UF = { auto: { value: new T.Vector4() } }
function conche(scena, ricco) {
  const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .2, transparent: true, depthWrite: false, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 })
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uSoleVista: U.soleVista, uTr: U.tramonto, uT: U.tempo, uAuto: UF.auto })
    s.vertexShader = 'attribute vec4 aF; varying vec4 vF; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = aF; vW = position;')
    s.fragmentShader = `uniform vec3 uSoleVista; uniform float uTr, uT; uniform vec4 uAuto; varying vec4 vF; varying vec3 vW; float bagna_;
      float ha(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 9358.5453); } float no(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ha(i), ha(i+vec2(1,0)), f.x), mix(ha(i+vec2(0,1)), ha(i+vec2(1,1)), f.x), f.y); }
      float alto(vec2 p){ float d = length(p - uAuto.xy), o = sin(d * 4.2 - uT * 13.) * exp(-d * .34) * uAuto.z; return no(p * .55) * .5 + no(p * 1.9 + 9.) * .34 + no(p * 5.5) * .10 + o * .16; }
      ` + s.fragmentShader
      .replace('#include <map_fragment>', `float a_ = smoothstep(-.02, .07, vF.x + (no(vW.xz * 2.2) - .5) * .10), orlo_ = smoothstep(.02, .42, vF.w + (no(vW.xz * 1.3 + 4.) - .5) * .30 * step(.001, vF.w)); bagna_ = a_;
        float mac = no(vW.xz * .8 + 3.) * .6 + no(vW.xz * 3.1) * .4; diffuseColor.rgb = mix(vec3(.070, .036, .017), vec3(.150, .082, .040), mac); diffuseColor.a = max(a_ * .99, orlo_ * .72);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.75, mix(.20, .55, smoothstep(.25, .65, no(vW.xz * 1.1 + 20.) * .7 + no(vW.xz * 3.7) * .3)), bagna_);')
      .replace('#include <normal_fragment_maps>', '{ vec2 p = vW.xz; float e = .07, h0 = alto(p), hx = alto(p + vec2(e, 0.)), hz = alto(p + vec2(0., e)); normal = normalize((viewMatrix * vec4(normalize(vec3((h0 - hx) / e * .34 * bagna_, 1., (h0 - hz) / e * .34 * bagna_)), 0.)).xyz); }')
      .replace('#include <lights_fragment_begin>', 'float ombra_ = mix(vF.y, vF.z, uTr);\n' + LUCI).replace('#include <fog_fragment>', NEBBIA) }
  m.customProgramCacheKey = () => 'fango'
  const nd = ricco ? 52 : 36, nl = ricco ? 34 : 24, R = 1.32
  for (const c of CONCHE) { const P = [], F = [], N = [], I = []
    for (let i = 0; i <= nd; i++) for (let j = 0; j <= nl; j++) { const s = c + (i / nd * 2 - 1) * CONCA.lunga * R, p = punto(s, (j / nl * 2 - 1) * CONCA.larga * R), q = quota(p.x, p.z), y = p.y - CONCA.livello; P.push(p.x, Math.max(y, q + .035), p.z); F.push(y - q, soleggiato(p.x, y + 1, p.z), soleggiato(p.x, y + 1, p.z, BASSO), conca(s, (j / nl * 2 - 1) * CONCA.larga * R)); N.push(0, 1, 0); if (i && j) { const k = i * (nl + 1) + j, w = nl + 1; I.push(k - w - 1, k - w, k - 1, k - w, k, k - 1) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aF', new T.Float32BufferAttribute(F, 4)); g.setIndex(I); const o = new T.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1; m.side = T.DoubleSide; scena.add(o) }
}
function mongolfiere(scena) {
  const G = [], pr = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pr.push(new T.Vector2(t < .2 ? .9 + t * 8 : 6.4 * Math.sin(Math.PI * Math.min(1, .17 + (t - .2) * 1.04) ** .92) + .01, t * 15.5)) }
  for (const [x, z, y, a, b] of [[-190, -190, 66, '#c3180f', '#f3e3c8'], [430, 640, 82, '#e8a13a', '#7a2a1c'], [1010, -190, 104, '#f0e2ca', '#2f6d74'], [140, 330, 96, '#b8452a', '#f0c98f']]) {
    const g = new T.LatheGeometry(pr, 32), c = new Float32Array(g.attributes.position.count * 3), A = new T.Color(a), B = new T.Color(b); for (let i = 0; i < g.attributes.position.count; i++) { const s = Math.floor(i / 25) % 4 < 2 ? A : B; s.toArray(c, i * 3) } g.setAttribute('color', new T.BufferAttribute(c, 3))
    const o = new T.Group(), m = new T.Mesh(g, semplice({ vertexColors: true, side: T.DoubleSide })), n = new T.Mesh(new T.BoxGeometry(1.5, 1.1, 1.5), semplice({ color: '#5a3b22' })); n.position.y = -3.4; o.add(m, n); for (const [u, v] of [[-.7, -.7], [.7, -.7], [.7, .7], [-.7, .7]]) { const f = new T.Mesh(new T.CylinderGeometry(.03, .03, 3.2, 4), n.material); f.position.set(u, -1.4, v); o.add(f) } o.position.set(x, y, z); o.userData.y = y; scena.add(o); G.push(o) }
  return G
}

/** costruisce tutto; avanza(0..1) aggiorna la barra e lascia respirare la pagina */
export async function costruisci(scena, avanza, ricco) {
  TT.terra.value = tex('terreno', true); TT.terraR.value = tex('terreno_rilievo'); TT.roccia.value = tex('roccia', true); TT.rocciaR.value = tex('roccia_rilievo')
  alt = new Float32Array(NG * NG); for (let j = 0; j < NG; j++) { for (let i = 0; i < NG; i++) alt[j * NG + i] = quota(X0 + i * PG, Z0 + j * PG); if (j % 50 === 0) await avanza(.2 * j / NG) }
  const suolo = materialeSuolo(false), roccia = materialeSuolo(true), LB = 68, K = LATO / LB, r = {}
  for (let j = 0; j < K; j++) { for (let i = 0; i < K; i++) { const x = X0 + i * LB, z = Z0 + j * LB; let d = 1e3; for (const a of [0, .5, 1]) for (const b of [0, .5, 1]) d = Math.min(d, sullaPista(x + a * LB, z + b * LB, r).d); const m = new T.Mesh(blocco(x, z, LB, d < 62 ? (ricco ? 40 : 28) : d < 300 ? 14 : 5), suolo); m.receiveShadow = true; m.matrixAutoUpdate = false; scena.add(m) } await avanza(.2 + .62 * j / K) }
  { // altopiani lontani
    const n = 150, m = 16, P = [], N = [], D = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, d = 890 + 1900 * (j / m) ** 1.4, x = 300 + Math.cos(a) * d, z = 20 + Math.sin(a) * d, h = (u, v) => altopiano(u, v), y = h(x, z), nx = h(x - 12, z) - h(x + 12, z), nz = h(x, z - 12) - h(x, z + 12), l = Math.hypot(nx, 24, nz); P.push(x, y - (d < 1320 ? 9 : 0), z); N.push(nx / l, 24 / l, nz / l); D.push(90, 1, .9, .55) } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aDati', new T.Float32BufferAttribute(D, 4)); g.setIndex(I); scena.add(new T.Mesh(g, suolo)) }
  await avanza(.84)
  const massi = [masso(3, .8), masso(3, .62), masso(2, .9)], L = [[], [], []], erba = [], metti = (s, l, g, k, giu) => { const p = punto(s, l), y = quota(p.x, p.z); L[k].push([p.x, y - g * giu, p.z, tra(-.25, .25), tra(0, 6.28), tra(-.25, .25), g * tra(.8, 1.3), g * tra(.7, 1.1), g * tra(.8, 1.3), soleggiato(p.x, y + g, p.z), aperto(p.x, y, p.z)]) }
  for (let s = 0; s < LUNGHEZZA; s += ricco ? 2.2 : 3.6) { const w = punto(s).w, l = caso() < .5 ? -1 : 1; metti(s, l * tra(8.2, Math.max(10, w - 3)), .07 + .26 * caso() ** 3, 2, .15); if (caso() < .7) { const e = l * (w + tra(-1.5, 7)), a = punto(s, e - 1.5), b = punto(s, e + 1.5); if (Math.abs(quota(a.x, a.z) - quota(b.x, b.z)) < 1.6) metti(s, e, .5 + 2.6 * caso() ** 2.4, caso() < .5 ? 0 : 1, .25) }
    if (caso() < .62) { const a = (caso() < .5 ? -1 : 1) * tra(8.4, w + 6), p = punto(s, a), y = quota(p.x, p.z), g = tra(.7, 1.7); erba.push([p.x, y - .04, p.z, 0, tra(0, 6.28), 0, g, g * tra(.7, 1.1), g]) } }
  massi.forEach((g, i) => istanzia(scena, g, roccia, L[i], i < 2))
  // lastroni e pilastri addossati alle pareti: rompono il profilo e fanno ombra dove il terreno da solo non puo'
  const forme = [scheggia(.55, 1.25, .8), scheggia(.7, 1, .62), scheggia(.85, .55, 1.1), scheggia(.5, 1.6, .55)], F = forme.map(() => [])
  for (let s = 0; s < LUNGHEZZA; s += ricco ? 3.1 : 5) for (const l of [-1, 1]) for (const fila of [0, 1]) {
    const w = punto(s).w, g = fila ? tra(2.2, 5.2) : tra(1.6, 4.4), e = l * (w + (fila ? tra(6, 15) : tra(.5, 4) + g * .55)), p = punto(s + tra(-1.5, 1.5), e); if (carattere(p.x, p.z) < .45 || caso() < .22) continue
    const q = sullaPista(p.x, p.z); if (q.d - g * 1.05 < w - 3 || q.d > 60) continue; const y = quota(p.x, p.z), giu = quota(...(o => [o.x, o.z])(punto(s, e - l * 3))), k = Math.floor(caso() * 4); if (fila && y - giu < 2.5) continue
    F[k].push([p.x, Math.min(y, giu + 5) + g * tra(-.25, .3), p.z, tra(-.13, .13), -p.a + tra(-.35, .35), tra(-.13, .13), g * tra(.8, 1.25), g * tra(.85, 1.3), g * tra(.8, 1.25), soleggiato(p.x - Math.sin(p.a) * -l * g, y + g * .6, p.z + Math.cos(p.a) * -l * g), mescola(.55, 1, aperto(p.x, y + g, p.z)), soleggiato(p.x - Math.sin(p.a) * -l * g, y + g * .6, p.z + Math.cos(p.a) * -l * g, BASSO)])
  }
  forme.forEach((g, i) => istanzia(scena, g, roccia, F[i], ricco)); istanzia(scena, ciuffo(), semplice({ vertexColors: true, side: T.DoubleSide, roughness: 1 }, true), erba, false)
  // paletti e cartelli di curva
  const pal = [], fas = [], car = [[], []], pie = []
  for (let s = 20; s < LUNGHEZZA - 12; s += 36) for (const l of [-8.3, 8.3]) { const p = punto(s, l), y = quota(p.x, p.z), a = tra(-.08, .08), b = tra(-.08, .08); pal.push([p.x, y + .42, p.z, a, 0, b, 1, 1, 1]); fas.push([p.x + -b * .3, y + .78, p.z + a * .3, a, 0, b, 1, 1, 1]) }
  for (let s = 0; s < LUNGHEZZA; s += 13) { const p0 = punto(s); if (Math.abs(p0.k) < 1 / 88) continue; const l = -Math.sign(p0.k) * 9.4, p = punto(s, l), y = quota(p.x, p.z); car[p0.k > 0 ? 0 : 1].push([p.x, y + 1.25, p.z, 0, -p.a - Math.PI / 2 - Math.sign(p0.k) * -.35, 0, 1, 1, 1]); pie.push([p.x + Math.cos(p.a) * .05, y + .5, p.z + Math.sin(p.a) * .05, 0, 0, 0, 1, 1, 1]) }
  istanzia(scena, new T.CylinderGeometry(.045, .055, 1.1, 6), semplice({ color: '#6b4a31' }), pal, true); istanzia(scena, new T.CylinderGeometry(.056, .056, .17, 6), semplice({ color: '#e2571b' }), fas, false); istanzia(scena, new T.BoxGeometry(.07, 1.5, .07), semplice({ color: '#3a3632' }), pie, true)
  car.forEach((c, i) => c.length && istanzia(scena, new T.PlaneGeometry(1.25, .8), semplice({ side: T.DoubleSide, map: tela(256, 164, (x, w, h) => { x.fillStyle = '#f1e6d2'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1713'; const d = i ? -1 : 1; for (const o of [-52, 40]) { x.beginPath(); const m = w / 2 + o * d - (d < 0 ? 0 : 0); x.moveTo(m - 26 * d, 16); x.lineTo(m + 12 * d, 16); x.lineTo(m + 52 * d, h / 2); x.lineTo(m + 12 * d, h - 16); x.lineTo(m - 26 * d, h - 16); x.lineTo(m + 14 * d, h / 2); x.fill() } }) }), c, true))
  portale(scena); rampe(scena); conche(scena, ricco); arco(scena, roccia, 1010); arco(scena, roccia, 2010); const G = mongolfiere(scena); await avanza(.95); return { mongolfiere: G, sole: (x, y, z) => [soleggiato(x, y, z), .8, soleggiato(x, y, z, BASSO)] }
}
export const statico = (x, z) => { const y = quota(x, z) + .8, k = U.tramonto.value; return mescola(k < 1 ? soleggiato(x, y, z) : 0, k > 0 ? soleggiato(x, y, z, BASSO) : 0, k) }
