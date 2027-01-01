"""La CIRCO Pernacchia, l'auto da clown del garage: nasce tutta da qui, non fa parte della raccolta Veicoli.
blender -b --factory-startup -P clown.py -- uscita.bin profilo.png
Assi del gioco: x avanti, y in alto, z a destra, metri, suolo a 0. Stesso formato di esporta_leggera.py, con in piu'
`mobili`: la chiavetta che gira e i palloncini che ondeggiano."""
import bpy, sys, json, struct, math, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
OUT, PNG = sys.argv[sys.argv.index('--') + 1:][:2]; random.seed(11); pi, sin, cos = math.pi, math.sin, math.cos
# colore sRGB, ruvidita', metallo, patina, sporco, luce (0 niente, 128 accesa, 255 stop)
MAT = {'Giallo': ('#ffc91f', .32, 0, 1, .3), 'Rosso': ('#e0201b', .3, 0, 1, .25), 'Blu': ('#1f6fe0', .32, 0, 1, .25), 'Verde': ('#27b25a', .35, 0, .8, .2), 'Viola': ('#8b3fd1', .35, 0, .8, .2), 'Rosa': ('#ff7db8', .4, 0, .8, .2), 'Arancio': ('#ff7a1a', .5, 0, .2, .1), 'Bianco': ('#fbf6ea', .4, 0, .6, .2), 'TelaRossa': ('#d81e1a', .85, 0, 0, .1), 'TelaBianca': ('#fff4e0', .85, 0, 0, .1), 'Nero': ('#141316', .3, 0, .8, .1), 'Gomma': ('#232224', .85, 0, 0, .6), 'Cuoio': ('#5a1f1a', .6, 0, .1, .1), 'Ottone': ('#e6b04c', .22, 1, 0, .1), 'Cromo': ('#d9dce0', .16, 1, 0, .1), 'Pelle': ('#ffe9dc', .6, 0, 0, 0), 'Capelli1': ('#ff6a13', .9, 0, 0, 0), 'Capelli2': ('#27a5ff', .9, 0, 0, 0), 'Capelli3': ('#3fd05a', .9, 0, 0, 0), 'Capelli4': ('#ff4fa0', .9, 0, 0, 0), 'Stop': ('#ff2210', .4, 0, 0, 0, 255), 'Faro': ('#fff3cf', .4, 0, 0, 0, 128), 'Vetro': ('#dfeaf0', .04, 0, 0, 0)}
pezzi = {}
def metti(mat, V, F, parte='corpo', liscia=42): pezzi.setdefault((parte, mat, liscia), []).append((np.asarray(V, float).reshape(-1, 3), [tuple(f) for f in F]))
v3 = lambda *a: np.array(a, float)
def versore(a): a = np.asarray(a, float); return a / max(np.linalg.norm(a), 1e-9)
def terna(d):
    """due assi perpendicolari a d"""
    d = versore(d); a = versore(np.cross(d, v3(0, 1, 0) if abs(d[1]) < .9 else v3(1, 0, 0))); return a, np.cross(a, d)
def griglia(f, nu, nv, cu=False, cv=False):
    V = [f(i / (nu if cu else nu - 1), j / (nv if cv else nv - 1)) for i in range(nu) for j in range(nv)]; F = []
    for i in range(nu if cu else nu - 1):
        for j in range(nv if cv else nv - 1): a, b = (i + 1) % nu, (j + 1) % nv; F.append((i * nv + j, a * nv + j, a * nv + b, i * nv + b))
    return V, F
def sfera(mat, c, r, parte='corpo', nu=14, nv=20, da=0., a=1., asse=(0, 1, 0), liscia=60):
    """ellissoide; da e a tagliano una calotta lungo l'asse"""
    r = np.ones(3) * r; A, B = terna(asse); D = versore(asse); metti(mat, *griglia(lambda u, v: c + (D * cos(pi * (da + (a - da) * u)) + (A * cos(2 * pi * v) + B * sin(2 * pi * v)) * sin(pi * (da + (a - da) * u))) * r, nu, nv, cv=True), parte, liscia)
def tornio(mat, c, asse, prof, n=32, parte='corpo', liscia=40):
    """profilo di coppie (lungo l'asse, raggio)"""
    A, B = terna(asse); D = versore(asse); metti(mat, *griglia(lambda u, v: c + D * prof[round(u * (len(prof) - 1))][0] + (A * cos(2 * pi * v) + B * sin(2 * pi * v)) * prof[round(u * (len(prof) - 1))][1], len(prof), n, cv=True), parte, liscia)
