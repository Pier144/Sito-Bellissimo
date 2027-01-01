// Bandiere, polvere e coriandoli.
import * as T from 'three'
import { U, NEBBIA, TINTA } from './mondo.js'
import { quota } from './pista.js'

const ROSSO = '#d3160c'
function stoffa(w, h) {
  const g = new T.PlaneGeometry(w, h, 18, 8); g.translate(w / 2, 0, 0); g.setAttribute('peso', new T.BufferAttribute(Float32Array.from({ length: g.attributes.position.count }, (_, i) => g.attributes.position.getX(i) / w), 1)); return g
}
const matStoffa = () => { const m = new T.MeshStandardMaterial({ color: ROSSO, roughness: .62, side: T.DoubleSide, emissive: '#7a0a04', emissiveIntensity: .55 }); m.userData.u = { fase: { value: 0 }, forza: { value: 1 } }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uSoleVista: U.soleVista, uTr: U.tramonto, uFase: m.userData.u.fase, uForza: m.userData.u.forza })
    s.vertexShader = 'attribute float peso; uniform float uFase, uForza;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'float am_ = .20 * uForza * smoothstep(0., .5, peso), fr_ = 4.6, tt_ = uFase; float ond_ = sin(position.x * fr_ - tt_ + position.y * .9), dnd_ = cos(position.x * fr_ - tt_ + position.y * .9) * fr_ * am_; vec3 objectNormal = normalize(vec3(-dnd_, -dnd_ * .2, 1.));')
      .replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += ond_ * am_ + sin(position.x * 9. - tt_ * 1.7) * am_ * .22; transformed.y -= peso * peso * .16 * (2. - uForza); transformed.x *= .955;')
    s.fragmentShader = 'uniform vec3 uSoleVista; uniform float uTr;\n' + s.fragmentShader.replace('#include <fog_fragment>', NEBBIA) }; m.customProgramCacheKey = () => 'stoffa'; return m }
/** l'onda avanza un po' per volta: cambiare la velocita' del vento non la fa mai saltare. 20 pi greco e' il periodo comune delle due onde */
export const sventola = (u, passo) => { u.fase.value = (u.fase.value + passo) % (20 * Math.PI) }
const legno = new T.MeshStandardMaterial({ color: '#efe6d6', roughness: .5 })

/** bandiera sulla pista, con alone e colonna di luce per vederla da lontano */
export function bandieraPista(i) {
  const g = new T.Group(), su = new T.Group(), asta = new T.Mesh(new T.CylinderGeometry(.055, .07, 5.2, 8), legno), pomo = new T.Mesh(new T.SphereGeometry(.11, 12, 8), new T.MeshStandardMaterial({ color: '#e8b04a', roughness: .3, metalness: .8 })), m = matStoffa(), t = new T.Mesh(stoffa(3.1, 2), m)
  asta.position.y = 2.6; pomo.position.y = 5.25; t.position.y = 4.12; m.userData.u.fase.value = i * 2; asta.castShadow = t.castShadow = true; su.add(asta, pomo, t); g.add(su)
  const luce = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: U.tempo, uA: { value: 1 } }, vertexShader: 'varying vec2 v; varying vec3 n, p; void main(){ v = uv; vec4 q = modelViewMatrix * vec4(position,1.); p = -normalize(q.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec2 v; varying vec3 n, p; uniform float uT, uA; void main(){ float f = pow(abs(dot(n, p)), 1.5); gl_FragColor = vec4(1., .10, .05, pow(1. - v.y, 1.8) * f * uA * (.40 + .06 * sin(uT * 3.))); }' })
  const col = new T.Mesh(new T.CylinderGeometry(.9, .9, 46, 24, 1, true), luce); col.position.y = 23; col.renderOrder = 4; g.add(col)
  const an = new T.Mesh(new T.RingGeometry(1.15, 1.5, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff2a18', transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); an.position.y = .12; g.add(an)
  return { g, su, col, an, luce, t, u: m.userData.u }
}
/** bandierina da portapacchi */
export function bandieraAuto(i) {
  const g = new T.Group(), asta = new T.Mesh(new T.CylinderGeometry(.018, .024, 1.5, 6), legno), m = matStoffa(), t = new T.Mesh(stoffa(1.02, .64), m); asta.position.y = .75; t.position.y = 1.16; t.rotation.y = Math.PI; m.userData.u.fase.value = i * 1.7; asta.castShadow = t.castShadow = true; const morsa = new T.Mesh(new T.CylinderGeometry(.045, .05, .13, 8), new T.MeshStandardMaterial({ color: '#1c1b1a', roughness: .5, metalness: .5 })); morsa.position.y = .04; g.add(asta, t, morsa); g.userData.u = m.userData.u; return g
}

/** macchie morbide e ripetibili, calcolate una volta sola */
let nuvola_; const nuvola = () => nuvola_ ??= disegnaNuvola()
function disegnaNuvola() { const n = 128, d = new Uint8Array(n * n * 4), G = [8, 16, 32].map(k => Float32Array.from({ length: k * k }, Math.random)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; [8, 16, 32].forEach((k, o) => { const u = x / n * k, v = y / n * k, i = u | 0, j = v | 0, a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j)), q = (p, r) => G[o][(r % k) * k + p % k]; s += [.55, .3, .15][o] * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b) }); d.fill(Math.max(0, Math.min(255, (s - .5) * 330 + 128)), (y * n + x) * 4, (y * n + x) * 4 + 4) } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t }

