/* L4, les programmes (PLA-01, PLA-05, PLA-08) : trois questions pour en créer un, sa page, ses semaines, ses étapes, son menu. Les programmes
   écrits par le site (tests/fixtures/training-block-v174.json) se relisent et se changent ici avec les mêmes résultats ; chaque changement se
   lit avant d'être écrit, et « Annuler » n'écrit rien. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, screen } from "@testing-library/react-native";
import { TrainingBlock, WeekPlan, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { attendre, dans, dit, ecrits, JEUDI, mockNav, mockRelire, montrer, muscu, partir, poser, seance, textes } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable @typescript-eslint/no-require-imports */
const { ComparaisonScreen } = require("../src/screens/planning/ComparaisonScreen");
const { ProgrammeNouveauScreen } = require("../src/screens/planning/ProgrammeNouveauScreen");
const { ProgrammeScreen } = require("../src/screens/planning/ProgrammeScreen");
const { ProgrammesScreen } = require("../src/screens/planning/ProgrammesScreen");
const { replay } = require("../../tools/training-block/replay.cjs") as { replay: (W: unknown, B: unknown, f: unknown, c: unknown) => { schedule: Schedule; pauses: string[]; journal: TrainingLog[] } };
/* eslint-enable @typescript-eslint/no-require-imports */

jest.setTimeout(30000);
const lire = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
type Cas = { name: string };
const FIXTURE = lire("../../tests/fixtures/training-block-v174.json") as { zone: string; type: Schedule; logs: TrainingLog[]; cases: Cas[] };
const ATTENDU = lire("../../tests/fixtures/training-block-v174.expected.json") as { cases: Record<string, { blocks: ({ id: string } & Record<string, unknown>)[] }> };
const cas = (debut: string) => FIXTURE.cases.find((c) => c.name.startsWith(debut))!;
const rejouer = (debut: string) => replay(WeekPlan, TrainingBlock, FIXTURE, cas(debut));
const sans = (v: unknown) => { const { log, signature, words, conflict, ...reste } = v as Record<string, unknown>; return reste; };
const attendu = (debut: string) => sans(ATTENDU.cases[cas(debut).name]!.blocks.find((b) => b.id === "gravel-90"));

const toucher = async (id: string, ms = 1500) => { fireEvent.press(screen.getByTestId(id)); await attendre(ms); };
const page = async (id = "gravel-90") => montrer(<ProgrammeScreen navigation={mockNav} route={{ key: "p", name: "Programme", params: { id } }} />);
const nouveau = async (modele?: string) => montrer(<ProgrammeNouveauScreen navigation={mockNav} route={{ key: "n", name: "ProgrammeNouveau", params: modele ? { modele } : undefined }} />);
const depuisLeSite = async (debut: string, now: string) => { const r = rejouer(debut); await partir(new Date(now), { logs: r.journal, prefs: { schedule: r.schedule, cadencePauses: r.pauses } as never }); return r; };
const dernier = () => ecrits[ecrits.length - 1]!.prefs.schedule!;
const COURSES = () => [2, 5, 9, 12, 16, 22].map((j) => seance(`2026-12-${String(j).padStart(2, "0")}`, { val: 8, details: { duration: 45 } }));
afterEach(() => jest.useRealTimers());

