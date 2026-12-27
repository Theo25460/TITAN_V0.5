"""Le cycliste, mains sur les cocottes, assis, en plein effort. Le vélo ne bouge pas : c'est le corps qui se règle dessus, comme chez un vélociste.
Angles de référence : Holliday et Swart, Sports Medicine and Health Science, 2021, 50 cyclistes entraînés (genou fléchi de 36° ± 7 en bas, coude 19° ± 8, épaule 112° ± 7)."""
import os, sys, math
import numpy as np, bpy
from mathutils import Vector
from corps import *; from atelier import *; from tenues import *
import velo as V_

ANGLE = 192.  # la manivelle droite : 0 en haut, 90 devant. La jambe proche vient de finir sa poussée, l'autre genou est en haut : les deux jambes se lisent
SELLE_HAUT = .755
TAILLE, BRAS = .585, .8


def geste(c, angle=ANGLE, selle=SELLE_HAUT, bassin=29.5, thorax=50, tete=5, descend=.012, vers_ar=.023, protrac=1.6):
    """bassin, thorax, tete : degrés vers l'avant depuis la station debout."""
    p = {"bassin": rot(X, bassin), "thorax": rot(Y, -1.0) @ rot(X, thorax), "tete": rot(Z, -3) @ rot(X, tete)}
    ps = V_.BB + V_.TIGE * selle; ped = V_.pedalier(angle); ref = c.tete["root"]
    # la hanche au-dessus de l'assise ; le bassin tourne autour d'elle
    ha = (c.tete["upperleg01.L"] + c.tete["upperleg01.R"]) / 2; but = np.array([0, ps[1] + vers_ar, ps[2] + .092 - descend]); p["origine"] = but - (ref + p["bassin"] @ (ha - ref))
    for k, sg in (("L", 1), ("R", -1)):
        a = angle if k == "R" else angle + 180
        # le pied : pointe vers le bas de 12° en haut du tour à 22° dans la remontée ; la cale est sous l'avant du pied
        pique = 16 - 7 * math.cos(math.radians(a - 100)); fd = unit([sg * .07, -math.cos(math.radians(pique)), -math.sin(math.radians(pique))]); up = unit(Z - (Z @ fd) * fd); p[f"pied.{k}"] = (fd, up); p[f"orteils.{k}"] = 0
        pi = c.tete[f"foot.{k}"]; f0 = unit((c.bout[f"foot.{k}"] - pi) * [1, 1, 0]); Rf = repere(fd, up) @ repere(f0, Z).T; b1, b5 = c.tete[f"toe1-1.{k}"], c.tete[f"toe5-1.{k}"]; cale = (b1 * .6 + b5 * .4) * [1, 1, 0] - f0 * .004  # cale entre la tête du premier et du cinquième métatarsien
        p[f"pied_vers.{k}"] = ped[k] + up * .024 - Rf @ (cale - pi); p[f"genou.{k}"] = (sg * .02, -1, .35); p[f"_Rf{k}"] = Rf
        # la main : la fourche du pouce sur la cocotte, la paume sur le flanc extérieur, deux doigts sur le levier
        n = unit([-sg * .80, .06, -.60]); d = unit([-sg * .13, -.955, -.27]); d = unit(d - (d @ n) * n); g = V_.guidon((.2105, .094, .004), sg); p[f"paume.{k}"] = (d, n); p[f"main_vers.{k}"] = g - n * .033 - d * .066 + [0, 0, .006]; p[f"coude.{k}"] = (sg * .42, .25, -1)
        p[f"doigts.{k}"] = ((18, 14, 18), (30, 44, 20), (36, 46, 22), (48, 58, 30), (54, 60, 30)); p[f"ecart.{k}"] = -2; p[f"omoplate.{k}"] = protrac
    c.poser(p); return p


