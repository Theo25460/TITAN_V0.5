"""Les gestes de base du village vu de haut (marcher, scier, porter…) et l'export glTF : repris tel quel de claude/vrai-jeu, commit 7d67a5a16, village/atelier/habitants.py, avant que le jeu ne le retire. Seuls les chemins changent."""
"""Les habitants du village, chacun son corps, son âge, ses cheveux, ses habits et ses gestes.

Les personnes cousues viennent de la branche claude/finition-visuelle (corps MakeHuman / MPFB2, CC0 1.0 ; habits écrits par le code). Ici on les allège, on cuit leurs couleurs dans une
petite image, on les attache à un squelette de 28 os et on calcule leurs gestes. Aucune image générée par une IA.
usage : FINITION=<tools de cette branche> MPFB2_DATA=… ATLAS_TRAVAIL=… habitants.py cuire <nom>…     la forme légère et ses couleurs
        habitants.py gestes <nom>…                                                                    écrit $JEU_TRAVAIL/village/gens/<nom>.glb
        habitants.py coudre <nom>…                                                                     à faire une fois avant, quatre minutes par personne"""
import math, os, sys
F_ = os.environ['FINITION']; sys.path[:0] = [os.path.join(F_, *q.split('/')) for q in ('atlas-3d/grand-jeu', 'atlas-3d', 'personnage-3d', 'vitrine-3d', 'grand-jeu/jouable/rendu')]
import numpy as np
from scipy.spatial import cKDTree
import gens_cousus as G, temps_reel as TR
from corps import X, Y, Z, rot
SORTIE = os.path.join(os.environ.get('JEU_TRAVAIL', '/tmp/jeu'), 'village', 'gens'); os.makedirs(SORTIE, exist_ok=True); TAU = math.tau; lisse, melange = G.lisse, G.melange
NOM = {'root', 'hips', 'spine', 'chest', 'neck', 'head'}; COTE = ('shoulder', 'upper_arm', 'forearm', 'hand', 'thumb_1', 'fingers_1', 'fingers_2', 'thigh', 'shin', 'foot', 'toe')
FIN = dict(jaw='head', eye='head', upper_arm_twist='upper_arm', forearm_twist='forearm', thumb_2='thumb_1', thumb_3='thumb_1', index_1='fingers_1', index_2='fingers_2', index_3='fingers_2', fingers_3='fingers_2', ring_1='fingers_1', ring_2='fingers_2', ring_3='fingers_2', pinky_1='fingers_1', pinky_2='fingers_2', pinky_3='fingers_2')
def vers(n):
    if n in NOM: return n
    c = n[-2:] if n[-2:] in ('_L', '_R') else ''; b = n[:-2] if c else n; b = FIN.get(b, b); return b if b in NOM else b + c
NOMS = [n for n in TR.NOMS if vers(n) == n]; PRIS = [TR.NOMS.index(n) for n in NOMS]; PARENTS = [None if TR.PARENTS[i] is None else NOMS.index(vers(TR.NOMS[TR.PARENTS[i]])) for i in PRIS]
VERS = np.zeros((len(TR.NOMS), len(NOMS)), np.float32)
for i, n in enumerate(TR.NOMS): VERS[i, NOMS.index(vers(n))] = 1

# ------------------------------------------------------------------ les gestes
POING, POUCE = np.array(((68, 40, 30), *(G.POING[1:] * .94))), -30.
ep = lambda c: c.tete['upperarm01.R'][2]
def campe(c, p, ouvre=.13, avance=.10):
    ch = c.tete['foot.L'][2]
    for k, sg, y in (('R', -1, avance), ('L', 1, -avance - .02)): p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * ouvre, y, ch), ((sg * (.34 if sg < 0 else .16), -1, 0), Z), (sg * .22, -1, 0)
    return p
def mains(p, R, L, cR=(-.95, .45, -.5), cL=(.95, .45, -.5), d=None):
    p['main_vers.R'], p['main_vers.L'], p['coude.R'], p['coude.L'] = R, L, cR, cL
    if d is not None: p['doigts.R'] = p['doigts.L'] = d; p['pouce.R'] = p['pouce.L'] = POUCE
    return p
