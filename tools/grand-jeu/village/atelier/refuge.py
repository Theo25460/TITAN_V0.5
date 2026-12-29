"""Le refuge de la place : une cave à demi enterrée, un mur de pierres devant, une porte de bois (la porte bouge, et la butte d'herbe est jointe au sol : jeu/refuge.mjs).
usage : refuge.py       écrit $JEU_TRAVAIL/village/refuge.glb, sans refaire le reste du village"""
import math
import village as v
from village import np, mur, planche, planche_ronde, tube, eboulis, pierre, rot, P, Y, bruit3
X, Z, TOUR = -4.3, -4.9, .06                                                    # la porte regarde le joueur (z négatif), un peu tournée vers la place
PORTE = (.56, 1.94)                                                              # demi-largeur, hauteur


def refuge(m, g):
    bosse = lambda t: 2.62 * max(0., 1 - ((t - 2.0) / 2.25) ** 2) ** .55
    mur(m, (-2.0, -1.2), (2.0, -1.2), .50, bosse, g, trous=[(2.0 - PORTE[0] - .06, 2.0 + PORTE[0] + .06, -.5, PORTE[1])], cel=(.30, .21), pierres=.8)
    for s in (-1, 1): mur(m, (s * 1.95, -1.3), (s * 2.35, -2.05), .42, lambda t: .95 - .55 * t, g, cel=(.29, .20), pierres=.5)     # deux murets retiennent la terre
    m.t = (.74, .60, .46)
    for s in (-1, 1): planche(m, (s * (PORTE[0] + .07), -.2, -1.36), (s * (PORTE[0] + .07), PORTE[1] + .02, -1.36), .15, .26, g, haut=(1, 0, 0))
    planche(m, (-.92, PORTE[1] + .11, -1.38), (.92, PORTE[1] + .11, -1.38), .34, .20, g); m.t = (1, 1, 1)
    pierre(m, (0, .02, -1.66), (.74, .07, .30), g, 2, .25, .05, 'roche', np.eye(3))          # le seuil
    # dedans : une petite salle sombre, que la lampe éclaire
    m.t = (.60, .50, .40); a, b, h, c, d, e = -.90, .90, 2.0, -1.10, .45, 1.45; R = lambda *q: m.ajoute(q, [range(4)], None, 'bois')
    R((a, .01, c), (a, .01, d), (b, .01, d), (b, .01, c)); R((a, 0, d), (a, e, d), (b, e, d), (b, 0, d)); R((a, 0, c), (a, h, c), (a, e, d), (a, 0, d)); R((b, 0, d), (b, e, d), (b, h, c), (b, 0, c)); R((a, e, d), (a, h, c), (b, h, c), (b, e, d))
    # la butte d'herbe par-dessus est jointe au sol du village (jeu/refuge.mjs, butte) : elle a ainsi la même herbe
    m.t = (.86, .84, .80)
    tube(m, [(1.05, 1.2, .1), (1.05, 2.42, .1)], [.24, .20], 9, 'mur', g); tube(m, [(1.05, 2.40, .1), (1.05, 2.52, .1)], [.27, .27], 9, 'mur', g); m.t = (1, 1, 1)       # la cheminée
    eboulis(m, (-2.5, -1.2), .5, 6, g, (.08, .18)); eboulis(m, (2.55, -.9), .5, 6, g, (.08, .18))


if __name__ == '__main__':
    g = np.random.default_rng(12); P.monte = (0, 0); m = P(); v.lieu.hauteur = lambda x, z: np.asarray(x, float) * 0; refuge(m, g); ca, sa, b = math.cos(TOUR), math.sin(TOUR), .60
    m.V = [[X + x * ca + z * sa, y + b, Z - x * sa + z * ca] for x, y, z in m.V]; v.ecrire('refuge', m, v.occlusion([m])); print('le sol au refuge', round(b, 3), [round(Y(X + x, Z + z), 2) for x, z in ((0, -1.6), (-2.2, 0), (2.2, 0), (0, 2))])
