/* L8 (COA-01, COA-02, COA-05): the conversation of a follow on the phone, for the athlete and for the coach, and the session suggested. One
   case per thing the review of the website found, so that the app does not do it: the order of the proposals, a message read only once it is
   shown, a refusal after which the next try succeeds, one place in the week, offline, two taps, another account. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { type CoachMemory, memoryKey, rememberCoach } from "../src/data/coachMemory";
import { PERSIST_BUSTER, persister, shouldPersist } from "../src/data/queryClient";
import { dehydrate } from "@tanstack/react-query";
import { appels, client, envois, jour, message, minutesAgo, MOI, montrer, partir, serveur, sportif, suivi, tache } from "../test-fixtures/coach";
import { WeekPlan } from "../src/core";
import { scoresOf } from "../src/screens/community/CoachWeek";
import { Prevision } from "../src/core/planning";
import { ecrits, monde } from "../test-fixtures/planning";
import { Alone, plain } from "../test-fixtures/stack";
import { declaredTeen, healthAgreed, undeclared } from "../test-fixtures/accords";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockGo = jest.fn(), mockBack = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: jest.requireActual("../test-fixtures/coach").serveur.compte }, access_token: "t" } } }) }, rpc: (n: string, p: never) => jest.requireActual("../test-fixtures/coach").repondre(n, p), from: (n: string) => jest.requireActual("../test-fixtures/coach").lireTable(n) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/coach").serveur.compte, useAuth: () => ({ owner: jest.requireActual("../test-fixtures/coach").serveur.compte, status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => jest.requireActual("../test-fixtures/coach").serveur.enLigne, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockGo }), useIsFocused: () => jest.requireActual("../test-fixtures/coach").serveur.montre }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable @typescript-eslint/no-require-imports */
const { MyCoachScreen } = require("../src/screens/community/MyCoachScreen");
const { CoachTalkScreen } = require("../src/screens/community/CoachTalkScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const monCoach = (params?: object) => montrer(<Alone screen={MyCoachScreen as never} params={params} navigate={mockGo} />);
const parler = (suivi: string) => montrer(<Alone screen={CoachTalkScreen as never} params={{ suivi }} navigate={mockGo} popTo={mockBack} />);
const texte = (id: string): string => { const lire = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === "string" ? c : lire(c as never))).join(" "); return plain(lire(screen.getByTestId(id) as never)).replace(/ +/g, " ").trim(); };
const ids = (r: RegExp) => screen.queryAllByTestId(r).map((n) => String(n.props.testID));
const attendre = (ms = 60) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const lus = () => envois("titan_coach_messages_read_v1");
const poses = () => Object.values((monde.prefs.schedule as { weeks?: Record<string, { poses?: Record<string, { note?: string }> }> }).weeks ?? {}).flatMap((w) => Object.values(w.poses ?? {})).map((p) => p.note);
beforeEach(() => {
  jest.clearAllMocks(); partir(); ecrits.length = 0;
  Object.assign(monde, { compte: MOI, logs: [], charge: false, enLigne: true, refus: null, prefs: { schedule: {}, cadencePauses: [], favoriteSports: [], weeklyGoalSessions: 4 } });
});

/* ---------- COA-01, « Mon coach » ---------- */
test("COA-01: the last two messages, the field, then the nearest session that waits for an answer, before the rest", async () => {
  serveur.messages.l1 = { rows: ["a", "b", "c"].map((id, i) => message(id, { at: minutesAgo(90 - i * 30), mine: i === 1 })), more: false };
  serveur.taches.l1 = [tache("loin", { planned_date: jour(9) }), tache("proche", { planned_date: jour(1) }), tache("passee", { planned_date: jour(-2) }), tache("prevue", { status: "accepted", planned_date: jour(0) })];
  monCoach();
  await screen.findByTestId("coach-accept-proche", undefined, slow);
  await screen.findByTestId("coach-message-c", undefined, slow);
  expect(ids(/^coach-message-[abc]$/)).toEqual(["coach-message-b", "coach-message-c"]);
  expect(screen.getByTestId("coach-message")).toBeTruthy();
  expect(texte("coach-proposal")).toMatch(/^Séance proche Demain, course à pied Ajouter au planning En discuter$/);
  // The three other ones are below, with their state; only one full button on the page.
  expect(ids(/^coach-task-/)).toHaveLength(4);
  expect(ids(/^coach-accept-/)).toEqual(["coach-accept-proche"]);
  // Everything else is one touch away.
  fireEvent.press(screen.getByTestId("coach-talk-open"));
  expect(mockGo).toHaveBeenCalledWith("CoachTalk", { suivi: "l1" });
});

