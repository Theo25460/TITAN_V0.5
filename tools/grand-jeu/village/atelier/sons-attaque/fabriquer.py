"""Fabrique les sons de l'attaque du village. Voir LISEZ-MOI.md pour les sources. python3 fabriquer.py dossier_de_sortie"""
import sys
from multiprocessing import Pool
from outils import *
SORTIE = sys.argv[1]; SEULS = sys.argv[2:]; TACHES = []; TMP = tempfile.mkdtemp()

def ecris(nom, x, famille, prop, note, debit=48, stereo=False, **plus):
    p = f"{TMP}/{nom}.f32"; x.astype("<f4").tofile(p)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2" if stereo else "1", "-i", p, "-ar", "24000", "-c:a", "libmp3lame", "-b:a", f"{debit}k", "-map_metadata", "-1", f"{SORTIE}/{nom}.mp3"], check=True)
    f = dict(famille=famille, proposition=prop, sources=sorted(set(vues)), note=note, **plus); vues.clear(); return nom, f
def famille(nom, sons, prop="A", note="", debit=48):
    for i, f in enumerate(sons, 1): TACHES.append((f"{nom}_{prop.lower()}{i}" if nom in DEUX else f"{nom}_{i}", f, nom, prop, note, debit))
DEUX = ("cor", "tour", "evapore", "bois", "pierre")
K, F, P = (lambda n: lire("kn:" + n)), (lambda n: lire("fd:ds" + n)), (lambda n: lire("sp:" + n))
IMP = "impact-sounds/"; RPG = "rpg-audio/"; SF = "sci-fi-sounds/"

# 1. Le cor
def cor(notes, progs, coup, d=1.5, f=2600):
    c = []
    for prog, dec, g in progs: c.append((joue(prog, [(t, l, n + dec, v) for t, l, n, v in notes], queue=0.35), g, 0))
    c.append((bas(P("ambi_swoosh"), 900), 0.10, 0)); y = mele(*c); y = bas(grain(coupe(y, 0.05), coup), f); return fini(y, d, esp=0.34)
A = [(60, 0, 1), (57, 0, 0.7), (57, -12, 0.5)]; B = [(58, 0, 1), (57, 0, 0.8), (70, -12, 0.5)]
famille("cor", [lambda: cor([(0, .34, 50, 112), (.32, 1.0, 57, 122)], A, 1.6), lambda: cor([(0, .16, 57, 118), (.20, .16, 57, 118), (.40, .95, 62, 122)], A, 1.6), lambda: cor([(0, .55, 53, 118), (.52, .85, 50, 122)], A, 1.6)], "A", "cors et trombones, clair, un appel", 40)
famille("cor", [lambda: cor([(0, 1.3, 38, 125)], B, 3.2, f=1900), lambda: cor([(0, .45, 43, 122), (.44, .9, 36, 126)], B, 3.6, f=2100), lambda: cor([(0, .15, 43, 122), (.19, .15, 43, 122), (.38, .95, 45, 126)], B, 3.0, f=2300)], "B", "corne grave et rauque, une seule masse", 40)

# 2. Les monstres
def bete(n, r, s, d=1.8, f=3400, part=0.35, corps=0.0, esp=0.2, air=0.0):
    x = vif(hauteur(F(n), r), part); x = grain(bas(x, f), d); c = [(dure(x, s), 1, 0)]
    if corps: c.append((dure(bas(hauteur(x, 0.5), 700), s), corps, 0))
    if air: c.append((souffle(s, 2600, 500, 0.05, 2.5), air, 0))
    return fini(mele(*c), s + 0.12, esp=esp)
famille("souffle", [lambda: bete("vilact", .70, 1.15, corps=.5, f=2200, part=.15, air=.12), lambda: bete("dmact", .95, 1.1, 2.6, f=1900, part=.2, air=.16), lambda: bete("bspact", .42, 1.2, f=2000, part=.15, corps=.4), lambda: bete("skesit", .72, 1.25, 2.2, f=2000, part=.2, air=.12)], note="grondement bas, tout près du sol", debit=40)
def course(pas, src, r, s=0.95):
    c = []
    for i, (t, g) in enumerate(pas): c += [(grain(hauteur(K(IMP + src[i % len(src)]), r * (1 + .05 * ((i * 7) % 3 - 1))), 2.4), g, t), (bas(dure(K(IMP + f"footstep_snow_00{i % 5}"), .16), 2400), g * .55, t)]
    return fini(mele(*c), s, esp=.2, clair=.3)
