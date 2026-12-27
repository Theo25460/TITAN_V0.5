/* N9: « À traiter » on the phone: who waits, why, one gesture; the message prepared from the facts; one suggested session adjusted. The rules are
   the website's (tests/coach-traiter.test.mjs); here, the screens above them. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { CoachToDo } from "../src/core/coachTraiter";
import { flagsKey } from "../src/data/flags";
import { setLocaleForTests } from "../src/i18n";
import { appels, client, envois, jour, message, MOI, montrer, partir, serveur, sportif, tache } from "../test-fixtures/coach";
import { plain } from "../test-fixtures/stack";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockGo = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: jest.requireActual("../test-fixtures/coach").serveur.compte }, access_token: "t" } } }) }, rpc: (n: string, p: object) => jest.requireActual("../test-fixtures/coach").repondre(n, p), from: (n: string) => jest.requireActual("../test-fixtures/coach").lireTable(n) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/coach").serveur.compte }));
jest.mock("../src/lib/network", () => ({ useOnline: () => jest.requireActual("../test-fixtures/coach").serveur.enLigne, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockGo }), useIsFocused: () => true }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CoachScreen } = require("../src/screens/community/CoachScreen");
const { CoachTalkScreen } = require("../src/screens/community/CoachTalkScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const TABLEAU = "screens.coach_board", SUIVI = "screens.coach_followup";
const texte = (id: string): string => { const lire = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === "string" ? c : lire(c as never))).join(" "); return plain(lire(screen.getByTestId(id) as never)).replace(/\s+/g, " ").trim(); };
const depuis = (n: number) => `${jour(-n)}T10:00:00.000Z`;
const rang = (n: number) => CoachToDo.bornes().length - 1 - n;
/** What the server says of one athlete; quiet: nothing to do for them. */
const ligne = (plus: object = {}) => ({ days: [[rang(1), "running", 1, 45, 0]], last: { date: depuis(1), sport: "running", val: 8, unit: "km", duration: 45 }, planned: [{ title: "Footing", sport: "running", planned_date: jour(5), status: "accepted" }], until: jour(5), unread: null, seen: [], ...plus });
const muet = (n: number) => ligne({ days: [], last: { date: depuis(n), sport: "running", val: 8, unit: "km", duration: 45 } });
const noms = { "1": "Aya Morel", "2": "Basile Roy", "3": "Chloé Novak", "4": "Dario Petit" } as const;
const monde = (rows: Record<string, object>, plus: object = {}) => ({
  links: Object.entries(noms).map(([id, athlete_name]) => sportif(id, { athlete_name, sport: null, since_date: jour(-80), accepted_at: depuis(80) })), plus: { capacity: 15, seatsUsed: 4, plan: { plan: "coach_pro" } }, tableau: { owner: MOI, rows }, ...plus,
});
const quatre = () => ({ "1": ligne({ unread: { n: 2, at: depuis(0) } }), "2": muet(16), "3": ligne(), "4": ligne() });
const ouvrir = (m: object, flags: string[] = [TABLEAU]) => { partir(m as never); for (const f of flags) serveur.flags[f] = true; return montrer(<CoachScreen />); };
beforeEach(() => { jest.clearAllMocks(); });

test("who waits, the reason, one read for everybody", async () => {
  ouvrir(monde(quatre()));
  expect(await screen.findByTestId("coach-todo-1", undefined, slow)).toBeTruthy();
  expect(texte("coach-todo-1")).toMatch(/Aya Morel 2 nouveaux messages depuis .*Répondre$/);
  expect(texte("coach-todo-2")).toMatch(/Basile Roy Pas de séance depuis 16 jours Écrire C’est vu$/);
  expect(screen.queryByTestId("coach-todo-3")).toBeNull();
  // Everybody is below, those who wait first; the week and the habit of each one, and nothing else.
  expect(texte("coach-athlete-3")).toMatch(/^Chloé Novak (45 min|Rien cette semaine)/);
  expect([...new Set(appels.map((a) => a.nom))].filter((n) => n !== "titan_feature_flags_v1").sort()).toEqual(["snapshot", "titan_coach_board_v1"]);
  expect((envois("titan_coach_board_v1")[0] as { p_data: { days: string[] } }).p_data.days.length).toBeGreaterThan(28);
  fireEvent.press(screen.getByTestId("coach-todo-why"));
  expect(await screen.findByTestId("coach-todo-sources")).toBeTruthy();
  expect(texte("coach-todo-sources")).toMatch(/L’effort ressenti n’y entre jamais\. Aucun n’est un avis médical\./);
});

