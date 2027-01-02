"""Un veicolo della raccolta per il gioco, a partire dalla sua versione per telefono.
blender -b --factory-startup -P esporta_leggera.py -- CARTELLA_VEICOLO uscita.bin [triangoli] [triangoli delle ruote]
Legge web/modello_tel.glb, web/guida.json e web/veicolo.json senza modificarli. Butta quello che da fuori non si vede,
semplifica il resto e scrive lo stesso formato di esporta_auto.py, con in piu' ruote di tipi diversi, cingoli e snodo.
Con la parola pieno in fondo parte da web/modello.glb e non semplifica nulla: e' la versione per i computer, in dati/pieni/."""
import bpy, sys, os, json, struct, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]; PIENO = 'pieno' in a; a = [x for x in a if x != 'pieno']; V, OUT = a[0], a[1]; TETTO = int(a[2]) if len(a) > 2 else 92000; TETTO_RUOTE = int(a[3]) if len(a) > 3 else 52000
NOME = os.path.basename(os.path.normpath(V)); leggi_json = lambda n: json.load(open(os.path.join(V, 'web', n), encoding='utf8'))
G, MAT = leggi_json('guida.json'), leggi_json('veicolo.json')['materiali']; RU = G['ruote']; NR = len(RU)
raw = open(os.path.join(V, 'web', 'modello.glb' if PIENO else 'modello_tel.glb'), 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]; J = json.loads(raw[20:20 + n]); BIN = raw[28 + n:]
TIPI = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}; COMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def leggi(i):
    c = J['accessors'][i]; b = J['bufferViews'][c['bufferView']]; k = COMP[c['type']]; return np.frombuffer(BIN, TIPI[c['componentType']], c['count'] * k, b.get('byteOffset', 0) + c.get('byteOffset', 0)).reshape(-1, k)
# dove si piantano le quattro bandiere prese: avanti, di lato. L'altezza si misura sul modello
BANDIERE = {'AURIGA_R6': (-.30, .51, -1.50, .50), 'KARST_X4': (-.14, .63, -1.76, .63), 'KARST_X2_COUPE': (.25, .52, -.95, .52), 'MAGLIO_T8': (1.2, .95, -.15, .95), 'STRALE_FENDENTE': (.05, .42, -.75, .42), 'VALLO_CORVO': (1.2, 1.3, -2.6, 1.3), 'VALLO_FALARICA': (1.5, .72, .75, .72), 'VALLO_MULO': (4.0, .95, 2.85, .95), 'VALLO_ONAGRO': (-.5, .75, -2.5, .75), 'VALLO_SCUTO': (1.1, .85, -2.7, .85), 'VALLO_VELITE': (.45, .55, -.7, .55)}[NOME]
DENTRO = {'interni', 'Vano truppe'}
vetro = lambda m: MAT[m].get('tipo') == 'vetro'
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def aspetto(n):
    """colore sRGB e (ruvidita', metallo, patina+sporco, luce) in u8; luce: 0 niente, 128 accesa, 255 stop"""
    p = MAT[n]; c = np.array(p['colore'], float); luce = 0; ru = p['ruvido']
    if p.get('immagine') and ('chermo' in n or 'isplay' in n or 'elecamera' in n): c = np.array([.05, .16, .2]); luce = 128
    elif p.get('tipo') == 'luce': luce = 255 if 'Rosso' in n else 128 if 'Ambra' not in n else 0
    if n == 'Riflettore': ru = .3
    return np.round(np.clip(srgb(c), 0, 1) * 255), np.round([ru * 255, p['metallo'] * 255, min(1, p['patina']) * 15 * 16 + round(p['sporco'] * 15), luce])

DRITTA = None; t_ = G.get('torretta')
if t_ and not G.get('dati', {}).get('armi', {}).get('cannone', {}).get('arco'):
    d = t_['perno']['dir']; r_ = math.hypot(d[0], d[2]); c_, s_ = d[0] / r_, d[2] / r_; DRITTA = (np.array([[c_, 0, s_], [0, 1, 0], [-s_, 0, c_]]), np.array(t_['perno']['punto']))

