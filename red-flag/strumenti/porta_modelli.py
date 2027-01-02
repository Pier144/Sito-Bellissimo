"""Porta il visualizzatore dei Veicoli nel sito, in red-flag/modelli/, come pagine fisse senza server.
python red-flag/strumenti/porta_modelli.py VERSIONE [pagina] [VEICOLO ...]
Legge Veicoli/visualizzatore e Veicoli/*/web senza modificarli. Con "pagina" rifa' solo il codice, con dei nomi solo quei veicoli.
Dei veicoli porta la versione per telefono: modello_tel.glb e luce_studio.hdr compressi con gzip, trame da 512 punti.
Restano fuori topologia, mondo e texture di ComfyUI, che peserebbero troppo: sito.css nasconde i loro comandi."""
import sys, os, re, json, gzip, shutil, glob
import numpy as np
from PIL import Image
QUI = os.path.dirname(os.path.abspath(__file__)); SITO = os.path.join(os.path.dirname(QUI), 'modelli'); VEI = os.path.abspath(os.path.join(QUI, '..', '..', '..', 'Veicoli')); PAG = os.path.join(VEI, 'visualizzatore', 'pagina')
v = sys.argv[1]; altri = sys.argv[2:]; SOLO_PAGINA = 'pagina' in altri; NOMI = [a for a in altri if a != 'pagina']
leggi = lambda p: open(p, encoding='utf8').read()
def scrivi(p, s): os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf8', newline='\n').write(s)
def cambia(s, *coppie):
    for a, b in coppie: assert a in s, 'il visualizzatore e\' cambiato, non trovo piu\' ' + a; s = s.replace(a, b)
    return s

# ---------- il codice ----------
def pagina():
    for d in ('guida', 'jsm'): shutil.rmtree(os.path.join(SITO, d), ignore_errors=True)
    for f in glob.glob(os.path.join(SITO, '*.js')): os.remove(f)
    js = [os.path.relpath(f, PAG).replace('\\', '/') for f in glob.glob(PAG + '/**/*.js', recursive=True) if not f.endswith('qr.js')]
    for f in js:
        s = leggi(os.path.join(PAG, f)).replace('`/veicoli/${', '`veicoli/${').replace("'/api/veicoli'", f"'elenco.json?v={v}'").replace("'/api/telefono'", "'telefono.json'")
        if f == 'leggero.js': s = cambia(s, ("q.has('pieno') ? false : q.has('leggero') || TOCCO", 'true   // sul sito ci sono solo i modelli leggeri'))
        assert "'/api/" not in s and '`/veicoli/' not in s, f; scrivi(os.path.join(SITO, f), s)
    shutil.copytree(os.path.join(VEI, 'visualizzatore', 'lib', 'jsm'), os.path.join(SITO, 'jsm')); shutil.copy(os.path.join(PAG, 'stile.css'), SITO); scrivi(SITO + '/telefono.json', '[]\n')
    mappa = {'three': '../lib/three.module.min.js', 'three/addons/': './jsm/', **{f'./{f}': f'./{f}?v={v}' for f in sorted(js)}}; h = leggi(os.path.join(PAG, 'index.html')); h = re.sub(r'<script type="importmap">.*?</script>', lambda m: f'<script src="sito.js?v={v}"></script>\n<script type="importmap">{json.dumps({"imports": mappa}, separators=(",", ":"))}</script>', h, count=1, flags=re.S)
    h = cambia(h, ('<title>Garage</title>', '<title>🔎 I modelli da vicino</title><meta name="robots" content="noindex, nofollow">'), ('href="stile.css"', f'href="stile.css?v={v}"><link rel="stylesheet" href="sito.css?v={v}"'), ('src="app.js"', f'src="app.js?v={v}"'), ('<nav id="parco" aria-label="Veicoli">', '<nav id="parco" aria-label="Veicoli"><a class="alGioco" href="../">Torna al gioco</a>'), ('<h1>Garage</h1>', '<h1>I modelli da vicino</h1><a class="alGioco" href="../">Torna al gioco</a>')); scrivi(SITO + '/index.html', h)
    scrivi(SITO + '/sito.css', """/* Quello che cambia rispetto al visualizzatore sul PC: via i comandi per cui qui mancano i dati, piu' il ritorno al gioco. */
#sTexture, [data-c=superficie] [data-v=topologia], label:has(> #linee), label:has(> #mondo) { display: none !important; }
.alGioco { display: inline-flex; align-items: center; min-height: 38px; padding: 0 16px; color: inherit; font: inherit; text-decoration: none; background: #e6571a; color: #1b120c; }
.alGioco:hover { background: #f26a2e; }
#garage header > .alGioco { min-height: 44px; margin: 4px 0 10px; }
""")
    scrivi(SITO + '/sito.js', """// Fa le veci del server del PC: i file compressi si aprono nel browser, e il ritorno al gioco porta con se' il veicolo scelto.
(() => {
  const vera = window.fetch.bind(window), ID = """ + json.dumps({c: i for i, c in IDENT.items()}) + """
  window.fetch = async (u, o) => {
    const s = String(u?.url ?? u), m = s.match(/^(.*\\.(?:glb|hdr))(\\?.*)?$/); if (!m) return vera(u, o)
    const r = await vera(m[1] + '.gz' + (m[2] || ''), o); if (!r.ok) return r
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip')), { headers: { 'x-peso': String(Math.round((+r.headers.get('content-length') || 1) * 1.9)) } })
  }
  const torna = () => { const id = ID[decodeURIComponent(location.hash.slice(1)).split('/')[0]]; document.querySelectorAll('.alGioco').forEach(a => a.href = '../' + (id ? '#' + id : '')) }
  addEventListener('hashchange', torna); addEventListener('DOMContentLoaded', torna)
})()
""")
    print('pagina,', len(js), 'moduli')

