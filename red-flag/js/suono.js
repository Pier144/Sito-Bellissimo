// Tutto sintetizzato con WebAudio: motore a scoppi con le marce, ghiaia, vento, bandiere e fanfara.
import { nuovoCambio, cambia } from './cambio.js'
import { lim } from './pista.js'
import { creaMusica } from './musica.js'
import { creaBrano, prendiBrano } from './brani.js'
let banco = null, intona = 1, forza = 1, fondo = 38.5, C, U_, M, musica, sale, saleG, getto, cupo, ghiaia, vento, striscio, rumoreB, acceso = true, cambio = nuovoCambio(), ondeggia = 0
const nota = m => 440 * 2 ** ((m - 69) / 12)

/** un giro di scoppi registrato a un certo regime: 8 cilindri un po' diversi tra loro, senza giunta */
function scoppi(regime, asprezza) {
  const sr = C.sampleRate, cicli = 14, giro = 120 / regime * sr, n = Math.round(cicli * giro), b = C.createBuffer(1, n, sr), d = b.getChannelData(0), forza = [1, .74, .93, .62, 1.06, .70, .88, .80], ritardo = [0, .012, -.008, .018, 0, -.014, .010, -.006]
  const voci = [[62, .026, 1], [118, .020, .85], [236, .012, .55], [470, .007, .30 * asprezza], [980, .004, .20 * asprezza]], L = Math.round(sr * .085)
  let seme = 77; const caso = () => (seme = Math.imul(seme, 48271) & 0x7fffffff) / 0x7fffffff * 2 - 1
  for (let c = 0; c < cicli; c++) for (let k = 0; k < 8; k++) {
    const da = Math.round((c + (k + ritardo[k] * 8) / 8) * giro), f = forza[k] * (1 + caso() * .09), w = 1 + caso() * .025
    for (let i = 0; i < L; i++) { const t = i / sr; let s = 0; for (const [h, z, a] of voci) s += a * Math.exp(-t / z) * Math.sin(6.2832 * h * w * t); s += caso() * .34 * asprezza * Math.exp(-t / .0045); d[((da + i) % n + n) % n] += s * f * Math.min(1, i / 24) }
  }
  let e = 0; for (let i = 0; i < n; i++) { d[i] = Math.tanh(d[i] * .62); e += d[i] * d[i] } const k = .26 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= k; return b
}
/** mette in moto uno strato: la registrazione del veicolo se c'e', altrimenti gli scoppi del KARST */
function gira(q, i) { let b; if (banco) { const d = banco.strati[i]; b = C.createBuffer(1, d.length, banco.sr); b.copyToChannel(d, 0) } else b = q.b ??= scoppi(q.r, q.a); q.s?.stop(); q.s?.disconnect(); q.s = C.createBufferSource(); q.s.buffer = b; q.s.loop = true; q.s.connect(q.v); q.s.start() }
let operaio, chiesta = 0
/** voce del veicolo; max e' la velocita' col nitro, su cui si distendono le marce. Si puo' chiamare prima che l'audio parta */
export function usaVoce({ nome, intona: k, volume = 1 }, max) {
  const q = ++chiesta, metti = b => { if (q !== chiesta) return; const cambia = b !== banco; banco = b; intona = k; forza = volume; if (M && cambia) M.strati.forEach(gira) }; fondo = max; if (nome === 'karst') return metti(null)
  try { operaio ??= new Worker(new URL('./voce.worker.js' + new URL(import.meta.url).search, import.meta.url), { type: 'module' }); operaio.onmessage = e => { if (e.data.n === chiesta) metti(e.data) }; operaio.onerror = () => {}; operaio.postMessage({ n: q, nome, regimi: [[1100, .45], [2700, .8], [5000, 1]] }) } catch { metti(null) }
}
/** costruisce il banco di suoni nel contesto dato (quello vero o uno di prova) */
export function monta(ctx) {
  C = ctx; cambio = nuovoCambio(); U_ = C.createGain(); U_.gain.value = acceso ? .8 : 0; const k = C.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; U_.connect(k); k.connect(C.destination)
  const b = rumoreB = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = l * .82 + w * .18; d[i] = w * .35 + l * 1.4 }
  const fruscio = (tipo, f, q) => { const s = C.createBufferSource(), r = C.createBiquadFilter(), g = C.createGain(); s.buffer = b; s.loop = true; r.type = tipo; r.frequency.value = f; r.Q.value = q; g.gain.value = 0; s.connect(r); r.connect(g); g.connect(U_); s.start(); return { r, g } }
  ghiaia = fruscio('bandpass', 420, .6); vento = fruscio('highpass', 1900, .3); striscio = fruscio('bandpass', 1150, 1.6); getto = fruscio('bandpass', 900, .55); cupo = fruscio('lowpass', 170, 1.1)
  // tre registrazioni, dal minimo al fondo scala, che si passano il testimone
  const somma = C.createGain(), sat = C.createWaveShaper(), lp = C.createBiquadFilter(), petto = C.createBiquadFilter(), g = C.createGain(), curva = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curva[i] = Math.tanh(x * 2.1) / Math.tanh(2.1) } sat.curve = curva
  lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = .8; petto.type = 'peaking'; petto.frequency.value = 105; petto.Q.value = .8; petto.gain.value = 5; g.gain.value = 0; somma.connect(sat); sat.connect(lp); lp.connect(petto); const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; petto.connect(hp); hp.connect(g); g.connect(U_)
  const strati = [[1100, .45], [2700, .8], [5000, 1.15]].map(([r, a], i) => { const v = C.createGain(); v.gain.value = 0; v.connect(somma); const q = { v, r, a }; gira(q, i); return q })
  const sib = C.createOscillator(), sg = C.createGain(); sib.type = 'sine'; sg.gain.value = 0; sib.connect(sg); sg.connect(U_); sib.start(); M = { somma, lp, g, strati, sib, sg }
  sale = C.createOscillator(); saleG = C.createGain(); sale.type = 'triangle'; sale.frequency.value = 200; saleG.gain.value = 0; sale.connect(saleG); saleG.connect(U_); sale.start(); monta_musica()
}
let brano = null, fermo = null, stato_ = { livello: 0, volume: 0 }
function monta_musica() { fermo?.ferma(); fermo = musica = brano ? creaBrano(C, U_, brano) : creaMusica(C, U_) }
/** scarica la musica del gioco; finche' non c'e', o se manca, suona quella sintetizzata */
export async function usaBrano(nome) { try { brano = await prendiBrano(nome) } catch { return } if (C) { monta_musica(); if (stato_.suona) { musica.via(stato_.volume); musica.livello(stato_.livello, true) } } }
export const statoMusica = () => musica?.stato?.() ?? { modo: 'sintetizzata' }
export function avvia() { if (C) { C.resume(); cambio = nuovoCambio(); return } const A = window.AudioContext || window.webkitAudioContext; if (A) monta(new A()) }

