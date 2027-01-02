// Suoni dell'interfaccia: pochi, brevi e piani, tutti della stessa famiglia. Confermano un gesto, non decorano.
// Partono solo dopo il primo gesto (lo vogliono i browser), si spengono con un pulsante e la scelta resta. Chi non li sente non perde nulla: ogni stato si vede anche.
import { interfaccia, firma } from './guida/onde.js'
const VOL = { passa: .045, tocca: .11, accende: .11, spegne: .10, corre: .045, scatta: .10, apre: .16, torna: .14, pronto: .12, errore: .14, firma: .26 }, st = (x, a, b) => Math.min(b, Math.max(a, x))
let c = null, uscita = null, acceso = true, ultimo = {}; const B = new Map(); try { acceso = localStorage.getItem('suoni') !== 'spenti' } catch { /* memoria non disponibile */ }
function contesto() { if (c) { if (c.state === 'suspended') c.resume().catch(() => {}); return c } if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null; c = new AudioContext({ latencyHint: 'interactive' }); uscita = c.createGain(); uscita.connect(c.destination); return c }
/** Suona `nome` se i suoni sono accesi. `ogni` limita la frequenza, `rate` sposta l'altezza (per i cursori segue il valore). */
export function suona(nome, { rate = 1, ogni = .03, categoria, quando = 0 } = {}) {
  if (!acceso || document.hidden) return; const t = performance.now() / 1000; if (t - (ultimo[nome] || -9) < ogni) return; const k = contesto(); if (!k) return; ultimo[nome] = t; const id = nome + (categoria || ''); let b = B.get(id); if (!b) { const D = nome === 'firma' ? firma(k.sampleRate, categoria) : interfaccia(k.sampleRate, nome); b = k.createBuffer(1, D.length, k.sampleRate); b.copyToChannel(D, 0); B.set(id, b) }
  const s = k.createBufferSource(), g = k.createGain(); s.buffer = b; s.playbackRate.value = rate * (nome === 'tocca' || nome === 'passa' ? .98 + Math.random() * .04 : 1); g.gain.value = VOL[nome] || .1; s.connect(g).connect(uscita); s.start(k.currentTime + quando)
}
const inGuida = () => !document.querySelector('#guida').hidden
export function preparaSuoni() {
  const scrivi = () => document.querySelectorAll('.suoni').forEach(b => { b.setAttribute('aria-pressed', acceso); b.textContent = acceso ? 'Suoni accesi' : 'Suoni spenti' }); scrivi()
  document.addEventListener('click', e => {
    const b = e.target.closest?.('button, .scheda .apri, a'); if (!b || b.disabled) return; if (b.classList.contains('suoni')) { acceso = !acceso; try { localStorage.setItem('suoni', acceso ? 'accesi' : 'spenti') } catch { /* memoria non disponibile */ } scrivi(); suona('accende'); return }
    if (b.closest('#gTocco, #gArmi')) return   // i comandi di guida sul telefono hanno gia' il suono del veicolo
    if (b.matches('.apri, .prova, #provaGuida, #prima, #dopo')) return suona('apre', { ogni: .2 }); if (b.matches('#vaiGarage, #ritorna, #gEsci')) return suona('torna', { ogni: .2 }); if (b.closest('#viste')) return suona('scatta'); suona('tocca')
  }, true)
  document.addEventListener('change', e => { const i = e.target; if (i.type === 'checkbox') suona(i.checked ? 'accende' : 'spegne'); else if (i.tagName === 'SELECT') suona('tocca') }, true)
  document.addEventListener('input', e => { const i = e.target; if (i.type === 'range') { const v = (i.value - i.min) / (i.max - i.min || 1), q = Math.round(v * 24); if (i._q !== q) { i._q = q; suona('corre', { rate: .8 + .6 * st(v, 0, 1), ogni: .035 }) } } }, true)
  // il passaggio del mouse sulle schede si sente appena, mai sul tocco e mai a raffica
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) { let da = null; document.addEventListener('pointerover', e => { const s = e.target.closest?.('.scheda'); if (s !== da) { da = s; if (s && c) suona('passa', { ogni: .09 }) } }) }
  document.addEventListener('visibilitychange', () => { if (c && document.hidden) c.suspend().catch(() => {}) })
}
/** Scheda pronta: la firma cambia con il tipo di veicolo. In guida si tace, parla il motore. */
export const pronto = v => { if (!inGuida()) suona('firma', { categoria: v.categoria, ogni: 1 }) }
