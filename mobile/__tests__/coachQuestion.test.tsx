/* F3 (point 6): after a session, « C'est la séance de ton coach ? ». Only an accepted session of the same sport, that day or the day next to it;
   nothing is linked without a yes, a no leaves no trace. The rules themselves are the website's (tests/coach-apres.test.mjs). */
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { type CoachMemory, memoryKey, rememberCoach } from "../src/data/coachMemory";
import { appels, client, envois, jour, minutesAgo, MOI, montrer, partir, serveur, suivi, tache } from "../test-fixtures/coach";
import { plain } from "../test-fixtures/stack";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: jest.requireActual("../test-fixtures/coach").serveur.compte }, access_token: "t" } } }) }, rpc: (n: string, p: never) => jest.requireActual("../test-fixtures/coach").repondre(n, p) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/coach").serveur.compte }));
jest.mock("../src/lib/network", () => ({ useOnline: () => jest.requireActual("../test-fixtures/coach").serveur.enLigne, isOnline: () => true }));
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { CoachQuestion } = require("../src/screens/session/CoachQuestion");

const envoi = { current: false };
const question = (plus: object = {}) => <CoachQuestion owner={MOI} id="log-9" sport="running" date={minutesAgo(30)} ready sending={envoi} {...plus} />;
const sait = () => client.qc.getQueryData<CoachMemory>(memoryKey(MOI))!;
const acceptee = (id: string, plus: object = {}) => tache(id, { status: "accepted", planned_date: jour(0), revision: 4, ...plus });
const attendre = (ms = 60) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const texte = (id: string): string => { const lire = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === "string" ? c : lire(c as never))).join(" "); return plain(lire(screen.getByTestId(id) as never)).replace(/ +/g, " ").trim(); };
const poser = (...taches: ReturnType<typeof tache>[]) => { serveur.taches.l1 = taches; rememberCoach(client.qc, MOI, { links: serveur.links as never, tasks: { l1: taches } as never }); };
beforeEach(() => { partir({ links: [suivi()] }); envoi.current = false; });

test("yes: this session is linked, once, by the same door as « J'ai fait cette séance », and it does not wait any more", async () => {
  poser(acceptee("t", { title: "Seuil" }), acceptee("autre", { sport: "rowing" }), acceptee("loin", { planned_date: jour(-3) }), tache("libre", { planned_date: jour(0) }));
  montrer(question());
  expect(await screen.findByText("C’est la séance de ton coach ?", undefined, slow)).toBeTruthy();
  expect(texte("result-coach")).toMatch(/Seuil, prévue/);
  expect(envois("assignment_status")).toEqual([]); // never by itself
  const oui = screen.getByTestId("result-coach-yes");
  fireEvent.press(oui); fireEvent.press(oui);
  expect(envoi.current).toBe(true); // « Terminer » waits for the answer that is leaving
  expect(plain((await screen.findByTestId("result-coach-linked", undefined, slow)).props.children)).toMatch(/Hélène Marchetti/);
  expect(envois("assignment_status")).toEqual([{ id: "t", revision: 4, status: "completed", session_id: "log-9" }]);
  expect(envoi.current).toBe(false);
  expect(sait().sessions.map((s) => s.id)).not.toContain("t");
});
test("no: nothing is linked and nothing is asked again; with the follow-up open, the yes goes through it", async () => {
  poser(acceptee("t"));
  const v = montrer(question());
  fireEvent.press(await screen.findByTestId("result-coach-no", undefined, slow));
  expect(screen.queryByTestId("result-coach")).toBeNull();
  await attendre();
  expect(envois("assignment_status")).toEqual([]);
  expect(envois("assignments")).toHaveLength(1);
  v.unmount(); partir({ links: [suivi()], flags: { "screens.coach_followup": true } }); poser(acceptee("t"));
  montrer(question());
  await screen.findByTestId("result-coach-yes", undefined, slow); await attendre();
  fireEvent.press(screen.getByTestId("result-coach-yes"));
  await waitFor(() => expect(envois("link")).toEqual([{ id: "t", revision: 4, session_id: "log-9" }]), slow);
});
test("two possible sessions are chosen by their name; a refusal is said and the next try goes through", async () => {
  poser(acceptee("a", { title: "Seuil" }), acceptee("b", { title: "Retour au calme", planned_date: jour(-1) }));
  serveur.refus.assignment_status = ["SESSION_LINK_FORBIDDEN"];
  montrer(question());
  expect(await screen.findByText("C’est une séance de ton coach ?", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("result-coach-yes")).toBeNull();
  fireEvent.press(screen.getByTestId("result-coach-b"));
  expect(await screen.findByTestId("result-coach-error", undefined, slow)).toBeTruthy();
  fireEvent.press(screen.getByTestId("result-coach-b"));
  await screen.findByTestId("result-coach-linked", undefined, slow);
  expect(envois("assignment_status").map((x) => x.id)).toEqual(["b", "b"]);
});
test("no question without a coach, offline, before the server has the session, or when nothing matches", async () => {
  const rien = async (plus: object = {}) => { const v = montrer(question(plus)); await attendre(); expect(screen.queryByTestId("result-coach")).toBeNull(); v.unmount(); };
  await rien();
  expect(appels.filter((a) => a.nom === "assignments")).toEqual([]);
  poser(acceptee("t"));
  serveur.enLigne = false; await rien(); serveur.enLigne = true;
  await rien({ ready: false });
  expect(appels.filter((a) => a.nom === "assignments")).toEqual([]);
  await rien({ sport: "cycling" });
  await rien({ date: minutesAgo(-120) });
  serveur.refus.assignments = "network"; await rien();
});
