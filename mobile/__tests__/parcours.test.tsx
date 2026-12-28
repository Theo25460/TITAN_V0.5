/* Les treize parcours de la mission (docs/human-design-iii/09, section 10), dans l'application entière : on part de l'Accueil, on ne touche
   que ce qui se voit, l'essai compte. Écrire du texte ne compte pas. Deux parcours ont leur propre fichier : la première
   séance, inscription comprise (premiereSeance.test.tsx, « NAV-12 »), et l'objectif (parcoursObjectif.test.tsx). Le site a les siens dans
   tests/e2e/parcours.e2e.mjs. */
import { screen, waitFor, within } from "@testing-library/react-native";
import { Platform } from "react-native";
import { getLocale, setLocaleForTests } from "../src/i18n";
import type { AdventureSnapshot, TrainingLog } from "../src/core/types";
import { ouvrirAppli, type Cible } from "../test-fixtures/appli";

type Appli = Awaited<ReturnType<typeof ouvrirAppli>>;
beforeEach(() => { jest.replaceProperty(Platform, "OS", "android"); });
// Ce qu'un parcours a commencé à écrire ne doit pas attendre le suivant.
afterEach(async () => {
  jest.restoreAllMocks();
  await (jest.requireActual("../src/data/drafts") as { discardDraft(o: string): Promise<unknown> }).discardDraft("owner-a");
});
const suivre = async (a: Appli, gestes: Cible[]) => {
  try { for (const g of gestes) await a.toucher(g); } catch (e) {
    const ids = screen.UNSAFE_root.findAll((n: { props: { testID?: string } }) => !!n.props.testID).map((n: { props: { testID?: string } }) => n.props.testID);
    throw new Error(`${(e as Error).message}\n${[...new Set(ids)].join(" ")}`);
  }
};

test("refaire une séance habituelle : trois touchers", async () => {
  const a = await ouvrirAppli();
  await suivre(a, ["tab-record", /^repeat-/]);
  expect(a.ecran()).toBe("SessionForm");
  await suivre(a, ["session-save"]);
  await a.calme();
  expect(a.ecran()).toBe("SessionResult");
  expect(a.touches()).toBe(3);
});

// Sans course en direct la dernière fois, quatre touchers : « Séance en direct », dans portes.test.tsx.
test("partir en direct, la dernière course était en direct : trois touchers", async () => {
  const hooks = jest.requireMock("../src/data/hooks") as { useLogs(): { logs: TrainingLog[]; active: TrainingLog[] } }, lus = hooks.useLogs();
  const direct = lus.active.map((l) => (l.sport === "running" ? { ...l, details: { ...l.details, live: true } } as unknown as TrainingLog : l));
  jest.spyOn(hooks, "useLogs").mockReturnValue({ ...lus, logs: direct, active: direct });
  const a = await ouvrirAppli();
  await suivre(a, ["tab-record", { nom: /^Course/ }, "live-start"]);
  expect(a.ecran()).toBe("LiveSession");
  expect(a.touches()).toBe(3);
});

test("retrouver une séance d'il y a six mois : quatre touchers", async () => {
  const hooks = jest.requireMock("../src/data/hooks") as { useLogs(): { logs: TrainingLog[]; active: TrainingLog[] } }, lus = hooks.useLogs();
  const quand = new Date(Date.now() - 190 * 86_400_000).toISOString();
  const cherchee = { ...lus.active[0]!, id: "ancienne", client_event_id: "ancienne", date: quand, performed_at: quand, created_at: quand, details: { ...lus.active[0]!.details, note: "Tour du lac bleu" } } as TrainingLog;
  jest.spyOn(hooks, "useLogs").mockReturnValue({ ...lus, logs: [...lus.logs, cherchee], active: [...lus.active, cherchee] });
  const a = await ouvrirAppli();
  await suivre(a, ["tab-progress", "seances-chercher"]);
  a.ecrire("seances-recherche", "lac bleu");
  await a.calme();
  await suivre(a, ["seance-ancienne"]);
  expect(a.ecran()).toBe("SessionDetail");
  expect(a.touches()).toBeLessThanOrEqual(4);
});

