# Les trois pièges de Thaïs et son râtelier, forgés dans Blender : fer martelé, rivets, chaînes, bois brûlé, cordages. Aucune image du commerce ni d'IA : les matières sont calculées ici, puis cuites dans une seule image.
# usage : python atelier/pieges.py [dossier de travail] [côté de l'image]        (Python avec bpy), puis node atelier/pieges-emballer.mjs
# Tout est écrit dans le repère du village : x vers la gauche, y vers le haut, z vers le lac ; la caméra regarde depuis -z.
import bpy, bmesh, sys, os, math, random, time
from mathutils import Matrix, Vector
OU = sys.argv[1] if len(sys.argv) > 1 else "/tmp/jeu/pieges"; COTE = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; os.makedirs(OU, exist_ok=True)
P2 = 2 * math.pi; R = random.Random(11); bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
V = lambda *a: Vector(a)
BL = lambda v: (v[0], -v[2], v[1])                       # du village vers Blender

# ------------------------------------------------------------------ les formes : peu de facettes, un peu de travers, comme à la main
class Forme:
    def __init__(s): s.v, s.f, s.m, s.h = [], [], [], []          # points, faces, matière de chaque face, chaleur de chaque point
    def face(s, L, mat): s.f.append(L); s.m.append(mat)
    def pts(s, L, h=0): b = len(s.v); s.v += [Vector(p) for p in L]; s.h += h if isinstance(h, list) else [h] * len(L); return b
    # une barre qui suit un chemin : section (l, e) à chaque point, tournée de « vrille » (radians), côté large vers « haut »
    def barre(s, C, l, e, mat="fer", haut=(0, 1, 0), vrille=None, bouts=True, ferme=False, h=0, tremble=0.0):
        C = [Vector(c) for c in C]; n = len(C); g = lambda q, i: q[i] if isinstance(q, (list, tuple)) else q; B = []; H0 = Vector(haut)
        for i, c in enumerate(C):
            a, b = (C[i - 1], C[(i + 1) % n]) if ferme else (C[max(0, i - 1)], C[min(n - 1, i + 1)]); d = (b - a).normalized(); H = H0 - d * H0.dot(d)
            if H.length < 0.05: H = Vector((0, 0, 1)) - d * d.z
            if H.length < 0.05: H = Vector((1, 0, 0)) - d * d.x
            H.normalize(); S = H.cross(d).normalized(); w = g(vrille, i) if vrille else 0; S, H = S * math.cos(w) + H * math.sin(w), H * math.cos(w) - S * math.sin(w); x, y = g(l, i) / 2, g(e, i) / 2
            t = lambda: R.uniform(-tremble, tremble); B.append(s.pts([c + S * (u * x + t()) + H * (v * y + t()) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], g(h, i)))
        for i in range(n if ferme else n - 1):
            a, b = B[i], B[(i + 1) % n]
            for k in range(4): s.face([a + k, a + (k + 1) % 4, b + (k + 1) % 4, b + k], mat)
        if bouts and not ferme: a, b = B[0], B[-1]; s.face([a + 3, a + 2, a + 1, a], mat); s.face([b, b + 1, b + 2, b + 3], mat)
        return s
    # une forme tournée autour de y. profil : (rayon, hauteur), du bas vers le haut
    def tour(s, P, n, mat="fer", c=(0, 0, 0), a0=0.0, cabosse=0.0, axe=None, h=0, sx=1, sz=1, haut=True, bas=True):
        c = Vector(c); M = Matrix.Identity(3) if axe is None else Vector((0, 1, 0)).rotation_difference(Vector(axe)).to_matrix(); B = []
        for r, y in P:
            if r < 1e-4: B.append((s.pts([c + M @ Vector((0, y, 0))], h), 1)); continue
            B.append((s.pts([c + M @ Vector((math.cos(a0 + j / n * P2) * r * sx * (1 + R.uniform(-cabosse, cabosse)), y + R.uniform(-cabosse, cabosse) * r * .5, -math.sin(a0 + j / n * P2) * r * sz * (1 + R.uniform(-cabosse, cabosse)))) for j in range(n)], h), n))
        mm = lambda i: mat[min(i, len(mat) - 1)] if isinstance(mat, (list, tuple)) else mat
        for i in range(len(B) - 1):
            (a, na), (b, nb) = B[i], B[i + 1]
            for j in range(n):
                k = (j + 1) % n
                if na == 1 and nb == 1: continue
                if na == 1: s.face([a, b + k, b + j], mm(i))
                elif nb == 1: s.face([a + j, a + k, b], mm(i))
                else: s.face([a + j, a + k, b + k, b + j], mm(i))
        if bas and B[0][1] > 1: s.face([B[0][0] + j for j in reversed(range(n))], mm(0))
        if haut and B[-1][1] > 1: s.face([B[-1][0] + j for j in range(n)], mm(len(B)))
        return s
    def boite(s, c, t, mat="fer", rx=0, ry=0, rz=0, effile=1.0, h=0):
        c = Vector(c); M = Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(rz, 3, 'Z'); x, y, z = t[0] / 2, t[1] / 2, t[2] / 2; q = lambda u, v, w: c + M @ Vector((u * x * (effile if v > 0 else 1), v * y, w * z * (effile if v > 0 else 1)))
        b = s.pts([q(-1, -1, -1), q(1, -1, -1), q(1, 1, -1), q(-1, 1, -1), q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)], h)
        for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)): s.face([b + i for i in f], mat)
        return s
    def rivet(s, c, axe, r=0.022, mat="fer"): return s.tour([(r, -0.004), (r * .72, r * .6)], 5, mat, c, axe=axe, bas=False)
    # une dent : quatre faces, la pointe affûtée
    def dent(s, c, axe, long, l, h=0):
        c, A = Vector(c), Vector(axe).normalized(); q = A.orthogonal().normalized(); w = A.cross(q); b = s.pts([c + (q * math.cos(k * P2 / 4 + .785) + w * math.sin(k * P2 / 4 + .785)) * l * .7 for k in range(4)] + [c + A * long * .55 + (q * math.cos(k * P2 / 4 + .785) + w * math.sin(k * P2 / 4 + .785)) * l * .44 for k in range(4)] + [c + A * long], h)
        for k in range(4): n = (k + 1) % 4; s.face([b + k, b + n, b + 4 + n, b + 4 + k], "fer"); s.face([b + 4 + k, b + 4 + n, b + 8], "acier")
        return s
