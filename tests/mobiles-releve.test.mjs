import assert from "node:assert/strict";
import test from "node:test";
import { borner, demarrer, fenetreEtrangere, sansBlocage, servicesRedemarres } from "./mobiles/releve.mjs";

const fenetre = (nom, attendre = "Wait") => `<hierarchy rotation="0"><node index="0" text="${nom} isn&apos;t responding" resource-id="android:id/alertTitle" package="android" bounds="[60,900][1020,980]" /><node index="0" text="Close app" resource-id="android:id/aerr_close" package="android" bounds="[60,1000][1020,1120]" /><node index="1" text="${attendre}" resource-id="android:id/aerr_wait" package="android" bounds="[60,1120][1020,1240]" /></hierarchy>`;

test("la fenêtre d'une autre application bloquée est reconnue, avec le point où toucher « Attendre »", () => {
  assert.deepEqual(fenetreEtrangere(fenetre("Pixel Launcher")), { nom: "Pixel Launcher", x: 540, y: 1180 });
});

test("Chrome bloqué n'est jamais écarté : c'est un défaut que l'essai doit voir", () => {
  assert.equal(fenetreEtrangere(fenetre("Chrome")), null);
});

test("la page de TITAN, un relevé vide ou une fenêtre sans « Attendre » ne sont pas touchés", () => {
  for (const releve of ["", '<node text="TITAN isn&apos;t responding" package="com.android.chrome" bounds="[0,0][10,10]" />', fenetre("Pixel Launcher").replace("android:id/aerr_wait", "autre")]) assert.equal(fenetreEtrangere(releve), null);
});

const jamais = () => new Promise(() => {});

test("une attente sans réponse devient un échec qui dit où ; une réponse ou une erreur passent telles quelles", async () => {
  await assert.rejects(borner("la page répond", jamais, 20), /^Error: la page répond : aucune réponse en 0,02 s$/);
  assert.equal(await borner("la page répond", async () => 3, 1000), 3);
  await assert.rejects(borner("la page répond", async () => { throw new Error("page fermée"); }, 1000), /^Error: page fermée$/);
});

test("Chrome qui ne répond pas à son démarrage est relancé une seule fois, après avoir dit pourquoi", async () => {
  let lances = 0, dits = 0;
  const muet = async (e) => { dits++; assert.match(e.message, /Chrome démarre/); };
  assert.equal(await demarrer(() => (++lances === 1 ? jamais() : Promise.resolve("ouvert")), muet, 20), "ouvert");
  assert.deepEqual([lances, dits], [2, 1]);
  lances = dits = 0;
  await assert.rejects(demarrer(() => { lances++; return jamais(); }, muet, 20), /aucune réponse/);
  assert.deepEqual([lances, dits], [2, 1], "deux démarrages muets sont un échec");
  lances = dits = 0;
  await assert.rejects(demarrer(async () => { lances++; throw new Error("aucun Chrome"); }, muet, 20), /aucun Chrome/);
  assert.deepEqual([lances, dits], [1, 0], "une vraie erreur n'est pas reprise");
});

/** Une ligne du journal d'Android : l'application nommée ne répondait plus. */
const anr = (heure, application) => `12-26 ${heure} I/am_anr  (  517): [0,3175,${application},-1194836283,Input dispatching timed out]`;

test("Chrome jugé bloqué par Android pendant son démarrage est relancé une fois, qu'il réponde ensuite ou qu'il soit déjà fermé", async () => {
  for (const premier of [async () => "ouvert, mais bientôt fermé", async () => { throw new Error("Target page, context or browser has been closed"); }]) {
    let journal = "", lances = 0;
    const dits = [];
    const lancer = () => sansBlocage(() => { if (++lances > 1) return Promise.resolve("ouvert"); journal = anr("17:02:11.500", "com.android.chrome"); return premier(); }, async () => journal);
    assert.equal(await demarrer(lancer, async (e) => dits.push(e.message), 1000), "ouvert");
    assert.equal(lances, 2);
    assert.match(dits.join(), /^Chrome démarre : Android l'a jugé bloqué.*17:02:11\.500/);
  }
});

test("un second blocage de Chrome est un échec ; celui d'une autre application, ou une autre erreur, ne donne pas de nouveau départ", async () => {
  let journal = "", lances = 0;
  const essai = (faire) => { lances = 0; return demarrer(() => sansBlocage(() => { lances++; return faire(); }, async () => journal), async () => {}, 1000); };
  await assert.rejects(essai(async () => { journal += `${anr(`17:02:1${lances}.000`, "com.android.chrome")}\n`; }), /jugé bloqué/);
  assert.equal(lances, 2);
  assert.equal(await essai(async () => { journal += anr("17:03:00.000", "com.google.android.apps.nexuslauncher"); return "ouvert"; }), "ouvert");
  assert.equal(lances, 1);
  await assert.rejects(essai(async () => { throw new Error("aucun Chrome"); }), /^Error: aucun Chrome$/);
  assert.equal(lances, 1);
});

/** Le journal d'Android quand les services Google démarrent, s'arrêtent, puis repartent (relevé du 27/12). */
const service = (heure, etiquette, suite) => `12-27 ${heure} I/${etiquette}(  519): [0,1426,${suite}]\n`;
const DEPART_GOOGLE = service("18:17:52.143", "am_proc_start", "10131,com.google.android.gms.persistent,broadcast,{com.google.android.gms/x}");
const ARRET_GOOGLE = service("18:18:55.684", "am_proc_died", "com.google.android.gms.persistent,0,3");
const RETOUR_GOOGLE = service("18:18:55.716", "am_proc_start", "10131,com.google.android.gms.persistent,service,{com.google.android.gms/x}");

test("l'essai attend que les services Google aient redémarré, et pas seulement qu'ils se soient arrêtés", async () => {
  const releves = [DEPART_GOOGLE, DEPART_GOOGLE + ARRET_GOOGLE, DEPART_GOOGLE + ARRET_GOOGLE + RETOUR_GOOGLE];
  let lus = 0;
  assert.equal(await servicesRedemarres(async () => releves[Math.min(lus++, 2)], 1000, 1), true);
  assert.equal(lus, 3);
});

test("un téléphone dont les services Google ne redémarrent pas, ou un autre service, ne bloque pas l'essai : la limite est dite", async () => {
  const autre = service("18:18:55.664", "am_proc_died", "com.google.android.gms,0,3") + service("18:18:55.966", "am_proc_start", "10131,com.google.android.gms,service,{com.google.android.gms/x}");
  for (const journal of ["", DEPART_GOOGLE, DEPART_GOOGLE + autre]) assert.equal(await servicesRedemarres(async () => journal, 20, 1), false);
});
