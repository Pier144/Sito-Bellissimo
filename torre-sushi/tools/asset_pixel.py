"""Converte gli originali di Tripo (in ref/, fuori da git) negli asset pixel del gioco.

- ref/sfondo-pixel-<n>.png -> img/sfondi/<livello>.png (240 px di larghezza, 64 colori)
- ref/piatto-pixel.png      -> img/piatto.png (sfondo bianco tolto, 176 px di larghezza)

Il canvas di riferimento e' largo 240 px: 1 px = 1,5 unita' di mondo.
Uso, dalla cartella torre-sushi:  python -I tools/asset_pixel.py
"""
import os

import numpy as np
from PIL import Image, ImageDraw

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(BASE, 'ref')
IMG = os.path.join(BASE, 'img')

LARGHEZZA = 240
SFONDI = {  # livello -> originale generato su Tripo
    'mattina': 'sfondo-pixel-1.png',
    'kaiten': 'sfondo-pixel-4.png',
    'tramonto': 'sfondo-pixel-5.png',
    'fiume': 'sfondo-pixel-9.png',
}
MAGENTA = (255, 0, 255)


def togli_fondo(img):
    """Riempie di magenta il bianco collegato ai bordi e lo rende trasparente."""
    rgb = img.convert('RGB')
    w, h = rgb.size
    for xy in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if rgb.getpixel(xy) != MAGENTA:
            ImageDraw.floodfill(rgb, xy, MAGENTA, thresh=40)
    a = np.asarray(rgb)
    fondo = (a[..., 0] == 255) & (a[..., 1] == 0) & (a[..., 2] == 255)
    rgba = np.dstack([a, np.where(fondo, 0, 255).astype(np.uint8)])
    return Image.fromarray(rgba, 'RGBA'), ~fondo


def riduci(img, w, h, colori):
    """Riduce mediando i blocchi, poi pulisce colori e trasparenza."""
    piccola = img.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA')
    alpha = piccola.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    rgb = piccola.convert('RGB').quantize(colors=colori, method=Image.Quantize.MEDIANCUT,
                                          dither=Image.Dither.NONE).convert('RGB')
    rgb.putalpha(alpha)
    return rgb


def sfondi():
    os.makedirs(os.path.join(IMG, 'sfondi'), exist_ok=True)
    for nome, src in SFONDI.items():
        img = Image.open(os.path.join(REF, src)).convert('RGBA')
        out = riduci(img, LARGHEZZA, round(LARGHEZZA * img.height / img.width), 64).convert('RGB')
        out.save(os.path.join(IMG, 'sfondi', nome + '.png'), optimize=True)
        cielo = out.crop((0, 0, out.width, 2)).resize((1, 1), Image.BOX).getpixel((0, 0))
        print('%-9s %dx%d  cielo #%02x%02x%02x' % ((nome,) + out.size + cielo))


def piatto():
    img, pieno = togli_fondo(Image.open(os.path.join(REF, 'piatto-pixel.png')))
    ys = np.where(pieno.any(axis=1))[0]
    xs = np.where(pieno.any(axis=0))[0]
    img = img.crop((xs[0], ys[0], xs[-1] + 1, ys[-1] + 1))
    w = 176
    out = riduci(img, w, round(img.height * w / img.width), 16)
    out.save(os.path.join(IMG, 'piatto.png'), optimize=True)
    print('piatto    %dx%d' % out.size)


if __name__ == '__main__':
    sfondi()
    piatto()
