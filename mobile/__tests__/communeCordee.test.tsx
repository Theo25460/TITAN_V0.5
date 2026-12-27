/* N8 — la Cordée dans l'application : « Ton équipe » laisse la place à un groupe de deux à dix qui bâtit un ouvrage. Chaque écran doit rester utile
   seul, à deux, à quatre et à dix ; sans la migration ou drapeau fermé, l'écran d'avant reste, et rien n'est demandé. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Image, Share, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ami, bati, cle, cordee, cordeeDe, LINA, NOE, ouvrage, SACHA, serveur, type Modele, type Serveur, TOUT } from "../test-fixtures/commune";
import { Alone, plain } from "../test-fixtures/stack";

jest.setTimeout(30000);
const lent = { timeout: 8000 };
const mockRpc = jest.fn(), mockNet = { online: true };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ active: [], logs: [] }), useProfile: () => ({ data: null }), usePrefs: () => ({}) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { TeamScreen } = require("../src/screens/community/TeamScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const cadre = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const neuf = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
let s: Serveur;
const allers: [string, object | undefined][] = [];
function monter(Ecran: unknown, params?: object, changer: Partial<Modele> = {}, client = neuf()) {
  s = serveur(changer); mockRpc.mockImplementation(s.rpc); allers.length = 0;
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={cadre}><ToastProvider><Alone screen={Ecran as never} params={params} navigate={(n, p) => { allers.push([n, p]); }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
  return client;
}
const clubs = (changer: Partial<Modele> = {}) => monter(CommunityScreen, { vue: "clubs" }, changer);
const page = (changer: Partial<Modele> = {}) => monter(TeamScreen, undefined, changer);
const trouver = (id: string) => screen.findByTestId(id, undefined, lent);
const toucher = async (id: string) => { const el = await trouver(id); await act(async () => { fireEvent.press(el); }); };
const ecrire = async (id: string, mots: string) => { const el = await trouver(id); await act(async () => { fireEvent.changeText(el, mots); }); };
/** Tout ce qui se lit dans un morceau d'écran. */
const lire = (el: { children: unknown[] }): string => el.children.map((c) => (typeof c === "string" ? plain(c) : lire(c as never))).join(" ");
const dit = async (id: string) => lire((await trouver(id)) as never);
beforeEach(() => { jest.clearAllMocks(); resetDialogs(); mockNet.online = true; });

/* ---------- Les images ---------- */
test("une image d'ouvrage suit la largeur de l'écran : son cadre donne la hauteur, jamais les 720 points du fichier", async () => {
  page();
  await trouver("ouvrage-salle");
  const images = screen.UNSAFE_getAllByType(Image).filter((i) => (StyleSheet.flatten(i.props.style) as { width?: unknown }).width === "100%");
  expect(images.length).toBeGreaterThan(0);
  for (const i of images) {
    expect(StyleSheet.flatten(i.props.style)).toMatchObject({ width: "100%", height: "100%" });
    let cadreImage = i.parent; while (cadreImage && !cadreImage.props.style) cadreImage = cadreImage.parent;
    const st = StyleSheet.flatten(cadreImage!.props.style) as { aspectRatio?: number; height?: unknown; overflow?: string };
    expect([st.aspectRatio, st.height, st.overflow]).toEqual([1.5, undefined, "hidden"]);
  }
});