D = [f"impactSoft_heavy_00{i}" for i in range(5)]; H = [f"impactPunch_heavy_00{i}" for i in range(5)]; G = [f"footstep_grass_00{i}" for i in range(5)]
famille("course", [lambda: course([(0, 1), (.13, .7), (.30, .9), (.43, .65), (.60, .85), (.73, .5)], D, 1.5), lambda: course([(0, 1), (.09, .6), (.18, .8), (.42, 1), (.51, .6), (.60, .7)], H, 1.3), lambda: course([(0, .7), (.19, 1), (.36, .75), (.55, .95), (.71, .6)], D[::-1], 1.25), lambda: course([(0, .9), (.11, .8), (.22, .9), (.33, .75), (.44, .85), (.55, .65), (.66, .5)], G + H, .8, .85)], note="course sourde sur la terre")
famille("elan", [lambda: bete("vilsit", .80, .85, 2.2, corps=.35), lambda: bete("bgsit1", .78, .75, 2, corps=.3), lambda: bete("cacsit", .82, .85, 2.2, corps=.35), lambda: bete("kntsit", .74, .9, 2.2, corps=.3), lambda: bete("sgtsit", .72, .8, 2.4, f=3000, corps=.2)], note="cri d'élan, part tout de suite")
famille("touche", [lambda: bete("vipain", .85, .42, 2), lambda: bete("popain", .72, .40, 2, corps=.2), lambda: bete("keenpn", .75, .36, 2, corps=.2), lambda: bete("dmpain", .80, .42, 2), lambda: bete("pepain", .85, .45, 2.2)], note="cri bref quand il est touché")

# 3. La tour
def tour_a(i):
    def cl(k, d=.5): return dure(coupe(joue(14, [(0, .3, k, 118)], queue=.5), .1), d, d * .8)
    def ve(n, r, d=.12): return dure(hauteur(K(IMP + n), r), d)
    tac = (dure(P("perc_snap"), .05), .35, 0); poum = (dure(grain(P("drum_heavy_kick"), 3), .16), .8, 0); c = [
        [(ve("impactGlass_light_000", .86), .75, 0), tac, poum, (cl(69), .55, .004), (souffle(.4, 6500, 900, .001, 6), .30, .01)],
        [(ve("impactGlass_medium_001", 1.3), .8, 0), (ve("impactGlass_light_003", 1.5), .7, .055), poum, (cl(74, .35), .35, .055), (souffle(.3, 8000, 2500, .001, 7), .4, .05)],
        [(ve("impactBell_heavy_002", 1.9, .3), .8, 0), tac, (dure(grain(P("drum_tom_mid_hard"), 2.5), .22), .9, 0), (cl(62, .55), .7, .004), (souffle(.5, 2600, 350, .001, 5), .45, .015)],
        [(dure(P("elec_triangle"), .12), .35, 0), (ve("impactGlass_heavy_003", 1.5, .25), .9, 0), poum, (cl(77, .3), .3, .0), (cl(81, .3), .3, .03), (cl(86, .35), .3, .06), (souffle(.35, 9000, 1500, .001, 6), .25, .01)]][i]
    return fini(mele(*c), .62, esp=.2, clair=.25)
def tour_b(i):
    sec = (dure(P("perc_snap2"), .06), .5, 0); c = [
        [sec, (grain(dure(hauteur(K(IMP + "impactMining_000"), 1.6), .28), 3.4), 1, 0), (dure(K(RPG + "chop"), .09), .7, 0), (souffle(.3, 3500, 400, .001, 7), .3, .01)],
        [sec, (grain(dure(K(SF + "explosionCrunch_001"), .35), 3), 1, 0), (dure(hauteur(K(IMP + "impactPlate_heavy_000"), 1.6), .3), .9, 0), (dure(hauteur(K(IMP + "impactMetal_heavy_001"), .8), .25), .5, .004), (souffle(.35, 6000, 900, .001, 6), .35, .01)],
        [(grain(dure(hauteur(K(IMP + "impactPunch_heavy_002"), 1.6), .15), 3), .8, 0), (dure(P("perc_impact2"), .35), 1, .06), (grain(dure(hauteur(K(IMP + "impactMining_002"), 1.9), .25), 3.5), .9, .06), (souffle(.3, 2500, 500, .001, 6), .3, .07)],
        [(dure(P("perc_snap"), .05), .6, 0), (grain(hauteur(K(IMP + "impactWood_medium_003"), 1.1), 4), 1, 0), (dure(hauteur(K(RPG + "doorClose_4"), 1.2), .3), .7, 0), (dure(P("drum_tom_lo_hard"), .3), .5, .002), (dure(P("drum_cymbal_soft"), .3), .22, 0)]][i]
    return fini(mele(*c), .52, esp=.18, clair=.45)