E_ = {}                                                     # les éléments : chacun est cuit une seule fois
def element(nom): E_[nom] = f = Forme(); return f
arc = lambda n, f: [f(i / n) for i in range(n + 1)]

# --- un maillon de chaîne forgé, couché le long de x, 21 cm
f = element("maillon"); f.barre([(math.copysign(abs(math.cos(a)) ** .75, math.cos(a)) * .092, 0, math.sin(a) * .050) for a in [(k + .5) / 6 * P2 for k in range(6)]], .030, .030, ferme=True, tremble=.002)

# --- LANTERNES : le pied. Un poteau brûlé, ferré, et une crosse de fer torsadée qui penche vers +x
f = element("lampe_pied"); f.tour([(.125, -.30), (.128, .10), (.112, .75), (.100, 1.36), (.085, 1.42)], 8, "brule", cabosse=.05, a0=.4)
for y, r, h in ((.16, .136, .09), (1.22, .112, .10)): f.tour([(r, y - h / 2), (r + .012, y - h / 2 + .012), (r + .012, y + h / 2 - .012), (r, y + h / 2)], 8, "fer", a0=.4, cabosse=.02, haut=False, bas=False); [f.rivet((math.cos(a) * (r + .010), y, -math.sin(a) * (r + .010)), (math.cos(a), 0, -math.sin(a)), .024) for a in (P2 * .13, P2 * .38, P2 * .63, P2 * .88)]
f.tour([(.118, .78), (.132, .80), (.130, .84), (.134, .88), (.130, .92), (.133, .96), (.116, .98)], 8, "corde", a0=.4, haut=False, bas=False)
C = [(.105, .74, 0), (.112, 1.10, 0), (.10, 1.44, 0), (.02, 1.60, 0), (0, 1.74, 0), (0, 1.86, 0), (0, 1.98, 0), (0, 2.10, 0), (0, 2.22, 0), (.03, 2.44, 0), (.14, 2.62, 0), (.31, 2.70, 0), (.47, 2.64, 0), (.55, 2.50, 0), (.52, 2.37, 0), (.43, 2.33, 0), (.37, 2.39, 0)]
f.barre(C, [.055, .056, .058, .056, .056, .056, .056, .056, .056, .056, .054, .050, .046, .042, .036, .030, .020], [.030, .034, .044, .052, .056, .056, .056, .056, .056, .050, .046, .042, .038, .034, .030, .026, .018], haut=(1, 0, 0), vrille=[0, 0, 0, 0, 0, .6, 1.2, 1.8, 2.4, math.pi] + [math.pi] * 7)
f.barre([(0, 2.28, 0), (.10, 2.30, 0), (.20, 2.42, 0), (.19, 2.54, 0), (.12, 2.55, 0)], [.036, .034, .030, .026, .018], .022, haut=(0, 0, 1))                                       # la volute
for z in (-1, 1): f.barre([(0, .78, z * .09), (-.02, .42, z * .22), (-.03, .02, z * .50), (-.03, -.04, z * .62)], [.055, .055, .060, .060], [.022, .024, .024, .020], haut=(1, 0, 0)); f.rivet((-.032, .70, z * .125), (0, .4, z), .022)

# --- la lanterne sourde : elle pend sous l'origine, la vitre entre quatre montants, un toit martelé
f = element("lampe_corps"); y0 = -.86
f.boite((0, y0 + .215, 0), (.30, .39, .30), "verre", effile=.94); [f.barre([(a * .162, y0 + .01, b * .162), (a * .152, y0 + .43, b * .152)], .030, .030, haut=(a, 0, b)) for a in (-1, 1) for b in (-1, 1)]
q = P2 / 8; f.tour([(.190, y0 - .035), (.262, y0 - .025), (.262, y0 + .012), (.215, y0 + .022)], 4, "fer", a0=q, cabosse=.02)
f.tour([(.215, y0 + .42), (.292, y0 + .415), (.292, y0 + .440), (.178, y0 + .545), (.098, y0 + .600), (.088, y0 + .655)], 4, "fer", a0=q, cabosse=.02, haut=False); f.tour([(.122, y0 + .650), (.132, y0 + .672), (.052, y0 + .722), (.0, y0 + .735)], 8, "fer", cabosse=.03)
f.barre([(math.cos(a) * .056, y0 + .790 + math.sin(a) * .066, 0) for a in [k / 8 * P2 for k in range(8)]], .022, .022, haut=(0, 0, 1), ferme=True); f.tour([(.055, y0 - .032), (.040, y0 - .075), (0, y0 - .110)], 6, "fer", haut=False, bas=False)
# un volet : la charnière à l'origine, en bas ; il monte le long de la vitre et fait face à -z
f = element("lampe_volet"); f.boite((0, .188, 0), (.262, .372, .016), "fer", effile=1); f.face([f.pts([(-.112, .022, .0095), (.112, .022, .0095), (.112, .354, .0095), (-.112, .354, .0095)]) + i for i in range(4)], "laiton"); f.boite((0, .188, -.012), (.040, .360, .012)); [f.boite((0, y, -.012), (.240, .034, .012)) for y in (.07, .31)]; [f.rivet((x, y, -.018), (0, 0, -1), .013) for x, y in ((-.095, .31), (.095, .31))]; f.barre([(-.12, 0, 0), (.12, 0, 0)], .030, .030)

