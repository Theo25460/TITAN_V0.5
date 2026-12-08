# E3 — Expérience, accessibilité et mesures D1 sur iPhone

## 1. Ce qui a pu être comparé

Sans iPhone ni simulateur, la comparaison s'appuie sur le code, les tests et les captures du build réel prises par C3
(accueil seulement, FR/EN/DE, iPhone SE et Pro Max, taille de texte AX5 en allemand).

| Point | Constat | Suite |
|---|---|---|
| Titre d'accueil allemand en AX5 coupé au milieu d'un mot (C3-P2-3) | corrigé dans le code : le titre est plafonné à 1,5 × ; le reste de l'écran suit la taille du système | à revoir sur capture (E4, après publication de la branche) |
| Second bouton de l'accueil sous la ligne de flottaison sur iPhone SE (C3-P2-4) | écart accepté par délégation : bouton principal visible, second atteignable en défilant | à confirmer par le propriétaire |
| Textes iPhone nommant Android, Google Play ou Santé Connect (C2-P2-7) | trois textes restants corrigés ; un test couvre toutes les variantes iPhone, y compris les textes construits par code | fait |
| Écran de niveau dépassant de 23 px à 375 pt (C2-P2-9) | corrigé : scène de 160 à 216 px selon la hauteur, défilement au besoin (`fd9a7d4d`) | capture iPhone SE |
| Carte de partage tronquée en EN/DE (C2-P2-5) | corrigé : la ligne traduite est réduite au lieu d'être coupée (`fd9a7d4d`) | capture EN/DE |
| Exercice choisi affiché en français en EN/DE (C2-P2-6) | corrigé : nom dans la langue de l'app, enregistré sous son nom canonique (`43bfa8a6`) | — |
| Récits des mondes 2 à 4 non traduits (C2-P2-1) | corrigé : 280 textes FR/EN/DE (`2e266c41`) ; noms et accroches des voies live traduits (`6ed0c76a`) | **reste le récit live (E3-26, défaut ouvert)** |
| Clavier masquant le champ en cours de saisie | corrigé sur tous les écrans iOS sans gestion dédiée (`2e266c41`, E3-20) | à voir sur iPhone |
| Aucune app Mail sur l'iPhone | « Aide » et « Supprimer mon compte » donnent l'adresse du support (`5453248a`, E3-24) | — |
| Écran « Mot de passe oublié » | dit quoi faire si rien n'arrive, renvoi après 60 s | à voir sur iPhone |
| Écran TITAN+ iPhone | prix et période d'Apple, essai gratuit jamais montré comme le prix, « Restaurer », « Gérer », message clair si un autre magasin porte déjà l'abonnement | à voir sur iPhone |
| Signaler et Bloquer | un seul bouton drapeau, libellé lisible par VoiceOver (« Options pour … : signaler ou bloquer »), confirmation avant de bloquer | à voir sur iPhone |
| Publicité | emplacement stable, jamais de saut de mise en page à l'échec, badge « Annonce », jamais pendant une séance | à voir sur iPhone |

## 2. Accessibilité

Vérifié par le code et les tests : les nouveaux boutons portent un libellé lisible ; les nouveaux textes existent en
FR, EN et DE (0 traduction manquante) ; les messages d'état de l'achat, du bonus publicitaire et du mot de passe oublié
sont annoncés comme alertes ; le signalement et le blocage passent par les boîtes de dialogue du système, avec une
confirmation avant de bloquer.

Non vérifié, faute d'appareil : VoiceOver réel, ordre de lecture, Dynamic Type sur tous les écrans, contraste mesuré,
« Réduire les animations », clavier et champs de saisie, zones tactiles sous le pouce. Ces points sont des preuves
physiques : aucune simulation ne les remplace (registre : C2-17, REPO-C3-04).

## 3. Mesures D1

D1 a mesuré le Web et Android. Aucune mesure iPhone n'existe : temps de lancement, mémoire, fluidité, consommation
(C3-25, D1-05). E3 n'a ajouté aucun chiffre et n'en invente aucun.

Ce que E3 peut dire du coût de ses ajouts, par lecture du code : sans les commutateurs de build, aucun module
publicitaire n'est lié et aucun composant ne s'exécute ; avec eux, l'horloge de cadence n'utilise qu'un écouteur d'état
de l'application et aucune minuterie permanente n'est créée en dehors de la fenêtre d'affichage d'une bannière.
