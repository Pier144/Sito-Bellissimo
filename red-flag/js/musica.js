// Musica a strati, tutta sintetizzata: batteria, poi basso, chitarra, trombe e infine la festa.
// Cadenza andalusa (La minore, Sol, Fa, Mi) a 124 battute, otto battute che si ripetono.
export const BPM = 124, SEDICESIMO = 60 / BPM / 4, BATTUTE = 8
const RAD = [45, 43, 41, 40], ACC = [[57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 65], [52, 56, 59, 64]]
const TROMBE = [[[0, 3, 76, 72], [4, 2, 76, 72], [6, 2, 77, 74], [8, 6, 81, 76]], [[0, 3, 79, 74], [4, 2, 79, 74], [6, 2, 77, 74], [8, 6, 74, 71]], [[0, 3, 77, 72], [4, 2, 77, 72], [6, 2, 76, 72], [8, 6, 81, 77]], [[0, 2, 80, 76], [2, 2, 77, 74], [4, 2, 76, 71], [6, 2, 74, 71], [8, 6, 76, 71]],
  [[0, 2, 81, 76], [2, 2, 83, 79], [4, 4, 84, 81], [8, 2, 83, 79], [10, 2, 81, 76], [12, 4, 84, 81]], [[0, 4, 83, 79], [4, 2, 81, 77], [6, 2, 79, 74], [8, 8, 83, 79]], [[0, 4, 81, 77], [4, 2, 79, 76], [6, 2, 77, 74], [8, 8, 81, 77]], [[0, 2, 80, 76], [2, 2, 81, 77], [4, 4, 80, 76], [8, 8, 76, 71]]]
const hz = m => 440 * 2 ** ((m - 69) / 12)

