"""Écrire un personnage animé en glTF binaire : un squelette, des maillages qui le suivent, des formes de visage et des gestes.

Tout entre en repère Blender (Z en haut, le personnage regarde vers -Y) et sort en repère glTF (Y en haut, il regarde vers +Z).
"""
import json
import struct

import numpy as np

K = np.array([[1., 0, 0], [0, 0, 1], [0, -1, 0]])                            # Blender vers glTF


def quat(R):
    """Matrices (…, 3, 3) vers quaternions (…, 4) x y z w."""
    R = np.asarray(R, float)
    m = R.reshape(-1, 3, 3)
    q = np.empty((len(m), 4))
    d = np.stack([m[:, 0, 0], m[:, 1, 1], m[:, 2, 2], np.trace(m, axis1=1, axis2=2)], 1)
    c = d.argmax(1)
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        s = c == i
        a = m[s]
        q[s, i] = 1 + 2 * a[:, i, i] - d[s, 3]
        q[s, j] = a[:, j, i] + a[:, i, j]
        q[s, k] = a[:, k, i] + a[:, i, k]
        q[s, 3] = a[:, k, j] - a[:, j, k]
    s = c == 3
    a = m[s]
    q[s, 0], q[s, 1], q[s, 2], q[s, 3] = a[:, 2, 1] - a[:, 1, 2], a[:, 0, 2] - a[:, 2, 0], a[:, 1, 0] - a[:, 0, 1], 1 + d[s, 3]
    q /= np.linalg.norm(q, axis=1, keepdims=True)
    return q.reshape(*R.shape[:-2], 4)


def continu(Q):
    """Le long du temps, jamais de saut de signe."""
    Q = Q.copy()
    for i in range(1, len(Q)):
        if (Q[i] * Q[i - 1]).sum() < 0:
            Q[i] *= -1
    return Q