test("nobody waits: it is said; sixty athletes: five lines, then the rest on demand", async () => {
  ouvrir(monde({ "1": ligne(), "2": ligne(), "3": ligne(), "4": ligne() }));
  expect(await screen.findByTestId("coach-todo-none", undefined, slow)).toBeTruthy();
  screen.unmount();
  const links = Array.from({ length: 60 }, (_, i) => sportif(`s${i}`, { athlete_name: `Sportif ${i}`, sport: null, since_date: jour(-80), accepted_at: depuis(80) }));
  ouvrir({ ...monde(Object.fromEntries(links.map((l, i) => [l.id, i % 6 ? ligne() : muet(12 + i)]))), links });
  expect(await screen.findByTestId("coach-todo-more", undefined, slow)).toBeTruthy();
  expect(screen.getAllByTestId(/^coach-todo-s\d+$/)).toHaveLength(5);
  // The longest silence first.
  expect(screen.getAllByTestId(/^coach-todo-s\d+$/)[0]!.props.testID).toBe("coach-todo-s54");
  fireEvent.press(screen.getByTestId("coach-todo-more"));
  expect(screen.getAllByTestId(/^coach-todo-s\d+$/)).toHaveLength(10);
  expect(envois("titan_coach_board_v1")).toHaveLength(1);
});

test("one count for each reason: a touch reads it alone, and nobody hides behind a message", async () => {
  const links = Array.from({ length: 20 }, (_, i) => sportif(`s${i}`, { athlete_name: `Sportif ${i}`, sport: null, since_date: jour(-80), accepted_at: depuis(80) }));
  // Six write; two are silent, one of them also wrote.
  ouvrir({ ...monde(Object.fromEntries(links.map((l, i) => [l.id, i < 6 ? { ...(i ? ligne() : muet(20)), unread: { n: 1, at: depuis(0) } } : i === 9 ? muet(14) : ligne()]))), links });
  expect(await screen.findByTestId("coach-todo-kind-all", undefined, slow)).toBeTruthy();
  expect(["all", "message", "silence"].map((k) => texte(`coach-todo-kind-${k}`))).toEqual(["Tout, 7", "Messages, 6", "Silences, 2"]);
  expect(screen.queryByTestId("coach-todo-kind-refus")).toBeNull();
  fireEvent.press(screen.getByTestId("coach-todo-kind-silence"));
  expect(screen.getAllByTestId(/^coach-todo-s\d+$/).map((x) => x.props.testID)).toEqual(["coach-todo-s0", "coach-todo-s9"]);
  expect(texte("coach-todo-s0")).toMatch(/Pas de séance depuis 20 jours Écrire C’est vu$/);
  // Both handled: the kind is gone, the whole list is back.
  fireEvent.press(screen.getByTestId("coach-todo-seen-s0"));
  await waitFor(() => expect(screen.queryByTestId("coach-todo-s0")).toBeNull(), slow);
  fireEvent.press(screen.getByTestId("coach-todo-seen-s9"));
  await waitFor(() => expect(screen.getAllByTestId(/^coach-todo-s\d+$/)).toHaveLength(5), slow);
  expect(screen.getByText("À traiter, 6")).toBeTruthy();
  // One kind left: nothing to sort.
  expect(screen.queryByTestId("coach-todo-kind-all")).toBeNull();
}, 30000);

