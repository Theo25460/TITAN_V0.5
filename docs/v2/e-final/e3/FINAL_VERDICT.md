# E3 — Verdict final iOS

**Verdict : PARTIEL.** Date : 08/12/2026. Modèle : Claude Fable 5.2, effort élevé, session cloud Linux.

- **CODE TERMINÉ** pour les quatre priorités : achats Apple (A1), modération (A7), publicité AdMob iPhone (§17),
  récupération de compte (§16), plus le workflow TestFlight manuel.
- **VALIDATION APPLE ET ADMOB EN ATTENTE** : aucun Mac, aucun iPhone, aucun compte Apple ni AdMob. Aucune preuve
  physique n'a été remplacée par une simulation.
- L'application iPhone ne peut pas être dite « prête à soumettre » tant que la recette sur iPhone n'est pas faite.

Branche locale `audit/e3-ios-fable`, **non publiée**. Aucune PR. Rien n'est fusionné, migré, activé ni dépensé.
E4 n'a pas été lancé.

## 1. Chiffres

| | |
|---|---|
| Base | `5bbedc5` = E1 `63cb8e4` + C3 `4094de0` + branche publique E2 `388689f` (D1 `adf0112` inclus) |
| Dernier SHA de code | `17ab9c7` (le SHA du commit des rapports est donné dans le compte rendu de l'onglet E3) |
| Tests | Jest 201 suites, 1 743 tests ; racine 1 404 tests ; SQL 163 sur 163 ; 0 échec |
| Lignes du registre traitées par E3 | 72 (54 reçues, 18 ouvertes par E3) |
| Fermées | 22 : 17 corrigées et retestées, 2 déjà résolues, 3 non applicables |
| Transmises (EN COURS) | 20 : 16 à E4, 4 au propriétaire |
| Bloquées par l'extérieur | 30 : 29 au propriétaire, 1 à E4 |
| P1 encore ouverts | 11 |

## 2. Ce qui est fermé

C1-04, C1-07, C1-11, C1-12, C1-13, C1-15, C2-22, C3-12, C3-14, C3-15, C3-17, D1-18, REPO-C2-04, REPO-C2-09,
REPO-C2-15, REPO-C3-10, REPO-C3-15, REPO-C3-17, REPO-C3-18, REPO-C3-23, E3-15, E3-16.

« Fermé » veut dire : prouvé par un test automatique sur le candidat, ou tranché par une décision écrite (C3-14,
REPO-C3-17, REPO-C2-15), ou porté par un document contrôlé (C3-17). Pour C1-04 et REPO-C3-10 le code est fermé ; leur
validation réelle est une autre ligne (E3-01, E3-05), ouverte.

## 3. Les 11 P1 ouverts

| Id | Ce qui manque | Qui |
|---|---|---|
| E3-01 | achats prouvés en bac à sable Apple | propriétaire |
| E3-02 | migrations proposées appliquées en production | propriétaire |
| E3-03 | AdMob iPhone configuré, annonces de test vues | propriétaire |
| E3-04 | « Mot de passe oublié » reçu sur iCloud et Outlook depuis un iPhone | propriétaire |
| E3-05 | première exécution du workflow TestFlight | propriétaire |
| C1-01 | validation de la V2.0 | propriétaire |
| C1-10, REPO-D1-18 | GPS écran verrouillé sur iPhone | propriétaire |
| C2-17 | VoiceOver, grande taille de texte, clavier sur iPhone | propriétaire |
| D1-05 | correctifs D1 recettés sur iPhone | propriétaire |
| REPO-C3-04 | 17 parcours sur deux iPhone en trois langues | propriétaire |

## 4. Transmis à E4 (sans le lancer)

C2-08, C2-11, C2-12, C2-14, C2-18, C3-13, REPO-C2-03, REPO-C2-07, REPO-C2-11, REPO-C3-16, E3-06 (page
d'administration des signalements), E3-07 (le paiement Web ne refuse pas un abonné App Store), E3-09, E3-10 (candidat
privé E2 `2e01d77` introuvable, non intégré), E3-12 (surfaces sociales sans Signaler/Bloquer), E3-13 (relecture
fichier par fichier), E3-17.

À relire par E4 : les changements partagés de `CHANGES.md` §3.

## 5. Limites de cet audit

- Relecture ligne à ligne non terminée : 5 682 lignes déclarées lues sur 134 214 du périmètre (`COVERAGE.json`).
  421 fichiers restent NON LU.
- Aucune mesure de performance iPhone, aucune mesure de jetons.
- Le candidat privé E2 n'a pas été vu ; seule la branche publique E2 est fusionnée.
- Les règles d'Apple ont été relues par extraction ciblée, pas mot à mot en entier.
- Des choix ont été pris par délégation (bonus, cadence, annonces non personnalisées, écart iPhone SE) : `CHANGES.md` §2.

## 6. Pour reprendre

```bash
git fetch /chemin/vers/titan-e3-ios.bundle audit/e3-ios-fable:audit/e3-ios-fable
```

```bash
cd mobile && npx tsc --noEmit && npx jest --ci --forceExit
```

Suite pour le propriétaire : `IOS_OWNER_HANDOFF.md`, dans l'ordre.
