"""Lire une capture de mouvement réelle (base CMU, fichiers BVH) et en tirer une posture pour corps.py.
Les données viennent de mocap.cs.cmu.edu, libres d'usage ; elles ne sont pas copiées dans le dépôt."""
import functools
import numpy as np
from corps import rot, unit, X, Y, Z

B = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # BVH (Y en haut, face à +Z) vers le repère du corps (Z en haut, face à -Y)


@functools.lru_cache(8)
def lire(f):
    L = open(f).read().split("MOTION"); J = []; pile = []; nom = None
    for l in L[0].splitlines():
        m = l.split()
        if not m: continue
        if m[0] in ("ROOT", "JOINT"): nom = m[1]; J.append(dict(nom=nom, par=pile[-1] if pile else None, off=None, ch=[]))
        elif m[0] == "End": nom = "bout"; J.append(dict(nom="bout", par=pile[-1], off=None, ch=[]))
        elif m[0] == "{": pile.append(len(J) - 1)
        elif m[0] == "}": pile.pop()
        elif m[0] == "OFFSET": J[-1]["off"] = np.array([float(x) for x in m[1:4]])
        elif m[0] == "CHANNELS": J[-1]["ch"] = m[2:]
    r = L[1].splitlines(); D = np.array([[float(x) for x in l.split()] for l in r[3:] if l.strip()]); dt = float(r[2].split()[-1])
    return J, D, dt


def image(J, D, i):
    P = {}; R = {}; c = 0; idx = []
    for k, j in enumerate(J):
        t = j["off"].copy(); Q = np.eye(3)
        for ch in j["ch"]:
            v = D[i, c]; c += 1
            if ch.endswith("position"): t["XYZ".index(ch[0])] = v
            else: Q = Q @ rot(np.eye(3)["XYZ".index(ch[0])], v)
        p = j["par"]
        if p is None: P[k], R[k] = t, Q
        else: P[k], R[k] = P[p] + R[p] @ t, R[p] @ Q
    n = {}
    for k, j in enumerate(J):
        if j["nom"] != "bout": n[j["nom"]] = k
        else: n[J[j["par"]]["nom"] + "+"] = k
    return {a: B @ P[k] for a, k in n.items()}, {a: B @ R[k] @ B.T for a, k in n.items()}


def posture(f, i, cap=None):
    """La posture de l'image i. cap : tourne le geste pour que le corps avance vers -Y."""
    J, D, dt = lire(f); P0, R0 = image(J, D, 0); P, R = image(J, D, i)
    G = {k: R[k] @ R0[k].T for k in R}
    d = P["Hips"] - image(J, D, max(1, i - 12))[0]["Hips"]; d[2] = 0
    av = unit(d) if np.linalg.norm(d) > 1 and cap != "face" else unit((G["Hips"] @ -Y) * [1, 1, 0])
    C = np.array([[-av[1], av[0], 0], [-av[0], -av[1], 0], [0, 0, 1]])
    if cap is not None and cap != "face": C = rot(Z, cap) @ C
    P = {k: C @ v for k, v in P.items()}; G = {k: C @ v for k, v in G.items()}
    p = {"bassin": G["Hips"], "thorax": G.get("Spine1", G["Spine"]), "tete": G["Head"]}
    for c, n in (("L", "Left"), ("R", "Right")):
        p[f"cuisse.{c}"] = P[n + "Leg"] - P[n + "UpLeg"]; p[f"jambe.{c}"] = P[n + "Foot"] - P[n + "Leg"]
        p[f"pied.{c}"] = (G[n + "Foot"] @ -Y, G[n + "Foot"] @ Z)
        p[f"bras.{c}"] = P[n + "ForeArm"] - P[n + "Arm"]; p[f"avant.{c}"] = P[n + "Hand"] - P[n + "ForeArm"]
    e = P["LeftFoot"][2]; p["_hauteur"] = min(P[k][2] for k in P); p["_P"] = P
    return p


def angles(p):
    """Les angles qui se comparent à la littérature : genoux, coudes, cuisses et buste sur la verticale, en degrés."""
    a = lambda u, v: float(np.degrees(np.arccos(np.clip(unit(u) @ unit(v), -1, 1)))); r = {}
    for c in "LR":
        r[f"genou {c}"] = 180 - a(p[f"cuisse.{c}"], p[f"jambe.{c}"]); r[f"coude {c}"] = 180 - a(p[f"bras.{c}"], p[f"avant.{c}"])
        q = unit(p[f"cuisse.{c}"]); r[f"cuisse {c}"] = float(np.degrees(np.arctan2(-q[1], -q[2])))
    b = p["thorax"] @ Z; r["buste"] = float(np.degrees(np.arctan2(-b[1], b[2]))); return {k: round(v) for k, v in r.items()}
