// Cielo, sole e foschia. La stessa formula colora il cielo e la distanza, cosi' l'orizzonte non ha stacchi.
import * as T from 'three'
export const ORE = {
  mattina: { nome: 'Mattina', alto: 27, giro: 142, sole: [1, .88, .70], forza: 5.4, zenit: [.085, .215, .56], oriz: [.62, .74, .90], alone: [1.0, .82, .58], quanto: .55, nubi: .29, ambiente: 1.0, esposizione: .92 },
  giorno: { nome: 'Giorno', alto: 58, giro: 112, sole: [1, .96, .89], forza: 5.6, zenit: [.075, .22, .60], oriz: [.64, .78, .95], alone: [1, .95, .85], quanto: .3, nubi: .26, ambiente: 1.0, esposizione: .84 },
  tramonto: { nome: 'Tramonto', alto: 7.5, giro: -38, sole: [1, .56, .25], forza: 4.4, zenit: [.080, .135, .33], oriz: [.80, .50, .36], alone: [1.5, .62, .20], quanto: 1, nubi: .40, ambiente: 1.0, esposizione: 1.12 },
  notte: { nome: 'Notte', alto: 38, giro: 80, sole: [.55, .70, 1], forza: .34, zenit: [.0035, .0070, .018], oriz: [.012, .020, .038], alone: [.05, .07, .11], quanto: .5, nubi: .3, ambiente: 1.0, esposizione: 1.9 },
}
export const uni = { uSole: { value: new T.Vector3(0, 1, 0) }, uZenit: { value: new T.Vector3() }, uOriz: { value: new T.Vector3() }, uAlone: { value: new T.Vector3() }, uQuanto: { value: 1 }, uFosco: { value: .00015 }, uTempo: { value: 0 }, uNubi: { value: .5 }, uTerra: { value: new T.Vector3() }, uDisco: { value: 1 }, uLuce: { value: new T.Vector3() }, uR: { value: null }, uStelle: { value: 0 } }
export const GLSL_ARIA = `uniform vec3 uSole, uZenit, uOriz, uAlone; uniform float uQuanto, uFosco;
vec3 aria(vec3 d){ float h = max(d.y, 0.), s = max(dot(normalize(vec3(d.x, max(d.y, 0.) , d.z)), uSole), 0.); vec3 c = mix(uOriz, uZenit, 1. - exp(-h * 5.6)); c += uAlone * uQuanto * (pow(s, 6.) * .32 + pow(s, 48.) * .55) * exp(-h * 2.2); return c; }
vec3 foschia(vec3 c, vec3 rel, float quota){ float d = length(rel), q = d * uFosco * exp(-max(quota, 0.) * .0011), f = 1. - exp(-q * q * 1.5 - q * .32); return mix(c, aria(vec3(rel.x / d, .015, rel.z / d)), f); }`
/** Applica la foschia prima della resa tonale. Le auto non ne hanno bisogno, sono sempre vicine. */
export function conFoschia(s) {
  for (const k of ['uSole', 'uZenit', 'uOriz', 'uAlone', 'uQuanto', 'uFosco']) s.uniforms[k] = uni[k]
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_ARIA).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n { vec3 rel_ = (vec4(-vViewPosition, 0.) * viewMatrix).xyz; gl_FragColor.rgb = foschia(gl_FragColor.rgb, rel_, cameraPosition.y + rel_.y); }')
}
export function creaCielo() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: uni, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); }', fragmentShader: GLSL_ARIA + `varying vec3 vD; uniform vec3 uTerra, uLuce; uniform float uTempo, uNubi, uDisco, uStelle; uniform sampler2D uR;
  float casuale(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  void main(){ vec3 d = normalize(vD), c = aria(d); float s = max(dot(d, uSole), 0.);
   if(d.y > .0){ vec2 q = d.xz / (d.y + .13); vec4 a = texture2D(uR, q * .055 + uTempo * .0006), b = texture2D(uR, q * .19 + uTempo * .0011 + .37), e = texture2D(uR, q * .62 + .11); float n = a.r * .60 + b.r * .28 + e.r * .12, k = smoothstep(1. - uNubi * .98, 1.28 - uNubi * .72, n * 1.32) * smoothstep(.0, .16, d.y);
    float om = texture2D(uR, (q + uSole.xz * .55) * .055 + uTempo * .0006).r; vec3 lu = uLuce * (.20 + .34 * clamp((a.r - om) * 3.2 + .55, 0., 1.) + pow(s, 10.) * .5) + uOriz * .42 + uZenit * .25; c = mix(c, lu, k * .86);
    if(uStelle > .5){ vec3 g = floor(d * 620.); float r = casuale(g); c += step(.99935, r) * (1. - k) * vec3(.55, .62, .75) * smoothstep(.02, .3, d.y) * (.3 + 1.6 * fract(r * 9137.7)); }
    c += uLuce * uDisco * smoothstep(.99985, .99993, s) * 22. * (1. - k); }
   else c = mix(c, uTerra, smoothstep(0., -.10, d.y));
   gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` })
  const o = new T.Mesh(new T.IcosahedronGeometry(1, 5), m); o.frustumCulled = false; o.renderOrder = -10; return o
}
export function regolaOra(nome, B) {
  const o = ORE[nome], a = o.alto * Math.PI / 180, g = o.giro * Math.PI / 180, f = B.foschia, k = nome === 'notte' ? 0 : nome === 'tramonto' ? .35 : .62; uni.uSole.value.set(Math.cos(a) * Math.cos(g), Math.sin(a), Math.cos(a) * Math.sin(g)); uni.uZenit.value.set(...o.zenit); uni.uOriz.value.set(...o.oriz.map((v, i) => v * (1 - k) + f[i] * v * k * 1.25)); uni.uAlone.value.set(...o.alone); uni.uQuanto.value = o.quanto; uni.uNubi.value = o.nubi; uni.uLuce.value.set(...o.sole.map(v => v * o.forza * .55)); uni.uStelle.value = nome === 'notte' ? 1 : 0
  const l = Math.max(.12, Math.sin(a)) * o.forza / 3.14159; uni.uTerra.value.set(...B.grana.map((v, i) => v * (o.sole[i] * l + o.oriz[i] * .45))); return o
}
