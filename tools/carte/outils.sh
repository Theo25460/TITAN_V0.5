#!/usr/bin/env bash
# N3 : les outils de la carte sur une machine GitHub, chacun dans une version exacte. Go vérifie l'empreinte de pmtiles dans son registre public,
# pip celles de requirements.txt.
set -euo pipefail
GOBIN="$RUNNER_TEMP/carte-bin" go install "github.com/protomaps/go-pmtiles@${PMTILES_VERSION:?}"
python3 -m venv "$RUNNER_TEMP/carte-python"
"$RUNNER_TEMP/carte-python/bin/pip" install --quiet --require-hashes --only-binary :all: -r tools/carte/requirements.txt
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium
{ echo "PMTILES=$RUNNER_TEMP/carte-bin/go-pmtiles"; echo "PYTHON=$RUNNER_TEMP/carte-python/bin/python"; } >> "$GITHUB_ENV"
