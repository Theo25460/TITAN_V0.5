/* F9 « Le coach va plus vite », on the phone: « Copier une de ses semaines » sends the sessions of a week seven days later, never twice, whatever is
   cut; « Écrire à partir du bilan » puts three facts in the field and sends nothing; the effort leaves the athlete's side only when they
   opened it. The rules are the website's (tests/coach-reprise.test.mjs); here, the screens above them. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { envois, message, montrer, partir, serveur, sportif, suivi, tache } from "../test-fixtures/coach";
import { Alone, plain } from "../test-fixtures/stack";
import { setLocaleForTests } from "../src/i18n";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockGo = jest.fn(), mockBack = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: jest.requireActual("../test-fixtures/coach").serveur.compte }, access_token: "t" } } }) }, rpc: (n: string, p: never) => jest.requireActual("../test-fixtures/coach").repondre(n, p), from: (n: string) => jest.requireActual("../test-fixtures/coach").lireTable(n) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/coach").serveur.compte, useAuth: () => ({ owner: jest.requireActual("../test-fixtures/coach").serveur.compte, status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => jest.requireActual("../test-fixtures/coach").serveur.enLigne, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockGo }), useIsFocused: () => true }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable @typescript-eslint/no-require-imports */
const { MyCoachScreen } = require("../src/screens/community/MyCoachScreen");
const { CoachScreen } = require("../src/screens/community/CoachScreen");
const { CoachTalkScreen } = require("../src/screens/community/CoachTalkScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

/** Monday 18 January 2027 at eight: the coach looks at the week that is over. Only the date is invented; the timers are real. */
const lundi = (quand = "2027-01-18T08:00:00") => jest.useFakeTimers({ now: new Date(quand), doNotFake: ["hrtime", "nextTick", "performance", "queueMicrotask", "setImmediate", "clearImmediate", "setInterval", "clearInterval", "setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback"] });
const attendre = (ms = 80) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const texte = (id: string): string => { const lire = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === "string" ? c : lire(c as never))).join(" "); return plain(lire(screen.getByTestId(id) as never)).replace(/ +/g, " ").trim(); };
const valeur = (id: string) => plain(String(screen.getByTestId(id).props.value));
const SEMAINE = [tache("footing", { title: "Footing", status: "completed", planned_date: "2027-01-11", instructions: "Souple" }), tache("cotes", { title: "Côtes", status: "accepted", planned_date: "2027-01-13", instructions: "" }), tache("piste", { title: "Piste", status: "declined", planned_date: "2027-01-14", instructions: "" }), tache("longue", { title: "Sortie longue", status: "accepted", planned_date: "2027-01-16", instructions: "" })];
const seance = (id: string, date: string, plus: object = {}) => ({ id, sport: "running", date, val: 8, unit: "km", details: { duration: 50 }, ...plus });
/** The server keeps what it accepts, as the real one does. perdue: the nth answer is lost, before or after the session arrived. */
function garder(perdue: Record<number, "avant" | "apres"> = {}) {
  let n = 0;
  serveur.avant.assign = () => {
    const { link_id, ...x } = envois("assign").at(-1) as { link_id: string; title: string }, coupe = perdue[++n];
    if (coupe !== "avant") (serveur.taches[link_id] ??= []).push(tache(`neuve-${n}`, x));
    serveur.refus.assign = coupe ? ["Network request failed"] : [];
  };
}
const chez = (titre: string) => (serveur.taches.l1 ?? []).filter((t) => t.title === titre && t.planned_date >= "2027-01-18").length;
const parler = async () => { montrer(<Alone screen={CoachTalkScreen as never} params={{ suivi: "l1" }} navigate={mockGo} popTo={mockBack} />); await screen.findByTestId("coach-message", undefined, slow); };
const ouvrir = async () => { fireEvent.press(await screen.findByTestId("coach-again", undefined, slow)); await screen.findByTestId("coach-week-sheet", undefined, slow); await attendre(); };
const envoyer = () => fireEvent.press(screen.getByTestId("coach-week-send"));

beforeEach(() => {
  jest.clearAllMocks(); lundi();
  partir({ links: [sportif("l1", { athlete_name: "Alix", sport: null })], taches: { l1: SEMAINE.map((x) => ({ ...x })) } });
  serveur.avant = {}; serveur.refus = {};
  serveur.seances.l1 = [seance("a", "2027-01-11T18:00:00+01:00"), seance("b", "2027-01-16T09:00:00+01:00", { details: { duration: 55, bio: { rpe: 8 } } }), seance("vieille", "2027-01-05T09:00:00+01:00")];
});
afterEach(() => { jest.useRealTimers(); setLocaleForTests("fr"); });

