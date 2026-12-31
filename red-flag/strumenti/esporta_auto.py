"""Versione leggera di un veicolo per il gioco.
blender -b VEICOLO.blend -P esporta_auto.py -- veicolo.json uscita.bin [scala delle quote]
Legge il .blend senza modificarlo. Semplifica ogni pezzo secondo quanto si vede dalla
camera di gioco, cuoce l'occlusione per vertice e scrive un file unico:
u32 lunghezza + JSON + dati (posizioni int16, normali int8, colore e materiale u8, indici u16)."""
import bpy, sys, json, re, struct, math
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
MAT = json.load(open(a[0], encoding='utf8'))['materiali']; OUT = a[1]; SCALA = float(a[2]) if len(a) > 2 else .62
S = bpy.data.scenes['Esterno']; bpy.context.window.scene = S; bpy.context.view_layer.update()
LAB = bpy.data.scenes.new('Laboratorio'); bpy.context.window.scene = LAB     # scena vuota: niente rocce da ricalcolare a ogni pezzo
RAGGIO = 3.2                                     # le posizioni int16 coprono +-RAGGIO metri

# (espressione sul nome, quota di triangoli da tenere); vale la prima che combacia, 0 = scartato
QUOTE = {
    'Carrozzeria': [('Viti_', .10), ('Lamelle', .22), ('Codolino', .20), ('', .34)],
    'Abitacolo_esterno': [('Guarnizione', .12), ('Serigrafia', .22), ('Nervature', .2), ('', .28)],
    'Frontale': [('Logo', .30), ('', .25)],
    'Posteriore': [('Logo', .25), ('Badge', 0), ('', .30)],
    'Dettagli': [('Badge', 0), ('Ugello', 0), ('', .3)],
    'Luci': [('lente', .25), ('Lente', .12), ('riflettori', .10), ('sorgenti', .18), ('Fanale_NeroLucido', .2), ('Fanale_Led', .3), ('', .22)],
    'Portapacchi': [('scritta', 0), ('alette', .06), ('Piastra', .10), ('', .22)],
    'Telaio': [('scritta', 0), ('viti', 0), ('Bullone', 0), ('Fondo', .3), ('Verricello_cavo', .08), ('Antiscivolo', 0), ('Sospensione', .07), ('Motore', .12),
               ('Batteria_nerv', 0), ('Longherone', .05), ('Pedana', .07), ('Paraurti', .30), ('', .16)],
    'Interni': [('cuciture', 0), ('scritta', 0), ('logo', 0),
                ('^(Montante|Cornice_int|Plancia_(sup|fascia|inf|mensola)|Cruscotto|Infotainment_(cornice|display)|Volante_(corona|razze|mozzo)|Tunnel(_piano)?$|Sedile_.._(centro|fianchi|guscio|steli)|Divano(_fianchi)?$|Porta_(int|spalla)|Cielo$|Pavimento|Rollbar_[LRd]|Retrovisore$|Cassettiera_Comp|Parafiamma)', .07), ('', 0)],
}
RUOTA = [('Battistrada', .13), ('Carcassa', .06), ('Canale', .15), ('Cerchio', .30), ('Viti_bead', .14), ('Beadlock', .4), ('Inserti', .12), ('Logo', 0), ('Scritte', .30), ('Valvola', 0), ('Disco', .03), ('', .4)]
quota = lambda n, L: next(q for r, q in L if not r or re.search(r, n))

