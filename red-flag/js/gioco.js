import * as T from 'three'
import { costruisci, cielo, statico, tramonta, SOLE, FOSCHIA, U, UF, CARATTERE, LUCE, TINTA } from './mondo.js'
import * as mappa from './mondo.js'
import { caricaAuto, UA } from './auto.js'
import { bandieraPista, bandieraAuto, sventola, Particelle, granelli, mulinello, onda, bagliore, getti } from './effetti.js'
import { nuovaAuto, passo, nuoveBandiere, tocca, SOGLIA } from './guida.js'
import { VEICOLI, KARST, pregi } from './veicoli.js'
import { MAPPA, TRATTO, LUNGHEZZA, punto, quota, lim, liscio, mescola } from './pista.js'
import { nuovaFrana, passoFrana, FRANA } from './frana.js'
import { crollo, nuvolone } from './crollo.js'
import * as suono from './suono.js'
import { nuoveScene, passoScene, creaTeatro, TRATTI } from './scene.js'

const $ = s => document.querySelector(s), corpo = document.body, tocco = matchMedia('(pointer: coarse)').matches, ricco = !tocco, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
const R = new T.WebGLRenderer({ canvas: $('#tela'), antialias: true, powerPreference: 'high-performance' }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.06; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap
const PIENA = Math.min(devicePixelRatio || 1, ricco ? 2 : 1.6); let densita = PIENA, cali = 0
const S = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .15, 3200); S.fog = new T.FogExp2(FOSCHIA, LUCE.nebbia[0])
const sole = new T.DirectionalLight('#ffd3a0', 4.3), scuro = new T.HemisphereLight('#b9d3e6', '#c08a62', 1.15); sole.castShadow = true; sole.shadow.mapSize.setScalar(ricco ? 2048 : 1024); Object.assign(sole.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 130 }); sole.shadow.bias = -.0006; sole.shadow.normalBias = .05; S.add(sole, sole.target, scuro)
const fari = new T.SpotLight('#ffe6c0', 0, 75, .46, .85, 1.6), ambienti = []; S.add(fari, fari.target)
const TINTE = [LUCE.sole, LUCE.cielo, LUCE.terra].map(p => p.map(c => new T.Color(c)))
/** porta tutta la scena all'ora k, da 0 pomeriggio a 1 tramonto */
function ora(k) {
  tramonta(k); sole.color.lerpColors(...TINTE[0], k); sole.intensity = mescola(...LUCE.forzaSole, k); scuro.color.lerpColors(...TINTE[1], k); scuro.groundColor.lerpColors(...TINTE[2], k); scuro.intensity = mescola(...LUCE.forzaCielo, k); S.fog.color.copy(FOSCHIA); S.fog.density = mescola(...LUCE.nebbia, k); S.environmentIntensity = mescola(...LUCE.ambiente, k); R.toneMappingExposure = mescola(...LUCE.esposizione, k); fari.intensity = U.fari.value * 620
  if (ambienti.length) S.environment = ambienti[Math.round(k * (ambienti.length - 1))]
}

// ---------- veicolo: nella pagina di garage/ si sceglie, altrove e' sempre il KARST X4 ----------
const GARAGE = !!$('#scelta'), cerca = id => VEICOLI.find(v => v.id === id), ricorda = id => { try { if (id) localStorage.setItem('rally-veicolo', id); return localStorage.getItem('rally-veicolo') } catch { return null } }
let mio = (GARAGE && (cerca(location.hash.slice(1)) ?? cerca(ricorda()))) || KARST, VMAX = mio.c.vmax

// ---------- stato ----------
let o = nuovaAuto(-16, mio.c), bandiere = nuoveBandiere(), fase = 'attesa', tempo = 0, inizioFine = 0, prese = 0, A, mondo, piste = [], tetto = [], P, ultimo = 0, lento = 1, spinta = 0, saltata = 0, volo = 0, consiglio = 0, frana = nuovaFrana(), atti = nuoveScene(), teatro = null, massi, aria, vortici = [], urtoOnda, nitro = 0, pieno = 0, bagnato = 0, infangata = 0, immerso = false
const comando = { sterzo: 0, freno: 0, via: false }, tasti = new Set()
const cs = { a: o.a, pos: new T.Vector3(), mira: new T.Vector3(), fov: 60, trema: 0 }, vb = { molla: 0, vm: 0, rollio: 0, vr: 0, becch: 0, vb: 0, bec: 0, rol: 0, y: o.y }

// ---------- pausa: si ferma tutto, suoni compresi; scatta anche da sola se si lascia la pagina in gara ----------
let fermo = false
function pausa(si) {
  if (si === fermo || (si && fase !== 'corsa')) return; fermo = si; $('#pausa').hidden = !si; $('#ferma').disabled = si; suono.pausa(si || document.hidden); tasti.clear(); dita.clear(); pollice.classList.remove('su')
  if (si) $('#riprendi').focus({ preventScroll: true })
}

// ---------- comandi ----------
const dita = new Map(), pollice = $('#pollice'), palla = $('#pollice i')
$('#tela').addEventListener('pointerdown', e => { if (fase !== 'corsa' && fase !== 'conto') return; dita.set(e.pointerId, { x0: e.clientX, x: e.clientX }); if (dita.size === 1) { pollice.style.left = e.clientX + 'px'; pollice.style.top = e.clientY + 'px'; palla.style.transform = ''; pollice.classList.add('su') } })
addEventListener('pointermove', e => { const d = dita.get(e.pointerId); if (d) { d.x = e.clientX; if (d === dita.values().next().value) palla.style.transform = `translateX(${lim(d.x - d.x0, -66, 66)}px)` } })
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { dita.delete(e.pointerId); if (!dita.size) pollice.classList.remove('su') })
const GIOCO = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'KeyA', 'KeyD', 'KeyS', 'Space']
addEventListener('keydown', e => { if (fase === 'corsa' && !fermo && GIOCO.includes(e.code)) e.preventDefault(); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) pausa(!fermo); tasti.add(e.code) }); addEventListener('keyup', e => tasti.delete(e.code)); addEventListener('blur', () => { tasti.clear(); dita.clear(); pollice.classList.remove('su') })
for (const n of ['contextmenu', 'gesturestart', 'touchmove']) document.addEventListener(n, e => { if (n !== 'touchmove' || !e.target.closest?.('#parco')) e.preventDefault() }, { passive: false })
function leggiComandi() {
  const d = dita.values().next().value, k = t => t.some(x => tasti.has(x)) ? 1 : 0
  comando.sterzo = d ? Math.sign(d.x - d.x0) * lim(Math.abs(d.x - d.x0) / 62, 0, 1) ** 1.25 : (k(['ArrowRight', 'KeyD']) - k(['ArrowLeft', 'KeyA'])) * .85; comando.freno = dita.size > 1 ? 1 : k(['ArrowDown', 'KeyS', 'Space'])
}