# nel modello intero le etichette dei vertici stanno in guida.bin, in quello per telefono nel quarto canale del colore
ET = np.fromfile(os.path.join(V, 'web', 'guida.bin'), 'u1') if PIENO else None; PZ = {p['nome']: p for p in G['pezzi']} if PIENO else {}
def etichetta(nome, C):
    if not PIENO: return C
    C = C.copy(); p = PZ.get(nome); C[:, 3] = ET[p['da']:p['da'] + p['n']] if p else 0; return C
# ---------- triangoli, divisi per parte: corpo, coda (dietro allo snodo), ruota k, folle k, maglia ----------
pezzi = {}
for nd in J['nodes']:
    p = J['meshes'][nd['mesh']]['primitives'][0]; m = J['materials'][p['material']]['name']; g = nd['name'].split('|')[0]; P = leggi(p['attributes']['POSITION']).astype('f8'); N = leggi(p['attributes']['NORMAL']).astype('f8'); C = etichetta(nd['name'], leggi(p['attributes']['COLOR_0'])); I = leggi(p['indices']).reshape(-1, 3).astype('i8')
    if g in G.get('chiudi', {}): M = np.array(G['chiudi'][g]).reshape(4, 4).T; P = P @ M[:3, :3].T + M[:3, 3]; N = N @ M[:3, :3].T
    L = C[I[:, 0], 3]
    if DRITTA is not None:      # le torrette a tiro diretto si modellano un po' di lato, in corsa guardano avanti
        su = (C[:, 3] >= 249) & (C[:, 3] <= 253); P[su] = (P[su] - DRITTA[1]) @ DRITTA[0].T + DRITTA[1]; N[su] = N[su] @ DRITTA[0].T
    for e in np.unique(L):
        T = I[L == e]; e = int(e); parte = 'corpo'
        if 0 < e <= 2 * NR:
            k = (e - 1) // 2; parte = f'ruota{k}' if e % 2 else 'coda' if 'snodo' in G and RU[k].get('dietro', RU[k]['centro'][0] < G['snodo']['punto'][0]) else 'corpo'
        elif 160 <= e < 200 and G.get('aero'): parte = f'mobile{e - 160}'
        elif 200 <= e < 240: parte = f'folle{e - 200}'
        elif e == 240: parte = 'maglia'
        elif e == 241: continue
        elif e == 248: parte = 'coda'
        pezzi.setdefault((parte, g, m), []).append((P[T], np.ones((len(T), 3)) if vetro(m) else C[T, 0] / 255., N[T]))
pezzi = {k: tuple(np.concatenate([x[i] for x in v]) for i in (0, 1, 2)) for k, v in pezzi.items()}

# ---------- solo quello che si vede da fuori; i vetri lasciano passare lo sguardo ----------
DIR = np.array([(math.cos(b) * math.cos(c), math.sin(b), math.cos(b) * math.sin(c)) for b, q in ((-.22, 8), (.12, 12), (.5, 10), (1.0, 6), (1.5, 1)) for c in np.arange(q) * 2 * math.pi / q + b])
def albero(F):
    print('albero di', len(F), 'triangoli', flush=True)
    if not PIENO: return BVHTree.FromPolygons(F.reshape(-1, 3).tolist(), np.arange(len(F) * 3).reshape(-1, 3).tolist())
    n = len(F); me = bpy.data.meshes.new('b'); me.vertices.add(n * 3); me.vertices.foreach_set('co', F.astype('f4').ravel()); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', np.arange(n * 3, dtype='i4')); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype='i4')); me.update(calc_edges=True); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); b = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return b
def allarga(P, ok):
    """tiene anche i triangoli attaccati a uno visibile: nel modello intero sono minuscoli e uno mancante farebbe un forellino"""
    Q = np.round(P.reshape(-1, 3) / 2e-5).astype('i8') + 2 ** 20; I = np.unique((Q[:, 0] << 42) | (Q[:, 1] << 21) | Q[:, 2], return_inverse=True)[1].reshape(-1, 3)
    for _ in range(4): v = np.zeros(I.max() + 1, bool); v[I[ok]] = True; ok = v[I].any(1)
    return ok
