# Brouillons de procédures de conformité (LEG26, LEG30, LEG32, LEG33)

**Brouillon technique de travail rédigé à partir du comportement réel du code et de la configuration lue (19–20/10/2026). Ce n'est pas un avis juridique, rien ici n'est publié, et chaque point marqué « à valider » demande une personne compétente.** Les noms de personnes, adresses de contact, délais légaux et clauses contractuelles ne sont volontairement pas inventés.

## 1. Registre des activités de traitement (LEG26, mis à jour par R7 le 26/12/2026)

Une ligne par traitement réel. Responsable : l'éditeur nommé dans les mentions légales (identité encore attendue, `tools/content/etat-commercial.json`).
Données : politique de confidentialité, § 3 ; durées : § 8, appliquées chaque jour par `20261020030000_retention_purge.sql`. **La base légale est une
proposition à faire relire.** « Accord de traitement » : document public du fournisseur, à enregistrer avec sa date dans le dossier du propriétaire.

| Traitement | Finalité | Données | Base légale proposée | Destinataires | Durée | Pays | Contrat |
|---|---|---|---|---|---|---|---|
| Compte et connexion | créer et protéger le compte, respecter l'âge minimum | e-mail, identifiant, mot de passe haché, nom affiché, tranche d'âge, version des conditions | contrat ; obligation légale pour l'âge | Supabase ; Google si la personne se connecte avec Google | vie du compte ; 30 jours si jamais confirmé ; 3 ans sans activité | Irlande (`eu-west-1`) | Supabase : accord de traitement |
| Journal sportif et progression | tenir le journal, calculer XP et records | séances, mesures, notes, XP, crédits | contrat ; intérêt légitime (anti-triche) | Supabase | vie du compte | Irlande | Supabase |
| Données de santé facultatives | montrer à la personne sa fréquence cardiaque, sa gêne, son check-in | `avg_hr`, `pain_before`, `pain_after`, check-in ; accord ou refus daté | consentement explicite, à part, retirable (`js/core/accords.js`) | Supabase ; le coach, pour le check-in choisi seulement | vie du compte ; valeurs effaçables des séances au retrait ; l'historique des corrections (`training_revisions`) s'efface sur demande | Irlande | Supabase |
| Position (GPS) et parcours | mesurer une sortie, revoir son parcours | tracé, points personnels, zones privées et portions suivies (N4, derrière `screens.carte`) | consentement (autorisation) | Supabase ; Cloudflare pour le fond de carte de TITAN si activé (adresse IP et morceaux demandés, jamais le tracé) ; fournisseur d'itinéraires si activé, sans identité | vie du compte, effaçable à l'unité | Irlande ; fournisseurs : à confirmer s'ils sont activés | Supabase |
| Sources connectées (Santé Connect, Garmin) | importer séances et pas choisis | séances, pas, jetons chiffrés | consentement par source | Supabase ; Garmin est la source, pas un prestataire | vie du compte | Irlande | Supabase ; programme Garmin |
| Communauté et modération | amitiés, défis, clubs, équipes ; traiter les signalements | contenus publiés, signalements (motif, copie du contenu), décisions, recours | contrat ; intérêt légitime (sécurité) | Supabase ; l'équipe | messages 48 à 72 h ; signalements traités 12 mois ; décisions 24 mois | Irlande | Supabase |
| Suivi par un coach | partager ce que le sportif choisit | périmètre, propositions, messages | contrat, avec l'accord du sportif | Supabase ; le coach choisi | vie du compte ; fil fermé à la fin du suivi | Irlande | Supabase |
| Abonnements Google Play | vérifier l'achat, ouvrir le droit | jeton d'achat, produit, statut | contrat | Google (paiement) ; Supabase ; Netlify (fonction de vérification) | 13 mois, contenu vidé à la suppression du compte | Irlande ; Google : UE et hors UE | conditions Google Play pour les développeurs |
| Droits d'anciens abonnements (Paddle) | tenir des droits ouverts avant le 21/10/2026 | événements de facturation | contrat | Paddle, seulement s'il reste un droit actif (**à confirmer**, voir plus bas) | 13 mois | à confirmer | Paddle |
| Publicité Android (AdMob) | financer l'offre gratuite | choix de consentement, identifiant publicitaire, adresse IP, données techniques, interactions | consentement (formulaire de Google), et 15 ans ou plus déclarés | Google Ireland Limited, responsable distinct | réglée par Google | UE et hors UE | conditions de protection des données entre responsables de traitement de Google |
| Statistiques d'usage TITAN | améliorer le produit | événements de la liste du § 6 | consentement, ou comptage sans identifiant (**à faire relire**) | Supabase | 13 mois | Irlande | Supabase |
| Google Analytics 4 | mesurer la fréquentation du site | page, provenance, identifiant de cookie | consentement | Google | réglage GA4 (**valeur à noter ici**) | UE et hors UE | conditions Google Analytics |
| Assistance | répondre, exercer les droits | message, catégorie, adresse | contrat ; obligation légale pour les droits | Supabase ; Resend (Plus Five Five, Inc.) | 6 mois ; 13 mois (paiement) ; 12 mois (droits) | Irlande ; États-Unis pour les e-mails | Resend : accord de traitement |
| Hébergement du site et des fonctions | servir le site, exécuter les fonctions | adresse IP, requêtes | intérêt légitime | Netlify, Inc. | journaux de Netlify : à confirmer | États-Unis et réseau mondial | Netlify : accord de traitement |
| Rapport d'erreur volontaire | corriger un écran | version, écran, type d'erreur, sans compte | consentement (la personne touche le bouton) | Supabase | 90 jours | Irlande | Supabase |
| Sauvegardes | restaurer le service | copie chiffrée de la base (`docs/TITAN_SHIELD.md`) | intérêt légitime (sécurité) | Supabase ; stockage de Shield si activé | calendrier de `docs/TITAN_SHIELD.md` ; copie faite à la main : 30 jours au plus | Irlande ; stockage : à confirmer | Supabase |