// ---------- cruscotto ----------
const BAND = '<svg viewBox="0 0 36 44"><path class="telo" d="M7 5c7-4 13 4 24 0-3 6-3 11 0 17-11 4-17-4-24 0z"/><path class="asta" d="M7 3v38"/></svg>'
$('#prese').innerHTML = bandiere.map(() => `<li>${BAND}</li>`).join('')
{ let x0 = Math.min(...TRATTO.X), x1 = Math.max(...TRATTO.X), z0 = Math.min(...TRATTO.Z), k = 100 / (x1 - x0); const m = (x, z) => [(x - x0) * k, (z - z0) * k]; let d = ''; for (let i = 0; i < TRATTO.N; i += 12) d += (i ? 'L' : 'M') + m(TRATTO.X[i], TRATTO.Z[i]).map(v => v.toFixed(1)).join(' ')
  const M = $('#mappa'); M.setAttribute('viewBox', `-4 -4 108 ${((Math.max(...TRATTO.Z) - z0) * k + 8).toFixed(0)}`); M.innerHTML = `<path d="${d}Z"/>` + bandiere.map(() => '<circle class="f" r="4.6"/>').join('') + '<circle class="io" r="4.4"/>'; cs.mappa = m }
const punti = [...document.querySelectorAll('#mappa .f')], io = $('#mappa .io'), vel = $('#velocita b')
const metti = (c, [x, y]) => { c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)) }
const riga = $('#carica i'), scocca = $('#carica')
function cruscotto() { const k = o.finale ? 1 : o.turbo > 0 ? Math.min(1, o.turbo / 2.2) : o.carica; riga.style.transform = `scaleX(${k.toFixed(3)})`; scocca.className = o.turbo > 0 ? 'va' : o.carica >= SOGLIA ? 'pronta' : ''; if (!consiglio && o.carica >= .5) { consiglio = 1; detto('Ora raddrizza!') } metti(io, cs.mappa(o.x, o.z)); bandiere.forEach((b, i) => { metti(punti[i], cs.mappa(b.x, b.z)); punti[i].classList.toggle('presa', b.presa) }); const v = Math.round(o.v * 3.6) + ''; if (vel.textContent !== v) vel.textContent = v }

// ---------- svolgimento ----------
function azzera() {
  o = nuovaAuto(-16, mio.c); bandiere = nuoveBandiere(); frana = nuovaFrana(); atti = nuoveScene(); teatro?.daccapo(); spettacolo(0); prese = 0; tempo = 0; lento = 1; spinta = 0; regia = 0; nitro = 0; bagnato = 0; infangata = UA.fango.value = 0; immerso = false; vb.y = o.y; UA.polvere.value = .25; comando.via = false
  document.querySelectorAll('#prese li').forEach(l => l.classList.remove('presa')); tetto.forEach(t => t.visible = false); piste.forEach(p => { p.g.visible = p.col.visible = p.an.visible = true; p.volo = 0; p.su.scale.setScalar(1); p.su.rotation.set(0, 0, 0) }); consiglio = 0; detto(''); if (PROVA && A) preparaProva()
}
const detto = t => { const d = $('#detto'); if (d.textContent !== t) d.textContent = t; d.classList.toggle('su', !!t) }
const dorme = ms => new Promise(f => setTimeout(f, ms))
async function parti() {
  if (fase === 'conto' || fase === 'corsa' || $('#via').disabled) return; intero(); suono.avvia(); suono.fermaMusica(); azzera(); fase = 'conto'; $('#ferma').disabled = true; $('#fine').hidden = true; $('#inizio').classList.add('via'); corpo.classList.add('corsa'); scena3d(0, true)
  for (const t of ['3', '2', '1']) { $('#conto').innerHTML = `<span>${t}</span>`; suono.conto(false); await dorme(800) }
  $('#conto').innerHTML = '<span>Via!</span>'; suono.conto(true); fase = 'corsa'; $('#ferma').disabled = false; comando.via = true; if (PROVA) { o.v = 20; o.vx = Math.cos(o.a) * 20; o.vz = Math.sin(o.a) * 20 } suono.suonaMusica(); setTimeout(() => $('#conto').textContent = '', 900)
}
function prendi(i) {
  const b = bandiere[i]; prese++; piste[i].volo = U.tempo.value; piste[i].col.visible = piste[i].an.visible = false; suono.strumenti(prese); $('#prese').children[prese - 1].classList.add('presa')
  if (mio.c.clown) setTimeout(() => suono.trombetta(3, 1.15), 350)
  P.scoppio(b.x, b.y + 2.6, b.z, 90, 6.5, o.vx * .75, o.vz * .75); P.scintille(b.x, b.y + 2, b.z, o.vx * .8, o.vz * .8, 34); urtoOnda.via(b.x, b.y, b.z); suono.presa(prese); ola(.8); lento = .3; navigator.vibrate?.(60)
}
const FESTA = [[1, .62, .02], [.02, .22, .95], [.03, .55, .12], [.85, .05, .03]]
/** la macchina da clown festeggia tutto */
const coriandoli = (n, f = 5) => P.scoppio(o.x, vb.y + 1.6, o.z, ricco ? n : n * .6 | 0, f, o.vx * 1.06, o.vz * 1.06, FESTA)
const durata = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return `${m} ${m === 1 ? 'minuto' : 'minuti'}${r ? ` e ${r} ${r === 1 ? 'secondo' : 'secondi'}` : ''}` }
function arrivo() {
  fase = 'fine'; $('#ferma').disabled = true; inizioFine = U.tempo.value; comando.via = false; corpo.classList.remove('corsa'); const questa = inizioFine, ultimo_ = suono.finale() * 1000, dopo = (ms, f) => setTimeout(() => fase === 'fine' && inizioFine === questa && f(), ms); suono.scoppietti(); suono.carica(0); detto(''); dita.clear(); pollice.classList.remove('su')
  $('#esito').textContent = `Quattro red flag su quattro in ${durata(tempo)}${GARAGE ? ` con ${mio.art} ${mio.nome}` : ''}. Non te ne sfugge una, si vede che hai esperienza.`
  for (const l of [-8, 8]) { const p = punto(0, l); P.scoppio(p.x, p.y + 5, p.z, 130, 9) } 
  dopo(ultimo_, () => { ola(1.2, 4); $('#fine').hidden = false; $('#diploma').focus({ preventScroll: true }); P.scoppio(o.x, o.y + 3.5, o.z, 150, 8, o.vx * .6, o.vz * .6); cs.trema = .4 })     // tutto insieme sull'ultimo colpo della band
  dopo(ultimo_ + 4600, () => suono.festa())
}

// ---------- prova di una scena sola: ?scena=cannone&prova=1 parte poco prima e si ferma poco dopo ----------
const PROVA = (() => { const q = new URLSearchParams(location.search), s = (q.get('scena') ?? '').split(',')[0]; return q.get('prova') && TRATTI[s] ? s : null })()
function preparaProva() {
  o = nuovaAuto(TRATTI[PROVA][0], mio.c); vb.y = o.y; cs.a = o.a; let n = 0
  bandiere.forEach((b, i) => { if (b.s > o.prog) return; b.presa = true; piste[i].g.visible = false; if (tetto[i]) { tetto[i].visible = true; tetto[i].userData.nata = -9 } $('#prese').children[n++].classList.add('presa') }); prese = n
}
function finita() { fermo = true; suono.fermaMusica(); suono.pausa(true); corpo.classList.remove('corsa'); $('#ferma').disabled = true; $('#provata').hidden = false; $('#rivedi').focus({ preventScroll: true }) }