# --- CLOCHETTES : le bâti. Deux madriers brûlés en croix, les fers, la palette au milieu. La charnière des mâchoires est le long de x, à 9 cm du sol
RX, RZ, HY = 1.22, 1.12, .115
f = element("mord_bati"); f.boite((0, .015, 0), (3.30, .09, .26), "brulex"); f.boite((0, .005, 0), (.24, .08, 2.50), "brulez")
f.barre([(-1.62, .072, 0), (-1.24, .078, 0), (0, .070, 0), (1.24, .078, 0), (1.62, .072, 0)], .125, .024, tremble=.003); f.barre([(0, .056, -1.18), (0, .060, 0), (0, .056, 1.18)], .10, .022, tremble=.003)
for x in (-1, 1):
    f.boite((x * RX, .125, 0), (.11, .11, .17), effile=.82); f.barre([(x * RX, HY + .03, -.13), (x * RX, HY + .03, .13)], .045, .045); [f.rivet((x * d, .084, 0), (0, 1, 0), .028) for d in (.55, 1.48)]
for z in (-1, 1): f.rivet((0, .066, z * .72), (0, 1, 0), .026); f.barre([(-.13, .05, z * 1.08), (-.12, .062, z * 1.08), (.12, .062, z * 1.08), (.13, .05, z * 1.08)], .06, .018, haut=(0, 1, 0))
f = element("mord_palette"); f.tour([(.30, .0), (.325, .012), (.325, .034), (.285, .034), (.18, .018), (.05, .026), (0, .030)], 12, "fer", cabosse=.02); f.tour([(.055, -.10), (.045, .01)], 6, haut=False, bas=False); [f.rivet((math.cos(a) * .24, .026, math.sin(a) * .24), (0, 1, 0), .018) for a in (.5, 2.07, 3.64, 5.2)]
# une mâchoire ouverte, couchée vers +z, les dents vers le haut. Elle se ferme en tournant autour de x
f = element("mord_machoire"); n = 14; C = arc(n, lambda t: (-RX * math.cos(t * math.pi), .012 * math.sin(t * math.pi * 3), .03 + RZ * math.sin(t * math.pi) ** .82)); f.barre(C, [.100 + .052 * math.sin(i / n * math.pi) for i in range(n + 1)], .056, tremble=.004)
for i in range(9): t = .10 + .80 * (i / 8) ; a = t * math.pi; f.dent((-RX * math.cos(a), .012, .03 + RZ * math.sin(a) ** .82), (.10 * math.cos(a), 1, -.16 * math.sin(a)), .300 + .04 * math.sin(a), .092)
for x in (-1, 1): f.tour([(.052, -.045), (.058, -.03), (.058, .03), (.052, .045)], 8, "fer", (x * RX, 0, 0), axe=(1, 0, 0))
# le ressort : une lame repliée ; l'origine est au bout du bâti, l'œil à +x serre les mâchoires
f = element("mord_ressort"); f.barre([(0, 0, 0), (-.02, .035, 0), (.03, .062, 0), (.18, .070, 0), (.34, .060, 0), (.42, .050, 0)], [.10, .11, .115, .12, .13, .10], [.02, .022, .022, .020, .020, .018]); f.barre([(.42 + math.cos(a) * .075, .055, math.sin(a) * .105) for a in [k / 8 * P2 for k in range(8)]], .034, .024, ferme=True)
# le piquet à clochettes : une fourche de fer plantée dans un pieu brûlé
f = element("mord_piquet"); f.tour([(.075, -.3), (.082, .05), (.070, .52), (.050, .56)], 7, "brule", cabosse=.06); f.tour([(.080, .40), (.090, .41), (.090, .49), (.076, .50)], 7, "fer", haut=False, bas=False); f.tour([(.084, .16), (.096, .18), (.093, .22), (.097, .26), (.082, .28)], 7, "corde", haut=False, bas=False)
f.barre([(0, .48, 0), (0, .85, 0), (0, 1.0, 0), (0, 1.15, 0), (0, 1.34, 0)], [.050, .046, .044, .044, .040], [.050, .046, .044, .044, .040], haut=(1, 0, 0), vrille=[0, 0, .78, 1.57, 1.57])
f.barre([(-.44, 1.20, 0), (-.46, 1.27, 0), (-.40, 1.33, 0), (-.24, 1.33, 0), (0, 1.36, 0), (.24, 1.33, 0), (.40, 1.33, 0), (.46, 1.27, 0), (.44, 1.20, 0)], [.022, .028, .032, .036, .046, .036, .032, .028, .022], [.020, .026, .030, .034, .044, .034, .030, .026, .020], haut=(0, 0, 1)); f.dent((0, 1.37, 0), (0, 1, 0), .16, .036)
# une sonnaille de laiton martelé : elle pend sous l'origine, 34 cm
f = element("cloche"); f.tour([(.166, -.345), (.172, -.328), (.134, -.265), (.116, -.150), (.096, -.085), (.045, -.058), (0, -.055)], 10, ["laiton"], cabosse=.006, sz=.84, bas=False); f.tour([(.150, -.335), (.10, -.15), (0, -.09)][::-1], 10, "suie", sz=.84, haut=False, bas=False)
f.barre([(-.032, -.07, 0), (-.030, -.01, 0), (0, .018, 0), (.030, -.01, 0), (.032, -.07, 0)], .026, .016, haut=(0, 0, 1)); f.tour([(0, -.420), (.030, -.405), (.034, -.375), (.012, -.345), (.010, -.20)], 6, "fer", haut=False); f.tour([(.119, -.200), (.130, -.194), (.128, -.172), (.117, -.166)], 10, "fer", sz=.84, haut=False, bas=False)