test("savoir si l'on progresse en course : deux touchers, puis le choix du sport", async () => {
  const a = await ouvrirAppli();
  await suivre(a, ["tab-progress", "progress-view-stats"]);
  expect(a.touches()).toBe(2);
  await suivre(a, ["progres-sport", "progres-sport-running"]);
  expect(within(screen.getByTestId("progres-sport")).getByText(/Course/)).toBeTruthy();
  expect(a.touches()).toBe(4);
});

test("voir ses records : deux touchers", async () => {
  const a = await ouvrirAppli();
  await suivre(a, ["tab-progress", "progress-view-records"]);
  expect(screen.getByTestId("dernier-record")).toBeTruthy();
  expect(a.touches()).toBe(2);
});

test("prévoir une séance : quatre touchers, et elle est écrite dans la semaine", async () => {
  const hooks = jest.requireMock("../src/data/hooks") as { useSavePrefs(): { mutateAsync(p: unknown): Promise<unknown> } }, ecrits: unknown[] = [], vrai = hooks.useSavePrefs();
  jest.spyOn(hooks, "useSavePrefs").mockReturnValue({ ...vrai, mutateAsync: async (p) => { ecrits.push(p); return {}; } });
  const a = await ouvrirAppli();
  // Un jour de repos ouvre le Planning ; un jour déjà fait ouvrirait sa séance.
  await suivre(a, [{ nom: /^\S+ \d+, (?:aujourd’hui, )?repos/ }, /^repos-/]);
  await suivre(a, ["pv-poser"]);
  expect(screen.queryByTestId("pv-poser")).toBeNull();
  expect(ecrits).toHaveLength(1);
  expect(a.touches()).toBeLessThanOrEqual(4);
});

test("comprendre quoi faire dans l'aventure : un toucher", async () => {
  // Une balise en cours, un jour fait sur trois : c'est l'état d'une semaine ordinaire.
  type Aventure = { data: AdventureSnapshot };
  const hooks = jest.requireMock("../src/data/hooks") as { useAdventure(): Aventure }, lue = hooks.useAdventure(), monde = lue.data.selected_world;
  jest.spyOn(hooks, "useAdventure").mockReturnValue({ ...lue, data: { ...lue.data, campaigns: lue.data.campaigns.map((c) => (c.id === monde ? { ...c, target: 3, effort_target: 0, evidence: { ...c.evidence, days: 1 } } : c)) } } as Aventure);
  const a = await ouvrirAppli();
  await suivre(a, ["tab-adventure"]);
  expect(screen.getAllByText(/Encore \d+ jours? de sport/).length).toBeGreaterThan(0);
  expect(a.touches()).toBe(1);
});

test("inviter quelqu'un : trois touchers", async () => {
  const a = await ouvrirAppli();
  await suivre(a, ["tab-community", "tab-friends-button", "community-invite"]);
  expect(screen.getByTestId("invite-sheet")).toBeTruthy();
  expect(a.touches()).toBe(3);
});

test("lancer un défi : cinq touchers", async () => {
  const a = await ouvrirAppli();
  await suivre(a, ["tab-community", "community-view-defis", "launch-face", /^challenge-friend-/, "challenge-submit"]);
  expect(a.touches()).toBe(5);
});

test("voir l'offre TITAN+ : deux touchers", async () => {
  const a = await ouvrirAppli();
  await suivre(a, ["tab-profile-button", "profile-subscription"]);
  expect(a.ecran()).toBe("TitanPlus");
  expect(a.touches()).toBe(2);
});

test("changer de langue : quatre touchers", async () => {
  const a = await ouvrirAppli();
  await suivre(a, ["tab-profile-button", "profile-settings", "set-language", "language-en"]);
  // La feuille s'en va d'abord, puis tout se redessine dans l'autre langue.
  await waitFor(() => expect(getLocale()).toBe("en"));
  setLocaleForTests("fr");
  expect(a.touches()).toBe(4);
});