/* ---------- Copier une de ses semaines ---------- */
test("a week in four touches: the athlete, « Copier une de ses semaines », « Envoyer 3 séances », then the message, already written from facts", async () => {
  garder();
  montrer(<Alone screen={CoachScreen as never} navigate={mockGo} />);
  fireEvent.press(await screen.findByTestId("coach-open-l1", undefined, slow)); // 1
  expect(mockGo).toHaveBeenCalledWith("CoachTalk", { suivi: "l1" });
  screen.unmount();
  await parler();
  await ouvrir(); // 2
  expect(texte("coach-week-sheet")).toContain("Tes séances du 11 au 17 janvier, sept jours plus tard.");
  expect(["footing", "cotes", "piste", "longue"].map((id) => screen.getByTestId(`coach-week-pick-${id}`).props.accessibilityState.checked)).toEqual([true, true, false, true]);
  expect(texte("coach-week-row-footing")).toContain("Lundi 18 janvier, Course à pied");
  expect(texte("coach-week-row-piste")).toContain("Refusée le 14 janvier");
  expect(envois("assign")).toEqual([]);
  envoyer(); // 3
  await waitFor(() => expect(screen.queryByTestId("coach-week-sheet")).toBeNull(), slow);
  expect(envois("assign")).toEqual([
    { link_id: "l1", title: "Footing", sport: "running", planned_date: "2027-01-18", instructions: "Souple" },
    { link_id: "l1", title: "Côtes", sport: "running", planned_date: "2027-01-20", instructions: "" },
    { link_id: "l1", title: "Sortie longue", sport: "running", planned_date: "2027-01-23", instructions: "" },
  ]);
  expect(await screen.findByText("3 séances envoyées.", undefined, slow)).toBeTruthy();
  await waitFor(() => expect(valeur("coach-message")).toBe("Semaine du 11 au 17 janvier :\n- 2 séances, 1 h 45\n- Prévu : 1 faite sur 3\n- Effort ressenti : 8 sur 10, noté sur 1 séance"), slow);
  expect(screen.getByText("Change ce que tu veux. Rien ne part sans toi.")).toBeTruthy();
  expect(envois("titan_coach_message_send_v1")).toEqual([]);
  fireEvent.press(screen.getByTestId("coach-send")); // 4
  await waitFor(() => expect(envois("titan_coach_message_send_v1")).toHaveLength(1), slow);
});

test.each([[1, "avant"], [1, "apres"], [2, "avant"], [2, "apres"], [3, "avant"], [3, "apres"]] as const)("cut at session %i, %s it arrived: it is said, and the second try sends only what is missing", async (n, quand) => {
  garder({ [n]: quand });
  await parler(); await ouvrir(); envoyer();
  await waitFor(() => expect(screen.getByTestId("coach-week-error")).toBeTruthy(), slow);
  expect(texte("coach-week-error")).toContain("Ce qui est arrivé ne partira pas deux fois.");
  if (n > 1) expect(texte("coach-week-error")).toContain(n === 2 ? "1 séance sur 3 est partie." : "2 séances sur 3 sont parties.");
  await attendre();
  envoyer();
  await waitFor(() => expect(screen.queryByTestId("coach-week-sheet")).toBeNull(), slow);
  expect(["Footing", "Côtes", "Sortie longue"].map(chez)).toEqual([1, 1, 1]);
  expect(chez("Piste")).toBe(0);
});

test("two touches on « Envoyer » are one; done again, the week is already there and nothing leaves", async () => {
  garder();
  await parler(); await ouvrir(); envoyer(); envoyer(); envoyer();
  await waitFor(() => expect(screen.queryByTestId("coach-week-sheet")).toBeNull(), slow);
  await attendre();
  expect(envois("assign")).toHaveLength(3);
  fireEvent.changeText(screen.getByTestId("coach-message"), "");
  await ouvrir();
  expect(screen.queryByTestId("coach-week-pick-footing")).toBeNull();
  expect(texte("coach-week-row-footing")).toContain("Déjà proposée");
  envoyer(); await attendre();
  expect(texte("coach-week-error")).toBe("Choisis au moins une séance.");
  expect(envois("assign")).toHaveLength(3);
});

test("another device has just sent the same week: it is read again before anything leaves", async () => {
  await parler(); await ouvrir();
  serveur.taches.l1!.push(...["Footing", "Côtes", "Sortie longue"].map((title, i) => tache(`ailleurs-${i}`, { title, planned_date: ["2027-01-18", "2027-01-20", "2027-01-23"][i] })));
  envoyer();
  await waitFor(() => expect(screen.queryByTestId("coach-week-sheet")).toBeNull(), slow);
  expect(envois("assign")).toEqual([]);
  expect(await screen.findByText("Ces séances étaient déjà proposées.", undefined, slow)).toBeTruthy();
});

