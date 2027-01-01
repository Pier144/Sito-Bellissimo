"""Forme di base dei modelli fatti tutti in codice (clown.py, circo.py): si disegna nelle coordinate del gioco,
x avanti, y in alto, z a destra, e `esporta` scrive il formato che legge js/auto.js."""
import bpy, json, struct, math, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
pi, sin, cos = math.pi, math.sin, math.cos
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

# ---------- normali, occlusione, file ----------
def chiudi(V, F, liscia):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(q) for q in V], [], F); me.validate()
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(liscia)); me.calc_loop_triangles(); nl, nt = len(me.loops), len(me.loop_triangles)
    co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); vi = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', vi); no = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', no); tl = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('loops', tl); return me, co.reshape(-1, 3)[vi[tl]].astype(float), no.reshape(-1, 3)[tl].astype(float)
def hexa(h): return [int(h[i:i + 2], 16) for i in (1, 3, 5)]
def esporta(H, OUT, lungo=.7, taglia=60000):
    """occlusione per vertice e file unico: ogni parte di `pezzi` diventa una mesh; restituisce (parte, materiale, mesh) per le anteprime"""
    parti, scena, R = {}, [], {}
    for (parte, mat, liscia), L in pezzi.items():
        for V, F in L:
            me, P, N = chiudi(V, F, liscia); scena.append((parte, mat, me)); m = MAT[mat]; q = len(P); luce = m[5] if len(m) > 5 else 0; parti.setdefault(parte, []).append((P, N, np.tile(hexa(m[0]), (q, 1)), np.tile([round(m[1] * 255), round(m[2] * 255), round(m[3] * 15) * 16 + round(m[4] * 15), luce], (q, 1))))
    DIR = [versore((math.sqrt(max(0, 1 - y * y)) * cos(i * 2.39996), y, math.sqrt(max(0, 1 - y * y)) * sin(i * 2.39996))) for i, y in enumerate(np.linspace(-.95, .98, 30))]
    for parte, L in parti.items():
        g = lungo.get(parte, lungo['']) if isinstance(lungo, dict) else lungo; P, N, C, M = (np.concatenate([x[i] for x in L]) for i in range(4)); _, i, inv = np.unique(np.concatenate([np.round(P * 1e4 * .7 / g), np.round(N * 60), C, M], 1).astype('i4'), axis=0, return_index=True, return_inverse=True); I = inv.ravel().reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; P, N, C, M = P[i], N[i], C[i], M[i]
        b = BVHTree.FromPolygons(P.tolist(), I.tolist()); A = np.ones(len(P))
        if parte != 'vetri':
            for j in range(len(P)):
                best = 0
                for s in (1, -1): n = N[j] * s; o = Vector(P[j] + n * .0086 * g); D = [(d, d @ n) for d in DIR]; t = sum(k for _, k in D if k > .05); best = max(best, sum(k for d, k in D if k > .05 and b.ray_cast(o, Vector(d), g)[0] is None) / t)
                A[j] = .12 + .88 * best
        t = len(I) // 2; gruppi = [I[:t], I[t:]] if len(P) > taglia else [I]
        for q, K in enumerate(gruppi): u, inv = np.unique(K, return_inverse=True); R[parte + (str(q) if parte == 'corpo' or len(gruppi) > 1 else '')] = (P[u], N[u], C[u], A[u], M[u], inv.reshape(-1, 3))
    H.setdefault('parti', []); H['raggio'] = RAGGIO = round(max(float(np.abs(v[0]).max()) for v in R.values()) * 1.002, 3); B = bytearray()
    def scrivi(x, t):
        while len(B) % 4: B.append(0)
        p = len(B); B.extend(x.astype(t).tobytes()); return p
    q4 = lambda v, k: np.concatenate([np.round(v * k), np.zeros((len(v), 1))], 1)
    for nome, (P, N, C, A, M, I) in R.items():
        assert len(P) < 65536, (nome, len(P)); r = {} if 'ruote' in H else {'r': round(float(np.abs(P).max()) * 1.002, 3)}; k = r.get('r', RAGGIO)      # le auto hanno una scala sola, le scenografie una per pezzo
        H['parti'].append({'nome': nome, 'nv': len(P), 'ni': I.size, 'pos': scrivi(q4(P / k, 32767), '<i2'), 'nor': scrivi(q4(N, 127), 'i1'), 'col': scrivi(np.concatenate([C, np.round(A * 255)[:, None]], 1), 'u1'), 'mat': scrivi(M, 'u1'), 'idx': scrivi(I.ravel(), '<u2'), **r}); print('  ', nome, len(P), 'vertici', len(I), 'triangoli')
    t = json.dumps(H, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(OUT, 'wb').write(struct.pack('<I', len(t)) + t + B); print('scritto', round((len(t) + len(B)) / 1e6, 2), 'MB', flush=True); return scena
