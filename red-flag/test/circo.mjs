// Mette la pista del circo al posto di quella del canyon, come fa la pagina circo/ con la mappa dei moduli.
import { registerHooks } from 'node:module'
registerHooks({ resolve(s, c, n) { const r = n(s, c); return r.url.endsWith('/js/pista.js') ? { ...r, url: r.url.replace('/js/pista.js', '/js/circo/pista.js') } : r } })
