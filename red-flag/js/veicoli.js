// I veicoli che si possono scegliere nella pagina principale. Solo dati: li leggono il gioco, la pagina e le prove.
// vmax m/s, turbo m/s in piu', spinta e presa rispetto al KARST X4, fuori = m/s fuori strada, fango = m/s persi nel fango,
// clown = trombetta, coriandoli e molleggio. corpo = mezza larghezza, semi = quanto il muso sporge dal centro oltre a quella, peso da 3 in su sbriciola i massi, vista = distanza della camera.
const V = (id, nome, tipo, detto, c, voce, vista) => ({ id, art: ['coupe', 'fendente', 'clown', 'auriga'].includes(id) ? 'la' : 'il', nome, tipo, detto, voce, vista, c: { vmax: 28.5, turbo: 10, spinta: 1, presa: 1, fuori: 20, fango: 4, corpo: 1.05, semi: 0, peso: 1, ...c } })
export const VEICOLI = [
  V('karst', 'KARST X4', 'Fuoristrada da spedizione', 'Equilibrato, perdona tutto.', {}, { nome: 'karst', intona: 1 }, 1),
  V('coupe', 'KARST X2', 'Coupé da raid', 'Più veloce dell’X4, ma la sabbia non le piace.', { vmax: 30.5, spinta: 1.15, presa: 1.12, fuori: 17.5, fango: 6, corpo: 1 }, { nome: 'karst', intona: 1.07 }, .95),
  V('fendente', 'STRALE Fendente', 'Supersportiva V12', 'Un missile sulla strada, un disastro appena ne esce.', { vmax: 33.5, turbo: 11, spinta: 1.45, presa: 1.3, fuori: 13, fango: 11, corpo: 1.02 }, { nome: 'v12', volume: .6, intona: 1 }, .9),
  V('auriga', 'AURIGA R6', 'Familiare da corsa', 'Incollata all’asfalto, con il bagagliaio pieno.', { vmax: 32, turbo: 10.5, spinta: 1.32, presa: 1.24, fuori: 15.5, fango: 8, corpo: 1 }, { nome: 'v8', volume: .6, intona: 1.05 }, .95),
  V('velite', 'VALLO Velite', 'Ricognitore leggero 4x4', 'Taglia le curve dalla sabbia quasi senza rallentare.', { vmax: 28.5, spinta: 1.12, presa: 1.05, fuori: 24.5, fango: 2, corpo: 1.1 }, { nome: 'karst', intona: 1.13 }, 1.06),
  V('clown', 'CIRCO Pernacchia', 'Utilitaria per quattro clown', 'Saltella, strombazza e semina coriandoli.', { vmax: 27.5, spinta: 1.25, presa: 1.08, fuori: 21, fango: 3, corpo: 1, clown: true }, { nome: 'karst', intona: 1.5 }, .98),
  V('maglio', 'MAGLIO T8', 'Trattore stradale 6x4', 'Un camion senza rimorchio ha più fretta di quanto sembri.', { vmax: 27, turbo: 11, spinta: .85, presa: .92, fuori: 16, fango: 7, corpo: 1.35, semi: 2.2, peso: 2 }, { nome: 'karst', intona: .7 }, 1.55),
  V('scuto', 'VALLO Scuto', 'Trasporto truppe 8x8', 'Otto ruote motrici e nessuna paura del fango.', { vmax: 26.5, spinta: .88, presa: .95, fuori: 23, fango: 1.5, corpo: 1.55, semi: 2.3, peso: 2.5 }, { nome: 'diesel', volume: .4, intona: 1 }, 1.5),
  V('falarica', 'VALLO Falarica', 'Lanciarazzi 6x6', 'Diciannove razzi a bordo, tutti in sicura.', { vmax: 26, spinta: .9, presa: .92, fuori: 22.5, fango: 2, corpo: 1.5, semi: 2.2, peso: 2.5 }, { nome: 'v8', volume: .6, intona: 1 }, 1.5),
  V('mulo', 'VALLO Mulo', 'Trasporto articolato 8x8', 'Si piega nel mezzo e porta tutto il magazzino.', { vmax: 25, spinta: .78, presa: .9, fuori: 22.5, fango: 1, corpo: 1.5, semi: 3.4, peso: 3 }, { nome: 'diesel', volume: .4, intona: .88 }, 1.75),
  V('corvo', 'VALLO Corvo', 'Gittaponte cingolato', 'Ha un ponte sul tetto e salta lo stesso.', { vmax: 24.5, turbo: 11, spinta: .8, presa: .95, fuori: 23.5, fango: .5, corpo: 1.8, semi: 2.2, peso: 4 }, { nome: 'diesel_v12', volume: .47, intona: .94 }, 1.65),
  V('onagro', 'VALLO Onagro', 'Carro da battaglia', 'I massi della frana li sbriciola, non li schiva.', { vmax: 25.5, turbo: 11, spinta: .85, presa: 1, fuori: 25, fango: .5, corpo: 1.85, semi: 2, peso: 4 }, { nome: 'diesel_v12', volume: .47, intona: 1 }, 1.6),
]
export const KARST = VEICOLI[0]
/** la cartella di ognuno in modelli/, dove si guarda da vicino. La Pernacchia esiste solo nel gioco */
export const CARTELLE = { karst: 'KARST_X4', coupe: 'KARST_X2_COUPE', fendente: 'STRALE_FENDENTE', auriga: 'AURIGA_R6', velite: 'VALLO_VELITE', maglio: 'MAGLIO_T8', scuto: 'VALLO_SCUTO', falarica: 'VALLO_FALARICA', mulo: 'VALLO_MULO', corvo: 'VALLO_CORVO', onagro: 'VALLO_ONAGRO' }
/** i tre pregi da mostrare, da 0 a 1 */
export const pregi = ({ c }) => [['Velocità', (c.vmax + (c.turbo - 10) * .5 - 21) / 13], ['Tenuta', (c.presa - .7) / .6], ['Fuoristrada', (c.fuori - c.fango * .5 - 5) / 20]].map(([n, v]) => [n, Math.min(1, Math.max(.08, v))])
