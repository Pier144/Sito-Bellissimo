'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const TORRE = require('../js/regole.js');

const C = TORRE.C;
const mezzo = () => 0.5; // nessuno speciale, nessun cambio di direzione

// gli eventi li consuma il gioco a ogni frame: qui si azzerano prima di ogni caduta
function cadi(s) {
  s.eventi.length = 0;
  TORRE.tocca(s);
  for (let i = 0; i < 300 && s.stato === 'cade'; i++) TORRE.passo(s, 1 / 60);
}
function cima(s) { return s.torre[s.torre.length - 1]; }
function eventi(s, tipo) { return s.eventi.filter((e) => e.tipo === tipo); }
function allinea(s, dx) { s.mobile.x = cima(s).x + (dx || 0); }

test('partita nuova: base centrata larga 200 e mobile pronto', () => {
  const s = TORRE.nuovaPartita(1, mezzo);
  assert.equal(s.torre.length, 1);
  assert.equal(cima(s).w, C.W_INIZIO);
  assert.equal(cima(s).x, (C.W - C.W_INIZIO) / 2);
  assert.equal(cima(s).y, -C.H_PEZZO);
  assert.equal(s.mobile.w, C.W_INIZIO);
  assert.equal(s.stato, 'gioca');
  assert.equal(s.punti, 0);
});

test('caduta allineata: perfetto, combo e nuovo mobile', () => {
  const s = TORRE.nuovaPartita(1, mezzo);
  allinea(s, 2);
  cadi(s);
  assert.equal(s.stato, 'gioca');
  assert.equal(s.punti, 1);
  assert.equal(s.combo, 1);
  assert.equal(eventi(s, 'perfetto').length, 1);
  assert.equal(cima(s).x, s.torre[0].x);
  assert.equal(cima(s).w, C.W_INIZIO);
  assert.ok(s.mobile.y + s.mobile.h < cima(s).y, 'il nuovo mobile sta sopra la torre');
});

test('caduta spostata: taglio, detrito e combo a zero', () => {
  const s = TORRE.nuovaPartita(1, mezzo);
  allinea(s, 30);
  cadi(s);
  const t = eventi(s, 'taglio');
  assert.equal(t.length, 1);
  assert.equal(cima(s).w, 170);
  assert.equal(cima(s).x, s.torre[0].x + 30);
  assert.equal(t[0].detrito.w, 30);
  assert.equal(t[0].detrito.x, s.torre[0].x + C.W_INIZIO);
  assert.equal(s.combo, 0);
});

test('caduta fuori dalla torre: crollo', () => {
  const s = TORRE.nuovaPartita(1, mezzo);
  s.mobile.x = cima(s).x + cima(s).w + 5;
  cadi(s);
  assert.equal(s.stato, 'crollo');
  assert.equal(eventi(s, 'crollo').length, 1);
  assert.equal(s.punti, 0);
});

test('dalla terza combo la torre si riallarga', () => {
  const s = TORRE.nuovaPartita(1, mezzo);
  allinea(s, 50); // cima larga 150
  cadi(s);
  assert.equal(cima(s).w, 150);
  allinea(s); cadi(s);
  allinea(s); cadi(s);
  assert.equal(cima(s).w, 150);
  allinea(s); cadi(s);
  assert.equal(s.combo, 3);
  assert.equal(cima(s).w, 160);
});

test('vittoria al pezzo numero obiettivo', () => {
  const s = TORRE.nuovaPartita(1, mezzo);
  const obiettivo = TORRE.LIVELLI[0].obiettivo;
  for (let i = 0; i < obiettivo; i++) {
    assert.equal(s.stato, 'gioca');
    allinea(s); cadi(s);
  }
  assert.equal(s.stato, 'vinto');
  assert.equal(s.punti, obiettivo);
  assert.equal(eventi(s, 'vittoria').length, 1);
});

test('livello 1: mai speciali; livello 2: uramaki gigante', () => {
  const s1 = TORRE.nuovaPartita(1, () => 0);
  for (let i = 0; i < 5; i++) {
    assert.ok(!s1.mobile.speciale);
    allinea(s1); cadi(s1);
  }
  const s2 = TORRE.nuovaPartita(2, () => 0);
  assert.ok(!s2.mobile.speciale, 'mai il primo pezzo');
  allinea(s2, 60); cadi(s2); // cima larga 140
  assert.equal(s2.mobile.speciale, 'gigante');
  assert.equal(s2.mobile.tipo, 'uramaki');
  assert.equal(s2.mobile.w, 180);
  assert.equal(eventi(s2, 'speciale').length, 1);
});

test('mai due speciali di fila', () => {
  const s = TORRE.nuovaPartita(2, () => 0);
  allinea(s); cadi(s);
  assert.ok(s.mobile.speciale);
  allinea(s); cadi(s);
  assert.ok(!s.mobile.speciale);
});

test('bacchette: il pezzo dopo atterra perfetto anche se spostato', () => {
  const s = TORRE.nuovaPartita(3, mezzo);
  allinea(s); cadi(s);
  s.mobile.tipo = 'bacchette';
  s.mobile.speciale = 'bacchette';
  allinea(s); cadi(s);
  assert.equal(s.bacchette, true);
  allinea(s, 60);
  cadi(s);
  assert.equal(eventi(s, 'perfetto').length, 1);
  assert.equal(cima(s).w, C.W_INIZIO);
  assert.equal(s.bacchette, false);
});

test('wasabi: tremolio di 3 s e facce stordite', () => {
  const s = TORRE.nuovaPartita(3, mezzo);
  allinea(s); cadi(s);
  s.mobile.tipo = 'wasabi';
  s.mobile.speciale = 'wasabi';
  allinea(s); cadi(s);
  assert.ok(s.wasabi > 2.5 && s.wasabi <= C.WASABI_S);
  assert.ok(s.torre.every((p) => p.umore === 'stordito'));
  for (let i = 0; i < 240; i++) TORRE.passo(s, 1 / 60);
  assert.equal(s.wasabi, 0);
});

test('livello 4: il mobile inverte la direzione una volta', () => {
  const s = TORRE.nuovaPartita(4, () => 0); // cambio certo, subito
  const dir0 = s.dir;
  assert.ok(s.cambioT != null);
  for (let i = 0; i < 30; i++) TORRE.passo(s, 1 / 60);
  assert.equal(s.dir, -dir0);
  assert.equal(s.cambioT, null);
});

test('velocita\' cresce coi pezzi ma non supera il massimo', () => {
  const s = TORRE.nuovaPartita(1, mezzo);
  const L = TORRE.LIVELLI[0];
  assert.equal(s.vel, L.vel);
  allinea(s); cadi(s);
  assert.equal(s.vel, L.vel + L.acc);
  s.liv = Object.assign({}, L, { obiettivo: 5000 }); // per non vincere subito
  s.punti = 1000;
  allinea(s); cadi(s);
  assert.equal(s.vel, L.velMax);
});
