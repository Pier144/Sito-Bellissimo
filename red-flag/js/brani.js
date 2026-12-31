// Musica da file (generata in locale, vedi strumenti/): stessi comandi di musica.js.
// Il brano e' diviso in quattro strati che sommati lo ridanno intero: ogni bandiera ne aggiunge uno, a inizio battuta.
const BORDO = .06          // il file ha 0,12 s di prolunga ai due lati: il giro sta in mezzo, il primo battere a 0,12
/** scarica un brano: { bpm, dura, file }; l'ultimo file e' la chiusura per il traguardo, se c'e' */
export async function prendiBrano(nome) {
  const chiedi = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r }
  const I = (await (await chiedi('musica/elenco.json')).json())[nome]; return { ...I, file: await Promise.all([...Array(I.strati).keys(), ...(I.fine ? ['fine'] : [])].map(async k => (await chiedi(`musica/${nome}_${k}.mp3`)).arrayBuffer())) }
}
export function creaBrano(C, uscita, B) {
  const filtro = C.createBiquadFilter(), volume = C.createGain(), battuta = 240 / B.bpm; filtro.type = 'lowpass'; filtro.frequency.value = 19000; filtro.Q.value = .7; volume.gain.value = 0; filtro.connect(volume); volume.connect(uscita)
  let pezzi, chiusa, F = null, S = null, livello = 0, via = false, inizio = 0, base = .5
  const pronto = Promise.all(B.file.map(f => C.decodeAudioData(f.slice(0)))).then(p => { chiusa = B.fine ? p.pop() : null; pezzi = p })
  const spegni = (t, c) => { if (!S) return; S.G.gain.cancelScheduledValues(t); S.G.gain.setTargetAtTime(0, t, c); for (const { s } of S.strati) s.stop(t + c * 6); S = null }
  const applica = (t, c) => { S?.strati.forEach(({ v }, k) => { v.gain.cancelScheduledValues(t); v.gain.setTargetAtTime(k <= livello ? 1 : 0, t, c) }); volume.gain.setTargetAtTime(base * [1.1, 1, 1, 1, 1.12][livello], t, c) }
  const parti = () => {
    if (!via) return; spegni(C.currentTime, .02); inizio = C.currentTime + .05; const G = C.createGain(); G.gain.setValueAtTime(0, inizio); G.gain.linearRampToValueAtTime(1, inizio + .02); G.connect(filtro)
    S = { G, strati: pezzi.map(b => { const s = C.createBufferSource(), v = C.createGain(); s.buffer = b; s.loop = true; s.loopStart = BORDO; s.loopEnd = BORDO + B.dura; v.gain.value = 0; s.connect(v); v.connect(G); s.start(inizio, BORDO + .06); return { s, v } }) }; applica(inizio, .02)
  }
  const M = {
    pronto, accoda() {},
    via(vol = .5) { base = vol * 1.5; via = true; livello = 0; pezzi ? parti() : pronto.then(parti) },
    livello(k, subito) { livello = Math.min(4, k); if (!via || !S) return; const t = C.currentTime + .03; applica(subito ? t : inizio + Math.ceil((t - inizio) / battuta) * battuta, .05) },
    ovatta(k) { filtro.frequency.setTargetAtTime(k > .98 ? 19000 : 480 * 38 ** Math.max(0, k), C.currentTime, .05) },
    volume(v, c = .15) { base = v * 1.5; volume.gain.cancelScheduledValues(C.currentTime); volume.gain.setTargetAtTime(base, C.currentTime, c) },
    /** passa alle ultime battute del brano, entrando sul prossimo movimento allo stesso punto della battuta: 5-8 movimenti e poi l'ultimo colpo */
    finale() {
      if (!S || !chiusa) return 0; const q = battuta / 4, n = Math.ceil((C.currentTime + .04 - inizio) / q), t = inizio + n * q, resto = 8 - n % 4, s = C.createBufferSource(), g = C.createGain()
      s.buffer = chiusa; g.gain.value = base * 1.12; s.connect(g); g.connect(uscita); s.start(t, BORDO + .06 + (B.fine - resto) * q); F = { s, g }; via = false; S.G.gain.setTargetAtTime(0, t, .008); for (const { s } of S.strati) s.stop(t + .1); S = null; return t + resto * q - C.currentTime
    },
    ferma() { via = false; if (F) { F.g.gain.setTargetAtTime(0, C.currentTime, .12); F.s.stop(C.currentTime + .8); F = null } M.volume(0, .08); spegni(C.currentTime + .05, .12) }, stato: () => ({ livello, suona: !!S, strati: S?.strati.map(({ v }) => +v.gain.value.toFixed(2)) })
  }
  return M
}