# --- BRAISES : la vasque à huit pans, posée sur quatre griffes
f = element("feu_vasque"); a0 = P2 / 16; f.tour([(.40, .10), (.58, .13), (.74, .30), (.82, .42), (.86, .425), (.86, .465), (.78, .47), (.735, .40)], 8, "fer", a0=a0, cabosse=.008, haut=False)
f.tour([(.795, .345), (.835, .34), (.862, .385), (.83, .395)], 8, "fer", a0=a0, haut=False, bas=False)
for k in range(8):
    a = k / 8 * P2; c, s_ = math.cos(a), math.sin(a); f.boite((c * .85, .50, s_ * .85), (.055, .12, .035), ry=-a + 0, effile=.85); f.boite((c * .85 - s_ * .055, .50, s_ * .85 + c * .055), (.06, .12, .022), ry=-a, effile=.8); f.boite((c * .85 + s_ * .055, .50, s_ * .85 - c * .055), (.06, .12, .022), ry=-a, effile=.8)
    if k % 2: f.barre([(c * .62, .26, s_ * .62), (c * .80, .24, s_ * .80), (c * .92, .10, s_ * .92), (c * .98, -.03, s_ * .98), (c * 1.10, -.05, s_ * 1.10)], [.10, .10, .085, .085, .05], [.035, .04, .04, .035, .018], haut=(0, 1, 0))
f = element("feu_lit"); f.tour([(.76, .36), (.62, .405), (.38, .46), (.15, .485), (0, .49)], 10, "braise", cabosse=.05, h=1, bas=False)
f = element("feu_charbon"); f.tour([(0, -.055), (.062, -.045), (.092, .0), (.060, .055), (0, .068)], 6, "braise", cabosse=.22, h=1)
# une lance : le pivot à l'origine, elle part vers +y ; la pointe chauffe
f = element("feu_lance"); C = [(0, -.10, 0), (0, .02, 0), (0, .22, 0), (0, .34, 0), (0, .46, 0), (0, .58, 0), (0, .70, 0), (0, .92, 0), (0, 1.06, 0)]; f.barre(C, [.050, .058, .046, .046, .046, .046, .046, .040, .036], [.044, .050, .044, .046, .046, .046, .046, .038, .034], haut=(0, 0, 1), vrille=[0, 0, 0, .52, 1.05, 1.57, 1.57, 1.57, 1.57], h=[0, 0, 0, 0, 0, 0, .05, .30, .55])
L_ = [(.030, .022, 1.00, .45), (.052, .034, 1.05, .6), (.098, .030, 1.17, .8), (.074, .024, 1.32, .95), (.006, .006, 1.56, 1)]; B = [f.pts([(-l, y, 0), (0, y, -e), (l, y, 0), (0, y, e)], h) for l, e, y, h in L_]
for a, b in zip(B, B[1:]): [f.face([a + k, b + k, b + (k + 1) % 4, a + (k + 1) % 4], "acier") for k in range(4)]
f.face([B[0], B[0] + 1, B[0] + 2, B[0] + 3], "acier"); [f.barre([(x * .02, 1.03, 0), (x * .085, .98, 0), (x * .125, .90, 0)], [.034, .028, .008], [.022, .018, .008], haut=(0, 0, 1), h=[.5, .45, .4]) for x in (-1, 1)]; f.tour([(.036, .60), (.046, .61), (.046, .65), (.036, .66)], 8, "laiton", haut=False, bas=False)
f = element("feu_lien"); [f.barre([(math.cos(a + .39) * .425, y + .012 * math.sin(a * 3 + y * 40), -math.sin(a + .39) * .425) for a in [k / 8 * P2 for k in range(8)]], .034, .034, "corde", ferme=True) for y in (-.019, .019)]; f.barre([(.02, .0, -.42), (.03, -.05, -.47), (.05, -.17, -.47), (.03, -.28, -.45)], [.045, .032, .030, .040], [.045, .032, .030, .034], "corde")
f = element("feu_dalle"); f.tour([(.20, -.10), (.235, .015), (.185, .070), (.0, .085)], 7, "pierre", cabosse=.30)

# --- LE RÂTELIER : deux poteaux, trois traverses, une planche au pied. Pas de toit : on le regarde de haut. La façade regarde -z
f = element("ratelier")
for x in (-1, 1): f.barre([(x * 1.02, -.15, .10), (x * 1.0, 2.06, .02)], .12, .12, "bruley", haut=(0, 0, 1)); f.barre([(x * 1.02, .0, .72), (x * 1.0, 1.42, .08)], .08, .08, "bruley", haut=(0, 0, 1)); f.boite((x * 1.0, 1.86, -.04), (.17, .11, .03)); [f.rivet((x * 1.0 + d, 1.86, -.057), (0, 0, -1), .02) for d in (-.055, .055)]
for y, e in ((.42, .17), (1.05, .15), (1.84, .16)): f.barre([(-1.20, y, -.005 + .02 * (y < 1)), (1.20, y + .01, -.005 + .02 * (y < 1))], .055, e, "bruley" if 0 else "brulex", tremble=.004)
f.barre([(-1.22, .12, -.20), (1.22, .12, -.20)], .42, .05, "brulex", tremble=.004); [f.boite((x * 1.08, .04, -.20), (.12, .14, .36), "brulez") for x in (-1, 1)]
for x in (-.36, -.02, .68): f.barre([(x, 1.88, -.03), (x, 1.80, -.05), (x, 1.76, -.12), (x, 1.80, -.18), (x, 1.85, -.17)], [.034, .030, .026, .022, .014], [.018, .018, .018, .016, .010], haut=(1, 0, 0))

