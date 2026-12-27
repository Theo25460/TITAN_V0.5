"""Chemins de travail de l'ancien socle : tout vient de variables d'environnement."""
import os, sys
ICI = os.path.dirname(os.path.abspath(__file__))
if ICI not in sys.path:
    sys.path.insert(0, ICI)
# relief calculé, aube.region.json, feuilles du monde
DONNEES = os.environ.get('ATLAS_DONNEES', os.path.join(os.path.dirname(ICI), 'donnees'))
os.makedirs(DONNEES, exist_ok=True)
def donnee(nom):
    return os.path.join(DONNEES, nom)
