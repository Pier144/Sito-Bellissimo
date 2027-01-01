"""Per i brani che non sopportano di essere divisi in strati: il brano suona intero e pieno fin dalla partenza, e a ogni
bandiera si aggiungono percussioni sintetizzate a tempo (battimani e tamburello, tamburi da marcia, piatti e rullate).
python prepara_intero.py brano.flac nome "Titolo" bpm inizio_giro battute CARTELLA_musica
Inizio e bpm sono quelli stampati da prepara_musica.py. Prima di tutto equalizza e tiene a bada i picchi, poi rifa' la chiusura."""
import sys, os, json, subprocess, tempfile, numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d
F, NOME, TITOLO, BPM, INI, BATT, OUT = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5]), int(sys.argv[6]), sys.argv[7]; SR = 44100; rng = np.random.default_rng(4)
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', F, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, 'f4').reshape(-1, 2).astype('f8')
# --- equalizzazione: piu' corpo in basso, meno medi nasali, un filo d'aria
f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9; oct_ = lambda c: np.log2(f / c); db = 5.0 / (1 + (f / 135) ** 3) - 4.2 * np.exp(-(oct_(1050) / .95) ** 2) - 1.2 * np.exp(-(oct_(3200) / .5) ** 2) + 1.8 / (1 + (6500 / f) ** 2) - 30 / (1 + (f / 28) ** 4)
y = np.stack([np.fft.irfft(np.fft.rfft(x[:, c]) * 10 ** (db / 20), len(x)) for c in (0, 1)], 1)
def limita(z, rms, tetto):      # limitatore che guarda avanti 4 millesimi: niente picchi tagliati
    z = z * rms / np.sqrt((z ** 2).mean()); g = np.minimum(1, tetto / np.maximum(np.abs(z).max(1), 1e-9)); n = int(.008 * SR); g = uniform_filter1d(minimum_filter1d(g, n), n); k = np.exp(-1 / (.09 * SR)); s = np.empty_like(g); v = 1.
    for i in range(len(g)): v = g[i] if g[i] < v else 1 - (1 - v) * k if 1 - (1 - v) * k < g[i] else g[i]; s[i] = v
    return z * s[:, None]
y = limita(y, .165, .80); q = 60 / BPM; n0 = int(round(BATT * 4 * q * SR)); i0 = int(INI * SR); c = int(.05 * SR); r = np.linspace(0, 1, c)[:, None]; k = int(.12 * SR)
a = y[i0:i0 + n0].copy(); a[-c:] = a[-c:] * np.cos(r * np.pi / 2) ** 2 + y[i0 - c:i0] * np.sin(r * np.pi / 2) ** 2
# --- percussioni sulla stessa griglia, che si richiudono sul giro
def traccia(): return np.zeros((n0, 2))
def batti(T, t, s, vol, pan=0.):
    i = (int((t + .004) * SR) + np.arange(len(s))) % n0; np.add.at(T, i, s[:, None] * vol * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414)
filtra = lambda s, tipo, fr: sosfilt(butter(2, fr, tipo, fs=SR, output='sos'), s); t_ = lambda d: np.arange(int(d * SR)) / SR; bianco = lambda d: rng.normal(size=int(d * SR))
def mano(): d = .16; t = t_(d); return filtra(bianco(d), 'band', [850 + rng.uniform(-150, 250), 2900]) * np.exp(-t / .022) * 1.3 + filtra(bianco(d), 'band', [700, 1900]) * np.exp(-t / .06) * .18
def sonagli(d=.09): t = t_(d); return (filtra(bianco(d), 'high', 6500) * .7 + sum(np.sin(2 * np.pi * w * t + rng.uniform(0, 6)) for w in (7100, 8350, 9800, 11200)) * .10) * np.exp(-t / .028)
def grancassa(): t = t_(.5); return np.sin(2 * np.pi * (58 * t + 42 * .03 * (1 - np.exp(-t / .03)))) * np.exp(-t / .13) + filtra(bianco(.5), 'low', 400) * np.exp(-t / .012) * .5
def rullante(): t = t_(.18); return filtra(bianco(.18), 'band', [1200, 7500]) * np.exp(-t / .045) * .8 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / .03) * .5
def piatto(d=2.2): t = t_(d); return filtra(bianco(d), 'high', 3800) * (np.exp(-t / .55) * .6 + np.exp(-t / .05) * .5)
A, B, C = traccia(), traccia(), traccia()
for b in range(BATT):
    for m in range(4):
        t = (b * 4 + m) * q
        if m % 2: [batti(A, t + rng.normal(0, .006) + .004, mano(), .32 * rng.uniform(.7, 1.1), rng.uniform(-.8, .8)) for _ in range(7)]
        for o in (0, .5): batti(A, t + o * q, sonagli(), .30 if o else .17, .35)
        if m % 2 == 0: batti(B, t, grancassa(), .42 if m == 0 else .30)
        for o, v in ((0, .20 if m % 2 else .09), (.5, .09), (.75, .12)): batti(B, t + o * q, rullante(), v, -.15)
        for o in (.25, .5, .75): batti(C, t + o * q, filtra(bianco(.05), 'high', 7000) * np.exp(-t_(.05) / .014), .19, -.45)
    if b % 4 == 0: batti(C, b * 4 * q, piatto(), .30, .25)
    if b % 8 == 7: [batti(C, (b * 4 + 2 + j / 8) * q, rullante(), .08 + .30 * (j / 16) ** 1.5, .1) for j in range(16)]
os.makedirs(OUT, exist_ok=True)
for j, (z, br) in enumerate(((a, '192k'), (A, '96k'), (B, '96k'), (C, '96k'))): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, '-map_metadata', '-1', os.path.join(OUT, f'{NOME}_{j}.mp3')], input=np.concatenate([z[-k:], z, z[:k]]).clip(-1, 1).astype('f4').tobytes(), check=True)
E_ = os.path.join(OUT, 'elenco.json'); J = json.load(open(E_, encoding='utf8')); J[NOME] = {'titolo': TITOLO, 'bpm': BPM, 'dura': n0 / SR, 'battute': BATT, 'strati': 4}; json.dump(J, open(E_, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
with tempfile.TemporaryDirectory() as d:        # la chiusura nasce dal brano gia' equalizzato
    w = os.path.join(d, 'brano.wav'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'pcm_f32le', w], input=y.astype('f4').tobytes(), check=True); subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prepara_finale.py'), w, NOME, OUT], check=True)