/* ---------- Créer ---------- */
describe("PLA-05 : trois questions", () => {
  beforeEach(async () => { await partir(JEUDI, { logs: [...COURSES(), muscu("2026-12-20")] }); });

  test("elles sont déjà remplies ; rien n'est écrit avant « Créer le programme »", async () => {
    await nouveau();
    expect(textes()).toMatch(/Nouveau programme Quel sport \?.*Pour quand \?.*Combien de fois par semaine \?/);
    expect(screen.getByTestId("pv-sport-running").props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId("pr-semaines-6").props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId("pr-fois-3").props.accessibilityState).toMatchObject({ selected: true });
    expect(dans("pr-proposition")).toMatch(/^6 semaines, du 28 décembre au 7 février (Lundi|Mardi|Mercredi), .* et .*\. .* la première semaine\./);
    await toucher("pr-semaines-8");
    expect(dans("pr-proposition")).toMatch(/^8 semaines, du 28 décembre au 21 février/);
    await toucher("pr-fois-2");
    expect(ecrits).toHaveLength(0);
    await toucher("pr-creer");
    expect(ecrits).toHaveLength(1);
    const bloc = Object.values(dernier().blocks)[0] as { id: string; title: string };
    const v = TrainingBlock.view(dernier(), [], bloc.id, { today: "2026-12-24", pauses: [] })!;
    expect(v.title).toBe("Course, avant le 21 février");
    expect(v.weeks).toHaveLength(8);
    expect(v.weeks.every((w) => w.days.filter((s) => s === "running").length === 2)).toBe(true);
    expect(textes()).toMatch(/Programme créé/);
    expect(mockNav.replace).toHaveBeenCalledWith("Programme", { id: bloc.id });
  });

  test("un modèle ouvre les mêmes questions, remplies par lui", async () => {
    await nouveau("reprise");
    expect(dans("pr-proposition")).toMatch(/^4 semaines, du 28 décembre au 24 janvier/);
    await toucher("pr-regler");
    expect(screen.getByTestId("pr-rythme-reprise").props.accessibilityState).toMatchObject({ checked: true });
  });

  test("une date trop proche, ou déjà prise par un autre programme : la phrase, et un bouton éteint", async () => {
    await nouveau();
    await toucher("pr-date");
    await toucher("picker-prev");
    await toucher("picker-prev");
    await toucher("picker-day-31");
    await toucher("picker-ok");
    expect(dans("pr-erreur")).toBe("Choisis une date dans deux semaines au moins.");
    expect(screen.getByTestId("pr-creer").props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByTestId("pr-regler")).toBeNull();
    await toucher("pr-semaines-4");
    expect(screen.queryByTestId("pr-erreur")).toBeNull();
  });

  test("« Régler » : la plus longue séance, un but chiffré, un nom ; un refus se lit à son champ", async () => {
    await nouveau();
    await toucher("pr-regler");
    if (!screen.queryByTestId("pr-longue")) await toucher("pr-rythme-endurance");
    fireEvent.changeText(screen.getByTestId("pr-longue"), "20");
    await toucher("pr-valider");
    expect(dans("pr-longue-error")).toBe("Une durée entre 30 et 600 minutes.");
    expect(screen.getAllByTestId("row-circle").length).toBeGreaterThan(1); // no goal yet: the list shows where the answer goes
    fireEvent.changeText(screen.getByTestId("pr-longue"), "120");
    await toucher("pr-mesure-distance");
    await toucher("pr-valider");
    expect(dans("pr-valeur-error")).toBe("Écris un nombre plus grand que zéro.");
    fireEvent.changeText(screen.getByTestId("pr-valeur"), "20");
    // Le nom proposé suit le but ; il reste gris tant que la personne n'en écrit pas.
    await toucher("pr-valider");
    await toucher("pr-creer");
    const bloc = Object.values(dernier().blocks)[0] as { title: string; goal: object };
    expect(bloc.title).toBe("Course, 20 km");
    expect(bloc.goal).toMatchObject({ kind: "measure", sport: "running", metric: "distance", target: 20 });
  });

  test("changer de sport oublie le rythme et le but du premier", async () => {
    await nouveau();
    await toucher("pr-regler");
    await toucher("pr-mesure-distance");
    fireEvent.changeText(screen.getByTestId("pr-valeur"), "20");
    if (screen.queryByTestId("pr-longue")) fireEvent.changeText(screen.getByTestId("pr-longue"), "90");
    await toucher("pr-valider");
    await toucher("pv-sport-muscu_gym");
    await toucher("pr-creer");
    const bloc = Object.values(dernier().blocks)[0] as { title: string };
    expect(bloc.title).toBe("Muscu, avant le 7 février");
  });

  test("sans connexion, rien ne part et l'écran le dit", async () => {
    poser({ enLigne: false });
    await nouveau();
    await toucher("pr-creer");
    expect(ecrits).toHaveLength(0);
    expect(dans("pr-erreur")).toMatch(/connexion|réseau/i);
    expect(mockNav.replace).not.toHaveBeenCalled();
  });
});

