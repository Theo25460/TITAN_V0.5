/* F18 — la même séance, chacun son sport : l'écran Défis de l'application. Une forme en durées, trois jours, dix personnes au plus ; on voit qui l'a
   faite et dans quel sport, jamais une allure, un lieu ni un retard. Fermée, ou sur un serveur qui ne la connaît pas, rien ne s'affiche. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { Structure } from "../src/core";
import { Meme, type MemeSeance } from "../src/core/memeSeance";
import { flagsKey } from "../src/data/flags";
import { CONTENT_REPORT_FLAG } from "../src/lib/community";
import { inboxItems } from "../src/data/inbox";
import { setLocaleForTests } from "../src/i18n";
import { AMIS, ami, defi, jour, LINA, MEME, meme, memeRecue, membre, moi, NOE, SACHA, serveur, type Modele, type Serveur } from "../test-fixtures/commune";
import { Alone, plain } from "../test-fixtures/stack";

jest.setTimeout(30000);
const lent = { timeout: 8000 };
const mockRpc = jest.fn(), mockNet = { online: true }, mockLogs: { active: unknown[]; logs: unknown[] } = { active: [], logs: [] };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => mockLogs, useProfile: () => ({ data: null }), usePrefs: () => ({ favoriteSports: ["running", "cycling", "swimming"] }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { InboxScreen } = require("../src/screens/inbox/InboxScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const OUVERT = { "screens.meme_seance": true }, cadre = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
let s: Serveur, client: QueryClient;
const allers: [string, Record<string, unknown> | undefined][] = [];
function monter(Ecran: unknown, params: object | undefined, changer: Partial<Modele>) {
  s = serveur({ drapeaux: OUVERT, ...changer }); mockRpc.mockImplementation(s.rpc); allers.length = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={cadre}><ToastProvider><Alone screen={Ecran as never} params={params} navigate={(n, p) => { allers.push([n, p as Record<string, unknown>]); }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}
const vue = (changer: Partial<Modele> = {}) => monter(CommunityScreen, { vue: "defis" }, changer);
const trouver = (id: string) => screen.findByTestId(id, undefined, lent);
const toucher = async (id: string) => { const el = await trouver(id); await act(async () => { fireEvent.press(el); }); };
const lire = (el: { children: unknown[] }): string => el.children.map((c) => (typeof c === "string" ? plain(c) : lire(c as never))).join(" ");
const dit = async (id: string) => lire((await trouver(id)) as never);
const seance = (n: number, sport: string, quand: string) => ({ id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, "0")}`, sport, val: 40, unit: "min", date: quand, details: {}, syncStatus: "confirmed" });
beforeEach(() => { jest.clearAllMocks(); resetDialogs(); mockNet.online = true; mockLogs.active = []; mockLogs.logs = []; });
afterEach(async () => { await act(async () => { setLocaleForTests("fr"); }); });

/* ---------- La carte ---------- */
test("la carte dit la forme, le temps qui reste, combien l'ont faite et dans quels sports ; un seul bouton", async () => {
  vue({ memes: [meme()] });
  const texte = await dit(`meme-carte-${MEME}`);
  expect(texte).toMatch(/La même séance Encore 2 jours 45 min, dont 5 fois 4 min difficiles/);
  expect(texte).toMatch(/4 sur 6 l’ont faite/);
  expect(texte).not.toMatch(/km|\/|bpm|%|retard|manque/i);
  expect(screen.getAllByTestId("sentier-dur", { includeHiddenElements: true })).toHaveLength(5);
  expect(plain(screen.getByTestId("meme-gens").props.accessibilityLabel)).toBe("Lina Moreau, Natation. Noé Petit, Vélo. Sacha Roux, Course à pied. Et une personne hors de tes relations");
  expect(screen.queryByTestId("no-challenge")).toBeNull();
  await trouver("meme-choisir");
});
test("sa feuille nomme chaque personne et son sport, par ordre de réponse, sans classement", async () => {
  vue({ memes: [meme()] });
  await toucher(`meme-ouvrir-${MEME}`);
  for (const [id, mots] of [[LINA, /Lina Moreau Natation/], [NOE, /Noé Petit Vélo/], [SACHA, /Sacha Roux Course à pied/]] as const) expect(await dit(`meme-fait-${id}`)).toMatch(mots);
  expect(await dit(`meme-feuille-${MEME}`)).toMatch(/Entre deux, 2 min faciles\. Le reste est facile aussi\..*Et une personne hors de tes relations/);
});
test("personne n'a commencé : « Qui commence ? », et jamais un zéro", async () => {
  vue({ memes: [meme({ done: 0, people: [], total: 3 })] });
  const texte = await dit(`meme-carte-${MEME}`);
  expect(texte).toMatch(/Qui commence \?/);
  expect(texte).not.toMatch(/\b0\b/);
  expect(screen.queryByTestId("meme-gens")).toBeNull();
});
test("le sentier dit la séance : un trait épais par moment difficile, aucun quand tout est tranquille, et les mots le disent aussi", async () => {
  for (const [m, n, mots] of [[meme(), 5, /5 fois 4 min difficiles/], [meme({ min: 30, times: 0, seconds: 0, rest: 0 }), 0, /30 min tranquilles/], [meme({ min: 90, times: 8 }), 8, /8 fois 4 min difficiles/]] as const) {
    vue({ memes: [m] });
    expect(await screen.findByText(mots)).toBeTruthy();
    expect(screen.queryAllByTestId("sentier-dur", { includeHiddenElements: true })).toHaveLength(n);
    expect(screen.queryAllByTestId("sentier-dur")).toHaveLength(0);
    screen.unmount();
  }
});
test("un grand texte : la date passe sous le titre et « Modifier » sous la phrase, sans rien serrer", async () => {
  const natif = jest.requireActual<typeof import("react-native")>("react-native");
  for (const [fontScale, sens] of [[2, "column"], [1, "row"]] as const) {
    const taille = jest.spyOn(natif, "useWindowDimensions").mockReturnValue({ width: 320, height: 640, scale: 2, fontScale });
    vue({ memes: [meme()] });
    expect(await trouver("meme-tete")).toHaveStyle({ flexDirection: sens });
    await toucher("lancer-meme");
    expect(await trouver("meme-dite")).toHaveStyle({ flexDirection: sens });
    screen.unmount(); taille.mockRestore();
  }
});
test("tout le monde l'a faite : la carte le dit simplement, à deux aussi ; seul dans la séance, elle dit « Tu l'as faite »", async () => {
  const moi = { id: "owner-a", name: "Camille", me: true, sport: "running" }, [lina, noe] = meme().people;
  for (const [people, mots] of [[[lina, noe, moi], "Vous l’avez tous faite"], [[lina, moi], "Vous l’avez tous les deux faite"], [[moi], "Tu l’as faite"]] as const) {
    vue({ memes: [meme({ iDid: "running", done: people.length, total: people.length, people: [...people] as never })] });
    expect(await dit("meme-compte")).toBe(mots);
    // Le cairn au sommet : tout le monde l'a faite, à deux au moins.
    expect(screen.queryAllByTestId("sentier-cairn", { includeHiddenElements: true })).toHaveLength(people.length > 1 ? 1 : 0);
    screen.unmount();
  }
});
test("faite : la carte reste jusqu'à la date, le bouton s'en va", async () => {
  vue({ memes: [meme({ iDid: "running", done: 5, people: [...meme().people, { id: "owner-a", name: "Camille", me: true, sport: "running" }] })] });
  expect(await dit(`meme-carte-${MEME}`)).toMatch(/5 sur 6 l’ont faite/);
  expect(screen.queryByTestId("meme-choisir")).toBeNull();
});
test("la date est passée : une ligne, « Tu peux encore la faire », et elle se fait toujours", async () => {
  vue({ memes: [meme({ startsAt: jour(-5), endsAt: jour(-2) })] });
  expect(await dit(`meme-${MEME}`)).toMatch(/Tu peux encore la faire/);
  expect(screen.queryByTestId(`meme-carte-${MEME}`)).toBeNull();
  expect(lire(screen.getByTestId("community-challenges") as never)).not.toMatch(/retard|expir|trop tard|dépêche/i);
  await toucher(`meme-${MEME}`);
  await toucher("meme-feuille-choisir");
  await toucher("sport-swimming");
  await waitFor(() => expect(allers.at(-1)![0]).toBe("SessionForm"));
});

