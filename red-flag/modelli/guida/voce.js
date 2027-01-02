// Processore audio: gira nel suo filo, cosi' un fotogramma lento non fa gracchiare il motore. Due canali: scarico e motore.
import { Motore } from './motore.js'
registerProcessor('motore', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'giri', defaultValue: 0, automationRate: 'k-rate' }, { name: 'carico', defaultValue: 0, automationRate: 'k-rate' }] }
  constructor(o) { super(); this.m = new Motore(o.processorOptions.voce, sampleRate); this.port.onmessage = () => this.fine = true }
  process(_, [u], p) { this.m.riempi(u[0], p.giri[0], p.carico[0], u[1]); return !this.fine }
})
