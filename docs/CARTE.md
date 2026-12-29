# Le fond de carte de TITAN

TITAN produit sa carte et l'héberge. Aucun trajet, aucune position ne part chez un fournisseur de cartes. Tout le code est dans `tools/carte/`.

## Ce qui est produit

| Fichier | Contenu | France, frontières et outre-mer |
|---|---|---|
| `fond-….pmtiles` | Routes, sentiers, eau, bâtiments, noms, points utiles, zooms 0 à 15 | 6,4 Go (mesuré le 26/12/2026) |
| `relief-….pmtiles` | Altitudes, pour l'ombrage, zooms 8 à 11 | environ 1,2 Go (estimé) |
| `courbes-….pmtiles` | Courbes de niveau tous les 20 m, zooms 11 et 12 | environ 0,2 Go (estimé) |
| `style-…-fr.json`, `-en`, `-de`, et `style-…-clair-…` | Le dessin, de nuit et de jour, le même pour le site et l’application | 10 Ko |
| `carte.json` | Dit quelle carte est en service, et laquelle la précédait | 1 Ko |

Trois fichiers et non un seul : le relief est une image, le format PMTiles ne la mélange pas avec des lignes. Le relief et les courbes ne
changent pas d'un trimestre à l'autre, seul le fond est refait.

L'application lit `carte.json`, puis seulement les morceaux nécessaires. Chaque fichier porte sa date et ne change plus.

## Mise en place par le propriétaire (20 minutes)

Les noms des menus de Cloudflare peuvent différer un peu : ils n’ont pas pu être vérifiés sur place.

Rien ne part tant que ces cinq réglages n'existent pas : le travail GitHub s'arrête au vert.

1. Cloudflare → **R2 Object Storage** → **Create bucket**. Nom : `titan-carte`. **Location : Automatic**, sans choisir de juridiction. Classe
   **Standard**. Ce compartiment est public : il reste séparé de `titan-shield-backups`, qui doit rester fermé.
2. `titan-carte` → **Settings** → **CORS policy** → coller :

   ```json
   [{ "AllowedOrigins": ["https://titan-app.fr"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["Range", "If-Match"], "ExposeHeaders": ["ETag", "Content-Range", "Content-Length"], "MaxAgeSeconds": 86400 }]
   ```

3. L'adresse publique, dans **Settings** → **Public access** :
   - pour essayer : activer l'adresse **r2.dev**. Cloudflare en limite le débit, elle ne servira donc jamais la vraie carte ;
   - pour la vraie carte : **Custom Domains** → `carte.titan-app.fr`. Cloudflare ne l'accepte que s'il gère le nom de domaine. S'il est géré
     ailleurs, il faut d'abord y déplacer la zone DNS, ou prendre un autre nom chez Cloudflare. C'est un choix du propriétaire.
4. R2 → **Manage API tokens** → **Create API token** : droit **Object Read & Write**, limité à `titan-carte`. Garder les deux valeurs affichées.
5. GitHub → **Settings** → **Secrets and variables** → **Actions** :
   - onglet **Secrets** : `CARTE_R2_ACCOUNT_ID`, `CARTE_R2_ACCESS_KEY_ID`, `CARTE_R2_SECRET_ACCESS_KEY` ;
   - onglet **Variables** : `CARTE_R2_BUCKET` = `titan-carte`, `CARTE_BASE_URL` = l'adresse de l'étape 3.
6. GitHub → **Actions** → **Fond de carte** → **Run workflow**, zone `temoins` : dix petits morceaux, 200 Mo, une dizaine de minutes. Tout est
   vert ? Relancer avec la zone `france`.

Ensuite la carte se refait seule le 5 janvier, avril, juillet et octobre.

## Revenir en arrière

**Run workflow**, action `revenir` : l'ancienne carte reprend sa place en une minute. Elle est toujours gardée ; les plus vieilles s'effacent.

## Ce qui est contrôlé avant chaque publication

- Le poids de chaque fichier, dans des limites fixes, et à 15 % près de la carte en service.
- Dix lieux témoins ouverts dans un vrai navigateur : leurs noms, les courbes, l'altitude de cinq sommets à 80 m près.
- Le crédit « © OpenStreetMap », visible et non recouvert.
- L'image de chaque lieu comparée à celle de la carte en service : au-delà de 35 % de différence, une personne regarde. Les vues sont dans
  les fichiers du travail GitHub. Si le changement est voulu, relancer avec `accepter_changement`.
- Après l'envoi : chaque fichier se lit depuis l'adresse publique, par morceaux et depuis le site. `carte.json` ne change qu'après.

## Coût

