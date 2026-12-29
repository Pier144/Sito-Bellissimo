// La busta: una lamina disegnata in WebGL2. Il disegno (canvas) fa da stampa,
// lo shader aggiunge pieghe, saldature e riflessi e stacca la striscia in alto.
// Le unita' sono pixel CSS e la prospettiva e' la stessa delle carte (PROSPETTIVA),
// cosi' le carte vere, che stanno nella pagina dietro al canvas, combaciano.
const PROSPETTIVA = 1400;
const TAGLIO = 0.125; // altezza dello strappo, da 0 (cima) a 1 (fondo)

const COMUNE_GLSL = `#version 300 es
precision highp float;
uniform vec2 uMisura;
uniform float uStrappo, uVerso, uPezzo;
float caso(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rumore(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(caso(i), caso(i+vec2(1,0)), f.x), mix(caso(i+vec2(0,1)), caso(i+vec2(1,1)), f.x), f.y); }
float lato(float u){ return uVerso > 0. ? u : 1. - u; }
`;

const VERTICI = COMUNE_GLSL + `
in vec2 a;
uniform vec2 uSchermo, uCentro, uGiro;
uniform vec3 uVolo; uniform float uVoloGiro;
out vec2 vUv; out float vPiega;
void main(){
  vUv = a;
  vec2 q = abs(a * 2. - 1.);
  float gonfio = (1. - pow(q.x, 3.)) * smoothstep(1., .55, q.y);
  vec3 p = vec3((a - .5) * uMisura, gonfio * uMisura.x * .055);
  vPiega = 0.;
  if (uPezzo > .5) {
    float s = lato(a.x), d = max(0., uStrappo - s) * uMisura.x;
    float R = uMisura.x * .2, lim = 1.75, ang = min(d / R, lim), oltre = max(0., d - R * lim);
    float avanti = R * sin(ang) + oltre * cos(lim), su = R * (1. - cos(ang)) + oltre * sin(lim);
    float fronte = min(uStrappo, 1.);
    if (d > 0.) {
      float sx = fronte * uMisura.x - avanti;
      p.x = (uVerso > 0. ? sx : uMisura.x - sx) - uMisura.x * .5;
      p.z += su * .62; p.y -= su * .55;
    }
    vPiega = ang;
    float c = cos(uVoloGiro), n = sin(uVoloGiro);
    vec2 perno = vec2(0., -.44 * uMisura.y);
    p.xy = perno + mat2(c, n, -n, c) * (p.xy - perno);
    p += uVolo;
  }
  float cy = cos(uGiro.y), sy = sin(uGiro.y), cx = cos(uGiro.x), sx2 = sin(uGiro.x);
  p = vec3(p.x*cy + p.z*sy, p.y, -p.x*sy + p.z*cy);
  p = vec3(p.x, p.y*cx - p.z*sx2, p.y*sx2 + p.z*cx);
  vec2 s = (uCentro + p.xy) / (uSchermo * .5);
  gl_Position = vec4(s.x, -s.y, -p.z / 3000., 1. - p.z / ${PROSPETTIVA}.);
}`;

