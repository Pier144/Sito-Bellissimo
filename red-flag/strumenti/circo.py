"""Le scenografie del circo: faccione da attraversare, giocolieri giganti, elefante, foca, leone, giostra, ruota panoramica,
trapezista, cannone, sgabello e palla. Tutto fatto di forme disegnate qui.
blender -b --factory-startup -P circo.py -- uscita.bin anteprima.png
Ogni pezzo ha l'origine nel punto in cui il gioco lo appoggia o lo fa girare e guarda verso +x."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forme import *
OUT, PNG = sys.argv[sys.argv.index('--') + 1:][:2]; random.seed(5)
MAT.update({'Grigio': ('#8d94a6', .75, 0, 0, 0), 'GrigioChiaro': ('#c9b7c2', .75, 0, 0, 0), 'Foca': ('#3c4a63', .3, 0, .7, 0), 'Sabbia': ('#e7a548', .8, 0, 0, 0), 'Criniera': ('#b4521a', .95, 0, 0, 0), 'Oro': ('#f2bd4b', .28, .9, 0, 0), 'Crema': ('#fff0d2', .55, 0, .3, 0), 'Lampada': ('#ffdf9a', .4, 0, 0, 0, 128), 'LampadaRosa': ('#ff8fc4', .4, 0, 0, 0, 128), 'Celeste': ('#5cc6f2', .4, 0, .5, 0), 'Bocca': ('#7c0f18', .7, 0, .1, 0)})
LAMPI = ('Rosso', 'Giallo', 'Blu', 'Verde', 'Viola', 'Arancio')
def parrucca(mat, c, r, n, k, parte, giu=-.2, avanti=.25):
    """una nuvola di riccioli attorno alla testa, lasciando libera la faccia"""
    i = 0
    while i < n:
        d = versore((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1)))
        if d[1] < giu or d[0] > avanti or (d[1] > .75 and abs(d[2]) < .5): continue
        sfera(mat, c + d * r, r * random.uniform(k * .8, k * 1.2), parte, 7, 10); i += 1
def faccia(c, r, parte, capelli, ombra='Blu'):
    """testa di clown di raggio r che guarda verso +x"""
    q = lambda a, b, d: c + v3(a, b, d) * r; sfera('Pelle', c, (r, r * 1.1, r), parte, 18, 26); sfera('Rosso', q(1.07, -.05, 0), r * .29, parte, 14, 20); parrucca(capelli, c, r * 1.02, 34, .36, parte)
    tubo('Rosso', [q(.93 * cos(a * .85), -.42 - .22 * (1 - (a / .8) ** 2), .97 * sin(a * .85)) for a in np.linspace(-.8, .8, 17)], [r * (.04 + .085 * (1 - (a / .8) ** 2)) for a in np.linspace(-.8, .8, 17)], 10, parte)
    for s in (-1, 1): sfera('Bianco', q(.80, .30, s * .36), (r * .16, r * .24, r * .2), parte, 10, 16); sfera('Nero', q(.935, .29, s * .33), (r * .05, r * .12, r * .09), parte, 8, 12); tubo(ombra, [q(.90, .56, s * .36), q(.70, .92, s * .38)], [r * .13, r * .01], 8, parte); sfera('Rosa', q(.74, -.14, s * .64), (r * .1, r * .17, r * .17), parte, 8, 14)
def gorgiera(mat, c, r0, r1, parte, n=14, h=.2): metti(mat, *griglia(lambda u, v: c + v3((r0 + (r1 - r0) * u) * cos(2 * pi * v), sin(2 * pi * v * n) * h * u, (r0 + (r1 - r0) * u) * sin(2 * pi * v)), 4, n * 6, cv=True), parte, 60)
def cilindro(c, r, parte, fascia='Rosso', asse=(0, 1, 0)): tornio('Nero', c, asse, [(0, .01), (0, r * 1.55), (r * .1, r * 1.55), (r * .12, r), (r * 1.5, r * 1.12), (r * 1.55, .01)], 28, parte); tornio(fascia, c, asse, [(r * .14, r * 1.03), (r * .45, r * 1.05)], 28, parte)
def sgabello(c, r0, r1, h, parte, colori=('Rosso', 'Bianco'), oro='Oro'):
    """il podio a tronco di cono dei domatori, con triangoli e stella"""
    n = 12
    for i in range(n): a0, a1 = 2 * pi * i / n, 2 * pi * (i + 1) / n; metti(colori[i % 2], *griglia(lambda u, v: c + v3((r0 + (r1 - r0) * v) * cos(a0 + (a1 - a0) * u), h * v, (r0 + (r1 - r0) * v) * sin(a0 + (a1 - a0) * u)), 4, 3), parte)
    tornio(oro, c, (0, 1, 0), [(0, r0 * 1.05), (h * .07, r0 * 1.05), (h * .08, r0)], 36, parte); tornio(oro, c, (0, 1, 0), [(h * .9, r1 * 1.02), (h * .91, r1 * 1.1), (h, r1 * 1.1), (h * 1.001, r1 * .98)], 36, parte); tornio(colori[0], c, (0, 1, 0), [(h * .999, r1), (h * 1.0, .01)], 36, parte); tornio('Nero', c, (0, 1, 0), [(0, r0), (.001, .01)], 24, parte)
    for i in range(0, n, 2): a = 2 * pi * (i + 1.5) / n; d = v3(cos(a), 0, sin(a)); stella('Giallo', c + d * ((r0 + r1) / 2 * .985) + v3(0, h * .48, 0), d + v3(0, (r0 - r1) / h, 0), h * .2, h * .085, h * .05, parte)

# ---------- il faccione: la strada entra dalla bocca. Guarda verso -x, cioe' chi arriva ----------
P = 'faccione'; BW, BH, BY = 14.2, 12.2, 2.5; CY, RY, RZ, RX = 21, 23, 23.5, 8.5
bocca = lambda a, k=1.: (BW * k * cos(a), BY + BH * k * sin(a)); testa = lambda a: (RZ * cos(a), CY + RY * sin(a))
def pelle(u, v, verso=-1, gonfia=1.):
    a = 2 * pi * v; z0, y0 = bocca(a); z1, y1 = testa(a); z, y = z0 + (z1 - z0) * u, y0 + (y1 - y0) * u; e = min(1, ((z / RZ) ** 2 + ((y - CY) / RY) ** 2)); return v3(verso * RX * gonfia * max(0, 1 - e) ** .5, y, z)
metti('Pelle', *griglia(pelle, 22, 72, cv=True), P, 60); metti('Rosso', *griglia(lambda u, v: pelle(u, v, 1, .45), 8, 72, cv=True), P, 60)
orlo = [pelle(0, v) for v in np.linspace(0, 1, 96, endpoint=False)]; spessa = [1.15 + .85 * max(0, sin(2 * pi * v)) ** .5 * 0 + .9 * abs(sin(2 * pi * v)) for v in np.linspace(0, 1, 96, endpoint=False)]; tubo('Rosso', [p + v3(-.5, 0, 0) for p in orlo], spessa, 18, P, True)
metti('Bocca', *griglia(lambda u, v: pelle(0, v) * [1 - u, 1, 1] + v3(pelle(0, v, 1, .45)[0] * u, 0, 0), 6, 72, cv=True), P, 60)
for i in range(9): a = pi * (.20 + .60 * i / 8); z, y = bocca(a, .955); scatola('Bianco', v3(pelle(0, a / 2 / pi)[0] - .1, y - 2.1, z), (1.1, 3.0, 2.3), P, .35, 10)
for i in range(30): a = pi * (.03 + .94 * i / 29); z, y = bocca(a, 1.0); sfera('Lampada', v3(pelle(0, a / 2 / pi)[0] - 2.35 - .3 * sin(a), y + 1.15 * sin(a), z + 1.15 * cos(a)), .34, P, 7, 10)
sfera('Rosso', v3(-11.6, 21.5, 0), 4.4, P, 24, 36); sfera('Bianco', v3(-15.0, 24.0, 1.3), (.5, .8, .6), P, 8, 12)
for s in (-1, 1):
    c = v3(-6.6, 30.0, s * 8.2); sfera('Bianco', c, (2.6, 5.0, 4.1), P, 20, 28); sfera('Blu', c + v3(-1.75, -.7, -s * 1.0), (1.4, 2.5, 2.1), P, 14, 22); sfera('Nero', c + v3(-2.55, -.7, -s * 1.15), (.9, 1.35, 1.15), P, 12, 18); sfera('Bianco', c + v3(-3.3, .3, -s * .7), (.25, .5, .42), P, 8, 10)
    sfera('Celeste', c + v3(.35, .3, 0), (2.9, 5.7, 4.9), P, 14, 28, 0, .36, (.1, 1, 0)); tubo('Rosso', [v3(-4.6 + 1.2 * t, 5.2 + 9.4 * t ** 1.5, s * (14.6 + 6.2 * sin(t * 1.7))) for t in np.linspace(0, 1, 16)], [1.9 - 1.55 * t for t in np.linspace(0, 1, 16)], 14, P); tubo('Nero', [c + v3(-1.0 - .6 * cos(t), 7.6 + 2.3 * cos(t * 1.1), s * 4.6 * t / 1.3) for t in np.linspace(-1.3, 1.3, 14)], [.25 + .55 * (1 - (t / 1.3) ** 2) for t in np.linspace(-1.3, 1.3, 14)], 10, P)
    sfera('Rosa', v3(-5.2, 18.5, s * 15.6), (1.6, 3.5, 3.5), P, 12, 22); [stella('Giallo', v3(-5.9 + .9 * k, 9.2 - 3.4 * k, s * (18.9 - .5 * k)), (-1, 0, s * .5), 1.5, .62, .6, P) for k in (0, 1)]
    for _ in range(46): a = random.uniform(-.55, 1.0); sfera('Arancio', v3(random.uniform(-4.5, 5.5), CY + RY * sin(a) * 1.02 + random.uniform(-1, 1), s * (RZ * cos(a) + random.uniform(-1.5, 5.5))), random.uniform(2.6, 4.2), P, 9, 13)
D = versore((0, 1, -.16)); c = v3(0, 42.3, -3.4); tornio('Blu', c, D, [(0, .01), (0, 11.0), (.8, 11.2), (1.1, 7.4), (11.5, 5.2), (12.1, 5.1), (12.2, .01)], 48, P); tornio('Giallo', c, D, [(1.0, 7.55), (3.3, 7.1)], 48, P); [stella('Rosso', c + D * 7 + v3(-6.0 * cos(a), 0, 6.0 * sin(a)), (-cos(a), .18, sin(a)), 1.9, .8, .6, P) for a in (-.7, .7)]; c2 = c + D * 2.1 + v3(-7.6, 0, 0); [sfera('Bianco', c2 + v3(-.1, 2.4 * sin(a), 2.4 * cos(a)), (.6, 1.45, 1.45), P, 9, 14) for a in np.arange(6) * pi / 3]; sfera('Giallo', c2 + v3(-.6, 0, 0), 1.3, P, 10, 16)

# ---------- giocoliere gigante: corpo, poi le braccia che si muovono da sole ----------
P = 'giocoliere'; sfera('Viola', v3(0, 8.0, 0), (2.9, 4.4, 3.2), P, 20, 28); [sfera('Giallo', v3(2.75 - abs(y - 8) * .16, y, 0), .52, P, 8, 12) for y in (9.8, 8.1, 6.4)]
for s in (-1, 1): tubo('Viola' if s < 0 else 'Arancio', [v3(0, 5.6, s * 1.3), v3(.2, 3.4, s * 1.7), v3(0, 1.1, s * 1.7)], [1.75, 1.5, 1.35], 16, P); sfera('Rosso', v3(1.1, .62, s * 1.8), (2.5, .85, 1.2), P, 12, 20); tornio('Nero', v3(1.1, 0, s * 1.8), (0, 1, 0), [(0, .01), (0, 1.1), (.25, 1.15)], 20, P)
gorgiera('Bianco', v3(0, 12.0, 0), 1.0, 3.5, P, 13, .42); gorgiera('Giallo', v3(0, 12.25, 0), .9, 2.9, P, 13, .36); faccia(v3(0, 14.7, 0), 2.25, P, 'Capelli3'); cilindro(v3(-.2, 16.9, .5), 1.1, P, 'Giallo', (-.1, 1, .2))
for s, P in ((-1, 'braccioS'), (1, 'braccioD')):        # origine nella spalla, il braccio punta in avanti
    tubo('Viola' if s > 0 else 'Arancio', [v3(0, 0, 0), v3(1.4, -1.5, s * .6), v3(3.6, -1.2, s * .5), v3(4.9, .2, s * .1)], [1.15, 1.0, .9, .95], 14, P); gorgiera('Bianco', v3(4.95, .35, s * .1), .5, 1.35, P, 9, .22); sfera('Bianco', v3(5.3, .95, 0), (1.05, .75, 1.05), P, 12, 16)
    for a in (-.9, -.3, .3, .9): d = v3(cos(a), .55, sin(a)); tubo('Bianco', [v3(5.3, .95, 0) + d * .7, v3(5.3, .95, 0) + d * 1.55], .33, 8, P); sfera('Bianco', v3(5.3, .95, 0) + d * 1.6, .35, P, 7, 10)

# ---------- elefante sulla palla ----------
P = 'elefante'; sfera('Grigio', v3(-.4, 5.1, 0), (3.5, 2.7, 2.6), P, 22, 30)
for x in (-2.3, 1.4):
    for s in (-1, 1): tornio('Grigio', v3(x, .55, s * 1.35), (0, 1, 0), [(0, 1.05), (.5, 1.0), (2.2, .95), (4.2, 1.2)], 20, P); tornio('Rosso', v3(x, .5, s * 1.35), (0, 1, 0), [(0, 1.16), (.9, 1.12), (.95, .9)], 24, P); [sfera('Crema', v3(x + 1.0 * cos(a), .5, s * 1.35 + 1.0 * sin(a)), .24, P, 6, 8) for a in (-.6, 0, .6)]
c = v3(3.1, 7.0, 0); sfera('Grigio', c, (1.9, 2.0, 1.75), P, 18, 24)
for s in (-1, 1): metti('Grigio', *griglia(lambda u, v: c + v3(-.5 - .55 * u ** 2, .3 + 2.35 * u * sin(2 * pi * v) - .5 * u, s * (1.35 + 1.9 * u + 1.55 * u * cos(2 * pi * v))), 8, 28, cv=True), P, 60); metti('Rosa', *griglia(lambda u, v: c + v3(-.38 - .55 * u ** 2, .3 + 2.0 * u * sin(2 * pi * v) - .5 * u, s * (1.45 + 1.85 * u + 1.25 * u * cos(2 * pi * v))), 6, 26, cv=True), P, 60); sfera('Bianco', c + v3(1.5, .55, s * .85), .36, P, 10, 14); sfera('Nero', c + v3(1.76, .56, s * .9), .2, P, 8, 10); tubo('Crema', [c + v3(1.3, -.9, s * .8), c + v3(2.3, -1.4, s * 1.0), c + v3(3.1, -1.0, s * 1.05)], [.27, .22, .03], 10, P)
tubo('Grigio', [c + v3(1.5 + 2.4 * sin(t * 1.25), -.25 - 1.5 * sin(t * 2.3) + 2.6 * max(0, t - .5) ** 1.3 * 2, 0) for t in np.linspace(0, 1.15, 18)], [.82 - .42 * t for t in np.linspace(0, 1, 18)], 16, P)
metti('Rosso', *griglia(lambda u, v: v3(-.4 + (v - .5) * 3.3, 5.1 + 2.78 * cos((u - .5) * 2.3), 2.68 * sin((u - .5) * 2.3)), 20, 10), P, 60); tubo('Oro', [v3(-.4 + 1.65 * k, 5.1 + 2.83 * cos(t), 2.73 * sin(t)) for k, L in ((1, np.linspace(-1.15, 1.15, 20)), (-1, np.linspace(1.15, -1.15, 20))) for t in L], .13, 8, P, True); [sfera('Oro', v3(-.4 + x, 5.1 + 2.8 * cos(1.2), s * 2.8 * sin(1.22)), .22, P, 7, 10) for s in (-1, 1) for x in np.linspace(-1.5, 1.5, 7)]
tornio('Oro', c + v3(-.1, 1.75, 0), (-.15, 1, 0), [(0, 1.0), (.5, 1.05), (.55, .9)], 24, P); tubo('Rosso', [c + v3(-.2, 2.1, 0), c + v3(-.6, 3.6, 0), c + v3(-1.6, 4.3, 0)], [.18, .5, .05], 10, P); tubo('Grigio', [v3(-3.7, 5.6, 0), v3(-4.5, 5.2, 0), v3(-4.7, 4.0, .2)], [.24, .16, .1], 8, P)
# ---------- foca con la palla sul naso ----------
P = 'foca'; cor = [v3(-4.2, .55, 0), v3(-2.6, .8, 0), v3(-.8, 1.35, 0), v3(.7, 2.3, 0), v3(1.3, 3.7, 0), v3(1.35, 4.9, 0), v3(1.75, 5.7, 0)]; tubo('Foca', [cor[min(5, int(t))] + (cor[min(5, int(t)) + 1] - cor[min(5, int(t))]) * (t - min(5, int(t))) for t in np.linspace(0, 6, 31)], np.interp(np.linspace(0, 6, 31), range(7), [.3, .95, 1.45, 1.4, 1.0, .82, .78]), 24, P); sfera('Foca', v3(1.8, 5.8, 0), (1.05, .9, .9), P, 16, 22); sfera('Foca', v3(2.75, 6.1, 0), (.62, .42, .5), P, 12, 16); sfera('Nero', v3(3.28, 6.35, 0), .2, P, 8, 10)
for s in (-1, 1): sfera('Nero', v3(2.35, 6.2, s * .68), .17, P, 8, 10); sfera('Foca', v3(.9, 1.1, s * 1.9), (.55, .22, 1.35), P, 10, 16); sfera('Foca', v3(-4.7, .5, s * .6), (1.0, .18, .6), P, 9, 14); [tubo('Crema', [v3(3.0, 6.0, s * .3), v3(3.5, 5.9 + k, s * 1.2)], [.035, .01], 5, P) for k in (-.25, 0, .25)]
gorgiera('Rosso', v3(1.35, 4.5, 0), .7, 1.9, P, 11, .24)
# ---------- leone seduto ----------
P = 'leone'; sfera('Sabbia', v3(-.7, 1.9, 0), (1.9, 1.75, 1.5), P, 16, 22); tubo('Sabbia', [v3(-.6, 2.4, 0), v3(.4, 3.8, 0), v3(.9, 5.0, 0)], [1.55, 1.3, 1.0], 18, P)
for s in (-1, 1): tubo('Sabbia', [v3(.6, 3.4, s * .85), v3(1.2, 1.8, s * .9), v3(1.3, .4, s * .9)], [.62, .5, .46], 12, P); sfera('Sabbia', v3(1.6, .36, s * .9), (.75, .36, .5), P, 9, 14); sfera('Sabbia', v3(-.2, .9, s * 1.45), (1.3, .95, .55), P, 10, 14); sfera('Sabbia', v3(1.0, 7.0, s * 1.15), (.25, .42, .42), P, 8, 12)
c = v3(1.2, 5.8, 0)
for k, (n, r, g) in enumerate(((17, 1.55, .62), (14, 1.25, .58))):
    for i in range(n): a = 2 * pi * i / n + k * .2; sfera('Criniera', c + v3(-.35 - .45 * (1 - k), r * sin(a), r * cos(a)), g, P, 7, 10)
sfera('Sabbia', c, (1.15, 1.2, 1.15), P, 14, 20); sfera('Crema', c + v3(1.0, -.4, 0), (.5, .42, .62), P, 10, 16); sfera('Nero', c + v3(1.45, -.12, 0), (.16, .17, .26), P, 7, 10); tubo('Sabbia', [v3(-2.3, 1.0, 0), v3(-3.6, .9, .6), v3(-4.0, 2.1, .9)], [.2, .17, .15], 8, P); sfera('Criniera', v3(-4.05, 2.4, .95), .45, P, 8, 10)
for s in (-1, 1): sfera('Bianco', c + v3(.95, .35, s * .42), .2, P, 8, 12); sfera('Nero', c + v3(1.1, .35, s * .42), .12, P, 7, 9)
# ---------- sgabello (pezzo della torre, alto 6,8 e centrato), palla a spicchi di raggio 1, birillo ----------
sgabello(v3(0, -3.4, 0), 3.5, 2.7, 6.75, 'sgabello')
for i in range(6): a0, a1 = 2 * pi * i / 6, 2 * pi * (i + 1) / 6; metti(('Rosso', 'Bianco', 'Blu', 'Giallo', 'Verde', 'Bianco')[i], *griglia(lambda u, v: v3(sin(pi * v) * cos(a0 + (a1 - a0) * u), cos(pi * v), sin(pi * v) * sin(a0 + (a1 - a0) * u)), 5, 15), 'palla', 70)
[tornio('Bianco', v3(0, 0, 0), (0, s, 0), [(.985, .2), (1.03, .16), (1.035, .01)], 16, 'palla') for s in (-1, 1)]
tornio('Bianco', v3(0, -1.2, 0), (0, 1, 0), [(0, .01), (0, .26), (.35, .42), (.8, .50), (1.25, .38), (1.6, .2), (1.85, .18), (2.15, .27), (2.35, .2), (2.42, .01)], 20, 'birillo'); [tornio('Rosso', v3(0, -1.2, 0), (0, 1, 0), p, 20, 'birillo') for p in ([(.62, .487), (.98, .487)], [(1.62, .212), (1.84, .195)])]

# ---------- giostra: tutto gira attorno all'asse; i cavalli sono un pezzo a parte e vanno su e giu' ----------
P = 'giostra'; R = 15; tornio('Rosso', v3(0, 0, 0), (0, 1, 0), [(0, R * 1.05), (1.3, R * 1.05), (1.35, .01)], 60, P); tornio('Oro', v3(0, 0, 0), (0, 1, 0), [(1.0, R * 1.07), (1.45, R * 1.07), (1.46, R)], 60, P); tornio('Crema', v3(0, 0, 0), (0, 1, 0), [(1.3, 4.2), (13, 3.4)], 24, P)
for i in range(12):
    a = 2 * pi * i / 12; a1 = a + 2 * pi / 12; d = v3(cos(a), 0, sin(a)); m = ('TelaRossa', 'TelaBianca')[i % 2]; metti(m, *griglia(lambda u, v: v3((R * 1.14 * (1 - v)) * cos(a + (a1 - a) * u), 12.5 + 7.5 * (v * .3 + v ** 1.7 * .7), (R * 1.14 * (1 - v)) * sin(a + (a1 - a) * u)), 5, 9), P, 60); metti(('TelaBianca', 'TelaRossa')[i % 2], *griglia(lambda u, v: v3(R * 1.15 * cos(a + (a1 - a) * u), 12.6 - v * (.9 + 1.2 * sin(pi * u)), R * 1.15 * sin(a + (a1 - a) * u)), 9, 3), P, 60)
    sfera('Lampada', d * R * 1.17 + v3(0, 12.9, 0), .36, P, 7, 10); stella('Giallo', v3(0, 7.5, 0) + d * 3.75, d, 1.2, .5, .25, P)
tornio('Oro', v3(0, 19.7, 0), (0, 1, 0), [(0, 1.0), (.9, .5), (1.6, .4), (2.2, .9), (3.0, .9), (3.7, .01)], 24, P)
P = 'cavallo'; tubo('Oro', [v3(0, -4, 0), v3(0, 7.5, 0)], .14, 10, P); sfera('Bianco', v3(0, 0, 0), (1.75, .9, .78), P, 14, 20); tubo('Bianco', [v3(1.1, .3, 0), v3(1.9, 1.5, 0), v3(2.1, 2.2, 0)], [.72, .5, .42], 14, P); sfera('Bianco', v3(2.55, 2.2, 0), (.85, .42, .38), P, 10, 14); sfera('Rosa', v3(3.2, 2.05, 0), (.28, .28, .3), P, 8, 10)
for s in (-1, 1): sfera('Nero', v3(2.6, 2.4, s * .33), .1, P, 6, 8); tubo('Bianco', [v3(1.0, -.4, s * .45), v3(2.0, -.9, s * .5), v3(1.7, -1.9, s * .5)], [.32, .22, .17], 9, P); tubo('Bianco', [v3(-1.1, -.3, s * .45), v3(-1.9, -1.0, s * .5), v3(-2.5, -1.7, s * .5)], [.36, .23, .17], 9, P); [sfera('Oro', p, .24, P, 7, 9) for p in (v3(1.68, -1.95, s * .5), v3(-2.55, -1.75, s * .5))]; tubo('Bianco', [v3(2.15, 2.5, s * .2), v3(2.1, 2.95, s * .25)], [.14, .02], 6, P)
[sfera('Rosa', v3(1.75 - .55 * t, 2.75 - 1.9 * t, 0), (.38, .36, .2), P, 7, 9) for t in np.linspace(0, 1, 6)]; tubo('Rosa', [v3(-1.65, .3, 0), v3(-2.5, .5, 0), v3(-3.0, -.6, 0)], [.26, .34, .05], 9, P); sfera('Blu', v3(-.1, .62, 0), (.85, .42, .72), P, 10, 14); tubo('Oro', [v3(-.1 + .9 * cos(a), .62 + .2, .76 * sin(a)) for a in np.linspace(0, 2 * pi, 20, endpoint=False)], .08, 6, P, True)
# ---------- ruota panoramica (gira attorno a z), cabina appesa ----------
P = 'panoramica'; R = 26
for s in (-1, 1):
    anello('Rosso', v3(0, 0, s * 2.2), (0, 0, 1), R, .42, P, 64, 8); anello('Bianco', v3(0, 0, s * 2.2), (0, 0, 1), R * .62, .28, P, 48, 6); stella('Giallo', v3(0, 0, s * 2.7), (0, 0, s), 6.5, 2.8, 1.2, P, 8)
    for i in range(12): a = 2 * pi * i / 12; tubo('Crema', [v3(2 * cos(a), 2 * sin(a), s * 2.2), v3(R * cos(a), R * sin(a), s * 2.2)], .26, 7, P)
    for i in range(48): a = 2 * pi * i / 48; sfera(('Lampada', 'LampadaRosa')[i % 2], v3((R + .1) * cos(a), (R + .1) * sin(a), s * 2.75), .36, P, 6, 8)
for i in range(12): a = 2 * pi * i / 12; tubo('Oro', [v3(R * cos(a), R * sin(a), -2.4), v3(R * cos(a), R * sin(a), 2.4)], .3, 8, P)
tubo('Oro', [v3(0, 0, -5), v3(0, 0, 5)], 1.2, 20, P)
P = 'cabina'; tornio('Giallo', v3(0, -4.2, 0), (0, 1, 0), [(0, .01), (0, 1.4), (.25, 1.9), (1.5, 2.0), (1.6, 1.8)], 24, P); tornio('Rosso', v3(0, -.9, 0), (0, 1, 0), [(0, 2.3), (.2, 2.3), (1.2, .2), (1.25, .01)], 24, P); [tubo('Oro', [v3(1.8 * cos(a), -2.6, 1.8 * sin(a)), v3(1.9 * cos(a), -.8, 1.9 * sin(a))], .1, 6, P) for a in np.arange(4) * pi / 2 + .78]; [(sfera('Pelle', v3(0, -1.9, s * .8), .45, P, 8, 12), sfera(m, v3(-.08, -1.72, s * .8), .5, P, 7, 10), sfera(t, v3(0, -2.9, s * .8), (.6, .8, .6), P, 8, 12)) for s, m, t in ((-1, 'Capelli1', 'Blu'), (1, 'Capelli4', 'Verde'))]
# ---------- trapezista: origine al perno, 22 metri piu' in alto delle mani ----------
P = 'trapezio'; [tubo('Crema', [v3(0, 0, s * 1.5), v3(0, -22, s * 1.5)], .07, 6, P) for s in (-1, 1)]; tubo('Oro', [v3(0, -22, -1.9), v3(0, -22, 1.9)], .15, 10, P)
for s in (-1, 1): tubo('Pelle', [v3(0, -22, s * .9), v3(0, -23.6, s * .75), v3(0, -24.6, s * .55)], [.24, .26, .3], 10, P); tubo('Bianco', [v3(0, -27.3, s * .3), v3(.7, -29.0, s * .35), v3(1.7, -30.1, s * .3)], [.42, .32, .24], 10, P); sfera('Rosso', v3(2.0, -30.4, s * .3), (.5, .28, .25), P, 8, 10)
tubo('Rosso', [v3(0, -24.5, 0), v3(0, -25.8, 0), v3(.05, -27.4, 0)], [.72, .58, .68], 16, P); stella('Giallo', v3(.62, -25.2, 0), (1, 0, 0), .5, .2, .15, P); sfera('Pelle', v3(.12, -23.7, 0), .5, P, 12, 16); sfera('Capelli1', v3(-.05, -23.5, 0), .53, P, 10, 14); gorgiera('Giallo', v3(.05, -27.2, 0), .6, 1.25, P, 9, .16)
# ---------- cannone con la stella e l'uomo proiettile ----------
P = 'cannone'; D = versore((1, .75, 0)); c = v3(-.6, 3.4, 0); tornio('Rosso', c, D, [(-3.2, .01), (-3.1, 1.2), (-2.2, 1.9), (0, 1.95), (5.5, 1.6)], 32, P); tornio('Oro', c, D, [(5.4, 1.7), (5.5, 2.15), (6.4, 2.15), (6.45, 1.35), (4.0, 1.3)], 32, P); [tornio('Oro', c, D, [(k, 2.0 - max(0, k) * .06), (k + .05, 2.12 - max(0, k) * .06), (k + .45, 2.1 - max(0, k) * .06), (k + .5, 1.95 - max(0, k) * .06)], 32, P) for k in (-1.4, 1.4, 3.4)]; sfera('Oro', c - D * 3.5, .6, P, 10, 14); tornio('Nero', c, D, [(4.2, 1.3), (4.21, .01)], 24, P)
for s in (-1, 1): anello('Blu', v3(-.6, 2.5, s * 2.5), (0, 0, 1), 2.3, .34, P, 36, 10); sfera('Oro', v3(-.6, 2.5, s * 2.6), .6, P, 10, 14); [tubo('Giallo', [v3(-.6, 2.5, s * 2.5), v3(-.6 + 2.2 * cos(a), 2.5 + 2.2 * sin(a), s * 2.5)], .2, 8, P) for a in np.arange(8) * pi / 4]; stella('Giallo', c + D * .2 + v3(0, 0, s * 1.85), (0, 0, s), 1.1, .45, .3, P)
P = 'proiettile'; sfera('Bianco', v3(.9, 0, 0), .62, P, 12, 16); sfera('Rosso', v3(1.35, 0, 0), .2, P, 7, 9); tornio('Blu', v3(1.15, 0, 0), (-1, 0, 0), [(-.1, .66), (.35, .74), (.7, .5), (.75, .01)], 20, P); tubo('Rosso', [v3(.4, 0, 0), v3(-.8, 0, 0)], [.58, .5], 14, P)
for s in (-1, 1): tubo('Bianco', [v3(-.8, 0, s * .25), v3(-2.4, 0, s * .3)], [.3, .22], 10, P); sfera('Rosso', v3(-2.6, 0, s * .3), (.2, .35, .25), P, 7, 9); tubo('Rosso', [v3(.2, 0, s * .5), v3(1.9, 0, s * .8)], [.24, .18], 9, P); sfera('Bianco', v3(2.0, 0, s * .8), .24, P, 7, 9)
metti('Giallo', *griglia(lambda u, v: v3(.2 - 2.6 * u, .55 + .5 * u + .18 * sin(v * 9 + u * 3), (v - .5) * (1.2 + 1.9 * u)), 8, 14), P, 60)

# ---------- cannone gigante: l'auto entra da dietro. Origine sul pavimento all'ingresso, canna lungo +x, pavimento a y = 0 ----------
P = 'cannonissimo'; AX, RI, L = 5.4, 7.7, 34.0; asse = v3(0, AX, 0); X = (1, 0, 0)
re = lambda x: 9.7 - 1.5 * liscio(2, L - 3, x)
tornio('Rosso', asse, X, [(x, re(x)) for x in np.linspace(0, L - 1.5, 15)], 56, P, 50); tornio('Bocca', asse, X, [(L, RI - .1), (L * .66, RI), (L * .33, RI), (0, RI)], 48, P, 50)
for x, g in ((0, 1.0), (6.5, .5), (14, .5), (21.5, .5)): tornio('Oro', asse, X, [(x, re(x)), (x + .05, re(x) + g), (x + 1.3, re(x) + g), (x + 1.35, re(x))], 56, P, 40)
tornio('Oro', asse, X, [(0, RI), (-.25, RI + .3), (-.25, re(0) + .7), (.05, re(0) + 1.0)], 56, P, 40); tornio('Oro', asse, X, [(L - 3.2, re(L)), (L - 1.6, re(L) + 1.5), (L + .1, re(L) + 1.7), (L + .35, re(L) + .9), (L, RI - .1)], 56, P, 40)
mez = (RI ** 2 - AX ** 2) ** .5; metti('Arancio', [v3(0, 0, -mez), v3(L, 0, -mez), v3(L, 0, mez), v3(0, 0, mez)], [(0, 1, 2, 3)], P); [scatola('Crema', v3(x, .03, 0), (.9, .06, mez * 1.9), P, .2, 6) for x in np.arange(2, L, 3.2)]
for k in range(3):       # spirale di lampadine dentro la canna: corre verso la bocca
    for i in range(34): a = 2 * pi * (k / 3 + i / 34 * 1.25); d = v3(0, cos(a), sin(a)); q = asse + v3(.8 + i * (L - 1.5) / 34, 0, 0) + d * (RI - .22); (q[1] > .5) and sfera(('Lampada', 'LampadaRosa', 'Lampada')[k], q, .3, P, 6, 8)
for i in range(28): a = 2 * pi * i / 28; d = v3(0, cos(a), sin(a)); sfera('Lampada', asse + v3(-.35, 0, 0) + d * (re(0) + .15), .42, P, 7, 9); sfera('Lampada', asse + v3(L + .25, 0, 0) + d * (re(L) + 1.3), .42, P, 7, 9)
for s in (-1, 1):
    for x in (4, 10.8, 18.2, 26.5): stella('Giallo', asse + v3(x, 1.4, s * (re(x) - .15)), (0, .12, s), 2.3, .95, .5, P)
    c = v3(13.5, -.8, s * 11.6); anello('Blu', c, (0, 0, 1), 9.2, 1.0, P, 56, 12); tornio('Oro', c - v3(0, 0, s * 1.2), (0, 0, s), [(0, 1.9), (2.6, 1.7), (3.1, .9), (3.15, .01)], 24, P); [tubo('Giallo', [c, c + v3(8.8 * cos(a), 8.8 * sin(a), 0)], [.75, .5], 10, P) for a in np.arange(10) * pi / 5]; stella('Rosso', c + v3(0, 0, s * .8), (0, 0, s), 3.6, 1.5, .8, P)
[tubo('Oro', [v3(13.5, -.8, s * 7.4), v3(13.5, -.8, s * 11)], 1.1, 16, P) for s in (-1, 1)]

H = {}; scena = esporta(H, OUT, {'': 2.5, 'faccione': 7., 'cannonissimo': 5., 'palla': 1., 'birillo': .6, 'proiettile': .8, 'cavallo': 1., 'cabina': 1.5, 'panoramica': 2., 'giostra': 4., 'sgabello': 2.}, 64000)
# ---------- anteprima: un foglio con tutti i pezzi ----------
from mathutils import Matrix
S = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(S.collection.all_objects)]; K = {}; Z = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); R_ = lambda a: Matrix.Rotation(a, 4, 'Y')
DOVE = {'faccione': [(0, 0, 0, pi)], 'giocoliere': [(-12, 0, 42, 0)], 'braccioS': [(-12, 10.6, 39.6, 0)], 'braccioD': [(-12, 10.6, 44.4, 0)], 'elefante': [(0, 0, 62, .5)], 'foca': [(0, 0, 76, .5)], 'leone': [(0, 0, 86, .5)], 'sgabello': [(0, 3.4, 97, 0)], 'palla': [(6, 1, 104, 0)], 'birillo': [(6, 1.2, 108, 0)], 'giostra': [(-20, 0, 128, 0)], 'cavallo': [(-20 + 11 * cos(a), 5, 128 + 11 * sin(a), -a - pi / 2) for a in np.arange(8) * pi / 4], 'panoramica': [(-30, 30, 180, pi / 2)], 'cabina': [(-30, 30 + 26 * sin(a), 180 + 26 * cos(a), 0) for a in np.arange(12) * pi / 6], 'trapezio': [(0, 40, 112, .6)], 'cannone': [(6, 0, 52, .9)], 'cannonissimo': [(-20, 62, 112, .8)], 'proiettile': [(0, 20, 96, .7)]}
for parte, mat, me in scena:
    if mat not in K: K[mat] = m = bpy.data.materials.new(mat); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF'].inputs; d = MAT[mat]; p['Base Color'].default_value = (*[(x / 255) ** 2.2 for x in hexa(d[0])], 1); p['Roughness'].default_value = d[1]; p['Metallic'].default_value = d[2]
    me.materials.clear(); me.materials.append(K[mat])
    for x, y, z, a in DOVE[parte]: o = bpy.data.objects.new('o', me); S.collection.objects.link(o); o.matrix_world = Z @ Matrix.Translation((x, y, z)) @ R_(a)
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 245; cd.clip_end = 900; co = bpy.data.objects.new('c', cd); S.collection.objects.link(co); co.location = (300, -92, 62); co.rotation_euler = (math.radians(84), 0, pi / 2); S.camera = co
l = bpy.data.lights.new('l', 'SUN'); l.energy = 3; l.angle = .4; lo = bpy.data.objects.new('l', l); lo.rotation_euler = (math.radians(40), math.radians(35), 0); S.collection.objects.link(lo); w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
r = S.render; r.engine = 'CYCLES'; S.cycles.samples = 24; S.cycles.use_denoising = True; S.view_settings.view_transform = 'Standard'; r.resolution_x, r.resolution_y = 2000, 560; r.image_settings.file_format = 'PNG'; r.filepath = PNG; bpy.ops.render.render(write_still=True)