famille("tour", [lambda i=i: tour_a(i) for i in range(4)], "A", "lumière : claquement de verre, coup grave, cloche courte")
famille("tour", [lambda i=i: tour_b(i) for i in range(4)], "B", "choc : pierre et bois, sec, sans note")

# 4. L'évaporation
def evap_a(i):
    def ve(n, r, d=.2): return dure(hauteur(K(IMP + "impactGlass_" + n), r), d)
    r = np.random.default_rng(300 + i); c = [
        [(ve("medium_000", .8), .8, 0), (ve("light_002", .65), .45, .045), (souffle(.75, 5200, 350, .02, 3.6), .75, .02)],
        [(ve("heavy_002", 1.0, .3), .9, 0), (dure(hauteur(P("ambi_dark_woosh"), 2.6), .7), .8, .03), (souffle(.7, 2000, 250, .08, 3), .6, .06)],
        [*((ve(f"light_00{j % 5}", r.uniform(.8, 1.7), .1), .9 * .86 ** j, j * .038 + r.uniform(0, .012)) for j in range(7)), (souffle(.6, 7000, 1200, .12, 3.2), .6, .08)],
        [(ve("medium_004", .55, .3), .9, 0), (dure(P("drum_cymbal_soft"), .55), .5, .0), (dure(hauteur(P("ambi_swoosh"), 2.1), .6), .7, .03), (souffle(.5, 1500, 220, .01, 3), .5, .05)]][i]
    return fini(mele(*c), .85, esp=.22)
def evap_b(i):
    r = [1.9, 1.6, 2.2, 1.4][i]; asp = dure(hauteur(P("perc_swoosh"), .8)[::-1], .22, .02); return fini(mele((asp, .5, 0), (dure(hauteur(P("perc_swash"), 1 + .12 * i), .2), .8, .15), (dure(hauteur(P("ambi_swoosh"), r), .6), .55, .12), (dure(bas(hauteur(K(SF + f"forceField_00{i}"), 1.6), 3000), .45), .35, .15), (souffle(.6, [3000, 5500, 1600, 3800][i], [300, 700, 200, 250][i], .01, [4, 6, 3, 4][i]), .7, .17)), .8, esp=.22, bord=.07)
famille("evapore", [lambda i=i: evap_a(i) for i in range(4)], "A", "éclat de verre, puis fumée")
famille("evapore", [lambda i=i: evap_b(i) for i in range(4)], "B", "aspiré, un « pouf » mat, puis fumée")