// tipi: 0 polvere, 1 coriandolo, 2 sasso, 3 scintilla (somma luce), 4 fiamma, 5 fango
export class Particelle {
  constructor(scena, n) {
    this.n = n; this.i = 0; for (const [k, m] of [['p', 3], ['v', 3], ['c', 4], ['d', 4], ['vita', 1], ['tot', 1], ['cresce', 1], ['a0', 1], ['peso', 1], ['terra', 1]]) this[k] = new Float32Array(n * m)
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('colore', new T.BufferAttribute(this.c, 4)); g.setAttribute('dati', new T.BufferAttribute(this.d, 4)); this.uH = { value: 800 }
    this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uH: this.uH, uS: U.soleVista, uTr: U.tramonto, tN: { value: nuvola() } },
      vertexShader: 'attribute vec4 colore, dati; varying vec4 c; varying vec3 q; uniform float uH; void main(){ c = colore; q = dati.yzw; vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_PointSize = min(dati.x * uH / max(.5, -p.z), 420.); if (q.x > 4.5) c.a *= smoothstep(1.2, 3.5, -p.z); else if (q.x > 2.5) { if (q.x > 3.5) c.r *= smoothstep(1.5, 5., -p.z); vec4 av = projectionMatrix * vec4(p.xy, min(-.3, p.z + dati.x * .8), 1.); gl_Position.z = av.z / av.w * gl_Position.w; } if (q.x < .5) { c.a *= smoothstep(.8, 4., -p.z); vec4 av = projectionMatrix * vec4(p.xy, min(-.3, p.z + dati.x * .9 + .5), 1.); gl_Position.z = av.z / av.w * gl_Position.w; } if (c.a < .003) gl_Position = vec4(2., 2., 2., 1.); }',
      fragmentShader: `varying vec4 c; varying vec3 q; uniform vec3 uS; uniform float uTr;
        uniform sampler2D tN;
        void main(){ vec2 u = gl_PointCoord - .5, w = u; float a = 0., somma = 0.; vec3 k = c.rgb; if (q.x < .5 || q.x > 1.5 && q.x < 2.5 || q.x > 4.5) k *= mix(vec3(1.), vec3(.46, .30, .29), uTr); float s = sin(q.y), o = cos(q.y); u = mat2(o, s, -s, o) * u;
          if (q.x < .5) { float r = length(w) * 2., f = texture2D(tN, u * .30 + q.z * vec2(7.3, 3.7)).r; a = (1. - smoothstep(.25, 1., r + (f - .5) * .95)) * (1. - smoothstep(.8, 1., r)); k *= .84 + .34 * f + .35 * dot(vec2(w.x, -w.y), uS.xy); }
          else if (q.x < 1.5) { a = step(abs(u.x), .34) * step(abs(u.y), .2 * abs(cos(q.y * 1.3)) + .03); }
          else if (q.x < 2.5) { a = step(abs(u.x) + abs(u.y) * .8, .36); k *= .7 + .6 * step(0., w.x - w.y); }
          else if (q.x > 4.5) { float r = length(u * vec2(.95, 1.5 + q.z)) * 2., f = texture2D(tN, u * .28 + q.z * vec2(7.3, 3.7)).r; a = smoothstep(.0, .14, .74 - r + (f - .5) * .42); k *= .75 + .5 * f + 2.2 * smoothstep(.30, .0, length(w - uS.xy * vec2(.2, -.2))) * smoothstep(.45, .7, f); }
          else if (q.x > 3.5) { float r = length(w) * 2., f = texture2D(tN, u * .62 + q.z * vec2(7.3, 3.7)).r, e = c.a * .95 - r * .85 + (f - .5) * 1.7;
            a = smoothstep(0., .35, e) * (1. - smoothstep(.7, 1., r)) * min(1., c.a * 2.5) * c.r; k = mix(vec3(.62, .05, .01), vec3(1.5, .30, .02), smoothstep(.05, .5, e)); k = mix(k, vec3(2.2, 1.05, .16), smoothstep(.45, .95, e)); somma = .45; }
          else { float r = length(w) * 2.; a = pow(max(0., 1. - r), 2.2); somma = 1.; k *= 1. + 1.5 * (1. - smoothstep(0., .3, r)); }
          a *= c.a; if (a < .004) discard; gl_FragColor = vec4(k, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - somma)); }` })); this.m.frustumCulled = false; this.m.renderOrder = 5; scena.add(this.m)
  }
  nasce(x, y, z, vx, vy, vz, r, g, b, a, dim, vita, cresce = 0, tipo = 0, peso = 0, terra = -1e6) { const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([r, g, b, a], i * 4); this.d.set([dim, tipo, Math.random() * 6.28, Math.random()], i * 4); this.vita[i] = this.tot[i] = vita; this.cresce[i] = cresce; this.a0[i] = a; this.peso[i] = peso; this.terra[i] = terra }
  passo(dt) {
    const { p, v, c, d } = this, a1 = Math.exp(-dt * 1.7), a2 = Math.exp(-dt * 1.3), a3 = Math.exp(-dt * .5)
    for (let i = 0; i < this.n; i++) { const q = i * 4; if (this.vita[i] <= 0) { c[q + 3] = 0; continue } this.vita[i] -= dt; const f = Math.max(0, this.vita[i] / this.tot[i]), k = i * 3, tipo = d[q + 1], at = tipo === 0 ? a1 : tipo === 1 ? a2 : a3
      v[k] *= at; v[k + 2] *= at; v[k + 1] = v[k + 1] * at - this.peso[i] * dt; p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; if (p[k + 1] < this.terra[i]) { p[k + 1] = this.terra[i]; v[k + 1] = Math.abs(v[k + 1]) * .38; v[k] *= .6; v[k + 2] *= .6 }
      d[q] += this.cresce[i] * dt; d[q + 2] += dt * (tipo === 0 ? .35 : tipo === 1 ? 7 : tipo === 5 ? 3 : 11) * (i % 2 ? 1 : -1); c[q + 3] = this.a0[i] * (tipo === 0 ? Math.min(1, (1 - f) * 9) * f * f : Math.min(1, f * 4)) }
    for (const a of ['position', 'colore', 'dati']) this.g.attributes[a].needsUpdate = true
  }
  scoppio(x, y, z, n, forza, vx = 0, vz = 0, C = [[.75, .02, .01], [.95, .08, .03], [1, .82, .62], [.9, .45, .08]]) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = Math.random(), f = forza * (.4 + .6 * Math.random()), c = C[Math.random() * (Math.random() < .6 ? 2 : 4) | 0]; this.nasce(x, y, z, vx + Math.cos(a) * f * (1 - e * .4), f * (.5 + e), vz + Math.sin(a) * f * (1 - e * .4), ...c, 1, .16 + Math.random() * .12, 1.6 + Math.random() * 1.6, 0, 1, 7) } }
  polvere(x, y, z, vx, vz, l, a, dim) { this.nasce(x + (Math.random() - .5) * .5, y + .15, z + (Math.random() - .5) * .5, vx + (Math.random() - .5) * 2.4, .6 + Math.random() * 1.5, vz + (Math.random() - .5) * 2.4, TINTA.polvere[0] * l, TINTA.polvere[1] * l, TINTA.polvere[2] * l, a, dim, 1.0 + Math.random() * 1.3, 3.1) }
  sassi(x, y, z, vx, vz, n, l, su = 3.4) { for (let i = 0; i < n; i++) { const b = l * (.6 + Math.random() * .6); this.nasce(x, y + .1, z, vx + (Math.random() - .5) * 4, su * (.4 + Math.random()), vz + (Math.random() - .5) * 4, TINTA.sassi[0] * b, TINTA.sassi[1] * b, TINTA.sassi[2] * b, 1, .05 + Math.random() * .09, .7 + Math.random() * .7, 0, 2, 11, y + .03) } }
  /** sbuffo di fuoco del nitro, dal giallo al rosso mentre si spegne */
  fiamma(x, y, z, vx, vy, vz, dim, vita, forza = 1) { this.nasce(x, y, z, vx, vy, vz, forza, 0, 0, 1, dim, vita, dim * 1.6, 4, -1.6) }
  /** nebbia di fango attorno agli schizzi */
  spruzzo(x, y, z, vx, vy, vz, dim, l) { this.nasce(x, y, z, vx, vy, vz, TINTA.spruzzo[0] * l, TINTA.spruzzo[1] * l, TINTA.spruzzo[2] * l, .62, dim, .38 + Math.random() * .35, 2.6, 0, 6) }
  /** grumi di fango che volano e ricadono */
  fango(x, y, z, vx, vy, vz, dim, l) { const b = l * (.75 + Math.random() * .5); this.nasce(x, y, z, vx, vy, vz, TINTA.fango[0] * b, TINTA.fango[1] * b, TINTA.fango[2] * b, 1, dim, .55 + Math.random() * .6, dim * .5, 5, 13, y - .35) }
  /** scintille della carica: gialle, poi rosse quando e' piena */
  brace(x, y, z, vx, vy, vz, piena, dim, vita) { this.nasce(x, y, z, vx, vy, vz, 1, piena > .8 ? .12 : .62 - piena * .3, piena > .8 ? .04 : .10, 1, dim, vita, 0, 3, 5, y - .4) }
  scintille(x, y, z, vx, vz, n) { for (let i = 0; i < n; i++) this.nasce(x, y, z, vx + (Math.random() - .5) * 9, 1 + Math.random() * 5, vz + (Math.random() - .5) * 9, 1, .45 + Math.random() * .35, .12, 1, .10 + Math.random() * .12, .3 + Math.random() * .5, 0, 3, 9, y - .5) }
}

