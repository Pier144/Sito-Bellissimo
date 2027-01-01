// Mette la pista del circo al posto di quella del canyon, come fa la pagina circo/ con la mappa dei moduli.
import { registerHooks } from 'node:module'
registerHooks({ resolve(s, c, n) { const r = n(s, c); if (r.url.endsWith('/js/circo/teatro.js')) return { ...r, url: 'data:text/javascript,export const creaTeatro = () => null', format: 'module' }; const m = /\/js\/(pista|scene)\.js$/.exec(r.url); return m ? { ...r, url: r.url.replace(m[0], `/js/circo/${m[1]}.js`) } : r } })
