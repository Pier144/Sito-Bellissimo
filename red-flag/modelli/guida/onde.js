// Laboratorio dei suoni: ogni funzione calcola una forma d'onda intera, senza Web Audio, cosi' si puo' misurare con node.
// Un colpo e' fatto di strati, come nelle registrazioni vere: schiocco (l'onda d'urto), corpo, sotto, meccanica. La coda la mette lo spazio attorno (sala).
const TAU = 6.283185307, stringi = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
export function dado(seme) { let s = (Math.imul(seme + 1, 48271) & 0x7fffffff) || 1; return () => (s = Math.imul(s, 48271) & 0x7fffffff) / 0x7fffffff }
const vuota = (sr, t) => new Float32Array(Math.ceil(sr * t))
/** Aggiunge a `d` un rumore filtrato: passabasso (o passaalto con alto) a due poli, taglio che scivola da f0 a f1, inviluppo attacco e caduta. */
function soffio(d, sr, caso, { da = 0, dura, f0, f1 = f0, vol = 1, attacco = .0005, cade, alto = 0, q = .7 }) {
  const i0 = Math.round(da * sr), n = Math.min(d.length - i0, Math.round(dura * sr)); let a = 0, b = 0; cade ??= dura / 5; for (let i = 0; i < n; i++) { const t = i / sr; if (i % 16 === 0) { const f = f0 * (f1 / f0) ** stringi(t / dura); this_g = Math.tan(Math.PI * Math.min(f, sr * .45) / sr) } const g = this_g, k = 1 / q, h = 1 / (1 + g * (g + k)), x = caso() * 2 - 1, v = h * (a + g * (x - b)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; const y = alto === 2 ? v * k : alto ? x - k * v - w : w; d[i0 + i] += y * vol * Math.min(1, t / attacco) * Math.exp(-t / cade) * Math.min(1, (n - i) / (sr * .01)) }
}
let this_g = .1
function seno(d, sr, { da = 0, dura, f0, f1 = f0, curva = .35, vol = 1, attacco = .002, cade, fase = 0 }) { const i0 = Math.round(da * sr), n = Math.min(d.length - i0, Math.round(dura * sr)); let p = fase; cade ??= dura / 4; for (let i = 0; i < n; i++) { const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / (dura * curva)); p += f / sr; d[i0 + i] += Math.sin(p * TAU) * vol * Math.min(1, t / attacco) * Math.exp(-t / cade) * Math.min(1, (n - i) / (sr * .008)) } }
/** Onda d'urto di Friedlander: salto istantaneo di pressione, caduta, breve depressione. T e' la durata della fase positiva. */
function urto(d, sr, da, T, vol, b = 1.1) { const i0 = Math.round(da * sr), n = Math.min(d.length - i0, Math.round(T * sr * 7)); for (let i = 0; i < n; i++) { const t = i / sr / T; d[i0 + i] += vol * (1 - t) * Math.exp(-b * t) * Math.min(1, i / 2) } }
/** Corpo rigido percosso: somma di modi smorzati. modi = [[rapporto, ampiezza, durata], ...] */
function modi(d, sr, da, f, L, vol, caso, sparge = .012) { const i0 = Math.round(da * sr); for (const [r, a, t60] of L) { const w = TAU * f * r * (1 + (caso() - .5) * 2 * sparge) / sr, n = Math.min(d.length - i0, Math.round(t60 * sr * 1.2)); if (w > 2.8) continue; const dc = Math.exp(-6.9 / (t60 * sr)); let e = a * vol, p = 0; for (let i = 0; i < n; i++) { d[i0 + i] += Math.sin(p) * e * Math.min(1, i / 6); p += w; e *= dc } } }
const FERRO = [[1, 1, .10], [2.76, .7, .07], [5.40, .45, .045], [8.93, .30, .03], [13.3, .15, .02]], LASTRA = [[1, 1, 1.5], [1.51, .55, 1.1], [2.31, .8, 1.1], [3.87, .5, .8], [5.63, .34, .5], [8.2, .2, .28]], OTTONE = [[1, 1, .16], [2.83, .5, .10], [5.42, .28, .07]]
/** Colpo metallico secco: otturatore, fermo, leva. */
function clac(d, sr, caso, da, f, vol, corpo = .5) { modi(d, sr, da, f * (.95 + .1 * caso()), FERRO, vol * .30, caso, .03); soffio(d, sr, caso, { da, dura: .05, f0: 5200, f1: 1600, cade: .007, vol: vol * .55 }); if (corpo) seno(d, sr, { da, dura: .09, f0: f * .42, f1: f * .16, cade: .022, vol: vol * corpo }) }
/** Satura, toglie la continua e porta il picco a `picco`. */
/** magro: quanto si toglie sotto i 170 Hz prima di saturare. Le armoniche che nascono fanno sentire il peso anche sugli altoparlanti piccoli. */
function chiudi(d, sr, spinta, picco, passa = 24, magro = 0) { if (magro) { const q = 1 - Math.exp(-TAU * 170 / sr); let l = 0, l2 = 0; for (let i = 0; i < d.length; i++) { l += (d[i] - l) * q; l2 += (l - l2) * q; d[i] -= magro * l2 } } const a = Math.exp(-TAU * passa / sr); let x = 0, y = 0, m = 0; for (let i = 0; i < d.length; i++) { const s = Math.tanh(d[i] * spinta); y = a * (y + s - x); x = s; d[i] = y; m = Math.max(m, Math.abs(y)) } const k = picco / (m || 1); for (let i = 0; i < d.length; i++) d[i] *= k; return d }