def svelta(P, nf, ln, b, serve):
    """come il ciclo di visibili, per milioni di triangoli: conti fatti prima tutti insieme, un triangolino provato su quattro (i vicini seguono), e si riparte dalla direzione che ha funzionato per ultima"""
    ok = np.zeros(len(P), bool); S_ = np.flatnonzero((ln > 1e-10) & ((ln > .0004) | (np.arange(len(P)) % 4 == 0))); getta = b.ray_cast; ND = len(DIR); V = [Vector(d) for d in DIR]; ultima = 0
    for a in range(0, len(S_), 100000):
        J = S_[a:a + 100000]; cen = P[J].mean(1); e = nf[J] * .0015; f = nf[J] @ DIR.T; segno = np.where(np.abs(f) < .04, 0, np.sign(f)).astype('i1').tolist(); su, giu = (cen + e).tolist(), (cen - e).tolist(); grande = (ln[J] > .002).tolist(); trovati = []
        for n in range(len(J)):
            s = segno[n]; visto = 0
            for q in range(ND):
                k = (ultima + q) % ND
                if not s[k]: continue
                o = su[n] if s[k] > 0 else giu[n]; libero = getta(o, V[k])[0] is None
                if not libero and grande[n]:
                    for t in P[J[n]]:
                        if getta(Vector(t * .7 + cen[n] * .3 + e[n] * s[k]), V[k])[0] is None: libero = True; break
                if libero:
                    visto += 1; ultima = k
                    if visto >= serve: trovati.append(n); break
        ok[J[trovati]] = True
    return ok
def visibili(chiavi, ostacoli):
    b = albero(np.concatenate([pezzi[k][0] for k in ostacoli if not vetro(k[2])])); via = 0
    for k in chiavi:
        P, A, N_ = pezzi[k]; nf = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ln = np.linalg.norm(nf, axis=1); nf /= np.maximum(ln, 1e-12)[:, None]; serve = 2 if k[1] in DENTRO else 1; ok = np.zeros(len(P), bool); D = [d for d in DIR]
        if PIENO: ok = svelta(P, nf, ln, b, serve)
        for i in range(0 if PIENO else len(P)):
            if ln[i] < 1e-10: continue
            punti = [P[i].mean(0)] if ln[i] < .01 else [P[i].mean(0), *(P[i] * .7 + P[i].mean(0) * .3)]; visto = 0
            for d in D:
                f = nf[i] @ d
                if abs(f) < .04: continue
                for q in punti:
                    if b.ray_cast(q + nf[i] * (.0015 if f > 0 else -.0015), d)[0] is None: visto += 1; break
                if visto >= serve: ok[i] = True; break
        if PIENO: print('  ', k, len(P), 'visibili', round(ok.mean() * 100), '%', flush=True)
        if PIENO and ok.any(): ok = allarga(P, ok)
        via += (~ok).sum(); pezzi[k] = (P[ok], A[ok], N_[ok])
    return via
ESTERNO = lambda q: q in ('corpo', 'coda') or q.startswith('mobile')      # le parti mobili si alleggeriscono insieme alla carrozzeria
# le parti mobili restano complete: bracci e perni nascosti da chiusi si vedono quando si aprono
# quello che le parti mobili coprono da ferme si vede quando si aprono: lo sguardo le attraversa, e loro non si nascondono a vicenda
fuori = [k for k in pezzi if ESTERNO(k[0])]; prima = sum(len(pezzi[k][0]) for k in fuori); print(NOME, 'triangoli', prima, 'nascosti', visibili([k for k in fuori if not k[0].startswith('mobile')], [k for k in pezzi if k[0] != 'maglia' and not k[0].startswith('mobile')]), flush=True)

