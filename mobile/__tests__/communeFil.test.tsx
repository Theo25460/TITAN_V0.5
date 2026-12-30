/* N8 — le Fil, les sorties, les séances proposées et les défis entre amis. Le Fil reste court ; une sortie ne dit son lieu qu'à qui vient ; une séance
   proposée s'écrit dans le planning de qui l'accepte ; un défi dure une à quatre semaines, cinq jours par semaine au plus. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { TARGET } from "../src/ui/Button";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ami, cle, defi, jour, LINA, membre, moi, NOE, partages, SACHA, serveur, sortie, type Modele, type Serveur, TOUT } from "../test-fixtures/commune";
import { Alone, plain } from "../test-fixtures/stack";

jest.setTimeout(30000);
const lent = { timeout: 8000 };
const mockRpc = jest.fn(), mockNet = { online: true }, mockEcrire = jest.fn(), mockLogs: { active: unknown[]; logs: unknown[] } = { active: [], logs: [] };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => mockLogs, useProfile: () => ({ data: null }), usePrefs: () => ({}) }));
jest.mock("../src/screens/planning/donnees", () => ({ usePlanning: () => ({ schedule: { sessions: [] }, today: new Date().toISOString().slice(0, 10), ecrire: mockEcrire }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { SortieScreen } = require("../src/screens/commune/Sorties");
const { FriendsScreen } = require("../src/screens/community/FriendsScreen");
const { Dessin } = require("../src/screens/commune/pieces");
const { openCarte } = require("../src/data/carte") as typeof import("../src/data/carte");
/* eslint-enable @typescript-eslint/no-require-imports */