// ---------- frana, o giocolieri nel circo ----------
let inScena = 0
function spettacolo(k) { if (k !== inScena) { inScena = k; MAPPA.palle ? suono.rullo(k) : suono.frana(k) } }
const colpo = (r, d) => MAPPA.palle ? suono.palla(r, d) : suono.masso(r, d)
/** nel circo il pubblico esulta */
const ola = (k, dura) => { if (!MAPPA.pubblico) return; mappa.OLA.value = Math.min(1.6, mappa.OLA.value + k); suono.folla(k, dura) }
function succede(e) {
  const d = e.x === undefined ? 0 : Math.hypot(e.x - o.x, e.z - o.z), l = mescola(.42, .95, ombra), k = ricco ? 1 : .6, scuoti = f => { cs.trema = Math.max(cs.trema, f * Math.max(.15, 1 - d / 45)) }
  if (e.tipo === 'inizio') { spettacolo(1); if (!MAPPA.palle) suono.boato(.5); cs.trema = MAPPA.palle ? .2 : .8; detto(MAPPA.frana); setTimeout(() => $('#detto').textContent === MAPPA.frana && detto(''), 1500); navigator.vibrate?.([80, 60, 120]) }
  else if (e.tipo === 'stacco') nuvolone(P, e.x, e.y, e.z, 5 * k, 1.6, 1.4, l)
  else if (e.tipo === 'volo') { nuvolone(P, e.x, e.y, e.z, 12 * k, 2.4, 2, l); colpo(1.6, 20) }
  else if (e.tipo === 'botta') { nuvolone(P, e.x, e.y - e.r * .4, e.z, (5 + e.r * 4) * k, e.r, 1.1 + e.r * .5, l); P.sassi(e.x, e.y, e.z, o.vx * .12, o.vz * .12, (6 + e.r * 7) * k | 0, l, 6.5); colpo(e.r, d); scuoti(.25 + e.r * .28) }
  else if (e.tipo === 'posa') nuvolone(P, e.x, e.y, e.z, 3 * k, e.r, 1.2, l)
  else if (e.tipo === 'urto') { P.scintille(e.x, e.y, e.z, o.vx * .6, o.vz * .6, 26); P.sassi(e.x, e.y - .6, e.z, o.vx * .5, o.vz * .5, 16, l, 5); suono.botta(Math.min(6, e.r)); cs.trema = Math.max(cs.trema, .8); navigator.vibrate?.(70) }
  else if (e.tipo === 'schiaccia') { nuvolone(P, e.x, e.y, e.z, (6 + e.r * 4) * k, e.r, 1.3, l, o.vx * .4, o.vz * .4); P.sassi(e.x, e.y, e.z, o.vx * .6, o.vz * .6, (14 + e.r * 12) * k | 0, l, 7); if (MAPPA.palle) { suono.scoppio(e.r); P.scoppio(e.x, e.y, e.z, 60, 7, o.vx * .8, o.vz * .8, FESTA) } else suono.masso(e.r, 0); cs.trema = Math.max(cs.trema, .5); vb.vm += .35; navigator.vibrate?.(50) }
  else if (e.tipo === 'pilastro') { colpo(2.2, 5); suono.boato(.35); cs.trema = Math.max(cs.trema, .5) }
  else if (e.tipo === 'rallenta') { lento = .30; attimo = U.tempo.value + .22 }
  else if (e.tipo === 'schianto') { if (!calmo) { regia = U.tempo.value + .95; lento = .42; attimo = U.tempo.value + .70 } suono.boato(1); ola(1, 3); cs.trema = 1.5; navigator.vibrate?.([120, 40, 160]); const p = punto(FRANA.pilastro); nuvolone(P, p.x, p.y + 6, p.z, 60 * k, 9, 3.4, l, o.vx * .5, o.vz * .5) }
  else if (e.tipo === 'pezzo') { massi.troncone(e.i, v1); nuvolone(P, v1.x, quota(v1.x, v1.z), v1.z, 16 * k, 3, 2.6, l, o.vx * .55, o.vz * .55); P.sassi(v1.x, v1.y, v1.z, o.vx * .5, o.vz * .5, 14 * k | 0, l, 8); colpo(2.4, 8); cs.trema = Math.max(cs.trema, .8) }
  else if (e.tipo === 'fine') spettacolo(0)
}

// ---------- fisica, un fotogramma ----------
function simula(dt) {
  if (fase === 'corsa') { tempo += dt } const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n
  for (let k = 0; k < n; k++) {
    if (fase === 'fine' || U.tempo.value < regia) { const p = punto(o.s + 14), a = Math.atan2(p.z - o.z, p.x - o.x) - o.a; comando.sterzo = lim(Math.atan2(Math.sin(a), Math.cos(a)) * 3, -1, 1) }
    passo(o, comando, h); if (fase === 'corsa') { passoFrana(frana, o, h); for (const e of frana.eventi) succede(e); if (teatro) for (const e of passoScene(atti, o, h)) teatro.evento(e, o, atti) } if (o.urto > 2.5 && U.tempo.value - saltata > .35) { saltata = U.tempo.value; suono.botta(o.urto); cs.trema = Math.min(1, o.urto / 6); if (mio.c.clown) suono.trombetta(1, .9); const l = Math.sign(o.lato) * (mio.c.corpo + .05), x = o.x - Math.sin(o.a) * l + Math.cos(o.a) * 1.6, z = o.z + Math.cos(o.a) * l + Math.sin(o.a) * 1.6, y = quota(x, z), f = Math.min(1, o.urto / 6); P.scintille(x, y + .6, z, o.vx * .6, o.vz * .6, 10 + 26 * f | 0); P.sassi(x, y, z, o.vx * .5, o.vz * .5, 10 + 14 * f | 0, .9, 5); for (let i = 0; i < 9; i++) P.polvere(x, y, z, o.vx * .4, o.vz * .4, mescola(.42, .95, ombra), .4, .7) }
    if (o.stacco) { if (mio.c.clown) suono.trombetta(1, 1.3); lento = .36; suono.stacco(); ola(.55); navigator.vibrate?.(30); if (tasti.size + dita.size) detto('') }
    if (o.atterra && mio.c.clown) { suono.trombetta(2, .85); coriandoli(60) }
    if (o.atterra) { const f = o.atterra, l = mescola(.42, .95, ombra); suono.atterra(f); vb.vm -= f * .17; cs.trema = Math.min(1, f / 7); navigator.vibrate?.(50); for (let i = 0; i < (ricco ? 46 : 26); i++) { const a = Math.random() * 6.28, c = Math.cos(a), s = Math.sin(a), k = 3 + Math.random() * 6; P.nasce(o.x + c * 1.5, o.y + .2, o.z + s * 1.5, o.vx * .7 + c * k, .5 + Math.random() * 2.2, o.vz * .7 + s * k, TINTA.polvere[0] * l, TINTA.polvere[1] * l, TINTA.polvere[2] * l, .42, .9, .9 + Math.random() * .8, 4) } P.sassi(o.x, o.y, o.z, o.vx * .6, o.vz * .6, 22, l, 5) }
    if (o.scatto && mio.c.clown) { suono.pernacchia(.6 + .5 * o.scatto); coriandoli(30, 3.4) }
    if (o.scatto) { suono.scatto(o.scatto); pieno = o.scatto; vampata(); cs.trema = .45; vb.vb += .8; navigator.vibrate?.(40); consiglio = 2; detto(''); if (o.finale) { detto('Nitro fino al traguardo!'); setTimeout(() => $('#detto').textContent.startsWith('Nitro') && detto(''), 2200) } }
    if (o.fango > .25 && !immerso) { immerso = true; tuffo() } else if (o.fango < .05) immerso = false
    if (fase === 'corsa') { bandiere.forEach((b, i) => { if (tocca(b, o)) prendi(i) }); if (o.prog >= LUNGHEZZA) arrivo() }
  }
}