def marche(c, t, al, qui=''): return G.foulee(c, t, al, 'marcher')
def porte(c, t, al, qui=''):
    """La charge est tenue contre le ventre, le dos part un peu en arrière."""
    p = G.foulee(c, t, {**al, 'bras': 4, 'dos': 0}, 'marcher'); p['thorax'] = rot(X, -5) @ p['thorax']; h = ep(c) - .42 + .012 * math.cos(2 * TAU * (t - .31)); o = np.asarray(p['origine']) * [1, 0, 0]
    p.pop('doigts.R', 0); p.pop('doigts.L', 0); mains(p, o + (-.20, -.31, h), o + (.20, -.31, h), (-.9, .7, -.6), (.9, .7, -.6)); p['paume.R'], p['paume.L'] = ((.35, -.90, .25), (.25, .25, .93)), ((-.35, -.90, .25), (-.25, .25, .93)); p['doigts.R'] = p['doigts.L'] = G.REPOS * 1.3; return p
def seau(c, t, al, qui=''):
    """Un seau plein tire l'épaule droite ; le bras gauche s'écarte pour tenir l'équilibre."""
    p = G.foulee(c, t, {**al, 'bras': 9}, 'marcher'); p['thorax'] = rot(Y, -7) @ p['thorax']; T = p['thorax']; p['bras.R'], p['avant.R'] = T @ np.array([-.20, .02 + .05 * math.cos(TAU * t), -1]), T @ np.array([-.12, -.04 + .05 * math.cos(TAU * t), -1]); p['bras.L'] = T @ np.array([.62, .02, -1]); p['avant.L'] = T @ np.array([.50, -.12, -1]); p['doigts.R'], p['pouce.R'] = POING, POUCE; return p
def fendre(c, t, al, qui=''):
    """La hache monte lentement au-dessus de la tête, s'arrête, tombe d'un coup ; un temps pour reprendre la bûche."""
    q = lisse(t / .46) if t < .46 else 1 if t < .52 else 1 - ((t - .52) / .10) ** 2 if t < .62 else 0; b = 1 - lisse((t - .74) / .24) if t > .62 else (1 - lisse(t / .30) if False else 0); e = ep(c)
    p = campe(c, {'bassin': rot(X, 16 - 14 * q), 'thorax': rot(X, 40 - 48 * q), 'tete': rot(X, 34 - 30 * q), 'origine': (0, .10 - .10 * q, -.110 + .100 * q)}, .19, .02); bas, haut = np.array([0, -.60, e - .62]), np.array([0, .02, e + .40]); m = melange(bas, haut, q) + np.array([0, -.30, .08]) * math.sin(math.pi * q)
    return mains(p, m + (-.045, -.06 * (1 - q), .05), m + (.045, .06 * (1 - q), -.02), (-.9, .2, -.3), (.9, .2, -.3), POING)
def balayer(c, t, al, qui=''):
    s = math.sin(TAU * t); e = ep(c); p = campe(c, {'bassin': rot(X, 8) @ rot(Z, 5 * s), 'thorax': rot(X, 20) @ rot(Z, 14 * s), 'tete': rot(X, 24) @ rot(Z, 4 * s), 'origine': (.010 * s, .02, -.040)}, .12, .09)
    return mains(p, (-.13 + .07 * s, -.27, e - .20), (.05 + .16 * s, -.42 - .03 * math.cos(TAU * t), e - .50), d=POING)
def pecher(c, t, al, qui=''):
    a = TAU * t; k = max(0, math.sin(math.pi * (t - .55) / .16)) ** 2 if .55 < t < .71 else 0; r = math.sin(a); e = ep(c); p = campe(c, {'bassin': rot(X, 1), 'thorax': rot(X, 4 - r - 7 * k), 'tete': rot(X, 14 - r) @ rot(Z, 7 * math.sin(a)), 'origine': (0, .01, -.020)}, .11, .06)
    return mains(p, (-.04, -.24, e - .46 + .05 * k), (.03, -.40 + .03 * k, e - .38 + .10 * k + .004 * r), d=POING)