def tubo(mat, P, r, n=10, parte='corpo', chiuso=False, piatto=1.):
    P = [np.asarray(p, float) for p in P]; m = len(P); r = r if hasattr(r, '__len__') else [r] * m; V = []; A = None
    for i, p in enumerate(P):
        t = versore(P[(i + 1) % m] - P[i - 1] if chiuso or 0 < i < m - 1 else P[min(i + 1, m - 1)] - P[max(i - 1, 0)]); A = terna(t)[0] if A is None else versore(A - t * (A @ t)); B = np.cross(t, A); V += [p + (A * cos(2 * pi * j / n) + B * sin(2 * pi * j / n) * piatto) * r[i] for j in range(n)]
    F = [(i * n + j, (i + 1) % m * n + j, (i + 1) % m * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(m if chiuso else m - 1) for j in range(n)]
    if not chiuso: F += [tuple(range(n)), tuple(range((m - 1) * n, m * n))]
    metti(mat, V, F, parte)
def anello(mat, c, asse, R, r, parte='corpo', n=36, m=10, R2=None): A, B = terna(asse); tubo(mat, [c + A * cos(2 * pi * i / n) * R + B * sin(2 * pi * i / n) * (R2 or R) for i in range(n)], r, m, parte, True)
def scatola(mat, c, l, parte='corpo', e=.35, n=12, M=np.eye(3)):
    """blocchetto dagli spigoli morbidi (superellissoide)"""
    p = lambda x: math.copysign(abs(x) ** e, x); metti(mat, *griglia(lambda u, v: c + M @ (v3(p(sin(pi * u)) * p(cos(2 * pi * v)), p(cos(pi * u)), p(sin(pi * u)) * p(sin(2 * pi * v))) * np.asarray(l) / 2), n, n * 2, cv=True), parte)
def stella(mat, c, asse, R, r, h, parte='corpo', punte=5):
    A, B = terna(asse); D = versore(asse); n = punte * 2; P = [(A * cos(pi * i / punte) + B * sin(pi * i / punte)) * (R if i % 2 == 0 else r) for i in range(n)]; V = [c + p for p in P] + [c + p * .93 + D * h * .5 for p in P] + [c + D * h]; metti(mat, V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)], parte, 20)
liscio = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))

# ---------- scocca: un uovo basso e panciuto ----------
def scocca(u, v, g=0.):
    x = -1.42 + 2.94 * (.5 - .5 * cos(pi * u)); s = max(0, 1 - abs((x - .05) / 1.47) ** 3.2) ** .5; su = 1.03 - .17 * liscio(.35, 1.45, x) + .03 * liscio(-.5, -1.2, x); c, d = (su + .36) / 2, (su - .36) / 2; w = .64 - .05 * abs(x); p = lambda q: math.copysign(abs(q) ** .74, q); a = 2 * pi * v; return v3(x, c + p(sin(a)) * (d * (.25 + .75 * s) * min(1, s * 3) + g), p(cos(a)) * (w * s + g))
V, F = griglia(scocca, 46, 56, cv=True); metti('Giallo', V, F); GUSCIO = BVHTree.FromPolygons([tuple(q) for q in V], F)
def su_scocca(o, d, k=.004):
    """punto e normale verso chi guarda, dove il raggio incontra la scocca"""
    P, N, _, _ = GUSCIO.ray_cast(Vector(o), Vector(versore(d)))
    if P is None: return None
    N = np.array(N); N = -N if N @ np.asarray(d, float) > 0 else N; return np.array(P) + N * k, N
# pallini veri, adagiati sulla curva
def pallino(mat, o, d, r):
    c = su_scocca(o, d)
    if c is None: return False
    P, N = c; A, B = terna(N); V = [P + N * .006]; 
    for k in (.55, .92, 1.):
        for j in range(22):
            q = su_scocca(P + N * .3 + (A * cos(2 * pi * j / 22) + B * sin(2 * pi * j / 22)) * r * k, -N, .007 if k < 1 else -.002)
            if q is None: return False
            V.append(q[0])
    metti(mat, V, [(0, 1 + j, 1 + (j + 1) % 22) for j in range(22)] + [(1 + 22 * k + j, 1 + 22 * (k + 1) + j, 1 + 22 * (k + 1) + (j + 1) % 22, 1 + 22 * k + (j + 1) % 22) for k in (0, 1) for j in range(22)]); return True
TINTE = ['Rosso', 'Blu', 'Verde', 'Viola', 'Rosa']; i = 0
for s in (-1, 1):
    for x, y, r in ((-.34, .84, .10), (-.05, .70, .085), (.22, .88, .095), (.02, .95, .05), (.42, .68, .06), (-.30, .60, .065), (-1.15, .98, .06)): pallino(TINTE[i % 5], (x, y, s * 2), (0, 0, -s), r); i += 1
