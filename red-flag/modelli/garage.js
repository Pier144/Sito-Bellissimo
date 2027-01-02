// Garage: l'elenco di tutti i veicoli. Cresce da solo, ogni cartella esportata diventa una scheda.
const $ = s => document.querySelector(s), senza = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const st = { cerca: '', categoria: '', ordine: 'recenti', modo: 'foto', ...(() => { try { return JSON.parse(localStorage.getItem('garage') || '{}') } catch { return {} } })(), cerca: '' }
let parco = [], azioni = {}, attuale = null
const file = (v, f) => `veicoli/${encodeURIComponent(v.cartella)}/${f}?v=${v.versioneImmagini}`, metri = v => parseFloat(((v.misure || []).find(m => m[0] === 'Lunghezza')?.[1] || '0').replace(',', '.'))
const ORDINI = { recenti: (a, b) => b.versione - a.versione, nome: (a, b) => a.nome.localeCompare(b.nome, 'it'), lunghezza: (a, b) => metri(b) - metri(a) }

export function preparaGarage(elenco, az) {
  parco = elenco; azioni = az; if (st.categoria && !parco.some(v => v.categoria === st.categoria)) st.categoria = ''
  $('#gaCerca').oninput = e => { st.cerca = e.target.value; disegna() }; $('#gaOrdine').value = st.ordine; $('#gaOrdine').onchange = e => { st.ordine = e.target.value; disegna() }
  document.querySelectorAll('#gaModo button').forEach(b => b.onclick = () => { st.modo = b.dataset.v; disegna() })
  $('#gaCerca').onkeydown = e => { if (e.key === 'Enter') { const v = visibili()[0]; if (v) azioni.apri(v) } if (e.key === 'Escape' && st.cerca) { e.stopPropagation(); e.target.value = st.cerca = ''; disegna() } }
  $('#gaLista').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0 }; if (!(e.key in d)) return; const L = [...document.querySelectorAll('.scheda .apri')], i = L.indexOf(document.activeElement.closest('.scheda')?.querySelector('.apri')); if (i < 0) return; const y = L[i].getBoundingClientRect().top, col = L.filter(b => Math.abs(b.getBoundingClientRect().top - y) < 4).length, n = i + (d[e.key] || (e.key === 'ArrowDown' ? col : -col)); if (L[n]) { e.preventDefault(); L[n].focus() } }
  disegna()
}
const visibili = () => { const p = senza(st.cerca).split(/\s+/).filter(Boolean); return parco.filter(v => (!st.categoria || v.categoria === st.categoria) && p.every(q => senza([v.nome, v.descrizione, v.categoria, v.cartella, ...(v.misure || []).flat()].join(' ')).includes(q))).sort(ORDINI[st.ordine] || ORDINI.recenti) }
function el(tag, attr = {}, ...figli) { const e = document.createElement(tag); for (const k in attr) k in e && k !== 'style' ? e[k] = attr[k] : e.setAttribute(k, attr[k]); e.append(...figli.filter(f => f != null)); return e }
function disegna() {
  try { localStorage.setItem('garage', JSON.stringify({ categoria: st.categoria, ordine: st.ordine, modo: st.modo })) } catch { /* memoria non disponibile */ }
  const cat = [...new Set(parco.map(v => v.categoria))].sort((a, b) => a.localeCompare(b || '', 'it')), L = visibili(), G = $('#gaCategorie'); G.hidden = cat.length < 2; G.replaceChildren(...['', ...cat].map(c => { const n = c ? parco.filter(v => v.categoria === c).length : parco.length, b = el('button', { onclick: () => { st.categoria = c; disegna() } }, c || 'Tutti', el('small', {}, String(n))); b.setAttribute('aria-pressed', st.categoria === c); return b }))
  document.querySelectorAll('#gaModo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.modo)); const scala = st.modo === 'scala', U = $('#gaLista'); U.className = scala ? 'scala' : 'foto'
  // in scala un metro vale lo stesso numero di pixel per tutti, e il piu' lungo riempie la scheda
  const lungo = Math.max(...parco.map(v => v.profilo?.[0] || 0), 1), alto = Math.max(...L.map(v => v.profilo?.[1] || 0), 1); U.style.setProperty('--lungo', lungo); U.style.setProperty('--alto', alto)
  U.replaceChildren(...L.map(v => {
    const img = el('img', { alt: '', loading: 'lazy', decoding: 'async', src: scala && v.profilo ? file(v, 'profilo.webp') : file(v, 'anteprima.jpg') }); img.onerror = () => { img.remove() }; if (scala && v.profilo) { img.style.setProperty('--l', v.profilo[0]); img.style.setProperty('--h', v.profilo[1]) }
    const apri = el('button', { className: 'apri', onclick: () => azioni.apri(v) }, el('span', { className: 'quadro' }, img), el('strong', {}, v.nome), el('span', { className: 'cosa' }, v.descrizione)); if (attuale === v.cartella) apri.setAttribute('aria-current', 'true')
    const mis = (v.misure || []).slice(0, 3).map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))), guida = el('button', { className: 'prova', onclick: () => azioni.guida(v), disabled: !v.guida, title: v.guida ? '' : 'Per guidarlo va esportato con la parte guida' }, 'Guida'); guida.setAttribute('aria-label', 'Guida ' + v.nome)
    return el('li', { className: 'scheda' }, apri, el('div', { className: 'piede' }, el('dl', {}, ...mis), guida))
  }))
  $('#gaVuoto').hidden = L.length > 0; $('#gaQuanti').textContent = L.length === parco.length ? (parco.length === 1 ? 'Un veicolo' : parco.length + ' veicoli') : L.length + ' su ' + parco.length
}
/** Codici da inquadrare col telefono. Il pulsante compare solo se il server e' aperto alla rete. */
export async function preparaTelefono() {
  const L = await fetch('telefono.json').then(r => r.json()).catch(() => []); if (!L.length) return; const { disegnaQr } = await import('./qr.js'), D = $('#gaTelefono'), b = $('#gaVaiTelefono'); b.hidden = false; b.onclick = () => D.showModal(); $('#gaChiudi').onclick = () => D.close(); D.onclick = e => { if (e.target === D) D.close() }
  $('#gaCodici').replaceChildren(...L.map(t => { const c = el('canvas'); disegnaQr(c, t.url); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Codice QR per ' + t.nome); return el('li', {}, c, el('strong', {}, t.nome), el('span', {}, t.nome === 'Tailscale' ? 'Funziona anche fuori casa, con Tailscale acceso sul telefono.' : 'Il telefono deve essere sullo stesso Wi-Fi.'), el('a', { href: t.url }, t.url.replace(/^https?:\/\//, ''))) }))
}
export function mostraGarage(si, cartella) { attuale = cartella ?? attuale; $('#garage').hidden = !si; document.body.classList.toggle('in-garage', si); if (si) { disegna(); if (!matchMedia('(pointer: coarse)').matches) (document.querySelector('.apri[aria-current=true]') || $('#gaCerca')).focus({ preventScroll: false }) } }
/** Il veicolo accanto, nell'ordine scelto nel garage. */
export function vicino(cartella, passo) { const L = parco.slice().sort(ORDINI[st.ordine] || ORDINI.recenti), i = L.findIndex(v => v.cartella === cartella); return L[(i + passo + L.length) % L.length] }