/* ---------- Choisir son sport ---------- */
test("course, vélo et natation ouvrent la même forme, avec le lien de la séance", async () => {
  for (const sport of ["running", "cycling", "swimming"]) {
    vue({ memes: [meme()] });
    await toucher("meme-choisir");
    await toucher(`sport-${sport}`);
    await waitFor(() => expect(allers).toHaveLength(1));
    const [nom, p] = allers[0]!, e = p!.ensemble as { id: string; dit: string; structure: ReturnType<typeof Meme.pourSport> };
    expect([nom, p!.sport, p!.mode, e.id, plain(e.dit)]).toEqual(["SessionForm", sport, "done", MEME, "45 min, dont 5 fois 4 min difficiles"]);
    const [partie] = e.structure.parts;
    expect([partie!.sport, partie!.plan, partie!.blocks![0]!.sets.length, partie!.blocks![0]!.sets[0]!.plan, partie!.blocks![0]!.rest]).toEqual([sport, { min: 45 }, 5, { s: 240 }, 120]);
    expect(Structure.nettoyer(e.structure)).toBeTruthy();
    screen.unmount();
  }
});
test("la version plus courte part elle aussi, et l'écran dit qu'elle compte pareil", async () => {
  vue({ memes: [meme()] });
  await toucher("meme-choisir");
  expect(await dit(`meme-sport-${MEME}`)).toMatch(/Entière, 45 min.*Plus courte, 30 min.*Les deux comptent pareil/);
  await toucher("meme-longueur-courte");
  expect(await dit("meme-sport-forme")).toMatch(/^30 min, dont 3 fois 4 min difficiles$/);
  await toucher("sport-cycling");
  await waitFor(() => expect(allers).toHaveLength(1));
  expect((allers[0]![1]!.ensemble as { structure: { parts: { plan: object }[] } }).structure.parts[0]!.plan).toEqual({ min: 30 });
});

