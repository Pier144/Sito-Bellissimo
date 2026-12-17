/* Solo i girasoli 3D, in punti, a tutto schermo: niente scritte ne' pulsanti.
   Trascinando il mazzo gira, un tocco veloce lo sparpaglia, il telefono (o il
   mouse) lo inclina. */
(function () {
  'use strict';

  const tela = document.getElementById('tela');
  const resa = window.Resa(tela, document.getElementById('bagliore'), {
    motore: 'gl', fine: true, forma: true, profondita: true, petali: true, foto: false, tre: true,
  });
  const margini = () => ({ alto: 14, basso: 14, pieno: true });

  /* ---------- dito e mouse ---------- */

  const FORZA_MOUSE = 0.3, INCLINA_MOUSE = 0.55;
  let giu = null;
  tela.addEventListener('pointerdown', e => {
    giu = { x: e.clientX, y: e.clientY, t: performance.now(), mosso: false, px: e.clientX, py: e.clientY };
    tela.setPointerCapture(e.pointerId);
    chiediGiroscopio();
  });
  tela.addEventListener('pointermove', e => {
    if (giu) {
      if (Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 10) giu.mosso = true;
      if (giu.mosso) resa.ruota(e.clientX - giu.px, e.clientY - giu.py);
      giu.px = e.clientX; giu.py = e.clientY;
    } else if (e.pointerType === 'mouse') {
      resa.muoviDito(e.clientX, e.clientY, true, FORZA_MOUSE);
      if (!giroscopioAttivo) resa.inclina((e.clientX / innerWidth - 0.5) * INCLINA_MOUSE, (e.clientY / innerHeight - 0.5) * INCLINA_MOUSE);
    }
  });
  const fine = e => {
    if (giu && !giu.mosso && performance.now() - giu.t < 300) resa.scoppio(e.clientX, e.clientY);
    if (giu) resa.lascia();
    giu = null;
  };
  tela.addEventListener('pointerup', fine);
  tela.addEventListener('pointercancel', fine);
  tela.addEventListener('pointerleave', e => { if (!giu) resa.muoviDito(e.clientX, e.clientY, false); });

  /* ---------- giroscopio ---------- */

  let giroscopioAttivo = false, base = null, chiesto = false;
  addEventListener('deviceorientation', e => {
    if (e.gamma == null || e.beta == null) return;
    giroscopioAttivo = true;
    if (base == null) base = e.beta;
    base += (e.beta - base) * 0.004; // lo zero segue piano piano la mano
    resa.inclina(e.gamma / 22, (e.beta - base) / 22);
  });
  // su iPhone i dati arrivano solo dopo il permesso, chiesto al primo tocco
  function chiediGiroscopio() {
    if (chiesto) return;
    chiesto = true;
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try { DOE.requestPermission().catch(() => {}); } catch (err) {}
    }
  }

  /* ---------- avvio e ridimensionamento ---------- */

  let misure = [innerWidth, innerHeight], timer = 0;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // la barra del browser che compare e sparisce non deve ricostruire tutto
      if (innerWidth === misure[0] && Math.abs(innerHeight - misure[1]) < 90) return;
      misure = [innerWidth, innerHeight];
      resa.ridimensiona(margini());
    }, 200);
  });
  resa.ridimensiona(margini());
  resa.mostra('girasole', 'punti');
})();
