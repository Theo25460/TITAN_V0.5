#!/usr/bin/env bash
# E4.1 — contrôles rapides et déterministes du candidat (à lancer depuis la racine du dépôt, dépendances installées).
# Chaque ligne affiche « OK » ou « ÉCHEC » et le code de retour. Résultats attendus sur le SHA du manifeste entre crochets.
# Durée : environ 10 à 15 minutes sur 2 cœurs. La suite navigateur complète (≈ 1 h) n'est pas incluse : `pnpm run test:e2e`.
set -u
cd "$(git rev-parse --show-toplevel)"
LOG="${TMPDIR:-/tmp}/titan-e4-verify"; mkdir -p "$LOG"
fail=0
step() { local name="$1"; shift; if "$@" >"$LOG/$name.log" 2>&1; then echo "OK      $name"; else echo "ÉCHEC   $name (code $?, journal $LOG/$name.log)"; fail=1; fi; }
echo "SHA $(git rev-parse HEAD)"
step ancestry      bash -c 'for s in 63cb8e4b 536d4091 694453e9 4094de09 76345cca; do git merge-base --is-ancestor $s HEAD || exit 1; done'   # [OK]
step root-tests    pnpm test                                    # [1 411 tests, 0 échec]
step typecheck     pnpm run typecheck                           # [0 erreur]
step build         pnpm run build
step audit         pnpm run audit
step release-check pnpm run release-check
step sql-bench     pnpm run test:db                             # [OK: migrations and tests passed]
step sql-proposed  bash tools/db/test-proposed.sh               # [canonical tests: 163/163 passed, OK]
step mobile-tsc    bash -c 'cd mobile && npm run typecheck'
step mobile-i18n   bash -c 'cd mobile && npm run i18n:check'
step ios-preflight bash -c 'cd mobile && node scripts/ios-preflight.mjs'   # [16 contrôles de configuration]
step ios-ads       bash -c 'cd mobile && npm run ios:ads:check'           # [fichier vide mais valide]
step e4-targeted   bash -c 'cd mobile && TZ=UTC npx --no-install jest --ci --runInBand --forceExit __tests__/storageQuota.test.ts __tests__/forgotPassword.test.tsx'   # [9 tests]
step e2-probe-auth bash -c 'cd mobile && npx --no-install jest --runInBand --config ../docs/v2/e-final/e2/auth/jest.android.json'   # [5 tests]
step registry      python3 docs/v2/e-final/tools/build_registry.py --check   # [register up to date]
echo "Jest mobile complet (≈ 5 à 10 min) : cd mobile && TZ=UTC npx --no-install jest --ci --runInBand --forceExit   [205 suites, 1 768 tests]"
exit $fail