/* ---------- Recevoir ---------- */
test("une invitation dit la forme et qui propose ; refuser ne prévient personne et la retire", async () => {
  vue({ memes: [memeRecue()], drapeaux: { ...OUVERT, [CONTENT_REPORT_FLAG]: true } });
  const texte = await dit(`received-${MEME}`);
  expect(texte).toMatch(/Lina te propose la même séance 45 min, dont 5 fois 4 min difficiles/);
  expect(texte).not.toMatch(/sur \d|faite/);
  await trouver(`safety-meme-${MEME}`);
  await toucher(`meme-non-${MEME}`);
  await screen.findByText(/C’est noté\. Personne n’est prévenu\./, undefined, lent);
  expect(s.vers("titan_challenge_respond")).toEqual([{ p_id: MEME, p_action: "decline" }]);
  await waitFor(() => expect(screen.queryByTestId(`received-${MEME}`)).toBeNull());
  expect(await dit("no-challenge")).toBeTruthy();
});
test("accepter depuis sa feuille : la carte arrive avec ses comptes, puis on peut quitter", async () => {
  vue({ memes: [{ ...meme({ me: "invited", total: 5 }) }] });
  await toucher(`received-${MEME}-open`);
  expect(await dit(`meme-feuille-${MEME}`)).toMatch(/Les personnes invitées voient qui l’a faite, et dans quel sport\. Rien d’autre\./);
  await toucher("meme-accepter");
  await waitFor(() => expect(s.vers("titan_challenge_respond")).toEqual([{ p_id: MEME, p_action: "join" }]));
  expect(await dit(`meme-carte-${MEME}`)).toMatch(/4 sur 6 l’ont faite/);
  await toucher("meme-quitter");
  await screen.findByText(/Quitter cette séance \?/, undefined, lent);
  await act(async () => { fireEvent.press(screen.getByText("Quitter")); });
  await waitFor(() => expect(s.vers("titan_challenge_respond").at(-1)).toEqual({ p_id: MEME, p_action: "leave" }));
  await waitFor(() => expect(screen.queryByTestId(`meme-carte-${MEME}`)).toBeNull());
});