# ---------- ruote: un modello per tipo, quelle di destra sono le stesse girate ----------
def tipo_di(nomi, centri, raggi, chiave):
    """raggruppa le ruote uguali; il modello e' la prima di sinistra (z negativo)"""
    T = {}
    for i, q in enumerate(nomi):
        n = sum(len(pezzi[k][0]) for k in pezzi if k[0] == q); r, c = round(raggi[i], 2), chiave(i)
        T.setdefault(next((t for t in T if t[:2] == (r, c) and abs(t[2] - n) <= (n * .01 if PIENO else 0)), (r, c, n)), []).append(i)      # nel modello intero due ruote uguali possono avere qualche triangolo di differenza
    return [(min(L, key=lambda i: centri[i][2]), L) for L in T.values()]
def scentra(parte, c, s0=0):
    cs, sn = math.cos(s0), math.sin(s0); D = np.array([[cs, 0, -sn], [0, 1, 0], [sn, 0, cs]])
    for k in [k for k in pezzi if k[0] == parte]: pezzi[k] = ((pezzi[k][0] - c) @ D.T, pezzi[k][1], pezzi[k][2] @ D.T)
H = {'parti': [], 'ruote': [], 'dati': {'min': G['min'], 'max': G['max'], 'larga': G['semilarghezza']}}; modelli = []
def aggiungi(nomi, centri, raggi, chiave, altro):
    for i0, L in tipo_di(nomi, centri, raggi, chiave):
        t = f'ruota{len(modelli)}' if modelli else 'ruota'; modelli.append((t, nomi[i0], raggi[i0], len(L)))
        for i in L: H['ruote'].append({'tipo': t, 'pos': [round(float(x), 4) for x in centri[i]], 'r': round(float(raggi[i]), 4), 'gira': bool(centri[i][2] * centri[i0][2] < 0), **altro(i)})
def interna(k):
    z = RU[k]['centro']; return any(abs(r['centro'][0] - z[0]) < .05 and r['centro'][2] * z[2] > 0 and abs(r['centro'][2]) > abs(z[2]) + .05 for r in RU)
px = G['snodo']['punto'][0] if 'snodo' in G else -99
aggiungi([f'ruota{k}' for k in range(NR)], [r['centro'] for r in RU], [r['raggio'] for r in RU], interna, lambda k: {'sterza': bool(RU[k].get('sterza')), 'dietro': RU[k]['centro'][0] < px, 'interna': interna(k)})
H['ruote'].sort(key=lambda r: (-r['pos'][0], r['pos'][2]))
if 'cingoli' in G:
    f = G['cingoli']['folli']; grandi = [i for i, q in enumerate(f) if q['raggio'] > .15]; aggiungi([f'folle{i}' for i in grandi], [f[i]['centro'] for i in grandi], [f[i]['raggio'] for i in grandi], lambda i: 0, lambda i: {'folle': True})
    for i in range(len(f)):
        if i not in grandi:
            for k in [k for k in pezzi if k[0] == f'folle{i}']: r = pezzi.pop(k); q = ('corpo', *k[1:]); pezzi[q] = tuple(np.concatenate([x, y]) for x, y in zip(pezzi[q], r)) if q in pezzi else r
for t, parte, r, quante in modelli:
    k = int(parte[5:]); scentra(parte, np.array(RU[k]['centro'] if parte[0] == 'r' else G['cingoli']['folli'][k]['centro']), RU[k].get('sterzo0', 0) if parte[0] == 'r' else 0); visibili([q for q in pezzi if q[0] == parte], [q for q in pezzi if q[0] == parte])

# ---------- semplificazione ----------
def isole(nv, T):
    l = np.arange(nv); E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
    while True:
        m = np.minimum(l[E[:, 0]], l[E[:, 1]]); n = l.copy(); np.minimum.at(n, E[:, 0], m); np.minimum.at(n, E[:, 1], m); n = n[n]
        if (n == l).all(): return l
        l = n