**Copie du 18/11/2026** (`titan_backup_20261118`) : elle a dépassé 30 jours et garde des lignes de comptes supprimés. Procédure prête, non
exécutée : `tools/db/copie-20261118/`. **Paddle** : tant que personne n'a confirmé qu'il ne reste aucun droit actif, `functions/webhook.mjs`, la CSP et
`js/config.js` restent en place ; ensuite, tout retirer dans une même demande.

## 2. Transferts hors de l'Espace économique européen (LEG30)

Lu dans les documents publics des fournisseurs, par la recherche web, le 26/12/2026. **À vérifier sur les contrats signés.**

| Fournisseur | Où | Garantie écrite par le fournisseur |
|---|---|---|
| Supabase Pte. Ltd. (Singapour) | base en Irlande ; accès possibles depuis Singapour et les États-Unis | clauses contractuelles types, décision 2021/914 (accord de traitement et questions fréquentes sur la résidence des données) |
| Netlify, Inc. (États-Unis) | réseau mondial, fonctions | cadre UE-États-Unis de protection des données, puis clauses contractuelles types (accord de traitement du 13/11/2026) |
| Resend, Plus Five Five, Inc. (États-Unis) | données conservées aux États-Unis | clauses contractuelles types et cadre UE-États-Unis (accord de traitement) |
| Google (AdMob, Analytics, Play) | UE et hors UE | conditions de protection des données de Google, selon le produit |

## 2 bis. Faut-il une analyse d'impact (AIPD) ? Note du 26/12/2026