test("the server refuses: its sentence, the sheet stays, nothing is counted as sent", async () => {
  serveur.refus.assign = ["COACH_CAPACITY_PAUSED"];
  await parler(); await ouvrir(); envoyer();
  await waitFor(() => expect(texte("coach-week-error")).toMatch(/Ce qui est arrivé ne partira pas deux fois\.$/), slow);
  expect(texte("coach-week-error")).not.toMatch(/sur 3/);
  expect(envois("assign")).toHaveLength(1);
});

test("one session is edited, one taken out: only what is chosen leaves, with the new words", async () => {
  garder();
  await parler(); await ouvrir();
  fireEvent.press(screen.getByTestId("coach-week-edit-cotes"));
  fireEvent.changeText(await screen.findByTestId("coach-edit-title", undefined, slow), "  ");
  fireEvent.press(screen.getByTestId("coach-edit-keep"));
  expect(await screen.findByText("Donne un nom à la séance.", undefined, slow)).toBeTruthy();
  fireEvent.changeText(screen.getByTestId("coach-edit-title"), "Côtes courtes");
  fireEvent.changeText(screen.getByTestId("coach-edit-words"), "10 × 30 s");
  fireEvent.press(screen.getByTestId("coach-edit-day"));
  fireEvent.press(await screen.findByTestId("picker-day-21", undefined, slow)); fireEvent.press(screen.getByTestId("picker-ok"));
  fireEvent.press(screen.getByTestId("coach-edit-keep"));
  await waitFor(() => expect(screen.queryByTestId("coach-edit-title")).toBeNull(), slow);
  expect(texte("coach-week-row-cotes")).toMatch(/Côtes courtes.*Jeudi 21 janvier/);
  fireEvent.press(screen.getByTestId("coach-week-pick-longue"));
  expect(screen.getByText("Envoyer 2 séances")).toBeTruthy();
  envoyer();
  await waitFor(() => expect(envois("assign").map((x) => [x.title, x.planned_date, x.instructions])).toEqual([["Footing", "2027-01-18", "Souple"], ["Côtes courtes", "2027-01-21", "10 × 30 s"]]), slow);
});

test("on a Thursday, this week goes to the next one; the week that is over stays one touch away, its past days not chosen", async () => {
  lundi("2027-01-14T10:00:00");
  serveur.taches.l1!.push(tache("avant", { title: "Vélo", planned_date: "2027-01-05" }), tache("bientot", { title: "Nage", planned_date: "2027-01-09" }));
  await parler(); await ouvrir();
  expect(screen.getByTestId("coach-week-row-footing")).toBeTruthy();
  fireEvent.press(screen.getByTestId("coach-week-passee"));
  expect(screen.getByTestId("coach-week-pick-avant").props.accessibilityState.checked).toBe(false);
  expect(texte("coach-week-row-avant")).toContain("Ce jour est passé");
  expect(screen.getByTestId("coach-week-pick-bientot").props.accessibilityState.checked).toBe(true);
});

test("nothing to send again, a paused follow, or the athlete's side: no button", async () => {
  serveur.taches.l1 = [tache("loin", { planned_date: "2026-12-01" })];
  await parler(); await attendre();
  expect(screen.queryByTestId("coach-again")).toBeNull();
  screen.unmount();
  partir({ links: [suivi()], taches: { l1: SEMAINE } }); serveur.avant = {}; serveur.refus = {};
  await parler(); await attendre();
  expect(screen.queryByTestId("coach-again")).toBeNull();
  expect(envois("assignments")).toEqual([]);
});

test("the messages are closed: the sheet of the athlete sends the week again, and proposes no message", async () => {
  garder();
  delete serveur.flags["screens.coachtools"];
  montrer(<Alone screen={CoachScreen as never} navigate={mockGo} />);
  fireEvent.press(await screen.findByTestId("coach-open-l1", undefined, slow));
  await screen.findByTestId("coach-athlete-sheet", undefined, slow);
  expect(screen.queryByTestId("coach-write")).toBeNull();
  await ouvrir(); envoyer();
  expect(await screen.findByText("3 séances envoyées.", undefined, slow)).toBeTruthy();
  expect(envois("assign")).toHaveLength(3);
});