/** l'ingresso nel fango: due ali di fango ai lati, qualche schizzo sull'obiettivo e l'auto che si sporca */
function tuffo() {
  const k = Math.min(1, o.v / 26), ca = Math.cos(o.a), sa = Math.sin(o.a), l = mescola(.55, 1.1, ombra); suono.tuffo(k); cs.trema = Math.max(cs.trema, .45 * k); vb.vm -= .5 * k; vb.vb -= .5 * k; infangata = Math.min(1, infangata + .42); navigator.vibrate?.(60)
  for (let i = 0; i < (ricco ? 170 : 90) * k; i++) { const d = Math.random() < .5 ? -1 : 1, x = (1.2 + Math.random() * .9) * A.muso / 2.5, z = d * (.7 + Math.random() * .4) * A.largo, f = d * (2 + Math.random() * 6.5), a = .55 + Math.random() * .4; P.fango(o.x + ca * x - sa * z, vb.y + .1, o.z + sa * x + ca * z, o.vx * a - sa * f, 2 + Math.random() * 5.2, o.vz * a + ca * f, .05 + Math.random() ** 3 * .24, l); if (i % 3 === 0) P.spruzzo(o.x + ca * x - sa * z, vb.y + .2, o.z + sa * x + ca * z, o.vx * a - sa * f * .8, 1.5 + Math.random() * 3.4, o.vz * a + ca * f * .8, .5 + Math.random() * .5, l) }
  if (!calmo) { const v = $('#schizzi'); v.innerHTML = Array.from({ length: 30 }, () => { const s = Math.random() < .5, x = s ? Math.random() * 100 : Math.random() < .5 ? Math.random() * 16 : 84 + Math.random() * 16, y = s ? (Math.random() < .4 ? Math.random() * 14 : 80 + Math.random() * 20) : Math.random() * 100, r = .35 + Math.random() ** 3 * 2.6; return `<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${r.toFixed(1)}vmax;height:${(r * (.7 + Math.random() * .8)).toFixed(1)}vmax;border-radius:${[0, 0, 0, 0].map(() => 35 + Math.random() * 40 | 0).join('% ')}%;rotate:${Math.random() * 360 | 0}deg;animation-delay:${(Math.random() * .12).toFixed(2)}s"></i>` }).join('') }
}

/** l'accensione del nitro: il fuoco sbuca da sotto tutto intorno e alza la sabbia */
function vampata() {
  const ca = Math.cos(o.a), sa = Math.sin(o.a), l = mescola(.42, .95, ombra), n = (ricco ? 46 : 26) * (.6 + .5 * pieno) | 0
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, c = Math.cos(a), s = Math.sin(a), f = 2.5 + Math.random() * 4.5, x = (c * 1.2 - .9) * A.lungo, z = s * .8 * A.largo, X = o.x + ca * x - sa * z, Z = o.z + sa * x + ca * z, y = quota(X, Z), vx = ca * (c * f - 3) - sa * s * f, vz = sa * (c * f - 3) + ca * s * f
    P.fiamma(X, y + .22, Z, o.vx + vx, .2 + Math.random(), o.vz + vz, .26 + Math.random() * .22, .14 + Math.random() * .18); if (i % 2) P.polvere(X, y, Z, o.vx * .7 + vx * 1.3, o.vz * .7 + vz * 1.3, l, .34, .9) }
}