/** a ogni fotogramma; restituisce +1/-1 quando cambia marcia */
export function guida(v, acc, fuori, deriva, attivo, dt = 1 / 60, salita = 0, aria = false) {
  if (!C) return 0; const t = C.currentTime, k = v / 28, p = (a, x, c = .05) => a.setTargetAtTime(x, t, c), scivola = aria ? 0 : Math.max(0, Math.abs(deriva) - 1), e = attivo && dt > 0 ? cambia(cambio, v * 38.5 / fondo, acc + lim(salita * 32, -1.4, 2.2), Math.min(1.6, scivola * .5 + fuori * .5 + (aria ? 1.3 : 0)), dt) : 0
  ondeggia += dt; const giri = cambio.giri * (1 + salita * .35 + .012 * Math.sin(ondeggia * 2.3) + .008 * Math.sin(ondeggia * 5.9) + fuori * k * .02 * Math.sin(ondeggia * 19)), car = cambio.carico, x = Math.log2(giri)
  M.strati.forEach((s, i) => { const giu = i ? Math.log2(M.strati[i - 1].r) : -9, su = i < 2 ? Math.log2(M.strati[i + 1].r) : 99, q = Math.log2(s.r), w = x < q ? (x - giu) / (q - giu) : (su - x) / (su - q); p(s.s.playbackRate, giri / s.r * intona, .02); p(s.v.gain, Math.sin(Math.min(1, Math.max(0, w)) * 1.5708), .04) })
  p(M.lp.frequency, 380 + giri * .22 + car * car * 3000, .04); p(M.somma.gain, .7 + car * 1.3, .04); p(M.g.gain, attivo ? (.13 + .13 * car + giri / 6000 * .07) * forza : 0, attivo ? .04 : .3); p(M.sib.frequency, 180 + cambio.giri * .27, .03); p(M.sg.gain, attivo ? .007 * car * car : 0)
  p(ghiaia.r.frequency, 260 + 520 * k + 260 * fuori); p(ghiaia.g.gain, attivo && !aria ? Math.min(.4, k * (.10 + .22 * fuori)) : 0, .08); p(striscio.g.gain, attivo ? Math.min(.30, scivola * .085) : 0, .06); p(striscio.r.frequency, 900 + scivola * 160); p(vento.g.gain, attivo ? k * k * .035 : 0, .1)
  if (attivo && fuori * k > .15 && Math.random() < dt * 16 * fuori) sasso(); if (e) { schiocco(e > 0 ? .20 : .13, 0); if (e < 0) for (let i = 0; i < 3; i++) schiocco(.07 + Math.random() * .09, .06 + i * .07 + Math.random() * .05) } return e
}
function soffio(tipo, f, q, quando, dura, vol) { const s = C.createBufferSource(), r = C.createBiquadFilter(), g = C.createGain(), t = C.currentTime + quando; s.buffer = rumoreB; r.type = tipo; r.frequency.value = f; r.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dura); s.connect(r); r.connect(g); g.connect(U_); s.start(t, Math.random() * 1.5, dura + .02) }
const schiocco = (vol, quando) => { soffio('lowpass', 900 + Math.random() * 900, 1.2, quando, .09, vol) }
const sasso = () => soffio('bandpass', 1300 + Math.random() * 2600, 7, 0, .035, .10 + Math.random() * .22)
function suona(m, quando, dura, vol, tipo = 'triangle', scivola = 0) { const o = C.createOscillator(), g = C.createGain(), t = C.currentTime + quando; o.type = tipo; o.frequency.setValueAtTime(nota(m), t); if (scivola) o.frequency.exponentialRampToValueAtTime(nota(m + scivola), t + dura); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dura); o.connect(g); g.connect(U_); o.start(t); o.stop(t + dura + .05) }
/** il turbo che si carica: un tono che sale, zitto quando la carica e' a zero */
export function carica(k) { if (!C) return; const t = C.currentTime; sale.frequency.setTargetAtTime(170 * 2 ** (k * 2), t, .04); saleG.gain.setTargetAtTime(k > .05 ? .018 + .035 * k : 0, t, .05) }
export function scatto(k) { if (!C) return; const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(), t = C.currentTime; s.buffer = rumoreB; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(3600, t + .28); f.frequency.exponentialRampToValueAtTime(700, t + 1.1); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.30 + .2 * k, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + 1.15); s.connect(f); f.connect(g); g.connect(U_); s.start(t, 0, 1.2); suona(41, 0, .45, .3, 'sine', -12); schiocco(.25, .02) }
/** il getto del nitro finche' spinge: k da 0 a 1 */
export function nitro(k) { if (!C) return; const t = C.currentTime; getto.r.frequency.setTargetAtTime(500 + 1100 * k + Math.random() * 160 * k, t, .05); getto.g.gain.setTargetAtTime(.20 * k, t, .05); cupo.g.gain.setTargetAtTime(k * (.42 + Math.random() * .16), t, .04) }
/** tuffo nel fango, piu' forte se si arriva veloci */
export function tuffo(k) { if (!C) return; soffio('lowpass', 900, .7, 0, .55, .75 * k); soffio('bandpass', 420, 1.4, .02, .35, .6 * k); suona(36, 0, .28, .4 * k, 'sine', -9); for (let i = 0; i < 12; i++) soffio('bandpass', 500 + Math.random() * 1300, 4, .05 + Math.random() * .7, .05 + Math.random() * .06, .22 * k * Math.random()) }
export const scoppietti = () => { if (C) for (let i = 0; i < 6; i++) schiocco(.35 - i * .03, i * .07 + Math.random() * .05) }
/** chiusura del brano al traguardo; dice tra quanti secondi cade l'ultimo colpo */
export function finale() { const t = musica?.finale?.(); if (t) { stato_.suona = false; return t } fermaMusica(); fanfara(); return 2.6 }
export const stacco = () => C && soffio('bandpass', 700, .8, 0, .7, .22)
export const atterra = f => { if (C) { suona(33, 0, .32, Math.min(.5, f * .06), 'sine', -10); soffio('lowpass', 700, .7, 0, .35, Math.min(.6, f * .075)); for (let i = 0; i < 7; i++) soffio('bandpass', 1200 + Math.random() * 2400, 6, .03 + Math.random() * .28, .04, .12) } }
let rombo
/** il rombo della frana, acceso finche' dura */
export function frana(k) { if (!C) return; if (!rombo) { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(), o = C.createOscillator(), q = C.createGain(); s.buffer = rumoreB; s.loop = true; s.playbackRate.value = .55; f.type = 'lowpass'; f.frequency.value = 210; g.gain.value = 0; o.frequency.value = 5.3; q.gain.value = .16; o.connect(q); q.connect(g.gain); s.connect(f); f.connect(g); g.connect(U_); s.start(); o.start(); rombo = { g, q } } rombo.g.gain.setTargetAtTime(k * .85, C.currentTime, k ? .5 : 1.1); rombo.q.gain.setTargetAtTime(k * .2, C.currentTime, .3) }
/** un masso che picchia: piu' e' grosso e vicino, piu' si sente */
export function masso(r, d) { if (!C) return; const v = Math.min(1, r / 2) * Math.max(0, 1 - d / 55); if (v < .05) return; suona(40 - r * 4, 0, .3 + r * .1, .42 * v, 'sine', -9); soffio('lowpass', 500 + 700 / r, .7, 0, .35 + r * .12, .75 * v); for (let i = 0; i < 4; i++) soffio('bandpass', 700 + Math.random() * 1800, 5, .04 + Math.random() * .3, .05, .22 * v) }
export function boato(k = 1) { if (!C) return; suona(30, 0, 1.6, .6 * k, 'sine', -12); suona(37, .02, .8, .4 * k, 'triangle', -14); soffio('lowpass', 420, .6, 0, 1.7, 1 * k); soffio('lowpass', 1500, .6, 0, .45, .7 * k) }
export const suonaMusica = () => { stato_ = { suona: true, livello: 0, volume: .5 }; musica?.via(.5) }, strumenti = n => { stato_.livello = n; musica?.livello(n) }, ovatta = k => musica?.ovatta(k), fermaMusica = () => { stato_.suona = false; musica?.ferma() }
export function festa() { if (!musica) return; stato_ = { suona: true, livello: 1, volume: .26 }; musica.via(0); musica.livello(1, true); musica.volume(.26, 1.2) }
export const conto = ultimo => C && suona(ultimo ? 81 : 69, 0, ultimo ? .6 : .22, .22, 'square')
export function presa(n) { if (!C) return; const b = 67 + n * 2; [0, 4, 7, 12, 16].forEach((d, i) => { suona(b + d, i * .07, .5, .2); suona(b + d + 12, i * .07 + .02, .35, .06, 'sine') }); suona(b - 24, 0, .5, .3, 'sine', -7); soffio('highpass', 2600, .5, 0, .5, .10) }
/** la trombetta a pera: uno o piu' colpi, ognuno con il suo soffio */
export function trombetta(colpi = 2, tono = 1) {
  if (!C) return; for (let i = 0; i < colpi; i++) {
    const t = C.currentTime + i * .19, d = i === colpi - 1 ? .26 : .13, o = C.createOscillator(), o2 = C.createOscillator(), a = C.createBiquadFilter(), g = C.createGain(), f = 330 * tono * (i % 2 ? .8 : 1); a.type = 'bandpass'; a.frequency.value = 1150 * tono; a.Q.value = 1.3; o.type = 'sawtooth'; o2.type = 'square'
    for (const [x, k] of [[o, 1], [o2, 1.012]]) { x.frequency.setValueAtTime(f * k * .8, t); x.frequency.linearRampToValueAtTime(f * k * 1.06, t + .035); x.frequency.linearRampToValueAtTime(f * k * .86, t + d); x.connect(a); x.start(t); x.stop(t + d + .05) }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42, t + .015); g.gain.setValueAtTime(.36, t + d * .7); g.gain.exponentialRampToValueAtTime(.001, t + d + .04); a.connect(g); g.connect(U_) }
}
/** la pernacchia del nitro: un ronzio basso che si sgonfia a scatti */
export function pernacchia(dura = .9) {
  if (!C) return; const t = C.currentTime, o = C.createOscillator(), a = C.createBiquadFilter(), g = C.createGain(), v = C.createOscillator(), q = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(125, t); o.frequency.linearRampToValueAtTime(150, t + dura * .2); o.frequency.exponentialRampToValueAtTime(58, t + dura); a.type = 'lowpass'; a.frequency.setValueAtTime(1500, t); a.frequency.exponentialRampToValueAtTime(420, t + dura); a.Q.value = 3
  v.type = 'square'; v.frequency.setValueAtTime(31, t); v.frequency.linearRampToValueAtTime(17, t + dura); q.gain.value = .11; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.24, t + .03); g.gain.setValueAtTime(.22, t + dura * .75); g.gain.linearRampToValueAtTime(0, t + dura); v.connect(q); q.connect(g.gain); const fine = C.createGain(); fine.gain.setValueAtTime(1, t + dura - .05); fine.gain.linearRampToValueAtTime(0, t + dura); o.connect(a); a.connect(g); g.connect(fine); fine.connect(U_); o.start(t); v.start(t); o.stop(t + dura + .02); v.stop(t + dura + .02)
}
/** una palla gigante che rimbalza: piu' e' grossa, piu' e' grave */
export function palla(r, d) { if (!C) return; const v = Math.min(1, .5 + r / 4) * Math.max(0, 1 - d / 55); if (v < .05) return; const o = C.createOscillator(), g = C.createGain(), t = C.currentTime, f = 210 / (.6 + r * .4); o.type = 'sine'; o.frequency.setValueAtTime(f * .55, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + .07); o.frequency.exponentialRampToValueAtTime(f * .8, t + .34); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.62 * v, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + .38); o.connect(g); g.connect(U_); o.start(t); o.stop(t + .42); soffio('lowpass', 900, .7, 0, .07, .35 * v) }
/** scoppio di una palla */
export const scoppio = r => { if (C) { soffio('highpass', 900, .6, 0, .11, 1); soffio('lowpass', 700, .8, 0, .24, .9 + r * .12); suona(52, 0, .16, .5, 'triangle', -12) } }
let rullo_
/** rullo di tamburi mentre i giocolieri lanciano, con il colpo di piatti alla fine */
export function rullo(k) { if (!C) return; clearInterval(rullo_); rullo_ = 0; if (k) { let i = 0; rullo_ = setInterval(() => { if (C.state !== 'running') return; for (let j = 0; j < 3; j++) { soffio('bandpass', 1900, .7, j * .033, .05, .13 + .08 * ((i + j) % 2)); if (!((i + j) % 4)) soffio('lowpass', 260, 1, j * .033, .09, .28) } i++ }, 100) } else { soffio('highpass', 4200, .4, 0, 1.5, .24); soffio('bandpass', 7000, .8, 0, .9, .18); suona(36, 0, .35, .3, 'sine', -8) } }
/** il pubblico: applausi e grida, da un mormorio a un boato */
export function folla(k = 1, dura = 2.2) { if (!C) return; const t = C.currentTime; for (const [f, q, v, d] of [[950, .7, .34, 0], [1900, .9, .17, .08], [520, .8, .22, .03]]) { const s = C.createBufferSource(), r = C.createBiquadFilter(), g = C.createGain(); s.buffer = rumoreB; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; r.type = 'bandpass'; r.Q.value = q; r.frequency.setValueAtTime(f * .8, t); r.frequency.linearRampToValueAtTime(f * 1.2, t + dura * .3); r.frequency.linearRampToValueAtTime(f * .85, t + dura); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + d + .25); g.gain.setTargetAtTime(0, t + dura * .45, dura * .2); s.connect(r); r.connect(g); g.connect(U_); s.start(t, Math.random()); s.stop(t + dura * 1.6) }
  for (let i = 0; i < 26 * k; i++) soffio('bandpass', 1300 + Math.random() * 1500, 2.5, .1 + Math.random() * dura * .9, .03, .05 + Math.random() * .08); for (let i = 0; i < 3 * k; i++) { const o = C.createOscillator(), g = C.createGain(), q = t + .1 + Math.random() * dura * .6, f = 900 + Math.random() * 700; o.frequency.setValueAtTime(f, q); o.frequency.linearRampToValueAtTime(f * 1.7, q + .16); o.frequency.linearRampToValueAtTime(f * 1.2, q + .42); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(.022 * k, q + .04); g.gain.linearRampToValueAtTime(0, q + .44); o.connect(g); g.connect(U_); o.start(q); o.stop(q + .46) } }
