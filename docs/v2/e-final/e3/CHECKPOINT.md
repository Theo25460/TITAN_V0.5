# E3 — Point de reprise (état final après la finalisation du 08/12/2026)

- Branche locale `audit/e3-ios-fable`, non publiée. Base `5bbedc5` (E1 `63cb8e4` + C3 `4094de0` + E2 public `388689f`).
- Dernier SHA de code : `1c3ead5b`. Verdict : TERMINÉ SUR LE PÉRIMÈTRE AUDIT ET DÉVELOPPEMENT (`FINAL_VERDICT.md`).
- Rien n'est fusionné, publié, migré, activé ni dépensé. E4 n'a pas été lancé.

## Fait et testé

Achats Apple (serveur et application), modération, publicité AdMob iPhone, récompense par SSV, récupération de compte,
session après réinstallation, textes iPhone, en-tête client, workflow TestFlight, scan en clair, manifeste de
confidentialité, registre commun (81 lignes E3), rapports de ce dossier. Finalisation : voir `FINAL_VERDICT.md` §2.

## Reste à faire, dans l'ordre

1. Propriétaire : `IOS_OWNER_HANDOFF.md` §0 à §7 (comptes, migrations, build signé, recette iPhone).
2. Défaut ouvert E3-26 (récit live EN/DE) : traduire par `LiveText.voie` / clés `live.voie.*` — aucune dépendance externe.
3. E4 : vérifications transversales de `FINAL_VERDICT.md` §5 et relecture des changements partagés (`CHANGES.md` §3).
4. Si une session E3 reprend avec un Mac ou un iPhone : dérouler `IOS_OWNER_HANDOFF.md` §7 et passer les lignes
   bloquées du registre une par une.

## Commandes de contrôle

```bash
cd mobile && npx tsc --noEmit && npx jest --ci --forceExit && npm run i18n:check && npm run ios:ads:check
```

```bash
pnpm test
```

```bash
bash tools/db/test-proposed.sh
```

```bash
python3 docs/v2/e-final/tools/build_registry.py --check
```

## Régénérer les registres E3

Les décisions E3 sont dans `../registry-sources/E3-rows.csv` et `E3-decisions.csv` ; le registre commun se reconstruit par
`python3 docs/v2/e-final/tools/build_registry.py`. `ANOMALIES.csv` est l'extrait des lignes dont `reconciled_by` vaut E3.
