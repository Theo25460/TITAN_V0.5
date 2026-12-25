# Protections GitHub : gestes du propriétaire

Écrit par la mission R1 le 25/12/2026. Ces réglages se font à la main dans GitHub : aucun fichier du dépôt ne peut les poser. Compter une
demi-heure. Dépôt : `Theo25460/TITAN_V0.5`. Les noms de menus sont ceux de GitHub en anglais ; ils peuvent changer.

L'ordre compte pour les points 2 et 3 : le workflow Android de `main` lit encore les secrets du dépôt tant que `design/hd3` n'y est pas fusionnée.

## 1. Règle sur `main` (tout de suite)

Settings › Rules › Rulesets › New branch ruleset.

- [ ] Nom : `main`. Enforcement status : **Active**. Bypass list : vide.
- [ ] Target branches : *Include default branch*.
- [ ] Cocher **Restrict deletions** et **Block force pushes**.
- [ ] Cocher **Require a pull request before merging**. Approbations requises : 0 si une seule personne travaille sur le dépôt (GitHub ne permet
      pas d'approuver sa propre demande), 1 sinon.
- [ ] Cocher **Require status checks to pass** et ajouter exactement ces quatre contrôles :
      `Tests et build public`, `Fichiers modifiés`, `Parcours navigateur (Playwright)`, `Migrations sur une replique vide (Postgres 17.6)`.
- [ ] Ne pas rendre obligatoires les contrôles Android, iOS et WebKit : ils ne partent que si leurs fichiers changent, et une demande sans rapport
      resterait bloquée.

Vérifier : une poussée directe sur `main` est refusée.

## 2. Environnement `play-upload` (avant le prochain build signé)

Settings › Environments › New environment, nom exact : `play-upload`.

- [ ] **Required reviewers** : toi. Laisser *Prevent self-review* décoché si tu lances toi-même les builds. Chaque signature avec la clé d'envoi attendra ton accord.
- [ ] **Deployment branches and tags** : *Selected branches*, ajouter `main` seulement.
- [ ] Environment secrets : créer `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` et `ANDROID_KEY_PASSWORD`, avec les valeurs gardées dans ton
      gestionnaire de mots de passe (GitHub ne les réaffiche pas).

Le créer avant le premier lancement : si un workflow demande un environnement qui n'existe pas, GitHub le crée **sans aucune protection**.

## 3. Retirer les trois secrets du dépôt (après la fusion de `design/hd3` dans `main`)

- [ ] Lancer **Android natif (React Native)** depuis `main` avec `signing = upload`, approuver, vérifier que l'artefact `titan-android-<code>-upload` arrive.
- [ ] Settings › Secrets and variables › Actions : supprimer les trois mêmes noms au niveau du dépôt.

Vérifier : le même lancement depuis une autre branche est refusé à l'étape de signature.

## 4. Analyse et alertes (tout de suite, gratuites sur un dépôt public)

Settings › Advanced Security (ou *Code security*).

- [ ] **Secret scanning** (analyse des secrets) : activer.
- [ ] **Push protection** (protection à l'envoi) : activer. Une poussée qui contient un secret connu est refusée.
- [ ] **Dependabot alerts** et **Dependabot security updates** : activer.
- [ ] **Private vulnerability reporting** (signalement privé) : activer. `SECURITY.md` y renvoie déjà.

Au premier balayage, GitHub peut signaler des valeurs de test ou des clés publiques : `tools/history-scan-known.json` liste celles qui sont connues.

## 5. Permissions des workflows

Settings › Actions › General.

- [ ] Workflow permissions : **Read repository contents and packages permissions**.
- [ ] Décocher **Allow GitHub Actions to create and approve pull requests**.

## Ce que le dépôt garantit déjà

`tests/workflows-supply-chain.test.mjs` échoue si une action n'est pas fixée par l'empreinte de son commit, si un outil est téléchargé sans version ou
envoyé directement dans un terminal, ou si la clé d'envoi est lue hors d'un travail `play-upload`.

Mettre à jour une action : remplacer l'empreinte **et** la version écrite à côté, partout à la fois. L'empreinte d'une version se lit avec
`git ls-remote --tags https://github.com/<action> 'v4*'` (prendre la ligne terminée par `^{}` quand elle existe).