**Réponse proposée : oui, à faire avant la prochaine ouverture au public.** La CNIL présume qu'une analyse est nécessaire quand deux des neuf
critères européens sont remplis, et conseille de la faire en cas de doute
([page de la CNIL](https://www.cnil.fr/fr/ce-quil-faut-savoir-sur-lanalyse-dimpact-relative-la-protection-des-donnees-aipd)).

| Critère | TITAN | Rempli ? |
|---|---|---|
| Données sensibles ou très personnelles | fréquence cardiaque, gêne, check-in ; tracés GPS | **oui** |
| Personnes vulnérables | ouvert dès 13 ans | **oui** |
| Évaluation ou notation | score anti-triche, classements | en partie |
| Croisement de données | Santé Connect, Garmin et journal | en partie |
| Surveillance systématique | aucun suivi en arrière-plan sans action de la personne | non |
| Décision automatisée à effet important | une retenue de 24 h sur des récompenses de jeu ; toute sanction est humaine | non |
| Grande échelle | quelques dizaines de comptes à ce jour | non |
| Usage innovant | non | non |
| Privation d'un droit ou d'un service | non | non |

Mesures déjà en place : accord de santé à part et retirable ; rien n'est envoyé sans lui ; fréquence cardiaque et gêne jamais envoyées au coach ; profil
privé par défaut ; aucune publicité sans 15 ans déclarés ; règles d'accès par compte ; suppression immédiate ; purge quotidienne.

Risques à traiter dans l'analyse : (1) **l'accord d'un parent avant 15 ans est demandé, pas vérifié** (article 45 de la loi Informatique et Libertés),
et il devrait couvrir l'accord de santé d'un 13-14 ans ; (2) l'âge est déclaré, pas contrôlé ; (3) les notes libres peuvent contenir de la santé et partir
au coach si le sportif partage ses notes ; (4) une ancienne version de l'application Android ne pose pas les deux questions ; (5) la copie du 18/11/2026 ;
(6) après un retrait, une ancienne valeur peut rester dans l'historique des corrections : la politique le dit et l'effacement se fait sur demande.

À faire : remplir l'analyse avec l'outil gratuit PIA de la CNIL, la faire signer par le responsable de traitement, la relire à chaque nouvelle donnée de santé.

## 3. Procédure d'exercice des droits (LEG32)

Moyens techniques réellement en place :
- **Accès / portabilité** : fonction `export_own_data` (bouton dans Profil) : export du compte par la personne elle-même ; depuis la V1.1 (migration 35) l'export couvre aussi l'aventure, les objectifs, les Moments, la carte publique, les expéditions et défis rejoints, la guilde, l'historique des corrections, l'accès TITAN+, les quêtes réclamées, les consentements et activités importées (test `300_export_complete`).
- **Retrait d'une source connectée** : écran Profil « Sources connectées » (migration 37) : retirer l'accès et archiver ce que la source a apporté (V1.1).
- **Suppression** : fonction `delete_own_account` (Profil > Supprimer mon compte), effacement des données du compte, séances, brouillons locaux et transmission des guildes ; contrôlé par test (aucune référence résiduelle au compte supprimé). Ce qui est conservé et pour combien de temps : politique de confidentialité, § 8.
- **Rectification** : modification du profil et des séances dans l'application.
- **Opposition à la mesure** : le refus dans l'application arrête l'envoi.
- **Limitation, décisions automatisées** : aucune décision automatique n'a d'effet sur une personne (le score de risque informe seulement un administrateur ; un recours existe, serveur et onglet administrateur ; formulaire joueur à faire).

À définir par une personne compétente : adresse de réception des demandes, vérification d'identité proportionnée (demande depuis le compte connecté, sinon pièce justificative minimale), délai de réponse et de prolongation, registre des demandes (date, nature, réponse), modèle de réponse.

## 4. Violation de données personnelles (LEG33) — déroulé interne proposé

1. **Détecter** : alerte de l'équipe, signal d'un fournisseur, rapport d'un utilisateur ou d'un chercheur ; ouvrir un dossier horodaté (registre des incidents).
2. **Contenir** : révoquer et renouveler les secrets concernés (procédure : `docs/SECRETS_ROTATION_PLAN.md`), suspendre l'accès fautif, conserver les journaux utiles.
3. **Qualifier** : quelles données, combien de personnes, confidentialité / intégrité / disponibilité atteintes, données sensibles (santé, localisation) ou mineurs concernés, risque pour les personnes.
4. **Notifier** : si le risque pour les personnes est établi, notification à l'autorité de contrôle compétente **dans les 72 heures après en avoir pris connaissance** (règle du RGPD, à confirmer avec la personne compétente) ; information des personnes si le risque est élevé ; informer les stores si leurs règles l'exigent.
5. **Corriger et apprendre** : correctif, test de non-régression, note d'incident, mise à jour du registre.

À désigner : responsable de l'incident, contact de l'autorité, modèle de notification, tenue du registre des incidents.

## À valider par un humain compétent
Base légale de chaque traitement, garanties de transfert sur les contrats signés, désignation d'un DPO ou non (LEG35), analyse d'impact elle-même (LEG34, note § 2 bis), textes publics (LEG28, LEG16, LEG18), délais et modèles ci-dessus.
