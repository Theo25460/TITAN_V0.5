"""Pèse une même animation détourée selon trois procédés, à deux tailles.

usage : mesures.py dossier-des-images-RGBA prefixe [debut fin]
        les images s'appellent prefixe-000.png, prefixe-001.png, … à 24 images par seconde
Il faut ffmpeg avec libvpx-vp9 et libx264.
"""
import glob
import json
import os
import subprocess
import sys
import tempfile
import time
import numpy as np
from PIL import Image


def cadre(F):
    """Le plus petit rectangle qui contient toutes les images."""
    m = np.max([np.asarray(f)[..., 3] for f in F], 0) > 6
    y, x = np.where(m)
    return x.min(), y.min(), x.max() + 1, y.max() + 1


def ko(p):
    return os.path.getsize(p) / 1000


def ff(*a):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)


def peser(F, haut, d):
    """F : images RGBA ; haut : hauteur à l'écran, en pixels réels."""
    x0, y0, x1, y1 = cadre(F)
    e = haut / (y1 - y0)
    w, h = (max(2, round((b - a) * e / 2) * 2) for a, b in ((x0, x1), (y0, y1)))
    G = [f.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS) for f in F]
    R = dict(taille=[w, h], images=len(G))
    for nom, pas in (('24', 1), ('12', 2)):                                   # une planche d'images
        S = G[::pas]
        n = max(1, min(len(S), 4096 // w))
        A = Image.new('RGBA', (w * n, h * -(-len(S) // n)))
        for i, f in enumerate(S):
            A.paste(f, (i % n * w, i // n * h))
        p = f'{d}/a{nom}.webp'
        A.save(p, quality=80, method=5, alpha_quality=80)
        R[f'suite_{nom}'] = dict(ko=round(ko(p)), memoire_mo=round(A.width * A.height * 4 / 1e6, 1))
    for i, f in enumerate(G):
        f.save(f'{d}/g{i:03}.png')
        c = np.asarray(f).astype(np.uint8)                                    # couleur à gauche, forme à droite : une vidéo ordinaire suffit
        k = c[..., 3:4] / 255.
        Image.fromarray(np.concatenate([(c[..., :3] * k).astype(np.uint8), np.repeat(c[..., 3:4], 3, 2)], 1)).save(f'{d}/d{i:03}.png')
    ff('-framerate', 24, '-i', f'{d}/g%03d.png', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', 34, '-b:v', 0, '-row-mt', 1, '-auto-alt-ref', 0, f'{d}/v.webm')
    ff('-framerate', 24, '-i', f'{d}/d%03d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', 25, '-preset', 'slow', '-movflags', '+faststart', f'{d}/v.mp4')
    R['video_vp9_transparente'] = dict(ko=round(ko(f'{d}/v.webm')))
    R['video_h264_double'] = dict(ko=round(ko(f'{d}/v.mp4')))
    return R


if __name__ == '__main__':
    dos, pre = sys.argv[1:3]
    P = sorted(glob.glob(os.path.join(dos, pre + '-???.png')))
    if len(sys.argv) > 4:
        P = P[int(sys.argv[3]):int(sys.argv[4])]
    F = [Image.open(p).convert('RGBA') for p in P]
    t = time.time()
    R = {}
    for haut in (560, 200):
        with tempfile.TemporaryDirectory() as d:
            R[haut] = peser(F, haut, d)
    print(json.dumps(R, indent=1), round(time.time() - t, 1), 's')
