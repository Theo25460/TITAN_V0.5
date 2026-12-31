// tools/run-tests.mjs trouve les essais dans les dossiers. Un essai qui ne part plus ne se voit pas : ces contrôles le font échouer.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fichiersDe, repartir } from "../tools/run-tests.mjs";

const OUTIL = new URL("../tools/run-tests.mjs", import.meta.url).pathname;
const passe = 'import test from "node:test"; test("un", () => {}); test("deux", () => {});';
const echoue = 'import test from "node:test"; test("rouge", () => { throw new Error("cassé"); });';
function depot(t, fichiers) {
  const dossier = mkdtempSync(join(tmpdir(), "titan-essais-"));
  t.after(() => rmSync(dossier, { recursive: true, force: true }));
  for (const [nom, texte] of Object.entries({ "tests/e2e/_no-consent-banner.mjs": "", ...fichiers })) {
    mkdirSync(join(dossier, nom, ".."), { recursive: true });
    writeFileSync(join(dossier, nom), texte);
  }
  return dossier;
}
const lancer = (racine, ...args) => {
  const r = spawnSync(process.execPath, [OUTIL, ...args], { encoding: "utf8", env: { ...process.env, TITAN_ESSAIS_RACINE: racine, GITHUB_STEP_SUMMARY: "" } });
  return { code: r.status, texte: r.stdout + r.stderr, lignes: r.stdout.trim().split("\n") };
};

test("chaque fichier d'essai est trouvé, sans les fixtures ni les modules partagés", (t) => {
  const d = depot(t, { "tests/b.test.mjs": "", "tests/a.test.mjs": "", "tests/seo-guard-fixture.mjs": "", "tests/fixtures/x.json": "", "tests/e2e/z.e2e.mjs": "", "tests/e2e/_aventure.mjs": "", "tests/mobiles/serveur.mjs": "" });
  assert.deepEqual(fichiersDe("unitaires", d), ["tests/a.test.mjs", "tests/b.test.mjs"]);
  assert.deepEqual(fichiersDe("parcours", d), ["tests/e2e/z.e2e.mjs"]);
});

test("un essai rangé dans un dossier que personne ne lit est refusé, avec son nom", (t) => {
  for (const perdu of ["tests/lib/perdu.test.mjs", "tests/perdu.e2e.mjs", "tests/e2e/perdu.test.mjs", "tests/fixtures/a/perdu.test.mjs", "tests/perdu.test.js", "tests/e2e/perdu.e2e.js"]) {
    const d = depot(t, { "tests/a.test.mjs": passe, "tests/e2e/a.e2e.mjs": passe, [perdu]: passe });
    assert.throws(() => fichiersDe("unitaires", d), (e) => e.message.includes(perdu), perdu);
  }
});

test("les lots contiennent chaque parcours une seule fois, quel que soit leur nombre", () => {
  const liste = fichiersDe("parcours"), durees = JSON.parse(readFileSync(new URL("../tools/parcours-durees.json", import.meta.url), "utf8"));
  assert.ok(liste.length > 150);
  for (const n of [1, 2, 5, 8, 13]) {
    const lots = repartir(liste, durees, n);
    assert.equal(lots.length, n);
    assert.deepEqual(lots.flat().sort(), liste, `${n} lots`);
    assert.ok(lots.every((l) => l.length), `${n} lots : aucun n'est vide`);
  }
});

test("les lots sont équilibrés, et un fichier sans durée connue compte comme un fichier moyen", () => {
  const liste = ["tests/e2e/a.e2e.mjs", "tests/e2e/b.e2e.mjs", "tests/e2e/c.e2e.mjs", "tests/e2e/d.e2e.mjs"];
  assert.deepEqual(repartir(liste, { a: 90, b: 40, c: 30, d: 20 }, 2).map((l) => l.map((f) => f.at(-9))), [["a"], ["b", "c", "d"]]);
  const lots = repartir([...liste, "tests/e2e/neuf.e2e.mjs"], { a: 90, b: 40, c: 30, d: 20, parti: 500 }, 2);
  assert.deepEqual(lots.flat().sort(), [...liste, "tests/e2e/neuf.e2e.mjs"].sort(), "ni le nouveau ni le disparu ne change la liste");
  assert.deepEqual(repartir(liste, {}, 2).map((l) => l.length), [2, 2]);
});