/* ---------- L'envoyer ---------- */
test("la porte d'entrée est la première ligne ; la forme se règle en trois gestes et part avec ses durées seulement", async () => {
  vue();
  await toucher("lancer-meme");
  expect(await dit("meme-forme")).toBe("45 min, dont 5 fois 4 min difficiles");
  await toucher("meme-envoyer");
  await screen.findByText(/Choisis au moins une personne|quelqu’un/i, undefined, lent);
  expect(s.vers("titan_meme_seance_create_v1")).toHaveLength(0);
  // La forme et sa phrase d'abord ; les réglages attendent « Modifier », et personne n'est choisi d'avance.
  expect(screen.queryByTestId("meme-min-60")).toBeNull();
  expect(screen.getByTestId(`meme-qui-${LINA}`).props.accessibilityState).toMatchObject({ selected: false });
  expect(screen.getByTestId("meme-modifier").props.accessibilityState).toMatchObject({ expanded: false });
  await toucher("meme-modifier");
  expect(screen.getByTestId("meme-modifier").props.accessibilityState).toMatchObject({ expanded: true });
  await toucher("meme-min-60"); await toucher("meme-times-6"); await toucher("meme-seconds-180");
  expect(await dit("meme-forme")).toBe("60 min, dont 6 fois 3 min difficiles");
  await toucher(`meme-qui-${LINA}`); await toucher(`meme-qui-${NOE}`);
  await toucher("meme-envoyer");
  await waitFor(() => expect(s.vers("titan_meme_seance_create_v1")).toEqual([{ p: { min: 60, times: 6, seconds: 180, friends: [LINA, NOE] } }]));
  await screen.findByText(/Séance envoyée\./, undefined, lent);
  expect(await dit("meme-compte")).toBe("Envoyée à 2 personnes");
});
test("« Aucun » moment difficile donne une séance tranquille ; revenir en arrière retrouve la durée voulue", async () => {
  vue();
  await toucher("lancer-meme");
  await toucher("meme-modifier");
  await toucher("meme-times-0");
  expect(await dit("meme-forme")).toBe("45 min tranquilles");
  expect(screen.queryByTestId("meme-seconds-240")).toBeNull();
  await toucher("meme-times-5");
  expect(await dit("meme-forme")).toBe("45 min, dont 5 fois 4 min difficiles");
});
test("onze personnes : l'écran le dit avant d'envoyer ; un refus du serveur se lit dans la feuille", async () => {
  const amis = Array.from({ length: 11 }, (_, i) => ({ id: `${String(i).padStart(8, "0")}-0000-4000-8000-000000000000`, name: `Ami ${i}` }));
  vue({ amis, refus: { titan_meme_seance_create_v1: "SHAPE_LIMIT" } });
  await toucher("lancer-meme");
  for (const a of amis) await toucher(`meme-qui-${a.id}`);
  await toucher("meme-envoyer");
  await screen.findByText(/Dix personnes au plus\./, undefined, lent);
  expect(s.vers("titan_meme_seance_create_v1")).toHaveLength(0);
  await toucher(`meme-qui-${amis[0]!.id}`);
  await toucher("meme-envoyer");
  await waitFor(() => expect(s.vers("titan_meme_seance_create_v1")).toHaveLength(1));
  await trouver("meme-nouvelle");
  expect(screen.queryByText(/SHAPE_LIMIT/)).toBeNull();
});

/* ---------- Déjà faite ---------- */
test("« Je l'ai déjà faite » propose mes séances depuis l'envoi ; en choisir une me compte, avec mon sport", async () => {
  mockLogs.logs = [seance(1, "running", jour(-0.2)), seance(2, "yoga", jour(-9))]; mockLogs.active = mockLogs.logs;
  vue({ memes: [meme()] });
  await toucher(`meme-ouvrir-${MEME}`);
  expect(await dit("meme-deja")).toMatch(/Je l’ai déjà faite.*Son sport s’affiche, le reste ne se voit pas/);
  expect(screen.queryByTestId("meme-seance-aaaaaaaa-aaaa-4aaa-8aaa-000000000002")).toBeNull();
  await toucher("meme-seance-aaaaaaaa-aaaa-4aaa-8aaa-000000000001");
  await waitFor(() => expect(s.vers("titan_meme_seance_done_v1")).toEqual([{ p_challenge: MEME, p_log: "aaaaaaaa-aaaa-4aaa-8aaa-000000000001" }]));
  await waitFor(async () => expect(await dit("meme-compte")).toBe("5 sur 6 l’ont faite"));
});