// ------------------------------------------------------------------ armi
/** Cannone. tono 1 e' un 30 mm, sotto e' piu' grosso: l'onda d'urto dura di piu', il corpo scende e si allunga. */
export function cannone(sr, tono, seme) {
  const c = dado(seme), v = .95 + .1 * c(), g = 1 / tono, D = vuota(sr, Math.min(3.2, .75 * g ** 1.6 + .25)); urto(D, sr, 0, .0020 * g ** 1.5, 2.6); urto(D, sr, .0016 * g + .001 * c(), .0034 * g ** 1.5, -1.0); soffio(D, sr, c, { dura: .06, f0: 9000, f1: 3000, cade: .009 * g, vol: 1.5, alto: 1 })
  soffio(D, sr, c, { da: .001, dura: .42 * g, f0: 5600 * tono ** .5 * v, f1: 420 * tono, cade: .060 * g ** 1.1, vol: 4.6, attacco: .0015 }); soffio(D, sr, c, { da: .012, dura: .7 * g ** 1.4, f0: 620 * tono * v, f1: 90, cade: .15 * g ** 1.35, vol: 2.6, attacco: .012 }); seno(D, sr, { da: .001, dura: .42 * g, f0: 150 * tono * v, f1: 34 + 8 * tono, cade: .085 * g ** 1.3, vol: 1.5 }); if (tono < .8) seno(D, sr, { da: .012, dura: 1.0, f0: 54, f1: 25, cade: .30, vol: 1.1, attacco: .02 })
  // massa che rincula e torna in batteria
  if (tono >= .8) { clac(D, sr, c, .045 + .01 * c(), 620 * v, .34, .4); clac(D, sr, c, .105 + .012 * c(), 880 * v, .24, .2) } else { clac(D, sr, c, .20, 210 * v, .28, 1); clac(D, sr, c, .62 + .03 * c(), 160 * v, .34, 1.1) } return chiudi(D, sr, 1.7, .97, 30, tono < .8 ? .66 : .62)
}
export function mitraglia(sr, tono, seme) { const c = dado(seme), v = .94 + .12 * c(), D = vuota(sr, .30); urto(D, sr, 0, .00085 / tono, 2.2); soffio(D, sr, c, { dura: .05, f0: 7000, f1: 3000, cade: .006, vol: 1.3, alto: 1 }); soffio(D, sr, c, { da: .0005, dura: .15, f0: 5200 * v, f1: 420, cade: .022, vol: 2.4 }); soffio(D, sr, c, { da: .004, dura: .2, f0: 900 * v, f1: 200, cade: .040, vol: 1.3 }); seno(D, sr, { dura: .10, f0: 230 * tono * v, f1: 70, cade: .022, vol: .9 }); clac(D, sr, c, .022 + .004 * c(), 1500 * v, .34, 0); clac(D, sr, c, .047 + .004 * c(), 2100 * v, .22, 0); return chiudi(D, sr, 1.1, .92, 45) }
export function scoppio(sr, k, seme) {
  const c = dado(seme), D = vuota(sr, 1.6 + 1.1 * k); urto(D, sr, 0, .006 + .006 * k, 2.4); soffio(D, sr, c, { dura: .6, f0: 7500, f1: 420, cade: .10, vol: 4.4 }); soffio(D, sr, c, { da: .015, dura: 1.3 + .9 * k, f0: 1500, f1: 90, cade: .26 + .20 * k, vol: 3.6, attacco: .02 }); seno(D, sr, { dura: 1.1, f0: 95, f1: 24, cade: .26 + .1 * k, vol: 1.7 }); soffio(D, sr, c, { da: .10, dura: 1.2 + k, f0: 260, f1: 70, cade: .5, vol: 1.6, attacco: .15 })
  for (let i = 0, n = 14 + 16 * k; i < n; i++) { const t = .12 + c() ** 1.6 * (1.1 + .9 * k); soffio(D, sr, c, { da: t, dura: .05, f0: 900 + 3200 * c(), cade: .004 + .010 * c(), vol: (.5 + .5 * c()) * Math.exp(-t * 1.6), alto: 2, q: 3 }) } return chiudi(D, sr, 1.7, .97, 30, .68)
}
export function impatto(sr, cosa, seme) {
  const c = dado(seme), D = vuota(sr, cosa === 'acciaio' ? .8 : .5), v = .85 + .3 * c()
  if (cosa === 'terra') { soffio(D, sr, c, { dura: .2, f0: 1500 * v, f1: 180, cade: .032, vol: 2 }); seno(D, sr, { dura: .14, f0: 130 * v, f1: 48, cade: .035, vol: 1 }); for (let i = 0; i < 9; i++) soffio(D, sr, c, { da: .04 + .3 * c(), dura: .02, f0: 1200 + 1800 * c(), cade: .003, vol: .35, alto: 2, q: 2 }) }
  if (cosa === 'pietra') { soffio(D, sr, c, { dura: .1, f0: 7000, f1: 1800, cade: .010, vol: 2, alto: 2, q: .8 }); modi(D, sr, 0, 1450 * v, [[1, .6, .05], [1.7, .5, .04], [2.9, .4, .03]], 1, c, .05); for (let i = 0; i < 12; i++) soffio(D, sr, c, { da: .02 + .35 * c() ** 1.4, dura: .02, f0: 2600 + 3800 * c(), cade: .0025, vol: .5, alto: 2, q: 3 }) }
  if (cosa === 'legno') { modi(D, sr, 0, 310 * v, [[1, 1, .07], [2.1, .7, .05], [3.6, .5, .035], [5.9, .35, .02]], 1.2, c, .04); for (let i = 0; i < 7; i++) soffio(D, sr, c, { da: .004 + .09 * c(), dura: .03, f0: 900 + 2200 * c(), cade: .004, vol: 1.1, alto: 2, q: 2.5 }) }
  if (cosa === 'acciaio') { modi(D, sr, 0, 640 * v, [[1, .8, .5], [1.58, .6, .4], [2.74, .7, .3], [4.31, .45, .2], [6.8, .3, .12]], .8, c, .03); soffio(D, sr, c, { dura: .06, f0: 8000, f1: 2500, cade: .006, vol: 1.8, alto: 1 }) } return chiudi(D, sr, 1.2, .9, 45, cosa === 'terra' ? .6 : 0)
}
export function gong(sr, seme) { const c = dado(seme), D = vuota(sr, 1.9), f = 196 + 26 * c(); modi(D, sr, 0, f, LASTRA, .55, c, .006); modi(D, sr, 0, f * 1.006, LASTRA.slice(0, 4), .30, c, .004); soffio(D, sr, c, { dura: .05, f0: 6000, f1: 2000, cade: .005, vol: 1.2 }); return chiudi(D, sr, 1, .9, 60) }
export function bossolo(sr, grosso, seme) { const c = dado(seme), D = vuota(sr, grosso ? .75 : .45), f = (grosso ? 1750 : 3300) * (.92 + .16 * c()); let t = 0, a = 1; for (let i = 0; i < 4; i++) { modi(D, sr, t, f * (1 + .02 * i), OTTONE, .5 * a, c, .02); soffio(D, sr, c, { da: t, dura: .01, f0: 7000, cade: .0015, vol: .4 * a, alto: 1 }); t += (grosso ? .15 : .085) * a ** .6 * (.8 + .4 * c()); a *= .5 } return chiudi(D, sr, 1, .8, 200) }
/** Razzo che lascia il tubo: colpo secco dell'accensione, poi il getto che si allontana e scende di tono. */
export function razzo(sr, seme) { const c = dado(seme), D = vuota(sr, 2.3), v = .92 + .16 * c(); urto(D, sr, 0, .005, 1.8); seno(D, sr, { dura: .5, f0: 120 * v, f1: 42, cade: .12, vol: 1.6 }); soffio(D, sr, c, { dura: .35, f0: 5200 * v, f1: 900, cade: .07, vol: 3.2 }); soffio(D, sr, c, { da: .02, dura: 2.2, f0: 3000 * v, f1: 420, cade: .52, vol: 2.3, attacco: .05 }); soffio(D, sr, c, { da: .02, dura: 2.0, f0: 900 * v, f1: 240, cade: .60, vol: 1.6, attacco: .03, alto: 2, q: 1.4 }); return chiudi(D, sr, 1.3, .95, 34, .5) }
export function fumogeno(sr, seme) { const c = dado(seme), D = vuota(sr, .5); urto(D, sr, 0, .004, 1.4); seno(D, sr, { dura: .16, f0: 250, f1: 80, cade: .04, vol: 1.4 }); soffio(D, sr, c, { dura: .3, f0: 2400, f1: 260, cade: .05, vol: 1.7 }); soffio(D, sr, c, { da: .03, dura: .42, f0: 3800, f1: 1600, cade: .13, vol: .5, alto: 2, q: .8 }); return chiudi(D, sr, 1.1, .92, 40) }
export function sbuffo(sr, seme) { const c = dado(seme), D = vuota(sr, 2.6); urto(D, sr, 0, .003, 1); soffio(D, sr, c, { dura: .3, f0: 2600, f1: 300, cade: .05, vol: 1.6 }); soffio(D, sr, c, { da: .04, dura: 2.5, f0: 5200, f1: 1900, cade: .75, vol: .55, attacco: .12, alto: 2, q: .6 }); return chiudi(D, sr, 1, .9, 60) }
/** Cambio nastro: coperchio, nastro che scorre, coperchio, due corse dell'otturatore. */
export function ricarica(sr, t, seme) { const c = dado(seme), D = vuota(sr, t + .15); clac(D, sr, c, .02, 720, .7, .6); clac(D, sr, c, .16, 420, .5, .8); const n = Math.round((t - 1.6) / .062); for (let i = 0; i < n; i++) clac(D, sr, c, .55 + i * .062 + .012 * c(), 1700 + 700 * c() + 300 * (i % 2), .13 + .12 * c(), 0); soffio(D, sr, c, { da: .5, dura: t - 1.5, f0: 1900, cade: 99, vol: .10, attacco: .1, alto: 2, q: 1.2 }); clac(D, sr, c, t - .80, 380, .95, 1); clac(D, sr, c, t - .30, 900, .8, .5); clac(D, sr, c, t - .17, 560, 1.1, .9); return chiudi(D, sr, 1.2, .8, 50) }
/** Caricatore automatico di un pezzo grosso: sfiato, giostra elettrica, calcatoio, chiusura del cuneo. */
export function otturatore(sr, t, seme) {
  const c = dado(seme), D = vuota(sr, t + .5); soffio(D, sr, c, { da: .35, dura: .8, f0: 3400, f1: 1500, cade: .22, vol: .55, attacco: .02, alto: 2, q: .7 }); clac(D, sr, c, .42, 170, 1.1, 1.4); let p = 0, q = 0; const a = Math.round(.75 * sr), b = Math.round((t - .95) * sr); for (let i = a; i < b; i++) { const x = (i - a) / (b - a), g = Math.min(1, x * 7, (1 - x) * 7), f = 64 + 120 * g; p += f / sr; q += f * 7.3 / sr; D[i] += ((p % 1 * 2 - 1) * .10 + Math.sin(q * TAU) * .055 + (c() - .5) * .10) * g }
  for (let i = 0; i < 6; i++) clac(D, sr, c, .75 + (t - 1.8) * (i + .5) / 6, 340 + 80 * c(), .22, .5); soffio(D, sr, c, { da: t - .80, dura: .30, f0: 700, f1: 1500, cade: 9, vol: .35, attacco: .05, alto: 2, q: 1 }); clac(D, sr, c, t - .50, 230, .9, 1.2); clac(D, sr, c, t - .16, 130, 1.5, 1.7); modi(D, sr, t - .16, 310, [[1, .5, .5], [2.4, .3, .35], [3.9, .2, .2]], .4, c); return chiudi(D, sr, 1.2, .85, 28)
}
export function scatto(sr, f, seme) { const c = dado(seme), D = vuota(sr, .12); clac(D, sr, c, 0, f, .8, .3); clac(D, sr, c, .028, f * 1.35, .4, 0); return chiudi(D, sr, 1, .6, 80) }
export function albero(sr, seme) { const c = dado(seme), D = vuota(sr, 1.7); for (let i = 0; i < 26; i++) { const t = .9 * (i / 26) ** 1.5 + .03 * c(); modi(D, sr, t, 230 + 700 * c(), [[1, 1, .05], [2.3, .6, .03], [4.1, .4, .02]], .5 + .5 * c(), c, .05); soffio(D, sr, c, { da: t, dura: .03, f0: 1500 + 2500 * c(), cade: .004, vol: .8, alto: 2, q: 2 }) } soffio(D, sr, c, { da: .5, dura: 1.2, f0: 2600, f1: 4200, cade: .5, vol: .5, attacco: .5, alto: 2, q: .6 }); return chiudi(D, sr, 1, .85, 60) }
export function tonfo(sr, seme) { const c = dado(seme), D = vuota(sr, 1.); seno(D, sr, { dura: .5, f0: 82, f1: 30, cade: .13, vol: 1.6 }); soffio(D, sr, c, { dura: .8, f0: 900, f1: 90, cade: .12, vol: 2.2 }); soffio(D, sr, c, { da: .05, dura: .9, f0: 3800, f1: 1800, cade: .2, vol: .4, attacco: .05, alto: 2, q: .6 }); return chiudi(D, sr, 1.5, .92, 32, .66) }