def mesures(c, p):
    """Les angles tels que les études les mesurent."""
    a = lambda u, v: math.degrees(math.acos(np.clip(unit(u) @ unit(v), -1, 1))); T = c.T; r = {}
    ep = (T["upperarm01.L"] + T["upperarm01.R"]) / 2; ha = (T["upperleg01.L"] + T["upperleg01.R"]) / 2; b = ep - ha; r["buste/horizontale"] = math.degrees(math.atan2(b[2], -b[1]))
    for k in "RL":
        r["genou " + k] = a(T[f"lowerleg01.{k}"] - T[f"upperleg01.{k}"], T[f"foot.{k}"] - T[f"lowerleg01.{k}"]); r["coude " + k] = a(T[f"lowerarm01.{k}"] - T[f"upperarm01.{k}"], T[f"wrist.{k}"] - T[f"lowerarm01.{k}"]); r["épaule " + k] = a(-b, T[f"lowerarm01.{k}"] - T[f"upperarm01.{k}"]); r["cheville " + k] = a(T[f"lowerleg01.{k}"] - T[f"foot.{k}"], p[f"pied.{k}"][0]); r["écart pied " + k] = 1000 * np.linalg.norm(T[f"foot.{k}"] - p[f"pied_vers.{k}"]); r["écart main " + k] = 1000 * np.linalg.norm(T[f"wrist.{k}"] - p[f"main_vers.{k}"]); r["hanche " + k] = a(b, T[f"lowerleg01.{k}"] - T[f"upperleg01.{k}"])
    return {k: round(v, 1) for k, v in r.items()}


def corps():
    m = [(f"legs/{k}-{n}-muscle-incr", v) for k in "lr" for n, v in (("lowerleg", .60), ("upperleg", .55))]
    m.append(("arms/measure-upperarm-length-incr", BRAS))  # MakeHuman fait le bras court (14,6 % de la taille) ; Drillis et Contini mesurent 18,6 % de l'épaule au coude
    return charger(sexe="male", muscle=.80, poids=.18, taille=TAILLE, origines={"caucasian": .55, "asian": .45}, vieux=.22, plus=m)


def serre(s, nom, plans, mat, ecart=.0012, epais=.0009, garde=None, sub=2):
    """Une pièce qui colle à la peau, comme un cuissard."""
    o = s.coupe(nom, plans, ecart if callable(ecart) else lambda p, n: ecart, mat, sub=sub, garde=garde); return s.moule(o, epais, 1)


def pedale(p, fd, up, sg, M):
    """Une pédale automatique : corps triangulaire sous la semelle, cale rouge entre les deux."""
    R = []; la = np.cross(fd, up) * (1 if np.cross(fd, up)[0] * sg > 0 else -1)
    R.append(V_.fuseau("pedale", [p - fd * .034 - up * .002, p - fd * .020, p + fd * .004, p + fd * .030 + up * .002, p + fd * .038 + up * .004], [.016, .026, .031, .022, .012], [.0045, .0080, .0085, .0060, .0040], M["noir"], lat=la, carre=3.2)); R.append(V_.fuseau("cale", [p - fd * .030 + up * .0105, p + up * .0110, p + fd * .032 + up * .0105], [.014, .030, .020], [.0028], M["cale"], lat=la, carre=3)); return R