const FRAMMENTI = COMUNE_GLSL + `
in vec2 vUv; in float vPiega;
uniform sampler2D uStampa;
uniform vec2 uGiro; uniform vec3 uLuce; uniform float uAlfa;
out vec4 esce;
const float SALD = .062;
float altezza(vec2 u){
  vec2 q = abs(u * 2. - 1.);
  float bordo = min(u.y, 1. - u.y);
  float dentro = smoothstep(SALD, SALD + .02, bordo);
  float h = (1. - pow(q.x, 3.)) * smoothstep(1., .5, q.y) * 17.;
  float vicino = exp(-max(0., bordo - SALD) * 11.);
  float x = u.x * 15. + rumore(vec2(u.x * 5., u.y * 3.)) * 2.4;
  h += dentro * vicino * (sin(x) * 2.6 + sin(x * 2.3 + 1.) * 1.1);
  h += dentro * (rumore(u * vec2(3.2, 5.5) + 7.) * 9. + rumore(u * vec2(9., 7.) + 2.) * 2.2);
  h += dentro * abs(rumore(vec2(u.x*2.6 + u.y*4., u.y*2.4 - u.x*3.)) - .5) * -9.;
  h += (1. - dentro) * sin(u.x * 330.) * .55;
  return h;
}
// studio fotografico finto: due pannelli luminosi e un pavimento piu' scuro
float studio(vec3 r){
  float a = smoothstep(.2, .0, abs(r.x * .85 + r.y * .5 + .42)) * .95;
  float b = smoothstep(.09, .0, abs(r.x * .9 + r.y * .35 - .52)) * .7;
  return a + b + smoothstep(.2, -.9, r.y) * .16;
}
void main(){
  float s = lato(vUv.x);
  float filo = ${TAGLIO} + (rumore(vec2(vUv.x * 26., 3.)) - .5) * .014 + (rumore(vec2(vUv.x * 90., 9.)) - .5) * .006;
  float dist = (vUv.y - filo) * (uPezzo > .5 ? -1. : 1.);
  float rotto = step(s, uStrappo);
  float px = fwidth(vUv.y);
  float a = rotto > .5 ? smoothstep(-px, px, dist) : step(0., dist);
  // bordi seghettati delle due saldature
  float dente = abs(fract(vUv.x * 34.) - .5) * .012;
  a *= smoothstep(0., px * 1.6, vUv.y - dente) * smoothstep(0., px * 1.6, 1. - vUv.y - dente);
  if (a < .01) discard;

  float e = .0022;
  float h0 = altezza(vUv);
  vec2 g = vec2(altezza(vUv + vec2(e, 0)) - h0, altezza(vUv + vec2(0, e)) - h0) / (e * uMisura);
  vec3 n = normalize(vec3(-g * 1.35, 1.));
  float versoX = uVerso > 0. ? 1. : -1.;
  n = normalize(cos(vPiega) * n + sin(vPiega) * vec3(versoX * .75, .4, 0.));
  float cy = cos(uGiro.y), sy = sin(uGiro.y), cx = cos(uGiro.x), sx = sin(uGiro.x);
  n = vec3(n.x*cy + n.z*sy, n.y, -n.x*sy + n.z*cy);
  n = vec3(n.x, n.y*cx - n.z*sx, n.y*sx + n.z*cx);

  vec3 stampa = texture(uStampa, vUv).rgb;
  if (!gl_FrontFacing) { n = -n; stampa = vec3(.80, .82, .86); }
  vec3 r = reflect(vec3(0., 0., -1.), n);
  float luce = studio(r);
  float diff = .64 + .46 * dot(n, normalize(uLuce));
  vec3 iride = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + r.x * 1.3 + r.y * .9 + vUv.y * .5));
  vec3 col = stampa * diff + (mix(vec3(1.), iride, .28) * .44 + stampa * .3) * luce;
  col += stampa * iride * .07;
  float saldatura = 1. - smoothstep(SALD - .002, SALD + .004, min(vUv.y, 1. - vUv.y));
  col *= 1. - .16 * saldatura;
  // carta viva lungo lo strappo
  float carta = rotto * (1. - smoothstep(.003, .0075, dist + (rumore(vUv * 160.) - .5) * .004));
  col = mix(col, vec3(.97, .96, .94), carta * .92);
  a *= uAlfa;
  esce = vec4(clamp(col, 0., 1.) * a, a);
}`;

