"""Les gestes du renard autres qu'assis et debout : couché en rond, au trot, étiré, à l'affût, en plein bond, un bâton dans la gueule.
Chaque geste rend, comme dans renard.py, le champ du corps, la place de la tête, les pieds et le dessin du jabot."""
from formes import *
from membres import patte, queue

# par geste : où regarde la caméra, son recul, de combien l'animal se tourne, et de combien sa tête revient vers nous (degrés)
VUES = dict(assis=((0, 0, .28), 2.35, 26, 0), attend=((0, 0, .15), 1.75, 12, 0), petit=((0, 0, .21), 1.75, 26, 0), debout=((0, .12, .26), 3.0, 28, 0), couche=((0, .02, .15), 2.05, 8, 0), trotte=((0, .12, .27), 3.05, 46, 22), etire=((0, .06, .28), 3.0, 50, 24),
            guette=((0, .12, .21), 2.9, 34, 10), bondit=((0, .06, .34), 3.2, 50, 16), porte=((0, .12, .27), 3.0, 34, 20))


def bati(a, hanche, epaule, tete, arque=0.0, penche=0.0):
    """Le tronc, le cou et la gorge entre deux points (y, z) : le bassin et le poitrail. tete : sa place ; penche : elle regarde plus bas (degrés).
    Rend le champ, la place de la tête et la fonction qui traduit un point du renard debout dans ce tronc-là."""
    p, g = a['pelage'], a['corps']
    H, E = np.array(hanche, float), np.array(epaule, float)
    fw = (E - H) / np.linalg.norm(E - H)
    n = np.array([fw[1], -fw[0]])

    def pt(y, z, x=0):
        s = (.215 - y) / .275
        q = H + (E - H) * s + n * (z + arque * 4 * max(0, s * (1 - s)))
        return (x, *q)
    R = Matrix.Rotation(math.atan2(-fw[1], -fw[0]), 3, 'X')
    vers = lambda *v: tuple(R @ Vector(v))
    f = Champ()
    f.oeuf(pt(.215, .004), (.060 * g, .086, .066), k=.05, poil=.032 * p, teinte='dos', sens=vers(0, .75, -.65), rot=R)
    f.oeuf(pt(.110, .008), (.058 * g, .105, .060 * g), k=.06, poil=.032 * p, teinte='flanc', sens=vers(0, .85, -.5), rot=R)
    f.oeuf(pt(-.030, -.002), (.062 * g, .110, .078 * g), k=.06, poil=.032 * p, teinte='flanc', sens=vers(0, .85, -.5), rot=R)
    dos = [pt(y, z) for y, z in ((-.110, .050), (-.010, .046), (.090, .042), (.190, .036))]
    for u, v in zip(dos, dos[1:]):
        f.cone(u, v, .036, .036, k=.05, poil=.034 * p, teinte='dos', sens=vers(0, 1, -.15))
    f.cone(pt(-.134, .005), pt(-.070, -.046), .040 * g, .038 * g, k=.05, poil=.034 * p, teinte='clair', sens=vers(0, .35, -.9))
    f.cone(pt(-.050, -.055), pt(.160, -.030), .030, .026, k=.04, poil=.020 * p, teinte='clair', sens=vers(0, 1, -.3))
    t = np.array([0, *tete], float)
    c = t + [0, .032, -.033]                                              # le cou monte jusque sous la nuque
    b = np.array(pt(-.130, .050))
    d = norme(b - c)
    f.cone(tuple(c), tuple(b), .050, .062 * g, k=.045, poil=.034 * p, teinte='roux', sens=tuple(norme(d + [0, .1, -.5])))
    f.cone(tuple(c + [0, -.018, -.024]), pt(-.174, .016), .036, .038 * g, k=.035, poil=.040 * p, teinte='clair', sens=tuple(norme(d + [0, -.4, -.7])))
    return f, Matrix.Translation(Vector(t)) @ Matrix.Rotation(math.radians(penche), 4, 'X'), pt


def taille(a):
    """longueur des pattes, grosseur des pieds : le renardeau est court et pataud"""
    return a.get('haut', 1.0) * (.80 if a.get('duvet') else 1), 1.34 if a.get('duvet') else 1.0