test("« Gravel, 90 km avant le 12 décembre » : six semaines, l'escalade du mardi gardée, deux étapes vers le but, rien avant « Créer le programme »", async () => {
  await partir(new Date("2026-11-01T18:00:00+01:00"), { logs: [], prefs: { schedule: JSON.parse(JSON.stringify(FIXTURE.type)), cadencePauses: [] } as never });
  await nouveau("endurance");
  await toucher("pv-tous");
  fireEvent.changeText(screen.getByTestId("pv-recherche"), "gravel");
  await attendre();
  await toucher("pv-tous-gravel");
  await toucher("pr-date");
  await toucher("picker-day-12");
  await toucher("picker-ok");
  await toucher("pr-fois-1");
  await toucher("pr-regler");
  await toucher("pr-mesure-distance");
  fireEvent.changeText(screen.getByTestId("pr-valeur"), "90");
  fireEvent.changeText(screen.getByTestId("pr-nom"), "Gravel 90 km");
  await toucher("pr-valider");
  expect(ecrits).toHaveLength(0);
  await toucher("pr-creer");
  expect(ecrits).toHaveLength(1);
  const id = Object.keys(dernier().blocks)[0]!, v = TrainingBlock.view(dernier(), [], id, { today: "2026-11-01", zone: FIXTURE.zone, pauses: [] })!;
  expect(v.title).toBe("Gravel 90 km");
  expect(v.weeks).toHaveLength(6);
  expect(v.weeks[0]!.week).toBe("2026-11-02");
  expect(v.weeks.every((w) => w.days[1] === "bouldering" && w.days.filter((s) => s === "gravel").length === 1)).toBe(true);
  expect(v.milestones.map((m) => [m.metric, m.target, m.state])).toEqual([["distance", 54, "pending"], ["distance", 72, "pending"]]);
  expect(v.goal).toMatchObject({ date: "2026-12-12", state: "pending", target: 90 });
});