// ------------------------------------------------------------------ veicolo
/** Colpo della scocca: lamiera e telaio, piu' cupo se il mezzo e' pesante. */
export function botta(sr, peso, seme) { const c = dado(seme), D = vuota(sr, .75), f = 210 / (.6 + .7 * peso); seno(D, sr, { dura: .35, f0: 120 / (.7 + .4 * peso), f1: 34, cade: .07, vol: 1.7 }); soffio(D, sr, c, { dura: .3, f0: 3600, f1: 420, cade: .050, vol: 4.2 }); modi(D, sr, .001, f, [[1, .8, .28], [1.83, .6, .22], [2.67, .5, .16], [4.2, .35, .10], [6.1, .2, .07]], 1.5, c, .05); for (let i = 0; i < 5; i++) clac(D, sr, c, .03 + .22 * c(), 900 + 1500 * c(), .10, 0); return chiudi(D, sr, 1.6, .95, 34, .72) }
/** Sospensione che arriva in fondo o si distende di colpo. */
export function molla(sr, peso, seme) { const c = dado(seme), D = vuota(sr, .30); seno(D, sr, { dura: .2, f0: 95 / (.7 + .3 * peso), f1: 42, cade: .045, vol: 1.5 }); soffio(D, sr, c, { dura: .14, f0: 2200, f1: 420, cade: .024, vol: 3.4 }); clac(D, sr, c, .010, 420 / (.7 + .3 * peso), .20, 0); return chiudi(D, sr, 1.6, .9, 38, .72) }
/** Freni ad aria che scaricano: solo sui mezzi pesanti con le gomme. */
export function sfiato(sr, seme) { const c = dado(seme), D = vuota(sr, .95); clac(D, sr, c, 0, 700, .4, .2); soffio(D, sr, c, { da: .008, dura: .85, f0: 6800, f1: 2600, cade: .20, vol: 1.5, attacco: .008, alto: 2, q: .55 }); return chiudi(D, sr, 1, .8, 120) }
/** Un sassolino contro il fondo. */
export function sasso(sr, seme) { const c = dado(seme), D = vuota(sr, .10); modi(D, sr, 0, 900 + 2200 * c(), [[1, 1, .03], [2.3, .6, .02], [4.1, .3, .012]], 1, c, .05); return chiudi(D, sr, 1, .7, 150) }
/** Nastro dei cingoli a una velocita' data (m/s), senza giunta: maglie che battono, denti della motrice, piastre che tintinnano. */
export function cingolo(sr, v, passo, seme) {
  const c = dado(seme), N = v < 4 ? 33 : v < 10 ? 66 : 132, n = Math.round(N * passo / v * sr), D = new Float32Array(n), colpo = new Float32Array(Math.round(sr * .16)); for (let i = 0; i < N * 2; i++) {
    colpo.fill(0); const lato = i & 1, dente = (i >> 1) % 11 === 0, f = (dente ? 260 : 390) * (.85 + .3 * c()) * (lato ? 1.07 : 1), a = (.35 + .65 * c() ** 2) * (dente ? 1.5 : 1); modi(colpo, sr, 0, f, [[1, 1, .05], [2.35, .7, .045], [4.1, .55, .035], [6.7, .32, .022]], .55 * a, c, .03); soffio(colpo, sr, c, { dura: .05, f0: 3600, f1: 900, cade: .006, vol: .7 * a }); seno(colpo, sr, { dura: .08, f0: 120, f1: 60, cade: .016, vol: .55 * a })
    const da = Math.round((((i >> 1) + (lato ? .47 : 0) + (c() - .5) * .16) * passo / v) * sr); for (let k = 0; k < colpo.length; k++) D[((da + k) % n + n) % n] += colpo[k]
  } let e = 0; for (let i = 0; i < n; i++) { D[i] = Math.tanh(D[i] * .8); e += D[i] * D[i] } const k = .22 / Math.sqrt(e / n); for (let i = 0; i < n; i++) D[i] = stringi(D[i] * k, -1, 1); return D
}
/** Grilli in coro: otto insetti con canto e pause propri, senza giunta. */
export function grilli(sr) { const n = Math.round(sr * 7), D = new Float32Array(n), c = dado(5); for (let k = 0; k < 8; k++) { const f = 3700 + 1100 * c(), giro = 7 / Math.round(7 / (.55 + .5 * c())), v = .05 + .10 * c() ** 2, f0 = c(); for (let i = 0; i < n; i++) { const t = i / sr, q = (t / giro + f0) % 1; if (q > .55) continue; const a = Math.sin(Math.PI * q / .55), u = Math.max(0, Math.sin(TAU * Math.round(31 * giro) / giro * t)); D[i] += Math.sin(TAU * Math.round(f * 7) / 7 * t) * a * u * u * v } } return D }
export const PASSI_CINGOLO = [2.2, 6.2, 16]

