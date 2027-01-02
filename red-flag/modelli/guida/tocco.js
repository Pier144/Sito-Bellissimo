// Comandi per il telefono: il pollice sinistro sterza trascinando, il destro usa i pedali.
const $ = s => document.querySelector(s), CORSA = 74, prendi = (e, id) => { try { e.setPointerCapture(id) } catch { /* il dito si e' gia' alzato */ } }
export class Tocco {
  constructor(guida) {
    this.sterzo = 0; this.gas = this.freno = this.mano = this.nitro = 0; const su = new AbortController(), o = { signal: su.signal }; this.stacca = () => { su.abort(); $('#gTocco').hidden = true }; $('#gTocco').hidden = false
    const z = $('#tSterzo'), v = $('#tVolante'), p = $('#tPollice'); let id = null, x0 = 0
    z.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; prendi(z, id); x0 = e.clientX; const b = z.getBoundingClientRect(); v.style.left = e.clientX - b.left + 'px'; v.style.top = e.clientY - b.top + 'px'; v.classList.add('su'); p.style.transform = '' }, o)
    z.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let d = e.clientX - x0; if (Math.abs(d) > CORSA) { x0 += d - Math.sign(d) * CORSA; d = Math.sign(d) * CORSA } this.sterzo = -Math.sign(d) * Math.pow(Math.abs(d) / CORSA, 1.35); p.style.transform = `translateX(${d}px)` }, o); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; this.sterzo = 0; v.classList.remove('su'); v.style.left = v.style.top = p.style.transform = '' }, o)
    for (const [s, k] of [['#tGas', 'gas'], ['#tFreno', 'freno'], ['#tMano', 'mano'], ['#tNitro', 'nitro']]) { const b = $(s), via = () => { this[k] = 0; b.classList.remove('su') }; b.addEventListener('pointerdown', e => { e.preventDefault(); prendi(b, e.pointerId); this[k] = 1; b.classList.add('su'); if (k === 'nitro') navigator.vibrate?.(25); guida.suono?.avvia() }, o); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, via, o) }
    $('#tCamera').addEventListener('click', () => guida.prossimaCamera(), o); $('#tDritto').addEventListener('click', () => guida.raddrizza(), o); $('#tRampa').addEventListener('click', () => guida.portellone(), o); for (const n of ['touchend', 'click']) document.addEventListener(n, () => guida.attiva && guida.suono?.avvia(), o); $('#guida').addEventListener('contextmenu', e => e.preventDefault(), o)
  }
  get attivo() { return this.sterzo || this.gas || this.freno || this.nitro }
}
