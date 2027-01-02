// Schermi panoramici dal vivo: in un mezzo senza vetri l'abitacolo mostra davvero quello che c'e' fuori.
// In guida.json: "schermi": { "occhio": [x, y, z], "apertura": gradi in verticale, "viste": [[materiale, gradi verso sinistra], ...] }, assi di Blender.
import * as T from 'three'
export class SchermiVivi {
  constructor(dati, materiale, leggero) {
    const c = this.c = dati.schermi, [x, y, z] = c.occhio; this.occhio = new T.Vector3(x, z, -y); this.i = 0; const w = leggero ? 480 : 960, h = Math.round(w / (c.rapporto || 2.4))
    this.viste = c.viste.map(([n, g]) => { const m = materiale('interni|' + n), t = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: leggero ? 0 : 2 }); t.texture.repeat.set(1, -1); t.texture.offset.set(0, 1); t.texture.wrapT = T.RepeatWrapping; const cam = new T.PerspectiveCamera(c.apertura || 15, w / h, .1, 9000); return { m, era: m.map, colore: m.color.clone(), t, cam, dir: new T.Vector3(Math.cos(g * Math.PI / 180), -.012, -Math.sin(g * Math.PI / 180)) } }); this.acceso = false
  }
  /** Una vista per fotogramma, a turno: tre schermi costano quanto uno. */
  passo(R, S, auto, base, q) {
    const tutte = !this.acceso, L = tutte ? this.viste : [this.viste[this.i++ % this.viste.length]]; if (tutte) { this.acceso = true; for (const v of this.viste) { v.m.map = v.t.texture; v.m.color.setScalar(1); v.m.needsUpdate = true } }
    const om = R.shadowMap.autoUpdate; auto.visible = false; R.shadowMap.autoUpdate = false; for (const v of L) { v.cam.position.copy(this.occhio).applyQuaternion(q).add(base); v.cam.up.set(0, 1, 0).applyQuaternion(q); v.cam.lookAt(v.cam.position.clone().add(v.dir.clone().applyQuaternion(q))); v.cam.updateMatrixWorld(); R.setRenderTarget(v.t); R.render(S, v.cam) } R.setRenderTarget(null); R.shadowMap.autoUpdate = om; auto.visible = true
  }
  chiudi() { for (const v of this.viste) { v.m.map = v.era; v.m.color.copy(v.colore); v.m.needsUpdate = true; v.t.dispose() } }
}