// ------------------------------------------------------------------ spazi
/** Risposta dello spazio, stereo. eco: [[metri, forza], ...] pareti lontane; coda in secondi; aria: quanto le alte si perdono con la distanza. */
export const SPAZI = {
  valle: { eco: [[95, .30], [240, .34], [410, .26], [690, .18]], coda: 2.0, forza: .50, aria: 1 }, altopiano: { eco: [[130, .42], [215, .38], [380, .40], [610, .28], [900, .18]], coda: 2.7, forza: .62, aria: .8 },
  vulcano: { eco: [[70, .34], [160, .30], [330, .22]], coda: 1.5, forza: .45, aria: 1.1 }, neve: { eco: [[260, .20], [540, .18]], coda: 1.2, forza: .26, aria: 2.0 },
  cabina: { modi: [92, 141, 188, 263], coda: .16, forza: .8, aria: 0 }, capsula: { modi: [68, 117, 171, 248, 391], coda: .30, forza: 1, aria: 0, ferro: 1 },
}
export function sala(sr, nome) {
  const S = SPAZI[nome] || SPAZI.valle, dentro = !!S.modi, n = Math.round(sr * (dentro ? S.coda * 2.2 : S.coda * 1.15 + 1)), L = [new Float32Array(n), new Float32Array(n)]
  L.forEach((D, lato) => {
    const c = dado(91 + lato * 7 + nome.length)
    if (dentro) { let l = 0; for (let i = 0; i < n; i++) { const t = i / sr; l += ((c() * 2 - 1) - l) * (.35 + .5 * Math.exp(-t * 30)); D[i] = l * Math.exp(-6.9 * t / S.coda) * Math.min(1, t / .002) } for (const f of S.modi) seno(D, sr, { dura: S.coda * 1.6, f0: f * (1 + .01 * lato), cade: S.coda * .35, vol: .10 }); if (S.ferro) modi(D, sr, 0, 520 + 30 * lato, [[1, .08, .25], [2.1, .06, .2], [3.4, .04, .15]], 1, c) }
    else {
      for (const [m, f] of S.eco) { const t = 2 * m / 343 * (1 + (lato ? 1 : -1) * .012 * (c() - .2)); if (t < n / sr - .3) soffio(D, sr, c, { da: t, dura: .30, f0: Math.max(500, 6500 * Math.exp(-m / 420 * S.aria)), f1: Math.max(260, 2200 * Math.exp(-m / 420 * S.aria)), cade: .045 + m / 9000, vol: f, attacco: .004 + m / 30000 }) }
      let l = 0, h = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = stringi(.45 * Math.exp(-t * 1.5 * S.aria) + .02, .01, .9); l += ((c() * 2 - 1) - l) * k; h += (l - h) * .004; D[i] += (l - h) * .16 * Math.exp(-6.9 * t / S.coda) * Math.min(1, t / .05) }
    }
  }); let e = 0; for (const D of L) for (const x of D) e += x * x; const k = S.forza / Math.sqrt(e / 2); for (const D of L) for (let i = 0; i < n; i++) D[i] *= k * Math.min(1, (n - i) / (sr * .05)); return L
}