/* ---------- La page ---------- */
describe("la page d'un programme écrit par le site", () => {
  test("décaler la suite : l'aperçu d'abord, « Annuler » n'écrit rien, les semaines passées et la pause ne bougent pas", async () => {
    const avant = await depuisLeSite("3 bis", "2026-11-24T12:00:00+01:00");
    await page();
    expect(dans("programme-tete")).toMatch(/^Semaine 4 sur 6/);
    expect(dit("semaine-3")).toMatch(/^Semaine 4, 23 au 29 nov\., .*allégée, en pause/);
    await toucher("programme-menu");
    await toucher("programme-menu-decaler");
    await toucher("programme-decaler-1");
    expect(dans("confirmer")).toBe("3 semaines changent à partir du 30 novembre. 1 étape change de semaine. Le programme finit après ta date. Tes semaines de pause ne bougent pas.");
    await toucher("confirmer-non");
    expect(ecrits).toHaveLength(0);
    await toucher("programme-menu");
    await toucher("programme-menu-decaler");
    await toucher("programme-decaler-1");
    await toucher("confirmer-oui");
    expect(ecrits).toHaveLength(1);
    const o = { today: "2026-11-24", zone: FIXTURE.zone, pauses: avant.pauses };
    expect(sans(TrainingBlock.snapshot(TrainingBlock.view(dernier(), avant.journal, "gravel-90", o)))).toEqual(attendu("3 —"));
    for (const week of ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"]) expect(WeekPlan.snapshot(WeekPlan.week(dernier(), avant.journal, { ...o, week }))).toEqual(WeekPlan.snapshot(WeekPlan.week(avant.schedule, avant.journal, { ...o, week })));
    expect(textes()).toMatch(/Programme décalé/);
  });

  test("ce que le site a écrit se lit pareil : le but atteint, l'étape atteinte et sa séance, l'historique", async () => {
    await depuisLeSite("5 —", "2026-12-13T18:00:00+01:00");
    await page();
    expect(dans("programme-tete")).toMatch(/^Semaine 6 sur 7 .*Atteint le 12 décembre$/);
    expect(dans("etape-j2")).toMatch(/Atteinte le 12 décembre/);
    await toucher("etape-j2");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: "grav-6b" });
    await toucher("programme-menu");
    await toucher("programme-menu-historique");
    expect(dans("historique")).toMatch(/Semaines décalées 24 novembre, \d semaines changées/);
  });

  test("une étape à cocher n'est faite que par la personne, avec son heure, et se décoche", async () => {
    const r = rejouer("3 —");
    const s = TrainingBlock.setMilestone(r.schedule, "gravel-90", { newId: "j3", title: "Réviser le vélo", week: 5, kind: "declared" }, { today: "2026-11-26", at: "2026-11-26T20:00:00.000Z", zone: FIXTURE.zone, pauses: r.pauses, logs: r.journal }).schedule;
    await partir(new Date("2026-12-10T19:00:00+01:00"), { logs: r.journal, prefs: { schedule: s, cadencePauses: r.pauses } as never });
    await page();
    expect(dans("etape-j3")).toBe("Réviser le vélo Semaine 6");
    await toucher("etape-fait-j3");
    expect(dernier().blocks["gravel-90"].milestones.j3.declared.at).toMatch(/^2026-12-10T/);
    expect(dans("etape-j3")).toBe("Réviser le vélo Fait le 10 décembre");
    await toucher("etape-fait-j3");
    expect(dans("etape-j3")).toBe("Réviser le vélo Semaine 6");
  });

  test("une semaine à venir : un jour changé ou une semaine copiée se lisent avant d'être écrits ; une semaine passée s'ouvre dans le Planning", async () => {
    await depuisLeSite("3 bis", "2026-11-24T12:00:00+01:00");
    await page();
    await toucher("semaine-1");
    expect(mockNav.push).toHaveBeenLastCalledWith("Plan", { semaine: "2026-11-09" });
    await toucher("semaine-4");
    expect(screen.getByTestId("semaine-valider").props.accessibilityState).toMatchObject({ disabled: true });
    await toucher("jour-0");
    expect(screen.queryByTestId("pv-jour")).toBeNull();
    expect(screen.queryByTestId("pv-chaque")).toBeNull();
    await toucher("pv-poser", 2500);
    expect(ecrits).toHaveLength(0);
    expect(dit("jour-0")).not.toMatch(/Repos/);
    await toucher("semaine-valider", 2500);
    expect(dans("confirmer")).toMatch(/^1 semaine change à partir du 30 novembre\./);
    expect(ecrits).toHaveLength(0);
    await toucher("confirmer-oui");
    const v = TrainingBlock.latest(dernier().blocks["gravel-90"])!;
    expect(v.weeks[4]!.days[0]).toBeTruthy();
    // Copier une autre semaine la remplit d'un coup.
    await toucher("semaine-5");
    await toucher("semaine-copier");
    await toucher("semaine-copier-4", 2500);
    await toucher("semaine-valider", 2500);
    await toucher("confirmer-oui");
    const w = TrainingBlock.latest(dernier().blocks["gravel-90"])!.weeks;
    expect(w[5]!.days).toEqual(w[4]!.days);
  });

  test("une étape s'ajoute, se change et se retire ; un nom et une valeur manquants se lisent à leur champ", async () => {
    await depuisLeSite("3 bis", "2026-11-24T12:00:00+01:00");
    await page();
    await toucher("etape-nouvelle");
    await toucher("etape-valider");
    expect(dans("etape-nom-error")).toBe("Donne un nom.");
    fireEvent.changeText(screen.getByTestId("etape-nom"), "Premier 60 km");
    await toucher("etape-mesure-distance");
    await toucher("etape-valider");
    expect(dans("pr-valeur-error")).toBe("Écris un nombre plus grand que zéro.");
    fireEvent.changeText(screen.getByTestId("pr-valeur"), "60");
    await toucher("etape-semaine-4");
    await toucher("etape-valider");
    const etapes = () => TrainingBlock.view(dernier(), [], "gravel-90", { today: "2026-11-24", pauses: [] })!.milestones;
    const mienne = etapes().find((m) => m.title === "Premier 60 km")!;
    expect(mienne).toMatchObject({ kind: "measure", metric: "distance", target: 60, week: "2026-11-30" });
    await toucher(`etape-${mienne.id}`);
    expect(screen.getByTestId("pr-valeur").props.value).toBe("60");
    await toucher("etape-retirer");
    expect(etapes().some((m) => m.id === mienne.id)).toBe(false);
  });

  test("retirer : la phrase, l'aperçu, puis « Refaire » reste possible ; les séances faites ne changent pas", async () => {
    const avant = await depuisLeSite("3 bis", "2026-11-24T12:00:00+01:00");
    await page();
    await toucher("programme-menu");
    await toucher("programme-menu-retirer");
    expect(dans("confirmer")).toMatch(/^Tes séances faites restent dans Progrès\./);
    await toucher("confirmer-oui");
    expect(dans("programme-tete")).toMatch(/^Retiré le 24 novembre/);
    expect(screen.queryByTestId("programme-comparer")).toBeNull();
    await toucher("programme-refaire");
    expect(screen.getByTestId("refaire-nom").props.value).toMatch(/\(copie\)$/);
    await toucher("refaire-valider");
    expect(Object.keys(dernier().blocks)).toHaveLength(Object.keys(avant.schedule.blocks).length + 1);
    expect(mockNav.replace).toHaveBeenCalledWith("Programme", { id: expect.not.stringMatching(/^gravel-90$/) });
  });

  test("« Comparer deux versions » part de ce programme ; un programme disparu ramène à la liste", async () => {
    await depuisLeSite("3 bis", "2026-11-24T12:00:00+01:00");
    await page();
    await toucher("programme-comparer");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Comparaison", { de: "gravel-90" });
    screen.unmount();
    await page("inconnu");
    await attendre();
    expect(textes()).toMatch(/Ce programme n’existe plus/);
    expect(mockNav.replace).toHaveBeenCalledWith("Programmes");
  });
});