def habiller(c, p):
    s = Personne(c, peau((.40, .225, .150), sueur=.50, sang=.05)); r = reperes(c); zc = r["ch"][2]; ha, ge, ep = r["ha"], r["ge"], r["ep"]; zs = ha[2] + (ge[2] - ha[2]) * .70
    petrole = tissu((.018, .150, .190), "maillot", transl=.06, maille=900, rough=.62, bandes=(.62, .60, .54)); noir = tissu((.013, .014, .017), "cuissard", transl=0, maille=1300, rough=.55, bandes=(.030, .033, .038)); bord = tissu((.40, .085, .035), "chaussette", transl=0, maille=900, bandes=(.60, .58, .53))
    cu = serre(s, "cuissard", [((0, 0, r["taille"] + .03), (0, .10, 1)), ((0, 0, zs), (0, 0, -1))], noir, garde=lambda q: abs(q[0]) < ha[0] + .13, ecart=lambda q, n: .0012 + .013 * math.exp(-(q[0] / .030) ** 2) * np.clip((q[1] - .02) / .05, 0, 1) * np.clip((q[2] - ha[2] + .13) / .05, 0, 1) * np.clip((ha[2] + .12 - q[2]) / .05, 0, 1))  # la peau de chamois : le tissu passe droit d'une fesse à l'autre
    t = tee(s, petrole, .66, .018, .0075, raideur=11, pli=.16); so = chaussettes(s, bord, .135, .0010); repos = {o.name: np.array([v.co for v in o.data.vertices]) for o in (t, cu, so)}
    s.simule(vent=((0, 1, .05), 1.4, .25)); s.dessus(t, cu, .003, 4); s.repasse(t, 14); s.repasse(cu, 14); s.repasse(so, 8); coutures(s, t, cu, so, repos, zs, zc); s.glisse(cu, t); s.ourlet(t, .0011); s.ourlet(cu, .0012); s.ourlet(so, .0009); sans_pic(t)
    s.modele(); s.cache(lambda q: q[2] > zc + .010 and (q[2] > ep[2] - .03 or q[2] < zs + .03 or (abs(q[0]) > ep[0] - .02 and (np.array([abs(q[0]), q[1], q[2]]) - ep) @ unit(r["co"] - ep) > .57 * np.linalg.norm(r["co"] - ep))))
    blanc = matiere((.70, .71, .69), "chaussure-route", .38, coat=.25, grain=(700, .3, .0003), var=.05); carbone = matiere((.020, .021, .024), "carbone", .35, coat=.3); fil = matiere((.03, .032, .036), "serrage", .5)
    for k in "LR": s.chaussure(k, blanc, carbone, None, h=(.012, .009), marge=.0045, tige=.074, bout=.008); molette(s, k, fil, carbone)
    s.yeux((.06, .035, .02)); poils = (.016, .011, .008); courts(s, poils, 60000, .010, recul=.0); s.sourcils(poil(poils, "sourcil")); barbe(s, poils, 9000, .0022)
    casque_route(s, c, (.74, .75, .73), matiere((.016, .017, .019), "calotin", .85), matiere((.03, .032, .035), "sangle", .8)); lunettes(s, c, matiere((.030, .020, .016), "verre", .06, coat=1., var=0), matiere((.02, .021, .023), "monture", .4)); return s


