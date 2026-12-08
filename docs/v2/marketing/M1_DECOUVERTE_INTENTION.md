# M1 — Spécification : exemple, découverte sans compte, reprise d'intention

Trois statuts distincts, jamais confondus :

| Statut | Où | Ce qui est gardé | Envoyé au serveur | XP, classement, avantage |
|---|---|---|---|---|
| **Exemple** (aperçu) | Accueil et pages sport, section `#essayer` | **Rien** : radios HTML, pas de script, pas de stockage, pas de requête | Jamais | Aucun. L'XP affichée est une estimation de la règle en vigueur (`js/core/effort.js`, miroir de `titan_effort_v300`), plafonnée, étiquetée « un exemple ne rapporte rien » |
| **Découverte** (séance réelle sans compte, Web) | `/onboarding`, `/training`, QG, journal | Séances, brouillons, préférences sur l'appareil (IndexedDB `titan-training`, `localStorage`), sous une identité locale `guest_…` | Jamais tant qu'il n'y a pas de compte | Aucun hors du compte ; l'XP officielle n'existe qu'après import, calculée par le serveur |
| **Compte** | Après inscription ou connexion | Données serveur (RLS existante) | Oui, selon les contrats B2 | Règles serveur seulement |

Un exemple ne devient **jamais** une séance : le CTA « Enregistrer une vraie séance de {sport} » ouvre le formulaire vide du sport, sans aucune valeur préremplie.

## 1. Exemple (`tools/lib/m1-preview.mjs`)

- Six sports du catalogue réel (`running`, `cycling`, `muscu_gym`, `swimming`, `bouldering`, `hiking`) ; les mesures affichées sont lues dans `js/core/sports-catalog.js` au moment du build ; trois ressentis (RPE 3, 6, 8).
- XP = `TitanEffort.effort()` avec le profil et l'unité du catalogue, puis `min(xp, DAILY_XP_CAP)`. Un test vérifie les 18 combinaisons contre le miroir (`tests/e2e/m1-conversion.e2e.mjs`).
- Couche aventure **fermée par défaut**. Aucun chiffre d'usage, de membre ou d'avis.
- Repli sans `:has()` : commandes masquées, un exemple fixe (course, ressenti modéré). Sans JS : identique (aucun JS requis).
- Pages sport : l'exemple du sport de la page seulement (`previewSection({ only })`).

## 2. Intention de sport (`?sport=`)

- Émise par : CTA de l'exemple, CTA primaire et final des 4 pages sport.
- Lue par : `js/app/onboarding.js` `intentSport()`. **Liste autorisée** : la valeur doit respecter `/^[a-z0-9_]{2,40}$/` **et** exister dans `SPORTS_CONFIG`, sinon elle est ignorée en silence (testé : sport inconnu, `<script>`, guillemets, vide).
- Effet : bouton « Saisir ma séance · {sport} » en tête, la puce du même sport retirée des populaires. Si une séance existe déjà, sans brouillon ni reprise en cours, l'utilisateur va directement au formulaire du sport. Un utilisateur déjà onboardé, ou qui a dit « Plus tard », va vers `/training?sport={id}`.
- Aucune donnée personnelle dans l'URL : seulement un identifiant de sport public.

## 3. Retour après authentification (`next`)

- `js/app/auth.js` `nextUrl()` : `new URL(next, location.origin)`. La cible est acceptée seulement si elle est **de même origine** et que son chemin ne commence pas par `//`. Elle est rendue en chemin relatif (`pathname + search + hash`). Sinon, repli.
- M1 étend la règle à la **création de compte** (avant : toujours `/onboarding`). Le repli reste `/onboarding`, aussi pour le lien « Continuer » après un échec d'écriture du consentement.
- Testé : `/aujourdhui` et `/training?sport=cycling` acceptés ; `https://evil.example/x` et `//evil.example` refusés → `/onboarding` ; sans `next` → `/onboarding`.
- Points d'entrée qui portent `next` : statut « J'ai déjà un compte » du premier écran (`/training?sport=…` si intention), lien « Se connecter » de l'exemple, QG invité et Profil invité (`/aujourdhui`).
- **Limite** : quand Supabase exige une confirmation par e-mail, le lien de confirmation ouvre `/onboarding` et `next` est perdu ; la note « N séance(s) de découverte sur cet appareil » du premier écran oriente vers l'import (backlog R-9).
- Aucun jeton ni identifiant dans `next` ; pas d'expiration nécessaire, car la valeur n'est qu'un chemin public de l'application.

## 4. Transfert des séances de découverte (contrat B2 réutilisé, non modifié)

- `js/app/data.js` `guestCandidates()` / `importGuestSessions()` : import **explicite** (bouton « Les ajouter à mon compte » du QG), un `client_event_id` par séance (idempotence serveur), marqueur `titan_guest_imported_v1`. Validation et anti-triche côté serveur (RPC et RLS B2). Les séances de plus de 30 jours entrent dans l'historique sans XP.
- M1 ajoute seulement l'**information** sur le premier écran d'un compte connecté : « N séance(s) de découverte sur cet appareil… rien n'est ajouté sans ton accord ». Aucune fusion automatique, aucun écrasement.
- Appareil partagé : l'import n'est proposé qu'au compte connecté qui le déclenche, avec le nombre de séances visible avant. Un second compte voit le même nombre tant que rien n'est importé. **C'est une limite** : la question « ces séances sont-elles les tiennes ? » repose sur le geste de la personne (voir backlog R-4).

## 5. Effacement et conservation de la découverte

- Profil invité : « Effacer la découverte » → confirmation (danger) → `TitanQueue.deleteOwner(guestId)` (séances, file, brouillons du propriétaire via `titanForgetOwnerDrafts`, marqueur « effacé » qui refuse les écritures tardives), `titanSafeClearCache()` (préférences locales, `sessionStorage`), suppression de `titan_guest_device_id_v1` et `titan_guest_imported_v1`, puis retour à `/`. Une nouvelle découverte part vide, sous une nouvelle identité (testé).
- Effet secondaire connu : `titanSafeClearCache()` efface aussi le choix GA4 de l'appareil, comme « Vider le cache ». Le bandeau réapparaît, et rien n'est mesuré sans nouvel accord.
- Conservation dite au Profil : jusqu'à l'ajout à un compte, l'effacement, ou l'effacement des données du site par le navigateur. Rien n'est envoyé sans compte.
- Un compte s'efface par la voie existante « Supprimer mon compte » (inchangée).

## 6. Android

Inchangé en M1. La découverte sans compte exige le flag `auth.anonymous` (comptes Supabase anonymes). Elle reste **fermée** : un compte par visite est contraire au cahier M1. Le Welcome propose la visite guidée (Tour) et le compte. Aucune promesse de découverte Android sur le site.