// ---------- scena, un fotogramma ----------
const v1 = new T.Vector3(), v2 = new T.Vector3(); let ombra = 1, strada = [0, 0, 0], resto = 0, pietre = 0, braci = 0, fuoco = 0, zolle = 0, terriccio = 0, attimo = 0, regia = 0
function scena3d(dt, subito) {
  const t = U.tempo.value += dt, ca = Math.cos(o.a), sa = Math.sin(o.a), terra = r => quota(o.x + ca * r.x - sa * r.z, o.z + sa * r.x + ca * r.z), h = A.angoli.map(terra), m = k => subito ? 1 : 1 - Math.exp(-dt * k)
  // telaio appoggiato alle quattro ruote, cassa che ondeggia sulle molle
  const y = (h[0] + h[1] + h[2] + h[3]) / 4, bec = Math.atan((h[0] + h[1] - h[2] - h[3]) / 2 / A.passo), rol = -Math.atan((h[0] + h[2] - h[1] - h[3]) / 2 / -A.carreggiata) * -1
  volo += ((o.aria ? 1 : 0) - volo) * m(o.aria ? 9 : 14); vb.y += ((o.aria ? o.y : y) - vb.y) * (o.aria ? 1 : m(22)); vb.bec += ((o.aria ? Math.atan(o.vy / Math.max(8, o.v)) * .75 : bec) - vb.bec) * m(o.aria ? 5 : 11); vb.rol += ((o.aria ? 0 : rol) - vb.rol) * m(o.aria ? 3 : 11)
  vb.vm += (-vb.molla * 170 - vb.vm * 12) * dt; vb.molla = lim(vb.molla + vb.vm * dt, -.17, .10)
  const mr = lim(o.v * o.volta * .0052, -.075, .075), mb = lim(o.acc * .0052, -.05, .04), q = o.v / VMAX * (.25 + o.fuori), scossa = calmo ? 0 : (Math.sin(t * 31) + Math.sin(t * 47)) * .0035 * q
  vb.vr += ((mr - vb.rollio) * 90 - vb.vr * 9) * dt; vb.rollio += vb.vr * dt; vb.vb += ((mb - vb.becch) * 90 - vb.vb * 10) * dt; vb.becch += vb.vb * dt
  A.tutto.position.set(o.x, vb.y, o.z); A.tutto.rotation.set(vb.rol, -o.a, vb.bec, 'YZX'); A.cassa.position.y = A.raggio + vb.molla + volo * .05; A.cassa.rotation.set(-vb.rollio + scossa, 0, vb.becch + scossa * .6)
  if (mio.c.clown && !calmo) { const k = Math.min(1, o.v / 9) * (1 - volo), q = strada[0] * .62 + (fase === 'attesa' ? t * 2.2 : 0), j = fase === 'attesa' ? .45 : k; A.cassa.position.y += Math.abs(Math.sin(q)) * .075 * j; A.cassa.rotation.x += Math.sin(q) * .045 * j }      // trotterella da una parte all'altra
  for (const p of A.mobili) if (p.gira) p.g.rotation.x = t * 2.4 + strada[0] * .35; else { p.g.rotation.z = Math.min(.5, o.v * .016) + Math.sin(t * 2.1 + p.g.position.z * 3) * .07; p.g.rotation.x = lim(vb.rollio * 2.2, -.3, .3) + Math.sin(t * 1.6 + p.g.position.z * 2) * .06 }
  strada[0] += o.v * dt; const st = Math.atan(o.sterzo * Math.min(4.2, A.passo) / (13 + o.v * o.v * .062)) * 1.6 + lim(-o.deriva * .03, -.2, .2)
  for (const r of A.tutte) { r.r.rotation.z = -(A.piste ? strada[r.z < 0 ? 1 : 2] : strada[0]) / r.raggio; r.s.rotation.y = -st * r.sterza; if (A.molle) { const piano = vb.y + Math.sin(vb.bec) * r.x - Math.sin(vb.rol) * r.z; r.s.position.y = r.y0 + mescola(lim(terra(r) - piano, -A.molle, A.molle), -A.molle * 1.15, volo) } }
  if (A.piste) { const d = o.volta * A.carreggiata / 2; strada[1] += (o.v + d) * dt; strada[2] += (o.v - d) * dt; if (dt) A.piste.muovi(strada[1], strada[2]) }
  for (const g of A.code) g.rotation.y += (lim(st * 1.3, -.5, .5) - g.rotation.y) * m(4)
  ombra += (statico(o.x, o.z, vb.y) - ombra) * m(7); U.ombra.value = mescola(.06, 1, ombra); UA.stop.value += ((o.frena || fase !== 'corsa' ? 1 : 0) - UA.stop.value) * m(14); const giroFatto = fase === 'attesa' ? 0 : lim(o.prog / LUNGHEZZA, 0, 1); UA.polvere.value = mescola(.25, .85, giroFatto); if (dt || subito) ora(liscio(.28, .95, giroFatto)); fari.position.set(o.x + ca * A.muso, vb.y + 1.15, o.z + sa * A.muso); fari.target.position.set(o.x + ca * 22, vb.y + .1 + Math.sin(vb.bec) * 18, o.z + sa * 22)

  // bandiere
  bandiere.forEach((b, i) => {
    const p = piste[i]; if (!p.g.visible) return; sventola(p.u, dt * (p.volo ? 9 : 6.2))
    if (p.volo) {       // si sfila da terra e vola al suo posto sul portapacchi
      const e = Math.min(1, (t - p.volo) / .55), k = e * e * (3 - 2 * e); A.dentro.updateWorldMatrix(true, false); v1.copy(tetto[i].position).applyMatrix4(A.dentro.matrixWorld); p.g.position.set(mescola(b.x, v1.x, k), mescola(b.y, v1.y, k) + Math.sin(e * Math.PI) * 2.6, mescola(b.z, v1.z, k)); p.su.scale.setScalar(mescola(1, .3, k)); p.su.rotation.set(0, e * 7, Math.sin(e * Math.PI) * .7)
      if (e >= 1) { p.g.visible = false; tetto[i].visible = true; tetto[i].userData.nata = t; P.scintille(v1.x, v1.y + .8, v1.z, o.vx, o.vz, 12) } return }
    p.g.position.set(b.x, b.y, b.z); p.t.rotation.y = .5 + Math.sin(t * .6 + i) * .25; const d = Math.hypot(o.x - b.x, o.z - b.z); p.luce.uniforms.uA.value = liscio(8, 45, d); p.an.scale.setScalar(1 + .14 * Math.sin(t * 5)); p.an.material.opacity = .75 * liscio(4, 14, d) })
  tetto.forEach(g => { if (!g.visible) return; const e = t - g.userData.nata, k = e < .7 ? 1 + 1.1 * Math.exp(-e * 7) * Math.sin(e * 17) - Math.exp(-e * 9) : 1; g.scale.setScalar(Math.max(.01, k)); g.rotation.z = lim(o.v * .006 + vb.becch, 0, .2); const u = g.userData.u; u.forza.value += ((.55 + .55 * o.v / VMAX) - u.forza.value) * m(2); sventola(u, dt * (4.2 + 5.2 * u.forza.value)) })
  mondo.anima?.(t, dt, o); mondo.mongolfiere.forEach((g, i) => { g.position.y = g.userData.y + Math.sin(t * .17 + i * 2) * 4; g.rotation.y = t * .03 + i })

  // polvere, ghiaia sparata nelle derapate, granelli nell'aria
  if (dt > 0) {
    const der = Math.abs(o.deriva), sgomma = o.v < 11 && o.acc > 3 ? 1 : 0, l = mescola(.42, .95, ombra), dietro = i => { const r = A.angoli[i], x = o.x + ca * (r.x - .3) - sa * r.z, z = o.z + sa * (r.x - .3) + ca * r.z; return [x, quota(x, z), z] }
    if (!o.aria) resto += dt * (MAPPA.polvere ?? 1) * (1 - Math.min(1, bagnato * 1.6)) * (o.v * (1.3 + 1.7 * o.fuori + Math.min(3, der * .7)) + sgomma * 46) * (ricco ? 1.35 : .8); while (resto > 1) { resto--; const [x, y, z] = dietro(Math.random() < .5 ? 2 : 3), f = Math.min(1, o.v / 20), k = sgomma ? -2.5 : (.45 + .25 * Math.random()) * o.v; P.polvere(x, y, z, ca * k, sa * k, l, .26 + .16 * f + .14 * Math.min(1, der * .4) + .16 * sgomma, .8 + Math.random() * .7) }
    if (!o.aria) pietre += dt * ((der > .9 ? der * 13 : 0) + o.fuori * o.v * 1.1 + sgomma * 60) * (ricco ? 1 : .6); while (pietre > 1) { pietre--; const [x, y, z] = dietro(Math.random() < .5 ? 2 : 3), q = o.deriva * 1.6; P.sassi(x, y, z, o.vx * .45 - ca * 3 - sa * q, o.vz * .45 - sa * 3 + ca * q, 1, l) }
    // fango: finche' ci si sta dentro le ruote lo alzano ai lati, uscendo ne perdono ancora un po'
    bagnato = Math.max(o.fango, bagnato - dt * .8); UA.fango.value += (infangata - UA.fango.value) * m(5); UF.auto.value.set(o.x, o.z, UF.auto.value.z + (o.fango * Math.min(1, o.v / 12) - UF.auto.value.z) * m(o.fango > .1 ? 10 : 1.2), 0)
    if (bagnato > .05 && !o.aria) { zolle += dt * o.v * (o.fango > .1 ? 9.5 : 1.8 * bagnato) * (ricco ? 1 : .55); while (zolle > 1) { zolle--; const r = A.ruote[Math.random() * A.ruote.length | 0], d = Math.sign(r.z), z = r.z + d * .1, x = r.x + (o.fango > .1 ? .2 : -.35), f = d * (o.fango > .1 ? 1 + Math.random() * 5 : Math.random()), a = o.fango > .1 ? .45 + Math.random() * .4 : .35 + Math.random() * .3; P.fango(o.x + ca * x - sa * z, vb.y + .15, o.z + sa * x + ca * z, o.vx * a - sa * f, 1.2 + Math.random() * 3.6, o.vz * a + ca * f, .04 + Math.random() ** 3 * .20, l * 1.15); if (o.fango > .1 && Math.random() < .28) P.spruzzo(o.x + ca * x - sa * z, vb.y + .15, o.z + sa * x + ca * z, o.vx * a - sa * f * .7, 1 + Math.random() * 2, o.vz * a + ca * f * .7, .4 + Math.random() * .4, l) } }
    // nitro: mentre si carica scintillano le ruote dietro, quando spinge il fuoco esce da sotto la macchina e corre all'indietro
    nitro += ((o.turbo > 0 ? .72 + .28 * pieno : 0) - nitro) * m(o.turbo > 0 ? 16 : 6)
    const suolo = (x, z) => { const X = o.x + ca * x - sa * z, Z = o.z + sa * x + ca * z; return [X, o.aria ? vb.y : quota(X, Z), Z] }
    if (o.carica > .12) { braci += dt * (25 + 60 * o.carica) * (ricco ? 1 : .6); while (braci > 1) { braci--; const [x, y, z] = dietro(Math.random() < .5 ? 2 : 3); P.brace(x, y + .1, z, o.vx * .55 + (Math.random() - .5) * 5, 1 + Math.random() * 3, o.vz * .55 + (Math.random() - .5) * 5, o.carica, .10 + .08 * o.carica, .25 + Math.random() * .3) } }
    if (nitro > .06) { fuoco += dt * 105 * nitro * (ricco ? 1 : .6); while (fuoco > 1) { fuoco--; const via = 7 + 7 * Math.random(), z = (Math.random() - .5) * 1.5 * A.largo, x = (-1.5 - Math.random() * 1.1) * A.lungo - via * dt * Math.random(), [X, y, Z] = suolo(x, z), l = z * .9 + (Math.random() - .5)
        P.fiamma(X, y + .16 + Math.random() * .22, Z, o.vx - ca * via - sa * l, (o.aria ? o.vy : 0) + Math.random() * .5, o.vz - sa * via + ca * l, .20 + .20 * Math.random(), .16 + Math.random() * .20)
        if (Math.random() < .5) { const f = (Math.random() - .5) * 7; P.nasce(X, y + .12, Z, o.vx * .62 - sa * f, .8 + Math.random() * 2.6, o.vz * .62 + ca * f, 1, .42 + Math.random() * .3, .10, 1, .09 + Math.random() * .08, .3 + Math.random() * .4, 0, 3, 9, y + .03) } } }
    A.fuochi(nitro, liscio(.6, .9, pieno))
    { const f = nitro > .06, k = f ? nitro * .95 : o.carica > .12 ? .12 + .38 * o.carica : 0; A.sotto(k * (1 - volo * .75) * mescola(1.25, .8, ombra), 1, f ? .34 : o.carica > .8 ? .10 : .50, f ? .06 : o.carica > .8 ? .03 : .08) }
    if (frana.attiva && o.prog < FRANA.a) {     // la valle si riempie di polvere alle spalle e ne cade dalle pareti davanti
      cs.trema = Math.max(cs.trema, .22); terriccio += dt * (ricco ? 46 : 24); while (terriccio > 1) { terriccio--; if (Math.random() < .5) { const p = punto(o.s - 3 - Math.random() * 9, (Math.random() - .5) * 2 * (o.w - 2)); nuvolone(P, p.x, p.y, p.z, 1, 1, 2.4, l, o.vx * .72, o.vz * .72) } else { const q = (Math.random() < .5 ? -1 : 1) * (o.w + Math.random() * 3 - 1), p = punto(o.s + 12 + Math.random() * 55, q); nuvolone(P, p.x, quota(p.x, p.z) + 1 + Math.random() * 3, p.z, 1, .5, 1.3, l) } } }
    P.passo(dt); aria.uV.value.lerp(v1.set(o.vx, 0, o.vz), m(6)); aria.uA.value += ((fase === 'corsa' ? .10 + .42 * (o.v / VMAX) ** 2 + .4 * nitro : .10) * mescola(.45, 1, ombra) - aria.uA.value) * m(3)
  }
  massi.passo(frana); teatro?.passo(atti, o, vb.y, t, dt, fase); vortici.forEach(f => f(t)); urtoOnda.passo(o.x, vb.y, o.z)

  // sole che segue l'auto, agganciato alla griglia dell'ombra per non farla tremolare
  const pg = 52 / sole.shadow.mapSize.x * 4; v1.set(o.x + ca * 8, vb.y, o.z + sa * 8); v1.x = Math.round(v1.x / pg) * pg; v1.y = Math.round(v1.y / pg) * pg; v1.z = Math.round(v1.z / pg) * pg; sole.target.position.copy(v1); sole.position.copy(v1).addScaledVector(SOLE, 70)
  camera(dt, t, subito); U.soleVista.value.copy(SOLE).transformDirection(cam.matrixWorldInverse); sfondo.position.set(0, 0, 0)
}
function camera(dt, t, subito) {
  const alto = cam.aspect < 1, K = mio.vista, suo = fase === 'corsa' && teatro?.camera(cam, atti, o, vb.y, t, alto, K), m = k => subito ? 1 : 1 - Math.exp(-dt * k)
  if (fase === 'attesa' || fase === 'fine') {
    const e = fase === 'fine' ? t - inizioFine : 0, a = fase === 'fine' ? cs.a0 ?? (cs.a0 = cs.a + Math.PI) : o.a, g = fase === 'fine' ? a + e * (calmo ? .06 : .30) : a + (GARAGE ? alto ? .56 : .72 : 2.55) + Math.sin(t * .12) * .35, d = alto ? (fase === 'fine' ? 13.5 : GARAGE ? 13.4 : 9.6) : fase === 'fine' ? 11 : 7.6, h = (fase === 'fine' ? 2.6 : 1.7) * K
    v1.set(o.x + Math.cos(g) * d * K, 0, o.z + Math.sin(g) * d * K); v1.y = Math.max(vb.y + h, quota(v1.x, v1.z) + .7); v2.set(o.x, vb.y + (alto ? (fase === 'fine' ? -1.3 : GARAGE ? -3.1 : -.7) : .55) * K, o.z); if (!alto) { const k = (fase === 'fine' ? 2.6 : 1.9) * K; v2.x -= Math.sin(g) * k; v2.z += Math.cos(g) * k }
    const k = fase === 'fine' ? m(2.2) : 1; cs.pos.lerp(v1, k); cs.mira.lerp(v2, fase === 'fine' ? m(5) : 1); cs.fov += ((alto ? 56 : 44) - cs.fov) * k
  } else {
    cs.a0 = undefined; const av = o.v > 3 ? Math.atan2(o.vz, o.vx) : o.a, da = Math.atan2(Math.sin(av - cs.a), Math.cos(av - cs.a)); cs.a += da * m(3.6); const v = o.v / VMAX, d = ((alto ? 7.8 : 6.3) + v * 1.3) * K, c = Math.cos(cs.a), s = Math.sin(cs.a)
    v1.set(o.x - c * d, 0, o.z - s * d); v1.y = Math.max(vb.y + (alto ? 3.5 : 2.9) * K, quota(v1.x, v1.z) + 1.2); cs.pos.x = v1.x; cs.pos.z = v1.z; cs.pos.y += (v1.y - cs.pos.y) * m(o.aria ? 2.2 : 6); v2.set(o.x + c * 7, vb.y + (alto ? .9 : 1.25) * K, o.z + s * 7); cs.mira.x = v2.x; cs.mira.z = v2.z; cs.mira.y += (v2.y - cs.mira.y) * m(o.aria ? 3.5 : 8); cs.fov += ((alto ? 64 : 50) + Math.min(1.2, v * v) * 13 + Math.min(4, Math.abs(o.deriva)) + 10 * nitro - cs.fov) * m(o.turbo > 0 ? 5 : 3)
  }
  cs.trema *= Math.exp(-dt * 5); const w = calmo ? 0 : cs.trema * .12 + (fase === 'corsa' ? o.fuori * o.v / VMAX * .018 : 0); cam.position.copy(cs.pos); cam.position.y += Math.sin(t * 43) * w; cam.position.x += Math.sin(t * 37) * w * .6; cam.fov = cs.fov; cam.lookAt(cs.mira)
  if (suo) suo()
  else if (fase === 'corsa' && t < regia) {     // stacco: l'auto in fuga e la valle che le crolla dietro
    const c = Math.cos(o.a), s = Math.sin(o.a), d = (alto ? 12 : 8.5) * K; cam.position.set(o.x + c * d - s * 1.6, vb.y + 1.7 * K, o.z + s * d + c * 1.6); cam.position.y = Math.max(cam.position.y + Math.sin(t * 43) * cs.trema * .05, quota(cam.position.x, cam.position.z) + .8); cam.fov = alto ? 72 : 52; cam.lookAt(o.x - c * 12, vb.y + (alto ? 5.5 : 4.6), o.z - s * 12) } cs.piega = (cs.piega || 0) + ((fase === 'corsa' && !calmo ? lim(o.volta * o.v * .0042, -.05, .05) : 0) - (cs.piega || 0)) * m(4); cam.rotateZ(-cs.piega); aria.uC.value.copy(cam.position); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
}