def coutures(s, t, cu, so, repos, zs, zc):
    """Ce qui fait un vrai maillot : revers des manches, fermeture, trois poches dans le dos ; bandes au bas du cuissard et des chaussettes."""
    r = reperes(s.c); ep, co = r["ep"], r["co"]; u = unit(co - ep); K = lambda v, l: np.clip(v / l + .5, 0, 1)
    def bande(o, w): a = o.data.attributes.new("bande", "FLOAT", "POINT"); a.data.foreach_set("value", w.astype(np.float32))
    P = repos[t.name]; q = P * [1, 1, 1]; q[:, 0] = np.abs(q[:, 0]); al = (q - ep) @ u / np.linalg.norm(co - ep); bande(t, K(al - .615, .02) * (q[:, 0] > ep[0]))
    bande(cu, K(zs + .045 - repos[cu.name][:, 2], .003)); z = repos[so.name][:, 2]; bande(so, K(z - zc - .105, .003) * K(zc + .119 - z, .003))
    me = t.data; V = np.array([v.co for v in me.vertices]); N = np.array([v.normal for v in me.vertices]); zb = P[P[:, 0] ** 2 < .01][:, 2].min(); x = q[:, 0]; dos = np.clip((P[:, 1] + .045) / .06, 0, 1)
    poche = dos * K(zb + .165 - P[:, 2], .004) * K(P[:, 2] - zb - .012, .02) * K(.128 - x, .035); bombe = .0030 + .0050 * np.maximum(np.sin(np.clip((P[:, 2] - zb) / .165, 0, 1) * np.pi), 0) ** .7 * np.abs(np.cos(np.clip(x / .138, 0, 1) * 1.5 * np.pi)) ** .6
    me.vertices.foreach_set("co", (V + N * (poche * bombe)[:, None]).ravel()); me.update()
    # la fermeture : du col à l'ourlet, sur le devant
    k = np.flatnonzero((x < .012) & (P[:, 1] < 0)); k = k[np.argsort(P[k, 2])]; zz = P[k, 2]; V = np.array([v.co for v in me.vertices]); g = np.linspace(zz.min() + .004, zz.max() - .004, 40); L = np.array([(V[k] * np.exp(-((zz - a) / .008) ** 2)[:, None]).sum(0) / np.exp(-((zz - a) / .008) ** 2).sum() for a in g]); L[:, 0] = np.convolve(np.pad(L[:, 0], 4, "edge"), np.ones(9) / 9, "valid"); T = np.gradient(L, axis=0); nn = np.cross(T, X); nn /= np.linalg.norm(nn, axis=1, keepdims=True); nn *= np.sign((nn * (s.c.L["spine01"] @ -Y)).sum(1))[:, None]
    V_.fuseau("fermeture", L + nn * .0016, [.0032], [.0012], matiere((.022, .024, .027), "fermeture", .5), carre=3)


def sans_pic(o, seuil=.0022, tours=40):
    """Un pli de tissu est arrondi : un point qui dépasse seul de ses voisins (sur le flanc, là où le patron se resserre) rentre dans le rang."""
    me = o.data; V = np.array([v.co for v in me.vertices]); E = np.array([e.vertices[:] for e in me.edges]); n = np.bincount(E.ravel(), minlength=len(V)); F = np.array([k for q in me.polygons for k in q.edge_keys]); u, c = np.unique(F, axis=0, return_counts=True); libre = np.ones(len(V), bool); libre[u[c == 1].ravel()] = False
    for _ in range(tours):
        m = np.zeros_like(V); np.add.at(m, E[:, 0], V[E[:, 1]]); np.add.at(m, E[:, 1], V[E[:, 0]]); m /= n[:, None]; k = np.linalg.norm(V - m, axis=1) > seuil
        for _ in range(2): j = k[E].any(1); k[E[j].ravel()] = True
        k &= libre; V[k] += .6 * (m - V)[k]
    me.vertices.foreach_set("co", V.astype(np.float32).ravel()); me.update()


def assise(cu, selle):
    """Le poids du corps : la fesse, ronde debout, s'aplatit sur la partie large de la selle. Renvoie la surface d'appui, en cm²."""
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromObject(selle, bpy.context.evaluated_depsgraph_get()); me = cu.data; V = np.array([v.co for v in me.vertices]); N = np.array([v.normal for v in me.vertices]); E = np.array([e.vertices[:] for e in me.edges]); d = np.zeros(len(V)); pose = np.zeros(len(V), bool)
    for i in np.flatnonzero((N[:, 2] < .25) & (np.abs(V[:, 0]) < .08)):
        a = t.ray_cast(Vector((V[i, 0], V[i, 1], 1.2)), Vector((0, 0, -1)))[0]
        if a is None: continue
        g = V[i, 2] - a.z; w = np.clip((.017 - g) / .006, 0, 1) * np.clip((g + .034) / .008, 0, 1); d[i] = w * (.0004 - g); pose[i] = w > .9
    n = np.bincount(E.ravel(), minlength=len(V)); q = d.copy()
    for _ in range(14): m = np.zeros(len(V)); np.add.at(m, E[:, 0], q[E[:, 1]]); np.add.at(m, E[:, 1], q[E[:, 0]]); q = np.where(pose, d, m / n)
    V[:, 2] += q; me.vertices.foreach_set("co", V.astype(np.float32).ravel()); me.update(); return round(1e4 * sum(f.area for f in me.polygons if all(pose[k] for k in f.vertices)), 1)