class Busta {
  constructor(canvas, stampa) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error('niente WebGL2');
    this.canvas = canvas; this.gl = gl;
    const prog = gl.createProgram();
    for (const [tipo, testo] of [[gl.VERTEX_SHADER, VERTICI], [gl.FRAGMENT_SHADER, FRAMMENTI]]) {
      const sh = gl.createShader(tipo);
      gl.shaderSource(sh, testo); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    this.u = {};
    for (const n of ['uMisura', 'uStrappo', 'uVerso', 'uPezzo', 'uSchermo', 'uCentro', 'uGiro', 'uVolo', 'uVoloGiro', 'uLuce', 'uAlfa'])
      this.u[n] = gl.getUniformLocation(prog, n);

    // griglia: fitta in orizzontale, dove la striscia si arriccia
    const NX = 90, NY = 60, v = [], ind = [];
    for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) v.push(x / NX, y / NY);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const i = y * (NX + 1) + x;
      ind.push(i, i + NX + 1, i + 1, i + 1, i + NX + 1, i + NX + 2);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ind), gl.STATIC_DRAW);
    this.quanti = ind.length;
    // la striscia usa solo le righe in alto
    this.quantiStriscia = Math.ceil((TAGLIO + .03) * NY) * NX * 6;
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stampa);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }

  ridimensiona(w, h) {
    const d = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.gl.uniform2f(this.u.uSchermo, w, h);
  }

  disegna(st) {
    const { gl, u } = this;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(u.uMisura, st.w, st.h);
    gl.uniform2f(u.uCentro, st.x, st.y);
    gl.uniform2f(u.uGiro, st.rx, st.ry);
    gl.uniform1f(u.uStrappo, st.strappo > 0 ? st.strappo : -1);
    gl.uniform1f(u.uVerso, st.verso);
    gl.uniform3f(u.uLuce, -.35, -.6, .75);
    gl.uniform3f(u.uVolo, 0, 0, 0); gl.uniform1f(u.uVoloGiro, 0);
    gl.uniform1f(u.uPezzo, 0); gl.uniform1f(u.uAlfa, 1);
    gl.drawElements(gl.TRIANGLES, this.quanti, gl.UNSIGNED_SHORT, 0);
    if (st.volo < 1) {
      const f = st.volo;
      gl.uniform1f(u.uPezzo, 1);
      gl.uniform3f(u.uVolo, st.verso * f * st.w * .9, (-1.1 * f + 2.6 * f * f) * st.w * .8, f * 160);
      gl.uniform1f(u.uVoloGiro, st.verso * f * 2.4);
      gl.uniform1f(u.uAlfa, 1 - Math.max(0, f - .6) / .4);
      gl.drawElements(gl.TRIANGLES, this.quantiStriscia, gl.UNSIGNED_SHORT, 0);
    }
  }
}

// Senza WebGL2: la stampa piatta, tagliata in due. Meno bella, ma si apre lo stesso.
class BustaPiatta {
  constructor(canvas, stampa) { this.canvas = canvas; this.stampa = stampa; this.c = canvas.getContext('2d'); }
  ridimensiona(w, h) {
    this.d = Math.min(devicePixelRatio || 1, 2); this.W = w; this.H = h;
    this.canvas.width = w * this.d; this.canvas.height = h * this.d;
  }
  disegna(st) {
    const c = this.c, s = this.stampa, t = Math.round(s.height * TAGLIO), alto = st.h * TAGLIO;
    c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, this.W, this.H);
    c.translate(this.W / 2 + st.x - st.w / 2, this.H / 2 + st.y - st.h / 2);
    c.drawImage(s, 0, t, s.width, s.height - t, 0, alto, st.w, st.h - alto);
    if (st.volo >= 1) return;
    c.globalAlpha = 1 - st.volo;
    c.translate(st.verso > 0 ? st.w : 0, alto - st.volo * 200);
    c.rotate(st.verso * (Math.max(0, st.strappo) * .25 + st.volo));
    c.drawImage(s, 0, 0, s.width, t, st.verso > 0 ? -st.w : 0, -alto, st.w, alto);
    c.globalAlpha = 1;
  }
}
