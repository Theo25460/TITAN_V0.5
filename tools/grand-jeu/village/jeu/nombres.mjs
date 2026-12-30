// Écrit par atelier/nombres.mjs à partir de claude/grand-jeu-progression. Ne pas changer à la main.
export const N = {
 "NIVEAUX_TOTAL": 27,
 "ORDRE": [
  "tour",
  "remparts",
  "auberge",
  "forge",
  "ecurie",
  "infirmerie",
  "renard",
  "marche",
  "four",
  "moulin",
  "scene" ],
 "OMBRES": {
  "debut": 3,
  "fin": 40,
  "des": 3,
  "courbe": 0.6 },
 "VARIE": 0.25,
 "GRANDE_TOUTES": 4,
 "GRANDE_DES": 8,
 "GRANDE_FORCE": 2.3,
 "FEU": 3,
 "TOUR": [ 0, 4, 12, 21 ],
 "REMPART": [ 0, 3, 10, 16 ],
 "FORGE": [ 1, 1.1, 1.2, 1.3 ],
 "PIEGES": {
  "lanternes": {
   "prix": 50,
   "part": 0.4,
   "forge": 1 },
  "clochettes": {
   "prix": 85,
   "part": 0.7,
   "forge": 1 },
  "braises": {
   "prix": 140,
   "part": 1.1,
   "forge": 2 } },
 "PIEGES_MAX": 3,
 "GAGNEE": 10,
 "REPARER": [ 60, 90, 130, 220 ],
 "REMISE": [ 0, 0.2, 0.35, 0.5 ],
 "PREMIERE": 80,
 "PLUS_TARD": 1,
 "DABORD": [
  "tour",
  "remparts" ],
 "EQUIPE": 3,
 "JOURS_AVANT": 4,
 "PRIX": {
  "tour": [ 70, 750, 1430 ],
  "remparts": [ 110, 850, 1650 ],
  "auberge": [ 130, 810, 1380 ],
  "forge": [ 160, 960, 1690 ],
  "ecurie": [ 180, 910, 1500 ],
  "infirmerie": [ 200, 870, 1400 ],
  "renard": [ 230, 810, 1340 ],
  "marche": [ 250, 940, 1470 ],
  "four": [ 320 ],
  "moulin": [ 420 ],
  "scene": [ 520 ] },
 "PETITS": [
  "four",
  "moulin",
  "scene" ],
 "ETAPES": [ 1, 8, 14 ],
 "ETAPES_PETIT": 4,
 "PHASES": [
  "les fondations",
  "les murs",
  "le toit" ],
 "PAR_JOUR": 2,
 "OUVRE": {
  "tour": null,
  "remparts": null,
  "auberge": null,
  "ecurie": {
   "habitant": "tomaz" },
  "renard": {
   "batiment": "ecurie" },
  "forge": {
   "habitant": "thais" },
  "infirmerie": {
   "habitant": "solene" },
  "marche": {
   "habitant": "cyprien" },
  "four": {
   "habitant": "basile" },
  "moulin": {
   "batiment": "four" },
  "scene": {
   "habitant": "maia" } },
 "NIVEAUX_AVANT": [ 0, 2, 8 ],
 "ARRIVEES": [
  {
   "id": "isaure",
   "jours": 0 },
  {
   "id": "joren",
   "jours": 0,
   "avec": "isaure" },
  {
   "id": "marthe",
   "jours": 2 },
  {
   "id": "lison",
   "jours": 3 },
  {
   "id": "tomaz",
   "jours": 6,
   "semaine": 3 },
  {
   "id": "ruben",
   "semaine": 4 },
  {
   "id": "nine",
   "semaine": 4,
   "avec": "ruben" },
  {
   "id": "thais",
   "semaine": 6 },
  {
   "id": "odile",
   "semaine": 11 },
  {
   "id": "solene",
   "semaine": 15 },
  {
   "id": "cyprien",
   "semaine": 19 },
  {
   "id": "sacha",
   "semaine": 24 },
  {
   "id": "basile",
   "semaine": 29 },
  {
   "id": "gil",
   "semaine": 34 },
  {
   "id": "maia",
   "semaine": 39 },
  {
   "id": "anselme",
   "semaine": 44 } ]
};
