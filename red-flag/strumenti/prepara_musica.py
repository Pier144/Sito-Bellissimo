"""Da un brano a un anello per il gioco: trova battito e battute, sceglie il giro che si ripete meglio,
separa il suono in 4 strati che sommati ridanno il brano, scrive gli mp3 e aggiorna musica/elenco.json.
python prepara_musica.py brano.flac nome "Titolo" bpm_atteso CARTELLA_musica
Servono solo numpy, scipy e ffmpeg."""
import sys, os, json, subprocess, numpy as np
from scipy.signal import stft, istft, butter, sosfiltfilt
from scipy.ndimage import median_filter, gaussian_filter1d
F, NOME, TITOLO, ATTESO, OUT = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5]; SR = 44100
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', F, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, 'f4').reshape(-1, 2).astype('f8'); mono = x.mean(1); D = len(mono) / SR
# --- battito: energia dei transitori confrontata con una griglia, periodo e fase insieme
H = 256; _, _, Z = stft(mono, SR, nperseg=1024, noverlap=1024 - H); A = np.log1p(40 * np.abs(Z)); fl = np.maximum(0, np.diff(A, axis=1)); on = fl.sum(0); on = np.maximum(0, on - gaussian_filter1d(on, 40)); basso = np.maximum(0, np.diff(A[:7], axis=1)).sum(0); fps = SR / H; n = len(on); t = np.arange(n)
def griglia(bpm):
    p = 60 / bpm * fps; ph = np.exp(-2j * np.pi * t / p); c = (on * ph).sum(); c2 = (on * ph ** 2).sum(); return abs(c) + .5 * abs(c2), (np.angle(np.conj(c)) / (2 * np.pi) * p) % p