test("only past days wait: the latest first, and « Accepter » instead of a place in a week that is over", async () => {
  serveur.taches.l1 = [tache("vieille", { planned_date: jour(-9) }), tache("recente", { planned_date: jour(-1) })];
  monCoach();
  const oui = await screen.findByTestId("coach-accept-recente", undefined, slow);
  expect(texte("coach-proposal")).toMatch(/Accepter En discuter$/);
  fireEvent.press(oui);
  await waitFor(() => expect(envois("assignment_status")).toEqual([{ id: "recente", revision: 1, status: "accepted" }]), slow);
  await attendre();
  expect(poses()).toEqual([]);
});

test("« Ajouter au planning » answers the coach, then puts one line in the week, once; two taps are one", async () => {
  serveur.taches.l1 = [tache("t", { planned_date: jour(1) })];
  monCoach();
  const oui = await screen.findByTestId("coach-accept-t", undefined, slow);
  serveur.avant.assignment_status = () => { serveur.taches.l1 = [tache("t", { planned_date: jour(1), status: "accepted", revision: 2 })]; };
  fireEvent.press(oui); fireEvent.press(oui);
  expect(await screen.findByTestId("coach-next", undefined, slow)).toBeTruthy();
  await waitFor(() => expect(poses()).toEqual(["Séance t"]), slow);
  expect(envois("assignment_status")).toEqual([{ id: "t", revision: 1, status: "accepted" }]);
  expect(ecrits).toHaveLength(1);
  // The phone knows which line is the session's: the Planning puts the portrait on it without asking.
  expect(client.qc.getQueryData<CoachMemory>(memoryKey(MOI))!.sessions).toMatchObject([{ id: "t", state: "accepted", line: { placed: true } }]);
});

test("two sessions accepted one after the other, without waiting: both are answered, and each one is put in the week only after its own answer", async () => {
  serveur.taches.l1 = [tache("t", { planned_date: jour(1) }), tache("u", { planned_date: jour(2) })];
  let rendre = () => {};
  serveur.avant.assignment_status = () => new Promise<void>((r) => { rendre = r; });
  monCoach();
  fireEvent.press(await screen.findByTestId("coach-accept-t", undefined, slow));
  await waitFor(() => expect(envois("assignment_status")).toHaveLength(1), slow);
  fireEvent.press(screen.getByTestId("coach-task-u"));
  fireEvent.press(await screen.findByTestId("coach-sheet-accept", undefined, slow));
  await attendre();
  // The second one waits for its turn: nothing is said nor planned for it yet.
  expect(envois("assignment_status").map((x) => x.id)).toEqual(["t"]);
  expect(poses()).toEqual([]);
  serveur.refus.assignment_status = ["", "INVALID_TRANSITION"];
  rendre();
  await waitFor(() => expect(envois("assignment_status").map((x) => x.id)).toEqual(["t", "u"]), slow);
  await attendre();
  rendre();
  await attendre();
  expect(poses()).toEqual(["Séance t"]);
});

/* F3 (point 2): the line in place was the person's own. Taking it for the coach's lost the title and the instructions: they are asked. */
const footing = () => { monde.prefs.schedule = Prevision.prevoir({}, { jour: jour(1), sport: "running", minutes: 45, note: "Footing" }, { today: jour(0) }).schedule; };
test("the same sport already planned that day: both are kept, or the person's own is replaced, and it is said", async () => {
  for (const [bouton, lignes, dit] of [["Garder les deux", ["Footing", "Séance t"], /planning/], ["Remplacer « Footing, 45 min »", ["Séance t"], /« Séance t » remplace « Footing, 45 min »\./]] as const) {
    serveur.taches.l1 = [tache("t", { planned_date: jour(1) })]; footing(); ecrits.length = 0;
    const v = monCoach();
    fireEvent.press(await screen.findByTestId("coach-accept-t", undefined, slow));
    expect(await screen.findByText(/^Tu as déjà ce sport /, undefined, slow)).toBeTruthy();
    // Nothing is written before the answer; the coach already has theirs.
    expect(poses()).toEqual(["Footing"]);
    fireEvent.press(screen.getAllByTestId(/^dialog-/).find((b) => plain(b.props.accessibilityLabel) === bouton)!);
    await waitFor(() => expect(poses().sort()).toEqual([...lignes]), slow);
    expect(ecrits).toHaveLength(1);
    await waitFor(() => expect(screen.getAllByText(/./).some((n) => dit.test(plain([n.props.children].flat(3).join(""))))).toBe(true), slow);
    v.unmount(); partir();
  }
});
test("the question about the same sport is closed without an answer: both stay, nothing of the person's is lost", async () => {
  serveur.taches.l1 = [tache("t", { planned_date: jour(1) })]; footing();
  monCoach();
  fireEvent.press(await screen.findByTestId("coach-accept-t", undefined, slow));
  await screen.findByText(/^Tu as déjà ce sport /, undefined, slow);
  fireEvent.press(within(screen.getByTestId("titan-dialog")).getAllByRole("button", { includeHiddenElements: true })[0]!);
  await waitFor(() => expect(poses().sort()).toEqual(["Footing", "Séance t"]), slow);
});