export function creaMusica(C, uscita) {
  const sr = C.sampleRate, filtro = C.createBiquadFilter(), volume = C.createGain(), strati = Array.from({ length: 5 }, () => { const g = C.createGain(); g.gain.value = 0; g.connect(filtro); return g }); filtro.type = 'lowpass'; filtro.frequency.value = 18000; volume.gain.value = 0; filtro.connect(volume); volume.connect(uscita)
  const onda = (dura, f) => { const n = Math.round(sr * dura), b = C.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i / sr, i) * Math.min(1, (n - i) / 200); return b }, bianco = () => Math.random() * 2 - 1
  let ph = 0, h1 = 0, h2 = 0; const S = {
    cassa: onda(.34, t => { ph += 6.2832 * (46 + 130 * Math.exp(-t * 34)) / sr; return Math.sin(ph) * Math.exp(-t * 9) + bianco() * .22 * Math.exp(-t * 320) }),
    mani: onda(.22, t => { const w = bianco(), y = w - h1; h1 = w; h2 = h2 * .55 + y * .45; return h2 * 1.5 * (Math.exp(-t * 20) * .75 + (t < .012 || (t > .018 && t < .028) ? .8 : 0)) }),
    piatto: onda(.06, t => { const w = bianco(), y = w - h1; h1 = w; return y * .5 * Math.exp(-t * 85) }), scossa: onda(.09, t => { const w = bianco(), y = w - h1; h1 = w; return y * .38 * Math.sin(Math.min(1, t / .09) * Math.PI) }),
    tom: onda(.3, t => { ph += 6.2832 * (88 + 70 * Math.exp(-t * 18)) / sr; return Math.sin(ph) * Math.exp(-t * 11) }) }
  // corda pizzicata alla Karplus, una registrazione per nota
  const corde = {}; for (const m of new Set(ACC.flat())) { const n = Math.round(sr / hz(m)), l = Float32Array.from({ length: n }, bianco); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) l[i] = (l[i] + l[(i + 1) % n]) / 2; let i = 0; corde[m] = onda(.75, t => { const v = l[i], j = (i + 1) % n; l[i] = (v * .52 + l[j] * .48) * .992; i = j; return v * 1.5 * Math.exp(-t * 2.4) }) }
  const colpo = (b, g, t, v, r = 1) => { const s = C.createBufferSource(), k = C.createGain(); s.buffer = b; s.playbackRate.value = r; k.gain.value = v; s.connect(k); k.connect(g); s.start(t) }
  const nota = (tipo, m, g, t, d, v, att, taglio, vibra) => { const o = C.createOscillator(), k = C.createGain(), f = C.createBiquadFilter(); o.type = tipo; o.frequency.setValueAtTime(hz(m), t); if (vibra) { o.frequency.setValueAtTime(hz(m) * .975, t); o.frequency.linearRampToValueAtTime(hz(m), t + .05); if (d > .4) for (let q = .22, z = 1; q < d; q += .085, z = -z) o.frequency.linearRampToValueAtTime(hz(m) * (1 + .007 * z), t + q) } f.type = 'lowpass'; f.frequency.setValueAtTime(taglio, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, taglio * .45), t + d); k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(v, t + att); k.gain.setValueAtTime(v, t + Math.max(att, d - .05)); k.gain.linearRampToValueAtTime(0, t + d); o.connect(f); f.connect(k); k.connect(g); o.start(t); o.stop(t + d + .02) }
  function passo(n, t) {
    const b = Math.floor(n / 16) % BATTUTE, s = n % 16, a = b % 4, [G0, G1, G2, G3, G4] = strati, fine = b === 7 && s >= 12
    if (s % 4 === 0) colpo(S.cassa, G0, t, .72); if (a === 3 && s === 14) colpo(S.cassa, G0, t, .5); if (s === 4 || s === 12) colpo(S.mani, G0, t, .5); colpo(S.piatto, G0, t, s % 4 === 2 ? .42 : .13 + (s % 2 ? 0 : .06)); if (fine) colpo(S.tom, G0, t, .6, [1.5, 1.25, 1, .8][s - 12])
    if (s % 4 !== 1) nota('sawtooth', RAD[a] - 12 + (s === 7 || s === 15 ? 12 : 0), G1, t, SEDICESIMO * (s % 4 === 0 ? 1.7 : .85), s % 4 === 0 ? .27 : .19, .006, s % 4 === 0 ? 900 : 560); if (s % 8 === 0) nota('sine', RAD[a] - 12, G1, t, SEDICESIMO * 6, .22, .01, 400)
    const g = { 0: .54, 3: .36, 6: .47, 10: .40, 12: .50, 14: .30 }[s]; if (g) ACC[a].forEach((m, i) => colpo(corde[m], G2, t + (s % 4 ? 3 - i : i) * .011, g))
    for (const [q, d, m, k] of TROMBE[b]) if (q === s) for (const [z, v] of [[m, .165], [k, .12]]) { nota('sawtooth', z, G3, t, d * SEDICESIMO * .94, v, .022, 3400, true); nota('square', z, G3, t, d * SEDICESIMO * .94, v * .28, .022, 2200, true) }
    nota('square', ACC[a][[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + 24, G4, t, SEDICESIMO * .7, .05, .004, 4200); colpo(S.scossa, G4, t, s % 4 === 0 ? .5 : .26); if (s === 10 || s === 7) colpo(S.mani, G4, t, .3, 1.25); for (const [q, d, m] of TROMBE[b]) if (q === s) nota('sine', m + 12, G4, t, d * SEDICESIMO * .94, .085, .03, 6000, true)
  }
  let n = 0, quando = 0, attiva = false, timer
  const M = {
    /** mette in coda le note dei prossimi attimi */
    accoda(oltre = .22) { while (attiva && quando < C.currentTime + oltre) { if (quando < C.currentTime - .3) { quando = C.currentTime + .03 } passo(n++, quando); quando += SEDICESIMO } },
    via(vol = .5) { n = 0; quando = C.currentTime + .04; attiva = true; M.livello(0, true); volume.gain.cancelScheduledValues(C.currentTime); volume.gain.setTargetAtTime(vol, C.currentTime, .05); clearInterval(timer); timer = setInterval(() => M.accoda(), 45); M.accoda() },
    /** quanti strumenti suonano oltre alla batteria, da 0 a 4 */
    livello(k, subito) { strati.forEach((g, i) => { g.gain.cancelScheduledValues(C.currentTime); g.gain.setTargetAtTime(i <= k ? 1 : 0, C.currentTime + (subito ? 0 : .25), subito ? .01 : .12) }) },
    ovatta(k) { filtro.frequency.setTargetAtTime(500 * 36 ** Math.min(1, Math.max(0, k)), C.currentTime, .04) },
    volume(v, c = .15) { volume.gain.setTargetAtTime(v, C.currentTime, c) }, ferma() { attiva = false; clearInterval(timer); M.volume(0, .08) }
  }
  return M
}