# --- le nuancier : un carré de chaque matière. Les formes de loin n'ont qu'une couleur unie, la moyenne de ce carré (pieges-emballer.mjs)
TEINTES = ["fer", "acier", "laiton", "brule", "corde", "verre", "braise", "pierre"]; f = element("nuancier")
for k, m in enumerate(TEINTES): f.face([f.pts([(k * .5 + x, 0, z) for x, z in ((0, 0), (.3, 0), (.3, -.3), (0, -.3))]) + i for i in range(4)], m)
# --- les formes de loin : quelques facettes par pièce, la même silhouette
LOIN = {}
def loin(nom): LOIN[nom] = f = Forme(); return f
Q = dict(haut=False, bas=False)
loin("lampe_pied").tour([(.135, -.1), (.095, 1.42)], 4, "brule", bas=False).tour([(.125, 1.16), (.125, 1.28)], 4, "fer", **Q).barre([(.02, 1.4, 0), (0, 2.25, 0), (.25, 2.69, 0), (.53, 2.52, 0), (.42, 2.33, 0)], .056, .046, "fer", haut=(0, 0, 1), bouts=False)
q = P2 / 8; loin("lampe_corps").tour([(.20, -.84), (.205, -.44)], 4, "verre", a0=q, **Q).tour([(.262, -.88), (.262, -.845)], 4, "fer", a0=q).tour([(.29, -.435), (.10, -.26), (.12, -.19), (0, -.12)], 4, "fer", a0=q, bas=True)
f = loin("lampe_volet"); f.face([f.pts([(-.131, 0, -.01), (.131, 0, -.01), (.131, .374, -.01), (-.131, .374, -.01)]) + i for i in (3, 2, 1, 0)], "fer"); f.face([f.pts([(-.131, 0, .01), (.131, 0, .01), (.131, .374, .01), (-.131, .374, .01)]) + i for i in range(4)], "laiton")
loin("lampe_chaine").barre([(0, 0, 0), (.495, -.045, 0), (.99, 0, 0)], .042, .042, "fer", bouts=False); loin("mord_chaine").barre([(0, 0, 0), (.33, -.05, 0), (.66, 0, 0)], .042, .042, "fer", bouts=False)
loin("mord_bati").barre([(-1.65, .03, 0), (1.65, .03, 0)], .26, .10, "brule").barre([(0, .02, -1.25), (0, .02, 1.25)], .24, .09, "brule").barre([(-1.62, .085, 0), (1.62, .085, 0)], .125, .02, "fer", bouts=False)
loin("mord_palette").tour([(.325, 0), (.30, .034)], 6, "fer", bas=False)
f = loin("mord_machoire"); f.barre(arc(6, lambda t: (-RX * math.cos(t * math.pi), 0, .03 + RZ * math.sin(t * math.pi) ** .82)), .11, .046, "fer", bouts=False)
for i in range(8): t = .12 + .76 * i / 7; c = Vector((-RX * math.cos(t * math.pi), .01, .03 + RZ * math.sin(t * math.pi) ** .82)); b = f.pts([c + Vector((math.cos(k * P2 / 3) * .055, 0, math.sin(k * P2 / 3) * .055)) for k in range(3)] + [c + Vector((0, .32, 0))]); [f.face([b + (k + 1) % 3, b + k, b + 3], "acier") for k in range(3)]
loin("mord_ressort").barre([(0, .05, 0), (.48, .06, 0)], .13, .03, "fer", bouts=False)
loin("mord_piquet").tour([(.08, -.05), (.06, .56)], 4, "brule", bas=False).barre([(0, .5, 0), (0, 1.5, 0)], .046, .046, "fer", haut=(1, 0, 0), bouts=False).barre([(-.45, 1.32, 0), (.45, 1.32, 0)], .040, .040, "fer", bouts=False)
loin("cloche").tour([(.155, -.34), (.11, -.13), (0, .01)], 5, "laiton")
f = loin("feu_vasque"); f.tour([(.42, .05), (.86, .43), (.86, .465), (.73, .42)], 8, "fer", a0=P2 / 16, **Q)
for k in range(4): a = (k * 2 + 1) / 8 * P2; f.tour([(.23, -.03), (.18, .07)], 4, "pierre", (math.cos(a) * .98, 0, math.sin(a) * .98), a0=a, bas=False)
loin("feu_braises").tour([(.76, .38), (.42, .50), (0, .56)], 7, "braise", h=1, bas=False)
f = loin("feu_lance"); f.barre([(0, -.08, 0), (0, 1.05, 0)], .050, .044, "fer", haut=(0, 0, 1), bouts=False, h=[0, .4]); a, b = f.pts([(0, 1.0, -.022), (.10, 1.17, 0), (0, 1.0, .022), (-.10, 1.17, 0)], .8), f.pts([(0, 1.56, 0)], 1); f.face([a, a + 1, b], "acier"); f.face([a + 1, a + 2, b], "acier"); f.face([a + 2, a + 3, b], "acier"); f.face([a + 3, a, b], "acier")
f = loin("ratelier")
for x in (-1, 1): f.barre([(x * 1.02, -.1, .10), (x, 2.06, .02)], .12, .12, "brule", haut=(0, 0, 1), bouts=False)
for y in (.42, 1.05, 1.84): f.barre([(-1.2, y, 0), (1.2, y, 0)], .055, .16, "brule")
f.barre([(-1.22, .12, -.20), (1.22, .12, -.20)], .42, .05, "brule")