for x, z, r in ((.78, 0, .10), (1.28, .33, .07), (1.28, -.33, .07), (.82, .36, .08), (.82, -.36, .08), (-1.12, .22, .09), (-1.08, -.25, .08), (-1.28, -.02, .06)): pallino(TINTE[i % 5], (x, 3, z), (0, -1, 0), r); i += 1

# ---------- muso: naso, sorriso, occhi ----------
sfera('Rosso', v3(1.56, .79, 0), .185, nu=22, nv=32); anello('Bianco', v3(1.435, .79, 0), (1, 0, 0), .15, .028)
su = lambda t: .605 + .11 * t * t; giu = lambda t: .44 + .275 * t * t
def bocca(y, z, k): q = su_scocca((3, y, z), (-1, 0, 0), k); return q[0]
T = np.linspace(-1, 1, 25); metti('Nero', *griglia(lambda u, v: bocca(giu(2 * u - 1) + (su(2 * u - 1) - giu(2 * u - 1)) * v, .43 * (2 * u - 1), .008), 25, 5))
tubo('Rosso', [bocca(su(t), .43 * t, .016) for t in T], [.014 + .020 * (1 - t * t) for t in T]); tubo('Rosso', [bocca(giu(t), .43 * t, .016) for t in T], [.014 + .030 * (1 - t * t) for t in T])
for t in np.linspace(-.72, .72, 8): h = su(t) - giu(t); scatola('Bianco', bocca(su(t) - h * .38, .43 * t, .012), (.045, h * .62, .074), n=8)
for s in (-1, 1):
    c = v3(1.06, 1.13, s * .255); d = versore((1, .12, -s * .22)); sfera('Bianco', c, .195, nu=20, nv=28); sfera('Nero', c + d * .118, .095, nu=12, nv=20); sfera('Bianco', c + d * .196 + v3(0, .035, .03), .022, nu=8, nv=10)
    sfera('Blu', c, .207, da=0, a=.40, asse=(-.55, 1, s * .12), nu=10, nv=28); a, b = terna(versore((-.55, 1, s * .12))); anello('Blu', c + versore((-.55, 1, s * .12)) * .207 * cos(pi * .4), (-.55, 1, s * .12), .207 * sin(pi * .4), .012, n=32, m=8)
    for k in (-.5, 0, .5): p = c + v3(.16, .135 - abs(k) * .03, k * .2); tubo('Nero', [p, p + v3(.05, .03, k * .03), p + v3(.075, .085, k * .06)], [.012, .009, .002], 6)
    tornio('Cromo', v3(1.30, .60, s * .575), (1, 0, s * .15), [(-.12, .02), (-.08, .07), (0, .088), (.02, .088), (.02, .074)], 24); sfera('Faro', v3(1.312, .60, s * .577), (.03, .074, .074), nu=8, nv=18)
# papillon al posto del paraurti
for s in (-1, 1): metti('Blu', *griglia(lambda u, v: v3(1.50 + .055 * cos(2 * pi * v) * (1 - .3 * u) - .10 * u * u, .335 + (.045 + .115 * u ** .8) * sin(2 * pi * v) * (1 + .06 * sin(u * 9)), s * (.02 + .50 * u)), 14, 20, cv=True)); metti('Blu', *griglia(lambda u, v: v3(1.40 + .0385 * cos(2 * pi * v) * u, .335 + .157 * sin(2 * pi * v) * u, s * .519), 3, 20, cv=True)); [sfera('Giallo', v3(1.545 - .07 * k * k, .335 + y, s * (.06 + .42 * k)), (.014, .03, .03), nu=6, nv=12) for k, y in ((.35, .03), (.68, -.05), (.85, .06))]
sfera('Rosso', v3(1.52, .335, 0), (.075, .07, .065)); tubo('Cromo', [v3(1.2, .40, 0), v3(1.45, .345, 0)], .03)

# ---------- parafanghi, ruote, scarpe ----------
RU = [(.93, .40, -.74), (.93, .40, .74), (-.88, .50, -.74), (-.88, .50, .74)]
for x, r, z in RU:
    R = r + .10; m = 'Blu' if x > 0 else 'Rosso'; s = np.sign(z)
    def arco(u, v, R=R, x=x, r=r, z=z): a = -.12 + (pi + .24) * u; k = (1 - abs(2 * u - 1) ** 5) ** .5; q = R + .075 * k * sin(2 * pi * v); return v3(x + q * cos(a), r + q * sin(a), z - np.sign(z) * .03 + .205 * (.55 + .45 * k) * cos(2 * pi * v))
    metti(m, *griglia(arco, 40, 20, cv=True)); tubo('Bianco', [arco(u, 0 if s > 0 else .5) + v3(0, 0, s * .002) for u in np.linspace(.02, .98, 34)], .012, 8)