/** granelli di sabbia nell'aria attorno alla camera: con la velocita' si allungano in scie */
export function granelli(scena, n) {
  const P = new Float32Array(n * 6), E = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; P.set(q, i * 6); P.set(q, i * 6 + 3); E[i * 2 + 1] = 1 }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('coda', new T.BufferAttribute(E, 1)); const u = { uC: { value: new T.Vector3() }, uV: { value: new T.Vector3() }, uT: U.tempo, uA: { value: 0 } }
  const m = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float coda; uniform vec3 uC, uV; uniform float uT, uA; varying float a; void main(){ vec3 S = vec3(36., 11., 36.), w = vec3(2.6, .15, -1.6); vec3 p = mod(position * S + w * uT - uC, S) - S * .5; float d = length(p); a = uA * (1. - smoothstep(9., 17., d)) * smoothstep(1.2, 4., d) * (1. - smoothstep(-1., 1.6, p.y)) * (1. - coda * .85); vec3 q = p + uC - coda * (w - uV) * -.030; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(1., .90, .74, a); }' })); m.frustumCulled = false; m.renderOrder = 6; scena.add(m); return u
}

/** mulinello di sabbia che vaga nella pianura */
export function mulinello(scena, x, z, uH, n) {
  const S = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) S[i] = Math.random(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(S, 3)); const fase = Math.random() * 6
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.tempo, uTr: U.tramonto, uH, uF: { value: fase } }, vertexShader: 'uniform float uT, uH, uF; varying float a, l; void main(){ float h = fract(position.x + uT * (.05 + .05 * position.y)), k = position.y * 6.283 + uT * (4.6 - 2.4 * h) + h * 7., r = .5 + h * h * 5.2 + position.z * (.6 + h * 1.6); vec3 p = vec3(cos(k) * r + sin(uT * .7 + h * 3. + uF) * h * 3.4, h * 25., sin(k) * r + cos(uT * .5 + h * 2.6) * h * 2.6); a = smoothstep(0., .06, h) * (1. - h) * .20; l = .80 + .28 * sin(k + 2.2); vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = min((1.3 + h * 4.6) * uH / max(1., -q.z), 260.); }',
    fragmentShader: 'varying float a, l; uniform float uTr; void main(){ float r = length(gl_PointCoord - .5) * 2.; float b = a * pow(max(0., 1. - r), 1.3); if (b < .003) discard; gl_FragColor = vec4(vec3(.62, .43, .27) * mix(vec3(1.), vec3(.58, .36, .32), uTr) * l, b);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 4; scena.add(m)
  return t => { const a = t * .06 + fase, u = x + Math.cos(a) * 14, v = z + Math.sin(a * 1.4) * 14; m.position.set(u, quota(u, v) - .3, v) }
}