def avant(f, a, pt, sg, S, coude, poignet, bas, pied, noir=(False, True, True)):
    """Une patte avant : épaule, coude, poignet, bas du canon et pied, en (y, z)."""
    p, g = a['pelage'], a['corps']
    h, e = taille(a)
    q = 1.3 if e > 1 else 1.0
    f.cone(pt(-.105, .015, sg * .038), (sg * .042, *S), .040 * g, .0225 * q, k=.035, poil=.020 * p, teinte='roux', sens=tuple(norme(np.array([0, S[0] + .105, S[1] - pt(-.105, .015)[2]]))))
    b = (sg * .038, *pied)
    patte(f, [(sg * .042, *S, .0220 * q), (sg * .040, *coude, .0146 * q), (sg * .039, *poignet, .0118 * q), (sg * .038, *bas, .0106 * q)], b, 'roux', noir, e=e)
    return b


def arriere(f, a, pt, sg, genou, creux, jarret, bas, pied, noir=(False, False, True, True), cuisse=(.222, -.050), tourne=.30):
    """Une patte arrière : genou, creux de la jambe, jarret, bas du canon et pied, en (y, z)."""
    p, g = a['pelage'], a['corps']
    h, e = taille(a)
    q = 1.3 if e > 1 else 1.0
    c = np.array(pt(*cuisse, sg * .034))
    f.oeuf(tuple(c), (.031 * g, .060, .088), k=.040, poil=.019 * p, teinte='flanc', sens=(0, .35, -.95), rot=Matrix.Rotation(tourne, 3, 'X'))
    b = (sg * .043, *pied)
    patte(f, [(sg * .042, *genou, .0330), (sg * .043, *creux, .0195 * q), (sg * .043, *jarret, .0112 * q), (sg * .043, *bas, .0106 * q)], b, 'roux', noir[1:], e=e)
    return b


def jabot(z0, z1, y1):
    """le blanc du poitrail, entre deux hauteurs, devant y1"""
    def bavette(P, N, C, T):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        k = np.clip((.034 + bruit(P, 70, 2) * .009 - x) / .010 + .5, 0, 1) * np.clip((-N[:, 1] - .15) / .25, 0, 1) * (z > z0) * (z < z1) * (y < y1)
        return C * (1 - k[:, None]) + np.array(T['clair']) * k[:, None]
    return bavette


def trotte(a):
    """Au trot : deux pattes en diagonale devant, les deux autres poussent, la queue flotte derrière."""
    h, _ = taille(a)
    z = .345 * h
    f, M, pt = bati(a, (.215, z + .002), (-.060, z - .002), (-.290, z + .150), arque=.006, penche=3)
    H = lambda *P: [(y, v * h) for y, v in P]
    pieds = [avant(f, a, pt, 1, *H((-.100, .235), (-.150, .190), (-.214, .132), (-.252, .088), (-.280, .046))),
             avant(f, a, pt, -1, *H((-.086, .235), (-.068, .162), (-.052, .096), (-.022, .046)), (-.030, .006)),
             arriere(f, a, pt, 1, *H((.196, .222), (.262, .170), (.338, .132), (.362, .086)), (.366, .046 * h)),
             arriere(f, a, pt, -1, *H((.150, .226), (.158, .166), (.206, .112), (.186, .062)), (.156, .004))]
    q = a['queue']
    queue(f, [(0, .280, z + .024, .024), (.004, .335, z + .018, .029 * q), (.010, .405, z + .000, .040 * q), (.016, .470, z - .020, .047 * q), (.020, .535, z - .032, .045 * q), (.022, .595, z - .034, .035 * q), (.022, .645, z - .026, .020 * q),
              (.022, .680, z - .016, .008)], .048 * a['pelage'])
    return f, M, pieds, jabot(.20 * h, 9, -.12)


def etire(a):
    """Il s'étire : les coudes au sol, le derrière en l'air, la queue en crosse."""
    h, _ = taille(a)
    f, M, pt = bati(a, (.200, .335 * h), (-.070, .165 * h + .004), (-.262, .225 * h + .012), arque=-.012, penche=-10)
    H = lambda *P: [(y, v * h) for y, v in P]
    pieds = []
    for sg, d in ((1, 0), (-1, .030)):
        pieds.append(avant(f, a, pt, sg, (-.128, .092 * h), (-.150 + d, .034), (-.232 + d, .024), (-.292 + d, .019), (-.322 + d, 0)))
        pieds.append(arriere(f, a, pt, sg, *H((.170 + d, .232), (.196 + d, .170), (.262 + d, .120), (.258 + d, .072)), (.226 + d, 0), cuisse=(.232, -.070), tourne=.10))
    q = a['queue']
    z = .335 * h
    queue(f, [(0, .262, z + .034, .024), (.010, .318, z + .062, .029 * q), (.020, .372, z + .112, .040 * q), (.026, .402, z + .178, .046 * q), (.028, .398, z + .244, .044 * q), (.026, .366, z + .298, .034 * q), (.022, .326, z + .330, .019 * q),
              (.020, .298, z + .344, .008)], .046 * a['pelage'])
    return f, M, pieds, jabot(.06 * h, 9, -.10)


