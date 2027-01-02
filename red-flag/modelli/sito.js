// Fa le veci del server del PC: i file compressi si aprono nel browser, e il ritorno al gioco porta con se' il veicolo scelto.
(() => {
  const vera = window.fetch.bind(window), ID = {"KARST_X4": "karst", "KARST_X2_COUPE": "coupe", "STRALE_FENDENTE": "fendente", "AURIGA_R6": "auriga", "VALLO_VELITE": "velite", "MAGLIO_T8": "maglio", "VALLO_SCUTO": "scuto", "VALLO_FALARICA": "falarica", "VALLO_MULO": "mulo", "VALLO_CORVO": "corvo", "VALLO_ONAGRO": "onagro"}
  window.fetch = async (u, o) => {
    const s = String(u?.url ?? u), m = s.match(/^(.*\.(?:glb|hdr))(\?.*)?$/); if (!m) return vera(u, o)
    const r = await vera(m[1] + '.gz' + (m[2] || ''), o); if (!r.ok) return r
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip')), { headers: { 'x-peso': String(Math.round((+r.headers.get('content-length') || 1) * 1.9)) } })
  }
  const torna = () => { const id = ID[decodeURIComponent(location.hash.slice(1)).split('/')[0]]; document.querySelectorAll('.alGioco').forEach(a => a.href = '../' + (id ? '#' + id : '')) }
  addEventListener('hashchange', torna); addEventListener('DOMContentLoaded', torna)
})()
