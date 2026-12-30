/* B2 FF-09, L8 (COA-01, COA-04, COA-06): « Mon coach ». A follow is stopped after a confirmation that says what stops and what stays; a coach
   is joined by their private code, then one question with two answers, none ticked beforehand: three touches, and the server receives
   exactly what each answer says. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Share } from "react-native";
import { type CoachMemory, memoryKey } from "../src/data/coachMemory";
import { appels, client, envois, message, MOI, montrer, partir, serveur, sportif, suivi, tache } from "../test-fixtures/coach";
import { ecrits } from "../test-fixtures/planning";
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
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { keys } = require("../src/data/hooks") as typeof import("../src/data/hooks");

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

test.each([
  ["RATE_LIMITED", "Trop de demandes. Réessaie dans un instant."],
  ["COACH_CONFLICT", "Ce suivi vient de changer. Vérifie, puis recommence."],
])("a refused end (%s) says why, in the website's words, and the follow stays; the next try goes through", async (code, phrase) => {
  serveur.refus.revoke = [code];
  // The coach changed something meanwhile: only a conflict makes the phone read the follow again before the next try.
  serveur.avant.revoke = () => { serveur.links = envois("revoke").length > 1 ? [] : [suivi({ revision: code === "COACH_CONFLICT" ? 8 : 3 })]; };
  ouvrir({ partage: "l1" }); // « Ce que mon coach voit », from Confidentialité
  fireEvent.press(await screen.findByTestId("coach-revoke-l1", undefined, slow));
  fireEvent.press(await screen.findByTestId("confirmer-oui", undefined, slow));
  // The refusal is read above the button, in the foot of the sheet that asks (L10).
  await waitFor(() => expect(within(screen.getAllByTestId("sheet").at(-1)!).getByTestId("confirmer-erreur")).toBeTruthy(), slow);
  expect(dit("confirmer-erreur")).toBe(phrase);
  expect(screen.getByTestId("coach-card")).toBeTruthy();
  await act(async () => { await new Promise((r) => setTimeout(r, 80)); });
  fireEvent.press(screen.getByTestId("confirmer-oui"));
  await waitFor(() => expect(envois("revoke").map((x) => x.revision)).toEqual([3, code === "COACH_CONFLICT" ? 8 : 3]), slow);
  expect(await screen.findByTestId("coach-invite", undefined, slow)).toBeTruthy();
});

/* « Modifier le partage »: the four settings of the server, and nothing else. */
const regler = async () => {
  fireEvent.press(await screen.findByTestId("coach-share-open", undefined, slow));
  fireEvent.press(await screen.findByTestId("coach-share-edit", undefined, slow));
  await screen.findByTestId("coach-scope", undefined, slow);
};
const enregistrer = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 80)); }); fireEvent.press(screen.getByTestId("coach-scope-save")); };
test("« Modifier le partage » sends the four settings with the version on screen; nothing touched, exactly what it was", async () => {
  ouvrir();
  await regler(); await enregistrer();
  await waitFor(() => expect(envois("scope")).toEqual([{ link_id: "l1", revision: 3, since_date: "2026-11-20", sport: null, share_details: false, share_notes: true }]), slow);
  expect(await screen.findByText("Partage modifié.", undefined, slow)).toBeTruthy();
  await regler();
  fireEvent.press(screen.getByTestId("coach-scope-since"));
  fireEvent.press(await screen.findByTestId("picker-day-10", undefined, slow)); fireEvent.press(screen.getByTestId("picker-ok"));
  fireEvent.press(screen.getByTestId("coach-scope-sport"));
  fireEvent.press(await screen.findByTestId("pv-tous-cycling", undefined, slow));
  fireEvent.press(screen.getByTestId("coach-scope-details")); fireEvent.press(screen.getByTestId("coach-scope-notes"));
  await enregistrer();
  await waitFor(() => expect(envois("scope")[1]).toEqual({ link_id: "l1", revision: 3, since_date: "2026-11-10", sport: "cycling", share_details: true, share_notes: false }), slow);
});
test("the sharing was changed elsewhere meanwhile: it is said, what the person set stays, the rest is the value of now, and the second try goes through", async () => {
  serveur.links = [suivi({ sport: "running", share_details: true, share_notes: false })];
  ouvrir();
  await regler();
  fireEvent.press(screen.getByTestId("coach-scope-notes")); // the only thing touched here
  serveur.refus.scope = ["COACH_CONFLICT"];
  serveur.avant.scope = () => { serveur.links = [suivi({ revision: 4, since_date: "2026-12-01", sport: "cycling", share_details: false, share_notes: false })]; };
  await enregistrer();
  expect(await screen.findByText("Ce suivi vient de changer. Vérifie, puis recommence.", undefined, slow)).toBeTruthy();
  expect(screen.getByTestId("coach-scope")).toBeTruthy();
  serveur.avant = {};
  await enregistrer();
  await waitFor(() => expect(envois("scope")).toEqual([
    { link_id: "l1", revision: 3, since_date: "2026-11-20", sport: "running", share_details: true, share_notes: true },
    { link_id: "l1", revision: 4, since_date: "2026-12-01", sport: "cycling", share_details: false, share_notes: true },
  ]), slow);
  // « Tous les sports » takes the sport away.
  await regler();
  fireEvent.press(screen.getByTestId("coach-scope-all")); await enregistrer();
  await waitFor(() => expect(envois("scope")[2]).toMatchObject({ sport: null }), slow);
});
test("« Ce que mon coach voit », from the settings, opens the sheet once: another coach, then back, opens nothing", async () => {
  serveur.links = [suivi(), suivi({ id: "l2", coach_name: "Lina" })];
  ouvrir({ partage: "l2" });
  expect(await screen.findByTestId("coach-revoke-l2", undefined, slow)).toBeTruthy();
  fireEvent.press(screen.getAllByLabelText("Fermer")[0]!);
  await waitFor(() => expect(screen.queryByTestId("coach-revoke-l2")).toBeNull(), slow);
  for (const id of ["l1", "l2"]) { fireEvent.press(screen.getByTestId(`coach-choose-${id}`)); await act(async () => { await new Promise((r) => setTimeout(r, 80)); }); expect(screen.queryByTestId(`coach-revoke-${id}`)).toBeNull(); }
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

/* ENT-02: « Athlète », the name given at the start, is shown to nobody without having asked. */
const nomme = (username: string) => client.qc.setQueryData(keys.profile(MOI), { id: MOI, username } as never);
async function pret(partage: object) {
  serveur.links = [];
  ouvrir();
  fireEvent.changeText(await screen.findByTestId("coach-join-token", undefined, slow), CODE);
  fireEvent.press(await screen.findByTestId("coach-join-ressenti", undefined, slow));
  serveur.links = [suivi({ id: "neuf", ...partage })];
}
const ACCORD = { share_details: false, share_notes: true };
test("ENT-02, COA-04: without a chosen name, accepting a coach asks for it first; closed, nothing leaves; chosen, the agreement leaves once, the same", async () => {
  await AsyncStorage.clear(); nomme("Athlète"); ecrits.length = 0;
  await pret(ACCORD);
  let avant: unknown = null;
  serveur.avant.accept = async () => { avant = ecrits.map((e) => (e.prefs as { name?: string }).name); };
  const partager = () => { for (let i = 0; i < 3; i++) fireEvent.press(screen.getByTestId("coach-join-accept")); };
  for (let i = 0; i < 2; i++) {
    partager();
    expect(await screen.findByText("Choisir ton nom", undefined, slow)).toBeTruthy();
    expect(screen.getAllByTestId("nom-champ")).toHaveLength(1);
    fireEvent.press(screen.getAllByTestId("sheet-close").at(-1)!);
    await waitFor(() => expect(screen.queryByTestId("nom-champ")).toBeNull(), slow);
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    // Closed: nothing is accepted, nothing is written; the agreement waits with its answer.
    expect([envois("accept"), ecrits]).toEqual([[], []]);
    expect(screen.getByTestId("coach-join-ressenti").props.accessibilityState).toMatchObject({ checked: true });
  }
  partager();
  fireEvent.changeText(await screen.findByTestId("nom-champ", undefined, slow), "Inès");
  fireEvent.press(screen.getByTestId("nom-garder")); fireEvent.press(screen.getByTestId("nom-garder"));
  expect(await screen.findByText("Hélène Marchetti te suit.", undefined, slow)).toBeTruthy();
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  expect(envois("accept")).toEqual([{ token: CODE, since_date: new Date().toISOString().slice(0, 10), sport: null, ...ACCORD, consent: true }]);
  expect(avant).toEqual(["Inès"]); // the name first, once, then the agreement
  expect(ecrits).toHaveLength(1);
});
test("ENT-02: a chosen name keeps the three touches; « Plus tard » lets the agreement leave; without an answer, nothing is asked", async () => {
  await AsyncStorage.clear(); nomme("Camille"); ecrits.length = 0;
  await pret(ACCORD);
  fireEvent.press(screen.getByTestId("coach-join-accept"));
  await waitFor(() => expect(envois("accept")).toHaveLength(1), slow);
  expect(screen.queryByTestId("nom-champ")).toBeNull();
  screen.unmount(); partir(); nomme("Athlète"); serveur.links = []; ouvrir();
  fireEvent.changeText(await screen.findByTestId("coach-join-token", undefined, slow), CODE);
  fireEvent.press(await screen.findByTestId("coach-join-accept", undefined, slow));
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  expect(dit("coach-join-error")).toBe("Choisis ce que tu partages.");
  expect(screen.queryByTestId("nom-champ")).toBeNull();
  fireEvent.press(screen.getByTestId("coach-join-ressenti")); fireEvent.press(screen.getByTestId("coach-join-accept"));
  fireEvent.press(await screen.findByTestId("nom-plus-tard", undefined, slow));
  await waitFor(() => expect(envois("accept")).toHaveLength(1), slow);
  expect(ecrits).toEqual([]);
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

test("a second code pasted while the first one is being checked is checked too, and it is the one that answers", async () => {
  const AUTRE = "d4e5f6".repeat(8);
  serveur.links = []; serveur.apercu = { coach_name: "Trompeur" };
  let rendre: () => void = () => {};
  serveur.avant.preview = () => (envois("preview").length === 1 ? new Promise<void>((r) => { rendre = r; }) : undefined);
  ouvrir();
  const champ = await screen.findByTestId("coach-join-token", undefined, slow);
  fireEvent.changeText(champ, CODE);
  await waitFor(() => expect(envois("preview")).toHaveLength(1), slow);
  fireEvent.changeText(champ, AUTRE);
  await act(async () => { rendre(); await new Promise((r) => setTimeout(r, 2)); serveur.apercu = { coach_name: "Hélène Marchetti" }; });
  expect((await screen.findAllByText("Partager avec Hélène Marchetti", undefined, slow)).length).toBeGreaterThan(0);
  expect(envois("preview")).toEqual([{ token: CODE }, { token: AUTRE }]);
  fireEvent.press(screen.getByTestId("coach-join-seances")); fireEvent.press(screen.getByTestId("coach-join-accept"));
  await waitFor(() => expect(envois("accept")).toHaveLength(1), slow);
  expect(envois("accept")[0]).toMatchObject({ token: AUTRE });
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

// F39: one visible way in, the row of the profile (profil.test.tsx). « Mon coach » teaches this phone that the account follows somebody, so the row is there.
test("COA-06: « Espace coach » is not said twice: this page only tells the profile that the account follows an athlete", async () => {
  serveur.links = [suivi(), sportif("1")];
  ouvrir();
  expect(await screen.findByTestId("coach-card", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("coach-open")).toBeNull();
  expect(sait()).toMatchObject({ space: true });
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
