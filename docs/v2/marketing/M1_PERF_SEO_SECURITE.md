# M1 — Performance, SEO, sécurité, accessibilité

Mesures `tools/v2/m1-journeys.mjs` sur `dist/` local, Chromium, réseau externe coupé. Les temps viennent de cette machine : ils servent à comparer avant et après, ils ne représentent pas un téléphone réel.

## 1. Performance (accueil `/`)

| | Avant (B2 `16f3880`) | Après (M1) | Écart |
|---|---|---|---|
| HTML de `/` | 43,5 Ko | 57,1 Ko | +13,6 Ko |
| Octets transférés, première vue 390 px | 327,5 Ko | 348,5 Ko | +21 Ko |
| Octets transférés, 1440 px | 420,6 Ko | 441,5 Ko | +20,9 Ko |
| Requêtes | 10 | 10 | 0 |
| Scripts | `pwa.js`, `passage.js`, `ga4-consent.js` | identiques | aucun script ajouté |
| CLS | 0 | 0 | — |
| LCP local (390 / 1440) | 100 / 92 ms | 132 / 108 ms | bruit local ; l'image LCP est la même |

L'exemple n'ajoute **aucune requête, image ni script**. Le surcoût de 13,6 Ko de HTML reste sous le seuil P1 du Bouclier (+30 % **et** +30 Ko par rapport à la base de 140 Ko). Une première version à six panneaux pesait 183 Ko et violait ce seuil : elle a été refaite (`M1_PARCOURS_VARIANTES.md` § 3). Le budget B3 n'est pas modifié.

## 2. SEO

- `node tools/seo-guard.mjs check --dist dist --context production` : **PASS — P0 0 · P1 0 · P2 18**. Parmi les P2, 5 `content-edited` sont attendus et viennent de M1 (`/`, `/suivi-velo`, `/journal-course-a-pied`, `/carnet-musculation`, `/suivi-escalade`). Les 13 autres (`title-long`, `rule-unclassified`, `route-unclassified`, `content-edited` sur `/changelog`, `/legal_privacy`, `/supprimer-mon-compte`) ne concernent pas des pages touchées par M1.
- Le contrat CTA `/onboarding` accepte désormais une requête sur le même chemin (`/onboarding?sport=cycling`) : `tools/lib/seo-guard.mjs`, `tools/seo-render.mjs`, `tests/seo-crawl.test.mjs`. Ni URL modifiée, ni redirection, ni page ajoutée. Les titres, meta, canoniques, sitemap et robots sont inchangés.
- L'exemple est du HTML indexable et honnête (« données fictives »). Il n'y a pas de cloaking : robots et visiteurs reçoivent le même contenu.

## 3. Sécurité et vie privée

| Contrôle | Résultat |
|---|---|
| CSP | Aucun script inline, aucun gestionnaire `on*` ajouté. `check-inline-scripts` (dans `pnpm test`) et `tests/e2e/csp-browser.e2e.mjs` passent |
| Redirection ouverte | `next` limité à la même origine, rejet de `//` et des URL externes (testé) |
| Injection par `?sport` | Liste autorisée (regex + catalogue) ; valeur inconnue ignorée ; l'identifiant n'est rendu qu'après validation |
| Données personnelles vers le marketing | Aucune : les événements M1 n'ont aucune propriété ; aucune donnée dans les URL sauf un identifiant de sport public |
| Stockage | L'exemple n'écrit rien. La découverte garde ses données sur l'appareil, que l'on peut effacer |
| Comptes anonymes | Aucun créé : pas de compte par visite |
| Migrations, flags, RLS, RPC | **Aucun changement** |
| Dépendances | Aucune ajoutée |

## 4. Accessibilité

Exemple :

- radios et case natives dans des `fieldset` avec `legend` ;
- puces de 44 px, focus visible, navigation au clavier (flèches) ;
- zone de résultat `aria-live="polite"` ;
- aucune animation ;
- lisible sans `:has()` et sans JS.

`tests/e2e/accessibility-axe.e2e.mjs` et `tests/e2e/viewports.e2e.mjs` font partie de la campagne e2e ciblée (534/535, voir `M1_MREC.md`).

**Non vérifié** : lecteur d'écran réel (VoiceOver, TalkBack), police système agrandie sur appareil.
