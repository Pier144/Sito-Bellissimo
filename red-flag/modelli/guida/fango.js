// Fango addosso al veicolo: quanto ce n'e' per zona, quanto e' bagnato, quando si stacca. Stato puro, si prova con node.
// Zone 0 davanti a sinistra, 1 davanti a destra, 2 dietro a sinistra, 3 dietro a destra.
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), liscia = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const TENUTA = 35      // secondi fuori dal fango prima che la carrozzeria cominci a perderlo
export const zonaDi = (x, z, xm) => (x >= xm ? 0 : 2) + (z >= 0 ? 1 : 0)
export class Fango {
  constructor() { this.corpo = [0, 0, 0, 0]; this.ruote = [0, 0, 0, 0]; this.bagnato = 0; this.calma = 999; this.colore = [.07, .045, .026] }
  get totale() { return Math.max(...this.corpo, ...this.ruote) }
  /** ruote: [{ zona, fango, acqua, slitta }] per quelle che toccano. colore: fango del mondo. dura: si e' su asfalto. */
  passo(dt, vel, ruote, colore, dura) {
    let preso = 0; for (const r of ruote) { if (!(r.fango > .12) || (vel < .5 && r.slitta < .5)) continue; const f = r.fango, q = dt * f * (.016 + .012 * Math.min(vel, 22) + .070 * r.slitta + (r.acqua > .02 ? .035 : 0)); preso += q; for (let z = 0; z < 4; z++) { const k = z === r.zona ? 1 : (z & 1) === (r.zona & 1) ? (z > r.zona ? .55 : .12) : .14; this.corpo[z] += q * k * (1 - this.corpo[z]) } this.ruote[r.zona] += dt * f * (.35 + .09 * vel + .5 * r.slitta) * (1 - this.ruote[r.zona]) }
    if (preso > 0) { this.calma = 0; this.bagnato += (1 - this.bagnato) * (1 - Math.exp(-dt * 2.5)); const k = lim(preso * 9); this.colore = this.colore.map((c, i) => c + (colore[i] - c) * k); return 0 }
    this.calma += dt; this.bagnato = Math.max(0, this.bagnato - dt / 50 * (.6 + vel / 28))
    // i battistrada si puliscono rotolando, in base ai metri percorsi; il resto della ruota segue la carrozzeria
    let perso = 0; if (this.calma > 1) for (let z = 0; z < 4; z++) if (this.ruote[z] > .38) { const q = Math.min(this.ruote[z] - .38, dt * vel / (dura ? 300 : 800)); this.ruote[z] -= q; perso += q }
    const via = Math.min(dt, Math.max(0, this.calma - TENUTA)) * (.5 + vel / 22) / 150; if (via > 0) for (let z = 0; z < 4; z++) { this.corpo[z] = Math.max(0, this.corpo[z] - via); this.ruote[z] = Math.max(0, this.ruote[z] - via); perso += via * (this.corpo[z] > 0) } return perso
  }
  copia() { const f = new Fango(); Object.assign(f, { corpo: [...this.corpo], ruote: [...this.ruote], bagnato: this.bagnato, calma: this.calma, colore: [...this.colore] }); return f }
}
/** Quanto un punto della carrozzeria e' esposto agli schizzi, tra 0 e 1: in basso, dietro ai passaruota e in coda. */
export function esposto(x, y, z, G, H, xm) {
  let e = .95 * (1 - liscia(H * .14, H * .60, y)); for (const r of G.ruote) { const [cx, cy, cz] = r.centro; if (cz * z < 0 && Math.abs(z) > .25) continue; const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) - r.raggio, dietro = dx < 0 ? 1 : .55; e = Math.max(e, (.95 - .25 * (dy > 0) * lim(dy / (H * .6))) * dietro * Math.exp(-Math.max(0, d) / (.30 * H))) }
  const coda = liscia(xm - .32 * (G.max[0] - G.min[0]), G.min[0] + .15, x); e = Math.max(e, coda * .78 * (1 - liscia(H * .35, H * .95, y))); return lim(Math.max(e, .22 * (1 - liscia(H * .55, H * 1.05, y))), 0, .95)
}