def semplice(o, q, locale=False):
    """triangoli (P, N, I) dell'oggetto semplificato"""
    ob = o.copy(); ob.data = o.data.copy(); LAB.collection.objects.link(ob)
    for n in ('custom_normal', 'sharp_face', 'sharp_edge'):
        if n in ob.data.attributes: ob.data.attributes.remove(ob.data.attributes[n])
    ob.modifiers.clear(); nt = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if nt > 60:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = max(q * SCALA, 36 / nt); m.use_collapse_triangulate = True
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); ob.modifiers.clear(); ob.data = me
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(34))
    m = ob.modifiers.new('n', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.calc_loop_triangles()
    M = np.eye(4) if locale else np.array(o.matrix_world); nl, nv, n = len(me.loops), len(me.vertices), len(me.loop_triangles)
    co = np.empty(nv * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    vi = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', vi); tl = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    cn = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); cn /= np.maximum(np.linalg.norm(cn, axis=1, keepdims=True), 1e-9)
    if np.linalg.det(M[:3, :3]) < 0: tl = tl[:, ::-1]
    bpy.data.objects.remove(ob); return co[vi[tl]].reshape(-1, 3), cn[tl].reshape(-1, 3)

srgb = lambda c: np.where(np.array(c) <= .0031308, np.array(c) * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def aspetto(n):
    """colore sRGB e (ruvidita', metallo, patina+sporco, luce) in u8; luce: 0 niente, 128 accesa, 255 stop"""
    p = MAT[n]; c = np.array(p['colore'], float); luce = 0; ru, me = p['ruvido'], p['metallo']
    if p.get('immagine'): c = np.array([.05, .16, .2]); luce = 128
    elif p.get('tipo') == 'luce': luce = 255 if n == 'LedRosso' else 128
    if n == 'Riflettore': ru = .3
    return np.round(np.clip(srgb(c), 0, 1) * 255), np.round([ru * 255, me * 255, min(1, p['patina']) * 15 * 16 + round(p['sporco'] * 15), luce])

class Pezzo:
    def __init__(s): s.P, s.N, s.C, s.M = [], [], [], []
    def metti(s, P, N, mat):
        c, m = aspetto(mat); s.P.append(P); s.N.append(N); s.C.append(np.tile(c, (len(P), 1))); s.M.append(np.tile(m, (len(P), 1)))
    def chiudi(s):
        P, N, C, M = (np.concatenate(x) for x in (s.P, s.N, s.C, s.M))
        k = np.concatenate([np.round(P * 1e4), np.round(N * 60), C, M], 1).astype('i4'); k = np.ascontiguousarray(k).view(np.dtype((np.void, 4 * k.shape[1]))).ravel()
        _, i, inv = np.unique(k, return_index=True, return_inverse=True); I = inv.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
        # vertici nell'ordine in cui servono: la cache della GPU lavora meglio
        _, pr = np.unique(I.ravel(), return_index=True); ordine = I.ravel()[np.sort(pr)]; nuovo = np.empty(len(i), 'i4'); nuovo[ordine] = np.arange(len(ordine)); i = i[ordine]
        s.P, s.N, s.C, s.M, s.I = P[i], N[i], C[i], M[i], nuovo[I]; return s

def occlusione(pezzi, distanza):
    sc = bpy.data.scenes.new('Cottura'); bpy.context.window.scene = sc; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'HIP'; p.refresh_devices()
    for d in p.devices: d.use = d.type != 'CPU'
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 96; w = bpy.data.worlds.new('b'); sc.world = w; w.light_settings.distance = distanza
    P, N = (np.concatenate([getattr(x, k) for x in pezzi]) for k in 'PN'); o = np.cumsum([0] + [len(x.P) for x in pezzi]); I = np.concatenate([x.I + q for x, q in zip(pezzi, o)])
    me = bpy.data.meshes.new('c'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.loops.add(I.size); me.loops.foreach_set('vertex_index', I.astype('i4').ravel()); me.polygons.add(len(I)); me.polygons.foreach_set('loop_start', np.arange(0, I.size, 3, dtype='i4')); me.update(calc_edges=True); me.uv_layers.new(name='UVMap'); me.shade_smooth(); me.normals_split_custom_set_from_vertices(N.astype('f4'))
    ob = bpy.data.objects.new('c', me); sc.collection.objects.link(ob); m = bpy.data.materials.new('c'); m.use_nodes = True; me.materials.append(m); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    ca = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); c = np.empty(len(P) * 4, 'f4'); me.color_attributes['AO'].data.foreach_get('color', c)
    bpy.context.window.scene = LAB; bpy.data.objects.remove(ob); c = np.clip(c.reshape(-1, 4)[:, 0], 0, 1)
    for x, i in zip(pezzi, o): x.A = c[i:i + len(x.P)]

corpo, vetri, tot = [Pezzo()], Pezzo(), 0
for g, L in QUOTE.items():
    n0 = 0
    for o in bpy.data.collections[g].objects:
        if o.type != 'MESH' or not o.data or not o.data.polygons: continue
        q = quota(o.name, L)
        if not q: continue
        P, N = semplice(o, q); m = o.data.materials[0].name; v = MAT[m].get('tipo') == 'vetro'; n0 += len(P) // 3
        if v: vetri.metti(P, N, m); continue
        if sum(map(len, corpo[-1].P)) > 105000: corpo.append(Pezzo())      # sotto i 65536 vertici unici
        corpo[-1].metti(P, N, m)
    tot += n0; print(g, n0, flush=True)
ruota, n0 = Pezzo(), 0
for o in bpy.data.collections['Ruote'].objects:
    if o.type == 'MESH' and o.data and o.name.endswith('_AS') and 'inza' not in o.name:
        q = quota(o.name, RUOTA)
        if q: P, N = semplice(o, q, True); ruota.metti(P, N, o.data.materials[0].name); n0 += len(P) // 3; print('  ', o.name, len(P) // 3)
for o in bpy.data.collections['Ruote'].objects:         # le pinze non girano con la ruota: vanno col corpo
    if o.type == 'MESH' and o.data and o.name.startswith('Pinza'): P, N = semplice(o, .4); corpo[-1].metti(P, N, o.data.materials[0].name)
print('ruota', n0, 'corpo', tot, flush=True)
for x in corpo + [vetri, ruota]: x.chiudi()
occlusione(corpo, .7); occlusione([ruota], .12); vetri.A = np.ones(len(vetri.P))

Y = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], -1)
def matrice(o):
    C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]]); return np.round((C @ np.array(o.matrix_world) @ C.T).T.ravel(), 5).tolist()