def valuta(mesh_o): return bpy.data.meshes.new_from_object(mesh_o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
def semplifica(P, A, N, quota, minimo=.014):
    """salda, toglie le briciole, riduce e ricalcola le normali; l'occlusione segue i vertici"""
    if PIENO: return (P.reshape(-1, 3), N.reshape(-1, 3), A.ravel()) if len(P) else None
    k, i0, inv = np.unique(np.round(P.reshape(-1, 3) / 2e-5), axis=0, return_index=True, return_inverse=True); K = k * 2e-5; A = A.ravel()[i0]; T = inv.ravel().reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    if len(T): T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]; l = isole(len(K), T); lo = np.full((len(K), 3), 1e9); hi = -lo; np.minimum.at(lo, l, K); np.maximum.at(hi, l, K); T = T[np.linalg.norm(hi - lo, axis=1)[l[T[:, 0]]] > minimo]
    if not len(T): return None
    u, inv = np.unique(T, return_inverse=True); K, A, T = K[u], A[u], inv.reshape(-1, 3); me = bpy.data.meshes.new('m'); me.from_pydata(K.tolist(), [], T.tolist()); ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.repeat(A[:, None], 4, 1).astype('f4').ravel()); me.validate(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    if quota < len(T) and len(T) > 8: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(quota / len(T), .01); d.use_collapse_triangulate = True; m2 = valuta(o); o.modifiers.clear(); o.data = m2
    o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(35)); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60; me = valuta(o); bpy.data.objects.remove(o); me.calc_loop_triangles(); nl, nt = len(me.loops), len(me.loop_triangles)
    if not nt: return None
    co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); vi = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', vi); no = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', no); tl = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('loops', tl); c = np.empty(len(me.vertices) * 4, 'f4'); me.color_attributes['c'].data.foreach_get('color', c)
    return co.reshape(-1, 3)[vi[tl]], no.reshape(-1, 3)[tl], np.clip(c.reshape(-1, 4)[:, 0], 0, 1)[vi[tl]]
def quote(chiavi, meta, peso):
    """divide i triangoli fra i materiali secondo superficie e quanto erano fitti"""
    nt = np.array([len(pezzi[k][0]) for k in chiavi], float); ar = np.array([np.linalg.norm(np.cross(pezzi[k][0][:, 1] - pezzi[k][0][:, 0], pezzi[k][0][:, 2] - pezzi[k][0][:, 0]), axis=1).sum() for k in chiavi]); w = np.array([x ** .5 * y ** .5 * peso(k) for x, y, k in zip(ar, nt, chiavi)]); lo, hi = 0., 1e7
    for _ in range(70): q = (lo + hi) / 2; lo, hi = (q, hi) if np.minimum(nt, q * w).sum() < meta else (lo, q)
    return dict(zip(chiavi, np.minimum(nt, lo * w)))
class Pezzo:
    def __init__(s): s.L = []
    def metti(s, r, mat): c, m = aspetto(mat); q = len(r[0]); s.L.append((r[0], r[1], np.concatenate([np.tile(c, (q, 1)), np.round(r[2] * 255)[:, None]], 1), np.tile(m, (q, 1))))
    def __len__(s): return sum(len(x[0]) for x in s.L)
    def chiudi(s):
        P, N, C, M = (np.concatenate([x[i] for x in s.L]) for i in range(4)); _, i, inv = np.unique(np.concatenate([np.round(P * 1e4), np.round(N * (300 if PIENO else 60)), np.round(C / [1, 1, 1, 4]), M], 1).astype('i4'), axis=0, return_index=True, return_inverse=True); I = inv.ravel().reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
        _, pr = np.unique(I.ravel(), return_index=True); ordine = I.ravel()[np.sort(pr)]; nuovo = np.empty(len(i), 'i8'); nuovo[ordine] = np.arange(len(ordine)); i = i[ordine]; return P[i], N[i], C[i], M[i], nuovo[I]
fuori = [k for k in pezzi if ESTERNO(k[0]) and len(pezzi[k][0])]; Q = quote(fuori, TETTO, lambda k: .32 if k[1] in DENTRO else .45 if k[1] == 'meccanica' else 1); parti = {}
for k in fuori:
    r = semplifica(*pezzi[k], max(Q[k], 160) if k[0].startswith('mobile') else Q[k])      # leve e bracci sono piccoli, ma da aperti si vedono
    if r is None: continue
    if k[0].startswith('mobile'): nome = k[0] + ('_vetro' if vetro(k[2]) else '')
    elif vetro(k[2]): nome = 'vetri' if k[0] == 'corpo' else 'vetri_coda'
    else: nome = next(f'{k[0]}{i}' for i in range(20) if PIENO or len(parti.get(f'{k[0]}{i}', ())) < 105000)
    parti.setdefault(nome, Pezzo()).metti(r, k[2])
