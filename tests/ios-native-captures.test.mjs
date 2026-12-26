// F1 : les captures iPhone, sans attente perdue. L'étape du fichier de GitHub est jouée ici telle qu'elle est écrite, avec un faux Mac : on lit
// ce qu'elle demande au simulateur. Avant, elle fermait l'application avant de l'avoir jamais ouverte (de 2 à 19 minutes, pour s'entendre
// répondre « rien à fermer ») et gardait trois simulateurs allumés ensemble.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const FLUX = readFileSync(new URL("../.github/workflows/ios-native.yml", import.meta.url), "utf8");
const CAPTURES = ["large-ax5-de", "large-de", "large-en", "large-fr", "small-de", "small-en", "small-fr"];
/** Le script d'une étape, sans son retrait. */
function etape(nom) {
  const suite = FLUX.slice(FLUX.indexOf(`- name: ${nom}`)), corps = suite.slice(suite.indexOf("run: |\n") + 7).split("\n"), lignes = [];
  for (const l of corps) { if (l.trim() && !l.startsWith("          ")) break; lignes.push(l.slice(10)); }
  return lignes.join("\n");
}
/** Le faux Mac : trois modèles, l'iPhone 17 déjà allumé par l'étape d'avant. Chaque appel est noté ; une capture est un vrai fichier. */
const XCRUN = `#!/usr/bin/env bash
echo "\${*:2}" >> "$JOURNAL"
case "$2 $3" in
  "list devices") if [[ "$*" == *-j* ]]; then echo '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-26-2":[{"udid":"U17","name":"iPhone 17","state":"Booted"},{"udid":"UMAX","name":"iPhone 17 Pro Max","state":"Shutdown"}]}}'; else echo "TITAN SE (USE) (Shutdown)"; fi ;;
  "list runtimes") echo '{"runtimes":[{"platform":"iOS","identifier":"iOS-26-2"}]}' ;;
  "create "*) echo USE ;;
  "io "*) echo image > "$5" ;;
esac
exit 0
`;
function jouer(script) {
  const dossier = mkdtempSync(join(tmpdir(), "titan-ios-")), bin = join(dossier, "bin"), mobile = join(dossier, "mobile"), journal = join(dossier, "journal");
  try {
    mkdirSync(bin); mkdirSync(join(dossier, "ios-out")); mkdirSync(mobile);
    for (const f of ["simulator-launch.png", "simulator-launch-60s.png"]) writeFileSync(join(dossier, "ios-out", f), "image");
    writeFileSync(journal, "");
    const outils = { xcrun: XCRUN, sleep: '#!/usr/bin/env bash\necho "sleep $1" >> "$JOURNAL"\n', sips: "#!/usr/bin/env bash\nexit 0\n", shasum: "#!/usr/bin/env bash\necho 0123456789abcdef\n", base64: "#!/usr/bin/env bash\necho AAAA\n" };
    for (const [nom, texte] of Object.entries(outils)) { writeFileSync(join(bin, nom), texte); chmodSync(join(bin, nom), 0o755); }
    const r = spawnSync("bash", ["-e", "-c", script], { cwd: mobile, encoding: "utf8", env: { PATH: `${bin}:${process.env.PATH}`, HOME: dossier, JOURNAL: journal, APP: "TITAN.app" } });
    const shots = join(dossier, "ios-out", "shots");
    return { code: r.status, erreurs: r.stderr, captures: existsSync(shots) ? readdirSync(shots).map((f) => f.replace(".png", "")).sort() : [], appels: readFileSync(journal, "utf8").trim().split("\n") };
  } finally { rmSync(dossier, { recursive: true, force: true }); }
}
const { code, erreurs, captures, appels } = jouer(etape("Captures du build réel FR/EN/DE"));

test("les sept captures sont prises, chacune trente secondes après son lancement, dans sa langue", () => {
  assert.equal(code, 0, erreurs);
  assert.deepEqual(captures, CAPTURES);
  const photos = appels.flatMap((a, i) => (a.startsWith("io ") ? [appels.slice(i - 2, i + 1)] : []));
  assert.equal(photos.length, 7);
  for (const [ouvre, attend, prend] of photos) {
    const [, appareil, , fichier] = /^io (\S+) (screenshot) (\S+)$/.exec(prend), langue = /-(\w\w)\.png$/.exec(fichier)[1];
    assert.match(ouvre, new RegExp(`^launch ${appareil} fr\\.titanapp\\.app -AppleLanguages \\(${langue}\\) -AppleLocale ${langue}_`));
    assert.equal(attend, "sleep 30");
  }
  const tresGrand = appels.indexOf("ui UMAX content_size accessibility-extra-extra-extra-large");
  assert.ok(tresGrand > 0 && appels.findIndex((a) => a.includes("large-ax5-de")) > tresGrand, "la plus grande police est demandée avant sa capture");
});

test("l'application n'est fermée que si elle a été ouverte sur ce simulateur, et l'est toujours entre deux langues", () => {
  const ouverte = new Set();
  let fermetures = 0;
  for (const a of appels) {
    const [geste, appareil] = a.split(" ");
    if (geste === "terminate") { assert.ok(ouverte.has(appareil), `rien à fermer sur ${appareil}`); ouverte.delete(appareil); fermetures++; }
    if (geste === "launch") { assert.ok(!ouverte.has(appareil), `${appareil} : la langue d'avant est encore ouverte`); ouverte.add(appareil); }
  }
  assert.equal(fermetures, 5, "quatre lancements sur le grand écran, trois sur le petit");
});

test("un seul simulateur allumé à la fois", () => {
  let allumes = new Set(["U17"]);
  for (const a of appels) {
    const [geste, appareil] = a.split(" ");
    if (geste === "shutdown") { if (appareil === "all") allumes = new Set(); else allumes.delete(appareil); }
    if (geste === "boot") { allumes.add(appareil); assert.deepEqual([...allumes], [appareil], a); }
  }
  assert.deepEqual([...allumes], ["USE"]);
});

test("les autres étapes gardent leurs contrôles : le lancement, ses deux captures, la démonstration et les rapports de plantage", () => {
  const lancement = etape("Lancement dans le simulateur");
  for (const garde of ["sleep 25", "screenshot ../ios-out/simulator-launch.png", "launchctl list", "sleep 35", "screenshot ../ios-out/simulator-launch-60s.png", "crash report found"]) assert.ok(lancement.includes(garde), garde);
  assert.match(etape("Démonstration des composants"), /e2e\/demonstration-ios\.sh "\$UDID"/);
  assert.match(etape("Captures du build réel FR/EN/DE"), /crash report found after screenshots/);
});