/* ---------- Écrire à partir du bilan ---------- */
const bilan = async () => { fireEvent.press(await screen.findByTestId("coach-athlete-open", undefined, slow)); fireEvent.press(await screen.findByTestId("coach-write", undefined, slow)); await waitFor(() => expect(screen.queryByTestId("coach-athlete-sheet")).toBeNull(), slow); };
test("« Écrire à partir du bilan »: three facts of the period, in the field, after what is already typed; nothing is sent", async () => {
  await parler();
  fireEvent.changeText(screen.getByTestId("coach-message"), "Salut Alix");
  await bilan();
  const faits = "Séances du 20 décembre 2026 au 18 janvier :\n- 3 séances, 2 h 35\n- Prévu : 1 faite sur 3\n- Effort ressenti : 8 sur 10, noté sur 1 séance";
  await waitFor(() => expect(valeur("coach-message")).toBe(`Salut Alix\n${faits}`), slow);
  expect(envois("titan_coach_message_send_v1")).toEqual([]);
  // Asked twice, the same facts are not written twice.
  await bilan();
  expect(valeur("coach-message")).toBe(`Salut Alix\n${faits}`);
});
test("the effort is not shared: no fact, no line, no word about it", async () => {
  serveur.seances.l1 = serveur.seances.l1!.map((s) => ({ ...s, details: { duration: 50 } }) as never);
  await parler(); await bilan();
  await waitFor(() => expect(valeur("coach-message")).toContain("- Dernière séance : Course à pied 8 km, samedi 16 janvier"), slow);
  expect(valeur("coach-message")).not.toMatch(/ffort/);
});
test("the effort is not shared: neither the lines nor an open session says a word about it", async () => {
  serveur.seances.l1 = serveur.seances.l1!.map((s) => ({ ...s, details: { duration: 50, note: "Bonnes jambes" } }) as never);
  await parler();
  fireEvent.press(await screen.findByTestId("coach-athlete-open", undefined, slow));
  expect(texte((await screen.findByTestId("coach-shared-b", undefined, slow)).props.testID)).toContain("8 km, 50 min");
  for (const id of ["coach-shared-a", "coach-shared-b"]) expect(texte(id)).not.toMatch(/ffort/);
  fireEvent.press(screen.getByTestId("coach-shared-b"));
  expect(await screen.findByTestId("coach-shared-sheet", undefined, slow)).toBeTruthy();
  expect(texte("coach-shared-sheet")).toContain("Bonnes jambes");
  expect(texte("coach-shared-sheet")).not.toMatch(/ffort/);
});
test("the summary is closed by its flag: no button to write from it", async () => {
  delete serveur.flags["screens.coachanalysis"];
  await parler();
  fireEvent.press(await screen.findByTestId("coach-athlete-open", undefined, slow));
  await screen.findByTestId("coach-shared-a", undefined, slow);
  expect(screen.queryByTestId("coach-write")).toBeNull();
});
test("the sessions cannot be read: it is said, and what is typed stays", async () => {
  await parler();
  fireEvent.changeText(screen.getByTestId("coach-message"), "Salut");
  fireEvent.press(await screen.findByTestId("coach-athlete-open", undefined, slow));
  await screen.findByTestId("coach-shared-a", undefined, slow);
  serveur.refus.assignments = "TITAN_DOWN";
  fireEvent.press(screen.getByTestId("coach-write"));
  await waitFor(() => expect(screen.getByTestId("coach-write-error")).toBeTruthy(), slow);
  expect(valeur("coach-message")).toBe("Salut");
});

/* ---------- A message leaves once ---------- */
test.each(["arrivé", "jamais arrivé"])("the answer of a message is lost, %s: sending the same words again leaves one message", async (cas) => {
  serveur.messages.l1 = { rows: [message("ancien", { body: "Bravo", mine: true, at: "2027-01-10T10:00:00Z" })], more: false };
  await parler();
  serveur.avant.titan_coach_message_send_v1 = () => { if (cas === "arrivé") serveur.messages.l1!.rows.push(message("neuf", { body: "Bravo", mine: true, at: new Date().toISOString() })); };
  serveur.refus.titan_coach_message_send_v1 = ["Network request failed"];
  fireEvent.changeText(screen.getByTestId("coach-message"), "Bravo");
  fireEvent.press(screen.getByTestId("coach-send"));
  await waitFor(() => expect(screen.getByTestId("coach-message-error")).toBeTruthy(), slow);
  expect(valeur("coach-message")).toBe("Bravo");
  await attendre();
  fireEvent.press(screen.getByTestId("coach-send"));
  await waitFor(() => expect(valeur("coach-message")).toBe(""), slow);
  expect(envois("titan_coach_message_send_v1")).toHaveLength(cas === "arrivé" ? 1 : 2);
});

