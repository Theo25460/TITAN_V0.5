"""Un corps MakeHuman (CC0), son squelette, et une posture donnée par des directions réelles (capture de mouvement ou points d'appui).
Repère : Z en haut, le corps regarde vers -Y, sa gauche est vers +X. Unités : mètres."""
import gzip, json, math, os
import numpy as np

MH = os.environ.get("MPFB2_DATA", "").rstrip("/") + "/"
X, Y, Z = np.eye(3)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) + 1e-12)


def rot(axe, deg):
    a = unit(axe); t = math.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K


def vers(a, b):
    """La plus petite rotation qui amène a sur b."""
    a, b = unit(a), unit(b); c = float(a @ b)
    if c > 1 - 1e-9: return np.eye(3)
    if c < -1 + 1e-9: return rot(np.cross(a, X if abs(a[0]) < .9 else Y), 180)
    return rot(np.cross(a, b), math.degrees(math.acos(c)))


def log3(R):
    t = math.acos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if t < 1e-8: return np.zeros(3)
    if t > math.pi - 1e-4:
        w, v = np.linalg.eigh((R + R.T) / 2); return v[:, -1] * t
    return t / (2 * math.sin(t)) * np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])


def part(R, k):
    """Une fraction k de la rotation R."""
    w = log3(R); n = np.linalg.norm(w)
    return np.eye(3) if n < 1e-9 else rot(w, math.degrees(n) * k)


def repere(d, n):
    d = unit(d); n = unit(n - (n @ d) * d)
    return np.c_[d, n, np.cross(d, n)]


def charger(age="young", sexe="female", muscle=.5, poids=.5, origines=None, vieux=0., taille=.5, plus=(), ages=None, ech=1.):
    """muscle, poids, taille : de 0 à 1, 0,5 au milieu. vieux : part des formes âgées. origines : {"african": .5, …}. plus : autres cibles. ages : un autre partage que jeune et âgé, par exemple {"baby": .3, "child": .7}. ech : un enfant se coud à la taille d'un adulte, puis reprend la sienne."""
    V = []; F = []; G = []; UV = []; FT = []; grp = {}; g = ""
    for l in open(MH + "3dobjs/base.obj"):
        if l[:2] == "v ": V.append([float(x) for x in l.split()[1:4]])
        elif l[:3] == "vt ": UV.append([float(x) for x in l.split()[1:3]])
        elif l[:2] == "g ": g = l.split()[1]
        elif l[:2] == "f ":
            q = [t.split("/") for t in l.split()[1:]]; f = [int(t[0]) - 1 for t in q]
            F.append(f); FT.append([int(t[1]) - 1 for t in q]); G.append(g); grp.setdefault(g, set()).update(f)
    V = np.array(V)

    def pose_cible(nom, w):
        p = f"{MH}targets/{nom}.target.gz"
        if w < 1e-4 or not os.path.exists(p): return w < 1e-4
        for l in gzip.open(p, "rt"):
            if l[0] == "#" or not l.strip(): continue
            i, x, y, z = l.split(); V[int(i)] += w * np.array([float(x), float(y), float(z)])
        return True
    o = origines or {"caucasian": 1.}; t = sum(o.values())
    ages = ages or {"young": 1 - vieux, "old": vieux}
    def trio(v, noms): return {noms[0]: max(0, 1 - 2 * v), noms[1]: 1 - abs(2 * v - 1), noms[2]: max(0, 2 * v - 1)}
    M = trio(muscle, ("minmuscle", "averagemuscle", "maxmuscle")); P = trio(poids, ("minweight", "averageweight", "maxweight"))
    for a, wa in ages.items():
        for k, w in o.items(): pose_cible(f"macrodetails/{k}-{sexe}-{a}", w / t * wa)
        for m, wm in M.items():
            for p, wp in P.items():
                pose_cible(f"macrodetails/universal-{sexe}-{a}-{m}-{p}", wa * wm * wp)
                h = 2 * taille - 1; pose_cible(f"macrodetails/height/{sexe}-{a}-{m}-{p}-{'max' if h > 0 else 'min'}height", wa * wm * wp * abs(h))
                pose_cible(f"macrodetails/proportions/{sexe}-{a}-{m}-{p}-idealproportions", wa * wm * wp * .5)
    for nom, w in plus:
        if not pose_cible(nom, w): raise SystemExit("cible absente : " + nom)
    V = np.c_[V[:, 0], -V[:, 2], V[:, 1]] * .1 * ech
    V[:, 2] -= V[list(grp["body"]), 2].min()
    return Corps(V, F, G, {k: np.array(sorted(v)) for k, v in grp.items()}, np.array(UV), FT)