O = bpy.data.objects; B = bytearray(); H = {'raggio': RAGGIO, 'parti': [], 'ruote': {k: np.round(Y(np.array(O['Battistrada_' + k].matrix_world)[None, :3, 3])[0], 4).tolist() for k in ('AS', 'AD', 'PS', 'PD')}, 'scorta': matrice(O['Battistrada_scorta'])}
def scrivi(x, t):
    while len(B) % 4: B.append(0)
    p = len(B); B.extend(x.astype(t).tobytes()); return p
for nome, x in [*((f'corpo{i}', c) for i, c in enumerate(corpo)), ('vetri', vetri), ('ruota', ruota)]:
    assert len(x.P) < 65536 and np.abs(x.P).max() < RAGGIO, (nome, len(x.P), np.abs(x.P).max()); q = lambda v, k: np.concatenate([np.round(v * k), np.zeros((len(v), 1))], 1)
    H['parti'].append({'nome': nome, 'nv': len(x.P), 'ni': x.I.size, 'pos': scrivi(q(Y(x.P) / RAGGIO, 32767), '<i2'), 'nor': scrivi(q(Y(x.N), 127), 'i1'), 'col': scrivi(np.concatenate([x.C, np.round(x.A * 255)[:, None]], 1), 'u1'), 'mat': scrivi(x.M, 'u1'), 'idx': scrivi(x.I.ravel(), '<u2')}); print(nome, len(x.P), 'vertici', len(x.I), 'triangoli')
t = json.dumps(H, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
open(OUT, 'wb').write(struct.pack('<I', len(t)) + t + B); print('scritto', OUT, round((len(t) + len(B)) / 1e6, 2), 'MB')
