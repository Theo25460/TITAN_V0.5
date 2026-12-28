"""Une planche de contrôle : n poses côte à côte, fond neutre, pour juger un mouvement avant de le calculer."""
import os
import bpy
import numpy as np
from PIL import Image
from decor import *
from scene import cam


def planche(poser, n, loc, vise, focale, taille, nom, colonnes=8, spp=6, lumieres=True):
    if lumieres:
        w = bpy.data.worlds.new('neutre')
        bpy.context.scene.world = w
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .66, .68, 1)
        w.node_tree.nodes['Background'].inputs[1].default_value = .9
    cam(loc, vise, focale, taille)
    reglages_rendu(*taille, spp)
    I = []
    for i in range(n):
        poser(i)
        p = travail(f'{nom}-{i}.png')
        rendre(p)
        I.append(Image.open(p).convert('RGB'))
        os.remove(p)
    L_, H_ = taille
    c = min(colonnes, n)
    B = Image.new('RGB', (L_ * c, H_ * -(-n // c)))
    for i, im in enumerate(I):
        B.paste(im, (i % c * L_, i // c * H_))
    B.save(travail(nom + '.png'))
