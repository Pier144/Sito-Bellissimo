// Marce simulate per il suono, come sulle elettriche sportive. Puro, si prova con node.
import { lim } from './pista.js'
export const PIENI = [8, 13.5, 20, 28, 39], MINIMO = 850, ROSSO = 6000       // m/s a 6000 giri per ogni marcia
export const nuovoCambio = () => ({ m: 0, giri: MINIMO, carico: 0, calma: 0, salto: 0, da: 9 })
/** aggiorna giri e carico; restituisce +1 o -1 nel momento della cambiata, altrimenti 0 */
export function cambia(c, v, acc, slitta, dt) {
  const a = i => v / PIENI[i] * ROSSO, tira = acc > 1.2; let evento = 0; c.calma -= dt; c.da += dt; c.salto = Math.max(0, c.salto - dt)
  if (c.calma <= 0) {
    if (c.m < 4 && a(c.m) > (tira ? 5500 : c.da > 1.8 ? 4500 : 5600)) { c.m++; evento = 1 } else if (c.m > 0 && a(c.m) < (acc < -1.5 ? 3600 : tira && c.da > 1.2 ? 3300 : 2100) && a(c.m - 1) < 5150) { c.m--; evento = -1 }
    if (evento) { c.calma = c.da < 1 ? .42 : .7; c.da = 0; c.salto = .11 }
  }
  const meta = lim(Math.max(MINIMO + (tira ? 900 * Math.max(0, 1 - v / 4) : 0), a(c.m)) + slitta * 420, MINIMO, 6400); c.giri += (meta - c.giri) * Math.min(1, dt * (evento || c.salto ? 22 : 13))
  const k = c.salto > 0 ? .12 : lim(.42 + acc * .13, .05, 1); c.carico += (k - c.carico) * Math.min(1, dt * 11); return evento
}
