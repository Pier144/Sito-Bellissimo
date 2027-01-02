// Scene della sezione Animazioni: dicono nel tempo cosa farebbe chi guida e cosa c'e' attorno. Solo dati e calcoli, si prova con node prove/animazioni.mjs.
// Ogni veicolo ottiene da solo quelle che lo riguardano, lette da guida.json. Il movimento dei pezzi sta in animazioni.js.
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), sale = (t, a, b) => { const k = lim((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }, tra = (t, a, b, c = .8) => sale(t, a, a + c) * (1 - sale(t, b - c, b))
/** Comandi a riposo. v in km/h, sterzo e mira fra -1 e 1 positivi a sinistra, buche da 0 a 1, fermo lascia agire le parti che si muovono da fermi, torre in gradi. */
export const RIPOSO = { v: 0, sterzo: 0, gas: 0, freno: 0, nitro: 0, sterrato: 0, fango: 0, notte: 0, neve: 0, salita: 0, mira: 0, buche: 0, fermo: 0, volo: 0, rampa: 0, ponte: 0, torre: 0, alzo: 0, spara: 0 }
/** Quanto in fretta il banco prova cambia velocita', in m/s al secondo: piu' del vero, per non far aspettare. */
export const SCATTO = 13, FRENA = 12
const PEZZI = [[/^ala_/, 'l’ala posteriore'], [/^labbro_spoiler/, 'lo spoiler'], [/^labbro_post/, 'il labbro del diffusore'], [/^lama_ant/, 'la lama anteriore'], [/^persiana/, 'le persiane della calandra', 1], [/^aletta/, 'le alette delle prese d’aria', 1], [/^cristallo/, 'le lame del lunotto', 1], [/^faro/, 'i fari', 1], [/^barra_led/, 'la barra LED'], [/^pedana/, 'le pedane', 1], [/^snorkel/, 'lo snorkel'], [/^griglia/, 'le griglie del motore', 1], [/^deflettore/, 'il deflettore sul tetto'], [/^paletta/, 'le palette delle prese d’aria', 1], [/^parafango/, 'i fianchi dei parafanghi', 1], [/^lembi/, 'i lembi di gomma', 1], [/^(scudi|ingombro)/, 'gli scudi laterali', 1], [/^drone/, 'il drone']]
const elenco = L => L.length < 2 ? L[0] || '' : L.slice(0, -1).join(', ') + ' e ' + L.at(-1)
/** Frase con i pezzi mossi da certi canali. `altri` sono coppie [nome, plurale] sempre presenti. */
export function frase(G, canali, altri = []) {
  const T = new Map(altri); for (const p of G.aero || []) if (Object.keys(p.moto).some(k => canali.includes(k))) { const q = PEZZI.find(r => r[0].test(p.nome)); q ? T.set(q[1], q[2]) : T.set(p.nome.replace(/_[A-Z]?\d*$/, '').replaceAll('_', ' '), 0) }
  return T.size ? `Si ${T.size > 1 || [...T.values()][0] ? 'muovono' : 'muove'} ${elenco([...T.keys()])}.` : ''
}
const VELOCI = ['ala', 'incidenza', 'scia', 'lama', 'griglia', 'lame', 'sforzo'], OSCILLA = ['oscilla0', 'oscilla1', 'oscilla2']

/** Le scene di un veicolo: { id, nome, nota, durata, passo(t) }. passo rende solo i comandi diversi dal riposo. */
export function scene(G) {
  const D = G.dati || {}, vm = D.velocita || 180, usa = new Set((G.aero || []).flatMap(p => Object.keys(p.moto))), ha = (...k) => k.some(q => usa.has(q)), L = [], tempo = (v, a = SCATTO) => v / 3.6 / a
  const metti = (id, nome, nota, durata, passo) => L.push({ id, nome, nota, durata, passo }), ruote = G.cingoli ? ['i cingoli', 1] : ['le ruote', 1], lenta = Math.min(60, vm * .45)
  metti('marcia', 'In marcia', frase(G, OSCILLA, [ruote, ['le sospensioni', 1]]), 16, t => ({ v: lenta, gas: .3, buche: .22, sterzo: .3 * Math.sin(t / 16 * 2 * Math.PI) }))
  { const s = tempo(vm), fine = s + 4.5; metti('velocita', 'Velocità massima', frase(G, VELOCI, [ruote]), fine + tempo(vm, FRENA) + 1.6, t => t < fine ? { v: vm, gas: 1, salita: ha('sforzo') ? .15 : 0 } : {}) }
  { const v = Math.min(220, vm * .8), via = tempo(v) + 1.2; metti('frenata', 'Frenata', frase(G, ['freno', 'griglia'], [ruote, ['l’assetto', 0]]), via + tempo(v, FRENA) + 2, t => t < via ? { v, gas: .8 } : t < via + tempo(v, FRENA) + .5 ? { v: 0, freno: 1 } : {}) }
  { const v = Math.min(160, vm * .6), via = tempo(v) + .8; metti('nitro', 'Nitro', `Fiamme dagli scarichi. ${frase(G, ['scia', 'lame'])}`.trim(), via + 7, t => ({ v: t < via + 5 ? v : v * .5, gas: .8, nitro: tra(t, via, via + 4.4, .25) })) }
  if (G.cingoli) metti('sterzo', 'Giro sul posto', 'I due cingoli girano in versi opposti.', 12, t => ({ sterzo: tra(t, .3, 5.6, .9) - tra(t, 6.3, 11.6, .9) }))
  else metti('sterzo', G.snodo ? 'Snodo' : 'Sterzo', G.snodo ? 'Il veicolo si piega nel mezzo.' : frase(G, [], [[G.ruote.filter(r => r.sterza).length > 2 ? 'le ruote dei primi due assi' : 'le ruote anteriori', 1], ['il volante', 0]]), 11, t => ({ v: 14, gas: .2, sterzo: tra(t, .6, 5.2, 1.1) - tra(t, 5.6, 10.4, 1.1) }))
  metti('sospensioni', 'Sospensioni', `Si vede l’escursione ${G.cingoli ? 'dei rulli e dei cingoli' : 'delle ruote'} sulle gobbe.`, 14, t => ({ v: 13, gas: .3, sterrato: 1, buche: tra(t, .2, 13.4, 1.2) }))
  if (ha('sterrato') || D.assetto) metti('sterrato', 'Sullo sterrato', frase(G, ['sterrato'], D.assetto ? [['la scocca, che si alza', 0]] : []), 13, t => ({ v: 38, gas: .4, sterrato: t < 6 ? 1 : 0, buche: .45 * tra(t, 0, 6.4, .8) }))
  if (ha('fango')) metti('fango', 'Nel fango', frase(G, ['fango']), 15, t => ({ v: 18, gas: .5, sterrato: 1, fango: t < 7 ? 1 : 0, buche: .35 }))
  if (ha('notte', 'sterzo')) metti('notte', 'Fari di notte', frase(G, ['notte', 'sterzo']), 13, t => ({ v: 16, notte: t < 11 ? 1 : 0, sterzo: tra(t, 1.6, 5.4, .9) - tra(t, 6, 9.8, .9) }))
  if (ha('mira')) metti('mira', 'Ricerca del fossato', frase(G, ['mira']), 9, t => ({ notte: 1, mira: tra(t, .4, 4, 1) - tra(t, 4.4, 8.4, 1) }))
  if (ha('neve')) metti('neve', 'Sulla neve', frase(G, ['neve']), 10, t => ({ v: 30, gas: .4, neve: t < 6 ? 1 : 0 }))
  if (ha('sosta')) metti('sosta', 'In sosta', frase(G, ['sosta']), 11, t => t < 3.4 ? { v: 20, gas: .2 } : t < 8.6 ? { fermo: 1, freno: t < 5 ? .4 : 0 } : { v: 20, gas: .4 })
  if (ha('uscita', 'quota')) metti('volo', 'Volo del drone', 'Il drone apre i bracci, decolla e poi rientra.', 17, t => t < 12 ? { fermo: 1, volo: 1 } : {})
  if (G.torretta) { const arco = !!D.armi?.cannone?.arco, max = D.armi?.torretta?.alzo_max ?? 26, su = Math.min(max, arco ? 52 : 18); metti('torretta', arco ? 'Lanciarazzi' : 'Torretta', arco ? 'La rampa di lancio si alza e ruota.' : 'La torretta ruota, alza la canna e spara.', 21, t => t < 5 ? { torre: 65, alzo: 2 } : t < 11 ? { torre: -65, alzo: su } : t < 15 ? { torre: 0, alzo: arco ? su : 4 } : t < 18 ? { torre: 0, alzo: arco ? su : 2, spara: arco ? 0 : 1 } : { alzo: arco ? 20 : 1.5 }) }
  if (Object.keys(G.chiudi || {}).length) metti('rampa', D.ancora ? 'Vomeri' : 'Rampa', D.ancora ? 'I vomeri si piantano a terra e poi si sollevano.' : 'La rampa posteriore si apre e si chiude.', 8, t => ({ rampa: t > .5 && t < 4.6 ? 1 : 0 }))
  if (G.ponte) metti('ponte', 'Ponte', 'Le due campate si aprono a forbice e si posano davanti al muso.', 27, t => ({ ponte: t < 13.5 ? 1 : 0 }))
  return L
}
/** Tutte le scene una dopo l'altra. */
export const giro = L => ({ id: 'tutto', nome: 'Tutte di seguito', durata: L.reduce((s, q) => s + q.durata, 0), quale(t) { for (const q of L) { if (t < q.durata) return [q, t]; t -= q.durata } return [L.at(-1), L.at(-1).durata] } })
