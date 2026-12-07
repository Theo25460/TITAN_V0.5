# M1 — Mesure : dictionnaire d'événements, consentement, formules, plan expérimental

Version du dictionnaire : **M1-1 (07/12/2026)**. Infrastructure réutilisée, sans nouveau SDK, service ni migration :

- GA4 derrière l'accord explicite (`js/ga4-consent.js`) ;
- le collecteur maison `analytics_events` (`js/app/analytics.js`). Ses noms sont fermés par RLS : en ajouter un exigerait une migration, donc **non fait**.

## 1. Consentement (inchangé, vérifié)

- GA4 n'est chargé qu'après « Accepter » (`titan_ga4_consent_v1 = granted`). « Refuser » a le même poids visuel. Le retrait se fait depuis le bouton de réglage du bandeau ou le Profil, et le produit reste entièrement utilisable en cas de refus.
- **Testé automatiquement** (`tests/e2e/m1-conversion.e2e.mjs`) : accord → les événements M1 partent, nom seul, une fois par page ; refus → aucun ; sans réponse → aucun. Les tests B2 `tests/e2e/ga4-consent.e2e.mjs` couvrent le chargement, le refus et le retrait.
- Les sources réglementaires sont dans `M1_BENCHMARK.md` § 3. GA4 n'entre pas dans l'exemption CNIL de mesure d'audience. Toute évolution est **à faire valider par le propriétaire**.

## 2. Dictionnaire

