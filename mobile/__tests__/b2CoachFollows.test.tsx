/* B2 FF-09, L8 (COA-01, COA-04, COA-06): « Mon coach ». A follow is stopped after a confirmation that says what stops and what stays; a coach
   is joined by their private code, then one question with two answers, none ticked beforehand: three touches, and the server receives
   exactly what each answer says. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Share } from "react-native";
import { type CoachMemory, memoryKey } from "../src/data/coachMemory";
import { appels, client, envois, message, MOI, montrer, partir, serveur, sportif, suivi, tache } from "../test-fixtures/coach";
import { Alone, plain } from "../test-fixtures/stack";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockGo = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: jest.requireActual("../test-fixtures/coach").serveur.compte }, access_token: "t" } } }) }, rpc: (n: string, p: never) => jest.requireActual("../test-fixtures/coach").repondre(n, p) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/coach").serveur.compte, useAuth: () => ({ owner: jest.requireActual("../test-fixtures/coach").serveur.compte, status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => jest.requireActual("../test-fixtures/coach").serveur.enLigne, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockGo }), useIsFocused: () => true }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { MyCoachScreen } = require("../src/screens/community/MyCoachScreen");

const CODE = "a1b2c3".repeat(8);
const ouvrir = (params?: object) => montrer(<Alone screen={MyCoachScreen as never} params={params} navigate={mockGo} />);
const sait = () => client.qc.getQueryData<CoachMemory>(memoryKey(MOI));
const dit = (id: string) => plain(screen.getByTestId(id).props.children);
beforeEach(() => { jest.clearAllMocks(); partir(); });

test("stopping a follow asks first, says what stays, then calls the website's revoke and reads the follows again", async () => {
  ouvrir();
  fireEvent.press(await screen.findByTestId("coach-share-open", undefined, slow));
  fireEvent.press(await screen.findByTestId("coach-revoke-l1", undefined, slow));
  expect(await screen.findByText("Arrêter le suivi ?", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Hélène Marchetti ne verra plus tes séances. Ton journal ne change pas.")).toBeTruthy();
  // « Annuler » changes nothing.
  fireEvent.press(screen.getByTestId("confirmer-non"));
  expect(envois("revoke")).toEqual([]);
  fireEvent.press(screen.getByTestId("coach-share-open"));
  fireEvent.press(await screen.findByTestId("coach-revoke-l1", undefined, slow));
  const oui = await screen.findByTestId("confirmer-oui", undefined, slow);
  serveur.links = [];
  fireEvent.press(oui); fireEvent.press(oui);
  // One request, whatever the number of touches, with the version that was on screen.
  await waitFor(() => expect(envois("revoke")).toEqual([{ link_id: "l1", revision: 3 }]), slow);
  expect(await screen.findByText("Suivi arrêté.", undefined, slow)).toBeTruthy();
  expect(await screen.findByTestId("coach-invite", undefined, slow)).toBeTruthy();
  await waitFor(() => expect(envois("snapshot")).toHaveLength(2), slow);
  // The phone keeps nothing of this coach.
  expect(sait()).toMatchObject({ coaches: [], sessions: [] });
});

test("a refused end says why, in the website's words, and the follow stays", async () => {
  serveur.refus.revoke = "RATE_LIMITED";
  ouvrir({ partage: "l1" }); // « Ce que mon coach voit », from Confidentialité
  fireEvent.press(await screen.findByTestId("coach-revoke-l1", undefined, slow));
  fireEvent.press(await screen.findByTestId("confirmer-oui", undefined, slow));
  await waitFor(() => expect(within(screen.getByTestId("confirmer")).getByTestId("confirmer-erreur")).toBeTruthy(), slow);
  expect(dit("confirmer-erreur")).toBe("Trop de demandes. Réessaie dans un instant.");
  expect(screen.getByTestId("coach-card")).toBeTruthy();
});

test.each([
  ["seances", { share_details: false, share_notes: false }],
  ["ressenti", { share_details: false, share_notes: true }],
] as const)("COA-04: accepting a coach is three touches, « %s » sends exactly that and nothing is ticked beforehand", async (choix, partage) => {
  serveur.links = [];
  ouvrir();
  // First touch: the code, pasted, is checked by itself.
  fireEvent.changeText(await screen.findByTestId("coach-join-token", undefined, slow), ` ${CODE} `);
  expect(await screen.findByTestId("coach-join-scope", undefined, slow)).toBeTruthy();
  expect(screen.getAllByText("Partager avec Hélène Marchetti").length).toBeGreaterThan(0);
  expect(envois("preview")).toEqual([{ token: CODE }]);
  for (const c of ["seances", "ressenti"]) expect(screen.getByTestId(`coach-join-${c}`).props.accessibilityState).toMatchObject({ checked: false });
  // Nothing is accepted before an answer.
  fireEvent.press(screen.getByTestId("coach-join-accept"));
  await act(async () => {});
  expect(dit("coach-join-error")).toBe("Choisis ce que tu partages.");
  expect(envois("accept")).toEqual([]);
  const scope = plain(within(screen.getByTestId("coach-join-scope")).getAllByText(/./).map((n) => n.props.children).join(" | "));
  expect(scope).toMatch(/Toutes tes séances à partir du/); expect(scope).toMatch(/Ta note d’effort n’est jamais envoyée/); expect(scope).toMatch(/Vérifie bien qui t’a donné ce code/);
  // Second touch: the answer. Third: « Partager ».
  fireEvent.press(screen.getByTestId(`coach-join-${choix}`));
  serveur.links = [suivi({ id: "neuf", ...partage })];
  const go = screen.getByTestId("coach-join-accept");
  fireEvent.press(go); fireEvent.press(go); fireEvent.press(go);
  await waitFor(() => expect(envois("accept")).toEqual([{ token: CODE, since_date: new Date().toISOString().slice(0, 10), sport: null, ...partage, consent: true }]), slow);
  expect(await screen.findByText("Hélène Marchetti te suit.", undefined, slow)).toBeTruthy();
  expect(await screen.findByTestId("coach-card", undefined, slow)).toBeTruthy();
});

test("an unknown or spent code says so and shares nothing; what is not a code is said before any call", async () => {
  serveur.links = []; serveur.refus.preview = "INVITE_UNAVAILABLE";
  ouvrir();
  const champ = await screen.findByTestId("coach-join-token", undefined, slow);
  fireEvent.changeText(champ, "abc");
  fireEvent.press(screen.getByTestId("coach-join-check"));
  expect(await screen.findByText("Ce code n’est pas complet. Il compte 48 lettres et chiffres.", undefined, slow)).toBeTruthy();
  expect(envois("preview")).toEqual([]);
  fireEvent.changeText(champ, `Voici mon code : ${CODE}.`);
  fireEvent.press(screen.getByTestId("coach-join-check"));
  expect(await screen.findByText(/déjà servi/, undefined, slow)).toBeTruthy();
  expect(envois("preview")).toEqual([{ token: CODE }]);
  expect(screen.queryByTestId("coach-join-scope")).toBeNull();
  expect(envois("accept")).toEqual([]);
});

test("COA-06: without a coach, « Inviter mon coach », a way to ask for a code, and no other call", async () => {
  const partage = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
  serveur.links = [];
  ouvrir();
  expect(await screen.findByTestId("coach-invite", undefined, slow)).toBeTruthy();
  expect(dit("header-title")).toBe("Inviter mon coach");
  expect(screen.queryByTestId("coach-open")).toBeNull();
  fireEvent.press(screen.getByTestId("coach-ask-code"));
  expect(partage.mock.calls[0]![0]).toMatchObject({ message: expect.stringContaining("https://titan-app.fr/coaching?vue=coach") });
  expect(appels.map((a) => a.nom).filter((n) => n !== "titan_feature_flags_v1")).toEqual(["snapshot"]);
  expect(sait()).toMatchObject({ coaches: [], space: false });
  partage.mockRestore();
});

test("COA-06: « Espace coach » is offered there only to somebody who follows an athlete", async () => {
  serveur.links = [suivi(), sportif("1")];
  const v = ouvrir();
  fireEvent.press(await screen.findByTestId("coach-open", undefined, slow));
  expect(mockGo).toHaveBeenCalledWith("Coach", undefined);
  v.unmount(); partir();
  ouvrir();
  expect(await screen.findByTestId("coach-card", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("coach-open")).toBeNull();
});

test("closed flags: no programme, no report, no follow-up, not one call for them, and no empty place", async () => {
  serveur.taches.l1 = [tache("a")]; serveur.messages.l1 = { rows: [message("m1")], more: false };
  ouvrir();
  expect(await screen.findByTestId("coach-proposal", undefined, slow)).toBeTruthy();
  for (const id of ["coach-proposals", "coach-programs", "coach-cycles", "coach-feedback"]) expect(screen.queryByTestId(id)).toBeNull();
  expect(appels.map((a) => a.nom).filter((n) => !["titan_feature_flags_v1", "snapshot", "titan_coach_messages_v1", "assignments", "titan_coach_checkins_v1", "titan_coach_messages_read_v1"].includes(n))).toEqual([]);
});

test("a paused follow says it, asks nothing more and sends nothing", async () => {
  serveur.links = [suivi({ paused: true })];
  ouvrir();
  expect(await screen.findByTestId("coach-paused-follow", undefined, slow)).toBeTruthy();
  for (const id of ["coach-message", "coach-week", "coach-tasks"]) expect(screen.queryByTestId(id)).toBeNull();
  expect(appels.map((a) => a.nom).filter((n) => n !== "titan_feature_flags_v1")).toEqual(["snapshot"]);
});