def ruota(parte, r, cerchio, punta):
    w = .115; tornio('Gomma', v3(0, 0, 0), (0, 0, 1), [(-w * .8, r * .66), (-w * 1.05, r * .80), (-w, r * .92), (-w * .55, r * .985), (w * .55, r * .985), (w, r * .92), (w * 1.05, r * .80), (w * .8, r * .66)], 44, parte); tornio('Bianco', v3(0, 0, -w * 1.05), (0, 0, 1), [(.006, r * .71), (-.010, r * .74), (-.010, r * .85), (.008, r * .88)], 44, parte)
    tornio(cerchio, v3(0, 0, 0), (0, 0, 1), [(-w * .85, r * .68), (-w * 1.0, r * .66), (-w * .8, r * .60), (-w * .45, r * .42), (-w * .62, r * .12), (-w * .62, .002)], 36, parte); tornio('Nero', v3(0, 0, 0), (0, 0, 1), [(w * .8, r * .67), (w * .55, r * .5), (w * .55, .002)], 28, parte); stella(punta, v3(0, 0, -w * .58), (0, 0, -1), r * .56, r * .25, .055, parte); sfera('Rosso', v3(0, 0, -w * .58 - .045), r * .12, parte, 10, 16)
    for i in range(20):
        a = 2 * pi * i / 20; M = np.array([[cos(a), -sin(a), 0], [sin(a), cos(a), 0], [0, 0, 1]])
        for s in (-1, 1): b = a + s * .07; M = np.array([[cos(b), -sin(b), 0], [sin(b), cos(b), 0], [0, 0, 1]]); scatola('Gomma', M @ v3(r * .985, 0, s * w * .45), (.035, r * .14, w * .72), parte, n=5, M=M)
ruota('ruota', .40, 'Rosa', 'Giallo'); ruota('ruota1', .50, 'Verde', 'Bianco')
for s in (-1, 1):       # scarpe da clown al posto delle pedane
    def scarpa(u, v, s=s): x = -.36 + .86 * u; k = (max(0, 1 - abs(2 * u - 1) ** 6)) ** .5; h = .075 + .085 * liscio(.55, .85, u) + .07 * liscio(.35, .05, u); w = .085 + .075 * liscio(.4, .85, u); a = 2 * pi * v; return v3(x, .30 + max(-.02, h * sin(a)) * k, s * .80 + w * cos(a) * k)
    metti('Rosso', *griglia(scarpa, 30, 26, cv=True)); metti('Nero', *griglia(lambda u, v, s=s: (lambda p: v3(p[0], .245 + .045 * v, p[2]))(scarpa(u, 0) * [1, 1, 1] if False else v3(-.36 + .86 * abs(1 - 2 * u), 0, s * .80 + (1 if u < .5 else -1) * (.012 + .085 + .075 * liscio(.4, .85, abs(1 - 2 * u))) * (max(0, 1 - abs(2 * abs(1 - 2 * u) - 1) ** 6)) ** .5)), 61, 2)); metti('Bianco', *griglia(lambda u, v, s=s: scarpa(.80 + .19 * u, .08 + .34 * v) + v3(.004, .007, 0), 8, 14))
    for x in (.02, .10, .18): p = [scarpa((x + .36) / .86, v) + v3(0, .008, 0) for v in np.linspace(.14, .36, 8)]; tubo('Bianco', p, .011, 6)
    tubo('Cromo', [v3(.05, .27, s * .8), v3(.05, .36, s * .5)], .025)

# ---------- pozzetto, sedili, guida ----------
bordo = [su_scocca((-.24 + .60 * cos(a), 3, .44 * sin(a)), (0, -1, 0), .012)[0] for a in np.linspace(0, 2 * pi, 48, endpoint=False)]; tubo('Cuoio', bordo, .045, 12, chiuso=True); metti('Nero', [np.mean(bordo, 0) + v3(0, .015, 0)] + bordo, [(0, 1 + i, 1 + (i + 1) % 48) for i in range(48)])
for x in (-.16, -.66): scatola('Cuoio', v3(x, 1.16, 0), (.10, .34, .78), e=.45, n=14, M=np.array([[cos(.15), -sin(.15), 0], [sin(.15), cos(.15), 0], [0, 0, 1]]))
c = v3(.27, 1.20, -.22); d = versore((-.8, .6, 0)); anello('Rosso', c, d, .125, .017, n=30); tubo('Ottone', [c, c - d * .22], .016); [tubo('Ottone', [c, c + (terna(d)[0] * cos(a) + terna(d)[1] * sin(a)) * .125], .010, 6) for a in (.5, 2.6, 4.7)]; sfera('Giallo', c, .035, nu=8, nv=12)
d = versore((-.35, 1, 0)); c = v3(.40, 1.27, 0); A, B = versore((1, .35, 0)), v3(0, 0, 1); tubo('Cromo', [c + d * .25 * sin(a) + B * .46 * cos(a) for a in np.linspace(0, 2 * pi, 44, endpoint=False)], .018, 10, chiuso=True); metti('Vetro', [c] + [c + d * .25 * sin(a) + B * .46 * cos(a) for a in np.linspace(0, 2 * pi, 40, endpoint=False)], [(0, 1 + i, 1 + (i + 1) % 40) for i in range(40)], 'vetri')