# ---------- i veicoli ----------
IDENT = {m[1]: m[2] for m in re.finditer(r"(\w+): '([A-Z0-9_]+)'", re.search(r'CARTELLE = \{(.*?)\}', leggi(os.path.join(QUI, '..', 'js', 'veicoli.js')), re.S)[1])}
def hdr(p, largo=512):
    """legge un .hdr di Blender (RLE), lo riduce con la media e lo riscrive senza compressione interna: ci pensa gzip"""
    b = open(p, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); q = b[i:j].split(); H, W = int(q[1]), int(q[3]); d = np.frombuffer(b, 'u1', offset=j + 1); o = 0; im = np.zeros((H, W, 4), 'u1')
    for y in range(H):
        assert d[o] == 2 and d[o + 1] == 2; o += 4
        for c in range(4):
            x = 0
            while x < W:
                n = int(d[o]); o += 1
                if n > 128: im[y, x:x + n - 128, c] = d[o]; o += 1; x += n - 128
                else: im[y, x:x + n, c] = d[o:o + n]; o += n; x += n
    f = im[..., :3].astype('f8') * np.where(im[..., 3:] > 0, np.exp2(im[..., 3:].astype('f8') - 136), 0); k = W // largo; f = f.reshape(H // k, k, W // k, k, 3).mean((1, 3)); m = f.max(-1); e = np.where(m > 1e-32, np.ceil(np.log2(np.maximum(m, 1e-32)) + 1e-9), 0); r = np.zeros((*m.shape, 4), 'u1'); r[..., :3] = np.clip(f / np.exp2(e)[..., None] * 256, 0, 255); r[..., 3] = np.where(m > 1e-32, e + 128, 0)
    return b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {m.shape[0]} +X {m.shape[1]}\n'.encode() + r.tobytes()
def zippa(p, dati): open(p, 'wb').write(gzip.compress(dati, 9, mtime=0))
def veicolo(n):
    W, D = os.path.join(VEI, n, 'web'), os.path.join(SITO, 'veicoli', n); shutil.rmtree(D, ignore_errors=True); os.makedirs(D); J = json.loads(leggi(W + '/veicolo.json')); usati = sorted({m[0] for k, m in J['mappe'].items() if k in J['materiali'] and os.path.isdir(f'{W}/texture/claude/{m[0]}')})
    J['mondo'] = None; J['luci'] = {'studio': J['luci']['studio']}; J.pop('topologia', None); scrivi(D + '/veicolo.json', json.dumps(J, ensure_ascii=False, separators=(',', ':'))); zippa(D + '/modello_tel.glb.gz', open(W + '/modello_tel.glb', 'rb').read()); zippa(D + '/luce_studio.hdr.gz', hdr(W + '/luce_studio.hdr'))
    for f in ('guida.json', 'anteprima.jpg', 'profilo.webp'):
        if os.path.exists(f'{W}/{f}'): shutil.copy(f'{W}/{f}', D)
    for m in {m['immagine'] for m in J['materiali'].values() if 'immagine' in m}: i = Image.open(f'{W}/{m}').convert('RGB'); i.thumbnail((1280, 1280), Image.LANCZOS); i.quantize(200, dither=0).save(f'{D}/{m}', optimize=True)
    for m in usati:
        os.makedirs(f'{D}/texture/claude/{m}')
        for k in ('colore', 'normali', 'rugosita'): i = Image.open(f'{W}/texture/claude/{m}/{k}.jpg'); (i.convert('L') if k == 'rugosita' else i).resize((512, 512), Image.LANCZOS).save(f'{D}/texture/claude/{m}/{k}.jpg', quality=82, optimize=True)
    return n, sum(os.path.getsize(os.path.join(a, f)) for a, _, L in os.walk(D) for f in L)
def elenco():
    """la stessa risposta di /api/veicoli, calcolata una volta per tutte"""
    out = []; ms = lambda n, f: round(os.path.getmtime(f'{VEI}/{n}/web/{f}') * 1000) if os.path.exists(f'{VEI}/{n}/web/{f}') else 0
    for n in sorted(os.listdir(SITO + '/veicoli')): J = json.loads(leggi(f'{VEI}/{n}/web/veicolo.json')); d = f'{SITO}/veicoli/{n}'; out.append({'cartella': n, 'nome': J['nome'], 'descrizione': J['descrizione'], 'categoria': J.get('categoria') or 'Altro', 'misure': J.get('misure', []), 'profilo': J.get('profilo'), 'guida': os.path.exists(d + '/guida.json'), 'leggero': ms(n, 'modello_tel.glb'), 'versione': ms(n, 'modello.glb'), 'versioneImmagini': max(ms(n, 'anteprima.jpg'), ms(n, 'guida.json')), 'set': {'claude': sorted(os.listdir(d + '/texture/claude'))}})
    scrivi(SITO + '/elenco.json', json.dumps(out, ensure_ascii=False, separators=(',', ':'))); print('elenco,', len(out), 'veicoli')
if __name__ == '__main__':
    pagina()
    if not SOLO_PAGINA:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(6) as ex:
            for n, b in ex.map(veicolo, NOMI or sorted(IDENT.values())): print(f'  {n} {b / 1e6:.1f} MB', flush=True)
    elenco()
