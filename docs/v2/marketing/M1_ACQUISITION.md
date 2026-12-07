# M1 — Matrice acquisition → destinations, et nomenclature UTM

**Aucune campagne n'est publiée, aucun budget engagé.** Cette matrice prépare des destinations **qui existent dans le code au SHA M1**. Chaque destination garde sa balise canonique sans paramètres : `/suivi-velo` → `https://titan-app.fr/suivi-velo`. Les écrans d'application (`/onboarding`, `/login`, `/training`) restent en `noindex`. Un paramètre `?sport=` ou `utm_*` ne crée donc aucune page indexable.

## 1. Matrice réutilisable des messages

| Intention d'entrée | Promesse externe (sans surpromesse) | Cible | Destination | CTA de la destination | Événement mesurable (accord GA4 requis) | Limite | Preuve |
|---|---|---|---|---|---|---|---|
| Découverte générique | « Tes sports, une seule progression » | Sportif amateur multisport | `/` | « Essayer un exemple », puis « Enregistrer une vraie séance de {sport} » | `m1_example_used` → `m1_example_to_record` | Accroche à tester (H1, `M1_MESURE.md`) | `tests/e2e/m1-conversion.e2e.mjs` |
| Recherche ou campagne vélo | « Ton journal vélo : sorties, durée, distance » | Cycliste | `/suivi-velo` | « Commencer mon journal » → `/onboarding?sport=cycling` | `m1_example_used`, puis conversions existantes | Exemple vélo seul sur la page | e2e « sport page » |
| Course à pied | « Ton journal de course, allure calculée » | Coureur | `/journal-course-a-pied` | → `/onboarding?sport=running` | idem | — | `tests/seo-crawl.test.mjs` |
| Musculation | « Séries, répétitions, charges par exercice » | Pratiquant salle | `/carnet-musculation` | → `/onboarding?sport=muscu_gym` | idem | — | idem |
| Escalade | « Blocs et voies, séance par séance » | Grimpeur | `/suivi-escalade` | → `/onboarding?sport=bouldering` | idem | — | idem |
| Gamification / RPG | « Tes vraies séances font avancer ton aventure » | Profil RPG | `/aventures-sportives` ou `/#essayer` (couche aventure) | « Voir aussi la couche aventure » | `m1_example_adventure` | Jamais de gain sans séance réelle | e2e « example » |
| Coaching | « Suivre tes athlètes avec leur accord » | Coach | `/pour-les-coachs` (inchangée) | CTA existant | aucun nouvel événement | Droits réels Coach/Coach Ultra seulement ; aucune donnée d'athlète exposée | non modifiée en M1 |
| Android | Lien officiel Play | Utilisateur Android | Bouton Play existant (`js/play-store.js`) | « Google Play » | installations lues dans Play Console via `referrer` | **Aucune attribution d'installation depuis un clic** ; découverte Android fermée par flag | `docs/PLAY_CONSOLE.md` |
| Invitation à un défi | — | Ami invité | `/defi` (B2, inchangé) | existant | `challenge_joined` (existant) | Non audité en M1 | — |
| Partage d'une séance | Image 9:16 exportée sur l'appareil, **sans lien** | — | — | — | `share_*` (existants) | Pas de lien de partage à suivre | `docs/ANALYTICS_EVENTS_V300.md` |
| QR code | Comme « Découverte générique » ou une page sport | — | même destination + UTM | — | — | Aucun QR produit | — |

## 2. Nomenclature UTM minimale (liste autorisée)

Convention existante conservée : `utm_source=titan-site&utm_medium=web&utm_campaign=<page>` dans le `referrer` Play (`js/play-store.js`). Avec l'accord explicite, le collecteur maison garde seulement `utm_source`, tronqué à 40 caractères (`js/app/analytics.js`). GA4 lit les quatre paramètres standard **seulement après accord**.

| Paramètre | Valeurs autorisées | Règle |
|---|---|---|
| `utm_source` | `google`, `instagram`, `tiktok`, `youtube`, `facebook`, `newsletter`, `qr`, `partenaire-<slug>`, `titan-site` | minuscules, `[a-z0-9-]`, 40 caractères max |
| `utm_medium` | `cpc`, `social`, `organic-social`, `email`, `qr`, `referral`, `web` | idem |
| `utm_campaign` | `<aaaa-mm>-<intention>` avec intention ∈ {`decouverte`, `velo`, `course`, `muscu`, `escalade`, `aventure`, `coach`} | idem |
| `utm_content` | identifiant de variante créative (`a`, `b`, `video-15s`…) | idem |

Interdits : e-mail, nom, identifiant de compte, numéro de téléphone, ville, toute donnée libre. Un lien qui en contient est refusé avant publication.

## 3. Continuité à vérifier avant toute campagne (non fait en M1, sans trafic)

1. Ouvrir chaque destination depuis Instagram, TikTok et navigateur intégré : retour arrière, consentement, CTA. **Non testé** : aucun appareil dans cette session.
2. Lien invalide : `?sport=inconnu` → ignoré, premier écran normal (**testé automatiquement**). Route inconnue → `404.html`.
3. Retour après connexion : `next` même origine (**testé automatiquement** pour l'inscription).
4. Fallback Android : lien Play officiel, aucune redirection forcée vers le store (B2, inchangé).