/* ---------- Ouverte, fermée, absente ---------- */
const rienDeNeuf = () => { for (const id of ["lancer-meme", `meme-carte-${MEME}`, `meme-${MEME}`]) expect(screen.queryByTestId(id)).toBeNull(); };
test("drapeau fermé : rien ne s'affiche et rien n'est demandé", async () => {
  vue({ drapeaux: {}, memes: [meme()] });
  await trouver("lancer-jours");
  rienDeNeuf();
  expect(s.vers("titan_meme_seance_v1")).toHaveLength(0);
});
test("un serveur qui ne la connaît pas : aucune erreur, aucun bouton mort", async () => {
  vue({ absent: ["titan_meme_seance_v1", "titan_meme_seance_create_v1", "titan_meme_seance_done_v1"] });
  await trouver("lancer-jours");
  await waitFor(() => expect(s.vers("titan_meme_seance_v1")).toHaveLength(1));
  await trouver("no-challenge");
  rienDeNeuf();
  expect(screen.queryByText(/n’a pas répondu/)).toBeNull();
});
test("le drapeau arrive après l'écran : la porte et la carte apparaissent sans rien recharger", async () => {
  vue({ drapeaux: {}, memes: [meme()] });
  await trouver("lancer-jours");
  rienDeNeuf();
  await act(async () => { client.setQueryData(flagsKey("owner-a"), { flags: { "screens.cordee_commune": true, ...OUVERT } }); });
  await trouver(`meme-carte-${MEME}`);
  await trouver("lancer-meme");
});
test("une panne se dit et se relit ; les défis restent lisibles", async () => {
  vue({ memes: [meme()], defis: [defi()], refus: { titan_meme_seance_v1: "XX000" } });
  await screen.findByText(/Cette séance n’a pas répondu\./, undefined, lent);
  await trouver("lancer-jours");
  await act(async () => { fireEvent.press(screen.getByText("Réessayer")); });
  await trouver(`meme-carte-${MEME}`);
});
test("une réponse illisible ne se montre pas, et ne casse pas l'écran", async () => {
  vue({ memes: [{ ...meme(), min: "beaucoup" } as unknown as MemeSeance, null as unknown as MemeSeance].filter(Boolean) });
  await trouver("lancer-meme");
  expect(screen.queryByTestId(`meme-carte-${MEME}`)).toBeNull();
});
test("elle passe avant le défi à deux, qui se lit alors en ligne", async () => {
  vue({ memes: [meme()], defis: [defi({ members: [membre(moi, 4), membre(ami(0), 3)] })] });
  await trouver(`meme-carte-${MEME}`);
  await trouver("defi-d1");
  expect(screen.queryByTestId("defi-devant-d1")).toBeNull();
});

/* ---------- La cloche ---------- */
test("la cloche compte l'invitation et mène à l'écran Défis", async () => {
  const shapes = [{ id: MEME, who: ami(0) }], vide = { invites: [], outings: [], proposals: [], defis: [] };
  expect(inboxItems({ owner: "owner-a", cordee: { ...vide, shapes } })).toMatchObject([{ id: `meme-${MEME}`, waits: true, quoi: "meme", nom: AMIS[0]!.name }]);
  expect(inboxItems({ owner: "owner-a", cordee: vide })).toEqual([]);
  const aller = jest.fn();
  monter(() => <InboxScreen navigation={{ navigate: aller }} />, undefined, { memes: [memeRecue()], outings: [], built: [], crew: null });
  expect(await dit(`inbox-meme-${MEME}`)).toMatch(/Lina Moreau te propose la même séance/);
  await act(async () => { fireEvent.press(screen.getByLabelText(/Voir.*la même séance/)); });
  expect(aller).toHaveBeenCalledWith("Tabs", { screen: "Community", params: { vue: "defis" } });
});

/* ---------- Trois langues ---------- */
test("en anglais et en allemand, la carte et l'envoi se lisent en entier", async () => {
  for (const [langue, carte, forme] of [["en", /4 of 6/, /45 min/], ["de", /4 von 6/, /45 Min/]] as const) {
    await act(async () => { setLocaleForTests(langue); });
    vue({ memes: [meme()] });
    const texte = await dit(`meme-carte-${MEME}`);
    expect(texte).toMatch(carte); expect(texte).toMatch(forme);
    expect(texte).not.toMatch(/commune\.|\{|difficile|faite/);
    screen.unmount();
  }
});