def molette(s, k, fil, corps_):
    """Le serrage d'une chaussure de route : deux molettes sur le dessus, une bride en bas."""
    c = s.c; o = [q for q in bpy.data.objects if q.name.startswith("chaussure") and "semelle" not in q.name and q.type == "MESH"][-1]
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); L = c.L[f"foot.{k}"]; sg = 1 if k == "L" else -1; ch = c.tete[f"foot.{k}"]; b = c.tete[f"toe2-1.{k}"]
    def sur(q):
        h = c.T[f"foot.{k}"] + L @ (np.asarray(q) - ch); d = -(L @ Z); a = t.ray_cast(Vector(h - d * .15), Vector(d)); return np.array(a[0]) if a[0] is not None else h, np.array(a[1]) * (1 if a[1].dot(Vector(d)) < 0 else -1) if a[1] is not None else -d
    for u in (.34, .62):
        m = ch + (b - ch) * u; q, n = sur([m[0] + sg * .016, m[1], 0]); bpy.ops.mesh.primitive_cylinder_add(radius=.0105, depth=.008, location=q + n * .0045, vertices=40); d = bpy.context.object; d.name = "molette"; d.rotation_mode = "QUATERNION"; d.rotation_quaternion = Vector(n).to_track_quat("Z", "Y"); w = d.modifiers.new("b", "BEVEL"); w.width = .0018; w.segments = 3; d.data.materials.append(corps_)
        for e in (-.006, .006): tube("cable", [sur([m[0] + x, m[1] + e * (1 + abs(x) * 20) - .004, 0])[0] + L @ Z * .0022 for x in np.linspace(-.026, .026, 9)], .0008, fil, res=2)
    m = ch + (b - ch) * .92; A = [[sur([m[0] + x, m[1] + e, 0])[0] + L @ Z * .0022 for x in np.linspace(-.036, .036, 13)] for e in (-.007, 0, .007)]; q = loft("bride", A, corps_, ferme=False); w = q.modifiers.new("ep", "SOLIDIFY"); w.thickness = .0016; subdiv(q, 1)


def modele():
    bpy.ops.wm.read_factory_settings(use_empty=True); c = corps(); p = geste(c); print("angles", mesures(c, p)); s = habiller(c, p); gens = {o.name for o in bpy.data.objects}
    M = {"cale": matiere((.45, .05, .03), "cale", .6)}; R, K = V_.velo(M, SELLE_HAUT, ANGLE); M["noir"] = bpy.data.materials["noir"]
    for k, sg in (("L", 1), ("R", -1)): pedale(K["pedales"][k], *p[f"pied.{k}"], sg, M)
    s.assoit = assise(bpy.data.objects["cuissard"], bpy.data.objects["selle"]); s.points(); return s, R


if __name__ == "__main__" and len(sys.argv) > 1:
    modele(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
elif __name__ == "__main__":
    c = corps(); print("taille", round(c.H, 3)); p = geste(c); print(mesures(c, p)); b = c.peau(); i = c.grp["body"]; q = b[i]; ps = V_.BB + V_.TIGE * SELLE_HAUT; z = q[(np.abs(q[:, 0]) < .07) & (np.abs(q[:, 1] - ps[1] - .02) < .08)]; print("assise : peau", round(z[:, 2].min(), 3), "selle", round(ps[2], 3))
    q = {k: mesures(c, geste(c, a)) for k, a in (("bas", 180.), ("haut", 0.))}; print("jambe en bas", q["bas"]["genou R"], "cheville", q["bas"]["cheville R"], "| hanche en haut", q["haut"]["hanche R"], "genou en haut", q["haut"]["genou R"])