# ---------- il tendone: dodici spicchi, balza smerlata, pali a strisce ----------
CX, GR, CIMA = -.20, 1.97, 2.50
def telo(a, k): R = 1 - k; return v3(CX + .86 * R * cos(a), GR + (CIMA - GR) * (k ** 1.55 * .72 + k * .28) - .035 * abs(sin(6 * a)) * R * R, .76 * R * sin(a))
for i in range(12):
    a0, a1 = 2 * pi * (i + .0) / 12, 2 * pi * (i + 1) / 12; m = ('TelaRossa', 'TelaBianca')[i % 2]; metti(m, *griglia(lambda u, v: telo(a0 + (a1 - a0) * u, .985 * v), 9, 14), liscia=70)
    metti(('TelaBianca', 'TelaRossa')[i % 2], *griglia(lambda u, v: telo(a0 + (a1 - a0) * u, 0) * [1, 1, 1] + (telo(a0 + (a1 - a0) * u, 0) - v3(CX, GR, 0)) * [.02, 0, .02] - v3(0, v * (.055 + .085 * sin(pi * u) ** .7), 0), 12, 4), liscia=70)
tubo('Ottone', [telo(a, 0) + v3(0, .004, 0) for a in np.linspace(0, 2 * pi, 72, endpoint=False)], .014, 8, chiuso=True); tornio('Ottone', v3(CX, CIMA - .03, 0), (0, 1, 0), [(0, .06), (.03, .045), (.05, .02), (.09, .02)], 20); sfera('Ottone', v3(CX, CIMA + .11, 0), .065)
for x, z in ((.40, .44), (.40, -.44), (-.80, .42), (-.80, -.42)):
    P0, P1 = v3(x, .98, z), v3(CX + (x - CX) * 1.08, 2.0, z * 1.16); tubo('Bianco', [P0, P1], .026, 12); A, B = terna(P1 - P0); tubo('Rosso', [P0 + (P1 - P0) * t + (A * cos(t * 26) + B * sin(t * 26)) * .019 for t in np.linspace(.01, .99, 60)], .0125, 6); sfera('Ottone', P0, .042, nu=8, nv=12)