def guette(a):
    """À l'affût : tout bas, une patte levée, la tête droite devant, la queue au ras du sol."""
    h, _ = taille(a)
    f, M, pt = bati(a, (.215, .232 * h), (-.060, .212 * h), (-.292, .272 * h), arque=.004, penche=2)
    H = lambda *P: [(y, v * h) for y, v in P]
    pieds = [avant(f, a, pt, -1, *H((-.096, .142), (-.058, .108), (-.100, .062), (-.106, .034)), (-.122, 0)),
             avant(f, a, pt, 1, *H((-.108, .150), (-.128, .102), (-.192, .112), (-.206, .072)), (-.216, .050 * h)),
             arriere(f, a, pt, 1, *H((.128, .142), (.186, .116), (.272, .092), (.262, .056)), (.226, 0), cuisse=(.205, -.040), tourne=.75),
             arriere(f, a, pt, -1, *H((.172, .150), (.236, .118), (.324, .090), (.312, .054)), (.276, 0), cuisse=(.222, -.040), tourne=.75)]
    q = a['queue']
    z = .232 * h
    queue(f, [(0, .280, z + .020, .024), (.006, .335, z + .000, .029 * q), (.016, .400, z - .042, .040 * q), (.026, .465, z - .086, .046 * q), (.034, .530, .092 + .10 * (h - 1), .044 * q), (.040, .590, .076, .034 * q), (.044, .636, .074, .019 * q),
              (.046, .668, .078, .008)], .046 * a['pelage'])
    return f, M, pieds, jabot(.10 * h, 9, -.13)


def bondit(a):
    """En plein bond : le dos rond, les pattes avant repliées, celles de derrière encore tendues."""
    h, _ = taille(a)
    z = .06 * (h - 1)
    f, M, pt = bati(a, (.180, .345 + z), (-.072, .440 + z), (-.262, .628 + z), arque=.018, penche=12)
    D = lambda *P: [(y, v + z) for y, v in P]
    pieds = [avant(f, a, pt, 1, *D((-.142, .378), (-.206, .356), (-.274, .366), (-.306, .324), (-.322, .286))),
             avant(f, a, pt, -1, *D((-.132, .362), (-.180, .318), (-.246, .306), (-.268, .262), (-.284, .226))),
             arriere(f, a, pt, 1, *D((.196, .258), (.262, .222), (.352, .184), (.392, .138), (.404, .098)), cuisse=(.232, -.055), tourne=.62),
             arriere(f, a, pt, -1, *D((.168, .242), (.226, .196), (.308, .148), (.340, .100), (.348, .060)), cuisse=(.222, -.060), tourne=.55)]
    q = a['queue']
    queue(f, [(0, .236, .336 + z, .024), (.006, .292, .338 + z, .029 * q), (.014, .362, .352 + z, .040 * q), (.020, .428, .378 + z, .047 * q), (.024, .490, .410 + z, .045 * q), (.026, .545, .442 + z, .035 * q), (.026, .588, .466 + z, .020 * q),
              (.026, .616, .482 + z, .008)], .048 * a['pelage'])
    return f, M, pieds, jabot(.33 + z, 9, -.10)


def porte(a):
    """Il rapporte un bâton, fier, la queue haute."""
    h, _ = taille(a)
    z = .335 * h
    f, M, pt = bati(a, (.215, z + .002), (-.060, z - .002), (-.268, z + .172), penche=-3)
    H = lambda *P: [(y, v * h) for y, v in P]
    pieds = [avant(f, a, pt, 1, *H((-.090, .228), (-.096, .150), (-.094, .088), (-.088, .036)), (-.104, 0)),
             avant(f, a, pt, -1, *H((-.092, .228), (-.132, .154), (-.158, .092), (-.166, .038)), (-.186, 0)),
             arriere(f, a, pt, 1, *H((.176, .225), (.206, .168), (.258, .118), (.254, .072)), (.216, 0)),
             arriere(f, a, pt, -1, *H((.196, .225), (.256, .168), (.328, .120), (.328, .072)), (.290, 0))]
    q = a['queue']
    queue(f, [(0, .280, z + .024, .024), (.010, .336, z + .020, .029 * q), (.026, .402, z + .008, .040 * q), (.044, .462, z + .006, .047 * q), (.060, .520, z + .024, .045 * q), (.072, .570, z + .056, .035 * q), (.080, .606, z + .090, .020 * q),
              (.084, .628, z + .114, .008)], .048 * a['pelage'])
    return f, M, pieds, jabot(.20 * h, 9, -.12)


