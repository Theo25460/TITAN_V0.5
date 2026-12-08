# D1 — Rapport Web et mobile

## Web (PWA multi-pages, JavaScript sans framework)

Banc : `tools/perf/web-request-budget.mjs` (Chromium local 390×844, 10 répétitions par page, 3 retours d'onglet, Supabase
simulé localement). Médianes :

| Page | Requêtes au chargement | Par retour, avant → après | DCL avant → après | Octets locaux |
|---|---:|---:|---:|---:|
| aujourdhui | 19 → 19 | 6 → 1 | 178 → 174 ms | 2 118 Ko |
| journal | 12 → 12 | 6 → 1 | 219 → 162 ms | 2 488 Ko |
| stats | 14 → 14 | 6 → 1 | 296 → 181 ms | 2 423 Ko |
| training | 11 → 11 | 6 → 1 | 182 → 153 ms | 2 188 Ko |
| profile | 19 → 19 | 6 → 1 | 155 → 153 ms | 2 088 Ko |
| social | 23 → 23 | 6 → 1 | 157 → 174 ms | 2 274 Ko |

Les écarts de DCL ne sont **pas** attribués aux correctifs (ils ne changent pas le chemin de chargement ; boucle locale,
bruit de machine) : seuls les compteurs de requêtes sont des gains établis. Web Vitals terrain (LCP/INP/CLS) : INCONNUS
(aucun utilisateur réel, pas de RUM).

Correctifs : `be4a497` (signature de réconciliation), `59bfdb0` (retour d'onglet, file d'envoi silencieuse).
Comportement conservé : séances en attente envoyées immédiatement au retour ; autre compte, échec de lecture,
`USER_UPDATED` ou lecture de plus de 5 min → lecture complète (tests e2e 2 et 3 de `tab-return-budget`).

## Mobile (Expo SDK 57, React Native, Android et iOS, code partagé)

| Mesure (banc Jest/Node) | Avant | Après | Delta |
|---|---:|---:|---:|
| GPS 2 h : volume relu | 543,67 Mo | 0,06 Mo | −99,99 % |
| GPS 4 h : volume relu | 2 171,45 Mo | 0,12 Mo | −99,99 % |
| GPS 2 h : CPU Node | 5 453 ms | 3 903 ms | −28 % |
| GPS 4 h : CPU Node | 19 888 ms | 11 741 ms | −41 % |
| GPS : volume écrit | 544 Mo (2 h) | 544 Mo | 0 (backlog #8) |
| Indicateur LIVE : RPC pour 10 retours | 10 | 1 | −90 % |
| `syncNow` sans envoi : lectures d'itinéraires | 2 | 0 | −100 % |

Le correctif GPS (`5935683`) garde en mémoire la dernière trace écrite avec une révision écrite **dans le même `multiSet`**
que la trace ; un lot relit seulement la révision (quelques octets). Toute écriture étrangère (autre runtime, tâche de fond,
test qui vide le stockage) change ou supprime la révision → relecture complète. Écriture échouée → copie abandonnée.
Une première version (copie dans l'enregistreur, `8e3b783`) cassait 21 tests qui vident le stockage de l'extérieur :
elle a été remplacée sans réécrire l'historique.

Non mesuré : démarrage à froid, mémoire, batterie, jank, sur appareil Android ou iOS (pas d'appareil ni de Mac dans la
session) → INCONNU ; recette physique requise avant toute publication.

Suites passées : Jest mobile complet (`EXIT:0`, 60 s), TypeScript mobile (voir rapport final).