function misura() { const w = innerWidth, h = innerHeight; R.setPixelRatio(densita); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (P) { P.uH.value = h * densita / 2 / Math.tan(cam.fov * Math.PI / 360); if (MAPPA.pubblico) mappa.ALTEZZA.value = P.uH.value } }
addEventListener('resize', () => { misura(); if (fermo) R.render(S, cam) })
let lenti = 0, conta = 0, ruggito = 1
function giro(ora) {
  requestAnimationFrame(giro); if (document.hidden || fermo) { ultimo = ora; return } const vero = Math.min(.05, (ora - ultimo) / 1000 || 0), gr = ora - ultimo; ultimo = ora
  if (gr < 200) { conta++; if (gr > 25) lenti++; if (conta >= 90) { if (lenti > 45 && densita > .75) { densita = Math.max(.75, densita * .84); cali++; misura() } else if (!lenti && densita < PIENA && cali < 4) { densita = Math.min(PIENA, densita * 1.12); misura() } conta = lenti = 0 } }     // se il telefono arranca si abbassa la risoluzione, e risale se era solo un momento
  if (U.tempo.value > attimo) lento += (1 - lento) * Math.min(1, vero * 2.2); const dt = vero * lento; leggiComandi(); if (fase !== 'attesa') simula(dt); scena3d(dt); if (fase === 'corsa') cruscotto(); suono.carica(fase === 'corsa' ? o.carica : 0); ruggito += ((o.finale ? .55 : 1) - ruggito) * Math.min(1, dt * .8); suono.nitro(fase === 'corsa' ? nitro * ruggito : 0); suono.ovatta(fase === 'corsa' ? Math.min(lento, teatro?.ovatta ?? 1) : 1); if (suono.guida(o.v, o.acc + (o.turbo > 0 ? 4 : 0), o.fuori, o.deriva, fase === 'corsa' || fase === 'conto' || (fase === 'fine' && o.v > .5), dt, vb.bec, o.aria)) vb.vb -= .35; R.render(S, cam); if (fase === 'corsa') teatro?.specchio(R, S, atti, o, vb.y, U.tempo.value, mio.vista); if (PROVA && fase === 'corsa' && o.prog > TRATTI[PROVA][1]) finita()
}
document.addEventListener('visibilitychange', () => { pausa(true); suono.pausa(document.hidden || fermo) })