test("« En discuter » writes the first words in the field and never erases what was typed; nothing leaves by itself", async () => {
  serveur.taches.l1 = [tache("t")]; serveur.messages.l1 = { rows: [message("m")], more: false };
  monCoach();
  fireEvent.press(await screen.findByTestId("coach-discuss-t", undefined, slow));
  expect(plain(screen.getByTestId("coach-message").props.value)).toMatch(/Séance t/);
  fireEvent.changeText(screen.getByTestId("coach-message"), "Je préfère vendredi");
  fireEvent.press(screen.getByTestId("coach-discuss-t"));
  expect(screen.getByTestId("coach-message").props.value).toBe("Je préfère vendredi");
  expect(envois("titan_coach_message_send_v1")).toEqual([]);
});

test("declining asks first, says what the coach will see, and takes nothing out of the week that the person planned", async () => {
  serveur.taches.l1 = [tache("t")];
  monCoach();
  fireEvent.press(await screen.findByTestId("coach-task-t", undefined, slow));
  fireEvent.press(await screen.findByTestId("coach-sheet-decline", undefined, slow));
  expect(await screen.findByText("Refuser cette séance ?", undefined, slow)).toBeTruthy();
  expect(envois("assignment_status")).toEqual([]);
  fireEvent.press(screen.getByTestId("confirmer-oui"));
  await waitFor(() => expect(envois("assignment_status")).toEqual([{ id: "t", revision: 1, status: "declined" }]), slow);
  expect(ecrits).toEqual([]);
});

test("F36: an accepted session whose day has passed is no longer « Prévue »: a neutral sentence, and the way to say it was done", async () => {
  serveur.taches.l1 = [tache("hier", { status: "accepted", planned_date: jour(-1) }), tache("ici", { status: "accepted", planned_date: jour(0) }), tache("loin", { status: "accepted", planned_date: jour(2) })];
  monCoach();
  const rangee = await screen.findByTestId("coach-task-hier", undefined, slow);
  expect(plain(rangee.props.accessibilityLabel)).toMatch(/Pas encore notée/);
  expect(plain(screen.getByTestId("coach-task-loin").props.accessibilityLabel)).toMatch(/Prévue/);
  fireEvent.press(screen.getByTestId("coach-task-loin"));
  await screen.findByTestId("coach-sheet-done", undefined, slow);
  expect(screen.queryByTestId("coach-task-gone")).toBeNull();
  fireEvent.press(rangee);
  await waitFor(() => expect(texte("coach-task-sheet")).toMatch(/^Pas encore notée Son jour est passé\. Si tu l’as faite, dis-le ici\./), slow);
  expect(texte("coach-task-sheet")).not.toMatch(/Prévue/);
  expect(screen.getByTestId("coach-sheet-done")).toBeTruthy();
});

test("point 7: the coach changed the session meanwhile; it is read again, said, and the second try goes through", async () => {
  serveur.taches.l1 = [tache("t", { planned_date: jour(1) })];
  serveur.refus.assignment_status = ["COACH_CONFLICT"];
  monCoach();
  const oui = await screen.findByTestId("coach-accept-t", undefined, slow);
  serveur.avant.assignment_status = () => { serveur.taches.l1 = [tache("t", { planned_date: jour(1), title: "Séance changée", revision: 2 })]; };
  fireEvent.press(oui);
  expect(await screen.findByText("Séance changée", undefined, slow)).toBeTruthy();
  expect(poses()).toEqual([]);
  serveur.avant = {};
  await waitFor(() => expect(screen.getByTestId("coach-accept-t").props.accessibilityState?.busy).toBeFalsy(), slow);
  fireEvent.press(screen.getByTestId("coach-accept-t"));
  await waitFor(() => expect(envois("assignment_status").map((x) => x.revision)).toEqual([1, 2]), slow);
  await waitFor(() => expect(poses()).toEqual(["Séance changée"]), slow);
});