| Étape du parcours | Nom | Outil | Déclencheur | Propriétés | Déduplication | Statut |
|---|---|---|---|---|---|---|
| Entrée et source | `page_view` (automatique) + `utm_*` | GA4 | Chargement après accord | standard GA4 ; **aucune donnée personnelle dans les UTM** (`M1_ACQUISITION.md`) | GA4 | existant |
| Découverte démarrée / première interaction utile | `m1_example_used` | GA4 | Premier changement d'un choix de l'exemple (`change` dans `[data-m1]`) | **aucune** (nom seul) | 1 fois par chargement de page | **nouveau** |
| Profondeur RPG | `m1_example_adventure` | GA4 | Activation de « Voir aussi la couche aventure » | aucune | idem | **nouveau** |
| Aperçu → action réelle | `m1_example_to_record` | GA4 | Clic « Enregistrer une vraie séance de {sport} » | aucune (ni sport, ni effort) | idem | **nouveau** |
| Aperçu → connexion | `m1_example_to_login` | GA4 | Clic « Se connecter » de l'exemple | aucune | idem | **nouveau** |
| Personnalisation facultative | `onboarding_completed` | maison | Fin du cap facultatif | `count` | existant | existant |
| Inscription terminée | `sign_up` / `signup` | GA4 / maison | Réponse réussie de création de compte | aucune | 1 fois par navigateur et par compte | existant |
| Première vraie activité | `first_session_confirmed` / `first_session` | GA4 / maison | Premier enregistrement accepté | `family` (maison) | idem | existant |
| Pratique répétée | `second_session_confirmed` / `second_session` | GA4 / maison | Deuxième enregistrement | `family` (maison) | idem | existant |
| Rétention J1/J7/J30 | — | **données serveur** (`training_logs`, par cohorte d'inscription) | requête du propriétaire, agrégée | aucune donnée exportée vers un outil marketing | par compte | à calculer (aucun recul) |

**Non instrumenté volontairement** : « CTA affiché » (un événement par rendu est interdit), « inscription démarrée/abandonnée » et « retour à l'intention ». Ces trois mesures exigeraient un nouveau nom maison (donc une migration) ou un événement GA4 de plus. Elles sont reportées au backlog R-1 : la décision revient au propriétaire.

**Jamais envoyé** : e-mail, nom, GPS, santé, détails ou texte de séance, jetons, identifiants de compte bruts, sport ou effort choisi dans l'exemple. Aucun fingerprinting, aucun replay de session.

**Limites** : `m1_example_to_record` est envoyé au clic, juste avant la navigation, et GA4 peut le perdre. C'est un minimum, pas un compte exact. Les événements client ne sont jamais des faits confirmés : l'activation reste `first_session_confirmed`. Les robots sont filtrés par GA4 (filtre standard). Le trafic interne et les testeurs se déclarent dans GA4 (filtre « trafic interne ») : réglage du propriétaire, **non fait**. Les tests automatisés coupent tout réseau externe et n'atteignent jamais GA4.

## 3. Formules (dénominateurs explicites)

Fenêtre : semaine ISO, fuseau Europe/Paris. Unité : utilisateur GA4 (pas session) pour le site, compte pour le serveur. Production seulement, sans testeurs ni trafic interne. Toujours publier numérateur, dénominateur et effectifs bruts ; avec moins de 100 au dénominateur, ne publier aucun pourcentage.

| Indicateur | Formule |
|---|---|
| Engagement exemple | utilisateurs avec `m1_example_used` / utilisateurs ayant vu `/` ou une page sport, **avec accord GA4** |
| Exemple → action | utilisateurs avec `m1_example_to_record` / utilisateurs avec `m1_example_used` |
| Inscription | `sign_up` / utilisateurs mesurables de la période (et / utilisateurs ayant ouvert `/login?mode=signup`) |
| Activation | comptes avec une première séance acceptée par le serveur sous 24 h / comptes inscrits dans la cohorte **dont la fenêtre de 24 h est complète** |
| Visite → activation | `first_session_confirmed` / utilisateurs mesurables (attribution limitée au navigateur) |
| Rétention Jn | comptes activés avec une vraie séance à J1, J7 ou J30 / comptes activés dont la fenêtre Jn est complète |

Biais connu : seuls les visiteurs qui acceptent GA4 sont mesurés. Les taux GA4 décrivent donc cette population, pas l'ensemble. Aucune causalité n'est revendiquée.

## 4. Plan expérimental (aucun test lancé)

**Aucun A/B n'est lancé en production.** Il faudrait l'accord du propriétaire et un volume suffisant. Faute de trafic connu, chaque hypothèse commence par un test qualitatif (5 à 8 personnes par profil, protocole MREC).

Taille d'échantillon par bras pour une proportion (bilatéral, α = 0,05, puissance 0,8) :
`n = (1,96 + 0,84)² × [p₁(1−p₁) + p₂(1−p₂)] / (p₂ − p₁)²`.

Durée = `2n / visiteurs éligibles par jour`, avec ce débit **mesuré sur les 4 semaines précédentes**, arrondie à des semaines entières. Illustration seulement, ce n'est pas une prévision : avec p₁ = 20 % et p₂ = 24 %, n ≈ 1 680 par bras.

| # | Hypothèse | Baseline | Variante | Indicateur principal | Garde-fous | Arrêt |
|---|---|---|---|---|---|---|
| H1 | Une accroche concrète (« Tous tes sports, un seul journal. », variante C) fait mieux comprendre et engager qu'une accroche de marque | H1 de marque (R) | C (puis A) — `captures/variantes/` | Engagement exemple | Activation, temps jusqu'à la première séance, MREC-01 (compréhension à 5 s), accessibilité | Garde-fou dégradé de façon significative, ou n atteint |
| H2 | Placer l'exemple directement sous le héros, plutôt qu'après la ligne de promesses, augmente l'usage sans gêner « Commencer » | Position actuelle | Exemple juste après le héros | Engagement exemple | Clics « Commencer », poids de page, CLS | idem |
| H3 | Un libellé contextuel « Créer mon compte et garder mes {N} séances » au QG invité, plutôt que « Créer un compte », augmente les inscriptions **suivies d'un import** | Libellé actuel | Libellé contextuel (nombre réel) | Inscriptions avec import / invités ayant ≥ 1 séance | Activation, plaintes, aucune pression ni message de perte | idem |
| H4 | Réduire les 4 « Commencer » de l'accueil à 2 ne baisse pas l'action | 4 liens | 2 liens | Clics vers `/onboarding` par visiteur | Engagement exemple | idem |

Rappel : on ne déclare aucun vainqueur sans significativité, et on n'optimise ni un clic ni un taux de compte au détriment de la première activité réelle. Si une variante fait moins bien, on revient au comportement testé le meilleur.

## 5. Tableau de suivi léger

Une ligne par semaine dans le tableau existant du propriétaire : visiteurs mesurables, `m1_example_used`, `m1_example_to_record`, `sign_up`, `first_session_confirmed`, J7 de la cohorte d'il y a 7 jours. Effectifs bruts d'abord, aucune automation nouvelle.