# ------------------------------------------------------------------ les matières
def matiere(nom):
    m = bpy.data.materials.new(nom); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear()
    def nd(t, *e, **k):
        q = N.new("ShaderNode" + t)
        for a, b in k.items(): setattr(q, a, b)
        for i, x in (enumerate(e) if not (e and isinstance(e[0], dict)) else e[0].items()):
            if x is None: continue
            s = q.inputs[i]; K.new(x, s) if isinstance(x, bpy.types.NodeSocket) else setattr(s, "default_value", x)
        return q
    ma = lambda op, a, b=0.0, c=0.0, **k: nd("Math", a, b, c, operation=op, **k).outputs[0]
    pas = lambda x, a, b: nd("MapRange", x, a, b, 0.0, 1.0, interpolation_type="SMOOTHSTEP").outputs[0]
    def mel(t, a, b):
        q = N.new("ShaderNodeMix"); q.data_type = "RGBA"; 
        for s, x in ((q.inputs[0], t), (q.inputs[6], a), (q.inputs[7], b)):
            if isinstance(x, bpy.types.NodeSocket): K.new(x, s)
            else: s.default_value = (*x, 1) if isinstance(x, tuple) else x
        return q.outputs[2]
    ou = nd("TexCoord").outputs["Object"]; etire = lambda x, y, z: nd("Mapping", ou, None, None, (x, y, z)).outputs[0]
    bruit = lambda e, d=4.0, v=ou, r=.55: nd("TexNoise", {"Vector": v, "Scale": e, "Detail": d, "Roughness": r}).outputs[0]
    geo = nd("NewGeometry").outputs["Normal"]; bev = lambda r: nd("Bevel", r, samples=8).outputs[0]
    arete = lambda r: pas(ma("SUBTRACT", 1.0, nd("VectorMath", bev(r), geo, operation="DOT_PRODUCT").outputs["Value"]), .004, .10)
    ao = nd("AmbientOcclusion", {"Distance": .10}, samples=12).outputs["AO"]; creux = ma("SUBTRACT", 1.0, pas(ao, .25, .95)); F, r, rel = nom, .008, []
    if nom in ("fer", "acier", "laiton", "suie"):
        vo = nd("TexVoronoi", {"Vector": ou, "Scale": 17.0, "Smoothness": .55}, feature="SMOOTH_F1").outputs[0]; cal = bruit(70.0, 5.0); large = bruit(5.0); tache = bruit(14.0, 6.0); ar = ma("MULTIPLY", arete(.0065), pas(bruit(24.0, 4.0), .30, .60))
        if nom == "fer": c = mel(pas(large, .25, .75), (.046, .041, .037), (.070, .063, .056)); c = mel(ma("MULTIPLY", pas(tache, .56, .74), .34), c, (.105, .058, .030)); c = mel(ma("MULTIPLY", pas(vo, .10, .55), .22), mel(.35, c, (.120, .110, .100)), c); c = mel(ma("MULTIPLY", ar, .85), c, (.40, .375, .35)); gl = ma("ADD", ma("MULTIPLY", ar, .45), ma("SUBTRACT", .46, ma("MULTIPLY", pas(tache, .50, .70), .34)))
        if nom == "acier": c = mel(pas(large, .3, .7), (.082, .076, .070), (.140, .130, .120)); c = mel(ma("MULTIPLY", pas(tache, .58, .75), .35), c, (.12, .066, .034)); c = mel(ma("MULTIPLY", ar, .9), c, (.60, .575, .545)); gl = ma("ADD", .55, ma("MULTIPLY", ar, .35))
        if nom == "laiton": c = mel(pas(large, .3, .7), (.150, .078, .020), (.250, .138, .038)); c = mel(ma("MULTIPLY", pas(tache, .50, .72), .65), c, (.060, .046, .022)); c = mel(ma("MULTIPLY", ar, .8), c, (.66, .42, .15)); gl = ma("ADD", .60, ma("MULTIPLY", ar, .3))
        if nom == "suie": c = mel(large, (.020, .016, .012), (.045, .034, .022)); gl = .1
        rel = [(ma("MULTIPLY", vo, 1.0), {"laiton": .22, "acier": .35}.get(nom, .55), .012), (cal, .22, .003)]
    elif nom.startswith("brule"):
        ax = {"brule": (1, 1, .10), "bruley": (1, 1, .10), "brulex": (.10, 1, 1), "brulez": (1, .10, 1)}[nom]; fil = bruit(26.0, 6.0, etire(*ax), .6); craq = nd("TexVoronoi", {"Vector": etire(*(q * (1 if q == 1 else 4.5) for q in ax)), "Scale": 13.0}, feature="DISTANCE_TO_EDGE").outputs[0]; ou_ = bruit(2.6, 3.0); ar = arete(.018)
        noir = pas(ou_, .40, .56); c = mel(pas(fil, .30, .70), (.105, .058, .030), (.300, .185, .100)); b = mel(pas(craq, .0, .10), (.006, .005, .005), mel(pas(fil, .4, .7), (.020, .018, .018), (.062, .056, .054))); c = mel(noir, c, b); c = mel(ma("MULTIPLY", ar, .55), c, (.36, .245, .150)); gl = ma("MULTIPLY", noir, .30); r = .014
        rel = [(ma("MULTIPLY", pas(craq, .0, .12), noir), .75, .012), (fil, .55, .008)]
    elif nom == "corde":
        w = nd("TexWave", {"Vector": nd("Mapping", ou, None, (0, .6, .6), (1, 1, 1.4)).outputs[0], "Scale": 13.0, "Distortion": .6, "Detail": 2.0}, wave_type="BANDS", bands_direction="DIAGONAL").outputs[1]; fi = bruit(120.0, 3.0); c = mel(w, (.150, .092, .045), (.520, .385, .225)); c = mel(ma("MULTIPLY", fi, .4), c, (.62, .50, .33)); gl = .05; rel = [(w, .8, .012), (fi, .3, .003)]
    elif nom == "verre":
        w = bruit(9.0, 3.0); c = mel(w, (.62, .33, .10), (.95, .66, .30)); c = mel(creux, c, (.10, .045, .015)); gl = .85; rel = [(w, .25, .01)]
    elif nom == "braise":
        tordu = nd("VectorMath", ou, nd("VectorMath", nd("TexNoise", {"Vector": ou, "Scale": 5.0, "Detail": 3.0}).outputs[1], (.16, .16, .16), operation="MULTIPLY").outputs[0], operation="ADD").outputs[0]; vor = lambda e: nd("TexVoronoi", {"Vector": tordu, "Scale": e}, feature="DISTANCE_TO_EDGE").outputs[0]; ou_ = bruit(4.2, 2.0); choix = pas(ou_, .44, .56); w = ma("ADD", ma("MULTIPLY", ma("MULTIPLY", vor(7.0), .62), ma("SUBTRACT", 1.0, choix)), ma("MULTIPLY", ma("MULTIPLY", vor(19.0), 1.5), choix)); b = bruit(30.0, 5.0); w = ma("ADD", w, ma("MULTIPLY", ma("SUBTRACT", bruit(17.0, 4.0), .5), .22)); c = mel(pas(w, .0, .15), (.42, .40, .38), mel(b, (.014, .012, .012), (.075, .068, .066))); gl = .1; rel = [(pas(w, 0., .2), .9, .02), (b, .5, .008)]
    else: b = bruit(13.0, 9.0, ou, .68); c = mel(pas(b, .34, .66), (.100, .094, .062), (.290, .275, .185)); c = mel(arete(.03), c, (.43, .41, .30)); gl = .1; rel = [(b, .7, .02)]; r = .03
    c = mel(ma("MULTIPLY", creux, .72), c, (.012, .010, .009)); n = bev(r)
    for x, f_, d in rel: n = nd("Bump", {"Strength": f_, "Distance": d, "Height": x, "Normal": n}).outputs[0]
    em = nd("Emission"); so = nd("OutputMaterial"); pr = nd("BsdfPrincipled", {"Normal": n}); im = N.new("ShaderNodeTexImage"); N.active = im
    if not isinstance(gl, bpy.types.NodeSocket): q = N.new("ShaderNodeValue"); q.outputs[0].default_value = gl; gl = q.outputs[0]
    m["x"] = 1; return m, dict(em=em, so=so, pr=pr, im=im, c=c, g=gl, K=K)