class Corps:
    def __init__(s, V, F, G, grp, UV, FT):
        s.V, s.F, s.G, s.grp, s.UV, s.FT = V, F, G, grp, UV, FT
        r = json.load(open(MH + "rigs/standard/rig.default.json")); s.par = {k: b["parent"] for k, b in r.items()}
        def pt(b): return V[grp[b["cube_name"]]].mean(0) if b.get("cube_name") in grp else (V[b["vertex_index"]] if b.get("strategy") == "VERTEX" else V[b["vertex_indices"]].mean(0) if b.get("vertex_indices") else np.array(b["default_position"]))
        s.tete = {k: pt(b["head"]) for k, b in r.items()}; s.bout = {k: pt(b["tail"]) for k, b in r.items()}
        s.poids = json.load(open(MH + "rigs/standard/weights.default.json"))["weights"]
        s.os = []
        def desc(k):
            s.os.append(k); [desc(e) for e in r if s.par[e] == k]
        [desc(k) for k in r if not s.par[k]]
        s.H = V[grp["body"], 2].max()
        N = np.zeros_like(V)
        for f in F:
            n = np.cross(V[f[1]] - V[f[0]], V[f[-1]] - V[f[0]]); N[f] += n
        s.N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

    def dir(s, a, b=None): return unit((s.tete[b] if b else s.bout[a]) - s.tete[a])

    def poser(s, p):
        """p : bassin, thorax, tete (rotations), dos (les cinq rotations du bas en haut, sinon réparties), puis par côté c = L ou R : bras.c, avant.c (directions) ou main_vers.c (point) et coude.c (vers où pointe le coude) ;
        paume.c = (direction des doigts, normale de la paume) ; cuisse.c, jambe.c ou pied_vers.c et genou.c ; pied.c = (vers les orteils, dessus du pied) ;
        orteils.c (degrés vers le haut) ; bouche (degrés d'ouverture) ; doigts.c = ((mcp, ipp, ipd) pour chaque doigt, pouce d'abord) ; ecart.c ; pouce.c (degrés vers l'index). origine : place du bassin."""
        L = {}  # rotation globale de chaque os
        T = {}  # place de sa tête
        def place(k):
            q = s.par[k]
            return T[q] + L[q] @ (s.tete[k] - s.tete[q]) if q else s.tete[k] + np.asarray(p.get("origine", (0, 0, 0)), float)
        def met(k, R): T[k] = place(k); L[k] = R
        Rb, Rt = p.get("bassin", np.eye(3)), p.get("thorax", np.eye(3)); Rh = p.get("tete", Rt)
        met("root", Rb)
        dos = ["spine05", "spine04", "spine03", "spine02", "spine01"]
        for i, k in enumerate(dos): met(k, p["dos"][i] if "dos" in p else Rb @ part(Rb.T @ Rt, [.12, .34, .60, .84, 1][i]))
        for i, k in enumerate(["neck01", "neck02", "neck03", "head"]): met(k, Rt @ part(Rt.T @ Rh, [.25, .5, .78, 1][i]))
        for c in "LR":
            sg = 1 if c == "L" else -1
            met(f"pelvis.{c}", Rb)
            # --- jambe
            cu, ti, pi = f"upperleg01.{c}", f"lowerleg01.{c}", f"foot.{c}"
            hanche = place(cu); l1 = np.linalg.norm(s.tete[ti] - s.tete[cu]); l2 = np.linalg.norm(s.tete[pi] - s.tete[ti])
            genou = np.asarray(p.get(f"genou.{c}", Rb @ -Y), float)
            if f"pied_vers.{c}" in p:
                d1, d2 = s.ik(hanche, p[f"pied_vers.{c}"], l1, l2, genou)
            else:
                d1 = unit(p.get(f"cuisse.{c}", Rb @ s.dir(cu, ti))); d2 = unit(p.get(f"jambe.{c}", d1))
            n = np.cross(d1, d2) if np.linalg.norm(np.cross(d1, d2)) > .08 else np.cross(genou, d1) * -1
            n = unit(n); n = n if n @ (np.cross(genou, d1)) <= 0 or f"genou.{c}" not in p else -n
            r1, r2 = s.dir(cu, ti), s.dir(ti, pi); n0 = np.cross(r1, r2) if np.linalg.norm(np.cross(r1, r2)) > .02 else X
            n0 = unit(n0 if n0 @ X > 0 else -n0); n = n if (Rb @ X) @ n > 0 else -n
            Rc = repere(d1, n) @ repere(r1, n0).T; Rs = vers(Rb @ r1, d1) @ Rb
            met(cu, Rs @ part(Rs.T @ Rc, .45)); met(f"upperleg02.{c}", Rc)
            Rj = repere(d2, n) @ repere(r2, n0).T
            fd, fu = p.get(f"pied.{c}", (Rj @ -Y, Rj @ Z)); f0 = unit((s.bout[pi] - s.tete[pi]) * [1, 1, 0]); Rf = repere(fd, np.asarray(fu, float)) @ repere(f0, Z).T
            Rjs = vers(Rj @ Z, Rf @ Z); tw = part(Rj.T @ (Rjs.T @ Rf), .5)
            met(ti, Rj); met(f"lowerleg02.{c}", Rj @ part(tw, 1) if np.linalg.norm(log3(tw)) < .5 else Rj); met(pi, Rf)
            ax = Rf @ np.cross(f0, Z)
            for t in range(1, 6):
                for q in range(1, 4 if t > 1 else 3):
                    k = f"toe{t}-{q}.{c}"; met(k, rot(ax, p.get(f"orteils.{c}", 0) * (1 if q == 1 else .6)) @ Rf)
            # --- bras
            br, av, po = f"upperarm01.{c}", f"lowerarm01.{c}", f"wrist.{c}"
            l1 = np.linalg.norm(s.tete[av] - s.tete[br]); l2 = np.linalg.norm(s.tete[po] - s.tete[av]); r1, r2 = s.dir(br, av), s.dir(av, po)
            cl, sh = f"clavicle.{c}", f"shoulder01.{c}"
            def epaule(d):
                R = vers(Rt @ unit([sg * .35, -.05, -.94]), d); w = log3(R); a = math.degrees(np.linalg.norm(w)); k = p.get(f"omoplate.{c}", 1.) * np.interp(a, [0, 35, 90, 170], [0, 3, 14, 34])
                Rk = rot(w, k) @ Rt if a > 1 else Rt
                met(cl, Rk); met(sh, rot(w, k * .25) @ Rk if a > 1 else Rk)
            coude = np.asarray(p.get(f"coude.{c}", Rt @ (Y - .3 * Z)), float)
            if f"main_vers.{c}" in p:
                epaule(np.asarray(p[f"main_vers.{c}"], float) - (T["spine01"] + L["spine01"] @ (s.tete[br] - s.tete["spine01"])))
                for _ in range(3): d1, d2 = s.ik(place(br), p[f"main_vers.{c}"], l1, l2, coude); epaule(d1)
                d1, d2 = s.ik(place(br), p[f"main_vers.{c}"], l1, l2, coude)
            else:
                d1 = unit(p.get(f"bras.{c}", Rt @ r1)); d2 = unit(p.get(f"avant.{c}", d1)); epaule(d1)
            n = np.cross(d1, d2); n = np.cross(d1, -coude) if np.linalg.norm(n) < .12 else n
            n0 = np.cross(r1, r2); n0 = np.cross(r1, -Y) if np.linalg.norm(n0) < .02 else n0; n, n0 = unit(n), unit(n0)
            Rc = repere(d1, n) @ repere(r1, n0).T; Rs = vers(L[sh] @ r1, d1) @ L[sh]
            met(br, Rs @ part(Rs.T @ Rc, .4)); met(f"upperarm02.{c}", Rc)
            Ra = repere(d2, n) @ repere(r2, n0).T
            m2, m5, m3 = s.tete[f"finger2-1.{c}"], s.tete[f"finger5-1.{c}"], s.tete[f"finger3-1.{c}"]; h0 = unit(m3 - s.tete[po]); pal0 = unit(np.cross(m2 - m5, h0) * -sg)
            s.paume0 = pal0
            if f"paume.{c}" in p:
                hd, hn = p[f"paume.{c}"]; Rm = repere(hd, np.asarray(hn, float)) @ repere(h0, pal0).T
            else: Rm = Ra
            swing = vers(Ra @ h0, Rm @ h0); tw = Ra.T @ (swing.T @ Rm)
            met(av, Ra @ part(tw, .22)); met(f"lowerarm02.{c}", Ra @ part(tw, .68)); met(po, Rm)
            dg = p.get(f"doigts.{c}", ((12, 8, 8),) + ((14, 18, 10),) * 4); ec = p.get(f"ecart.{c}", 0)
            for i in range(1, 5): met(f"metacarpal{i}.{c}", Rm)
            for d in range(1, 6):
                a = dg[d - 1]; dd = unit(s.tete[f"finger{d}-2.{c}"] - s.tete[f"finger{d}-1.{c}"])
                ch = unit(np.cross(pal0, dd)) * -1 if d > 1 else unit(np.cross(unit(m5 - m2) * .8 + pal0 * .6, dd)) * -1
                R = Rm @ rot(pal0, sg * ec * (d - 3.2)) if d > 1 else Rm @ rot(pal0, -sg * p.get(f"pouce.{c}", 0)); cum = 0
                for q in range(1, 4):
                    k = f"finger{d}-{q}.{c}"; cum += a[q - 1]; met(k, R @ rot(ch, cum))
        if "bouche" in p: met("jaw", L["head"] @ rot(X, p["bouche"]))
        for k in s.os:
            if k not in L: met(k, L[s.par[k]])
        s.L, s.T = L, T
        return s

    @staticmethod
    def ik(a, b, l1, l2, pole):
        v = np.asarray(b, float) - a; d = min(np.linalg.norm(v), (l1 + l2) * .9985); u = unit(v); w = unit(pole - (pole @ u) * u); c = np.clip((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)
        g = a + u * l1 * c + w * l1 * math.sqrt(1 - c * c); return unit(g - a), unit(a + u * d - g)

    def point(s, k, q=None):
        """Où se trouve, dans la posture, un point q du corps au repos porté par l'os k (sa tête par défaut)."""
        return s.T[k] + s.L[k] @ ((s.tete[k] if q is None else np.asarray(q)) - s.tete[k])

    def peau(s, V=None):
        """Les sommets posés, par mélange linéaire : sert aux contrôles et aux appuis."""
        V = s.V if V is None else V; A = np.zeros((len(s.V), 3)); W = np.zeros(len(s.V))
        for k in s.os:
            q = s.poids.get(k)
            if not q: continue
            i = np.array([a for a, _ in q]); w = np.array([b for _, b in q]); A[i] += w[:, None] * (s.T[k] + (V[i] - s.tete[k]) @ s.L[k].T); W[i] += w
        ok = W > .01; A[ok] /= W[ok, None]; A[~ok] = V[~ok]; return A
