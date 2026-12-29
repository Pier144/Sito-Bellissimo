"""Prepara le carte vere di un pacchetto: riduce le foto, toglie i metadati e cifra tutto.

    python sbusta/strumenti/cifra.py <codice>

Legge _privato/sbusta/<codice>/carte.json e le foto in _privato/sbusta/<codice>/foto/
(cartella fuori da git) e scrive sbusta/<codice>/carte.bin, l'unico file da pubblicare.
La chiave sta in _privato/sbusta/<codice>/chiave.txt: se manca viene creata, se c'e'
si riusa, cosi' il link gia' mandato resta valido. Servono Pillow e cryptography.

carte.bin = 12 byte di nonce + AES-256-GCM di [lunghezza indice, 4 byte][indice JSON][foto JPEG].
"""
import base64, io, json, os, subprocess, sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image, ImageOps

if len(sys.argv) != 2:
    sys.exit(__doc__)
radice, codice = Path(__file__).resolve().parents[2], sys.argv[1]
privata, pubblica = radice / "_privato/sbusta" / codice, radice / "sbusta" / codice
if not pubblica.is_dir():
    sys.exit(f"Non esiste {pubblica}")
if subprocess.run(["git", "check-ignore", "-q", str(privata / "chiave.txt")], cwd=radice).returncode:
    sys.exit("La cartella _privato non e' ignorata da git: aggiungere _privato/ a .git/info/exclude")

carte, foto = json.loads((privata / "carte.json").read_text("utf-8")), []
for c in carte:
    im = ImageOps.exif_transpose(Image.open(privata / "foto" / c.pop("foto"))).convert("RGB")
    im = im.rotate(c.pop("ruota", 0), expand=True)
    im.thumbnail((1080, 1920), Image.LANCZOS)
    pulita = Image.new("RGB", im.size)  # solo i pixel, nessun metadato
    pulita.paste(im)
    b = io.BytesIO()
    pulita.save(b, "JPEG", quality=84, optimize=True, progressive=True)
    foto.append(b.getvalue())
    c["byte"] = len(foto[-1])

file_chiave = privata / "chiave.txt"
if not file_chiave.exists():
    file_chiave.write_text(base64.urlsafe_b64encode(os.urandom(32)).decode().rstrip("="))
chiave = base64.urlsafe_b64decode(file_chiave.read_text().strip() + "=")
indice = json.dumps(carte, ensure_ascii=False).encode()
nonce = os.urandom(12)
(pubblica / "carte.bin").write_bytes(
    nonce + AESGCM(chiave).encrypt(nonce, len(indice).to_bytes(4, "big") + indice + b"".join(foto), None))
print(f"{len(carte)} carte, {(pubblica / 'carte.bin').stat().st_size // 1024} KB. La chiave e' in {file_chiave}")
