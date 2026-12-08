# E3 — Verdict final iOS

**Verdict : TERMINÉ SUR LE PÉRIMÈTRE AUDIT ET DÉVELOPPEMENT.** Date : 08/12/2026 (finalisation du soir).
Modèles : Claude Fable 5.2 (premier passage, jusqu'à `88d188e`), Claude Opus 5.5 (finalisation). Session cloud Linux.

Ce verdict veut dire : tout ce qui se corrige ou se prépare sans compte Apple, sans compte AdMob, sans iPhone et sans
accord de production est fait, testé et livré. Il ne veut **pas** dire « prêt à soumettre » : les validations Apple et
AdMob, la recette sur iPhone et les écritures en production restent à faire, et seul le propriétaire peut les faire.
Un défaut technique reste ouvert et est nommé ci-dessous (b).

Branche locale `audit/e3-ios-fable`, **non publiée**, livrée en lot Git (`titan-e3-ios.bundle`). Aucune PR. Rien n'est
fusionné, migré, activé, publié ni dépensé. E4 n'a pas été lancé.

## 1. Chiffres

| | |
|---|---|
| Base | `5bbedc5` = E1 `63cb8e4` + C3 `4094de0` + branche publique E2 `388689f` (D1 `adf0112` inclus) |
| Dernier SHA de code | `1c3ead5b` (le SHA du commit des rapports est donné dans le compte rendu de l'onglet E3) |
| Tests | Jest 204 suites, 1 762 tests ; racine 1 411 tests ; SQL 163 sur 163 ; 0 échec ; TypeScript 0 erreur ; 0 traduction manquante |
| Contrôles iOS sur Linux | pré-contrôle 36/36 (build par défaut) et 39/39 (pub de test + achats) ; bundle iOS 12,8 Mo sans secret serveur |
| Lignes du registre traitées par E3 | 81 (55 reçues, 26 ouvertes par E3) |
| Fermées | 43 : 37 corrigées et retestées, 2 déjà résolues, 4 non applicables |
| Bloquées par l'extérieur | 33 : 32 au propriétaire, 1 à E4 (branche privée E2 introuvable) |
| En cours | 5 : 4 à E4, 1 au propriétaire (confirmer les choix délégués) |
| P1 encore ouverts | 11, tous externes (compte, appareil ou accord) |
| Relecture | 51 fichiers propres à iOS ou à risque relus en entier, 121 fichiers modifiés ; balayages automatiques sur tout le code ; 15 391 lignes déclarées lues sur 139 342 du périmètre (`COVERAGE.json`) |

## 2. (a) Travaux d'audit et de développement réalisés

Premier passage : achats App Store (StoreKit 2 + vérification serveur), modération (filtre, signalement, file),
publicité AdMob iPhone derrière commutateur, bonus publicitaire accordé par le serveur, « Mot de passe oublié » avec
renvoi, session effacée après réinstallation, workflow TestFlight manuel et protégé, scan de secrets avant signature.

Finalisation (10 commits, `2e266c41` → `1c3ead5b`) :

- **Sécurité, iPhone** : trousseau accessible après premier déverrouillage et jamais copié vers un autre appareil
  (E3-19) ; bouton Google réservé à Android, règle 4.8 (E3-25).
- **Achats** : « déjà possédé », pannes réseau et magasin, transaction terminée seulement après enregistrement serveur,
  compte découverte invité à sauvegarder son compte (E3-22) ; offres Coach et gestion de l'abonnement avant suppression
  sur iPhone (E3-17).
- **AdMob prêt pour demain** : un seul fichier `mobile/config/ios-admob.json` + `npm run ios:ads:check` qui refuse
  identifiants Android, de démonstration ou d'un autre éditeur (E3-23). Architecture et modèle publicitaire inchangés.
  UUID du compte transmis à Google par le rappel SSV déclaré dans `ADMOB_IOS.md` §6.
- **Modération** : page d'administration « Signalements des membres » (E3-06) ; Signaler/Bloquer sur Duo, cordée,
  clubs, intentions et athlètes du coach (E3-12).
- **Expérience** : clavier qui ne masque plus le champ (E3-20) ; adresse du support si aucune app Mail (E3-24) ;
  scène de niveau sur petit écran (C2-14) ; carte de partage traduite ajustée (C2-11) ; action du rappel enregistrée.
- **Langues et conformité 2.3.10** : aucun texte iPhone ne renvoie à Android ni à Santé Connect (E3-21) ; 280 textes
  d'aventure traduits ; noms et accroches des 20 voies live ; suggestion d'exercice, note OpenStreetMap, 69 littéraux
  justifiés un par un (C2-12, C2-18).
- **Règles d'Apple** lues en entier (version du 16 octobre 2026) ; conformité revue (C3-22).
- **Outillage** : base de test SQL en UTC (E3-09).

## 3. (b) Défauts techniques encore ouverts

| Id | Défaut | Pourquoi pas fait | Suite |
|---|---|---|---|
| E3-26 (et C2-08, REPO-C2-03) | en anglais et en allemand, le récit des séances live (missions, événements, curiosités, phrases calmes, signature, artefact, gardien : environ 310 textes) reste en français | volume éditorial non traité dans la session ; aucune dépendance externe ; mécanisme prêt (`LiveText.voie`, clés `live.voie.*`) | traduire par le même mécanisme, puis relecture EN/DE |
| — (C2-18, Android) | `playBilling.ts:91` « Essai gratuit, puis … » en français en EN/DE, Android seulement | hors iPhone, fichier aussi touché par le candidat privé E2 | périmètre Android / E4 |

Aucun autre défaut connu ne reste ouvert dans le code iPhone.

## 4. (c) Manipulations réservées au propriétaire

Dans l'ordre de `IOS_OWNER_HANDOFF.md` : migrations proposées en production et instruction D1 (E3-02, E3-08) ; drapeaux
`content_report_v1` et `guild_report_v1` avant soumission ; abonnements App Store Connect, clé serveur, bac à sable
(E3-01) ; application et cinq blocs AdMob, fichier `ios-admob.json`, `npm run ios:ads:check -- --live`, confidentialité de
l'app (E3-03, E3-11) ; Team ID et liens universels (C1-06) ; premier workflow TestFlight (E3-05) ; « Mot de passe
oublié » sur iCloud et Outlook (E3-04) ; recette sur iPhone (GPS écran verrouillé, VoiceOver, Dynamic Type, captures,
D1) ; fiche et notes du build soumis (E3-14) ; confirmer les choix délégués (E3-18) ; valider la V2.0 (C1-01) ;
autoriser la publication de la branche (C1-02, C3-13, C3-23).

## 5. (d) Vérifications transversales pour E4 (assemblage E1/E2/E3)

- Intégrer le candidat privé E2 `2e01d77` (E3-10) et relire les fichiers partagés de `CHANGES.md` §3 contre lui
  (`playBilling.ts`, `AdBanner.tsx`, `useAds.ts`, écrans communautaires, `secureStorage.ts`).
- Relecture croisée du code commun aux trois plateformes, non relu ligne à ligne par E3 (E3-13).
- Rejouer les quatre suites sur le candidat assemblé ; relancer `android-native.yml` et `ios-native.yml` une fois la
  branche publiée.
- Avant toute réouverture du paiement Web : refuser un abonné App Store ou Google Play (E3-07).

## 6. Limites

- Aucun Mac, aucun iPhone, aucun compte Apple ni AdMob : aucune preuve physique n'a été remplacée par une simulation.
- Aucune mesure de performance iPhone, aucune mesure de jetons.
- Le code commun n'est pas relu ligne à ligne (voir §1, Relecture).

## 7. Pour reprendre

```bash
git fetch /chemin/vers/titan-e3-ios.bundle audit/e3-ios-fable:audit/e3-ios-fable
```

```bash
cd mobile && npx tsc --noEmit && npx jest --ci --forceExit && npm run ios:ads:check
```

Suite pour le propriétaire : `IOS_OWNER_HANDOFF.md`, dans l'ordre.