# ---------- i quattro clown ----------
def clown(x, z, capelli, tuta, cappello, braccio, gira=0., naso='Rosso'):
    M = np.array([[cos(gira), 0, sin(gira)], [0, 1, 0], [-sin(gira), 0, cos(gira)]]); o = v3(x, 0, z); q = lambda a, b, c: o + M @ v3(a, b, c); n = versore(M @ v3(1, 0, 0)); H = 1.555
    sfera(tuta, q(0, 1.17, 0), (.145, .22, .165), nu=12, nv=18); [sfera('Bianco', q(.135, y, 0), .028, nu=6, nv=10) for y in (1.24, 1.15)]
    metti('Bianco', *griglia(lambda u, v: q((.07 + .11 * u) * cos(2 * pi * v), 1.385 + .022 * sin(2 * pi * v * 11) * u - .01 * u, (.07 + .11 * u) * sin(2 * pi * v)), 4, 66, cv=True), liscia=60)
    sfera('Pelle', q(0, H, 0), (.150, .168, .150), nu=16, nv=22); sfera(naso, q(.162, H - .012, 0), .046, nu=10, nv=14)
    tubo('Rosso', [q(.150 * cos(a * .8) - .004, H - .062 - .034 * (1 - (a / .8) ** 2), .150 * sin(a * .8)) for a in np.linspace(-.8, .8, 15)], [.006 + .013 * (1 - (a / .8) ** 2) for a in np.linspace(-.8, .8, 15)], 8)
    for s in (-1, 1): sfera('Nero', q(.137, H + .042, s * .055), (.016, .026, .018), nu=8, nv=10); tubo(tuta, [q(.132, H + .083, s * .055), q(.110, H + .135, s * .055)], [.017, .002], 6); sfera('Rosa', q(.118, H - .030, s * .098), .024, nu=6, nv=10)
    for s in (-1, 1):
        for _ in range(17): a, b, k = random.uniform(-2.0, .55), random.uniform(-.5, .9), random.uniform(.046, .066); sfera(capelli, q(.155 * sin(a) * .8 - .02, H + .02 + .145 * sin(b), s * (.125 + .055 * cos(b) * cos(a))), k, nu=6, nv=8)
    if cappello == 'cilindro': tornio('Nero', q(0, H + .135, .03), (-.1, 1, .25), [(0, .002), (0, .13), (.012, .13), (.014, .078), (.14, .088), (.145, .002)], 24); tornio('Rosso', q(0, H + .135, .03), (-.1, 1, .25), [(.018, .082), (.045, .085)], 24)
    elif cappello == 'cono':
        tornio('Blu', q(0, H + .12, 0), (-.12, 1, 0), [(0, .10), (.27, .003)], 24); D = versore((-.12, 1, 0)); sfera('Giallo', q(0, H + .12, 0) + D * .28, .034, nu=8, nv=10); [sfera('Giallo', q(.085 * cos(a), H + .165 + .05 * (i % 2), .085 * sin(a)), .019, nu=6, nv=8) for i, a in enumerate((.1, 1.3, 2.6, 4., 5.2))]
    else: tornio('Verde', q(0, H + .13, 0), (.05, 1, -.1), [(0, .002), (0, .115), (.01, .115), (.02, .085), (.07, .078), (.095, .05), (.10, .002)], 24); tubo('Verde', [q(0, H + .22, 0), q(.0, H + .30, .01)], .006, 6); [sfera('Rosa', q(.032 * cos(a), H + .30 + .032 * sin(a), .012), (.02, .02, .012), nu=6, nv=8) for a in np.arange(5) * 2 * pi / 5]; sfera('Giallo', q(0, H + .30, .02), .016, nu=6, nv=8)
    for s, mano in zip((-1, 1), braccio):
        sp = q(0, 1.29, s * .13); m = o + v3(*mano); g = (sp + m) / 2 + v3(-.03, -.05, s * .07); tubo(tuta, [sp * (1 - t) ** 2 + g * 2 * t * (1 - t) + m * t * t for t in np.linspace(0, 1, 9)], [.055, .054, .052, .050, .048, .046, .046, .05, .056], 10); sfera('Bianco', m, .058, nu=10, nv=14); [sfera('Bianco', m + versore(m - g) * .055 + np.cross(versore(m - g), n) * k, .024, nu=6, nv=8) for k in (-.04, 0, .04)]
clown(.02, -.22, 'Capelli1', 'Blu', 'cilindro', ((.19, 1.23, -.09), (.19, 1.23, .09)))
clown(.0, .24, 'Capelli2', 'Rosso', 'fiore', ((.16, 1.22, -.06), (.05, 1.62, .44)), .35)
clown(-.50, -.24, 'Capelli3', 'Viola', 'cono', ((-.04, 1.66, -.42), (.18, 1.25, .06)), -.4, 'Rosso')
clown(-.50, .24, 'Capelli4', 'Verde', 'cilindro', ((.15, 1.22, -.04), (-.12, 1.60, .44)), .9)

# ---------- fiancate e coda ----------
c = v3(.50, 1.05, -.62); d = versore((1, .18, -.25)); tornio('Ottone', c, d, [(0, .016), (.10, .018), (.18, .028), (.24, .055), (.275, .095), (.28, .098), (.27, .088), (.2, .03)], 24); anello('Ottone', c + d * .03 + v3(0, .045, 0), (0, 0, 1), .05, .012, n=22, m=8); sfera('Rosso', c - d * .055, (.07, .055, .055)); tubo('Cromo', [c + d * .05, v3(.50, .93, -.52)], .012)
c = v3(.50, 1.16, .60); tubo('Verde', [v3(.45, .93, .52), v3(.50, 1.05, .60), c], .013, 8); sfera('Giallo', c + v3(.03, 0, .01), .045); [sfera('Bianco', c + v3(-.005, .085 * cos(a), .085 * sin(a)), (.016, .052, .052), nu=8, nv=12) for a in np.arange(8) * pi / 4]
for s in (-1, 1):
    sfera('Stop', v3(-1.305, .82, s * .36), .062, nu=10, nv=16); anello('Cromo', v3(-1.285, .82, s * .36), (-1, 0, s * .25), .062, .014, n=24, m=8); D = versore((-1, .55, s * .12)); c = v3(-1.16, .50, s * .24); tubo('Ottone', [v3(-.9, .36, s * .2), v3(-1.02, .40, s * .22), c], .026); tornio('Ottone', c, D, [(0, .026), (.16, .03), (.26, .045), (.33, .08), (.365, .125), (.37, .128), (.36, .115), (.28, .04), (.2, .02)], 28)