const SEANCE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const cadre = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
let s: Serveur;
const allers: [string, object | undefined][] = [];
function monter(Ecran: unknown, params?: object, changer: Partial<Modele> = {}) {
  s = serveur(changer); mockRpc.mockImplementation(s.rpc); allers.length = 0;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={cadre}><ToastProvider><Alone screen={Ecran as never} params={params} navigate={(n, p) => { allers.push([n, p]); }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}
const Client = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const vue = (nom: string, changer: Partial<Modele> = {}) => monter(CommunityScreen, { vue: nom }, changer);
const uneSortie = (changer: Partial<Modele> = {}) => monter(SortieScreen, { id: "s1" }, changer);
const trouver = (id: string) => screen.findByTestId(id, undefined, lent);
const toucher = async (id: string) => { const el = await trouver(id); await act(async () => { fireEvent.press(el); }); };
const ecrire = async (id: string, mots: string) => { const el = await trouver(id); await act(async () => { fireEvent.changeText(el, mots); }); };
const lire = (el: { children: unknown[] }): string => el.children.map((c) => (typeof c === "string" ? plain(c) : lire(c as never))).join(" ");
/** Les partages ouverts. La liste ne dessine que ceux qui approchent de l'écran (F39) : son contenu se lit dans ses données. */
const lignes = () => (screen.getByTestId("community-feed").props.data as unknown[]).length;
const dit = async (id: string) => lire((await trouver(id)) as never);
beforeEach(() => { jest.clearAllMocks(); resetDialogs(); mockNet.online = true; mockLogs.active = []; mockLogs.logs = []; mockEcrire.mockResolvedValue(""); });

/* ---------- Le Fil ---------- */
test("sans la migration, le Fil d'avant reste et aucune phrase d'erreur ne se lit", async () => {
  vue("fil", { absent: TOUT });
  await waitFor(() => expect(s.vers("titan_crew_v1").length).toBeGreaterThan(0));
  await trouver("community-feed");
  await waitFor(() => expect(screen.queryByTestId("ouvrage-ligne")).toBeNull());
  expect(screen.queryByText(/réessaie|erreur/i)).toBeNull();
});
test("le Fil reste court : deux partages sous une sortie, puis « Voir la suite », page par page", async () => {
  const beaucoup = Array.from({ length: 14 }, (_, i) => ({ ...partages()[2]!, id: `x${i}`, created_at: jour(-1 - i) }));
  // Des amis qui ne montrent pas leur semaine : seule la sortie est au-dessus (avec la semaine aussi : semaineAmis.test.tsx).
  vue("fil", { moments: beaucoup, parPage: 10, amis: serveur().m.amis.map((x) => ({ ...x, week_days: null, last_active: null })) });
  await trouver("partage-x0");
  await trouver("prochaine-s1");
  expect(screen.getAllByTestId(/^partage-x/)).toHaveLength(2);
  await toucher("moments-more");
  await waitFor(() => expect(lignes()).toBe(10));
  await toucher("moments-more");
  await waitFor(() => expect(lignes()).toBe(14));
  expect(screen.queryByTestId("moments-more")).toBeNull();
  expect(s.vers("titan_feed_v1")).toHaveLength(2);
});
test("le Fil continue tout seul : descendre suffit, une page à la fois, jusqu'à « Tu as tout vu »", async () => {
  vue("fil", { moments: Array.from({ length: 24 }, (_, i) => ({ ...partages()[2]!, id: `x${i}`, created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString() })) });
  await trouver("partage-x0");
  const combien = lignes, premiers = combien(), defiler = (y: number, h = 3000, fois = 1) => act(async () => { for (let i = 0; i < fois; i++) fireEvent.scroll(screen.getByTestId("community-feed"), { nativeEvent: { contentOffset: { y, x: 0 }, contentSize: { height: h, width: 390 }, layoutMeasurement: { height: 800, width: 390 } } }); });
  expect(premiers).toBeLessThanOrEqual(3);
  await defiler(-40); // tirer pour relire
  expect(combien()).toBe(premiers);
  await defiler(1200); // à plus d'un écran du bas : la page déjà lue se montre
  await waitFor(() => expect(combien()).toBe(10));
  expect(s.vers("titan_feed_v1")).toHaveLength(1);
  await defiler(100, 9000); // loin du bas : rien
  expect(s.vers("titan_feed_v1")).toHaveLength(1);
  await defiler(2000, 3000, 3); // trois mouvements pendant la même demande
  await waitFor(() => expect(s.vers("titan_feed_v1")).toHaveLength(2));
  await waitFor(() => expect(combien()).toBe(20));
  // La page suivante échoue : une phrase, « Réessayer », et rien ne se redemande tout seul.
  s.m.refus.titan_feed_v1 = "PANNE";
  await defiler(2100);
  await waitFor(() => expect(screen.getByTestId("moments-stopped")).toBeTruthy());
  expect(await dit("moments-stopped")).toMatch(/La suite n’est pas arrivée/);
  await defiler(2150);
  expect(s.vers("titan_feed_v1")).toHaveLength(3);
  mockNet.online = false;
  await toucher("moments-more");
  await waitFor(() => expect(screen.getByTestId("moments-stopped")).toHaveTextContent(/La suite revient avec le réseau/));
  expect(s.vers("titan_feed_v1")).toHaveLength(3);
  mockNet.online = true;
  await toucher("moments-more");
  await waitFor(() => expect(screen.getByTestId("moments-end")).toBeTruthy());
  expect(await dit("moments-end")).toMatch(/Tu as tout vu/);
  expect(screen.queryByTestId("moments-more")).toBeNull();
  expect(combien()).toBe(24);
});
test("sans ami ni Cordée : le Fil garde un accueil, l'Aventure et ce qui vient ; aucun écran ne dépend de quelqu'un", async () => {
  vue("fil", { crew: null, built: [], outings: [], moments: [], amis: [] });
  await trouver("invite-somebody");
  // Un ouvrage bâti à deux et une phrase : jamais les barres grises d'une page qui charge.
  expect(await dit("a-deux")).toMatch(/Le four à pain 2 semaines, 8 pierres À deux, chacun pose des pierres dès la première semaine/);
  expect(screen.queryByTestId("a-venir", { includeHiddenElements: true })).toBeNull();
  await toucher("fil-aventure");
  expect(allers).toEqual([["Tabs", { screen: "Adventure" }]]);
});
test("répondre : la réponse se lit sous le partage, puis se retire", async () => {
  vue("fil", { outings: [] });
  await toucher("repondre-p1");
  await ecrire("reponse-champ", "  Bravo pour le lever !  ");
  await toucher("reponse-envoyer");
  await waitFor(() => expect(s.vers("titan_reply_v1")).toEqual([{ p_moment: "p1", p_body: "Bravo pour le lever !", p_delete: null }]));
  expect(await dit("partage-p1")).toContain("Bravo pour le lever !");
  await toucher("reponse-retirer-r-2-moi");
  await waitFor(() => expect(screen.queryByTestId("reponse-r-2-moi")).toBeNull());
});
test("les trois gestes sous un partage sont une ligne de mots, comme sur le site : aucun cadre, une cible entière, un seul en couleur", async () => {
  vue("fil", { outings: [] });
  await trouver("repondre-p1");
  type Noeud = { props: { style?: unknown; children?: unknown }; children?: (Noeud | string)[] | null };
  const styles = (n: Noeud): Record<string, unknown>[] => [StyleSheet.flatten(n.props.style as never) ?? {}, ...(n.children ?? []).flatMap((c) => (typeof c === "string" ? [] : styles(c)))];
  const vus = ["repondre-p1", "encourager-p1", "proposer-p1"].map((id) => styles(screen.getByTestId(id) as unknown as Noeud));
  for (const v of vus) {
    expect(v.filter((x) => x.borderWidth || x.backgroundColor && x.backgroundColor !== "transparent")).toEqual([]);
    expect(Number(v[0]!.minHeight)).toBeGreaterThanOrEqual(TARGET);
  }
  const encre = vus.map((v) => v.map((x) => x.color).filter(Boolean).at(-1));
  expect(encre[0]).not.toBe(encre[1]);
  expect(encre[1]).toBe(encre[2]);
});
test("encourager se voit tout de suite ; mon propre partage dit les encouragements reçus et ne s'encourage pas", async () => {
  vue("fil", { outings: [] });
  await toucher("encourager-p1");
  await waitFor(() => expect(s.m.moments[0]!.cheered).toBe(true));
  await waitFor(async () => expect(await dit("partage-p1")).toContain("3"));
  expect(await dit("recus-p2")).toMatch(/3/);
  expect(screen.queryByTestId("encourager-p2")).toBeNull();
});
test("proposer une séance depuis un partage : le sport de ce partage, demain, une heure", async () => {
  vue("fil", { outings: [] });
  await toucher("proposer-p1");
  await toucher("proposer-envoyer");
  await waitFor(() => expect(s.vers("titan_proposal_v1")).toHaveLength(1));
  const { p_action, p } = s.vers("titan_proposal_v1")[0] as { p_action: string; p: Record<string, unknown> };
  expect([p_action, p.to, p.sport, p.minutes]).toEqual(["send", SACHA, "running", 60]);
});
test("les partages et les réponses d'une personne bloquée ne se lisent plus", async () => {
  vue("fil", { outings: [], plus: { titan_blocks_v1: [{ id: LINA, name: "Lina Moreau", blocked_at: jour(-1) }, { id: NOE, name: "Noé Petit", blocked_at: jour(-1) }] } });
  await trouver("partage-p1");
  await waitFor(() => expect(screen.queryByTestId("partage-p3")).toBeNull());
  expect(screen.queryByTestId("reponse-r1")).toBeNull();
});

/* ---------- Les séances proposées ---------- */
const proposition = { id: "q1", mine: false, who: ami(0), sport: "running", day: cle(2), minutes: 45, status: "pending" as const };
test("accepter une séance proposée l'écrit dans mon planning ; la refuser n'écrit rien", async () => {
  vue("fil", { outings: [], proposals: [proposition, { ...proposition, id: "q2", who: ami(1) }] });
  await toucher("proposition-non-q2");
  await waitFor(() => expect(screen.queryByTestId("proposition-q2")).toBeNull());
  expect(mockEcrire).not.toHaveBeenCalled();
  await toucher("proposition-oui-q1");
  await waitFor(() => expect(mockEcrire).toHaveBeenCalledTimes(1));
  expect(JSON.stringify(mockEcrire.mock.calls[0]![0])).toContain('"sport":"running","minutes":45');
});
test("un planning plein le dit, et la réponse est quand même partie", async () => {
  mockEcrire.mockResolvedValue("La semaine est pleine.");
  vue("fil", { outings: [], proposals: [proposition] });
  await toucher("proposition-oui-q1");
  await waitFor(() => expect(mockEcrire).toHaveBeenCalled());
  expect(s.vers("titan_proposal_v1")).toEqual([{ p_action: "accepted", p: { id: "q1" } }]);
  await screen.findByText(/semaine est pleine/i, undefined, lent);
});

/* ---------- Les sorties ---------- */
test("le lieu et le parcours ne se lisent qu'après avoir dit « J'y vais »", async () => {
  uneSortie();
  await trouver("sortie-lieu-apres");
  expect(screen.queryByTestId("sortie-lieu")).toBeNull();
  expect(screen.queryByTestId("parcours-dessin")).toBeNull();
  await toucher("sortie-oui");
  expect(await dit("sortie-lieu")).toContain("Devant le ponton des pédalos");
  await trouver("parcours-dessin");
  // Le départ, le sens et la distance ; ce tour de lac revient à son point de départ.
  expect((await dit("parcours-legende")).replace(/\s+/g, " ").trim()).toBe("≈ 38 km, en boucle Départ Sens du parcours");
  expect(screen.queryByTestId("parcours-carte")).toBeNull();
  await trouver("sortie-moi");
  expect(s.vers("titan_outing_act_v1")).toEqual([{ p_outing: "s1", p_action: "going", p_log: null }]);
});
test("le parcours se pose sur la carte de N4 quand elle est ouverte, avec ses kilomètres ; un aller simple dit son arrivée", async () => {
  act(() => openCarte(true));
  try {
    uneSortie({ outings: [sortie({ me: "going" })] });
    await trouver("parcours-carte");
    expect(screen.queryByTestId("parcours-dessin")).toBeNull();
    expect((await dit("parcours-legende")).replace(/\s+/g, " ").trim()).toBe("≈ 38 km, en boucle Départ");
    screen.unmount();
  } finally { act(() => openCarte(false)); }
  // Un aller simple, presque droit vers le nord : le dessin est étroit, les mots se posent à côté.
  render(<SafeAreaProvider initialMetrics={cadre}><Dessin line={{ segs: [[[4588000, 615000], [4589000, 615100], [4590000, 615000]]] }} /></SafeAreaProvider>, { wrapper: Client });
  expect((await dit("parcours-legende")).replace(/\s+/g, " ").trim()).toMatch(/^2,2\d? km Départ Arrivée Sens du parcours$/);
  expect(screen.getByTestId("parcours-dessin").props.accessibilityLabel).toMatch(/^Le dessin du parcours, le nord en haut, 2,2/);
});
test("ne pas venir ne demande aucune explication et ramène à Clubs", async () => {
  uneSortie();
  await toucher("sortie-non");
  await waitFor(() => expect(allers).toEqual([["Tabs", { screen: "Community", params: { vue: "clubs" } }]]));
});
test("la dernière place vient d'être prise : la phrase le dit et l'écran se relit", async () => {
  uneSortie({ refus: { titan_outing_act_v1: "OUTING_FULL" } });
  await toucher("sortie-oui");
  await waitFor(() => expect(s.vers("titan_outings_v1").length).toBeGreaterThan(1));
  expect(screen.queryByTestId("sortie-lieu")).toBeNull();
});
test("un changement de moins d'une semaine se lit chez qui vient ; une sortie annulée ne propose plus rien", async () => {
  uneSortie({ outings: [sortie({ me: "going", changed: ["heure", "lieu"], changedAt: jour(-1) })] });
  expect(await dit("sortie-change")).toMatch(/heure.*lieu/);
  screen.unmount();
  uneSortie({ outings: [sortie({ me: "going", cancelled: true })] });
  await trouver("sortie-annulee");
  for (const id of ["sortie-oui", "sortie-non", "sortie-modifier"]) expect(screen.queryByTestId(id)).toBeNull();
});
test("une sortie qui n'existe plus : une phrase et le chemin de Clubs", async () => {
  uneSortie({ outings: [] });
  await screen.findByText(/n’existe plus/i, undefined, lent);
  await waitFor(() => expect(screen.queryByTestId("sortie-oui")).toBeNull());
});
test("après la sortie, chacun associe sa propre séance, et peut la retirer", async () => {
  const debut = jour(-0.2);
  mockLogs.logs = mockLogs.active = [{ id: SEANCE, sport: "cycling", date: debut, duration: 120, details: {} }];
  uneSortie({ outings: [sortie({ me: "going", started: true, over: true, startsAt: debut })] });
  await toucher(`associer-${SEANCE}`);
  await trouver("sortie-associee");
  await toucher("sortie-dissocier");
  await waitFor(() => expect(s.vers("titan_outing_act_v1").map((x) => x.p_log)).toEqual([SEANCE, null]));
});
test("proposer une sortie : ce qui manque se dit à sa place, rien ne part avant", async () => {
  vue("clubs", { outings: [] });
  await toucher("sortie-proposer");
  await toucher("sortie-envoyer");
  expect(s.vers("titan_outing_save_v1")).toHaveLength(0);
  expect(await dit("commune-refus")).toMatch(/personne|relation/i);
  await ecrire("sortie-secteur", "Tour du lac");
  await ecrire("sortie-precis", "Devant la gare");
  await act(async () => { fireEvent.press(screen.getByTestId(`sortie-qui-${LINA}`)); });
  await toucher("sortie-envoyer");
  await waitFor(() => expect(s.vers("titan_outing_save_v1")).toHaveLength(1));
  const p = s.vers("titan_outing_save_v1")[0]!.p as Record<string, unknown>;
  expect(p).toMatchObject({ area: "Tour du lac", place: "Devant la gare", guests: [LINA], pace: "tranquille" });
  expect("crew" in p).toBe(false);
  await waitFor(() => expect(allers).toEqual([["Outing", { id: "s-neuve" }]]));
});
test("sans relation, même dans une Cordée, proposer une sortie n'apparaît pas : personne ne la recevrait", async () => {
  vue("clubs", { outings: [], amis: [] });
  await trouver("cordee-ouvrir");
  expect(screen.queryByTestId("sortie-proposer")).toBeNull();
  screen.unmount();
  vue("clubs", { crew: null, built: [], outings: [], amis: [] });
  await trouver("cordee-former");
  expect(screen.queryByTestId("sortie-proposer")).toBeNull();
});

/* ---------- Les amis ---------- */
test("« Tes amis » : le même nombre de jours que dans la Cordée, et aucun compte pour une personne en pause, même gardé d'une lecture plus ancienne", async () => {
  const hier = { week_days: 1, last_active: cle(0) };
  monter(FriendsScreen, undefined, { amis: [ami(0), ami(1), { ...ami(2), ...hier }] as Modele["amis"] });
  await waitFor(() => expect(s.vers("titan_crew_v1").length).toBeGreaterThan(0));
  const sacha = await screen.findByLabelText("Sacha Roux", undefined, lent);
  expect(screen.getByLabelText("Lina Moreau, 2 jours")).toBeTruthy();
  await act(async () => { fireEvent.press(sacha); });
  expect(await dit(`person-${SACHA}`)).not.toMatch(/\d jour|actif|active|semaine/i);
});

/* ---------- Les défis ---------- */
test("un défi de jours à deux se lit sur la montagne à deux versants, sans classement", async () => {
  vue("defis", { defis: [defi()] });
  await trouver("defi-versants");
  expect(await dit("versant-moi")).toMatch(/4 jours sur 6/);
  expect(await dit("versant-autre")).toMatch(/3 jours sur 6/);
  expect(await dit("defi-devant-d1")).not.toMatch(/premier|deuxième|retard|avance|1er|2e/i);
});
test("dans un défi en cours, une personne en pause est là sans aucun compte", async () => {
  const cachee = (i: number, resting: boolean) => membre(ami(i), 0, { hidden: true, resting });
  vue("defis", { defis: [defi({ members: [membre(moi, 4), cachee(0, true)] }), defi({ id: "d2", members: [membre(moi, 4), membre(ami(0), 3), cachee(1, false)] })] });
  expect(await dit("versant-moi")).toMatch(/4 jours sur 6/);
  expect(await dit("versant-autre")).toMatch(/Lina Moreau\s+Au refuge$/);
  expect(await dit("defi-d2")).toMatch(/4 jours sur 6\. Encore \d+ jours\.\s*$/);
  await toucher("defi-d2");
  const noe = await dit(`defi-membre-${NOE}`);
  expect(noe).toContain("Noé Petit");
  expect(noe).not.toMatch(/jour|sur|\d|refuge/i);
});
test("un défi reçu se prend ou se refuse", async () => {
  vue("defis", { defis: [defi({ mine: false, me: "invited", from: ami(0), members: [membre(moi, 0, { status: "invited" }), membre(ami(0), 1)] })] });
  await toucher("defi-oui-d1");
  await waitFor(() => expect(s.vers("titan_challenge_respond")).toEqual([{ p_id: "d1", p_action: "join" }]));
  await trouver("defi-versants");
});
test("lancer un défi de jours : cinq jours par semaine au plus, une à quatre semaines", async () => {
  vue("defis");
  await toucher("lancer-jours");
  await trouver("defi-nouveau-jours");
  expect(screen.queryByTestId("defi-jours-6")).toBeNull();
  expect(screen.queryByTestId("defi-duree-5")).toBeNull();
  await toucher("defi-jours-5");
  await toucher("defi-duree-4");
  await toucher("defi-envoyer");
  expect(s.vers("titan_defi_create_v1")).toHaveLength(0);
  await toucher(`defi-qui-${LINA}`);
  await toucher("defi-envoyer");
  await waitFor(() => expect(s.vers("titan_defi_create_v1")).toEqual([{ p: { format: "jours", weeks: 4, friends: [LINA], days: 5 } }]));
});
test("une épreuve se joue dans l'Aventure, et n'est proposée que si l'Aventure est là", async () => {
  vue("defis", { drapeaux: { "screens.atlas": true }, defis: [defi({ id: "d2", format: "epreuve", target: 0, trial: "renard", weeks: 1 })] });
  await toucher("defi-d2");
  await toucher("defi-jouer");
  await waitFor(() => expect(allers).toEqual([["Tabs", { screen: "Adventure", params: { defi: "d2", epreuve: "renard" } }]]));
  screen.unmount();
  vue("defis");
  await trouver("lancer-jours");
  expect(screen.queryByTestId("lancer-epreuve")).toBeNull();
});
test("un parcours commun : j'associe ma séance, et mon temps ne se montre que si je le demande", async () => {
  mockLogs.logs = mockLogs.active = [{ id: SEANCE, sport: "running", date: jour(-1), duration: 40, details: {} }];
  vue("defis", { defis: [defi({ id: "d3", format: "parcours", target: 0, sport: "running", distanceM: 8000, members: [membre(moi, 0), membre(ami(0), 0, { day: cle(-2) })] })] });
  expect((await dit("defi-d3")).replace(/\s+/g, " ")).toMatch(/Même parcours, ≈ 8 km/);
  await toucher("defi-d3");
  await toucher(`defi-seance-${SEANCE}`);
  await waitFor(() => expect(s.vers("titan_defi_result_v1")).toEqual([{ p_challenge: "d3", p: { log: SEANCE, showTime: false } }]));
});
test("un défi fini dit ce que j'ai fait, jamais ce qui manque", async () => {
  vue("defis", { defis: [defi({ ended: true, endsAt: jour(-1), members: [membre(moi, 4), membre(ami(0), 6)] })] });
  const ligne = await dit("defi-d1");
  expect(ligne).toMatch(/4 jours/);
  expect(ligne).not.toMatch(/manqu|perdu|échou|raté/i);
});