/* ---------- The effort, the athlete's choice ---------- */
const monCoach = () => montrer(<Alone screen={MyCoachScreen as never} navigate={mockGo} />);
const partage = async () => { fireEvent.press(await screen.findByTestId("coach-share-open", undefined, slow)); await screen.findByTestId("coach-share-scope", undefined, slow); };
test("closed by default; the athlete opens it, for this coach, and is told that sessions already rated are included; then closes it", async () => {
  partir({ links: [suivi({ share_effort: false })], plus: { effort: true } }); serveur.avant = {}; serveur.refus = {};
  monCoach(); await partage();
  expect(texte("coach-share-scope")).toMatch(/Effort ressenti Pas partagé/);
  for (const ouvert of [true, false]) {
    fireEvent.press(screen.getByTestId("coach-share-edit"));
    const b = await screen.findByTestId("coach-scope-effort", undefined, slow);
    expect(b.props.accessibilityState.checked).toBe(!ouvert);
    expect(screen.getByText(/Tes séances déjà notées depuis cette date sont partagées aussi\./)).toBeTruthy();
    fireEvent.press(b);
    serveur.avant.scope = () => { serveur.links = [suivi({ share_effort: ouvert, revision: ouvert ? 4 : 5 })]; };
    await attendre(); fireEvent.press(screen.getByTestId("coach-scope-save"));
    await waitFor(() => expect(envois("scope").at(-1)).toMatchObject({ link_id: "l1", share_effort: ouvert }), slow);
    await waitFor(() => expect(screen.queryByTestId("coach-scope")).toBeNull(), slow);
    await attendre(); await partage();
    expect(texte("coach-share-scope")).toMatch(ouvert ? /Effort ressenti Partagé/ : /Effort ressenti Pas partagé/);
  }
});
test("a server without the setting: « Jamais envoyée », no switch, and the request of before", async () => {
  partir(); serveur.avant = {}; serveur.refus = {};
  monCoach(); await partage();
  expect(texte("coach-share-scope")).toMatch(/Note d’effort Jamais envoyée/);
  fireEvent.press(screen.getByTestId("coach-share-edit"));
  await screen.findByTestId("coach-scope-notes", undefined, slow);
  expect(screen.queryByTestId("coach-scope-effort")).toBeNull();
  await attendre(); fireEvent.press(screen.getByTestId("coach-scope-save"));
  await waitFor(() => expect(envois("scope")).toHaveLength(1), slow);
  expect(Object.keys(envois("scope")[0]!)).not.toContain("share_effort");
});
test("the coach reads how hard it was, when it is shared: the line, and the session", async () => {
  await parler();
  fireEvent.press(await screen.findByTestId("coach-athlete-open", undefined, slow));
  // Its own words, at the end of the row: the second line keeps the day and the measure.
  const shared = within(await screen.findByTestId("coach-shared-b", undefined, slow));
  expect(shared.getByText("Effort 8 sur 10")).toBeTruthy();
  expect(shared.getByText(/8 km, 55 min$/)).toBeTruthy();
  expect(texte("coach-shared-a")).not.toMatch(/effort/);
  fireEvent.press(screen.getByTestId("coach-shared-b"));
  expect(await screen.findByTestId("coach-shared-sheet", undefined, slow)).toBeTruthy();
  expect(texte("coach-shared-sheet")).toMatch(/Effort 8 sur 10/);
});
test("a new coach, on a server that knows the setting: the effort stays private, and is not asked for", async () => {
  partir({ links: [], plus: { effort: true } }); serveur.avant = {}; serveur.refus = {};
  monCoach();
  fireEvent.changeText(await screen.findByTestId("coach-join-token", undefined, slow), "a".repeat(48));
  await screen.findByTestId("coach-join-scope", undefined, slow);
  expect(texte("coach-join-scope")).toContain("Ton effort ressenti reste privé. Tu pourras le partager plus tard.");
  expect(texte("coach-join-scope")).not.toContain("jamais envoyée");
});
test.each([["en", "Week from 11 to 17 January:\n- 2 sessions, 1 h 45", "Copy one of their weeks"], ["de", "Woche vom 11. bis 17. Januar:\n- 2 Einheiten, 1 Std. 45", "Eine Woche kopieren"]] as const)("in %s, the week and its facts are written in that language", async (langue, debut, titre) => {
  garder(); setLocaleForTests(langue);
  await parler();
  expect(await screen.findByText(titre, undefined, slow)).toBeTruthy();
  await ouvrir(); envoyer();
  await waitFor(() => expect(valeur("coach-message").slice(0, debut.length)).toBe(debut), slow);
});