# 5. Les bâtiments
def bois_a(i): return fini(mele((grain(hauteur(K(IMP + f"impactWood_heavy_00{i}"), [1.5, 2.1, 1.2, 1.7][i]), 3), 1, 0), (hauteur(K(IMP + f"impactWood_light_00{i}"), [.85, 1.25, .7, 1.0][i]), .7, .001), (dure(K(RPG + "chop"), .08), [.5, .15, .3, 0.01][i], 0), (dure(hauteur(K(IMP + f"impactPlank_medium_00{i}"), [1, 1.6, .9, 1.3][i]), .2), .55, [.018, .05, .008, .032][i]), *([(dure(hauteur(K(RPG + "doorClose_2"), 1.3), .2), .5, 0)] if i == 3 else [])), .36, clair=.45)
def bois_b(i): return fini(mele((grain(dure(hauteur(K(RPG + f"doorClose_{i + 1}"), .85), .4), 1.8), .6, 0), (grain(hauteur(K(IMP + f"impactWood_medium_00{i}"), .8), 3), 1, 0), (dure(P("drum_tom_lo_hard"), .2), .3, 0), (hauteur(K(IMP + f"impactPlank_medium_00{(i + 2) % 5}"), 1.2), .4, .05)), .48, clair=.35)
def pierre_a(i): return fini(mele((grain(dure(hauteur(K(IMP + f"impactMining_00{i}"), 1.9), .22), 3.5), 1, 0), (hauteur(K(IMP + f"impactGeneric_light_00{i}"), .9), .7, 0), (hauteur(K(IMP + f"footstep_concrete_00{i}"), .8), .5, .012), (souffle(.18, [5000, 3000, 7000, 2000][i], 1200, .001, 6), .3, 0)), .36, clair=.5)
def pierre_b(i): return fini(mele((grain(dure(hauteur(K(IMP + f"impactMining_00{i}"), 1.15), .4), 4), 1, 0), (dure(bas(K(SF + f"explosionCrunch_00{[1, 0, 3, 2][i]}"), 2500), .3), .5, 0), (hauteur(K(IMP + f"impactGeneric_light_00{(i + 1) % 5}"), .7), .6, .0), *((hauteur(K(IMP + f"footstep_concrete_00{j}"), 1 + .15 * j), .35, .14 + .06 * j + .02 * i) for j in range(3))), .52, clair=.45)
famille("bois", [lambda i=i: bois_a(i) for i in range(4)], "A", "coup sec sur une planche"); famille("bois", [lambda i=i: bois_b(i) for i in range(4)], "B", "coup lourd, le bâtiment répond")
famille("pierre", [lambda i=i: pierre_a(i) for i in range(4)], "A", "coup sec sur la pierre"); famille("pierre", [lambda i=i: pierre_b(i) for i in range(4)], "B", "coup lourd, gravats")
def casse(i):
    r = np.random.default_rng(40 + i); c = [(grain(hauteur(K(IMP + f"impactPlank_medium_00{i}"), 1.0), 3), 1, 0), (hauteur(K(RPG + "chop"), .7), .6, 0), (dure(bas(hauteur(K(RPG + f"creak{i + 1}"), .6), 2200), .3), .28, .05)]; t = .05
    for j in range(8): t += r.uniform(.025, .085); c.append((hauteur(K(IMP + (f"impactWood_light_00{j % 5}" if j % 2 else f"impactPlank_medium_00{j % 5}")), r.uniform(.8, 1.7)), .75 * .82 ** j, t))
    return fini(mele(*c), .85, clair=.35)
famille("casse", [lambda i=i: casse(i) for i in range(3)], note="une poutre lâche, les éclats suivent")
def eboulis(i):
    r = np.random.default_rng(60 + i); c = [(grain(hauteur(K(IMP + f"impactMining_00{i}"), 1.1), 4), 1, 0), (bas(dure(K(SF + "lowFrequency_explosion_001"), .5), 1200), .3, 0), (souffle(1.0, 2200, 400, .03, 3), .25, .03)]; t = .06
    for j in range(13): t += r.uniform(.03, .11); s = [f"impactMining_00{j % 5}", f"footstep_concrete_00{j % 5}", f"impactGeneric_light_00{j % 5}"][j % 3]; c.append((grain(dure(hauteur(K(IMP + s), r.uniform(1.0, 2.0)), .2), 2.5), .8 * .88 ** j * r.uniform(.7, 1), t))
    return fini(mele(*c), 1.15, clair=.45)
famille("eboulis", [lambda i=i: eboulis(i) for i in range(3)], note="les pierres tombent et roulent")

# 6. Les pièges
def lanternes(i):
    n = [(62, 69, 74), (77, 72, 65), (57, 64)][i]; pas = [.06, .10, .0][i]; dep = [.05, .12, .16][i]
    c = [(souffle([.35, .25, .7][i], [3800, 6000, 1800][i], [700, 1500, 350][i], [.02, .005, .12][i], [4, 6, 2.5][i]), .7, 0), *((dure(joue(11, [(0, .5, k, 105)], queue=.5), .75, .5), .5, dep + pas * j) for j, k in enumerate(n)), *((dure(K(IMP + f"impactGlass_light_00{(i + j) % 5}"), .1), .2, dep + pas * j) for j in range(len(n)))]
    if i == 1: c.append((dure(K(RPG + "metalLatch"), .15), .7, 0))
    if i != 1: c.append((dure(hauteur(F("flamst"), [1.5, 1, 1.0][i]), .4), [.35, 0, .6][i], 0))
    return fini(mele(*c), .95, esp=.24)