class Glb:
    def __init__(s, auteur='TITAN, atelier de finition'):
        s.j = dict(asset=dict(version='2.0', generator=auteur), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], skins=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], accessors=[], bufferViews=[], buffers=[dict(byteLength=0)], animations=[])
        s.b = bytearray()

    def vue(s, o, cible=None):
        while len(s.b) % 4:
            s.b.append(0)
        v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(o))
        if cible:
            v['target'] = cible
        s.b += o
        s.j['bufferViews'].append(v)
        return len(s.j['bufferViews']) - 1

    def acc(s, A, genre, comp=5126, cible=None, norm=False, bornes=False):
        t = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8, 5122: np.int16}[comp]
        A = np.ascontiguousarray(np.asarray(A).astype(t))
        a = dict(bufferView=s.vue(A.tobytes(), cible), componentType=comp, count=len(A), type=genre)
        if norm:
            a['normalized'] = True
        if bornes:
            B = A.reshape(len(A), -1)
            a['min'], a['max'] = B.min(0).tolist(), B.max(0).tolist()
        s.j['accessors'].append(a)
        return len(s.j['accessors']) - 1

    def acc_forme(s, A, bornes=False):
        """Une forme ne déplace souvent que quelques points : seuls ceux-là sont écrits (accesseur creux du format glTF)."""
        A = np.asarray(A, np.float32)
        k = np.flatnonzero(np.abs(A).max(1) > 1e-6)
        if len(k) > .7 * len(A):
            return s.acc(A, 'VEC3', cible=34962, bornes=bornes)
        if not len(k):
            k = np.array([0])
        a = dict(componentType=5126, count=len(A), type='VEC3', sparse=dict(count=len(k), indices=dict(bufferView=s.vue(k.astype(np.uint16).tobytes()), componentType=5123), values=dict(bufferView=s.vue(np.ascontiguousarray(A[k]).tobytes()))))
        if bornes:
            a['min'], a['max'] = np.minimum(A[k].min(0), 0).tolist(), np.maximum(A[k].max(0), 0).tolist()
        s.j['accessors'].append(a)
        return len(s.j['accessors']) - 1

    def image(s, octets, mime='image/webp', nom=''):
        s.j['images'].append(dict(bufferView=s.vue(octets), mimeType=mime, name=nom))
        t = dict(sampler=0, source=len(s.j['images']) - 1)
        if mime == 'image/webp':
            t = dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=t['source'])))
            s.j['extensionsUsed'] = s.j['extensionsRequired'] = ['EXT_texture_webp']
        s.j['textures'].append(t)
        return len(s.j['textures']) - 1

    def matiere(s, nom, couleur, normale=None, orm=None, rug=.9, force=1., alpha=None, double=False, lueur=None):
        m = dict(name=nom, pbrMetallicRoughness=dict(**(dict(baseColorTexture=dict(index=couleur)) if isinstance(couleur, int) else dict(baseColorFactor=[*couleur, 1.])), metallicFactor=0. if orm is None else 1., roughnessFactor=rug if orm is None else 1.), doubleSided=double)
        if orm is not None:
            m['pbrMetallicRoughness']['metallicRoughnessTexture'] = dict(index=orm)
        if normale is not None:
            m['normalTexture'] = dict(index=normale, scale=force)
        if lueur is not None:
            m['emissiveFactor'] = list(lueur)
        if alpha is not None:
            m['alphaMode'], m['alphaCutoff'] = 'MASK', alpha
        s.j['materials'].append(m)
        return len(s.j['materials']) - 1

    def squelette(s, noms, parents, L, T_):
        """L, T_ : rotation et place de chaque os dans la posture de pose (monde). Les axes des os sont ceux du monde quand le corps est au repos."""
        s.noms, s.parents = noms, parents
        base = len(s.j['nodes'])
        s.base = base
        l, t = s.local(L[None], T_[None])
        for i, n in enumerate(noms):
            d = dict(name=n, rotation=quat(l[0, i]).tolist(), translation=t[0, i].tolist())
            e = [base + k for k, p in enumerate(parents) if p == i]
            if e:
                d['children'] = e
            s.j['nodes'].append(d)
        s.j['scenes'][0]['nodes'].append(base)
        s.t0 = t[0]
        R = K @ L @ K.T
        P = T_ @ K.T
        I_ = np.zeros((len(noms), 4, 4))
        I_[:, 3, 3] = 1
        I_[:, :3, :3] = R.transpose(0, 2, 1)
        I_[:, :3, 3] = -np.einsum('kba,kb->ka', R, P)
        s.j['skins'].append(dict(joints=[base + i for i in range(len(noms))], skeleton=base, inverseBindMatrices=s.acc(I_.transpose(0, 2, 1).reshape(-1, 16), 'MAT4')))

    def vide(s, nom, parent, place, R=None):
        """Un point d'accroche, dans le repère de l'os (Blender) ; R : son orientation."""
        s.j['nodes'].append(dict(name=nom, translation=(K @ place).tolist()))
        if R is not None:
            s.j['nodes'][-1]['rotation'] = np.ravel(quat((K @ R @ K.T)[None])).tolist()
        s.j['nodes'][s.base + s.noms.index(parent)].setdefault('children', []).append(len(s.j['nodes']) - 1)

    def local(s, L, T_):
        """(images, os, 3, 3) et (images, os, 3) du monde Blender vers les repères locaux du glTF."""
        R = np.einsum('ab,fkbc,dc->fkad', K, L, K)
        P = T_ @ K.T
        l, t = R.copy(), P.copy()
        for i, p in enumerate(s.parents):
            if p is not None:
                l[:, i] = np.einsum('fba,fbc->fac', R[:, p], R[:, i])
                t[:, i] = np.einsum('fba,fb->fa', R[:, p], P[:, i] - P[:, p])
        return l, t

    def maillage(s, nom, V, N, UV, F, J, W, mat, formes=(), couleur=None, sorte=None, plus=None):
        """V, N en repère Blender, posture de pose. formes : [(nom, dV, dN)]."""
        c = 34962
        W = np.round(W * 255).astype(int)
        W[np.arange(len(W)), W.argmax(1)] += 255 - W.sum(1)
        J = np.where(W > 0, J, 0)
        p = dict(attributes=dict(POSITION=s.acc(V @ K.T, 'VEC3', cible=c, bornes=True), NORMAL=s.acc(N @ K.T, 'VEC3', cible=c), TEXCOORD_0=s.acc(UV, 'VEC2', cible=c),
                                 JOINTS_0=s.acc(J, 'VEC4', 5121, c), WEIGHTS_0=s.acc(W, 'VEC4', 5121, c, True)), indices=s.acc(F.reshape(-1), 'SCALAR', 5123 if len(V) < 65535 else 5125, 34963), material=mat)
        if couleur is not None:                                               # teinte par point, multipliée à la texture (linéaire)
            p['attributes']['COLOR_0'] = s.acc(np.round(np.clip(np.c_[couleur, np.ones(len(V))], 0, 1) * 65535).astype(int), 'VEC4', 5123, c, True)
        if sorte is not None:                                                  # la matière de chaque point (peau, œil, poil, cuir, laine, lin), lue par le jeu
            p['attributes']['_MAT'] = s.acc(np.asarray(sorte) / 8, 'SCALAR', cible=c)
        m = dict(name=nom, primitives=[p])
        if formes:
            p['targets'] = [dict(POSITION=s.acc_forme(d @ K.T, True), **({} if n is None else dict(NORMAL=s.acc_forme(n @ K.T)))) for _, d, n in formes]
            m['weights'], m['extras'] = [0.] * len(formes), dict(targetNames=[q[0] for q in formes])
        s.j['meshes'].append(m)
        s.j['nodes'].append(dict(name=nom, mesh=len(s.j['meshes']) - 1, skin=0, **({'extras': plus} if plus else {})))
        s.j['scenes'][0]['nodes'].append(len(s.j['nodes']) - 1)
        return len(s.j['nodes']) - 1

    def geste(s, nom, L, T_, formes=None, ips=30):
        """formes : {noeud: (images, n formes)}."""
        l, t = s.local(L, T_)
        n = len(l)
        tm = s.acc(np.arange(n) / ips, 'SCALAR', bornes=True)
        a = dict(name=nom, channels=[], samplers=[])

        bouts = []

        def piste(noeud, chemin, A, genre):
            fixe = chemin != 'weights' and n > 2 and np.abs(A - A[:1]).max() < 1e-6     # un os qui ne bouge pas : deux clés suffisent
            if fixe and not bouts:
                bouts.append(s.acc(np.array([0, (n - 1) / ips]), 'SCALAR', bornes=True))
            A = A[[0, -1]] if fixe else A
            a['samplers'].append(dict(input=bouts[0] if fixe else tm, output=s.acc(A, genre), interpolation='LINEAR'))
            a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=noeud, path=chemin)))
        for i in range(len(s.noms)):
            q = continu(quat(l[:, i]))
            piste(s.base + i, 'rotation', q, 'VEC4')
            if np.abs(t[:, i] - s.t0[i]).max() > 4e-4:
                piste(s.base + i, 'translation', t[:, i], 'VEC3')
        for k, w in (formes or {}).items():
            piste(k, 'weights', np.asarray(w).reshape(-1, 1), 'SCALAR')
        s.j['animations'].append(a)

    def ecrire(s, chemin):
        s.j['buffers'][0]['byteLength'] = len(s.b)
        j = json.dumps({k: v for k, v in s.j.items() if v != []}, separators=(',', ':')).encode()
        j += b' ' * (-len(j) % 4)
        b = bytes(s.b) + b'\0' * (-len(s.b) % 4)
        with open(chemin, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b)
        return 28 + len(j) + len(b)
