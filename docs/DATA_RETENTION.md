# Matrice de conservation (LEG31, LEG03, LEG09, LEG15, Q-002)

Décision de Théo du 20/10/2026 (Q-002) : déterminer les durées **les plus courtes légalement justifiables** et ne publier que des durées **réellement exécutées par le code**. Cette matrice est celle du code : chaque ligne « exécutée » correspond à une ligne de `private.titan_retention_rules` (migration `20261020030000_retention_purge.sql`, planifiée chaque jour à 04:20 UTC si `pg_cron` existe) et `tests/retention-matrix.test.mjs` échoue si le document et la migration divergent.

**Statut : migration non appliquée en production.** La page `/supprimer-mon-compte` et la politique de confidentialité n'annoncent ces durées qu'à partir du moment où la migration 25 est appliquée (ordre du plan de production : base d'abord, site ensuite).

**Ce n'est pas un avis juridique.** Les fondements ci-dessous sont des choix techniques minimaux, avec le texte ou l'usage qui les motive quand il est connu avec certitude ; ce qui n'est pas établi est dit tel quel. La validation humaine reste tracée dans LEG13 et LEG57 et ne bloque pas le développement.

## Durées exécutées par le code

| Règle (`id`) | Données | Durée | Fondement du choix | Après suppression du compte |
|---|---|---|---|---|
| `analytics` | événements de mesure d'audience | 13 mois | durée maximale de vie des traceurs recommandée par la CNIL pour la mesure d'audience ; identité déjà détachée | identité détachée (`ON DELETE SET NULL`), événements anonymes purgés à 13 mois |
| `support_general` | demandes d'assistance : bug, compte, communauté, autre | 6 mois | aucune durée légale minimale ; le temps de traiter et de retrouver une récidive | supprimées avec le compte |
| `support_payment` | demandes d'assistance : paiement et remboursement | 13 mois | couvre le délai de 13 mois dont dispose un client pour signaler une opération de paiement non autorisée (art. L133-24 du Code monétaire et financier) et le suivi d'un remboursement | supprimées avec le compte |
| `support_rights` | demandes d'assistance : exercice des droits | 12 mois | garder la preuve que la demande a été traitée ; durée à valider (LEG32) | supprimées avec le compte |
| `bug_reports` | anciens signalements de bug | 12 mois | ancienne table : plus aucune application n'y écrit (droit retiré par la migration `20261226010100`, à appliquer) ; durée courte | supprimés à la suppression du compte |
| `contact_messages` | anciens messages de contact | 12 mois | idem | supprimés à la suppression du compte |
| `billing_events` | copie locale des événements de facturation Paddle | 13 mois | réconciliation d'un abonnement et délai de signalement d'une opération de paiement non autorisée (13 mois) ; Paddle est marchand officiel (**à confirmer, LEG25** : si TITAN était vendeur, l'obligation comptable serait bien plus longue et cette règle devrait changer) | contenu (`payload`) vidé, identifiant joueur détaché ; ligne purgée à 13 mois |
| `admin_audit` | journal d'audit administrateur | 12 mois | traçabilité des actions d'administration ; aligné sur la conservation d'un an des données d'identification des hébergeurs (**à confirmer**) | contenu vidé pour la cible, identité détachée |
| `admin_logs` | ancien journal administrateur | 12 mois | idem ; usage actuel à confirmer | cible, anciennes et nouvelles valeurs vidées (aucune clé étrangère : le déclencheur le fait) |
| `audit_logs` | journal d'audit générique (copies de lignes) | 12 mois | idem | copies des messages, de l'inventaire, des signalements et de l'ancien journal nommant le compte supprimées (déclencheur après suppression) ; les autres copies expirent à 12 mois |
| `moderation_decisions` | décisions de modération | 24 mois | délai raisonnable pour contester une sanction ; choix technique. Une décision annulée par une plus récente, ou une suspension encore en vigueur (pas de restauration ni d'annulation postérieure), n'expire pas | `snapshot` vidé, identité détachée ; le motif écrit par l'administrateur reste |
| `appeals` | recours tranchés | 24 mois après la décision | même raison ; un recours ouvert n'expire jamais | supprimés avec le compte |
| `suspicious_actions` | signaux anti-triche | 12 mois | utilité de détection limitée dans le temps | supprimés à la suppression du compte |
| `moderation_reports` | signalements traités | 12 mois après création, seulement s'ils sont résolus ou rejetés | un signalement ouvert n'expire pas | texte libre vidé, identités détachées |
| `reports_legacy` | anciens signalements traités (statut autre que en attente, nouveau, ouvert) | 12 mois | ancienne table ; un signalement en attente n'expire pas | auteur, cible et texte libre vidés (aucune clé étrangère : le déclencheur le fait) |
| `content_reports` | signalements d'un joueur ou d'un contenu, une fois décidés | 12 mois après la décision | même durée que `moderation_reports` ; un signalement ouvert n'expire pas ; migration `20270105240100` (non appliquée) | identités, copie du texte, explication et note retirées, que la personne ait été signalée ou ait signalé. Le texte d'une autre personne, pas encore jugé, reste jusqu'à la décision |
| `guild_message_reports` | signalements d'un message de guilde, une fois décidés | 12 mois après la décision | idem | idem, avec le nom affiché de l'auteur |
| `club_reports` | signalements d'un club ou d'une annonce, une fois décidés | 12 mois après la décision | idem | auteur du signalement, explication et note retirés |
| `reward_holds` | retenues de récompenses réglées | 3 mois après le règlement | trace utile au support récent | supprimées avec le compte |
| `verification_requests` | demandes de vérification et réponses du joueur | 12 mois | preuve que la vérification a eu lieu en cas de recours ; ouverte, répondue ou close, elle expire à 12 mois pour ne pas garder un texte libre indéfiniment | supprimées avec le compte |
| `social_action_log` | journal des actions sociales | 90 jours | limitation de débit et diagnostic | identité détachée |
| `social_action_limits` | compteurs des limites sociales (invitations Duo, relances, liens de défi et d'ami, intentions, cordées) : neuf actions du même journal | 30 jours | leur plus longue fenêtre de limite est d'un jour ; migration `20261120090000` (non appliquée) | supprimés avec le compte (auteur en `ON DELETE CASCADE`) |
| `cache_reconciliation` | rapports techniques de cohérence entre l'appareil et le compte (résumés chiffrés, au plus 20 par compte et par jour) | 90 jours | diagnostic d'un écart de synchronisation ; migration `20261116100000` | supprimés avec le compte |
| `session_templates_removed` | repère d'un modèle de séance supprimé : identifiant et date, sans le nom ni le contenu, au plus 200 par compte | 90 jours | qu'un appareil resté hors ligne ne fasse pas revenir ce qui a été supprimé ; migration `20270102010100` (non appliquée) | supprimé avec le compte |
| `custom_exercises_removed` | repère d'un exercice à soi supprimé : identifiant et date, sans le nom ni la note, au plus 200 par compte | 90 jours | idem | supprimé avec le compte |
| `notices` | avis envoyé sur un téléphone : son motif et sa date, sans nom ni texte | 30 jours | n'en envoyer qu'un par jour, ou le nombre choisi ; migration `20270105210100` (non appliquée) | supprimé avec le compte |
| `notices_waiting` | avis préparé et jamais parti | 48 heures | un avis trop ancien n'a plus de sens ; idem | supprimé avec le compte |
| `week_cheers` | encouragement d'une semaine entre deux amis : les deux comptes et le lundi, sans texte | 14 jours | ne montrer que la semaine en cours ; migration `20270105280100` (non appliquée) | supprimé avec l'un ou l'autre compte ; dans l'export (`weekCheers`), sans nommer l'autre personne |
| `shared_shapes` | la même séance envoyée à des amis (F18) : quatre nombres (durée, moments difficiles, leur longueur, le temps facile), les personnes invitées, leur réponse, et la séance choisie à la main ; ni texte, ni lieu, ni mesure | 30 jours après la fin | l'écran ne la montre plus après deux semaines ; migration `20270105300100` (non appliquée) | supprimé avec le compte qui l'a envoyée ; une personne invitée emporte sa réponse ; les séances restent au journal de chacun ; dans l'export (`sharedSessions`), sans nommer les autres |
| `cairns` | cairn de quatre semaines, seul ou avec sa Cordée : sport, mesure choisie, jours notés, un mot (notée, égalée, améliorée), et le dernier chiffre seulement tant qu'il est montré à quelqu'un | 120 jours après le choix de la mesure ; le cairn et son nombre de pierres restent avec le groupe | relire le cairn fini ; migration `20270105320100` (non appliquée) | supprimé avec le compte, sauf le nombre de ses pierres, sans nom ; un départ, un blocage ou un accord retiré effacent le chiffre aussitôt ; dans l'export (`cairns`), sans nommer les personnes à qui le chiffre est montré |
| `moment_traces` | tracé montré aux amis avec un partage : un dessin de 120 points au plus, sans lieu, sans échelle, sans heure ni altitude, dont les zones privées sont retirées, et le départ, l'arrivée et les longs arrêts aussi sauf choix contraire | 90 jours après le partage | montrer une sortie à ses amis, à la demande de la personne ; migration `20270105360100` (non appliquée) | supprimé avec le partage, la séance, le parcours ou le compte ; retiré à tout moment par son auteur, ou par une zone privée qui le change ; dans l'export (`sharedTraces`) |
| `moment_traces_age` | tracé montré avant un changement de l'âge déclaré, déjà invisible pour tout le monde | la nuit suivante, un jour au moins après le partage | il ne revient jamais tout seul : la personne le montre à nouveau, séance par séance ; migration `20270105360100` (non appliquée) | la même que ci-dessus |

Le signalement d'un message de coach (`private.titan_coach_message_reports`) n'a pas de règle : il ne contient qu'un motif, sans texte, et disparaît avec le message.

## Comptages sans donnée personnelle (mission R6, migrations préparées, non appliquées)

| Table | Contenu | Durée |
|---|---|---|
| `private.titan_health_hourly` | par heure : nombre d'inscriptions, de confirmations, de séances reçues, de tâches en erreur, d'achats en attente | 90 jours |
| `private.titan_app_errors` | par jour : système, version, écran, type d'erreur et nombre de rapports envoyés volontairement | 90 jours |

## Registre des comptes effacés (mission R6, migration `20261226060200`, non appliquée)

`private.titan_shield_erasures` garde 45 jours, pour chaque compte effacé, l'empreinte de son identifiant, la date et le chemin de l'effacement. Ni
l'identifiant, ni l'e-mail, ni le nom n'y sont. Il sert à une chose : qu'une copie de sauvegarde remise en place ne fasse pas revenir un compte effacé.
Aucune application ne peut le lire.

## Copies de sauvegarde chiffrées (TITAN Shield, premières copies le 28/12/2026)

Chaque nuit, et avant une migration, GitHub Actions lit la base, essaie la copie dans un Postgres jetable, la chiffre et l'envoie chez Cloudflare R2, dans
l'Union européenne. TITAN retire les copies de plus de 30 jours ; la règle de Cloudflare les efface à 31 jours même si GitHub s'arrête. Un compte effacé en
disparaît donc en 31 jours environ. Cloudflare n'a pas la clé. Détail : `docs/TITAN_SHIELD.md`.

## Prêt, éteint : les reçus de séance de plus de 90 jours (mission F4, migration préparée, non appliquée)

Un reçu (`training_receipts`) garde, pour chaque séance, la demande reçue et la réponse donnée : c'est ce qui permet de renvoyer une séance deux
fois sans la compter deux fois. Il pèse presque autant que la séance, qui contient déjà la même chose. La migration `20270105170600` prépare la
règle et la livre **éteinte** (`private.titan_receipt_rule`, `enabled = false`) : aucun reçu ne change, aucune tâche n'est planifiée.

Allumée, avec l'accord écrit du propriétaire, elle ne supprime aucun reçu : au bout de 90 jours, la demande est remplacée par son empreinte. La
réponse reste (ses crédits comptent pour les trophées), et une séance renvoyée des mois plus tard est encore reconnue. Le contenu remplacé ne
revient pas : l'original reste dans la séance. `select private.titan_receipts_compact();` dit, sans rien changer, combien de reçus attendent et
combien de place ils rendraient. Les reçus sont supprimés avec le compte, règle allumée ou non.

La même mission ajoute des tables où aucun compte n'est écrit : `private.titan_shared_totals` (un total par groupe ; 90 jours) et quatre lignes
de réglage ou d'état.

## Conservé volontairement, sans purge

| Donnée | Pourquoi | Garantie |
|---|---|---|
| `titan_economy_journal` (journal d'économie immuable) | intégrité de l'économie du jeu ; la garde d'immuabilité n'est pas assouplie | une fois le joueur détaché, il ne reste que des montants et des types d'opération, sans texte libre ni identité |
| Nom et présentation d'un club ou d'une guilde ; titre, lieu et repli d'un rendez-vous ; titre d'une saison ; titre et mot d'un trophée | le groupe continue sans la personne partie | le lien vers l'auteur est vidé (`on delete set null`), ou la guilde passe à quelqu'un d'autre ; les annonces du club sont effacées avec leur auteur |
| `referrals`, `contest_draws` | traces d'un parrainage ou d'un tirage | identité détachée ; aucune donnée personnelle restante (code de parrainage, compteurs) |
| Journal d'une guilde (`guilds.chat_history`) | dire que l'objectif de la semaine a changé | aucun nom : avec le paquet `v2-32` (**non appliqué**), la création et l'arrivée n'y écrivent plus rien, et leurs anciennes lignes sont retirées |
| Messages reçus d'un autre joueur | ce sont les données de leur auteur | l'auteur est seul concerné ; l'identifiant du destinataire supprimé n'est plus rattaché à un compte |

## Compte, séances et social

Tout ce que le joueur a produit (profil, séances, objectifs, social, coaching, achats, appels de recours) est supprimé avec le compte, par la fonction de suppression (`delete_own_account`) ou en cascade. La suppression d'un compte par l'administration ou par la purge d'inactivité (`delete_inactive_users`) passe aussi par les déclencheurs de la migration 25, qui effacent en plus ses messages et signalements de bug, vident les contenus qui survivraient et retirent les copies d'`audit_logs`.

Tables par joueur ajoutées par les migrations du 17/11/2026 (paquet v14, **non appliqué en production** à la date de ce document) : `private.titan_cadence_claims` (semaines tenues réclamées), `private.titan_time_capsules` (lettres à soi-même), `private.titan_life_chapters` (chapitres de vie), `private.titan_live_settlements`, `titan_live_wallets`, `titan_live_buildings` et `titan_live_collection` (monde TITAN LIVE). Aucune règle de purge : elles sont conservées tant que le compte existe, supprimées en cascade depuis `auth.users` et incluses dans l'export du compte (`cadenceWeekClaims`, `timeCapsules`, `lifeChapters`, clés TITAN LIVE). L'import d'historique (`titan_import_history_v1`) n'ajoute aucune table : les séances rejoignent le journal et leur provenance la table d'import existante. La politique de confidentialité (version 13) et la page de suppression (version 3) les nomment ; `tests/coherence-offers.test.mjs` refuse une nouvelle table par joueur qui n'y figurerait pas.

Atlas (N5, migration `20270105010100`, **non appliquée**) : `private.atlas_state`, `private.atlas_events`, `private.atlas_elan` et `private.atlas_marks` suivent la même règle : aucune purge, supprimées en cascade depuis `auth.users`, incluses dans l'export (clé `atlas`). `atlas_events` est un journal qu'on ne modifie pas ; seule la suppression du compte retire ses lignes.

Village (migration `20270105370100`, **non appliquée**) : `private.village_state`, `private.village_events` et `private.village_memory` suivent la même règle que l'Atlas : aucune purge, supprimées en cascade depuis `auth.users`, incluses dans l'export (clé `village`). `village_events` est un journal qu'on ne modifie pas ; chaque ligne garde la version des règles et une image courte du village (bâtiments, habitants et leur jour d'arrivée, styles), pour redessiner un jour passé ; `village_memory` garde des noms et des jours (lettres reçues et réponse choisie, pages et bilans ouverts, souvenirs masqués), jamais un texte, et un souvenir remis à sa place y perd sa ligne ; seule la suppression du compte retire ses lignes. `village_rules` et `village_settings` ne désignent aucune personne.

Convalescence (même migration, **non appliquée**) : `private.convalescence` garde une seule date, « en convalescence depuis », écrite quand la personne le demande et **effacée dès qu'elle reprend** ou retire son accord, avec le compte sinon. C'est une donnée de santé : jamais la blessure, la zone ni un commentaire ; vue d'elle seule ; dans son export (`village.convalescence`) ; dans aucune mesure d'usage ni publicité. Le journal du village note seulement un repos, comme pour tout repos, sans dire pourquoi.

Pièces du jour (migration `20270105380100`, **non appliquée**) : les lignes restent dans `private.titan_ad_rewards` et suivent sa règle ; seul le jour s'y ajoute. Une personne abonnée y a une ligne par jour pris, sans publicité. `private.coins_held` garde, pour une personne dont le village se repose, le jour et les pièces d'un niveau gagné ce jour-là : une ligne au plus par compte, effacée au réveil du village (payée ou non), supprimée en cascade avec le compte.

Cordée, sorties et avis (N8, migration `20270105210100`, **non appliquée**) : `titan_crew_workers`, `titan_crew_invites`, `titan_outings`, `titan_outing_guests`, `titan_session_proposals`, `titan_moment_replies`, `titan_common_results`, `titan_sport_profiles`, `titan_push_devices` et `titan_notice_prefs` n'ont aucune purge : supprimées en cascade depuis `auth.users`, incluses dans l'export (clé `community`). Avant la suppression, les pierres d'une personne rejoignent trois totaux de l'ouvrage (`atlas_works.kept_stones`, `kept_share`, `kept_people`), et son inscription est effacée. `titan_notices` suit les deux règles ci-dessus.

Défaut trouvé et corrigé par cette migration : le déclencheur d'audit générique copiait les lignes supprimées (messages, inventaire) dans `audit_logs`, qui les gardait après la suppression du compte.

## Ce qui n'est pas maîtrisé par le code

| Élément | Statut |
|---|---|
| Sauvegardes de la base | appartiennent au fournisseur ; durée et rotation **à confirmer auprès de Supabase** (A11) ; rien n'est affirmé au public au-delà de « selon le calendrier du fournisseur » |
| Journaux d'hébergement (Netlify) | durée **à confirmer** auprès du fournisseur |
| Copies locales sur l'appareil | effacées par la suppression du compte pour ce compte (voir `docs/PRIVACY_TECHNICAL_INVENTORY.md` §2) |
| Facturation chez Paddle | obligations légales de Paddle, hors de TITAN |

## Points ouverts pour la revue humaine

Statut juridique de l'éditeur ; marchand officiel (LEG25) ; base légale de chaque traitement (LEG27) ; confirmation des durées de sauvegarde et de journaux d'hébergement ; usage réel des anciennes tables (`contact_messages`, `bug_reports`, `reports`, `admin_logs`).
