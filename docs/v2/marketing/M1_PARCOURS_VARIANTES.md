# M1 — Parcours cibles, variantes comparées et choix

## 1. Trois premières impressions prototypées sur la DA réelle

Prototypes : `tools/v2/m1-variants.mjs` remplace **dans le navigateur seulement** le texte du héros de l'accueil construit. Ils gardent donc la typographie, l'image, les boutons et le poids réels. Captures : `captures/variantes/{R,A,B,C}-{390,1440}.jpg`. Mesures : `captures/variantes/report.json`.

| | A · progression sportive | B · l'activité devient une aventure | C · besoin concret, aventure en second | R · retenue |
|---|---|---|---|---|
| H1 | « Chaque séance devient un repère à battre. » | « Tes efforts réels font avancer ton aventure. » | « Tous tes sports, un seul journal. » | « Ton sport réel. Une progression qui dure. » (marque) |
| Mots en première vue (390 / 1440) | 73 / 119 | 78 / 116 | 73 / 111 | 85 / 131 |
| Actions en première vue | 2 | 2 | 2 | 2 |
| « Sans compte » dit en première vue | oui | oui | oui | oui |
| Le sport vient avant l'aventure | oui | **non** | oui | oui |
| Risque principal | Promesse de progrès mal lue comme promesse de résultat | Écarte le non-RPG (MREC-04) | Le mot « journal » banalise la profondeur | Formule abstraite pour un visiteur froid |
| Cohérence SEO / marque | nouveau H1 sur la page la plus liée | nouveau H1 | nouveau H1 | H1 partagé avec le manifeste, la TWA, l'image OG et les captures Play |

**Choix argumenté.** Aucune preuve humaine ne permet aujourd'hui de dire qu'une accroche comprend mieux qu'une autre (MREC-01 n'a pas été conduit). Les mesures machine départagent peu : le nombre de mots et d'actions est proche, et seule B place l'aventure avant le sport, ce qui contredit la règle « valeur sportive d'abord ». Changer le H1 de marque coûte une incohérence entre le site, le manifeste, la TWA, l'image OG et la fiche Play, sans preuve de gain.

La décision est donc le **plus petit changement de valeur démontrée** : garder le H1 de marque et corriger le défaut prouvé F1. L'action secondaire du héros devient « Essayer un exemple », qui ouvre une démonstration réelle à la place d'un texte. Les accroches A et C deviennent l'expérience H1 de `M1_MESURE.md`, à trancher par un test humain puis, avec du trafic, par un test contrôlé. B est écartée comme accroche principale, mais elle reste l'entrée « gamification » de `M1_ACQUISITION.md`.

## 2. Zones de l'accueil (merchandising sans labyrinthe)

Ordre : proposition de valeur (héros) → **interaction simple (`#essayer`)** → bénéfice visible (la carte d'exemple) → aperçu de profondeur (couche aventure facultative, sections existantes) → confiance (sections B2 inchangées) → action suivante (CTA propre au sport choisi). Chaque zone a une ancre et reste accessible directement. Le catalogue complet reste à un lien (« Les 260 sports »).

## 3. Alternatives écartées

| Alternative | Pourquoi écartée |
|---|---|
| Aperçu en JavaScript (calcul XP dans le navigateur) | Ajoute un script aux pages publiques (interdit par `SCRIPT_ALLOW`) et du poids. L'aperçu HTML/CSS (`:has()`) suffit et fonctionne sans JS |
| Six panneaux complets, un par sport | 183 Ko de HTML sur `/`, régression P1 du Bouclier SEO (+30 %). Remplacés par une carte partagée : 57 Ko, PASS |
| Calcul d'XP en direct depuis le serveur | Requête par visite, pas de valeur ajoutée sur des données fictives |
| Compte Supabase anonyme pour la découverte (Android et Web) | Interdit (un compte par visite) |
| Ouvrir le flag `auth.anonymous` sur Android | Même raison, et décision du propriétaire |
| Questionnaire de personnalisation avant l'aperçu | Friction ; la personnalisation existante (sport, objectif, rythme dans `/onboarding`) reste facultative et modifiable |
| Afficher l'XP par défaut dans l'exemple | Gamification imposée au non-RPG (MREC-04) ; l'aventure est derrière un interrupteur fermé par défaut |
| Messages de perte (« tes séances seront perdues ») | Pression interdite ; remplacés par une durée de conservation factuelle |
| Landing page par campagne | Pages quasi identiques ; les pages sport existantes portent l'intention |

## 4. Parcours cibles (après M1)

| Parcours | Étapes | Garde-fou |
|---|---|---|
| Visiteur froid | `/` → « Essayer un exemple » → choisir sport et ressenti → (facultatif) couche aventure → « Enregistrer une vraie séance de {sport} » → `/onboarding?sport=…` → bouton « Saisir ma séance · {sport} » → séance locale réelle | L'exemple n'enregistre rien et ne crédite rien ; il est étiqueté « Exemple · données fictives · rien n'est enregistré » |
| Recherche sport | `/suivi-velo` → exemple vélo seul → CTA `/onboarding?sport=cycling` → bouton vélo mis en avant | Sport validé sur liste fermée ; valeur inconnue ignorée |
| Déjà décidé à s'inscrire | En-tête « Se connecter » ou statut « J'ai déjà un compte » (avec retour au sport voulu) | Accès direct conservé |
| Découverte → compte | QG ou Profil « Créer un compte » → inscription → **retour au QG** → import explicite des séances de découverte (bouton existant) | Rien n'est importé sans geste ; idempotence `client_event_id` |
| Compte connecté avec séances de découverte sur l'appareil | Premier écran : note « N séance(s) de découverte sur cet appareil… depuis le QG » | Aucune fusion silencieuse |
| Refus du compte | Bouton « Plus tard » B2, exploration libre, aucune relance ajoutée | — |
| Effacer la découverte | Profil → « Effacer la découverte » → confirmation → retour à l'accueil, nouvelle identité de découverte | Annulation sans effet (testé) |

## 5. Direction artistique

Aucun nouveau token, aucune image : l'aperçu emploie les puces, cartes, icônes et couleurs B2 (`css/public.css`, bloc M1), cibles tactiles de 44 px, focus visible, pas d'animation, lisible sans `:has()` (repli : un exemple fixe, sans commandes). Captures à taille réelle : `captures/apres/J3-*`.
