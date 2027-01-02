// Operaio in secondo piano: calcola tessere, strade, piste e vegetazione senza fermare la guida.
import { creaTerreno, impacca } from './terreno.js'; import { solido } from './ostacoli.js'
let T
onmessage = ({ data: d }) => {
  if (d.avvia) { T = creaTerreno(d.seme, d.bioma, d.opz); return }
  let r, tr = []
  if (d.tipo === 'tessera') { r = T.tessera(d.x, d.z, d.lato); tr = [r.p.buffer, r.n.buffer, r.s.buffer] }
  else if (d.tipo === 'nastro') { r = T.nastro(d.k, d.i); tr = [r.p.buffer, r.n.buffer, r.uv.buffer] }
  else if (d.tipo === 'sentiero') { r = T.sentiero(d.k, d.i); tr = [r.p.buffer, r.n.buffer, r.s.buffer] }
  else { const b = d.tipo === 'boschi', L = b ? T.boschi(d.i, d.j) : T.sottobosco(d.i, d.j), lato = b ? 128 : 32; r = { liste: impacca(L, d.i * lato, d.j * lato), ostacoli: b ? L.map(solido) : null }; for (const k in r.liste) tr.push(r.liste[k].m.buffer, r.liste[k].c.buffer) }
  postMessage({ id: d.id, r }, tr)
}
