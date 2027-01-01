"""Ricava la chiusura del brano per il traguardo: le ultime battute vere, fino allo stop della band, con l'ultimo colpo che risuona.
python prepara_finale.py brano.flac nome CARTELLA_musica [battute]     (dopo prepara_musica.py, di cui usa il tempo e il volume)
Se la band si ferma fuori tempo, la chiusura si ricava dalle ultime battute del giro.
Aggiunge a musica/elenco.json la voce "fine", i movimenti prima dell'ultimo colpo."""
import sys, os, json, subprocess, numpy as np
from scipy.signal import stft, fftconvolve, butter, sosfiltfilt
from scipy.ndimage import gaussian_filter1d
F, NOME, OUT = sys.argv[1:4]; NB = int(sys.argv[4]) if len(sys.argv) > 4 else 4; SR = 44100
leggi = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, 'f4').reshape(-1, 2).astype('f8')
E_ = os.path.join(OUT, 'elenco.json'); J = json.load(open(E_, encoding='utf8')); beat = 60 / J[NOME]['bpm']; x = leggi(F); mono = x.mean(1)
# attacchi: quelli forti nell'ultimo tratto, l'ultimo prima del silenzio e' lo stop
H = 128; _, _, Z = stft(mono, SR, nperseg=1024, noverlap=1024 - H); A = np.log1p(40 * np.abs(Z)); on = np.maximum(0, np.diff(A, axis=1)).sum(0); on = np.maximum(0, on - gaussian_filter1d(on, 80)); fps = SR / H
en = np.sqrt(np.convolve(mono ** 2, np.ones(441) / 441, 'same')); fine = np.nonzero(en > .03)[0][-1] / SR
pic = [i for i in range(int((fine - 6) * fps), min(len(on) - 2, int(fine * fps))) if on[i] == on[max(0, i - 8):i + 9].max() and on[i] > np.percentile(on, 90)]
# griglia sull'ultimo minuto, con la fase migliore: lo stop e' l'ultimo movimento con un attacco
def voto(f): t = f + np.arange(int(58 / beat)) * beat; return np.interp(t * fps, np.arange(len(on)), on).mean()
fasi = fine - 60 + np.arange(0, beat, .003); fase = fasi[int(np.argmax([voto(f) for f in fasi]))]; ult = fase + round((pic[-1] / fps - fase) / beat) * beat
# dove cade il giro del gioco nel brano: serve per sapere dov'e' l'uno e quanto e' stato alzato il volume
somma = sum(leggi(os.path.join(OUT, f'{NOME}_{k}.mp3')) for k in range(4)).mean(1); r = 8; a, b = mono[::r], somma[int(1 * SR):int(21 * SR)][::r]; c = fftconvolve(a, b[::-1], 'valid'); k = int(np.argmax(c)); ini = k * r / SR - 1 + .12; guad = float((a[k:k + len(b)] * b).sum() / (a[k:k + len(b)] ** 2).sum()); sfasa = ((ult - ini) / beat) % 4
print(f'ultimo colpo a {ult:.3f} s (il suono si tronca a {fine:.3f}), il giro parte a {ini:.3f} s, volume x{guad:.2f}, distanza dal battere {min(sfasa, 4 - sfasa):.2f} movimenti')
if min(sfasa, 4 - sfasa) >= .15:        # la band finisce in levare: si chiude col giro, sul battere che lo farebbe ricominciare
    ult = ini + J[NOME]['dura']; fine = ult + .42; print(f'finale in levare, si chiude sul battere a {ult:.3f} s')
da = int((ult - .004 - 4 * NB * beat - .12) * SR); a = int((fine - .06) * SR); y = x[da:a] * guad
# l'accordo troncato continua a suonare: spettro congelato con fasi a caso, gli acuti si spengono prima
n = 4096; pezzo = x[max(a - int(.45 * SR), int((ult + .015) * SR)):a] * guad; w = np.hanning(n); L = int(4.2 * SR); coda = np.zeros((L + 2 * n, 2)); f = np.fft.rfftfreq(n, 1 / SR); caso = np.random.default_rng(5)
for c in (0, 1):
    M = np.sqrt(np.mean([np.abs(np.fft.rfft(pezzo[i:i + n, c] * w)) ** 2 for i in range(0, len(pezzo) - n, 1024)], axis=0))
    for i in range(0, L + n, n // 4): t = i / SR; coda[i:i + n, c] += np.fft.irfft(M * np.exp(1j * caso.uniform(0, 6.283, len(M))) * np.exp(-t * (.62 + f / 3800)), n) * w * 1.05
coda = coda[n // 2:n // 2 + L]; x_ = int(.05 * SR); k = np.linspace(0, 1, x_)[:, None]; tutto = np.zeros((len(y) - x_ + L, 2)); tutto[:len(y)] += y * np.r_[np.ones((len(y) - x_, 1)), np.cos(k * 1.5708)]; tutto[len(y) - x_:] += coda * np.r_[np.sin(k * 1.5708), np.ones((L - x_, 1))]
# piatto sull'ultimo colpo
t = np.arange(int(3.5 * SR)) / SR; q = int((.124 + 4 * NB * beat) * SR); piatto = np.stack([sosfiltfilt(butter(3, 3200, 'high', fs=SR, output='sos'), caso.normal(size=len(t))) for _ in (0, 1)], 1) * (np.exp(-t * 2.1) * .5 + np.exp(-t * 14) * .5)[:, None]; m = min(len(t), len(tutto) - q); tutto[q:q + m] += piatto[:m] * .13
tutto[-SR:] *= np.linspace(1, 0, SR)[:, None] ** 2; tutto = np.tanh(tutto / .98 * .9) / .9 * .98
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', os.path.join(OUT, NOME + '_fine.mp3')], input=np.clip(tutto, -1, 1).astype('f4').tobytes(), check=True)
J[NOME]['fine'] = 4 * NB; json.dump(J, open(E_, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
z = leggi(os.path.join(OUT, NOME + '_fine.mp3')).mean(1); print('durata', round(len(z) / SR, 2), 'picco', round(np.abs(z).max(), 2)); print('volume ogni mezzo secondo, in dB', [round(20 * np.log10(np.sqrt((z[i:i + SR // 2] ** 2).mean()) + 1e-6), 1) for i in range(0, len(z), SR // 2)])