test("the week asks for the agreement on health data before its first note (R7)", async () => {
  undeclared(serveur.compte);
  monCoach();
  fireEvent.press(await screen.findByTestId("coach-week", undefined, slow));
  await attendre(0);
  expect(screen.queryByTestId("coach-week-sheet")).toBeNull();
  expect(envois("titan_coach_checkin_v1")).toEqual([]);
});

test("13 or 14: no week to note (R7)", async () => {
  declaredTeen(serveur.compte);
  monCoach();
  await screen.findByTestId("coach-share-open", undefined, slow);
  await attendre(0);
  expect(screen.queryByTestId("coach-week")).toBeNull();
});
test("13 or 14: the weeks already noted stay readable, with the choice of showing them (R7)", async () => {
  declaredTeen(serveur.compte);
  serveur.points = [{ week: jour(-7), scores: { fatigue: 4 }, note: "", shared: false }];
  monCoach();
  fireEvent.press(await screen.findByTestId("coach-week", undefined, slow));
  expect(await screen.findByTestId("coach-week-sheet", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Fatigue 4 sur 5")).toBeTruthy();
  expect(screen.queryByTestId("coach-week-save")).toBeNull();
  expect(screen.queryByTestId("coach-week-fatigue-3")).toBeNull();
});

test("the week is private until the switch is on, and only the chosen scores leave", async () => {
  healthAgreed(serveur.compte);
  monCoach();
  fireEvent.press(await screen.findByTestId("coach-week", undefined, slow));
  await waitFor(() => expect(screen.getByTestId("coach-week-save").props.accessibilityState?.disabled).toBeFalsy(), slow);
  expect(within(screen.getByTestId("coach-week-sheet")).getByRole("switch").props.accessibilityState).toMatchObject({ checked: false });
  // Nothing chosen: said before any call.
  fireEvent.press(screen.getByTestId("coach-week-save"));
  await attendre(0);
  expect(screen.getByTestId("coach-week-error")).toBeTruthy();
  expect(envois("titan_coach_checkin_v1")).toEqual([]);
  fireEvent.press(screen.getByTestId("coach-week-fatigue-3"));
  fireEvent.press(screen.getByTestId("coach-week-save"));
  await waitFor(() => expect(envois("titan_coach_checkin_v1")).toEqual([{ p_link: "l1", p_scores: { fatigue: 3 }, p_note: null, p_shared: false }]), slow);
});

test("an earlier week says its scores two by two, never four on a line (DES-10)", () => {
  expect(scoresOf({ week: "2026-12-14", scores: { fatigue: 4, energy: 3, sleep: 2, motivation: 4 }, note: "Courte nuit", shared: true } as never).split("\n").map((x) => plain(x))).toEqual(["Fatigue 4 sur 5, Énergie 3 sur 5", "Sommeil 2 sur 5, Motivation 4 sur 5"]);
});

/* ---------- Read means shown ---------- */
test("point 6: every message that was new is shown, then told as read once; nothing new, nothing is told", async () => {
  serveur.messages.l1 = { rows: [message("a"), ...["b", "c", "d"].map((id, i) => message(id, { read: false, at: minutesAgo(30 - i) }))], more: false };
  const v = monCoach();
  await screen.findByTestId("coach-message-d", undefined, slow);
  expect(ids(/^coach-message-[abcd]$/)).toEqual(["coach-message-b", "coach-message-c", "coach-message-d"]);
  await waitFor(() => expect(lus()).toEqual([{ p_link: "l1" }]), slow);
  v.unmount(); partir({ messages: { l1: { rows: [message("a")], more: true } } });
  monCoach();
  await screen.findByTestId("coach-message-a", undefined, slow);
  await attendre();
  expect(lus()).toEqual([]);
});

test("point 6: when new messages may remain before those received, « Mon coach » tells nothing; the whole conversation does", async () => {
  serveur.messages.l1 = { rows: [message("a", { read: false }), message("b", { read: false, at: minutesAgo(5) })], more: true };
  const v = monCoach();
  await screen.findByTestId("coach-message-b", undefined, slow);
  await attendre();
  expect(lus()).toEqual([]);
  v.unmount();
  parler("l1");
  await screen.findByTestId("coach-messages-older", undefined, slow);
  await waitFor(() => expect(lus()).toEqual([{ p_link: "l1" }]), slow);
});

test("a conversation behind another screen is not read: it is told once the screen is in front", async () => {
  serveur.montre = false; serveur.messages.l1 = { rows: [message("a", { read: false })], more: false };
  const v = parler("l1");
  await screen.findByTestId("coach-message-a", undefined, slow);
  await attendre();
  expect(lus()).toEqual([]);
  serveur.montre = true; v.encore(<Alone screen={CoachTalkScreen as never} params={{ suivi: "l1", encore: 1 } as never} navigate={mockGo} />);
  await waitFor(() => expect(lus()).toHaveLength(1), slow);
});

/* ---------- COA-05, the coach answers ---------- */
test("COA-05: from the list, the answer is written and sent in three touches: the athlete, the field, « Envoyer »", async () => {
  serveur.links = [sportif("s1")]; serveur.messages.s1 = { rows: [message("a", { read: false })], more: false };
  parler("s1");
  await screen.findByTestId("coach-message-a", undefined, slow);
  expect(texte("header-title")).toBe("Sportif s1");
  const champ = screen.getByTestId("coach-message"), envoyer = screen.getByTestId("coach-send");
  expect(envoyer.props.accessibilityState).toMatchObject({ disabled: true });
  fireEvent.changeText(champ, "  Oui, prends un jour de repos.  ");
  serveur.avant.titan_coach_message_send_v1 = () => { serveur.messages.s1 = { rows: [message("a"), message("n", { mine: true, body: "Oui, prends un jour de repos.", at: minutesAgo(0), read: false })], more: false }; };
  fireEvent.press(envoyer); fireEvent.press(envoyer);
  expect(await screen.findByTestId("coach-message-n", undefined, slow)).toBeTruthy();
  expect(envois("titan_coach_message_send_v1")).toEqual([{ p_link: "s1", p_body: "Oui, prends un jour de repos." }]);
  expect(screen.getByTestId("coach-message").props.value).toBe("");
});

test("a refused message stays in the field, with the reason; offline it does not leave and says so", async () => {
  serveur.links = [sportif("s1")]; serveur.refus.titan_coach_message_send_v1 = ["RATE_LIMITED"];
  const v = parler("s1");
  fireEvent.changeText(await screen.findByTestId("coach-message", undefined, slow), "Bravo");
  fireEvent.press(screen.getByTestId("coach-send"));
  expect(await screen.findByText("Trop de demandes. Réessaie dans un instant.", undefined, slow)).toBeTruthy();
  expect(screen.getByTestId("coach-message").props.value).toBe("Bravo");
  act(() => { serveur.enLigne = false; });
  v.encore(<Alone screen={CoachTalkScreen as never} params={{ suivi: "s1", encore: 1 } as never} navigate={mockGo} />);
  await waitFor(() => expect(screen.getByTestId("coach-message").props.value).toBe("Bravo"), slow);
  fireEvent.press(screen.getByTestId("coach-send"));
  await attendre();
  expect(envois("titan_coach_message_send_v1")).toHaveLength(1);
});

test("a message of the other one can be reported, after a confirmation; never one of my own", async () => {
  serveur.messages.l1 = { rows: [message("a"), message("b", { mine: true, at: minutesAgo(1) })], more: false };
  parler("l1");
  await screen.findByTestId("coach-message-a", undefined, slow);
  expect(screen.queryByTestId("coach-message-options-b")).toBeNull();
  fireEvent.press(screen.getByTestId("coach-message-options-a"));
  fireEvent.press(await screen.findByTestId("coach-report-a", undefined, slow));
  fireEvent.press(await screen.findByTestId("confirmer-oui", undefined, slow));
  await waitFor(() => expect(envois("titan_coach_message_report_v1")).toEqual([{ p_message: "a", p_reason: "other" }]), slow);
});

test("what an athlete shares is asked for only when the coach opens it", async () => {
  serveur.links = [sportif("s1")];
  parler("s1");
  fireEvent.press(await screen.findByTestId("coach-athlete-open", undefined, slow));
  await waitFor(() => expect(envois("sessions").length + envois("titan_coach_checkins_v1").length).toBeGreaterThan(0), slow);
  expect(envois("sessions").every((x) => x.link_id === "s1")).toBe(true);
});

test("F38: the coach finds the sessions of the athlete by name, above the messages, even when there is none; the athlete sees no such row", async () => {
  serveur.links = [sportif("s1")];
  const v = parler("s1");
  const row = await screen.findByTestId("coach-talk-sessions", undefined, slow);
  expect(texte("coach-talk-sessions")).toMatch(/^Séances partagées Course à pied, depuis le 20 novembre$/);
  expect(envois("sessions")).toEqual([]); // still asked for only when it is opened
  fireEvent.press(row);
  await waitFor(() => expect(screen.getByTestId("coach-athlete-sheet")).toBeTruthy(), slow);
  v.unmount(); partir();
  parler("l1");
  await screen.findByTestId("coach-message", undefined, slow);
  expect(screen.queryByTestId("coach-talk-sessions")).toBeNull();
});

/* ---------- Robustness ---------- */
test("a follow stopped by the other one meanwhile says so, in the conversation and nowhere a white screen", async () => {
  serveur.links = [];
  parler("l1");
  expect(await screen.findByText("Cette conversation n’existe plus.", undefined, slow)).toBeTruthy();
  expect(envois("titan_coach_messages_v1")).toEqual([]);
});

test.each([["the coach", () => sportif("l1"), "Coach", "Espace coach"], ["the athlete", () => suivi(), "MyCoach", "Mon coach"]] as const)("the other one has just stopped the follow, open on the phone of %s: the way out goes back to their own screen", async (_qui, lien, ecran, mot) => {
  serveur.links = [lien()];
  parler("l1");
  await screen.findByTestId("coach-message", undefined, slow);
  serveur.links = [];
  void client.qc.invalidateQueries({ queryKey: ["coaching", MOI, "suivis"] });
  expect(await screen.findByText("Cette conversation n’existe plus.", undefined, slow)).toBeTruthy();
  fireEvent.press(screen.getByText(mot));
  expect(mockBack.mock.calls).toEqual([[ecran]]);
  expect(mockGo).not.toHaveBeenCalled();
});
test("« Arrêter le suivi » from the conversation goes back to « Espace coach », not one screen further with the dead conversation under it", async () => {
  serveur.links = [sportif("s1"), sportif("s2")];
  parler("s1");
  fireEvent.press(await screen.findByTestId("coach-athlete-open", undefined, slow));
  fireEvent.press(await screen.findByTestId("coach-revoke-s1", undefined, slow));
  const oui = await screen.findByTestId("confirmer-oui", undefined, slow);
  serveur.links = [sportif("s2")];
  fireEvent.press(oui);
  await waitFor(() => expect(mockBack.mock.calls).toEqual([["Coach"]]), slow);
  expect(mockGo).not.toHaveBeenCalled();
});

test("offline, a part that was never read says it, instead of bars that wait for nothing; what was read stays", async () => {
  serveur.taches.l1 = [tache("t", { planned_date: jour(1) })];
  // The messages and the week never answer: two parts that were never read, whatever the speed of the machine.
  serveur.avant.titan_coach_messages_v1 = serveur.avant.titan_coach_checkins_v1 = () => new Promise<void>(() => {});
  const hors = "Pas de réseau. Tes suivis ne restent pas sur ce téléphone.";
  const v = monCoach();
  await screen.findByTestId("coach-accept-t", undefined, slow);
  expect(screen.queryByText(hors)).toBeNull();
  act(() => { serveur.enLigne = false; });
  v.encore(<Alone screen={MyCoachScreen as never} params={{ encore: 1 } as never} navigate={mockGo} />);
  await waitFor(() => expect(screen.getAllByText(hors)).toHaveLength(2), slow);
  expect(screen.getAllByTestId("coach-away")).toHaveLength(1); // the messages; the other one is the row of the week
  expect(screen.getByTestId("coach-accept-t")).toBeTruthy();
  // What is shared, opened without a network, says it too.
  fireEvent.press(screen.getByTestId("coach-share-open"));
  await waitFor(() => expect(within(screen.getByTestId("coach-shared")).getByText(hors)).toBeTruthy(), slow);
});

/* ---------- screens.coach_followup, open: the same week, whatever the list ---------- */
const suivie = (id: string, plus: object = {}) => ({ ...tache(id), link_id: "l1", link_state: "active", can_act: true, state: "awaiting", status: "proposed", moved_date: null, moved_from: null, linked: null, pending_change: null, history: [], candidates: null, coach_name: "Hélène Marchetti", state_key: id, ...plus });
const ouvrirSuivi = (...rows: object[]) => { serveur.flags["screens.coach_followup"] = true; serveur.propositions = { owner: MOI, today: jour(0), links: [], rows }; };
test("two coaches: a session of the other one has no « En discuter », its words would go to the wrong person", async () => {
  serveur.links = [suivi(), suivi({ id: "l2", coach_name: "Lina" })];
  ouvrirSuivi(suivie("a", { title: "Côtes" }), suivie("b", { title: "Natation", link_id: "l2", coach_name: "Lina" }));
  monCoach();
  await screen.findByTestId("proposal-b", undefined, slow);
  expect(ids(/^proposal-accept-/)).toEqual(["proposal-accept-a", "proposal-accept-b"]);
  expect(ids(/^proposal-discuss-/)).toEqual(["proposal-discuss-a"]);
  // With the conversation of the other coach on screen, it is the other way round.
  fireEvent.press(screen.getByTestId("coach-choose-l2"));
  await waitFor(() => expect(ids(/^proposal-discuss-/)).toEqual(["proposal-discuss-b"]), slow);
  fireEvent.press(await screen.findByTestId("proposal-discuss-b", undefined, slow));
  expect(screen.getByTestId("coach-message").props.value).toMatch(/Natation/);
});
const prevu = (n: number) => Prevision.semaine(WeekPlan.week(monde.prefs.schedule as never, [], { week: jour(n), today: jour(0), zone: null, pauses: [] }), [], { today: jour(0), zone: null }).jours.find((j) => j.jour === jour(n))!.prevues.map((p) => [p.note, p.minutes]);
test.each([["untouched", false], ["with 50 minutes added by hand", true]] as const)("moved by the athlete, or changed by the coach with their agreement: the line of the Planning, %s", async (_quoi, touchee) => {
  const accepted = { status: "accepted", state: "accepted", planned_date: jour(1) };
  monde.prefs = { ...monde.prefs, schedule: Prevision.prevoir({}, { jour: jour(1), sport: "running", minutes: touchee ? 50 : null, note: "Séance t" } as never, { today: jour(0) }).schedule };
  ouvrirSuivi(suivie("t", accepted));
  serveur.avant.move = () => { ouvrirSuivi(suivie("t", { ...accepted, moved_date: jour(3), revision: 2, state: "reproposed", pending_change: { at: minutesAgo(1), title: "Séance longue", sport: "running", planned_date: jour(4), instructions: "x", from_status: "accepted" } })); };
  monCoach();
  fireEvent.press(within(await screen.findByTestId("proposal-t", undefined, slow)).getByText("Déplacer"));
  fireEvent.press(await screen.findByTestId(`move-t-${jour(3)}`, undefined, slow));
  const dit = touchee ? "Cette séance garde sa place dans ton planning." : /^Ton planning suit : la séance est prévue /;
  expect(await screen.findByText(dit, undefined, slow)).toBeTruthy();
  expect([prevu(1), prevu(3)]).toEqual(touchee ? [[["Séance t", 50]], []] : [[], [["Séance t", null]]]);
  if (touchee) return;
  fireEvent.press(await screen.findByText("Accepter le changement", undefined, slow));
  await waitFor(() => expect([prevu(3), prevu(4)]).toEqual([[], [["Séance longue", null]]]), slow);
  expect([0, 1, 2, 3, 4, 5, 6].flatMap(prevu)).toHaveLength(1); // one line, and only one
});

test("a change accepted from the coach's feedback follows the same rule; refused by the server, the line does not move", async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const vrai = require("../../tests/fixtures/coach-feedback.json").athlete_session.rows[0];
  const de = { title: "Séance t", sport: "running", planned_date: jour(1), instructions: "Souple" };
  monde.prefs = { ...monde.prefs, schedule: Prevision.prevoir({}, { jour: jour(1), sport: "running", note: "Séance t" } as never, { today: jour(0) }).schedule };
  ouvrirSuivi(suivie("t", { status: "accepted", state: "accepted", planned_date: jour(1) }));
  serveur.flags["screens.coach_feedback"] = true;
  serveur.retours = { owner: MOI, rows: [{ ...vrai, id: "r", link_id: "l1", adjustment: { ...vrai.adjustment, before: de, after: { ...de, planned_date: jour(3) }, target: { id: "t", title: "Séance t", status: "accepted", planned_date: jour(1) } } }] };
  serveur.refus.answer = ["BAD_REVISION"];
  monCoach();
  const oui = async () => { fireEvent.press(within(await screen.findByTestId("feedback-r", undefined, slow)).getByText("Accepter")); fireEvent.press(await screen.findByTestId("dialog-default-0", undefined, slow)); };
  await oui();
  await waitFor(() => expect(envois("answer")).toHaveLength(1), slow); await attendre();
  expect([prevu(1), prevu(3)]).toEqual([[["Séance t", null]], []]);
  fireEvent.press(await screen.findByTestId(/^dialog-(default|cancel)-0$/, undefined, slow)); await attendre(); // the refusal is said
  await oui();
  await waitFor(() => expect([prevu(1), prevu(3)]).toEqual([[], [["Séance t", null]]]), slow);
});

test("offline, nothing of a coach is shown from the phone and it says why; an unread answer says how to try again", async () => {
  serveur.enLigne = false;
  const v = monCoach();
  expect(screen.getByTestId("coach-offline")).toBeTruthy();
  expect(appels).toEqual([]);
  v.unmount(); partir({ refus: { snapshot: ["boom"] } });
  monCoach();
  const encore = await screen.findByText("Réessayer", undefined, slow);
  fireEvent.press(encore);
  expect(await screen.findByTestId("coach-card", undefined, slow)).toBeTruthy();
});

test("the account changes during a read: the late answer of the first one is neither shown nor kept, what was typed is gone", async () => {
  serveur.messages.l1 = { rows: [message("a")], more: false };
  const v = monCoach();
  fireEvent.changeText(await screen.findByTestId("coach-message", undefined, slow), "Pour Hélène");
  let rendre: () => void = () => {};
  serveur.avant.titan_coach_messages_v1 = () => new Promise<void>((r) => { rendre = r; });
  void client.qc.invalidateQueries({ queryKey: ["coaching", MOI, "l1", "messages"] });
  await attendre();
  act(() => { serveur.compte = "owner-b"; monde.compte = "owner-b"; serveur.links = [suivi({ id: "b1", athlete_id: "owner-b", coach_name: "Autre" })]; client.qc.removeQueries({ predicate: (q) => q.queryKey[1] === MOI }); });
  serveur.avant = {};
  v.encore(<Alone screen={MyCoachScreen as never} params={{ encore: 1 } as never} navigate={mockGo} />);
  rendre();
  expect((await screen.findAllByText("Autre", undefined, slow)).length).toBeGreaterThan(0);
  expect((await screen.findByTestId("coach-message", undefined, slow)).props.value).toBe("");
  await attendre();
  expect(screen.queryByTestId("coach-message-a")).toBeNull();
  expect(client.qc.getQueryData(memoryKey(MOI))).toBeUndefined();
});

test("signed out while the follows are being read: the late answer writes nothing of the account again", async () => {
  let rendre: () => void = () => {};
  serveur.avant.snapshot = () => new Promise<void>((r) => { rendre = r; });
  const v = monCoach();
  await waitFor(() => expect(envois("snapshot")).toHaveLength(1), slow);
  await attendre();
  v.unmount(); client.qc.removeQueries({ predicate: (q) => q.queryKey[1] === MOI });
  rendre();
  await attendre();
  expect(client.qc.getQueryData(memoryKey(MOI))).toBeUndefined();
});

test("nothing that a coach and an athlete share is written on the phone: the copy, read again, holds only the short memory", async () => {
  serveur.links = [suivi(), sportif("s1")]; serveur.messages.l1 = { rows: [message("a", { body: "SECRET message" })], more: false };
  serveur.taches.l1 = [tache("t", { instructions: "SECRET consigne" })]; serveur.points = [{ week: jour(-7), scores: { fatigue: 4 }, note: "SECRET point", shared: true }];
  serveur.nonLus = { s1: 3 };
  monCoach();
  await screen.findByTestId("coach-accept-t", undefined, slow);
  await waitFor(() => expect(client.qc.getQueryData<CoachMemory>(memoryKey(MOI))?.sessions).toHaveLength(1), slow);
  for (const cle of ["coach-followup", "coach-feedback", "coach-programs", "coach-cycles"]) client.qc.setQueryData([cle, MOI], { rows: [{ note: "SECRET " + cle }] });
  client.qc.setQueryData(["social", MOI], { friends: [] });
  expect(client.qc.getQueryCache().findAll({ queryKey: ["coaching", MOI] }).length).toBeGreaterThan(3);
  // As src/App.tsx writes it.
  const etat = dehydrate(client.qc, { shouldDehydrateQuery: (q) => q.state.status === "success" && shouldPersist(q.queryKey) });
  await persister.persistClient({ timestamp: Date.now(), buster: PERSIST_BUSTER, clientState: etat } as never);
  await waitFor(async () => expect(await AsyncStorage.getItem("titan.query-cache.v1")).toBeTruthy(), slow);
  const relu = await persister.restoreClient();
  expect(relu!.clientState.queries.map((q) => String(q.queryKey[0])).sort()).toEqual(["mon-coach", "server-flags", "social"]);
  expect(await AsyncStorage.getItem("titan.query-cache.v1")).not.toMatch(/SECRET/);
});

test("the memory of a paused follow keeps no proposal, and « Mon coach » offers no answer to it", async () => {
  rememberCoach(client.qc, MOI, { links: [suivi()], tasks: { l1: [tache("t")] } });
  serveur.links = [suivi({ paused: true })];
  monCoach();
  await screen.findByTestId("coach-paused-follow", undefined, slow);
  await waitFor(() => expect(client.qc.getQueryData<CoachMemory>(memoryKey(MOI))!.sessions).toEqual([]), slow);
});