def saluer(c, t, al, qui=''):
    """Le bras se lève, la main va et vient trois fois, le bras redescend."""
    q = lisse(t / .20) * (1 - lisse((t - .78) / .22)); s = math.sin(TAU * 3 * (t - .20) / .58) * q; p = G.debout(c, .25, al); e = ep(c); c.poser(p); m0 = c.T['wrist.R'].copy()
    p['main_vers.R'] = melange(m0, (-.36 - .085 * s, -.16, e + .30 + .02 * abs(s)), q); p['coude.R'] = (-1, .25, -.45); p['paume.R'] = (melange((-.05, -.25, -1), (-.30 * s, -.10, 1), q), melange((1, 0, 0), (0, -1, -.1), q)); p['doigts.R'] = melange(G.REPOS, G.LIBRE * .4, q); p['ecart.R'] = 7 * q; p['tete'] = rot(X, -6 * q) @ rot(Z, -4 * q) @ np.asarray(p['tete']); p['thorax'] = rot(Y, 3 * q) @ np.asarray(p['thorax']); return p
def joie(c, t, al, qui=''):
    s = .5 - .5 * math.cos(2 * TAU * t); e = ep(c); p = campe(c, {'bassin': rot(X, 4 * (1 - s)), 'thorax': rot(X, 6 - 12 * s) @ rot(Z, 5 * math.sin(TAU * t)), 'tete': rot(X, -12 * s) @ rot(Z, 6 * math.sin(TAU * t)), 'origine': (0, .01, -.075 + .070 * s)}, .14, .03)
    return mains(p, (-.30, -.14, e + .16 + .24 * s), (.30, -.12, e + .10 + .28 * s), (-1, .2, -.3), (1, .2, -.3), POING * .8)
def abri(c, t, al, qui=''):
    """Accroupi, le dos rond, les mains sur la tête."""
    r = math.sin(TAU * t); ch = c.tete['foot.L'][2]; p = {'bassin': rot(X, 24), 'thorax': rot(X, 58 + r), 'tete': rot(X, 66 + r) @ rot(Z, 4 * r), 'origine': (0, .16, -.40)}
    for k, sg in (('L', 1), ('R', -1)): p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * .13, -.02 + .05 * sg, ch), ((sg * .2, -1, 0), Z), (sg * .34, -1, .2)
    c.poser(p); h = c.T['head'] + c.L['head'] @ np.array([0, .03, .10]); return mains(p, h + (-.085, .0, .03), h + (.085, .0, .03), (-1, -.5, -.6), (1, -.5, -.6), G.REPOS)
def guette(c, t, al, qui=''):
    """La main en visière, le regard qui balaie le lac et le ciel."""
    p = G.debout(c, .25, al); a = 22 * math.sin(TAU * t); p['tete'] = rot(Z, a) @ rot(X, -7); p['thorax'] = rot(Z, a * .4) @ np.asarray(p['thorax']); c.poser(p); h = c.T['head'] + c.L['head'] @ np.array([-.055, -.17, .085]); p['main_vers.R'] = h + c.L['head'] @ np.array([-.10, .06, .01]); p['coude.R'] = (-1, -.2, -.3); R = c.L['head']; p['paume.R'] = (R @ np.array([.9, -.42, .1]), R @ np.array([.1, .2, -1])); p['doigts.R'] = G.LIBRE * .3; return p
def ouvrage(c, t, al, qui=''):
    """Les mains travaillent devant la poitrine : on frotte une pomme, on trie, on noue."""
    a = TAU * t; p = G.debout(c, .25 + .04 * math.sin(a), al); e = ep(c); p['tete'] = rot(X, 22) @ rot(Z, 3 * math.sin(a)); p['thorax'] = np.asarray(p['thorax']) @ rot(X, 6)
    mains(p, (-.06 + .035 * math.cos(2 * a), -.30, e - .30 + .030 * math.sin(2 * a)), (.075, -.32, e - .33), (-1, .5, -.6), (1, .5, -.6)); p['paume.R'], p['paume.L'] = ((.70, -.70, .10), (.55, .55, -.6)), ((-.60, -.80, .10), (-.15, .2, .95)); p['doigts.R'], p['doigts.L'] = G.REPOS + 8, G.REPOS + 4; return p
def etendre(c, t, al, qui=''):
    """Les deux mains en haut : on étend le linge, on accroche, on hisse."""
    a = TAU * t; e = ep(c); s = math.sin(a); p = campe(c, {'bassin': rot(X, 0), 'thorax': rot(X, -4) @ rot(Z, 7 * s), 'tete': rot(X, -20) @ rot(Z, 8 * s), 'origine': (.012 * s, 0, -.006)}, .10, .05)
    mains(p, (-.17 + .06 * s, -.33, e + .23 + .03 * math.cos(2 * a)), (.15 + .06 * s, -.33, e + .25 - .03 * math.cos(2 * a)), (-1, .1, -.5), (1, .1, -.5)); p['paume.R'], p['paume.L'] = ((.10, -.45, .88), (.2, -.9, -.4)), ((-.10, -.45, .88), (-.2, -.9, -.4)); p['doigts.R'] = p['doigts.L'] = G.REPOS + 10; return p