def clochettes(i):
    r = np.random.default_rng(80 + i); c = []; t = 0
    for j in range(9): k = int(r.choice([74, 77, 79, 81, 86, 89])); c.append((dure(joue(9 if j % 2 else 112, [(0, .2, k, 110)], queue=.5), .5, .4), .8 * .9 ** j, t)); c.append((dure(P("elec_triangle"), .08), .10 * .9 ** j, t)); t += r.uniform(.035, .10)
    return fini(mele(*c), 1.0, esp=.24, dessous=8000)
def braises(i):
    r = np.random.default_rng(90 + i); feu = dure(vif(hauteur(F("firsht"), [1, .85, 1.3][i]), .2), .8); bouf = dure(grain(F("flamst"), 1.5), .4); c = [
        [(feu, .6, 0), (bouf, .6, 0), (souffle(.9, 3000, 450, .015, 3), .5, 0)],
        [(dure(hauteur(F("firxpl"), .9), .5), .7, .24), (bouf, .5, .22), (souffle(.75, 1200, 3000, .25, 1.5), .5, .05)],
        [(bouf, .7, 0), (hauteur(bouf, 1.3), .7, .28), (feu, .35, .05), (souffle(.3, 5000, 900, .01, 4), .5, 0), (souffle(.5, 4000, 600, .01, 4), .5, .28)]][i]; t = [.08, 0, .15][i]
    for j in range([16, 26, 12][i]): t += r.uniform(.012, [.07, .045, .08][i]); c.append((dure(hauteur(K(IMP + f"footstep_concrete_00{j % 5}"), r.uniform(1.8, 4)), .03), r.uniform(.2, [.5, .8, .4][i]), t))
    return fini(mele(*c), 1.05, clair=.25)
famille("lanternes", [lambda i=i: lanternes(i) for i in range(3)], note="la mèche prend, trois lueurs"); famille("clochettes", [lambda i=i: clochettes(i) for i in range(3)], note="grelots secoués"); famille("braises", [lambda i=i: braises(i) for i in range(3)], note="les braises s'embrasent et crépitent")

# 7. Le grand monstre
def arrive(n, r, note):
    cri = dure(grain(bas(vif(hauteur(F(n), r), .25), 2800), 2.4), 2.1, .8); cu = joue(57, [(0, 1.5, note, 120), (0, 1.5, note + 1, 100)], queue=.5); ti = joue(47, [(0, .5, note, 125), (.16, .8, note, 110)], queue=.6)
    return fini(mele((ti, .9, 0), (grain(P("drum_heavy_kick"), 3), .6, 0), (bas(hauteur(P("ambi_dark_woosh"), 1.3), 900), .3, 0), (cri, 1, .10), (dure(bas(cu, 1500), 1.8, .8), .5, .12)), 2.35, esp=.3)
def fin(n, r, ac):
    cri = dure(grain(bas(vif(hauteur(F(n), r), .3), 2600), 2.2), 1.3, .7); ch = joue(52, [(0, 1.2, k, 100) for k in ac], queue=.7)
    return fini(mele((cri, 1, 0), (grain(dure(P("drum_tom_lo_hard"), .4), 2), .6, 0), (dure(hauteur(K(IMP + "impactGlass_heavy_000"), .7), .4), .5, .55), (souffle(1.5, 4500, 300, .05, 2.6), .6, .55), (dure(bas(ch, 2400), 1.6, .9), .55, .6)), 2.3, esp=.3)
famille("grand_arrive", [lambda: arrive("brssit", .55, 38), lambda: arrive("cybsit", .74, 36), lambda: arrive("spisit", .62, 39)], note="timbale, cuivres graves, long cri", debit=40)
famille("grand_fin", [lambda: fin("bosdth", .85, (50, 57, 62)), lambda: fin("cybdth", .95, (48, 55, 64)), lambda: fin("spidth", .8, (53, 57, 65))], note="il cède, se défait en brume", debit=40)

