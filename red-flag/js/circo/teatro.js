// Quello che si vede e si sente delle due scene del circo (la logica sta in scene.js): il cannone e il buio in sala.
import * as T from 'three'
import { BUIO as SPENTO, FARO, U } from './mondo.js'
import { CANNONE, BUIO, quotaTiro } from './scene.js'
import { punto, quotaA, mescola } from './pista.js'
const FESTA = [[1, .62, .02], [.02, .30, 1], [.05, .8, .2], [1, .10, .06], [1, .15, .75]]

export function creaTeatro({ S, mondo, P, suono, ricco, calmo, detto, ola, spettacolo, conto, lento, trema, vibra }) {
  const { G, mod, fluo, posa } = mondo, dopo = [], v1 = new T.Vector3(), v2 = new T.Vector3(), M = new T.Matrix4(), una = (g, m = mod) => { const o = new T.Mesh(g, m); o.scale.setScalar(g.userData.r); o.castShadow = o.receiveShadow = true; return o }, tra = (a, b) => a + Math.random() * (b - a)
  const fra = (s, f) => dopo.push({ t: U.tempo.value + s, f }), zitto = t => fra(t, () => detto(''))
  let ovatta = 1, miccia = 0
  // ---------- cannone ----------
  { const C = CANNONE, a = punto(C.canna), b = punto(C.bocca), o = una(G.cannonissimo), g = new T.Group(); g.add(o); g.position.set(a.x, quotaA(C.canna), a.z); g.rotation.order = 'YZX'; g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); g.rotation.z = Math.atan(C.pendenza); S.add(g) }
  // ---------- buio: anelli al neon, trapezisti fosforescenti, il fascio del riflettore ----------
  const anelli = [], NEON = ['#ff2fa8', '#22e6ff', '#ffe23a', '#57ff6a', '#b46bff', '#ff7a2a', '#22e6ff']
  for (let i = 0; i < 7; i++) { const s = BUIO.da + 22 + i * 37, p = punto(s), g = new T.Group(), c = new T.Color(NEON[i]); for (const [r, k] of [[.20, 1], [.75, .16], [1.7, .06]]) { const m = new T.Mesh(new T.TorusGeometry(8.6, r, 10, 60), new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); m.userData.k = k; g.add(m) } g.position.set(p.x, quotaA(s) + 4.4, p.z); g.rotation.y = -p.a + Math.PI / 2; g.visible = false; S.add(g); anelli.push(g) }
  const TR = Array.from({ length: 8 }, (_, i) => { const s = BUIO.da + 30 + i * 31, l = (i % 2 ? 1 : -1) * 10.4, p = punto(s, l); return [p.x, quotaA(s) + 35, p.z, -p.a, i * 1.3] }), voli = new T.InstancedMesh(G.trapezio, fluo, TR.length); voli.frustumCulled = false; voli.visible = false; S.add(voli)
  const fascio = new T.Mesh(new T.CylinderGeometry(.03, 1, 1, 28, 1, true).translate(0, .5, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uK: SPENTO }, vertexShader: 'varying vec3 n, p; varying float h; void main(){ h = position.y; vec4 q = modelViewMatrix * vec4(position, 1.); p = -normalize(q.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec3 n, p; varying float h; uniform float uK; void main(){ float f = pow(abs(dot(n, p)), 1.8) * (.10 + .30 * h) * smoothstep(0., .12, h) * uK; gl_FragColor = vec4(vec3(1., .93, .78) * f, 1.); }' })); fascio.scale.set(6.5, 58, 6.5); fascio.visible = false; fascio.renderOrder = 4; fascio.frustumCulled = false; S.add(fascio)

  const scintille = (x, y, z, n, f, c) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), k = f * (.75 + .35 * Math.random()); P.nasce(x, y, z, Math.cos(a) * Math.sin(b) * k, Math.cos(b) * k + 2, Math.sin(a) * Math.sin(b) * k, ...c, 1, .9 + Math.random() * .7, 1.1 + Math.random() * .9, 0, 3, 5) } }
  const fumo = (x, y, z, n, largo, vx, vy, vz, l = 1) => { for (let i = 0; i < n; i++) P.nasce(x + tra(-largo, largo), y + tra(-largo, largo) * .7, z + tra(-largo, largo), vx * tra(.3, 1) + tra(-5, 5), vy * tra(.3, 1) + tra(-2, 4), vz * tra(.3, 1) + tra(-5, 5), l, .93 * l, .86 * l, .5, 2.4 + Math.random() * 2.6, 1.3 + Math.random() * 1.3, 4.5) }

  const T_ = {
    get ovatta() { return ovatta },
    daccapo() { dopo.length = 0; ovatta = 1; SPENTO.value = 0; miccia = 0; conto('') },
    evento(e, o, f) {
      const k = e.scena + ' ' + e.tipo, t = U.tempo.value, ca = Math.cos(o.a), sa = Math.sin(o.a)
      if (k === 'cannone carica') { detto('In canna!'); zitto(1.1); spettacolo(1); suono.scatta(false); miccia = 1 }
      else if (k === 'cannone conta') { conto(e.n); suono.conto(false); trema(.15); ola(.15, 1) }
      else if (k === 'cannone botto') { conto('<b>Bum!</b>'); fra(.5, () => conto('')); miccia = 0; spettacolo(0); suono.sparo(); trema(2.2); vibra([150, 40, 200]); fumo(o.x, o.y + 1, o.z, ricco ? 30 : 16, 3, -ca * 14, 3, -sa * 14, .85) }
      else if (k === 'cannone volo') { const b = punto(CANNONE.bocca + 2), y = quotaTiro(CANNONE.bocca) + 3; lento(.42, .62); ola(1.2, 3.5); fumo(b.x, y, b.z, ricco ? 70 : 34, 6, ca * 26, 12, sa * 26); for (let i = 0; i < (ricco ? 90 : 45); i++) P.fiamma(b.x + tra(-5, 5), y + tra(-5, 5), b.z + tra(-5, 5), ca * tra(8, 34), tra(0, 14), sa * tra(8, 34), tra(.7, 1.9), tra(.25, .7)); P.scoppio(b.x, y + 2, b.z, ricco ? 160 : 80, 15, ca * 16, sa * 16, FESTA.slice(0, 4)); trema(1.2) }
      else if (k === 'cannone arrivo') { suono.boato(.5); P.scoppio(o.x, o.y + 2, o.z, ricco ? 120 : 60, 9, o.vx * .8, o.vz * .8, FESTA.slice(0, 4)); ola(1, 3); trema(1.4) }
      else if (k === 'buio spento') { suono.scatta(false); ovatta = .55; suono.folla(.35, 1.6) }
      else if (k === 'buio acceso') { suono.scatta(true); ovatta = 1; ola(1.5, 4.5); for (let i = 0; i < (ricco ? 17 : 10); i++) fra(.05 + i * .2, () => { const d = 32 + Math.random() * 46, l = tra(-26, 26), y = tra(11, 27), c = FESTA[i % 5]; const b = atti_.o; scintille(b.x + Math.cos(b.a) * d - Math.sin(b.a) * l, b.y + y, b.z + Math.sin(b.a) * d + Math.cos(b.a) * l, ricco ? 105 : 50, 17, c); suono.petardo(1 - d / 130) }) }
    },
    passo(f, o, y, t, dt, fase) {
      atti_.o = o; for (let i = dopo.length - 1; i >= 0; i--) if (t >= dopo[i].t) dopo.splice(i, 1)[0].f()
      FARO.value.set(o.x + Math.cos(o.a) * 2.5, y + .5, o.z + Math.sin(o.a) * 2.5); const k = SPENTO.value = f.buio.k
      // miccia accesa sopra la culatta, lunga quanto l'attesa
      if (miccia && dt) { const q = punto(CANNONE.canna + .5, tra(-3, 3)), yb = quotaA(CANNONE.canna) + 15.6; for (let i = 0; i < 3; i++) P.brace(q.x, yb, q.z, tra(-5, 5), tra(1, 7), tra(-5, 5), .2, tra(.18, .4), tra(.3, .7)) }
      // neon
      const acceso = k > .01; fascio.visible = voli.visible = acceso; anelli.forEach((g, i) => { g.visible = acceso; if (acceso) { const q = .8 + .2 * Math.sin(t * 7 + i * 1.7); g.scale.setScalar(1 + .025 * Math.sin(t * 5 + i)); for (const m of g.children) m.material.opacity = m.userData.k * k * q } })
      if (acceso) { fascio.position.set(o.x, y - .3, o.z); TR.forEach((z, i) => voli.setMatrixAt(i, posa([z[0], z[1], z[2], z[3], 1, 0, Math.sin(t * 1.5 + z[4]) * .55], G.trapezio.userData.r))); voli.instanceMatrix.needsUpdate = true }
    },
    /** restituisce la funzione che mette la camera quando la scena la vuole per se' */
    camera(cam, f, o, y, t, alto, K) {
      const C = f.can, metti = (px, py, pz, mx, my, mz, fov) => () => { cam.position.set(px, py, pz); cam.fov = fov; cam.lookAt(mx, my, mz) }
      if (C.stato === 4) { const u = (C.s - CANNONE.bocca) / (CANNONE.arrivo - CANNONE.bocca); if (u < .58) { const q = punto(mescola(CANNONE.bocca, CANNONE.arrivo, .60), alto ? 34 : 40); return metti(q.x, quotaA(CANNONE.bocca) + 9, q.z, o.x, y + 1, o.z, alto ? 70 : 46) } }
      return null
    }
  }
  const atti_ = { o: null }; return T_
}