/** onda d'urto sul terreno quando si prende una bandiera */
export function onda(scena) {
  const u = { uK: { value: 1 } }, m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float uK; void main(){ float r = length(v), a = smoothstep(.62, .93, r) * smoothstep(1., .94, r) + .22 * (1. - uK) * smoothstep(1., 0., r); gl_FragColor = vec4(1., .22, .08, a * (1. - uK) * .95); }' })); m.visible = false; m.renderOrder = 4; scena.add(m); let t0 = -9
  return { via(x, y, z) { t0 = U.tempo.value; m.position.set(x, y + .25, z) }, passo(x, y, z) { const k = (U.tempo.value - t0) / .75; m.visible = k >= 0 && k < 1; if (m.visible) { u.uK.value = k; m.scale.setScalar(1.5 + 15 * (1 - (1 - k) ** 3)); m.position.set(x, y + .4, z) } } }
}

const PREMOLT = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }
/** i due getti di fuoco del nitro, che escono da sotto il paraurti dietro. Ognuno e' un nastro lungo il getto, sempre girato verso chi guarda */
export function getti(auto, lungo = 1, largo = 1, alto = 1) {
  const u = { uS: { value: (lungo + largo) / 2 }, uK: { value: 0 }, uP: { value: 0 }, uT: U.tempo, tN: { value: nuvola() } }, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 2, 14, 2).translate(.5, 0, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = 4
  g.setAttribute('ugello', new T.InstancedBufferAttribute(Float32Array.from([-1.62, .29, .46, 1, -1.62, .29, -.46, 1, -1.35, .27, .80, .6, -1.35, .27, -.80, .6], (v, i) => v * [lungo, alto, largo, 1][i % 4]), 4))
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...PREMOLT, uniforms: u,
    vertexShader: 'attribute vec4 ugello; uniform float uK, uP, uT, uS; varying vec2 v; varying float s; void main(){ v = position.xy; s = ugello.z * 3.7 + ugello.x; float L = uS * (1.9 + 1.7 * uP) * uK * ugello.w * (1. + .10 * sin(uT * 47. + s * 9.)); vec3 d = normalize(vec3(-1., 0., ugello.z * .10)), p = ugello.xyz + d * v.x * L; vec4 q = modelViewMatrix * vec4(p, 1.); vec3 dv = normalize(mat3(modelViewMatrix) * d), lato = normalize(cross(dv, normalize(q.xyz))); q.xyz += lato * v.y * uS * .44 * (.6 + .4 * ugello.w); gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec2 v; varying float s; uniform float uK, uP, uT; uniform sampler2D tN;
      void main(){ float x = v.x, y = abs(v.y), n = texture2D(tN, vec2(x * .55 - uT * 2.3, v.y * .22 + s)).r, n2 = texture2D(tN, vec2(x * 1.3 - uT * 4.1, v.y * .5 + s * 1.7)).r, f = n * .6 + n2 * .4 - .5;
        float larga = mix(.34, .80, smoothstep(0., .45, x)) * (1. - .55 * x), e = 1. - y / larga + f * (.35 + 1.9 * x) - x * x * .75, a = smoothstep(0., .30, e) * smoothstep(0., .05, x) * (1. - smoothstep(.85, 1., x)) * min(1., uK * 1.6);
        float cuore = clamp(e - x * .55, 0., 1.); vec3 k = mix(vec3(.75, .05, .01), vec3(1.6, .33, .02), smoothstep(.05, .45, e)); k = mix(k, vec3(2.4, 1.25, .22), smoothstep(.30, .65, cuore)); k = mix(k, mix(vec3(3., 2.4, 1.3), vec3(1.1, 1.9, 4.2), uP), smoothstep(.55, .85, cuore) * (1. - smoothstep(.12, .55, x)));
        if (a < .004) discard; gl_FragColor = vec4(k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * .72); }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; auto.add(m)
  return (k, p) => { m.visible = k > .03; u.uK.value = k; u.uP.value = p }
}
/** luce sul terreno sotto l'auto: gialla mentre il nitro si carica, di fuoco mentre spinge. Va appesa all'auto */
export function bagliore(auto, lungo = 1, largo = 1) {
  const u = { uK: { value: 0 }, uC: { value: new T.Color() }, uT: U.tempo, uTr: U.tramonto }, m = new T.Mesh(new T.PlaneGeometry(6.4, 4.4, 10, 6).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, ...PREMOLT, uniforms: u, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40,
    vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; uniform float uK, uT, uTr; uniform vec3 uC; void main(){ vec2 q = v * vec2(1., 1.05); float r = length(q), a = pow(max(0., 1. - r), 1.6) * uK * (.86 + .14 * sin(uT * 61.) * sin(uT * 37.)); gl_FragColor = vec4(uC * a, a * mix(.75, .05, uTr)); }' })); m.position.set(-1.0 * lungo, .10, 0); m.scale.set(lungo, 1, largo); m.visible = false; m.renderOrder = 4; auto.add(m)
  return (k, r, g, b) => { m.visible = k > .01; u.uK.value = k; u.uC.value.setRGB(r, g, b) }
}
