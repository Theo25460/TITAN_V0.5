# E3 — Point de reprise (mis à jour au fil de la mission)

- Branche locale `audit/e3-ios-fable` (non publiée). Base : fusion `8745e52` (E1 `63cb8e4` + C3 `4094de0`), puis `5bbedc5` (branche publique E2 `388689f`).
- Modèle : Claude Fable 5.2, effort élevé, session cloud Linux (ni Mac, ni Xcode, ni iPhone, ni compte Apple ou AdMob).
- Rien n'est fusionné, publié, migré ni activé. Les migrations sont dans `supabase/proposed/` (non appliquées).

## Fait et testé (voir `git log`)

1. Fuseau des tests Jest (`178e964`).
2. Achats Apple : serveur (`78674e6`) et client iOS (`64163a2`).
3. Modération : migration proposée (`978e2b2`) et contrôles Signaler/Bloquer (`3d1afbb`).
4. En-tête `x-titan-client` iOS (`303709c`).
5. Récompense publicitaire côté serveur, SSV AdMob (`faf0374`).

## En cours / à faire dans l'ordre

1. AdMob iOS côté app : configuration, cadence 210 s, emplacements, consentement, récompensée.
2. Récupération de compte iOS (liens profonds), finitions de langue, workflow TestFlight manuel.
3. Livrables `docs/v2/e-final/e3/`, registre, compte rendu dans l'onglet E3.

## Commandes de contrôle

```bash
cd mobile && npx tsc --noEmit && npx jest --ci --forceExit
```

```bash
pnpm test
```

```bash
bash tools/db/test-proposed.sh
```
