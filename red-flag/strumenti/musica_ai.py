"""Musica del gioco con ACE-Step 1.5 XL su ComfyUI locale (solo nodi base, in fondo alla coda).
python musica_ai.py manda  brani.json CARTELLA      mette in coda i brani che mancano
python musica_ai.py prendi brani.json CARTELLA      scarica quelli finiti e dice cosa resta
brani.json: {"nome": {"tags","bpm","tono","durata","seme","modello":"sft|turbo","testo"?, "lingua"?, "da"?: file audio di partenza, "forza"?: 0..1}}
I lavori in attesa stanno in CARTELLA/attesa.json, che si svuota da solo."""
import json, os, sys, urllib.parse, urllib.request, uuid
API = 'http://127.0.0.1:8188'
def chiedi(p, dati=None, tipo='application/json'):
    r = urllib.request.Request(API + p, dati, {'Content-Type': tipo} if dati else {}); return urllib.request.urlopen(r, timeout=60).read()
def carica(f):
    b = uuid.uuid4().hex; n = 'redflag_' + os.path.basename(f)
    d = (f'--{b}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n--{b}\r\nContent-Disposition: form-data; name="image"; filename="{n}"\r\nContent-Type: application/octet-stream\r\n\r\n').encode() + open(f, 'rb').read() + f'\r\n--{b}--\r\n'.encode()
    return json.loads(chiedi('/upload/image', d, 'multipart/form-data; boundary=' + b))['name']
def flusso(nome, b):
    sft = b.get('modello', 'sft') == 'sft'; s = b.get('seme', 1); d = float(b['durata'])
    w = {'1': ('UNETLoader', dict(unet_name=f"acestep_v1.5_xl_{'sft' if sft else 'turbo'}_bf16.safetensors", weight_dtype='default')), '2': ('ModelSamplingAuraFlow', dict(model=['1', 0], shift=3)),
         '3': ('DualCLIPLoader', dict(clip_name1='qwen_0.6b_ace15.safetensors', clip_name2='qwen_4b_ace15.safetensors', type='ace', device='default')), '4': ('VAELoader', dict(vae_name='ace_1.5_vae.safetensors')),
         '5': ('TextEncodeAceStepAudio1.5', dict(clip=['3', 0], tags=b['tags'], lyrics=b.get('testo', '[Instrumental]'), seed=s, bpm=b['bpm'], duration=d, timesignature='4', language=b.get('lingua', 'unknown'), keyscale=b['tono'], generate_audio_codes='da' not in b, cfg_scale=2.0, temperature=.85, top_p=.9, top_k=0, min_p=0.0)),
         '6': ('ConditioningZeroOut', dict(conditioning=['5', 0])), '7': ('EmptyAceStep1.5LatentAudio', dict(seconds=d, batch_size=1)),
         '8': ('KSampler', dict(model=['2', 0], positive=['5', 0], negative=['6', 0], latent_image=['7', 0], seed=s, steps=50 if sft else 8, cfg=7 if sft else 1, sampler_name='euler', scheduler='simple', denoise=float(b.get('forza', 1)))),
         '9': ('VAEDecodeAudio', dict(samples=['8', 0], vae=['4', 0])), '10': ('SaveAudio', dict(audio=['9', 0], filename_prefix='red-flag/' + nome))}
    if 'da' in b: w['11'] = ('LoadAudio', dict(audio=carica(b['da']))); w['7'] = ('VAEEncodeAudio', dict(audio=['11', 0], vae=['4', 0]))
    return {k: dict(class_type=c, inputs=i) for k, (c, i) in w.items()}
cosa, B, D = sys.argv[1], json.load(open(sys.argv[2], encoding='utf8')), sys.argv[3]; os.makedirs(D, exist_ok=True); A = os.path.join(D, 'attesa.json'); att = json.load(open(A)) if os.path.exists(A) else {}
if cosa == 'manda':
    for n, b in B.items():
        if n in att or os.path.exists(os.path.join(D, n + '.flac')): continue
        att[n] = json.loads(chiedi('/prompt', json.dumps({'prompt': flusso(n, b)}).encode()))['prompt_id']; print('in coda', n)
else:
    for n, i in list(att.items()):
        h = json.loads(chiedi('/history/' + i)).get(i)
        if not h: continue
        f = [x for o in h.get('outputs', {}).values() for x in o.get('audio', [])]
        if not f: print('ERRORE', n, str(h.get('status', {}).get('messages', ''))[-600:]); del att[n]; continue
        q = urllib.parse.urlencode({k: f[0][k] for k in ('filename', 'subfolder', 'type')}); open(os.path.join(D, n + '.flac'), 'wb').write(chiedi('/view?' + q)); del att[n]; print('preso', n)
    q = json.loads(chiedi('/queue')); print('mancano', list(att), '- in coda in tutto', len(q['queue_running']) + len(q['queue_pending']))
json.dump(att, open(A, 'w'))
