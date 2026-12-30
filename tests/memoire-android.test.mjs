// Les limites de mémoire du village sur Android (mobile/e2e/memory.sh) : ce qui est tenu, son arrivée, sa montée, et les pages de fichiers. L'essai entier se joue
// sur un émulateur, avec un ancien défaut remis exprès (« fuite » dans mobile/e2e/run-emulator.sh) ; ici, seulement les comptes.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const source = fileURLToPath(new URL("../mobile/e2e/memory.sh", import.meta.url));
const juger = (...n) => { const { status, stdout } = spawnSync("bash", ["-euo", "pipefail", "-c", `. "$1"; shift; refuse essai "$@"`, "-", source, ...n.map(String)], { encoding: "utf8" }); return [status, stdout.trim().split("\n").filter(Boolean).length]; };

test("la mémoire tenue rend ce qu'elle a pris, à 80 Mo près, et ne monte plus ensuite de 40 Mo", () => {
  assert.deepEqual(juger(70000, 150000, 90000), [0, 0]);
  assert.deepEqual(juger(70000, 150001, 90000), [1, 1]);
  assert.deepEqual(juger(70000, 140000, 90000, 100000), [0, 0]);
  assert.deepEqual(juger(70000, 140001, 90000, 100000), [1, 1]);
});
test("un départ déjà lourd n'excuse pas une arrivée trop haute, et les pages de fichiers ont leur propre plafond", () => {
  assert.deepEqual(juger(160000, 170001, 90000), [1, 1]);
  assert.deepEqual(juger(70000, 100000, 160001), [1, 1]);
});