def manivelle(c, t, al, qui=''):
    a = TAU * (t + .045 * math.sin(TAU * t)); y, z = -.440 - .165 * math.sin(a), 1.22 + .165 * math.cos(a); e = math.sin(a); p = campe(c, {'bassin': rot(X, 7 + 3 * e) @ rot(Z, 2 * e), 'thorax': rot(X, 15 + 7 * e - 4 * math.cos(a)) @ rot(Z, -3 * e), 'tete': rot(X, 12 - 3 * math.cos(a)), 'origine': (0, .03 - .040 * e, -.060 + .020 * math.cos(a))}, .15, .15)
    for k, sg in (('R', -1), ('L', 1)): p[f'main_vers.{k}'], p[f'coude.{k}'], p[f'doigts.{k}'], p[f'pouce.{k}'] = (sg * .085, y + .075, z + .02), (sg * .95, .45, -.55), POING, POUCE; p[f'paume.{k}'] = ((-sg * .10, -.93, -.10 + .25 * math.cos(a)), (0, .10, -1))
    return p
def tirer(c, t, al, qui=''): return {**G.sonner(c, t, al), 'pouce.R': POUCE, 'pouce.L': POUCE}
def raconte(c, t, al, qui=''):
    """Assis, une main raconte, l'autre reste sur la cuisse."""
    a = TAU * t; p = G.assis(c, t, al, qui); g = .5 - .5 * math.cos(a); e = p['main_vers.R'] if 'main_vers.R' in p else (-.07, -.44, .60); p['main_vers.R'] = melange(e, (-.27 - .05 * math.sin(2 * a), -.46, .86 + .04 * math.sin(2 * a)), g); p['main_vers.L'] = (.13, -.40, p['main_vers.L'][2]); p['paume.R'] = (melange((.75, -.62, -.12), (-.2, -.9, .35), g), melange((.10, .15, -1), (.35, .2, .9), g)); p['doigts.R'] = melange(G.REPOS + 4, G.LIBRE, g); p['tete'] = rot(Z, 12 * math.sin(a)) @ rot(X, 1 + 4 * math.sin(2 * a)); p['thorax'] = rot(X, 11) @ rot(Z, 6 * math.sin(a - .5)); return p

LISTE = dict(debout=(G.debout, 3.6), parler=(G.parler, 2.6), marche=(marche, 1.0), course=(lambda c, t, al, qui='': G.foulee(c, t, al, 'courir'), .7), porte=(porte, 1.1), seau=(seau, 1.1), assis=(G.assis, 4.2), raconte=(raconte, 3.4), pencher=(G.pencher, 2.8), marteau=(G.frapper, 1.05), fendre=(fendre, 1.9), balayer=(balayer, 1.5), pecher=(pecher, 5.0),
             saluer=(saluer, 2.0), joie=(joie, 1.3), abri=(abri, 2.4), guette=(guette, 4.4), ouvrage=(ouvrage, 1.8), etendre=(etendre, 2.4), manivelle=(manivelle, 1.5), tirer=(tirer, 1.7))
G.ALLURE = {k: {**v, 'foulee': (.61, .30, 15, 58, .030), 'talon': (.15, .52)} for k, v in G.ALLURE.items()}
# La marche des habitants refaits (gens_fins.py) : elle doit se lire de haut. Le buste tourne vraiment à l'inverse du bassin, le bras part de l'épaule et le coude se plie quand la main vient devant, le corps
# descend sur la jambe qui reçoit et se relève sur celle qui porte. vie : l'ampleur propre à chacun ; cadence du corps, pas des pieds : la vitesse au sol ne change pas.
VIE = dict(isaure=.55, tomaz=1., sacha=1.35, cyprien=.75, gil=.85, anselme=.55, joren=.8, marthe=.7, lison=.55, odile=.5, ruben=.9, solene=.6, basile=.8, thais=1.1, maia=.9, nine=1.3)
_foulee = G.foulee


