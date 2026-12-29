// Carte vere: carte.bin e' cifrato (AES-GCM) e la chiave sta solo nel link, dopo il #.
// Il browser non manda mai al server quello che segue il #. Il file lo prepara strumenti/cifra.py.
async function apriCarte() {
  const testo = location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/');
  const grezza = Uint8Array.from(atob(testo), x => x.charCodeAt(0));
  const chiave = await crypto.subtle.importKey('raw', grezza, 'AES-GCM', false, ['decrypt']);
  const risposta = await fetch('carte.bin');
  if (!risposta.ok) throw Object.assign(new Error('carte.bin'), { rete: true });
  const dati = new Uint8Array(await risposta.arrayBuffer());
  const chiaro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dati.subarray(0, 12) }, chiave, dati.subarray(12));
  const n = new DataView(chiaro).getUint32(0);
  let da = 4 + n;
  return JSON.parse(new TextDecoder().decode(new Uint8Array(chiaro, 4, n))).map(c => {
    const foto = URL.createObjectURL(new Blob([new Uint8Array(chiaro, da, c.byte)], { type: 'image/jpeg' }));
    da += c.byte;
    return { ...c, foto };
  });
}
addEventListener('hashchange', () => location.reload());