Tarif Cloudflare R2 relevé par recherche le 26/12/2026, à relire sur la page officielle : 0,015 $ par Go et par mois au-delà de 10 Go, 10 millions
de lectures gratuites par mois puis 0,36 $ le million, aucun frais de sortie. Deux versions de la France pèsent environ 14 Go : **moins de
0,10 $ par mois**. Les 10 Go gratuits sont partagés avec les sauvegardes du même compte.

## Licences

| Source | Licence | Obligation |
|---|---|---|
| OpenStreetMap, par Protomaps | ODbL | « © OpenStreetMap » avec son lien, visible sur la carte et sur une image partagée |
| Natural Earth | Domaine public | Aucune |
| Copernicus GLO-30 | Libre, avec mention | La mention de `CREDITS.relief` et la réserve de `CREDITS.responsabilite` (`tools/carte/style.mjs`) dans les mentions |

La couche `landcover` (ESA WorldCover, CC BY 4.0) est dans le fichier mais n'est pas dessinée. L'afficher demande un crédit de plus.
Les serveurs publics d'OpenStreetMap et ceux de Protomaps ne servent jamais la carte aux utilisateurs.

## Ce qu'en font le site et l'application (N4)

La carte des sorties est derrière le drapeau `screens.carte`. Fermé, aucun fichier de carte ne se charge et l'hébergeur n'est jamais appelé. Ouvert
sans hébergeur, le tracé se dessine sans fond et une phrase le dit : rien n'attend, rien ne casse. Une panne ne se redemande pas avant cinq minutes.

| | Site | Application |
|---|---|---|
| Moteur | MapLibre, copié dans `js/vendor/`, chargé quand une carte s'ouvre | `@maplibre/maplibre-react-native` |
| Code | `js/app/carte-plan.js` (fond), `carte.js` (profil, mesures) | `src/components/CartePlan.tsx`, `src/screens/session/CarteSortie.tsx` |
| Choisir un lieu (zones privées) | `viser`, dans `carte-plan.js` : la carte glisse sous un point fixe | `src/components/CarteVisee.tsx`, mêmes règles |
| Calculs | `js/core/carte-sortie.js` | La même copie, dans `src/core/web/` |
| Ce qu’il lit dans `carte.json` | De jour `clairs.fr`, `.en`, `.de` ; de nuit `styles` | De jour `applicationsClaires.fr`, `.en`, `.de` ; de nuit `applications` |
| Lettres | La police de la page | Le dossier `polices-…`, fait par `tools/carte/polices.mjs` |

L'adresse de la carte est écrite à quatre endroits, vérifiés par les essais : `js/config.js`, `mobile/src/lib/carte.ts`, la CSP de `netlify.toml` et
`docs/third-party-hosts.json`. Si le propriétaire choisit un autre nom que `carte.titan-app.fr`, les changer ensemble.

- L'application n'utilise la carte qu'après une publication faite avec `polices.mjs` : avant, `applications` manque et le tracé reste sans fond.
- Le crédit « © OpenStreetMap » reste visible tant qu'un fond est affiché. Les images partagées n'ont pas de fond : elles n'ont pas de crédit à porter.
- Les crédits du relief sont dans les mentions, en trois langues.
- L'altitude d'un sommet n'est pas dans les données : elle se lit dans le relief.
- L'hébergeur reçoit l'adresse IP et les morceaux de carte demandés, jamais le tracé ni le compte. Les zones privées et la coupe d'un partage se font
  sur le serveur de TITAN (`supabase/migrations/20270105150100_outing_map.sql`).

## Outils, pour produire une carte sur sa machine

`pmtiles` 1.31.2, Python 3.12 ou plus avec `tools/carte/requirements.txt`, Node et `pnpm install`. Puis :

```bash
node tools/carte/carte.mjs produire --zone annecy
node tools/carte/carte.mjs controler
```

Annecy prend vingt secondes et 12 Mo, dans `.carte/`, jamais dans le dépôt. `PMTILES` et `PYTHON` nomment les outils s'ils ne sont pas dans le
chemin. Pour changer un outil Python : modifier `requirements.in`, puis
`uv pip compile tools/carte/requirements.in --generate-hashes --python-version 3.12 --python-platform x86_64-manylinux_2_28 --no-header -o tools/carte/requirements.txt`.

## Limites connues

- GLO-30 mesure la surface : en forêt, les courbes suivent la cime des arbres. Un sommet pointu est rendu 10 à 50 m trop bas.
- Le tracé des sentiers commence au zoom 14, celui des pistes au zoom 13.
- Le miroir de Protomaps, utilisé si la construction du jour est injoignable, a plusieurs mois. Le journal du travail le dit.
