// Telefono o computer: qui si decide una volta sola. ?leggero e ?pieno nell'indirizzo forzano la scelta, ?tocco mostra i comandi touch.
const q = new URLSearchParams(location.search)
export const TOCCO = q.has('tocco') || matchMedia('(pointer: coarse)').matches
export const LEGGERO = true   // sul sito ci sono solo i modelli leggeri
if (TOCCO) document.documentElement.classList.add('tocco'); if (LEGGERO) document.documentElement.classList.add('leggero')
/** Schermo intero in orizzontale. Va chiamato dentro un tocco; dove non si puo' (iPhone) non succede nulla. */
export async function intero(si) { if (!TOCCO) return; try { if (si) { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape') } else { screen.orientation?.unlock?.(); if (document.fullscreenElement) await document.exitFullscreen() } } catch { /* non permesso da questo browser */ } }