# 8. La fuite
def fuite(i):
    v = bas(vif(hauteur(F(["mnpain", "pepain", "bgact"][i]), [.95, .9, .85][i]), .3), 2400); c = [(dure(grain(v, 1.8), .55), .8, 0)]; t = .10; r = np.random.default_rng(120 + i)
    for j in range(9): c.append((hauteur(K(IMP + f"footstep_{'grass' if j % 2 else 'snow'}_00{j % 5}"), 1.05), .8 * .86 ** j, t)); c.append((hauteur(K(RPG + f"cloth{1 + (i + j) % 4}"), 1.5), .30 * .85 ** j, t + .03)); t += r.uniform(.095, .14)
    y = mele(*c); k = np.linspace(0, 1, len(y)); y = y * (1 - k) + bas(y, 700) * k; return fini(y, 1.25, esp=.28)
famille("fuite", [lambda i=i: fuite(i) for i in range(3)], note="il détale dans les feuilles et s'éloigne", debit=40)

# 9. La fin de l'attaque
def gagne(n): return fini(mele((joue(60, n, queue=.6), 1, 0), (joue(57, [(t, d, k - 12, v) for t, d, k, v in n], queue=.6), .5, 0), (joue(48, [(n[-1][0], 1.3, k, 95) for k in (50, 57, 62, 66)], queue=.6), .5, 0), (joue(47, [(t, .3, 38, 105) for t, *_ in n], queue=.5), .5, 0)), 2.4, esp=.3)
def abime(n, s): return fini(mele((joue(42, n, queue=.6), 1, 0), (joue(43, [(0, 2, n[-1][2] - 12, 100)], queue=.6), .7, 0), (joue(60, [(.7, 1.2, s, 75)], queue=.5), .4, 0), (grain(dure(P("drum_tom_lo_soft"), .5), 2), .5, 0), (dure(bas(hauteur(K(RPG + "creak2"), .5), 1200), .5), .10, .25)), 2.3, esp=.3)
famille("gagne", [lambda: gagne([(0, .22, 57, 112), (.22, .22, 62, 115), (.44, 1.4, 66, 122)]), lambda: gagne([(0, .3, 62, 112), (.3, .16, 62, 105), (.46, 1.4, 69, 120)]), lambda: gagne([(0, .16, 57, 110), (.16, .16, 62, 112), (.32, .3, 64, 115), (.62, 1.3, 66, 120)])], note="le village a tenu : cors, cordes, timbale", debit=40)
famille("abime", [lambda: abime([(0, .5, 57, 110), (.48, 1.5, 53, 115)], 50), lambda: abime([(0, .4, 53, 110), (.38, .4, 52, 108), (.76, 1.3, 50, 112)], 57), lambda: abime([(0, .7, 58, 112), (.68, 1.3, 57, 112)], 53)], note="tenu, mais abîmé : violoncelles, une note qui descend", debit=40)