def foulee(c, t, al, genre):
    v = al.get('vie', 0)
    if not v or genre != 'marcher':
        return _foulee(c, t, al, genre)
    p = _foulee(c, t, {**al, 'bras': al['bras'] * (1 + .45 * v), 'roulis': al['roulis'] * (1 + .30 * v), 'rebond': al['rebond'] * (1 + .45 * v), 'dos': al['dos'] + 1.5 * v}, genre)
    T0, tour = p['thorax'], rot(Z, -7 * v * math.cos(TAU * (t - .05)))
    p['thorax'] = tour @ T0
    for k, dk in (('L', .5), ('R', 0.)):
        if f'bras.{k}' in p:
            q = t - dk; pli = max(0., -math.cos(TAU * (q - .10)))                      # la main devant : le coude se plie ; derrière : le bras se tend
            b, a = np.asarray(p[f'bras.{k}'], float), np.asarray(p[f'avant.{k}'], float)
            b, a = b / np.linalg.norm(b), a / np.linalg.norm(a); r = a + np.array([0, -.12, .14]) * v * pli
            p[f'bras.{k}'], p[f'avant.{k}'] = tour @ b, tour @ (r / np.linalg.norm(r))
    p['tete'] = p['tete'] @ rot(X, 1.6 * v * math.cos(2 * TAU * (t - .22)))
    return p


G.foulee = foulee
for _n, _v in VIE.items():
    G.ALLURE[_n]['vie'] = _v
CHEVEUX = dict(sacha=(.020, .015, .013), joren=(.105, .042, .018), tomaz=(.200, .180, .160), lison=(.42, .37, .32), odile=(.020, .014, .011))