MAT, NOMS = {}, []
def lie(nom):
    if nom not in MAT: MAT[nom] = matiere(nom); NOMS.append(nom)
    return MAT[nom][0]

# ------------------------------------------------------------------ les objets, leur dépliage, la cuisson
OB = {}; k = 0
for nom, f in E_.items():
    me = bpy.data.meshes.new(nom); me.from_pydata([BL(v) for v in f.v], [], f.f); L = sorted(set(f.m)); [me.materials.append(lie(m)) for m in L]; ch = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER"); lp = 0
    for p, m in zip(me.polygons, f.m):
        p.material_index = L.index(m)
        for i in p.loop_indices: v = me.loops[i].vertex_index; ch.data[i].color = (f.h[v], 1.0 if m == "verre" else 0.0, 1.0 if m == "braise" else 0.0, 1.0)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); [setattr(x, "smooth", True) for x in bm.faces]
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(4) < math.radians(48) and e.link_faces[0].material_index == e.link_faces[1].material_index
    vol = sum((lambda L: sum(L))([f_.calc_center_median().dot(f_.normal) * f_.calc_area() for f_ in bm.faces]) for _ in (0,)) / 3; bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(nom, me); o.location = ((k % 6) * 5, (k // 6) * 5, 0); k += 1; SC.collection.objects.link(o); OB[nom] = o; print(f"{nom:16s} {sum(len(q) - 2 for q in f.f):5d} triangles   volume {vol:+.4f}")
bpy.context.view_layer.update(); bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in OB.values()]; bpy.context.view_layer.objects.active = OB["maillon"]
# plus de place dans l'image pour ce que l'on regarde de près
GRAND = {"nuancier": .5, "maillon": 1.5, "cloche": 1.5, "lampe_corps": 1.45, "lampe_volet": 1.45, "feu_lance": 1.35, "mord_machoire": 1.25, "mord_palette": 1.2, "ratelier": .80, "mord_bati": .80, "feu_dalle": .8, "feu_charbon": 1.2}
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode="OBJECT")
for n, g in GRAND.items(): u = OB[n].data.uv_layers[0].data; a = [0.0] * (len(u) * 2); u.foreach_get("uv", a); u.foreach_set("uv", [x * g for x in a])
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=0.0032); bpy.ops.object.mode_set(mode="OBJECT")
SC.render.engine = "CYCLES"; SC.cycles.device = "CPU"; SC.cycles.samples = int(os.environ.get("RAYONS", 24)); SC.render.bake.margin = 6; SC.render.bake.use_clear = True; SC.world = bpy.data.worlds.new("m")
def cuire(quoi):
    t = time.time(); im = bpy.data.images.new(quoi, COTE, COTE, alpha=False, float_buffer=True); im.colorspace_settings.name = "Non-Color"
    for m, d in MAT.values():
        d["im"].image = im; K = d["K"]
        if quoi == "relief": K.new(d["pr"].outputs[0], d["so"].inputs[0])
        else: K.new(d["c" if quoi == "couleur" else "g"], d["em"].inputs[0]); K.new(d["em"].outputs[0], d["so"].inputs[0])
    bpy.ops.object.bake(type="NORMAL" if quoi == "relief" else "EMIT"); im.filepath_raw = os.path.join(OU, quoi + ".exr"); im.file_format = "OPEN_EXR"; im.save()
    import numpy as np; from PIL import Image; a = np.empty(COTE * COTE * 4, np.float32); im.pixels.foreach_get(a); a = np.clip(a.reshape(COTE, COTE, 4)[::-1, :, :3], 0, 1)
    if quoi == "couleur": a = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
    Image.fromarray((a * 255 + .5).astype("uint8")).save(os.path.join(OU, quoi + ".png")); print(quoi, round(time.time() - t, 1), "s")