metti('Bianco', *griglia(lambda u, v: v3(-1.475, .50 + .065 * (2 * u - 1), .17 * (2 * v - 1)), 2, 2)); scatola('Rosso', v3(-1.452, .50, 0), (.04, .17, .38), e=.2, n=14)
def scritta(t, c, h, mat):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.font = bpy.data.fonts.load('C:/Windows/Fonts/segoeuib.ttf', check_existing=True); cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.size = h; cu.resolution_u = 3; o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); metti(mat, [c + v3(0, v.co.y, v.co.x) for v in me.vertices], [tuple(p.vertices) for p in me.polygons]); bpy.data.objects.remove(o)
scritta('AH AH 1', v3(-1.479, .50, 0), .105, 'Nero')
CH = v3(-1.40, .86, 0); tornio('Ottone', CH * 0, (-1, 0, 0), [(-.02, .05), (.05, .05), (.055, .024), (.20, .024), (.205, .002)], 20, 'chiave'); [anello('Ottone', v3(-.24, s * .115, 0), (0, 0, 1), .078, .024, 'chiave', 26, 10, .095) for s in (-1, 1)]; scatola('Ottone', v3(-.24, 0, 0), (.07, .10, .05), 'chiave')
sfere = []
for lato, parte in ((-1, 'pallonciniS'), (1, 'pallonciniD')):
    for (x, y, z), m in zip(((-.12, .86, .10), (.06, 1.02, .26), (-.22, 1.10, .30)), (('Rosso', 'Giallo', 'Blu'), ('Verde', 'Rosa', 'Viola'))[lato > 0]): p = v3(x, y, lato * z); metti(m, *griglia(lambda u, v: p + v3(.135 * sin(pi * u) * cos(2 * pi * v), .165 * cos(pi * u) * (1 if u < .5 else 1.12), .135 * sin(pi * u) * sin(2 * pi * v)), 16, 20, cv=True), parte); tornio(m, p - v3(0, .18, 0), (0, -1, 0), [(0, .006), (.03, .022)], 10, parte); tubo('Bianco', [p * t ** 1.0 * [t, 1, t] - v3(0, .2 * t, 0) for t in np.linspace(0, 1, 10)], .004, 5, parte)

# ---------- normali, occlusione, file ----------
def chiudi(V, F, liscia):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(q) for q in V], [], F); me.validate()
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(liscia)); me.calc_loop_triangles(); nl, nt = len(me.loops), len(me.loop_triangles)
    co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); vi = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', vi); no = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', no); tl = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('loops', tl); return me, co.reshape(-1, 3)[vi[tl]].astype(float), no.reshape(-1, 3)[tl].astype(float)
def hexa(h): return [int(h[i:i + 2], 16) for i in (1, 3, 5)]
parti, scena = {}, []; POSTO = {'chiave': CH, 'pallonciniS': v3(-1.22, .98, -.42), 'pallonciniD': v3(-1.22, .98, .42)}
for (parte, mat, liscia), L in pezzi.items():
    for V, F in L:
        me, P, N = chiudi(V, F, liscia); scena.append((parte, mat, me)); m = MAT[mat]; q = len(P); luce = m[5] if len(m) > 5 else 0; parti.setdefault(parte, []).append((P, N, np.tile(hexa(m[0]), (q, 1)), np.tile([round(m[1] * 255), round(m[2] * 255), round(m[3] * 15) * 16 + round(m[4] * 15), luce], (q, 1))))