test("la liste : en cours, puis passés ; sans programme, une phrase et un bouton", async () => {
  await depuisLeSite("3 bis", "2026-11-24T12:00:00+01:00");
  await montrer(<ProgrammesScreen navigation={mockNav} route={{ key: "l", name: "Programmes" }} />);
  expect(textes()).toMatch(/Tous mes programmes .*En cours/);
  expect(dit("programme-gravel-90")).toMatch(/, Semaine 4 sur 6$/);
  await toucher("programme-gravel-90");
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Programme", { id: "gravel-90" });
  screen.unmount();
  await partir();
  await montrer(<ProgrammesScreen navigation={mockNav} route={{ key: "l", name: "Programmes" }} />);
  expect(textes()).toMatch(/Aucun programme Créer un programme/);
});

test("en anglais et en allemand, la proposition et le nom sont dans la langue", async () => {
  for (const [langue, phrase, nom] of [["en", /^6 weeks, from 28 December to 7 February .* and /, "Running, before 7 February"], ["de", /^6 Wochen, .* und /, /^Laufen, /]] as const) {
    await partir(JEUDI, { logs: COURSES() });
    setLocaleForTests(langue);
    await nouveau();
    expect(dans("pr-proposition")).toMatch(phrase);
    await toucher("pr-creer");
    const titre = (Object.values(dernier().blocks)[0] as { title: string }).title;
    if (typeof nom === "string") expect(titre).toBe(nom); else expect(titre).toMatch(nom);
    screen.unmount();
  }
});

test("sans réseau ni copie du journal, un programme, leur liste, un nouveau et une comparaison le disent, avec « Réessayer »", async () => {
  const ecrans = [() => page(), () => nouveau(), () => montrer(<ProgrammesScreen navigation={mockNav} route={{ key: "l", name: "Programmes" }} />), () => montrer(<ComparaisonScreen navigation={mockNav} route={{ key: "c", name: "Comparaison" }} />)];
  for (const [i, ouvrir] of ecrans.entries()) {
    await partir(JEUDI, { panne: { journal: "reseau" } });
    await ouvrir();
    expect([i, textes()]).toEqual([i, expect.stringMatching(/Impossible de charger tes séances\./)]);
    fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    expect(mockRelire).toHaveBeenCalledTimes(1);
    screen.unmount();
  }
});