# ------------------------------------------------------------------ alléger, cuire
def coque(nom, P, n, r=.010, lissage=8):
    """Une masse de cheveux : des milliers de mèches deviennent une seule forme pleine."""
    import bpy
    Q = P[np.unique(np.round(P / (r * .7)).astype(int), axis=0, return_index=True)[1]]; g = (1 + 5 ** .5) / 2; B = np.array([(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]) / np.hypot(1, g) * r
    K = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]); me = bpy.data.meshes.new(nom); me.from_pydata((Q[:, None] + B).reshape(-1, 3), [], (np.arange(len(Q))[:, None, None] * 12 + K).reshape(-1, 3)); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('v', 'REMESH'); m.mode, m.voxel_size = 'VOXEL', r * .5; s = o.modifiers.new('s', 'SMOOTH'); s.factor, s.iterations = .5, lissage
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); V = np.zeros(len(me2.vertices) * 3, np.float32); me2.vertices.foreach_get('co', V); F = [tuple(p.vertices) for p in me2.polygons]; bpy.data.objects.remove(o); return V.reshape(-1, 3).astype(float), F
def teinte(nom, col):
    import bpy
    m = bpy.data.materials.new(nom); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); w, r, c = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeVectorMath'); t = N.new('ShaderNodeTexCoord'); s = N.new('ShaderNodeMapping'); s.inputs['Scale'].default_value = (95, 95, 14)
    L.new(t.outputs['Object'], s.inputs[0]); L.new(s.outputs[0], w.inputs['Vector']); L.new(w.outputs[0], r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = .30, .70, .45, 1.75; c.operation = 'SCALE'; c.inputs[0].default_value = col; L.new(r.outputs[0], c.inputs['Scale']); L.new(c.outputs[0], b.inputs['Base Color']); return m
def cuire(nom):
    import bpy, cuisson as K
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    v = G.Vivant(nom); c = v.c; b_ = lambda n: n.split('.')[0]; Gg = TR.reunir(c.os) @ VERS; W0 = {n: v.D['W:' + n].astype(np.float32) for n in v.O}; VS = {n: v.D['V:' + n].astype(float) for n in v.O}
    for n, o in v.O.items():                                                   # une jupe suit les deux cuisses ; un quart seulement du mollet, sinon elle se soulève avec le talon
        if b_(n) in ('jupe', 'tablier'):
            from scipy.sparse import csr_matrix
            W = G.sur_les_cuisses(v, VS[n], csr_matrix(W0[n].astype(float))).toarray(); r = c.os.index
            for k in 'LR': m = W[:, r(f'lowerleg01.{k}')] * .72; W[:, r(f'lowerleg01.{k}')] -= m; W[:, r(f'upperleg01.{k}')] += m
            W0[n] = W.astype(np.float32)
    for n in v.O:                                                              # un ourlet, un lien suivent l'étoffe qu'ils bordent
        if 'J:' + n in v.D: W0[n] = (W0[str(v.D['Q:' + n])][v.D['J:' + n]] * v.D['P:' + n][..., None]).sum(1)
    Wd = {n: W @ Gg for n, W in W0.items()}; Fa = {n: [tuple(p.vertices) for p in o.data.polygons] for n, o in v.O.items()}
    for n, o in v.O.items(): o.data.vertices.foreach_set('co', VS[n].astype(np.float32).ravel()); o.data.update(); o.parent = None
    bpy.context.view_layer.update(); tri = lambda n: sum(len(f) - 2 for f in Fa[n])
    # la peau que l'on voit : celle que rien ne couvre
    etoffes = [n for n in v.O if b_(n) not in ('corps', 'oeil') and tri(n) > 60]; T_ = {n: BVHTree.FromPolygons(VS[n].tolist(), Fa[n]) for n in etoffes}; br = Wd['corps'][:, [i for i, k in enumerate(NOMS) if k[:-2] in ('upper_arm', 'forearm', 'hand', 'thumb_1', 'fingers_1', 'fingers_2')]].sum(1); ja = Wd['corps'][:, [i for i, k in enumerate(NOMS) if k[:-2] in ('thigh', 'shin', 'foot', 'toe')] + [NOMS.index('hips')]].sum(1); Nc = K.normales(VS['corps'], Fa['corps']); garde = np.ones(len(VS['corps']), bool)
    for i, q in enumerate(VS['corps']):
        loin = .022 if br[i] > .5 else .40 if ja[i] > .5 else .05
        garde[i] = not any(T_[n].ray_cast(Vector(q), Vector(Nc[i]), loin)[0] for n in etoffes)
    main = br > .5; arb = cKDTree(VS['corps']); vu = lambda q: garde[arb.query(q, 3)[1]].any()
    lots, dit = [], K.dit
    def lot(a, noms, n, f=None, plus=(), g=.014):
        noms = [q for q in noms if q in v.O]
        if noms: lots.append((a, noms, list(plus) or noms, n, f, g))
    groupe = lambda *k: [n for n in v.O if b_(n).startswith(k)]; pris = set(); petit = lambda n: tri(n) < 60
    ht = groupe('tee', 'chemise', 'revers', 'poignet'); gi = groupe('gilet', 'lacet', 'corsage'); ch = groupe('chale', 'frange'); ju = groupe('jupe'); ta = groupe('tablier', 'bavette', 'lien', 'bretelle'); pa = groupe('pantalon', 'collant', 'bas'); ce = groupe('ceinture', 'boucle', 'ardillon'); bo = groupe('bonnet', 'coiffe', 'revers-', 'fichu', 'foulard')
    bas = lambda n: VS[n][:, 2].mean() < .42; bottes = [n for n in v.O if bas(n) and b_(n) not in ('pantalon', 'corps', 'jupe', 'tablier', 'jupe-ourlet', 'tablier-ourlet')]; haut = lambda L: [n for n in L if n not in bottes]; tete = lambda n: VS[n][:, 2].mean() > c.T['neck01'][2] + .07 and b_(n) not in ('corps', 'oeil', 'tee', 'chale')
    bo = [n for n in v.O if tete(n) and b_(n) != 'oeil']; rest = lambda L: [n for n in haut(L) if n not in bo]
    lot('haut', rest(ht), 1000, None, (), .030); lot('gilet', rest(gi), 520, None, (), .022); lot('chale', rest(ch), 420); lot('jupe', rest(ju), 760, None, (), .02); lot('tablier', rest(ta), 420, None, (), .02); lot('pantalon', rest(pa), 560, None, (), .025); lot('ceinture', [n for n in rest(ce)], 130); lot('coiffe', bo, 380)
    for k, sg in (('G', 1), ('D', -1)): lot('botte-' + k, [n for n in bottes if VS[n][:, 0].mean() * sg > 0], 260, None, (), .02)
    lot('tete', ['corps'], 950, lambda q, n: q[2] > c.T['neck01'][2] - .05 and br[arb.query(q)[1]] < .4 and vu(q)); lot('mains', ['corps'], 560, lambda q, n: main[arb.query(q)[1]] and vu(q)); lot('jambes', ['corps'], 160, lambda q, n: q[2] < c.T['neck01'][2] - .05 and not main[arb.query(q)[1]] and vu(q)); lot('oeil', groupe('oeil'), 160)
    dit('oubliés :', [n for n in v.O if not any(n in q[1] for q in lots)]); parts, paires, WL = [], [], []
    for a, noms, fins, n, f, g in lots:
        o = K.reduire(a, [(VS[k], Fa[k]) for k in noms], n, f)
        if len(o.data.polygons) < 4: dit(a, 'rien à montrer'); bpy.data.objects.remove(o); continue
        A, W, NA = np.concatenate([VS[k] for k in noms]), np.concatenate([Wd[k] for k in noms]), np.concatenate([K.normales(VS[k], Fa[k]) for k in noms]); WL.append(K.verser(o, A, NA, W)); parts.append(o); paires.append((o, K.reunir([K.fige(v.O[k]) for k in fins]), g)); dit(a, K.triangles(o))
    def meches(h): P = np.zeros(len(h.data.points) * 3, np.float32); h.data.attributes['position'].data.foreach_get('vector', P); return P.reshape(-1, 3).astype(float)
    ht_ = NOMS.index('head'); W1 = np.zeros(len(NOMS), np.float32); W1[ht_] = 1; poils = {h.name: meches(h) for h in v.tetes if not any(m in h.name.lower() for m in ('cil', 'duvet'))}; dit('cheveux', {k: len(q) for k, q in poils.items()}); mc = teinte('cheveux', CHEVEUX[nom])
    for k, P_ in poils.items():
        barbe = any(m in k.lower() for m in ('barbe', 'moustache')); V, F = coque(k, P_[::3] if len(P_) > 60000 else P_, 0, .0065 if barbe else .0095, 6); o = K.reduire('poil-' + k, [(V, F)], 300 if barbe else 460); WL.append(np.tile(W1, (len(o.data.vertices), 1))); parts.append(o)
        fin = o.copy(); fin.data = o.data.copy(); fin.data.materials.clear(); fin.data.materials.append(mc); bpy.context.scene.collection.objects.link(fin); paires.append((o, [fin], .006)); dit(k, K.triangles(o))
    K.deplier(parts, .006, dict(tete=1.9, mains=1.15, jupe=.75, oeil=1.2)); n = 1024; gf = {o['part']: g for o, _, g in paires}; ps = [(o, h) for o, h, _ in paires]
    col, nor, creux = K.cuire('EMIT', 'c', n * 2, ps, 1, .014, gf), K.redresser(K.cuire('NORMAL', 'n', n, ps, 1, .014, gf)), K.cuire('AO', 'a', n, ps, 24, .014, gf); moitie = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
    V, U, W, F, P = K.souder(list(zip(parts, WL))); col = moitie(col); sour = [meches(h) for h in v.tetes if 'sourcil' in h.name.lower()]
    # les sourcils et la racine des cheveux sont peints sur la peau
    r_ = np.random.default_rng(2); f = F[P[F[:, 0]] == [o['part'] for o in parts].index('tete')]; w = r_.dirichlet((1, 1, 1), (len(f), 1200)); Q, B = np.einsum('fsk,fka->fsa', w, V[f]).reshape(-1, 3), np.einsum('fsk,fka->fsa', w, U[f]).reshape(-1, 2); ix = lambda k: (np.clip(((1 - B[k, 1]) * n).astype(int), 0, n - 1), np.clip((B[k, 0] * n).astype(int), 0, n - 1)); from scipy.ndimage import gaussian_filter
    for pts_, d0, fort in [(np.concatenate(sour), .0045, .9)] * bool(sour) + [(np.concatenate([q[::12] for q in poils.values()]), .008, .95)] * bool(poils):
        e = cKDTree(pts_).query(Q)[0]; k = e < d0; h = np.zeros((n, n)); np.maximum.at(h, ix(k), 1.); h = np.clip(gaussian_filter(h, 1.1) * 2.2, 0, fort)[..., None]; col = col * (1 - h) + h * np.array(CHEVEUX[nom])
    # les plis et les creux sont peints dans la couleur : ils se voient sous toutes les lumières, sans deuxième image
    ao = np.clip(creux[..., :1] * 1.12, 0, 1); pli = np.clip(nor[..., 2:3] * 2 - 1, 0, 1); im = col * (.30 + .70 * ao) * (.50 + .50 * pli ** 2.2); np.savez(TR.dossier(f'village-{nom}.npz'), im=im.astype(np.float32), V=V, U=U, W=W, F=F, P=P, parts=np.array([o['part'] for o in parts])); dit(nom, 'fini', len(F), 'triangles')

def coudre(nom):
    import voyageurs
    voyageurs.recul = 0.                                                       # un nom oublié dans cette branche arrêtait la couture d'Odile et de Joren : la valeur par défaut de racines()
    G.coudre(nom)

def dessous(d):
    """Une chemise allégée perce le gilet qui la couvre : elle rentre d'un centimètre là où il passe dessus."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    noms = [str(q) for q in d['parts']]; F, V = d['F'], d['V'].astype(float).copy(); pv = np.zeros(len(V), int); pv[F.ravel()] = np.repeat(d['P'][F[:, 0]] if len(d['P']) == len(V) else d['P'], 3)
    for bas, hauts in (('tete', ('haut', 'gilet', 'chale')), ('pantalon', ('haut', 'gilet', 'jupe', 'botte-G', 'botte-D')), ('haut', ('gilet', 'chale', 'ceinture', 'tablier')), ('jupe', ('gilet', 'tablier', 'ceinture')), ('gilet', ('chale', 'ceinture', 'tablier'))):
        for h in hauts:
            if bas not in noms or h not in noms: continue
            f = F[pv[F[:, 0]] == noms.index(h)]; T_ = BVHTree.FromPolygons(V.tolist(), f.tolist()); N = TR.normales(V, F); n = 0; marge = .006 if h == 'ceinture' else .013
            for i in np.flatnonzero(pv == noms.index(bas)):
                q = T_.ray_cast(Vector(V[i] - N[i] * .022), Vector(N[i]), .022 + marge)
                if q[0] is not None: e = marge - (q[3] - .022); V[i] -= N[i] * min(e, .030); n += 1
            if n: print('  ', bas, 'rentre sous', h, n, 'points')
    d['V'] = V; return d

# ------------------------------------------------------------------ le squelette, les gestes, le fichier
def gestes(nom, ips=20):
    from glb import Glb
    import isaure_corps as I
    from PIL import Image
    v = G.Vivant(nom, False); d = dessous(dict(np.load(TR.dossier(f'village-{nom}.npz')))); ech, sol = v.c.ech, v.sol; clips = {}
    for n, (f, duree) in LISTE.items():
        ni = max(12, int(round(duree * ips))); L, T_ = [], []; G.GESTES[n] = f
        for i in range(ni + 1): v.matrices(n, (i / ni) % 1); l, p = TR.etat(v.c); L.append(l[PRIS]); T_.append(p[PRIS] - [0, 0, sol])
        clips[n] = np.array(L), np.array(T_), ni / duree
    v.c.poser(G.droit(v.c)); LB, TB = TR.etat(v.c); LB, TB = LB[PRIS], TB[PRIS]; J, Wq = TR.quatre(d['W']); g = Glb('TITAN, village'); s = np.array([0, 0, sol]); g.squelette(NOMS, PARENTS, LB, (TB - s) * ech)
    im = d['im']; Image.fromarray((TR.srgb(np.clip(im, 0, 1)) * 255 + .5).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(os.path.join(SORTIE, nom + '.png')); mt = g.matiere(nom, (1., 1., 1.), double=True); g.maillage(nom, (d['V'] - s) * ech, TR.normales(d['V'], d['F']), np.c_[d['U'][:, 0], 1 - d['U'][:, 1]], d['F'], J, Wq, mt)
    # où la main tient un outil, dans le repère de l'os ; la charge est portée devant la poitrine
    for k in 'RL': g.vide('prise_' + k, 'hand_' + k, (v.c.L[f'wrist.{k}'].T @ (I.poignee(v.c, k) - v.c.T[f'wrist.{k}'])) * ech)
    for n, (L, T_, i) in clips.items(): g.geste(n, L, T_ * ech, ips=i)
    print(nom, g.ecrire(os.path.join(SORTIE, nom + '.glb')) // 1024, 'Ko brut,', len(d['F']), 'triangles,', len(NOMS), 'os,', 'taille', round(float((d['V'][:, 2].max() - sol) * ech), 2), 'm', flush=True)


if __name__ == '__main__':
    for n in sys.argv[2:]:
        import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); dict(coudre=coudre, cuire=cuire, gestes=gestes)[sys.argv[1]](n)