DIR = [versore((math.sqrt(max(0, 1 - y * y)) * cos(i * 2.39996), y, math.sqrt(max(0, 1 - y * y)) * sin(i * 2.39996))) for i, y in enumerate(np.linspace(-.95, .98, 30))]
H = {'parti': [], 'dati': {'min': [-1.62, .25, -.97], 'max': [1.74, 2.66, .97], 'larga': .95}, 'tetto': [[.12, 2.16, .30], [-.52, 2.16, .30], [.12, 2.16, -.30], [-.52, 2.16, -.30]], 'ruote': [{'tipo': 'ruota' if x > 0 else 'ruota1', 'pos': [x, r, z], 'r': r, 'gira': z > 0, 'sterza': x > 0, 'dietro': False, 'interna': False} for x, r, z in RU], 'mobili': [{'nome': k, 'pos': p.round(3).tolist(), 'gira': k == 'chiave'} for k, p in POSTO.items()]}
R = {}
for parte, L in parti.items():
    P, N, C, M = (np.concatenate([x[i] for x in L]) for i in range(4)); _, i, inv = np.unique(np.concatenate([np.round(P * 1e4), np.round(N * 60), C, M], 1).astype('i4'), axis=0, return_index=True, return_inverse=True); I = inv.ravel().reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; P, N, C, M = P[i], N[i], C[i], M[i]
    b = BVHTree.FromPolygons(P.tolist(), I.tolist()); A = np.ones(len(P))
    if parte != 'vetri':
        for j in range(len(P)):
            best = 0
            for s in (1, -1): n = N[j] * s; o = Vector(P[j] + n * .006); D = [(d, d @ n) for d in DIR]; t = sum(k for _, k in D if k > .05); best = max(best, sum(k for d, k in D if k > .05 and b.ray_cast(o, Vector(d), .7)[0] is None) / t)
            A[j] = .12 + .88 * best
    if parte == 'corpo':        # sotto i 65536 vertici per pezzo
        t = len(I) // 2; gruppi = [I[:t], I[t:]] if len(P) > 60000 else [I]
    else: gruppi = [I]
    for g, J in enumerate(gruppi): u, inv = np.unique(J, return_inverse=True); R[parte + (str(g) if parte == 'corpo' else '')] = (P[u], N[u], C[u], A[u], M[u], inv.reshape(-1, 3))
H['raggio'] = RAGGIO = round(max(float(np.abs(v[0]).max()) for v in R.values()) * 1.002, 3); B = bytearray()
def scrivi(x, t):
    while len(B) % 4: B.append(0)
    p = len(B); B.extend(x.astype(t).tobytes()); return p
q4 = lambda v, k: np.concatenate([np.round(v * k), np.zeros((len(v), 1))], 1)
for nome, (P, N, C, A, M, I) in R.items(): assert len(P) < 65536, (nome, len(P)); H['parti'].append({'nome': nome, 'nv': len(P), 'ni': I.size, 'pos': scrivi(q4(P / RAGGIO, 32767), '<i2'), 'nor': scrivi(q4(N, 127), 'i1'), 'col': scrivi(np.concatenate([C, np.round(A * 255)[:, None]], 1), 'u1'), 'mat': scrivi(M, 'u1'), 'idx': scrivi(I.ravel(), '<u2')}); print('  ', nome, len(P), 'vertici', len(I), 'triangoli')
t = json.dumps(H, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(OUT, 'wb').write(struct.pack('<I', len(t)) + t + B); print('scritto', round((len(t) + len(B)) / 1e6, 2), 'MB', flush=True)

# ---------- profilo per la fila del garage, muso a sinistra, 170 punti al metro ----------
S = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(S.collection.all_objects)]; K = {}
from mathutils import Matrix
Z = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def mat_bl(n):
    if n not in K: K[n] = m = bpy.data.materials.new(n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF'].inputs; d = MAT[n]; c = [(x / 255) ** 2.2 for x in hexa(d[0])]; p['Base Color'].default_value = (*c, 1); p['Roughness'].default_value = d[1]; p['Metallic'].default_value = d[2]; p['Coat Weight'].default_value = d[3] * .6; p['Alpha'].default_value = .15 if n == 'Vetro' else 1
    return K[n]
for parte, mat, me in scena:
    me.materials.clear(); me.materials.append(mat_bl(mat))
    for x, r, z in ([(x, r, z) for x, r, z in RU if (x > 0) == (parte == 'ruota')] if parte.startswith('ruota') else [POSTO.get(parte, (0, 0, 0))]): o = bpy.data.objects.new('o', me); S.collection.objects.link(o); o.matrix_world = Z @ Matrix.Translation((x, r, z)) @ (Matrix.Rotation(pi, 4, 'Y') if parte.startswith('ruota') and z > 0 else Matrix())
x0, x1, h = -1.95, 1.80, 2.72; cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = x1 - x0; co = bpy.data.objects.new('c', cd); S.collection.objects.link(co); co.location = ((x0 + x1) / 2, 20, h / 2); co.rotation_euler = (pi / 2, 0, pi); S.camera = co
l = bpy.data.lights.new('l', 'SUN'); l.energy = 3; l.angle = .5; lo = bpy.data.objects.new('l', l); lo.rotation_euler = (math.radians(-48), 0, math.radians(14)); S.collection.objects.link(lo); w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .85, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
r = S.render; r.engine = 'CYCLES'; S.cycles.samples = 40; S.cycles.use_denoising = True; r.film_transparent = True; S.view_settings.view_transform = 'Standard'; r.resolution_x, r.resolution_y, r.resolution_percentage = round((x1 - x0) * 170), round(h * 170), 100; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = PNG; bpy.ops.render.render(write_still=True); print('profilo')