// ---------- diploma ----------
async function diploma() {
  const L = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = L; c.height = H
  // una foto apposta, dell'auto con le quattro bandiere
  const g = o.a + 2.12, k = new T.PerspectiveCamera(38, L / 860, .15, 3200); k.position.set(o.x + Math.cos(g) * 9.4 * mio.vista, vb.y + 2.3 * mio.vista, o.z + Math.sin(g) * 9.4 * mio.vista); k.position.y = Math.max(k.position.y, quota(k.position.x, k.position.z) + .8); k.lookAt(o.x, vb.y + 1.35 * mio.vista, o.z); k.updateMatrixWorld(); U.soleVista.value.copy(SOLE).transformDirection(k.matrixWorldInverse)
  P.m.visible = false; R.setPixelRatio(1); R.setSize(L, 860, false); R.render(S, k); x.drawImage(R.domElement, 0, 0); P.m.visible = true; misura(); R.render(S, cam)
  x.fillStyle = '#fff1dc'; x.fillRect(0, 860, L, H - 860); x.fillStyle = '#d3160c'; x.fillRect(0, 846, L, 14); const q = 30; for (let i = 0; i < L / q; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#1b120c' : '#fff1dc'; x.fillRect(i * q, H - 60 + j * q, q, q) }
  x.textBaseline = 'alphabetic'; x.fillStyle = '#d3160c'; x.font = `italic 900 60px ${CARATTERE}`; x.fillText('RED FLAG RALLY', 64, 952); x.fillStyle = '#1b120c'; x.font = `italic 900 104px ${CARATTERE}`; const riga = (t, y, max) => { let s = 104; while (x.measureText(t).width > max) x.font = `italic 900 ${--s}px ${CARATTERE}`; x.fillText(t, 62, y) }; riga('Le ha prese tutte', 1068, L - 124)
  x.font = '400 38px "Avenir Next","Segoe UI",system-ui,sans-serif'; x.fillText(`Quattro red flag su quattro in ${durata(tempo)}${GARAGE ? ` con ${mio.art} ${mio.nome}` : ''}.`, 64, 1146, L - 128); x.fillText('Un talento raro, confermato anche questa volta.', 64, 1200, L - 128)
  const b = await new Promise(f => c.toBlob(f, 'image/jpeg', .92)), f = new File([b], 'red-flag-rally.jpg', { type: 'image/jpeg' })
  if (tocco && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }) } catch { /* condivisione annullata */ } return b } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return b
}

// ---------- schermo intero sul telefono: il browser lo concede solo dopo un tocco, quindi al primo e poi a ogni partenza ----------
let chiede = null
const intero = () => { const h = document.documentElement, f = h.requestFullscreen ?? h.webkitRequestFullscreen; if (!tocco || !f || document.fullscreenElement) return Promise.resolve(); return chiede ??= Promise.resolve(f.call(h, { navigationUI: 'hide' })).catch(() => {}).finally(() => chiede = null) }
addEventListener('click', intero, { once: true, capture: true })
// il consiglio di girare il telefono, toccandolo, lo gira anche se la rotazione automatica e' spenta (dove il browser lo permette)
$('#gira').addEventListener('click', () => intero().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}))