if not os.environ.get("SANS_CUISSON"): [cuire(q) for q in ("couleur", "eclat", "relief")]

# ------------------------------------------------------------------ les pièces : ce qui bouge d'un bloc, fait d'un ou plusieurs éléments
T_ = lambda x=0, y=0, z=0: Matrix.Translation(BL((x, y, z))); RX_ = lambda a: Matrix.Rotation(a, 4, "X"); RY_ = lambda a: Matrix.Rotation(a, 4, "Z"); RZ_ = lambda a: Matrix.Rotation(-a, 4, "Y"); I4 = Matrix.Identity(4)
def chaine(n, pas, creux=0.0): return [("maillon", T_(pas * (i + .5), -creux * (1 - (2 * (i + .5) / n - 1) ** 2), 0) @ RX_(math.pi / 2 * (i % 2) + .35)) for i in range(n)]
RC = random.Random(4); BRAS = [("feu_lit", I4)] + [("feu_charbon", T_(math.cos(i * 2.4) * (.10 + .040 * i), .49 - .008 * i + RC.uniform(-.01, .02), math.sin(i * 2.4) * (.10 + .040 * i)) @ RY_(RC.uniform(0, 6)) @ RX_(RC.uniform(0, 6)) @ Matrix.Scale(RC.uniform(.85, 1.35), 4)) for i in range(14)]
PIECES = {
    "lampe_pied": [("lampe_pied", I4)], "lampe_corps": [("lampe_corps", I4)], "lampe_volet": [("lampe_volet", I4)], "lampe_chaine": chaine(6, .165, .045),
    "mord_bati": [("mord_bati", I4)], "mord_palette": [("mord_palette", I4)], "mord_machoire": [("mord_machoire", I4)], "mord_ressort": [("mord_ressort", I4)], "mord_piquet": [("mord_piquet", I4)], "mord_chaine": chaine(4, .165, .05), "cloche": [("cloche", I4)],
    "feu_vasque": [("feu_vasque", I4)] + [("feu_dalle", T_(math.cos(a) * .98, -.02, math.sin(a) * .98) @ RY_(a * 3)) for a in [(k * 2 + 1) / 8 * P2 for k in range(4)]], "feu_braises": BRAS, "feu_lance": [("feu_lance", I4)], "feu_lien": [("feu_lien", I4)], "ratelier": [("ratelier", I4)],
}
F_ = []; u = OB["nuancier"].data.uv_layers[0].data; UVT = {m: tuple(sum(u[k * 4 + i].uv[j] for i in range(4)) / 4 for j in (0, 1)) for k, m in enumerate(TEINTES)}
import json; json.dump({m: [round(min(u[k * 4 + i].uv[0] for i in range(4)), 5), round(1 - max(u[k * 4 + i].uv[1] for i in range(4)), 5), round(max(u[k * 4 + i].uv[0] for i in range(4)), 5), round(1 - min(u[k * 4 + i].uv[1] for i in range(4)), 5)] for k, m in enumerate(TEINTES)}, open(os.path.join(OU, "nuancier.json"), "w"))
for nom, L in PIECES.items():
    bm = bmesh.new()
    for e, M in L: a = bmesh.new(); a.from_mesh(OB[e].data); a.transform(M); t = bpy.data.meshes.new("t"); a.to_mesh(t); a.free(); bm.from_mesh(t)
    bmesh.ops.triangulate(bm, faces=bm.faces); me = bpy.data.meshes.new("p_" + nom); bm.to_mesh(me); bm.free(); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0; o = bpy.data.objects.new("p_" + nom, me); SC.collection.objects.link(o); F_.append(o); print("pièce", nom, len(me.polygons))
for nom, f in LOIN.items():
    me = bpy.data.meshes.new("l_" + nom); me.from_pydata([BL(v) for v in f.v], [], f.f); uv = me.uv_layers.new(name="UVMap"); ch = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    for p, m in zip(me.polygons, f.m):
        p.use_smooth = m not in ("fer", "brule") or nom in ("cloche",)
        for i in p.loop_indices: uv.data[i].uv = UVT[m]; ch.data[i].color = (f.h[me.loops[i].vertex_index], float(m == "verre"), float(m == "braise"), 1)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0; o = bpy.data.objects.new("l_" + nom, me); SC.collection.objects.link(o); F_.append(o); print("de loin", nom, len(me.polygons))
bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in F_]
bpy.ops.export_scene.gltf(filepath=os.path.join(OU, "pieges.glb"), use_selection=True, export_format="GLB", export_materials="NONE", export_normals=True, export_texcoords=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True, export_animations=False); print("fini")