// ------------------------------------------------------------------ interfaccia del sito
/** Una sola famiglia di suoni: legno e metallo smorzati, note della stessa scala (re, fa, sol, la, do). Brevi e piani. */
const NOTA = i => 293.66 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17, 19][i] / 12)
function tasto(D, sr, c, da, i, vol, lungo = .10) { const f = NOTA(i); modi(D, sr, da, f, [[1, 1, lungo], [2.0, .22, lungo * .6], [3.93, .20, lungo * .35], [9.2, .07, lungo * .15]], vol, c, .002); soffio(D, sr, c, { da, dura: .012, f0: 3800, cade: .0016, vol: vol * .5, alto: 2, q: .9 }) }
export const INTERFACCIA = {
  passa: (D, sr, c) => tasto(D, sr, c, 0, 5, .5, .035), tocca: (D, sr, c) => tasto(D, sr, c, 0, 3, .9, .08), accende: (D, sr, c) => { tasto(D, sr, c, 0, 2, .7, .07); tasto(D, sr, c, .055, 4, .9, .11) }, spegne: (D, sr, c) => { tasto(D, sr, c, 0, 4, .7, .07); tasto(D, sr, c, .055, 2, .8, .10) },
  corre: (D, sr, c) => tasto(D, sr, c, 0, 7, .5, .022), scatta: (D, sr, c) => { soffio(D, sr, c, { dura: .16, f0: 700, f1: 2600, cade: .06, vol: .5, attacco: .03, alto: 2, q: .8 }); tasto(D, sr, c, .035, 1, .5, .09) },
  apre: (D, sr, c) => { soffio(D, sr, c, { dura: .42, f0: 240, f1: 2400, cade: .22, vol: .8, attacco: .16, alto: 2, q: .7 }); tasto(D, sr, c, .02, 0, .7, .26); tasto(D, sr, c, .10, 3, .55, .30) }, torna: (D, sr, c) => { soffio(D, sr, c, { dura: .34, f0: 2200, f1: 260, cade: .16, vol: .6, attacco: .04, alto: 2, q: .7 }); tasto(D, sr, c, .02, 3, .55, .18); tasto(D, sr, c, .09, 0, .65, .28) },
  pronto: (D, sr, c) => { tasto(D, sr, c, 0, 0, .6, .5); tasto(D, sr, c, .075, 3, .55, .55); tasto(D, sr, c, .15, 5, .6, .7) }, errore: (D, sr, c) => { tasto(D, sr, c, 0, 1, .8, .16); tasto(D, sr, c, .13, 0, .9, .24) },
}
const DURATE = { passa: .06, tocca: .12, accende: .20, spegne: .20, corre: .04, scatta: .20, apre: .55, torna: .50, pronto: .95, errore: .45 }
export function interfaccia(sr, nome) { const D = vuota(sr, DURATE[nome]); INTERFACCIA[nome](D, sr, dado(7 + nome.length)); return chiudi(D, sr, .9, .8, 90) }
/** Firma sonora all'apertura di una scheda: cambia con la categoria del veicolo. */
export function firma(sr, categoria) {
  const c = dado(31), D = vuota(sr, 1.5)
  if (categoria === 'Militare') { seno(D, sr, { dura: .5, f0: 92, f1: 46, cade: .14, vol: 1.3 }); clac(D, sr, c, .11, 240, .5, .8); clac(D, sr, c, .19, 330, .35, .4); modi(D, sr, .19, NOTA(0) / 2, [[1, .5, .9], [1.5, .3, .8], [2, .3, .6], [3.9, .12, .3]], .8, c, .002) }
  else if (categoria === 'Supersportiva') { let p = 0; for (let i = 0; i < sr * .75; i++) { const t = i / sr, f = 95 + 300 * (t / .55) ** 1.6 * (t < .55 ? 1 : .75), g = Math.min(1, t / .04) * (t < .55 ? 1 : Math.exp(-(t - .55) / .05)); p += f / sr; let y = 0; for (let h = 1; h < 7; h++) y += Math.sin(p * TAU * h) / h ** 1.1; D[i] += y * g * .34 } modi(D, sr, .60, NOTA(3), [[1, .4, .7], [2, .2, .5]], .8, c) }
  else if (categoria === 'Camion') { soffio(D, sr, c, { dura: .7, f0: 6000, f1: 2400, cade: .15, vol: .8, attacco: .01, alto: 2, q: .6 }); modi(D, sr, .16, NOTA(0) / 4, [[1, .8, .9], [2, .5, .8], [3, .35, .6], [4, .2, .4]], 1, c, .002) }
  else if (categoria === 'Fuoristrada') { seno(D, sr, { dura: .4, f0: 110, f1: 55, cade: .10, vol: 1.0 }); for (let i = 0; i < 8; i++) soffio(D, sr, c, { da: .05 + .35 * c(), dura: .02, f0: 1200 + 2400 * c(), cade: .003, vol: .35, alto: 2, q: 2 }); tasto(D, sr, c, .13, 0, .6, .7); tasto(D, sr, c, .20, 2, .45, .7) }
  else { soffio(D, sr, c, { dura: .5, f0: 300, f1: 1900, cade: .2, vol: .5, attacco: .18, alto: 2, q: .8 }); tasto(D, sr, c, .10, 1, .6, .7); tasto(D, sr, c, .18, 4, .5, .8) } return chiudi(D, sr, 1, categoria === 'Supersportiva' ? .42 : .75, 35)
}