def couche(a):
    """Couché en rond : le dos fait le tour, le museau repose sur la queue, les yeux fermés."""
    p, g = a['pelage'], a['corps']
    f = Champ()
    t = np.linspace(0, 1, 9)
    A = np.radians(np.interp(t, [0, 1], [-22, 206]))                       # du bassin (à droite) au poitrail (à gauche), par l'arrière
    R = .122 * g
    dos = np.stack([R * np.cos(A) * 1.10, .045 + R * np.sin(A) * .96, np.interp(t, [0, .3, .7, 1], [.082, .092, .090, .082]) * g], 1)
    ep = np.interp(t, [0, .2, .5, .8, 1], [.074, .070, .064, .068, .066]) * g
    for i in range(8):
        s = dos[i] - dos[i + 1]
        f.cone(tuple(dos[i]), tuple(dos[i + 1]), ep[i], ep[i + 1], k=.05, poil=.034 * p, teinte='dos' if i % 8 < 7 else 'flanc', sens=tuple(norme(s + [0, 0, -.045])))
    # la cuisse, ronde, et le pied glissé sous la queue
    f.oeuf((R * 1.02, -.022, .066 * g), (.052 * g, .066, .062 * g), k=.035, poil=.024 * p, teinte='flanc', sens=(-.25, -.6, -.7), rot=Matrix.Rotation(.35, 3, 'Z'))
    # l'épaule, puis le cou qui revient vers le centre
    f.oeuf((-R * 1.04, -.014, .072 * g), (.050 * g, .060, .060 * g), k=.04, poil=.028 * p, teinte='roux', sens=(.2, -.5, -.8))
    tm = a['tete']
    u = min(1, max(0, .66 + .9 * (p - 1) + .8 * (tm - 1.24)))             # plus il a de poil ou de tête, plus il la pose haut et droite : on lui voit le museau
    tx, ty, tz = -.034 + .010 * u, -.112 - .016 * u, .132 + .02 * (tm - 1.1) + .016 * u
    f.cone((-R * .98, -.030, .092 * g), (tx - .022, ty + .040, tz - .020), .056 * g, .050, k=.04, poil=.034 * p, teinte='roux', sens=(-.5, .5, -.6))
    f.cone((-R * .90, -.066, .062), (tx - .010, ty + .010, .076), .040 * g, .036, k=.035, poil=.036 * p, teinte='clair', sens=(.4, -.5, -.6))
    q = a['queue']
    pts = [(R * 1.12, -.050, .050, .026), (R * 1.12, -.108, .042, .034 * q), (R * .84, -.156, .038, .038 * q), (R * .40, -.184, .036, .039 * q), (-R * .10, -.194, .035, .038 * q), (-R * .58, -.184, .034, .032 * q), (-R * .94, -.152, .032, .021 * q),
           (-R * 1.12, -.120, .030, .009)]
    queue(f, pts, .036 * p)
    M = Matrix.Translation(Vector((tx, ty, tz))) @ Matrix.Rotation(math.radians(34 - 12 * u), 4, 'Z') @ Matrix.Rotation(math.radians(12 - 14 * u), 4, 'X') @ Matrix.Rotation(math.radians(-6), 4, 'Y')
    return f, M, [], lambda P, N, C, T: C


def baton(a, M):
    """Un bout de bois sec, écorcé par endroits, tenu en travers des mâchoires."""
    from animaux import ruissele
    m = mat('ecorce', (.200, .145, .095), .9, bump=1, scale=90, var=.45)
    y, z = -.030 - a['museau'] * .52, -.0350
    k = .9 / a['tete'] ** .35
    P = [(-.150, y + .016, z - .012), (-.092, y + .004, z - .004), (-.040, y, z), (.004, y, z), (.050, y - .002, z + .001), (.108, y + .006, z + .006), (.172, y + .002, z + .002)]
    ruissele([tuple(M @ Vector((x * k, v, w))) for x, v, w in P], .0082 * a['tete'] * k, .0062 * a['tete'] * k, m, 5)
    ruissele([tuple(M @ Vector((x * k, v, w))) for x, v, w in ((-.092, y + .004, z - .004), (-.118, y - .008, z + .018), (-.130, y - .014, z + .046))], .0044 * a['tete'] * k, .0022 * a['tete'] * k, m, 7)


GESTES = dict(couche=couche, trotte=trotte, etire=etire, guette=guette, bondit=bondit, porte=porte)