test.each([["no offer", { capacity: 3, plan: null }], ["Coach Ultra", { capacity: 15, plan: { plan: "coach_pro" } }]])("a coach without an athlete, %s: an example said as such, and nothing to touch in it", async (_, plus) => {
  ouvrir({ links: [], plus });
  expect(await screen.findByTestId("coach-example", undefined, slow)).toBeTruthy();
  expect(texte("coach-example")).toBe("Exemple, personne inventée À traiter, 1 Camille Martin 1 nouveau message, hier Mes sportifs Camille Martin 1 h 35, 1 h 30 d’habitude");
  expect(within(screen.getByTestId("coach-example")).queryAllByRole("button")).toEqual([]);
  expect(envois("titan_coach_board_v1")).toEqual([]);
});

test("without an offer nor an athlete, flag closed: no invented example", async () => {
  ouvrir({ links: [], plus: { capacity: 3, plan: null } }, []);
  expect(await screen.findByTestId("coach-none", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("coach-example")).toBeNull();
});

test("the habit stops at the same day; a chosen name that is not a first name is not greeted as one", () => {
  const { draftOf, weekSaid } = require("../src/screens/community/CoachToDo"); // eslint-disable-line @typescript-eslint/no-require-imports
  const x = { lien: { id: "1", coach_id: MOI, athlete_name: "Elias Weber" }, lu: true, semaine: { minutes: 91, seances: 2, sansDuree: 0 }, habitude: 188, repere: { minutes: 95, entiere: false }, raisons: [] };
  expect(plain(weekSaid(x))).toBe("1 h 31, 1 h 35 d’habitude");
  expect(plain(weekSaid({ ...x, repere: { minutes: 0, entiere: false } }))).toBe("1 h 31, 3 h 08 par semaine");
  expect(plain(weekSaid({ ...x, habitude: null, repere: null }))).toBe("1 h 31");
  const dit = (athlete_name: string) => plain(draftOf({ ...x, lien: { ...x.lien, athlete_name }, raison: { quoi: "manquees", jours: ["2027-01-09", "2027-01-11"], n: 2 } }));
  expect(dit("Elias Weber")).toBe("Bonjour Elias,\nComment s’est passée ta semaine ? Si les séances prévues samedi et lundi tombaient mal, on les change ensemble.");
  expect(dit("runner_42")).toMatch(/^Bonjour,\nComment/);
});

test("« C'est vu »: the line leaves, the server keeps it, and it can come back; a refusal leaves it there", async () => {
  ouvrir(monde(quatre()));
  fireEvent.press(await screen.findByTestId("coach-todo-seen-2", undefined, slow));
  await waitFor(() => expect(screen.queryByTestId("coach-todo-2")).toBeNull(), slow);
  const cle = `silence:${jour(-16)}`;
  expect(envois("titan_coach_board_seen_v1")).toEqual([{ p_link: "2", p_key: cle, p_seen: true }]);
  fireEvent.press(await screen.findByTestId("toast-action"));
  expect(await screen.findByTestId("coach-todo-2", undefined, slow)).toBeTruthy();
  expect(envois("titan_coach_board_seen_v1")[1]).toEqual({ p_link: "2", p_key: cle, p_seen: false });
  serveur.refus.titan_coach_board_seen_v1 = "SHARING_UNAVAILABLE";
  fireEvent.press(screen.getByTestId("coach-todo-seen-2"));
  expect(await screen.findByText("Ce suivi n’est plus actif.", undefined, slow)).toBeTruthy();
  expect(screen.getByTestId("coach-todo-2")).toBeTruthy();
});

test("writing: the message says the fact, waits for the coach, and the signal is handled once it has left", async () => {
  ouvrir(monde(quatre()));
  fireEvent.press(await screen.findByTestId("coach-todo-act-1", undefined, slow));
  expect(mockGo).toHaveBeenLastCalledWith("CoachTalk", { suivi: "1" });
  fireEvent.press(screen.getByTestId("coach-todo-act-2"));
  const [, params] = mockGo.mock.calls.at(-1)!;
  expect(params.suivi).toBe("2");
  expect(plain(params.mot)).toMatch(/^Bonjour Basile,\nComment vas-tu \? La dernière séance que je vois date du .+\. Dis-moi si tu veux adapter la suite\.$/);
  expect(params.mot).not.toMatch(/fatigue|effort|blessure|malad/i);
  screen.unmount();
  serveur.messages["2"] = { rows: [message("m1", { mine: true })], more: false };
  montrer(<CoachTalkScreen navigation={{ setOptions: jest.fn(), popTo: jest.fn() }} route={{ params }} />);
  expect((await screen.findByTestId("coach-message", undefined, slow)).props.value).toBe(params.mot);
  expect(envois("titan_coach_message_send_v1")).toEqual([]);
  fireEvent.press(screen.getByTestId("coach-send"));
  await waitFor(() => expect(envois("titan_coach_message_send_v1")).toEqual([{ p_link: "2", p_body: params.mot }]), slow);
  await waitFor(() => expect(envois("titan_coach_board_seen_v1")).toEqual([{ p_link: "2", p_key: params.signal, p_seen: true }]), slow);
});

/** One suggested session as titan_coach_followup_v1 says it. */
const dossier = (id: string, plus: object = {}) => ({ ...tache(id), link_id: "1", state: "planned", status: "accepted", moved_date: null, effective_date: jour(2), done_date: null, pending_change: null, can_act: true, coach_next: "none", ...plus });
const file = (r: object) => ({ owner: MOI, paused: 0, rows: [{ athlete_name: "Aya Morel", ...r }] });

test("an accepted session: only what changes leaves, and the athlete's version stays until the answer", async () => {
  const d = dossier("t1", { state: "overdue", coach_next: "gap", revision: 4 });
  ouvrir({ ...monde(quatre()), file: file(d), dossiers: { t1: d } }, [TABLEAU, SUIVI]);
  fireEvent.press(await screen.findByTestId("coach-queue-t1", undefined, slow));
  expect(await screen.findByTestId("coach-edit", undefined, slow)).toBeTruthy();
  expect(texte("coach-adjust")).toMatch(/Aya Morel a accepté cette séance\. Sa version reste la bonne jusqu’à sa réponse\./);
  // Nothing changed: nothing leaves.
  fireEvent.press(screen.getByTestId("coach-adjust-send"));
  expect(await screen.findByText("Rien n’a changé. Modifie la séance d’abord.")).toBeTruthy();
  fireEvent.changeText(screen.getByTestId("coach-edit-words"), "Vingt minutes, très souple");
  fireEvent.changeText(screen.getByTestId("coach-adjust-word"), "Semaine chargée");
  fireEvent.press(screen.getByTestId("coach-adjust-send"));
  await waitFor(() => expect(envois("propose_change")).toEqual([{ id: "t1", revision: 4, instructions: "Vingt minutes, très souple", note: "Semaine chargée" }]), slow);
  await waitFor(() => expect(screen.queryByTestId("coach-edit")).toBeNull(), slow);
});

test("a session to discuss: the new version leaves, then the old one goes; after a cut, it does not leave twice", async () => {
  const d = dossier("t1", { state: "to_discuss", status: "proposed", coach_next: "gap", discuss_note: "Je voyage ce jour-là" });
  ouvrir({ ...monde({ ...quatre(), "1": ligne() }), file: file(d), dossiers: { t1: d }, taches: { "1": [tache("t1")] } }, [TABLEAU, SUIVI]);
  await waitFor(() => expect(texte("coach-todo-1")).toMatch(/Veut parler de « Séance t1 » avant de répondre Voir$/), slow);
  fireEvent.press(screen.getByTestId("coach-todo-act-1"));
  expect(await screen.findByTestId("coach-edit", undefined, slow)).toBeTruthy();
  expect(texte("coach-adjust-note")).toBe("« Je voyage ce jour-là »");
  fireEvent.changeText(screen.getByTestId("coach-edit-title"), "Footing court ");
  serveur.avant.assign = () => { serveur.taches["1"]!.push(tache("neuf", { title: "Footing court" })); };
  serveur.refus.cancel_assignment = ["RATE_LIMITED"] as never;
  fireEvent.press(screen.getByTestId("coach-adjust-send"));
  expect(await screen.findByText("Trop de demandes. Réessaie dans un instant.", undefined, slow)).toBeTruthy();
  expect(envois("assign")).toEqual([{ link_id: "1", title: "Footing court", sport: "running", planned_date: jour(2), instructions: "Souple" }]);
  fireEvent.press(screen.getByTestId("coach-adjust-send"));
  await waitFor(() => expect(envois("cancel_assignment")).toHaveLength(2), slow);
  expect(envois("assign")).toHaveLength(1);
  expect(envois("cancel_assignment")[1]).toEqual({ id: "t1", revision: 1, status: "cancelled" });
});

test("the athlete's sheet: what is still ahead, each one adjustable; nothing of it without the flags", async () => {
  const d = dossier("t1", { status: "declined", state: "declined", coach_next: "gap", revision: 2 });
  const taches = { "1": [tache("t1", { status: "declined", revision: 2 }), tache("vieille", { planned_date: jour(-3), status: "accepted" }), tache("faite", { status: "completed" })] };
  for (const flags of [[TABLEAU, SUIVI], [SUIVI]]) {
    ouvrir({ ...monde({ ...quatre(), "1": ligne() }), dossiers: { t1: d }, taches }, flags);
    serveur.flags["screens.coachtools"] = false;
    fireEvent.press(await screen.findByTestId("coach-open-1", undefined, slow));
    if (!flags.includes(TABLEAU)) { await act(async () => { await new Promise((go) => { setTimeout(go, 50); }); }); expect(screen.queryByTestId("coach-suggested")).toBeNull(); break; }
    expect(await screen.findByTestId("coach-suggested-t1", undefined, slow)).toBeTruthy();
    expect(texte("coach-suggested-t1")).toMatch(/^Séance t1 .+\. Refusée$/);
    expect(screen.queryByTestId("coach-suggested-vieille")).toBeNull();
    expect(screen.queryByTestId("coach-suggested-faite")).toBeNull();
    fireEvent.press(screen.getByTestId("coach-suggested-t1"));
    fireEvent.changeText(await screen.findByTestId("coach-edit-title", undefined, slow), "Plus court");
    fireEvent.press(screen.getByTestId("coach-adjust-send"));
    await waitFor(() => expect(envois("propose_change")).toEqual([{ id: "t1", revision: 2, title: "Plus court" }]), slow);
    screen.unmount();
  }
});

test("the athlete answered meanwhile: nothing leaves, and it is said", async () => {
  const d = dossier("t1", { state: "to_discuss", status: "proposed", coach_next: "gap" });
  ouvrir({ ...monde({ ...quatre(), "1": ligne() }), file: file(d), dossiers: { t1: d }, taches: { "1": [tache("t1", { status: "accepted", revision: 2 })] } }, [TABLEAU, SUIVI]);
  await waitFor(() => expect(screen.getByTestId("coach-todo-act-1")).toBeTruthy(), slow);
  fireEvent.press(screen.getByTestId("coach-todo-act-1"));
  fireEvent.changeText(await screen.findByTestId("coach-edit-title", undefined, slow), "Autre");
  fireEvent.press(screen.getByTestId("coach-adjust-send"));
  expect(await screen.findByText("Ce suivi vient de changer. Vérifie, puis recommence.", undefined, slow)).toBeTruthy();
  expect([...envois("assign"), ...envois("cancel_assignment")]).toEqual([]);
});

test("a session that moved behind the open sheet: it is said, what the coach typed stays, and the second try starts from the new version", async () => {
  const d = dossier("t1", { state: "overdue", coach_next: "gap", revision: 4 }), dossiers: Record<string, object> = { t1: d };
  ouvrir({ ...monde(quatre()), file: file(d), dossiers }, [TABLEAU, SUIVI]);
  fireEvent.press(await screen.findByTestId("coach-queue-t1", undefined, slow));
  fireEvent.changeText(await screen.findByTestId("coach-edit-words", undefined, slow), "Très souple");
  dossiers.t1 = { ...d, revision: 5, title: "Côtes" };
  serveur.refus.propose_change = "COACH_CONFLICT";
  fireEvent.press(screen.getByTestId("coach-adjust-send"));
  expect(await screen.findByText("Ce suivi vient de changer. Vérifie, puis recommence.", undefined, slow)).toBeTruthy();
  await waitFor(() => expect(screen.getByTestId("coach-edit-title").props.value).toBe("Côtes"), slow);
  expect(screen.getByTestId("coach-edit-words").props.value).toBe("Très souple");
  delete serveur.refus.propose_change;
  fireEvent.press(screen.getByTestId("coach-adjust-send"));
  await waitFor(() => expect(envois("propose_change")).toHaveLength(2), slow);
  expect(envois("propose_change")[1]).toEqual({ id: "t1", revision: 5, instructions: "Très souple" });
});

test("closed then opened again: the sheet starts from what the server says now, not from what it remembered", async () => {
  const d = dossier("t1", { state: "overdue", coach_next: "gap", revision: 4 }), dossiers: Record<string, object> = { t1: d };
  ouvrir({ ...monde(quatre()), file: file(d), dossiers }, [TABLEAU, SUIVI]);
  fireEvent.press(await screen.findByTestId("coach-queue-t1", undefined, slow));
  expect((await screen.findByTestId("coach-edit-title", undefined, slow)).props.value).toBe("Séance t1");
  fireEvent.press(screen.getByTestId("sheet-close"));
  dossiers.t1 = { ...d, revision: 5, title: "Côtes" };
  fireEvent.press(screen.getByTestId("coach-queue-t1"));
  await waitFor(() => expect(screen.getByTestId("coach-edit-title").props.value).toBe("Côtes"), slow);
});

test("the read fails: it is said once, with a second try, and no line waits forever", async () => {
  ouvrir(monde(quatre()));
  screen.unmount();
  partir(monde(quatre()) as never);
  serveur.flags[TABLEAU] = true;
  serveur.refus.titan_coach_board_v1 = "server closed the connection";
  montrer(<CoachScreen />);
  expect(await screen.findByText("Réessayer", undefined, slow)).toBeTruthy();
  expect(texte("coach-athlete-1")).not.toContain("…");
  delete serveur.refus.titan_coach_board_v1;
  fireEvent.press(screen.getByText("Réessayer"));
  expect(await screen.findByTestId("coach-todo-1", undefined, slow)).toBeTruthy();
});

test("a server without the function, or a flag it closed: the screen of before, asked once", async () => {
  for (const cas of ["absente", "fermée"]) {
    ouvrir(monde(quatre(), { ...(cas === "absente" ? { tableau: undefined } : {}), dernieres: { "1": depuis(1) } }));
    if (cas === "fermée") serveur.refus.titan_coach_board_v1 = "FEATURE_DISABLED";
    await waitFor(() => expect(envois("titan_coach_last_sessions_v1").length).toBe(1), slow);
    expect(await screen.findByTestId("coach-athlete-1", undefined, slow)).toBeTruthy();
    expect(screen.queryByTestId("coach-todo")).toBeNull();
    expect(envois("titan_coach_board_v1")).toHaveLength(1);
    screen.unmount();
  }
});

test("the flags arrive after the screen: « À traiter » appears by itself", async () => {
  ouvrir(monde(quatre()), []);
  expect(await screen.findByTestId("coach-athlete-1", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("coach-todo")).toBeNull();
  serveur.flags = { ...serveur.flags, [TABLEAU]: true };
  await act(async () => { await client.qc.invalidateQueries({ queryKey: flagsKey(MOI) }); });
  expect(await screen.findByTestId("coach-todo-1", undefined, slow)).toBeTruthy();
});

test("English and German say the same thing, without a French word", async () => {
  for (const [langue, dit] of [["en", /Basile Roy No session for 16 days Write Seen$/], ["de", /Basile Roy .*16 Tagen.* Schreiben Gesehen$/]] as const) {
    partir(monde(quatre()) as never);
    serveur.flags[TABLEAU] = true;
    setLocaleForTests(langue);
    montrer(<CoachScreen />);
    expect(await screen.findByTestId("coach-todo-2", undefined, slow)).toBeTruthy();
    expect(texte("coach-todo-2")).toMatch(dit);
    screen.unmount();
  }
});
