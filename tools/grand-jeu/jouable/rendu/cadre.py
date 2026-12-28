"""Le cadre du jeu, partagé par tous les calculs. Mètres. L'axe de la caméra est horizontal : aucune verticale ne penche, on peut donc glisser dans l'image.

Une seule caméra par scène. L'image entière fait LARG x HAUT ; HORIZON est la ligne où se trouve l'œil. Le jeu relit ces nombres dans monde.json.
"""
OEIL = (0.0, -40.0, 6.6)
FOCALE = 3840                 # pixels : 96 par mètre à 40 m de l'œil
LARG, HAUT, HORIZON = 4032, 1440, 640
BASE = dict(oeil=OEIL, focale=FOCALE, larg=LARG, haut=HAUT, horizon=HORIZON)


def pixel(x, y, z):
    """Un point du monde vers l'image entière."""
    d = y - OEIL[1]
    return LARG / 2 + (x - OEIL[0]) / d * FOCALE, HORIZON - (z - OEIL[2]) / d * FOCALE