// ---------- scelta del veicolo ----------
const pronte = new Map()
/** scarica un veicolo e gli monta bandiere e fuochi; la seconda volta e' gia' pronto */
function prepara(v, avanza = () => {}) {
  if (!pronte.has(v.id)) pronte.set(v.id, caricaAuto(v.id, avanza).then(a => {
    a.sotto = bagliore(a.tutto, a.lungo, a.largo); a.fuochi = getti(a.tutto, a.lungo, a.largo, a.raggio / .44)
    a.tetto = a.tetto.map((p, i) => { const g = bandieraAuto(i); g.position.fromArray(p); g.visible = false; a.dentro.add(g); return g }); return a }).catch(e => { pronte.delete(v.id); throw e }))
  return pronte.get(v.id)
}
function inPista(v, a) { if (A) S.remove(A.tutto); A = a; tetto = a.tetto; UA.scala.value = a.scala; S.add(a.tutto); mio = v; VMAX = v.c.vmax; suono.usaVoce(v.voce, v.c.vmax + v.c.turbo) }
let voluto = mio.id
const via = (t, si) => { $('#via').textContent = t; $('#via').disabled = !si }
function scheda(v) {
  $('#nome').textContent = v.nome; $('#tipo').textContent = `${v.tipo}. ${v.detto}`; $('#pregi').innerHTML = pregi(v).map(([n, k]) => `<li><span>${n}</span><i role="img" aria-label="${Math.round(k * 10)} su 10"><b style="width:${(k * 100).toFixed(0)}%"></b></i></li>`).join('')
  for (const b of $('#parco').children) { const si = b.dataset.id === v.id; b.setAttribute('aria-pressed', si); if (si) { const p = $('#parco'); p.scrollTo({ left: b.offsetLeft - (p.clientWidth - b.offsetWidth) / 2, behavior: calmo ? 'auto' : 'smooth' }) } }
}
async function scegli(id) {
  const v = cerca(id); if (!v || fase !== 'attesa' || id === voluto) return; voluto = id; scheda(v); via('Arriva dal garage', false)
  try { const a = await prepara(v); if (voluto !== id) return; inPista(v, a); ricorda(id); history.replaceState(null, '', location.pathname + location.search + '#' + id); azzera(); scena3d(0, true); via('Parti', true) }
  catch { if (voluto === id) { voluto = mio.id; scheda(mio); via('Parti', true); $('#aiuto').textContent = `${v.nome} non è arrivato. Controlla la connessione e riprova.` } }
}
function garage() { pausa(false); fase = 'attesa'; suono.fermaMusica(); corpo.classList.remove('corsa'); $('#ferma').disabled = true; $('#fine').hidden = true; $('#conto').textContent = ''; azzera(); scena3d(0, true); $('#inizio').classList.remove('via') }
if (GARAGE) {
  $('#parco').innerHTML = VEICOLI.map(v => `<button type="button" data-id="${v.id}" aria-label="${v.nome}"><img src="img/garage/${v.id}.webp" alt="" draggable="false"></button>`).join(''); scheda(mio)
  $('#parco').addEventListener('click', e => { const b = e.target.closest('button'); if (b) scegli(b.dataset.id) })
  const vicino = d => { const i = VEICOLI.findIndex(v => v.id === voluto); scegli(VEICOLI[(i + d + VEICOLI.length) % VEICOLI.length].id) }
  $('#prima').addEventListener('click', () => vicino(-1)); $('#dopo').addEventListener('click', () => vicino(1))
  addEventListener('keydown', e => { if (fase === 'attesa' && A && !e.repeat) { if (e.code === 'ArrowLeft') vicino(-1); if (e.code === 'ArrowRight') vicino(1) } }); addEventListener('hashchange', () => scegli(location.hash.slice(1)))
  for (const a of document.querySelectorAll('#mappe a')) a.addEventListener('click', e => { e.preventDefault(); if (!a.hasAttribute('aria-current')) location.href = a.href + '#' + voluto })
  for (const b of document.querySelectorAll('.cambia')) b.addEventListener('click', garage)
}

// ---------- avvio ----------
suono.usaBrano(MAPPA.brano)
$('#via').addEventListener('click', parti); $('#ferma').addEventListener('click', () => pausa(true)); $('#rivedi')?.addEventListener('click', () => { $('#provata').hidden = true; fermo = false; suono.pausa(false); fase = 'attesa'; parti() }); $('#riprendi').addEventListener('click', () => { intero(); pausa(false) }); $('#daccapo').addEventListener('click', () => { pausa(false); fase = 'attesa'; parti() }); $('#ancora').addEventListener('click', parti); $('#diploma').addEventListener('click', diploma)
$('#audio').addEventListener('click', e => { const b = e.currentTarget, m = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', m); b.setAttribute('aria-label', m ? 'Riattiva il suono' : 'Togli il suono'); suono.muto(m); b.blur() })
const sfondo = cielo(), barra = $('#barra i'), parte = { m: 0, a: 0 }, segna = () => { barra.style.width = (parte.m * 60 + parte.a * 40) + '%' }
try {
  misura(); const ES = new T.Scene(), c2 = cielo(); c2.material.toneMapped = false; ES.add(c2); const suolo = new T.Mesh(new T.CircleGeometry(9, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: LUCE.suolo[0] })); suolo.position.y = -.6; ES.add(suolo); const pm = new T.PMREMGenerator(R), G0 = new T.Color(LUCE.suolo[0]), G1 = new T.Color(LUCE.suolo[1]); for (const k of [0, .25, .5, .75, 1]) { tramonta(k); suolo.material.color.lerpColors(G0, G1, k); ambienti.push(pm.fromScene(ES, .015, .1, 50, { size: 128 }).texture) } ora(0); S.add(sfondo)
  const auto = prepara(mio, v => { parte.a = v; segna() })
  mondo = await costruisci(S, async v => { parte.m = v; segna(); await new Promise(f => setTimeout(f)) }, ricco); inPista(mio, await auto); parte.a = 1
  piste = bandiere.map((_, i) => { const p = bandieraPista(i); S.add(p.g); return p }); P = new Particelle(S, ricco ? 1500 : 700); aria = granelli(S, ricco ? 520 : 260); urtoOnda = onda(S); massi = crollo(S, mondo.sole, ricco, mondo); teatro = creaTeatro({ S, mondo, P, suono, ricco, calmo, detto, ola, spettacolo, conto: t => $('#conto').innerHTML = t ? `<span>${t}</span>` : '', regia: d => regia = U.tempo.value + d, lento: (v, d) => { lento = v; attimo = U.tempo.value + d }, trema: v => cs.trema = Math.max(cs.trema, v), vibra: m => navigator.vibrate?.(m) })
  vortici = MAPPA.vortici.map(([s, l]) => { const p = punto(s, l); return mulinello(S, p.x, p.z, P.uH, ricco ? 260 : 140) })
  misura(); scena3d(0, true); tetto.forEach(t => t.visible = true); R.compile(S, cam); R.render(S, cam); tetto.forEach(t => t.visible = false)
  corpo.classList.remove('attesa'); corpo.classList.add('pronto'); parte.m = 1; segna(); via('Parti', true); if (GARAGE) scheda(mio); if (PROVA) { azzera(); scena3d(0, true) } requestAnimationFrame(giro)
} catch (e) { $('#via').textContent = MAPPA.chiuso; $('#aiuto').textContent = 'Prova a ricaricare la pagina, magari da un browser più recente.'; $('#barra').hidden = true; window.rallyErrore = e }

// appiglio per le prove: fa avanzare il gioco senza aspettare lo schermo
window.rally = { scegli, giro, get teatro() { return teatro }, get atti() { return atti }, get mio() { return mio }, get A() { return A }, get o() { return o }, get frana() { return frana }, get fase() { return fase }, get bandiere() { return bandiere }, get tempo() { return tempo }, S, R, cam, cs, U, punto, diploma, azzera, forza(f) { fase = f; comando.via = f === 'corsa' }, ora, avanza(s, pilota) { for (let t = 0; t < s && (fase === 'corsa' || !pilota); t += 1 / 60) { if (pilota) comando.sterzo = pilota(o, bandiere); simula(1 / 60); scena3d(1 / 60) } R.render(S, cam) }, vai(s) { o = nuovaAuto(s, mio.c); if (s < FRANA.da) frana = nuovaFrana(); o.v = 24; o.vx = Math.cos(o.a) * 24; o.vz = Math.sin(o.a) * 24; vb.y = o.y; cs.a = o.a; scena3d(0, true); R.render(S, cam) } }