/** il barrito dell'elefante */
export function barrito(k = 1) { if (!C) return; const t = C.currentTime, d = 1.05; for (const [m, v] of [[1, .16], [1.497, .09], [2.02, .07]]) { const o = C.createOscillator(), a = C.createBiquadFilter(), g = C.createGain(), q = C.createOscillator(), w = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(260 * m, t); o.frequency.exponentialRampToValueAtTime(640 * m, t + .16); o.frequency.linearRampToValueAtTime(560 * m, t + .62); o.frequency.exponentialRampToValueAtTime(230 * m, t + d); q.frequency.value = 27; w.gain.value = 38 * m; q.connect(w); w.connect(o.frequency); a.type = 'bandpass'; a.frequency.value = 1300; a.Q.value = .7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k * 1.9, t + .06); g.gain.setValueAtTime(v * k * 1.6, t + .6); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a); a.connect(g); g.connect(U_); o.start(t); q.start(t); o.stop(t + d + .05); q.stop(t + d + .05) } soffio('bandpass', 1500, .8, 0, .9, .16 * k) }
/** un birillo di legno che salta */
export const birillo = () => { if (C) { const f = 62 + Math.random() * 9; suona(f, 0, .11, .5, 'triangle', -3); suona(f + 12.4, 0, .05, .3, 'sine'); soffio('bandpass', 1900 + Math.random() * 900, 2.2, 0, .05, .7) } }
/** lo sparo del cannone */
export function sparo() { if (!C) return; suona(28, 0, 1.9, .9, 'sine', -12); suona(40, 0, .55, .7, 'triangle', -19); soffio('lowpass', 520, .6, 0, 1.9, 1.3); soffio('lowpass', 2400, .6, 0, .5, 1.1); soffio('highpass', 2200, .5, 0, .16, .8); soffio('bandpass', 620, .7, .12, 2.6, .5) }
/** fuoco d'artificio, piu' debole se lontano */
export const petardo = (k = 1) => { if (C) { const r = Math.random() * .05; soffio('lowpass', 900 + Math.random() * 500, .7, r, .5, .85 * k); suona(36 + Math.random() * 6, r, .4, .35 * k, 'sine', -12); for (let i = 0; i < 7; i++) soffio('highpass', 3200, .8, r + .18 + Math.random() * .6, .03, .14 * k) } }
/** le luci che si spengono, o si riaccendono, di colpo */
export const scatta = su => { if (C) { soffio('lowpass', 1300, 1, 0, .08, .8); suona(su ? 45 : 33, 0, su ? .5 : .9, .4, 'triangle', su ? 7 : -9); soffio('bandpass', su ? 2600 : 420, .8, .02, su ? .5 : .9, .3) } }
export const botta = f => { if (C) { suona(34, 0, .25, Math.min(.35, f * .06), 'sine', -9); soffio('lowpass', 1400, .8, 0, .22, Math.min(.4, f * .07)) } }
export function fanfara() { if (!C) return; [[60, 0, .18], [60, .2, .1], [60, .32, .1], [65, .44, .3], [69, .76, .3], [72, 1.08, .3], [69, 1.4, .16], [72, 1.58, 1.4]].forEach(([m, t, d]) => { for (const [k, v, y] of [[0, .13, 'sawtooth'], [-12, .1, 'sawtooth'], [7, .035, 'triangle'], [4, .05, 'triangle']]) suona(m + k, t, d + .22, v, y) }) }
export function muto(m) { acceso = !m; if (C) U_.gain.setTargetAtTime(m ? 0 : .8, C.currentTime, .05) }
export const pausa = p => C && (p ? C.suspend() : C.resume())