peso_r = sum(r * q for _, _, r, q in modelli)
for t, parte, r, q in modelli:
    ch = [k for k in pezzi if k[0] == parte and len(pezzi[k][0])]; U = quote(ch, TETTO_RUOTE * r / peso_r * (1 if parte[0] == 'r' else .6), lambda k: 1)
    for k in ch:
        s = semplifica(*pezzi[k], U[k], .02)
        if s is not None and not vetro(k[2]): parti.setdefault(t, Pezzo()).metti(s, k[2])
if 'cingoli' in G:
    ch = [k for k in pezzi if k[0] == 'maglia']; U = quote(ch, 190, lambda k: 1)
    for k in ch:
        P, A, N = pezzi[k]; s = semplifica(P, .45 + .55 * A, N, U[k], .01)
        if s is not None: parti.setdefault('maglia', Pezzo()).metti(s, k[2])
    c = G['cingoli']; H['cingoli'] = {'via': np.round(np.array(c['via'])[::4], 4).tolist(), 'maglie': c['maglie'], 'mezzeria': c['mezzeria']}
if 'snodo' in G: H['snodo'] = G['snodo']['punto']
if G['dati'].get('assetto'): H['assetto'] = G['dati']['assetto']
if G.get('aero'): H['aero'] = G['aero']      # perni e corse, li muove js/aerodinamica.js

# ---------- le bandiere sul tetto ----------
F = np.concatenate([pezzi[k][0] for k in fuori if k[1] not in DENTRO and not k[0].startswith('mobile')]); b = albero(F); x0, z0, x1, z1 = BANDIERE; H['tetto'] = []
for x, z in ((x0, z0), (x1, z1), (x0, -z0), (x1, -z1)):       # nello stesso ordine del KARST X4
    y = [q[0].y for d in (-.06, 0, .06) for e in (-.06, 0, .06) for q in [b.ray_cast((x + d, 9, z + e), (0, -1, 0))] if q[0] is not None]; H['tetto'].append([x, round(float(np.median(y)), 3), z])
print('bandiere', H['tetto'])

# ---------- file ----------
R_ = {k: p.chiudi() for k, p in parti.items()}; H['raggio'] = RAGGIO = round(max(float(np.abs(v[0]).max()) for v in R_.values()) * 1.002, 3); B = bytearray()
def scrivi(x, t):
    while len(B) % 4: B.append(0)
    p = len(B); B.extend(x.astype(t).tobytes()); return p
q4 = lambda v, k: np.concatenate([np.round(v * k), np.zeros((len(v), 1))], 1)
for nome, (P, N, C, M, I) in sorted(R_.items()):
    assert PIENO or len(P) < 65536, (nome, len(P)); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    H['parti'].append({'nome': nome, 'nv': len(P), 'ni': I.size, 'pos': scrivi(q4(P / RAGGIO, 32767), '<i2'), 'nor': scrivi(q4(N, 1023) * 32, '<i2') if PIENO else scrivi(q4(N, 127), 'i1'), 'col': scrivi(C, 'u1'), 'mat': scrivi(M, 'u1'), 'idx': scrivi(I.ravel(), '<u4' if PIENO else '<u2')}); print('  ', nome, len(P), 'vertici', len(I), 'triangoli')
if PIENO: H['pieno'] = True      # normali a 16 bit e indici a 32
t = json.dumps(H, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(OUT, 'wb').write(struct.pack('<I', len(t)) + t + B); n = {k: len(v[4]) for k, v in R_.items()}
print('scritto', NOME, round((len(t) + len(B)) / 1e6, 2), 'MB, in scena', sum(v for k, v in n.items() if 'ruota' not in k and k != 'maglia') + sum(n[r['tipo']] for r in H['ruote']) + n.get('maglia', 0) * 2 * H.get('cingoli', {}).get('maglie', 0), 'triangoli')
