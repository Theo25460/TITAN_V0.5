// L8 (section 5, Planning : « Une séance proposée par un coach porte son portrait »). Un cas par essai : la ligne déjà là, sa ligne à elle,
// à accepter, déjà faite, passée, et tout ce qui efface la mémoire de l'appareil. Aucun mot libre du coach n'y entre.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url), ROOT = new URL("..", import.meta.url).pathname;
const boite = new Map(), ecoutes = {};
globalThis.localStorage = new Proxy({ getItem: (k) => (boite.has(k) ? boite.get(k) : null), setItem: (k, v) => boite.set(k, String(v)), removeItem: (k) => boite.delete(k) },
  { ownKeys: () => [...boite.keys()], getOwnPropertyDescriptor: (_c, k) => (boite.has(k) ? { enumerable: true, configurable: true, value: boite.get(k) } : undefined) });
globalThis.sessionStorage = { clear() {} };
globalThis.titanIcon = (n) => `<svg data-i="${n}"></svg>`;
globalThis.window = globalThis;
globalThis.addEventListener = (nom, f) => (ecoutes[nom] ||= []).push(f);
const annoncer = (nom) => (ecoutes[nom] || []).forEach((f) => f());
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
for (const f of ["core/sports-catalog", "core/sports", "training-store"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
globalThis.TitanWeekPlan = require("../js/core/week-plan.js");
globalThis.TitanPrevision = require("../js/core/prevision.js");
TitanSports.ensure();
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanObjectif = require("../js/app/objectif.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
const M = require("../js/app/coach-memoire.js"), V = require("../js/app/planning.js");
let compte = "u1";
globalThis.TitanData = { owner: () => compte };

const W = TitanWeekPlan, AUJ = TitanFormat.dateKey(new Date()), LUNDI = W.addDays(AUJ, 1); // sept jours à venir
const DEMAIN = LUNDI, NOM = "Hélène Marchetti", LIEN = { id: "l1", coach_name: NOM };
const jour = (plus = {}, k = DEMAIN) => ({ jour: k, index: 0, aujourdhui: false, passe: false, faites: [], prevues: [], ...plus });
const prevue = (plus = {}) => ({ id: `${LUNDI}/0`, jour: DEMAIN, sport: "running", minutes: 45, km: null, note: "Footing", titre: "Footing", etat: "avenir", candidats: [], ...plus });
const du = (plus = {}) => ({ id: "t1", title: "Côtes courtes", sport: "running", status: "accepted", planned_date: DEMAIN, instructions: "PRIVÉ 6 x 1 min", ...plus });
const retenir = (...taches) => M.retenir("u1", { liens: [LIEN], seances: { l1: taches } });
const semaine = (j) => V.joursHtml({ jours: [j] });
const lignes = (h) => [...h.matchAll(/class="lig pl-seance/g)].length, portraits = (h) => [...h.matchAll(/class="av pl-coach"/g)].length;
beforeEach(() => { boite.clear(); compte = "u1"; });

test("F3, acceptée un jour à venir où la personne a déjà ce sport, sans choix encore : une ligne, le titre et le portrait du coach, puis la séance de la personne", () => {
  retenir(du());
  const h = semaine(jour({ prevues: [prevue()] }));
  assert.equal(lignes(h), 1); assert.equal(portraits(h), 1);
  assert.match(h, /data-du-coach="accepted" data-seance-coach="t1"[\s\S]*Côtes courtes[\s\S]*et Footing, 45.min[\s\S]*pl-coach" aria-hidden="true">H<[\s\S]*proposée par Hélène Marchetti/);
  assert.doesNotMatch(h, /data-seance="/, "la fiche mène aux deux choix");
});
test("F3, aujourd'hui, ou deux séances à soi de ce sport : chacune a sa ligne et son titre ; le portrait n'est que sur celle du coach", () => {
  const chaque = [[{ aujourdhui: true }, [prevue({ jour: AUJ, etat: "aujourdhui" })], AUJ], [{}, [prevue(), prevue({ id: `${LUNDI}/1`, note: "Piste", titre: "Piste" })], DEMAIN]];
  for (const [plus, prevues, k] of chaque) {
    retenir(du({ planned_date: k }));
    const h = semaine(jour({ ...plus, prevues }, k));
    assert.equal(lignes(h), prevues.length + 1); assert.equal(portraits(h), 1);
    assert.match(h, /data-seance="[^"]+"[\s\S]*Footing[\s\S]*data-du-coach="accepted"[\s\S]*Côtes courtes[\s\S]*pl-coach" aria-hidden="true">H<[\s\S]*proposée par Hélène Marchetti/);
    assert.ok(h.indexOf("pl-coach") > h.indexOf("Côtes courtes"), "jamais sur « Footing »");
    assert.doesNotMatch(h, /et Footing/);
  }
});
test("acceptée et déjà posée sous son titre, par un autre appareil ou un programme : le portrait va sur cette ligne, aucune seconde ligne", () => {
  retenir(du());
  const h = semaine(jour({ prevues: [prevue({ note: "Côtes courtes", titre: "Côtes courtes" })] }));
  assert.equal(lignes(h), 1);
  assert.match(h, /data-seance="[^"]+"[\s\S]*Côtes courtes[\s\S]*pl-coach" aria-hidden="true">H<[\s\S]*proposée par Hélène Marchetti/);
});
test("deux lignes du même sport : le portrait va sur celle qui porte le titre du coach", () => {
  retenir(du());
  const h = semaine(jour({ prevues: [prevue(), prevue({ id: `${LUNDI}/1`, note: "Côtes courtes", titre: "Côtes courtes" })] }));
  assert.equal(portraits(h), 1);
  assert.ok(h.indexOf("pl-coach") > h.indexOf("Côtes courtes"), "sur la seconde ligne");
});
test("acceptée sans ligne prévue : elle a la sienne, qui mène à Mon coach", () => {
  retenir(du());
  const h = semaine(jour());
  assert.equal(lignes(h), 1); assert.equal(portraits(h), 1);
  assert.match(h, /href="\/coaching" data-du-coach="accepted"[\s\S]*Côtes courtes[\s\S]*Acceptée/);
  assert.doesNotMatch(h.replace(/<span class="hors-ecran">.*?<\/span>/g, ""), /Acceptée/, "rien à faire : le portrait suffit à l'œil, l'état se dit au lecteur d'écran");
  assert.doesNotMatch(h, /Repos/);
});
test("proposée : « À accepter » sur sa propre ligne, même un jour où ce sport est prévu", () => {
  retenir(du({ status: "proposed" }));
  const h = semaine(jour({ prevues: [prevue()] }));
  assert.equal(lignes(h), 2); assert.equal(portraits(h), 1);
  assert.match(h.replace(/<span class="hors-ecran">.*?<\/span>/g, ""), /data-du-coach="proposed"[\s\S]*À accepter/, "un geste est attendu : il se voit");
});
test("acceptée et le sport est fait : la ligne faite suffit", () => {
  retenir(du());
  const h = semaine(jour({ faites: [{ log: { id: "a", client_event_id: "a", sport: "running", unit: "km", val: 8, date: `${DEMAIN}T09:00:00Z`, details: { duration: 45 } }, prevue: "" }] }));
  assert.equal(lignes(h), 1); assert.equal(portraits(h), 0);
});
test("refusée, annulée, faite ou passée : rien ne se montre", () => {
  retenir(du({ id: "a", status: "declined" }), du({ id: "b", status: "cancelled" }), du({ id: "c", status: "completed" }), du({ id: "d", planned_date: W.addDays(AUJ, -1) }));
  assert.equal(portraits(semaine(jour())), 0);
  retenir(du());
  assert.equal(portraits(semaine(jour({ passe: true }))), 0, "un jour passé");
});
test("suivi en pause : ce qui attend une réponse ne se montre plus, une séance acceptée reste", () => {
  retenir(du({ id: "a", status: "proposed" }), du({ id: "b", title: "Rameur", sport: "rowing" }));
  M.retenir("u1", { liens: [{ ...LIEN, paused: true }] });
  assert.deepEqual(M.lire("u1").seances.map((s) => s.id), ["b"]); assert.equal(M.lire("u1").coachs.length, 1);
});
test("le mois : la puce porte le portrait, la petite case le dit", () => {
  retenir(du());
  const m = { mois: DEMAIN.slice(0, 7), semaines: [[jour()]] };
  assert.match(V.moisHtml(m, { today: AUJ, large: true }), /class="pl-puce prevue" href="\/coaching"[\s\S]*Côtes courtes[\s\S]*pl-coach[\s\S]*proposée par Hélène Marchetti/);
  assert.match(V.moisHtml(m, { today: AUJ, large: false }), /aria-label="[^"]*[Cc]ourse à pied prévue"/);
});
test("aucun mot libre du coach n'entre dans l'appareil : ni consigne, ni message", () => {
  retenir(du({ note: "PRIVÉ", history: [{ note: "PRIVÉ" }] }));
  assert.doesNotMatch([...boite.values()].join(), /PRIVÉ/);
  assert.deepEqual(Object.keys(JSON.parse([...boite.values()][0]).seances[0]).sort(), ["etat", "id", "jour", "lien", "sport", "titre"], "id : l'identité de la proposition, pas un mot");
});
test("arrêt du suivi, autre compte, déconnexion et « Vider le cache » effacent la mémoire", () => {
  retenir(du());
  M.retenir("u1", { liens: [] });
  assert.equal(portraits(semaine(jour())), 0, "suivi arrêté");
  retenir(du());
  globalThis.titanAccountTransition = { owner: "u2" }; compte = "u2"; annoncer("titan:account-changing");
  assert.equal([...boite.keys()].filter((k) => k.startsWith("titan_mon_coach")).length, 0, "changement de compte");
  compte = "u1"; retenir(du());
  globalThis.titanAccountTransition = { owner: null }; globalThis.state = { user: { id: "guest_x" } }; annoncer("titan:account-changed");
  assert.equal([...boite.keys()].filter((k) => k.startsWith("titan_mon_coach")).length, 0, "déconnexion");
  compte = "u1"; retenir(du());
  globalThis.titanSafeClearCache();
  assert.equal([...boite.keys()].filter((k) => k.startsWith("titan_mon_coach")).length, 0, "vider le cache");
});

/* ---------- Relecture du 24 décembre : une séance du coach a une place, et une seule ---------- */
const PV = TitanPrevision, OPT = { today: AUJ };
/** Le planning du compte, tel que la page le lit, avec la mémoire de l'appareil. */
function poser(taches = [du()], { posee = true } = {}) {
  boite.clear(); globalThis.titanAccountTransition = null; globalThis.titanCloudHistoryLoadedAt = 1;
  globalThis.state = { user: { id: "u1", schedule: {} } };
  globalThis.TitanData = { owner: () => compte, logs: () => [], weekPlan: (d) => W.week(state.user.schedule, [], { week: TitanFormat.dateKey(d), today: AUJ, zone: null }), scenarioSave: (s) => { state.user.schedule = s; } };
  retenir(...taches);
  for (const t of taches) { const r = PV.prevoir(state.user.schedule, { jour: t.planned_date, sport: t.sport, note: t.title }, OPT); state.user.schedule = r.schedule; M.lier("u1", { ...t, link_id: "l1" }, r.id, posee); }
}
const ligneDe = (titre) => tous().flatMap((j) => j.prevues).find((p) => p.note === titre);
const tous = () => [0, 7, 14, 21].flatMap((n) => PV.semaine(TitanData.weekPlan(new Date(`${W.addDays(AUJ, n)}T12:00`)), [], { today: AUJ, zone: null }).jours);
/** Ce que quatre semaines montrent : le jour, et si c'est la ligne du planning ou une ligne à elle. */
function montre() {
  const { sur, seules } = M.placer("u1", tous());
  return [...tous().flatMap((j) => j.prevues.filter((p) => sur.has(p.id)).map((p) => `${p.jour} sa ligne`)), ...[...seules].flatMap(([k, l]) => l.map(() => `${k} seule`))];
}
test("posée ici : la ligne déplacée emporte le portrait, dans sa semaine comme dans une autre, et rien ne reste à l'ancien jour", () => {
  for (const loin of [2, 3, 9, 16]) {
    poser();
    assert.deepEqual(montre(), [`${DEMAIN} sa ligne`]);
    state.user.schedule = PV.reporter(state.user.schedule, ligneDe("Côtes courtes").id, W.addDays(AUJ, loin), OPT).schedule;
    assert.deepEqual(montre(), [`${W.addDays(AUJ, loin)} sa ligne`], `${loin} jours`);
  }
});
test("son jour d'origine passé, la ligne déplacée plus loin garde le portrait", () => {
  poser();
  const loin = W.addDays(AUJ, 9), apres = W.addDays(AUJ, 3);
  state.user.schedule = PV.reporter(state.user.schedule, ligneDe("Côtes courtes").id, loin, OPT).schedule;
  const { sur, seules } = M.placer("u1", tous().filter((j) => j.jour >= apres), state.user.schedule, apres);
  assert.equal(sur.size, 1); assert.equal(seules.size, 0);
});
test("renommée ou changée de durée, c'est toujours sa ligne ; changée de sport, ce n'est plus la séance du coach", () => {
  for (const [plus, attendu] of [[{ note: "Mes côtes à moi" }, 1], [{ minutes: 50 }, 1], [{ sport: "cycling", note: "Vélo" }, 0]]) {
    poser();
    const p = ligneDe("Côtes courtes");
    state.user.schedule = PV.prevoir(state.user.schedule, { jour: p.jour, sport: p.sport, note: p.note, remplace: p.id, ...plus }, OPT).schedule;
    assert.equal(montre().length, attendu, JSON.stringify(plus));
  }
});
test("retirée par la personne : plus rien, ni portrait ni ligne à elle ; remise par « Annuler », le portrait revient", () => {
  poser();
  const avant = state.user.schedule, id = ligneDe("Côtes courtes").id;
  state.user.schedule = PV.retirer(avant, id, OPT).schedule;
  assert.deepEqual(montre(), []);
  state.user.schedule = PV.retablir(state.user.schedule, id, avant, OPT).schedule;
  assert.deepEqual(montre(), [`${DEMAIN} sa ligne`]);
});
test("deux séances du même coach et du même sport le même jour : deux lignes, deux portraits", () => {
  poser([du({ id: "a", title: "Côtes courtes" }), du({ id: "b", title: "Retour au calme" })]);
  assert.equal(montre().length, 2); assert.equal(new Set(M.lignes("u1")).size, 2);
});
test("le coach annule : la ligne posée et intacte s'en va ; changée, déplacée, de chaque semaine ou à la personne, elle reste sans portrait", () => {
  const annuler = () => { retenir(du({ status: "cancelled" })); M.nettoyer("u1"); return tous().flatMap((j) => j.prevues).length; };
  poser(); assert.equal(annuler(), 0, "intacte : elle s'en va"); assert.deepEqual(montre(), []);
  poser(); { const p = ligneDe("Côtes courtes"); state.user.schedule = PV.prevoir(state.user.schedule, { jour: p.jour, sport: p.sport, minutes: 50, note: p.note, remplace: p.id }, OPT).schedule; }
  assert.equal(annuler(), 1, "changée"); assert.deepEqual(montre(), []);
  poser(); state.user.schedule = PV.reporter(state.user.schedule, ligneDe("Côtes courtes").id, W.addDays(AUJ, 2), OPT).schedule;
  assert.equal(annuler(), 1, "déplacée"); assert.deepEqual(montre(), []);
  poser(); { const p = ligneDe("Côtes courtes"); state.user.schedule = PV.prevoir(state.user.schedule, { jour: p.jour, sport: p.sport, note: p.note, chaque: true, remplace: p.id }, OPT).schedule; }
  assert.ok(annuler() >= 1, "de chaque semaine");
  poser([du()], { posee: false }); assert.equal(annuler(), 1, "la ligne était à la personne");
  assert.equal(JSON.parse(boite.get("titan_mon_coach_v1:u1")).seances.length, 0, "rien n'en reste dans l'appareil");
});
/* Relecture du 25 décembre : TITAN ne retire et ne déplace que la ligne identique à celle qu'il poserait pour cette séance. */
const change = (plus) => { const p = tous().flatMap((j) => j.prevues)[0]; state.user.schedule = PV.prevoir(state.user.schedule, { jour: p.jour, sport: p.sport, minutes: p.minutes, km: p.km, note: p.note, remplace: p.id, ...plus }, OPT).schedule; };
const TOUCHEES = [["8 km", { km: 8 }], ["50 minutes", { minutes: 50, km: null }], ["un autre titre", { note: "Mes côtes" }], ["un autre jour", { jour: W.addDays(AUJ, 2) }], ["une autre semaine", { jour: W.addDays(AUJ, 10) }], ["un autre sport", { sport: "cycling" }], ["chaque semaine", { chaque: true }]];
const reste = () => tous().flatMap((j) => j.prevues).map(({ jour, sport, minutes, km, note }) => ({ jour, sport, minutes, km, note }));
for (const titre of ["Côtes courtes", "10 km · allure libre", "12,5 km"]) test(`« ${titre} », annulée par le coach ou refusée : seule la ligne intacte s'en va`, () => {
  const t = du({ title: titre }), fins = { annulée: () => { retenir({ ...t, status: "cancelled" }); M.nettoyer("u1"); }, "refusée ailleurs": () => { boite.clear(); M.retirerDuPlanning("u1", t); } };
  for (const [fin, finir] of Object.entries(fins)) {
    poser([t]); assert.equal(reste().length, 1); finir(); assert.deepEqual(reste(), [], `${fin}, intacte`);
    for (const [quoi, plus] of TOUCHEES) {
      poser([t]); change(plus);
      const avant = reste(); finir(); assert.deepEqual(reste(), avant, `${fin}, ${quoi} : la ligne reste`); assert.ok(avant.length); assert.deepEqual(montre(), [], "sans portrait");
    }
  }
});
test("la séance acceptée change de jour ou de titre : la ligne intacte la suit ; touchée ou à la personne, elle reste et la page le dit", () => {
  const LOIN = W.addDays(AUJ, 9), t = du();
  for (const [quoi, apres] of [["un jour de la semaine", { moved_date: W.addDays(AUJ, 2) }], ["une autre semaine", { moved_date: LOIN }], ["un titre et un jour", { title: "Côtes longues", planned_date: LOIN }], ["un titre", { title: "Côtes longues" }]]) {
    const n = { ...t, link_id: "l1", ...apres }, jourN = n.moved_date || n.planned_date;
    poser(); assert.equal(M.suivre("u1", t, n), "suit", quoi);
    assert.deepEqual(reste().map((p) => [p.jour, p.note, p.minutes, p.km]), [[jourN, n.title, null, null]], `${quoi} : une seule ligne, au bon jour`);
    retenir(n); assert.deepEqual(montre(), [`${jourN} sa ligne`], "le portrait suit");
    retenir({ ...n, status: "cancelled" }); M.nettoyer("u1"); assert.deepEqual(reste(), [], "annulée ensuite, elle s'en va");
    for (const [geste, plus] of TOUCHEES) { poser(); change(plus); const avant = reste(); assert.equal(M.suivre("u1", t, n), "reste", geste); assert.deepEqual(reste(), avant, geste); }
    poser([t], { posee: false }); { const avant = reste(); assert.equal(M.suivre("u1", t, n), "reste", "ligne à la personne"); assert.deepEqual(reste(), avant); }
    poser(); boite.clear(); assert.equal(M.suivre("u1", t, n), "suit", "un appareil qui ne sait pas reconnaît la ligne intacte");
    poser(); { const [p] = tous().flatMap((j) => j.prevues); state.user.schedule = PV.retirer(state.user.schedule, p.id, OPT).schedule; assert.equal(M.suivre("u1", t, n), "", "retirée par la personne : rien ne revient"); assert.deepEqual(reste(), []); }
  }
  poser(); assert.equal(M.suivre("u1", t, { ...t, instructions: "autre chose" }), "", "seules les consignes changent"); assert.equal(reste().length, 1);
  poser(); { const avant = reste(); assert.equal(M.suivre("u1", t, { ...t, moved_date: W.addDays(AUJ, -1) }), "reste", "rien ne s'écrit dans le passé"); assert.deepEqual(reste(), avant); }
});
/* F3 : la personne a déjà ce sport ce jour-là. Elle choisit ; rien ne se perd sans elle, et la séance du coach garde son titre. */
const NOTES = (k) => tous().filter((j) => j.jour === k).flatMap((j) => j.prevues).map((p) => p.note);
function avecFooting({ chaque = false } = {}) {
  poser([]); retenir(du());
  state.user.schedule = PV.prevoir(state.user.schedule, { jour: DEMAIN, sport: "running", minutes: 45, note: "Footing", chaque }, OPT).schedule;
}
test("deux séances le même jour : la page sait laquelle est en jeu, et ne demande rien quand rien ne se marche dessus", () => {
  avecFooting();
  assert.deepEqual([M.place("u1", du()).etat, M.place("u1", du()).autres.map((p) => p.note)], ["occupee", ["Footing"]]);
  assert.equal(M.place("u1", du({ sport: "cycling" })).etat, "libre", "un autre sport ne gêne pas");
  assert.equal(M.place("u1", du({ planned_date: W.addDays(AUJ, 3) })).etat, "libre");
  assert.equal(M.place("u1", du({ planned_date: W.addDays(AUJ, -1) })).etat, "passee");
  assert.equal(M.place("u1", du({ sport: "sport-inconnu" })).etat, "non");
  assert.equal(M.place("u1", du({ title: "Footing" })).etat, "deja", "la même séance, déjà prévue sous son nom");
  // Une séance du coach déjà posée ce jour-là n'est pas « la mienne » : elle ne se propose pas au remplacement.
  poser([du({ id: "a", title: "Retour au calme" })]);
  assert.equal(M.place("u1", du({ id: "b" })).etat, "libre");
});
test("« Garder les deux » : deux lignes, le portrait sur celle du coach ; « Remplacer » : une ligne, au titre du coach", () => {
  avecFooting();
  assert.equal(M.poser("u1", du({ link_id: "l1" })), "posee");
  assert.deepEqual(NOTES(DEMAIN).sort(), ["Côtes courtes", "Footing"]); assert.deepEqual(montre(), [`${DEMAIN} sa ligne`]);
  assert.ok(M.placer("u1", tous()).sur.has(ligneDe("Côtes courtes").id));
  avecFooting();
  const { autres: [mienne] } = M.place("u1", du());
  assert.equal(M.poser("u1", du({ link_id: "l1" }), { remplace: mienne.id }), "posee");
  assert.deepEqual(NOTES(DEMAIN), ["Côtes courtes"]); assert.deepEqual(montre(), [`${DEMAIN} sa ligne`]);
});
test("remplacer une séance de chaque semaine ne touche que ce jour-là", () => {
  avecFooting({ chaque: true });
  const { autres: [mienne] } = M.place("u1", du());
  assert.equal(M.poser("u1", du({ link_id: "l1" }), { remplace: mienne.id }), "posee");
  assert.deepEqual(NOTES(DEMAIN), ["Côtes courtes"]); assert.deepEqual(NOTES(W.addDays(DEMAIN, 7)), ["Footing"]);
});
test("la liaison d'avant F3, portrait du coach sur la séance de la personne, se corrige d'elle-même", () => {
  avecFooting();
  { const v = JSON.parse(boite.get("titan_mon_coach_v1:u1")); v.seances[0].ligne = { id: ligneDe("Footing").id, ne: "", posee: false }; boite.set("titan_mon_coach_v1:u1", JSON.stringify(v)); }
  assert.deepEqual(montre(), [`${DEMAIN} seule`], "Footing reste à la personne, la séance du coach a sa ligne");
  assert.equal(M.place("u1", du()).etat, "occupee", "et la question peut enfin se poser");
  // Une ligne qui portait déjà le titre du coach reste la sienne, même renommée ensuite.
  avecFooting(); const t = du({ title: "Footing", link_id: "l1" });
  assert.equal(M.poser("u1", t), "deja");
  { const p = ligneDe("Footing"); state.user.schedule = PV.prevoir(state.user.schedule, { jour: p.jour, sport: p.sport, minutes: 45, note: "Mon footing", remplace: p.id }, OPT).schedule; }
  assert.deepEqual(montre(), [`${DEMAIN} sa ligne`]);
});
test("le Planning sait quelle séance du coach est sur une ligne : son titre, son suivi, jamais ses consignes", () => {
  poser();
  const { seances } = M.placer("u1", tous()), s = seances.get(ligneDe("Côtes courtes").id);
  assert.deepEqual([s.id, s.titre, s.lien, s.coach], ["t1", "Côtes courtes", "l1", NOM]);
  assert.doesNotMatch(JSON.stringify(s), /PRIVÉ/);
});
test("semaine pleine : la séance acceptée garde sa ligne à elle, et la page le dit", () => {
  poser([]); retenir(du({ planned_date: W.addDays(W.weekOf(AUJ), 8) }));
  const t = du({ planned_date: W.addDays(W.weekOf(AUJ), 8), link_id: "l1" });
  for (let i = 7; i < 14; i++) state.user.schedule = PV.prevoir(state.user.schedule, { jour: W.addDays(W.weekOf(AUJ), i), sport: "cycling", note: `Vélo ${i}` }, OPT).schedule;
  assert.equal(M.poser("u1", t), "pleine"); assert.equal(montre().length, 1);
});

test("rien ne s'écrit avant que le planning du compte soit arrivé, ni pour un autre compte", () => {
  poser(); retenir(du({ status: "cancelled" }));
  globalThis.titanCloudHistoryLoadedAt = null; M.nettoyer("u1"); assert.equal(tous().flatMap((j) => j.prevues).length, 1, "la vieille copie ne bouge pas");
  globalThis.titanCloudHistoryLoadedAt = 1; compte = "u2"; M.nettoyer("u1"); assert.equal(tous().flatMap((j) => j.prevues).length, 1, "un autre compte est ouvert");
  compte = "u1"; M.nettoyer("u1"); assert.equal(tous().flatMap((j) => j.prevues).length, 0, "le nettoyage attendait");
});
test("sur un autre appareil : le même titre et le même sport dans la semaine suffisent, jamais une autre semaine", () => {
  poser(); const s = state.user.schedule, jours = tous().filter((j) => W.weekOf(j.jour) === W.weekOf(DEMAIN) && j.jour > DEMAIN).map((j) => j.jour);
  boite.clear(); retenir(du()); assert.deepEqual(montre(), [`${DEMAIN} sa ligne`]);
  if (jours.length) { state.user.schedule = PV.reporter(s, ligneDe("Côtes courtes").id, jours.at(-1), OPT).schedule; assert.deepEqual(montre(), [`${jours.at(-1)} sa ligne`]); }
  state.user.schedule = PV.reporter(s, tous().flatMap((j) => j.prevues)[0].id, W.addDays(W.weekOf(DEMAIN), 9), OPT).schedule;
  assert.deepEqual(montre(), [`${DEMAIN} seule`]);
});
test("un appareil neuf demande une fois ; ensuite plus jamais, même sans coach, et la réponse d'un autre compte ne s'écrit pas", async () => {
  const lus = [], client = (links) => ({ rpc: async (_n, a) => { lus.push(a.p_action); return { data: a.p_action === "snapshot" ? { links } : { rows: [du()] }, error: null }; } });
  globalThis.navigator ??= { onLine: true }; Object.defineProperty(globalThis.navigator, "onLine", { value: true, configurable: true });
  globalThis.titanAccountTransition = null; globalThis.state = { user: { id: "neuf1", schedule: {} } };
  globalThis.titanClient = client([]);
  assert.equal(await M.apprendre(), true); assert.deepEqual(lus, ["snapshot"]); assert.deepEqual(M.lire("neuf1"), { coachs: [], seances: [] });
  assert.equal(await M.apprendre(), false); assert.deepEqual(lus, ["snapshot"], "« aucun coach » est une réponse");
  globalThis.state = { user: { id: "neuf2", schedule: {} } }; globalThis.titanClient = client([{ ...LIEN, athlete_id: "neuf2" }, { id: "p", coach_name: "Pause", athlete_id: "neuf2", paused: true }, { id: "s", athlete_id: "un sportif", coach_id: "neuf2" }]); lus.length = 0;
  assert.equal(await M.apprendre(), true); assert.deepEqual(lus, ["snapshot", "assignments"], "ni la pause, ni les suivis où il est le coach");
  assert.deepEqual(M.lire("neuf2").coachs.map((c) => c.id), ["l1", "p"]); assert.equal(M.lire("neuf2").seances.length, 1);
  globalThis.state = { user: { id: "neuf3", schedule: {} } }; lus.length = 0;
  const demande = M.apprendre(); globalThis.state = { user: { id: "autre", schedule: {} } };
  assert.equal(await demande, false); assert.equal(M.lire("neuf3"), null); assert.equal(M.lire("autre"), null);
});

/* ---------- F3 : l'espace coach sur un appareil neuf, et le message qui attend ---------- */
/** Un serveur qui compte ses lectures. unread : { suivi : nombre }, ou une erreur. */
function serveur({ links = [], plan = null, unread = {} } = {}) {
  const lus = [], roles = [], avis = [];
  globalThis.titanAccountTransition = null; Object.defineProperty(globalThis.navigator, "onLine", { value: true, configurable: true });
  globalThis.titanClient = { rpc: async (nom, a) => { lus.push(a?.p_action || nom); if (nom === "titan_coach_unread_v1") return unread instanceof Error ? { data: null, error: unread } : { data: unread, error: null }; return { data: a.p_action === "snapshot" ? { links, plan } : { rows: [du()] }, error: null }; } };
  globalThis.titanShellNav = { coach: (id, oui) => roles.push([id, oui]), estCoach: (u) => roles.at(-1)?.[1] === true && u?.id === compte, avis: (id, v) => avis.push([id, v]) };
  globalThis.titanFlags = { enabled: (nom) => nom === "screens.coachtools" };
  return { lus, roles, avis };
}
const ouvrirCompte = (id) => { boite.clear(); compte = id; globalThis.state = { user: { id, schedule: {} } }; };
test("un appareil neuf apprend aussi si la personne accompagne : l'espace coach est dans son Profil sans passer par Coaching", async () => {
  const SUIVI = { id: "s1", coach_id: "c1", athlete_id: "a1" };
  for (const [cas, o, attendu, id] of [["un sportif suivi", { links: [SUIVI] }, true], ["une offre sans sportif", { plan: "coach_pro" }, true], ["ni l'un ni l'autre", {}, false], ["un suivi en pause", { links: [{ ...SUIVI, paused: true }] }, false], ["suivi par un coach", { links: [{ ...LIEN, coach_id: "x", athlete_id: "a9" }] }, false]].map((x, i) => [...x, `role${i}`])) {
    ouvrirCompte(id); const { lus, roles } = serveur({ ...o, links: (o.links || []).map((l) => (l.coach_id === "c1" ? { ...l, coach_id: id } : l)) });
    assert.equal(await M.apprendre(), true, cas); assert.deepEqual(roles, [[id, attendu]], cas); assert.equal(lus.filter((x) => x === "snapshot").length, 1);
    assert.equal(await M.apprendre(), false); assert.equal(lus.filter((x) => x === "snapshot").length, 1, "une seule fois");
  }
});
test("un appareil qui savait le coach sans savoir le rôle le demande une fois, sans relire les séances ni perdre ce qu'il gardait", async () => {
  ouvrirCompte("c2"); const { lus, roles } = serveur({ links: [{ ...LIEN, coach_id: "x", athlete_id: "c2" }, { id: "s1", coach_id: "c2", athlete_id: "a1" }] });
  boite.set("titan_mon_coach_v1:c2", JSON.stringify({ coachs: [{ id: "l1", nom: NOM }], seances: [{ id: "t1", lien: "l1", titre: "Côtes courtes", sport: "running", jour: DEMAIN, etat: "accepted", ligne: { id: `${LUNDI}/0`, ne: "x", posee: true } }] }));
  assert.equal(await M.apprendre(), true); assert.deepEqual(lus, ["snapshot"]); assert.deepEqual(roles, [["c2", true]]);
  assert.equal(M.lire("c2").seances[0].ligne.posee, true, "sa ligne reste la sienne");
  assert.equal(await M.apprendre(), false); assert.deepEqual(lus, ["snapshot"]);
});
test("les messages qui attendent : des deux côtés, en une lecture, seulement quand il y a un suivi", async () => {
  ouvrirCompte("c3"); let s = serveur({ links: [{ ...LIEN, coach_id: "x", athlete_id: "c3" }, { id: "s1", coach_id: "c3", athlete_id: "a1" }], unread: { l1: 2, s1: 1, s2: 4, s3: 0 } });
  await M.apprendre(); s.lus.length = 0;
  assert.deepEqual(await M.nonLus(), { coachs: [{ id: "l1", nom: NOM }], sportifs: 2 }); assert.deepEqual(s.lus, ["titan_coach_unread_v1"]);
  assert.deepEqual(s.avis, [["c3", { messages: 3 }]], "la cloche compte les conversations, pas les messages");
  // Ni coach, ni sportif suivi : rien n'est demandé.
  ouvrirCompte("c4"); s = serveur({ unread: { x: 3 } }); await M.apprendre(); s.lus.length = 0;
  assert.equal(await M.nonLus(), null); assert.deepEqual(s.lus, []);
  // Les messages sont fermés : rien n'est demandé non plus.
  ouvrirCompte("c5"); s = serveur({ plan: "coach_pro", unread: { x: 3 } }); await M.apprendre(); s.lus.length = 0; globalThis.titanFlags = { enabled: () => false };
  assert.equal(await M.nonLus(), null); assert.deepEqual(s.lus, []);
  // Une lecture manquée n'est pas zéro.
  ouvrirCompte("c6"); s = serveur({ plan: "coach_pro", unread: Error("UNAVAILABLE") }); await M.apprendre();
  assert.equal(await M.nonLus(), null); assert.deepEqual(s.avis, []);
  // Une personne qui n'accompagne pas : le suivi inconnu vient d'un coach accepté ailleurs.
  ouvrirCompte("c7"); s = serveur({ links: [{ ...LIEN, coach_id: "x", athlete_id: "c7" }], unread: { neuf: 1 } }); await M.apprendre();
  assert.deepEqual(await M.nonLus(), { coachs: [{ id: "neuf", nom: "" }], sportifs: 0 });
  // Le compte change pendant la lecture : la réponse ne sert à personne.
  ouvrirCompte("c8"); s = serveur({ plan: "coach_pro", unread: { s1: 1 } }); await M.apprendre();
  const demande = M.nonLus(); ouvrirCompte("c9"); assert.equal(await demande, null); assert.deepEqual(s.avis, []);
});