/* ---------- L'écran d'avant ---------- */
test("drapeau fermé : « Ton équipe » reste, et rien de nouveau n'est demandé au serveur", async () => {
  clubs({ drapeaux: { "screens.cordee_commune": false } });
  await trouver("no-team");
  expect(screen.queryByTestId("cordee-bloc")).toBeNull();
  expect(s.appels.filter((a) => TOUT.includes(a.nom))).toEqual([]);
});
test("drapeau ouvert sans la migration : l'écran d'avant reste, sans message d'erreur", async () => {
  clubs({ absent: TOUT });
  await trouver("no-team");
  await waitFor(() => expect(s.vers("titan_crew_v1")).toHaveLength(1));
  await trouver("no-team");
  expect(screen.queryByTestId("cordee-bloc")).toBeNull();
});
test("drapeau arrivé en retard : l'écran d'avant se montre, puis la Cordée prend sa place", async () => {
  let ouvrir: (v: unknown) => void = () => {};
  const attente = new Promise((ok) => { ouvrir = ok; });
  s = serveur();
  const rpc = s.rpc;
  mockRpc.mockImplementation((n: string, p?: Record<string, unknown>) => (n === "titan_feature_flags_v1" ? Object.assign(attente, { setHeader: () => attente }) : rpc(n, p)));
  render(<QueryClientProvider client={neuf()}><SafeAreaProvider initialMetrics={cadre}><ToastProvider><Alone screen={CommunityScreen as never} params={{ vue: "clubs" }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
  await trouver("no-team");
  expect(s.vers("titan_crew_v1")).toHaveLength(0);
  await act(async () => { ouvrir({ data: { flags: { "screens.cordee_commune": true } }, error: null }); });
  await trouver("cordee-bloc");
  expect(screen.queryByTestId("no-team")).toBeNull();
});

/* ---------- Deux, quatre et dix personnes ---------- */
test.each([2, 4, 10])("à %i personnes : l'ouvrage, un rang par personne, des jours et jamais une minute ni une distance", async (n) => {
  page({ crew: cordeeDe(n, { work: ouvrage({ goal: n * 12, stones: n * 5 }) }), outings: [] });
  await trouver("ouvrage-salle");
  expect(screen.getAllByTestId(/^cordee-membre-/)).toHaveLength(n - 1);
  expect(screen.getByTestId("cordee-moi")).toBeTruthy();
  const tout = await dit("cordee-page");
  expect(tout).toContain(`${n * 5} pierres sur ${n * 12}`);
  expect(tout).not.toMatch(/\d ?(min|km|kg|h\b)/);
  // Dix personnes : la Cordée est pleine, on n'y invite plus.
  expect(!!screen.queryByTestId("cordee-inviter-ouvrir")).toBe(n < 10);
});
test("une personne en pause se lit « Au refuge » : aucun point vide, aucun jour manquant", async () => {
  page();
  const tuile = await dit(`cordee-membre-${SACHA}`);
  expect(tuile).toContain("Au refuge");
  expect(tuile).not.toMatch(/jour|0|pause/i);
});
test("seul dans sa Cordée : la page invite, et ne montre ni ouvrage à moitié vide ni jauge", async () => {
  page({ crew: cordeeDe(1, { work: null }), built: [], outings: [] });
  await trouver("cordee-seul");
  expect(screen.queryByTestId("ouvrage-choisir")).toBeNull();
  await toucher("cordee-inviter-ouvrir");
  await toucher(`inviter-oui-${LINA}`);
  await waitFor(() => expect(s.vers("titan_crew_act_v1")).toEqual([{ p_action: "invite", p: { user: LINA } }]));
  await waitFor(async () => expect(await dit(`inviter-${LINA}`)).toMatch(/attente/i));
});
test("une ancienne guilde de plus de dix garde sa discussion, sans ouvrage ni invitation", async () => {
  page({ crew: cordeeDe(12, { big: true, work: null }), built: [], outings: [] });
  await trouver("cordee-grande");
  expect(screen.queryByTestId("ouvrage-choisir")).toBeNull();
  expect(screen.queryByTestId("cordee-inviter-ouvrir")).toBeNull();
  await toucher("cordee-discussion");
  expect(allers).toEqual([["CrewTalk", undefined]]);
});

/* ---------- Former, rejoindre ---------- */
test("sans Cordée : on en forme une dans Clubs, puis la feuille d'invitation s'ouvre", async () => {
  clubs({ crew: null, built: [], outings: [] });
  await toucher("cordee-former");
  await toucher("cordee-forme-oui");
  expect(s.vers("titan_create_guild")).toHaveLength(0);
  await ecrire("cordee-champ", "Les lève-tôt");
  await toucher("cordee-forme-oui");
  await waitFor(() => expect(s.vers("titan_create_guild")).toHaveLength(1));
  expect(s.vers("titan_create_guild")[0]).toMatchObject({ p_name: "Les lève-tôt" });
  await trouver("cordee-inviter");
});
test("le duo d'avant : sa Cordée se forme avec la même personne, invitée sans autre geste", async () => {
  clubs({ crew: null, built: [], outings: [], duo: ami(0) });
  await toucher("cordee-duo");
  await ecrire("cordee-champ", "Nous deux");
  await toucher("cordee-forme-oui");
  await waitFor(() => expect(s.vers("titan_crew_act_v1")).toEqual([{ p_action: "invite", p: { user: LINA } }]));
  await waitFor(() => expect(allers).toEqual([["Team", undefined]]));
});
test("une invitation se refuse sans explication, ou se prend ; elle ouvre la page du groupe", async () => {
  const invites = [{ crew: "c-1", name: "Cordée du lac", count: 3, from: ami(0) }, { crew: "c-2", name: "Les crêtes", count: 2, from: ami(1) }];
  clubs({ crew: null, built: [], outings: [], invites });
  await toucher("cordee-non-c-2");
  await waitFor(() => expect(screen.queryByTestId("cordee-invite-c-2")).toBeNull());
  await toucher("cordee-oui-c-1");
  await waitFor(() => expect(allers).toEqual([["Team", undefined]]));
  expect(s.vers("titan_crew_act_v1").map((x) => x.p)).toEqual([{ crew: "c-2", yes: false }, { crew: "c-1", yes: true }]);
});
test("un lien avec un code ouvre le formulaire rempli ; rejoindre reste un geste", async () => {
  monter(CommunityScreen, { guilde: "G-LAC7" }, { crew: null, built: [], outings: [] });
  const champ = await trouver("cordee-champ");
  expect(champ.props.value).toBe("G-LAC7");
  expect(s.vers("titan_join_guild")).toHaveLength(0);
  await toucher("cordee-forme-oui");
  await waitFor(() => expect(s.vers("titan_join_guild")).toHaveLength(1));
});
test("un code refusé le dit dans la feuille, qui garde ce qui est écrit", async () => {
  clubs({ crew: null, built: [], outings: [], refus: { titan_join_guild: "CREW_FULL" } });
  await toucher("cordee-code-ouvrir");
  await ecrire("cordee-champ", "G-PLEIN");
  await toucher("cordee-forme-oui");
  await waitFor(async () => expect(await dit("cordee-forme-code")).toMatch(/dix|complète|pleine/i));
  expect(screen.getByTestId("cordee-champ").props.value).toBe("G-PLEIN");
});

/* ---------- L'ouvrage ---------- */
test("commencer un ouvrage : l'objectif se lit avant de dire oui, deux pierres par personne et par semaine", async () => {
  page({ crew: cordee({ work: null }), outings: [] });
  await toucher("choisir-passerelle");
  expect(await dit("commencer-passerelle")).toContain("32 pierres");
  await toucher("ouvrage-commencer");
  await waitFor(() => expect(s.vers("titan_crew_act_v1")).toEqual([{ p_action: "start", p: { work: "passerelle" } }]));
  await trouver("ouvrage-passerelle");
});
test("aider sans s'entraîner : les mots gravés, le décor, le feu", async () => {
  page();
  await toucher("cordee-aider");
  await toucher("aider-inscription-ouvrir");
  await ecrire("aider-mots", "Bâtie un dimanche de pluie");
  await toucher("aider-graver");
  await waitFor(async () => expect(await dit("ouvrage-inscription")).toContain("Bâtie un dimanche de pluie"));
  await toucher("aider-decor-ouvrir");
  await toucher("decor-bois");
  await toucher("aider-feu");
  await waitFor(() => expect(s.vers("titan_crew_act_v1").map((x) => x.p_action)).toEqual(["inscription", "decor", "feu"]));
});
test("ma pause : je la pose, l'objectif baisse, je la termine quand je veux ; les autres ne la lisent pas", async () => {
  page();
  await toucher("cordee-aider");
  await toucher("pause-2");
  await waitFor(() => expect(screen.getAllByTestId("ma-pause").length).toBeGreaterThan(0));
  expect(s.m.crew!.work!.goal).toBe(44);
  await act(async () => { fireEvent.press(screen.getAllByTestId("pause-finir")[0]!); });
  await waitFor(() => expect(screen.queryByTestId("ma-pause")).toBeNull());
  expect(s.vers("titan_crew_act_v1").map((x) => x.p)).toEqual([{ weeks: 2 }, { weeks: 0 }]);
});
test("ma pause se lit et se termine aussi entre deux ouvrages", async () => {
  page({ crew: cordee({ work: null, pausedUntil: cle(9) }) });
  await trouver("ma-pause");
  await toucher("pause-finir");
  await waitFor(() => expect(screen.queryByTestId("ma-pause")).toBeNull());
  expect(s.vers("titan_crew_act_v1").map((x) => x.p)).toEqual([{ weeks: 0 }]);
});
test("depuis la Cordée, une sortie ne part que vers ses relations ; une personne au refuge n'est pas choisie d'avance", async () => {
  const c = cordee(), inconnu = { id: "99999999-9999-4999-8999-999999999999", name: "Vanille Roy", me: false, owner: false, resting: false, days: null };
  page({ outings: [], crew: { ...c, count: 5, members: [...c.members, inconnu] } });
  await toucher("sortie-proposer");
  const choisie = (id: string) => screen.queryByTestId(`sortie-qui-${id}`)?.props.accessibilityState?.selected;
  expect([LINA, NOE, SACHA].map(choisie)).toEqual([true, true, false]);
  expect(screen.queryByTestId("sortie-qui-cordee")).toBeNull();
  expect(screen.queryByTestId(`sortie-qui-${inconnu.id}`)).toBeNull();
});
test("un refus du serveur se lit dans la feuille ouverte, et l'écran relit où en sont les choses", async () => {
  page({ refus: { titan_crew_act_v1: "WORK_NONE" } });
  await toucher("cordee-aider");
  await toucher("aider-feu");
  await trouver("commune-refus");
  await waitFor(() => expect(s.vers("titan_crew_v1").length).toBeGreaterThan(1));
});

/* ---------- Les réglages, un membre, la chronique ---------- */
test("les réglages : le code, le nom, et quitter après une question", async () => {
  const partage = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
  page();
  await toucher("cordee-reglages-ouvrir");
  expect(await dit("cordee-code")).toContain("G-LAC7");
  await toucher("cordee-partager");
  expect((partage.mock.calls[0]![0] as { message: string }).message).toMatch(/guilde=G-LAC7/);
  await ecrire("cordee-renommer", "Les gens du lac");
  await toucher("cordee-renommer-oui");
  await waitFor(() => expect(s.m.crew!.name).toBe("Les gens du lac"));
  await toucher("cordee-quitter");
  await trouver("titan-dialog");
  expect(s.vers("titan_leave_guild")).toHaveLength(0);
  await toucher("dialog-destructive-0");
  await waitFor(() => expect(s.vers("titan_leave_guild")).toHaveLength(1));
  await waitFor(() => expect(allers).toEqual([["Tabs", { screen: "Community", params: { vue: "clubs" } }]]));
});
test("qui n'a pas créé la Cordée ne peut ni la renommer, ni arrêter l'ouvrage, ni retirer quelqu'un ; signaler et bloquer restent là", async () => {
  page({ crew: cordee({ owner: false }), drapeaux: { content_report_v1: true } });
  await toucher("cordee-reglages-ouvrir");
  await trouver("cordee-signaler-guild");
  await trouver("cordee-signaler-work");
  for (const id of ["cordee-renommer", "cordee-arreter"]) expect(screen.queryByTestId(id)).toBeNull();
  await toucher(`cordee-membre-${NOE}`);
  await trouver("membre-signaler"); await trouver("membre-bloquer");
  expect(screen.queryByTestId("membre-retirer")).toBeNull();
});
test("retirer une personne : l'objectif baisse avec elle, la page le montre", async () => {
  page();
  await toucher(`cordee-membre-${NOE}`);
  await toucher("membre-retirer");
  await toucher("dialog-destructive-0");
  await waitFor(() => expect(screen.queryByTestId(`cordee-membre-${NOE}`)).toBeNull());
  expect(await dit("ouvrage-salle")).toContain("38 pierres sur 44");
});
test("la chronique garde les ouvrages bâtis, leurs mots et les noms gravés", async () => {
  page({ built: [bati({ others: 1 })] });
  await toucher("cordee-chronique");
  const mots = await dit("bati-w0");
  for (const x of ["Le four à pain", "Le premier pain était brûlé", "Lina", "Noé"]) expect(mots).toContain(x);
});

/* ---------- Le Fil, en haut ---------- */
test("dans le Fil, l'ouvrage tient en une ligne qui mène à la Cordée", async () => {
  monter(CommunityScreen, { vue: "fil" });
  expect(await dit("ouvrage-ligne")).toContain("38 pierres sur 48");
  await toucher("ouvrage-ligne");
  expect(allers).toEqual([["Team", undefined]]);
});
test("hors ligne, sans rien de lu : une phrase et « Réessayer », jamais « tu n'as pas de Cordée »", async () => {
  const client = neuf();
  client.setQueryData(["flags"], { "screens.cordee_commune": true });
  mockNet.online = false;
  monter(TeamScreen, undefined, {}, client);
  await waitFor(() => expect(screen.queryByTestId("cordee-former")).toBeNull());
  expect(s.vers("titan_crew_v1")).toHaveLength(0);
});