test("un essai rouge, un fichier qui s'arrête et un fichier vide donnent un échec", (t) => {
  const vert = depot(t, { "tests/a.test.mjs": passe, "tests/b.test.mjs": passe });
  const r = lancer(vert, "unitaires");
  assert.equal(r.code, 0, r.texte);
  assert.match(r.texte, /2 fichiers, 4 essais/);
  for (const [nom, texte, dit] of [["rouge", echoue, /cassé/], ["arret", "process.exit(3);", /arret\.test\.mjs/], ["vide", "", /vide\.test\.mjs.*aucun essai/]]) {
    const f = lancer(depot(t, { "tests/a.test.mjs": passe, [`tests/${nom}.test.mjs`]: texte }), "unitaires");
    assert.notEqual(f.code, 0, nom);
    assert.match(f.texte, dit, nom);
  }
});

test("la raison d'un échec s'écrit tout de suite, pas seulement à la fin : un lot coupé à sa limite de temps la garde", (t) => {
  // 31/12/2026 : le lot du village a été coupé à 25 minutes. Un essai avait échoué vingt minutes plus tôt, et le journal ne disait pas pourquoi.
  const racine = depot(t, { "tests/a.test.mjs": `import test from "node:test"; test("rouge", () => { throw new Error("cassé"); }); test("ensuite", () => new Promise((r) => setTimeout(r, 300)));` });
  const { texte } = lancer(racine, "unitaires"), raison = texte.indexOf("cassé"), ensuite = texte.indexOf("✔ ensuite");
  assert.ok(raison >= 0 && ensuite >= 0, texte);
  assert.ok(raison < ensuite, texte);
});

test("un parcours part toujours avec le réseau coupé", (t) => {
  const d = depot(t, { "tests/e2e/_no-consent-banner.mjs": "globalThis.reseauCoupe = true;", "tests/e2e/a.e2e.mjs": 'import test from "node:test"; test("coupé", () => { if (!globalThis.reseauCoupe) throw new Error("réseau ouvert"); });' });
  assert.equal(lancer(d, "parcours").code, 0);
  assert.equal(lancer(d, "parcours", "tests/e2e/a.e2e.mjs").code, 0, "aussi pour un seul fichier");
});

test("une demande mal écrite est refusée au lieu de ne rien lancer", (t) => {
  const d = depot(t, { "tests/a.test.mjs": passe, "tests/e2e/a.e2e.mjs": passe });
  for (const args of [[], ["tout"], ["parcours", "--lot", "0/5"], ["parcours", "--lot", "6/5"], ["parcours", "--lot", "deux"], ["parcours", "--lot"], ["parcours", "--lots", "1/2"], ["parcours", "tests/e2e/absent.e2e.mjs"], ["unitaires", "tests/e2e/a.e2e.mjs"], ["parcours", "--a-la-fois", "0"], ["parcours", "--lot", "2/2"]]) {
    const r = lancer(d, ...args);
    assert.equal(r.code, 2, `${args.join(" ")} : ${r.texte}`);
  }
});

test("le bilan refuse un lot absent, un fichier oublié, un fichier joué deux fois et un lot rouge", (t) => {
  const d = depot(t, { "tests/e2e/a.e2e.mjs": passe, "tests/e2e/b.e2e.mjs": passe, "tests/e2e/c.e2e.mjs": passe });
  const rapports = join(d, "rapports");
  mkdirSync(rapports);
  for (const n of [1, 2]) assert.equal(lancer(d, "parcours", "--lot", `${n}/2`, "--rapport", join(rapports, `lot-${n}.json`)).code, 0);
  const bon = lancer(d, "bilan", "parcours", rapports);
  assert.equal(bon.code, 0, bon.texte);
  assert.match(bon.texte, /3 fichiers, 6 essais/);
  const un = join(rapports, "lot-1.json"), original = readFileSync(un, "utf8"), autre = JSON.parse(readFileSync(join(rapports, "lot-2.json"), "utf8"));
  const avec = (changer) => { const o = JSON.parse(original); changer(o); writeFileSync(un, JSON.stringify(o)); const r = lancer(d, "bilan", "parcours", rapports); writeFileSync(un, original); assert.equal(r.code, 1, r.texte); return r.texte; };
  assert.match(avec((o) => { o.fichiers.pop(); }), /jamais joué/);
  assert.match(avec((o) => { o.fichiers.push(autre.fichiers[0]); }), /joué 2 fois/);
  assert.match(avec((o) => { o.code = 1; }), /lot 1\/2 en échec/);
  assert.match(avec((o) => { o.lot = "2/2"; }), /lot 1\/2 absent/);
  rmSync(un);
  assert.match(lancer(d, "bilan", "parcours", rapports).texte, /lot 1\/2 absent/);
  for (const f of readdirSync(rapports)) rmSync(join(rapports, f));
  assert.equal(lancer(d, "bilan", "parcours", rapports).code, 1, "aucun rapport : rien n'est prouvé");
});