C = [b for m in (1,) for b in np.arange(ATTESO * .94, ATTESO * 1.06, .02) * m]; v = [griglia(b)[0] for b in C]; bpm = C[int(np.argmax(v))]; forza = max(v) / (np.median(v) + 1e-9); fase = griglia(bpm)[1] / fps; beat = 60 / bpm
# il centro della griglia va portato sull'attacco vero
g = [np.interp((fase + d + np.arange(int((D - fase - 1) / beat)) * beat) * fps, t, on).mean() for d in np.arange(-.06, .061, .005)]; fase += np.arange(-.06, .061, .005)[int(np.argmax(g))]
cassa_ = lambda d: np.mean([np.interp(np.arange((a - .03) * fps, (a + .05) * fps), t, basso).max() for a in fase + d + np.arange(int((D - fase - 1) / beat)) * beat])
if cassa_(beat / 2) > cassa_(0) * 1.15: fase += beat / 2          # sul battere ci sta la cassa, non il piatto
fase %= beat
B = int((D - max(fase, 0) - .2) / beat); tb = fase + np.arange(B) * beat
# --- quale dei quattro e' l'uno: cambio d'armonia piu' cassa
f, _, Zc = stft(mono, SR, nperseg=8192, noverlap=8192 - 1024); fc = SR / 1024; ok = (f > 60) & (f < 2000); pc = np.round(12 * np.log2(f[ok] / 440)).astype(int) % 12; E = np.abs(Zc[ok]); chroma = np.stack([E[pc == k].sum(0) for k in range(12)])
def media(M, a, b, r): return M[:, max(0, int(a * r)):max(int(a * r) + 1, int(b * r))].mean(1)
cb = np.stack([media(chroma, a, a + beat, fc) for a in tb]); cb /= np.linalg.norm(cb, axis=1, keepdims=True) + 1e-9; cambio = np.r_[0, 1 - (cb[1:] * cb[:-1]).sum(1)]; kb = np.array([np.interp(np.arange((a - .03) * fps, (a + .05) * fps), t, basso).max() for a in tb])
uno = int(np.argmax([cambio[k::4].mean() / (cambio.mean() + 1e-9) + .5 * kb[k::4].mean() / (kb.mean() + 1e-9) for k in range(4)]))
# --- giro migliore: 16, 24 o 32 battute, il cui seguito somiglia all'inizio
mel = np.stack([A[a:b].mean(0) for a, b in zip([1, 3, 6, 11, 20, 36, 64, 110, 180, 280], [3, 6, 11, 20, 36, 64, 110, 180, 280, 420])]); fb = np.stack([np.r_[media(mel, a, a + beat / 2, fps), media(mel, a + beat / 2, a + beat, fps)] for a in tb]); fb = (fb - fb.mean(0)) / (fb.std(0) + 1e-9); best = None; barre = (B - uno) // 4
vb = np.array([np.sqrt((mono[int(t_ * SR):int((t_ + beat) * SR)] ** 2).mean()) for t_ in tb])
for lun in (16, 24, 32):
    for s in range(2, barre - lun - 1):
        a, b = uno + 4 * s, uno + 4 * (s + lun)
        if b + 4 > B: continue
        if vb[a:b + 1].min() < .22 * np.median(vb): continue          # niente pause della band dentro il giro
        q = np.mean([(cb[a + k] * cb[b + k]).sum() - .12 * np.abs(fb[a + k] - fb[b + k]).mean() for k in range(-4, 4)]); e = np.sqrt((mono[int(tb[a] * SR):int(tb[b] * SR)] ** 2).reshape(-1)[:(int((tb[b] - tb[a]) * SR) // SR) * SR].reshape(-1, SR).mean(1)); q += {16: 0, 24: .02, 32: .05}[lun] - .35 * e.std() / e.mean()
        if best is None or q > best[0]: best = (q, s, lun)
q, s, lun = best; ini, dur = tb[uno + 4 * s] - .004, lun * 4 * beat; i0, n0 = int(ini * SR), int(round(dur * SR))
# --- strati: percussioni, basso, corpo, brillantezza (maschere che sommano a uno)
m0 = int(2 * SR); y = x[max(0, i0 - m0):i0 + n0 + m0]; lead = i0 - max(0, i0 - m0); P = np.zeros_like(y); Hh = np.zeros_like(y)
for c in (0, 1):
    _, _, Y = stft(y[:, c], SR, nperseg=2048, noverlap=1024); M = np.abs(Y).astype('f4'); h, p = median_filter(M, (1, 13)), median_filter(M, (31, 1)); w = p ** 2 / (h ** 2 + p ** 2 + 1e-12); P[:, c], Hh[:, c] = (istft(Y * k, SR, nperseg=2048, noverlap=1024)[1][:len(y)] for k in (w, 1 - w))
so = lambda k, fr: butter(4, fr, k, fs=SR, output='sos'); bas = sosfiltfilt(so('low', 190), Hh, axis=0); resto = Hh - bas; corpo = sosfiltfilt(so('low', 1500), resto, axis=0); luce = resto - corpo; cassa = sosfiltfilt(so('low', 95), bas, axis=0); strati = [P + cassa, bas - cassa, corpo, luce + (y - P - Hh)]
def anello(z):          # sutura morbida, poi 0,12 s di prolunga periodica ai due lati: cosi' il ritardo dell'mp3 non conta
    c = int(.05 * SR); a = z[lead:lead + n0].copy(); r = np.linspace(0, 1, c)[:, None]; a[-c:] = a[-c:] * np.cos(r * np.pi / 2) ** 2 + z[lead - c:lead] * np.sin(r * np.pi / 2) ** 2; k = int(.12 * SR); return np.concatenate([a[-k:], a, a[:k]])
L = [anello(z) for z in strati]; tot = sum(L); rms = np.sqrt((tot ** 2).mean()); guad = min(.16 / rms, .98 / np.abs(tot).max() * 1.35); os.makedirs(OUT, exist_ok=True)
for k, z in enumerate(L): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', ['112k', '64k', '96k', '96k'][k], '-map_metadata', '-1', os.path.join(OUT, f'{NOME}_{k}.mp3')], input=np.clip(z * guad, -1, 1).astype('f4').tobytes(), check=True)
E_ = os.path.join(OUT, 'elenco.json'); J = json.load(open(E_, encoding='utf8')) if os.path.exists(E_) else {}; J[NOME] = {'titolo': TITOLO, 'bpm': round(float(bpm), 3), 'dura': n0 / SR, 'battute': lun, 'strati': 4}; json.dump(J, open(E_, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
en = [float(np.sqrt((z ** 2).mean()) / rms) for z in L]; print(f'{NOME}: {bpm:.2f} bpm (griglia {forza:.1f}x), giro di {lun} battute da {ini:.1f} s, {n0 / SR:.1f} s, cucitura {q:.2f}, strati {[round(e, 2) for e in en]}, {sum(os.path.getsize(os.path.join(OUT, f"{NOME}_{k}.mp3")) for k in range(4)) / 1e6:.2f} MB')