# 10. L'ambiance : 18 mesures à 100 à la noire. Tout est posé sur un cercle : la fin des sons déborde sur le début, il n'y a pas de couture.
T = 0.6; L = int(18 * 4 * T * SR)
def ambiance():
    y = np.zeros((L, 2)); 
    def pose(x, t, g, pan=0):
        i = (int(t * SR) + np.arange(len(x))) % L; th = (pan + 1) * np.pi / 4
        for c, k in ((0, np.cos(th)), (1, np.sin(th))): np.add.at(y[:, c], i, x * g * k)
    def tenue(prog, k, t, d, g, pan, banque=0, f=1800):
        x = unite(joue(prog, [(0, d, k, 90)], banque, 1.2)); n = int(1.6 * SR); e = np.ones(len(x)); e[:n] = np.sin(np.linspace(0, np.pi / 2, n)) ** 2; m = int(2.2 * SR); e[-m:] = np.cos(np.linspace(0, np.pi / 2, m)) ** 2; pose(bas(x, f) * e, t, g, pan)
    M = 4 * T
    for t, d, k, g, p in [(1, 5.5, 38, .30, 0), (5.7, 4.6, 39, .26, .1), (9.4, 5.2, 38, .30, 0), (13.8, 5.6, 36, .28, -.1)]: tenue(44, k, t * M, d * M, g, p, 50); tenue(49, k, t * M, d * M, g * .6, -p)
    for t, d, k, g, p in [(2.5, 3.4, 57, .10, -.5), (5.2, 3.0, 58, .11, .5), (8.6, 2.7, 53, .10, -.4), (11.3, 3.3, 56, .12, .5), (15.1, 3.6, 57, .10, -.5), (16.4, 2.8, 50, .10, .4)]: tenue(44, k, t * M, d * M, g, p, 40)
    for t, d, k, g, p in [(3.6, 2.2, 62, .07, .6), (7.3, 2.0, 63, .07, -.6), (12.4, 2.4, 65, .06, .5), (16.7, 2.0, 61, .06, -.6)]: tenue(53, k, t * M, d * M, g, p)
    coups = [joue(116, [(0, .3, 45 + (j % 3), 60 + 14 * j)], queue=.8) for j in range(4)]; r = np.random.default_rng(10)
    for m in range(18):   # un battement qui avance, jamais deux mesures pareilles de suite
        for b, g in [[(0, 1), (.75, .5), (2, .8)], [(0, 1), (1.5, .55), (2, .8), (3.5, .45)], [(0, .9), (.5, .5), (2.5, .7)], [(0, 1), (2, .75), (2.75, .5), (3.25, .6)], [(.5, .6), (1, .85), (3, .7)]][(m * 3 + m // 4) % 5]: pose(unite(bas(grain(coups[int(r.integers(4))], 1.8), 1400)), (m * 4 + b) * T, g * .15, r.uniform(-.25, .25))
    for t, s, v, g, p in [(1.2, "ambi_haunted_hum", .9, .12, -.3), (6.3, "ambi_dark_woosh", .7, .13, .5), (10.1, "ambi_haunted_hum", .75, .12, .4), (14.6, "ambi_dark_woosh", .6, .13, -.5)]: x = unite(hauteur(P(s), v)); pose(fondu(x, .8, 1.2), t * M, g, p)
    vues.append("code:souffle")   # le vent : bruit filtré, calculé sur le cercle
    for c in (0, 1):
        X = np.fft.rfft(np.random.default_rng(200 + c).standard_normal(L)); f = np.fft.rfftfreq(L, 1 / SR); w = np.fft.irfft(X * np.exp(-((np.log(f + 1) - np.log(420)) / .55) ** 2), L); a = np.arange(L) / L * 2 * np.pi; y[:, c] += unite(w) * .10 * (1 + .45 * np.sin(3 * a + c) + .3 * np.sin(7 * a + 1.7 * c))
    h = np.fft.rfft(PIECE, L)
    for c in (0, 1): z = np.fft.rfft(y[:, c]); f = np.fft.rfftfreq(L, 1 / SR); z = z * (1 + .3 * h) * (f ** 2 / (f ** 2 + 55 ** 2)); y[:, c] = np.fft.irfft(z, L)
    m = y.mean(1); e = np.sqrt(np.mean(sosfiltfilt(butter(2, 180, "high", fs=SR, output="sos"), m) ** 2)); y *= 10 ** (-26 / 20) / e; b = np.abs(y).max(); print("ambiance : crête", round(b, 2)); return y * min(1, .74 / b)
def fais(i):
    nom, f, *reste = TACHES[i]; seme(nom); vues.clear()
    if nom != "ambiance_1": return ecris(nom, f(), *reste)
    y = f(); marge = int(.4 * SR); reste[-1] = 56; return ecris(nom, np.concatenate([y[-marge:], y, y[:marge]]), *reste, True, debut=.2, fin=round(.2 + L / SR, 6))
famille("ambiance", [ambiance], note="cordes graves, vent, battement sourd ; 43 secondes")
if __name__ == "__main__":
    qui = [i for i, t in enumerate(TACHES) if not SEULS or t[2] in SEULS]; p = f"{SORTIE}/fiches.json"; fiches = json.load(open(p)) if SEULS and os.path.exists(p) else {}
    with Pool(4) as g: fiches.update(g.imap(fais, sorted(qui, key=lambda i: TACHES[i][2] != "ambiance")))
    ordre = {t[0]: i for i, t in enumerate(TACHES)}; fiches = dict(sorted(fiches.items(), key=lambda q: ordre[q[0]])); json.dump(fiches, open(p, "w"), ensure_ascii=False, indent=1); print(len(fiches), "sons", sum(os.path.getsize(f"{SORTIE}/{n}.mp3") for n in fiches) // 1000, "Ko")
