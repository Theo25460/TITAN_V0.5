/* N7 : l'écran du laboratoire dans l'application. Le serveur, le réseau et l'accord sont simulés ; les calculs, les phrases, la garde et la
   lecture des traces sont les vrais. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { TrainingLog } from "../src/core/types";
import { chargerLabo, clesLabo, oublierLabo } from "../src/data/laboratoire";
import messages from "../src/i18n/messages/laboratoire";

const mockCompte = { active: [] as TrainingLog[], plus: true, vend: true, enLigne: true, sante: true, schedule: {} as Record<string, unknown> };
const mockMessage = jest.fn(), mockPartage = jest.fn(async () => undefined), mockAccord = jest.fn(), mockAlerte = jest.fn();
const mockRetours = new Set<() => void>(), mockAccords = new Set<() => void>(), mockAppels: [string, Record<string, unknown>][] = [];
let mockServeur: Record<string, (p: Record<string, unknown>) => unknown> = {};
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), isOnline: () => mockCompte.enLigne, useOnline: () => mockCompte.enLigne, onReconnect: (f: () => void) => { mockRetours.add(f); return () => mockRetours.delete(f); } }));
jest.mock("../src/data/accords", () => ({ accords: { get: () => ({ owner: "a", healthAgreed: mockCompte.sante }), subscribe: (f: () => void) => { mockAccords.add(f); return () => mockAccords.delete(f); } }, useAccords: () => ({ healthAgreed: mockCompte.sante }) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a" }) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ active: mockCompte.active, logs: mockCompte.active, archived: [], data: {}, isLoading: false, isRefetching: false, isFetching: false, refetch: jest.fn() }),
  usePrefs: () => { const p = mockCompte as { prefs?: unknown }; return (p.prefs ??= { schedule: mockCompte.schedule, cadencePauses: [] }); }, useProfile: () => ({ data: { is_elite: mockCompte.plus } }),
}));
jest.mock("../src/data/modeles", () => ({ useModeles: () => null }));
jest.mock("../src/data/api", () => ({
  rpcMissing: (e: { code?: string }) => e?.code === "PGRST202",
  ownerRpc: async (_: string, nom: string, p: Record<string, unknown>) => {
    mockAppels.push([nom, p]);
    const f = mockServeur[nom];
    if (!f) throw Object.assign(new Error("absente"), { code: "PGRST202" });
    return JSON.parse(JSON.stringify((await f(p)) ?? null));
  },
}));
jest.mock("../src/components/CoverageNote", () => ({ CoverageNote: () => null }));
jest.mock("../src/components/Dialog", () => ({ ...jest.requireActual("../src/components/Dialog"), Alert: { alert: (...a: unknown[]) => mockAlerte(...a) } }));
jest.mock("../src/lib/offreVisible", () => ({ offreVisible: (plus: boolean) => plus || mockCompte.vend }));
jest.mock("../src/lib/askHealth", () => ({ askHealth: () => mockAccord() }));
jest.mock("../src/lib/exportFile", () => ({ shareFile: (...a: unknown[]) => mockPartage(...(a as [])) }));
jest.mock("../src/ui/Message", () => ({ ...jest.requireActual("../src/ui/Message"), useMessage: () => mockMessage }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useIsFocused: () => true }));
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { LaboratoireScreen } = require("../src/screens/progress/LaboratoireScreen");

const jour = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
/** Une course tous les trois jours et demi, un peu plus rapide chaque semaine, et une séance de force par semaine. */
const course = (k: number, d: Record<string, unknown> = {}) => ({ id: `ligne-c${k}`, client_event_id: `c${k}`, date: jour(2 + k * 3.5), sport: "running", val: 10, unit: "km", details: { timezone: "UTC", duration: 50 + k * 0.4, bio: { rpe: 4 + (k % 3) }, extras: {}, ...d } }) as unknown as TrainingLog;
const muscu = (k: number) => ({ id: `m${k}`, client_event_id: `m${k}`, date: jour(3 + k * 7), sport: "muscu_gym", val: 60, unit: "min", details: { timezone: "UTC", duration: 60, bio: { rpe: 6 }, extras: {} } }) as unknown as TrainingLog;
const TRACE = () => ({ v: 2, t0: Date.parse("2026-12-01T08:00:00Z"), segs: [Array.from({ length: 480 }, (_, i) => [4500000 + Math.round(((i * 15) / 111195) * 1e5), 500000, i * 5, 1000])], hr: Array.from({ length: 480 }, (_, i) => 130 + (i % 40)) });
const tracees = (ids: string[]) => Object.assign(mockServeur, { titan_routes_v1: () => ids.map((id) => ({ id: `r-${id}`, eventId: id, startedAt: jour(1) })), titan_route_get_v1: () => ({ track: TRACE() }) });

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), push: jest.fn(), popTo: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), setParams: jest.fn() };
const ecran = (params?: { sport?: string; analyse?: string }) => <SafeAreaProvider initialMetrics={metrics}><LaboratoireScreen navigation={nav} route={{ key: "l", name: "Laboratoire", params }} /></SafeAreaProvider>;
const montrer = async (params?: { sport?: string; analyse?: string }) => { await chargerLabo("a"); render(ecran(params)); await act(async () => {}); };
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const siteFr = require("../../js/textes/laboratoire.js").TEXTES as Record<string, unknown>;
const lire = (n: unknown): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(lire).join(" ") : n && typeof n === "object" ? lire((n as { children?: unknown }).children) : "");
const dit = () => lire(screen.toJSON()).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "").replace(/\s+/g, " ");
const toucher = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const titre = () => nav.setOptions.mock.calls.at(-1)![0].title;

beforeEach(async () => {
  Object.assign(mockCompte, { active: [...Array.from({ length: 24 }, (_, k) => course(k)), ...Array.from({ length: 10 }, (_, k) => muscu(k))], plus: true, vend: true, enLigne: true, sante: true, schedule: {}, prefs: undefined });
  mockServeur = {}; mockAppels.length = 0; mockRetours.clear(); jest.clearAllMocks();
  oublierLabo(); await AsyncStorage.clear();
});

test("l'accueil d'un sport : trois réponses, chacune sur son nombre de séances, puis toutes les analyses", async () => {
  await montrer();
  expect(titre()).toBe("Laboratoire");
  expect(screen.getAllByTestId(/^labo-premiere-/)).toHaveLength(1);
  expect(screen.getAllByTestId(/^labo-autre-/)).toHaveLength(2);
  expect(screen.getByTestId("labo-base")).toHaveTextContent(/Sur \d+.(séance|semaine|sortie)/);
  // Le sport le plus pratiqué, et les analyses qui lui parlent : pas de force en course.
  expect(screen.getByTestId("progres-sport")).toHaveTextContent(/Course/);
  expect(screen.queryByTestId("labo-analyse-force")).toBeNull();
  await toucher("labo-analyse-charge");
  expect(nav.push).toHaveBeenCalledWith("Laboratoire", { sport: "running", analyse: "charge" });
  await toucher("progres-sport");
  await toucher("progres-sport-muscu_gym");
  expect(screen.getByTestId("labo-analyse-force")).toBeTruthy();
  expect(screen.queryByTestId("labo-analyse-pente")).toBeNull();
});

test("la période d'un sport est gardée pour ce sport seulement", async () => {
  await montrer({ sport: "running" });
  await toucher("labo-periode");
  await toucher("labo-periode-52");
  await waitFor(async () => expect((await chargerLabo("a")).d.sports.running!.semaines).toBe(52));
  expect((await chargerLabo("a")).d.sports.muscu_gym).toBeUndefined();
  expect(screen.getByTestId("labo-periode")).toHaveTextContent("Un an");
});

test("ranger : monter une analyse la fait passer devant, et l'ordre reste", async () => {
  await montrer({ sport: "running" });
  await toucher("labo-ranger");
  const ordre = () => screen.getAllByTestId("labo-rang").map((x) => lire(x.props.children) || x.props.children);
  expect(ordre().length).toBeGreaterThan(3);
  const avant = (await chargerLabo("a")).d.sports.running;
  expect(avant).toBeUndefined();
  await toucher("labo-monter-charge");
  await waitFor(async () => expect((await chargerLabo("a")).d.sports.running!.ordre).toContain("charge"));
  expect(JSON.parse((await AsyncStorage.getItem(clesLabo.copie("a")))!).d.sports.running.ordre).toContain("charge");
});

test("la page d'une analyse : ses valeurs, ses séances exactes, et « Mettre en premier »", async () => {
  await montrer({ sport: "running", analyse: "charge" });
  expect(titre()).toMatch(/[Cc]harge/);
  expect(screen.getByTestId("labo-prudence")).toBeTruthy();
  await toucher("labo-valeurs");
  expect(screen.getByTestId("valeurs")).toBeTruthy();
  await toucher("labo-seances");
  const [ou, params] = nav.navigate.mock.calls.at(-1)!;
  expect(ou).toBe("Journal");
  expect(params.seances.length).toBeGreaterThan(5);
  await toucher("labo-premier");
  expect((await chargerLabo("a")).d.sports.running!.ordre[0]).toBe("charge");
  expect(mockMessage).toHaveBeenCalledWith({ text: expect.stringMatching(/passe en premier/) });
  expect(screen.queryByTestId("labo-premier")).toBeNull();
});

test("une analyse d'un autre sport le dit, sans inventer de réponse", async () => {
  await montrer({ sport: "running", analyse: "force" });
  expect(screen.getByTestId("labo-pas-ici")).toHaveTextContent(/n’existe pas dans ce sport/);
  await toucher("labo-retour");
  expect(nav.popTo).toHaveBeenCalledWith("Laboratoire", { sport: "running" });
});

test("sans TITAN+ : l'analyse fermée dit ce qu'elle regarde, sans rien calculer ; l'offre est à un toucher", async () => {
  mockCompte.plus = false;
  await montrer({ sport: "running" });
  expect(screen.getByTestId("labo-analyse-pente")).toHaveTextContent(/TITAN\+/);
  expect(screen.getByTestId("labo-analyse-rythme")).not.toHaveTextContent(/TITAN\+/);
  await toucher("labo-bilan-ouvrir");
  await toucher("labo-bilan-plus");
  expect(nav.navigate).toHaveBeenLastCalledWith("TitanPlus");
  screen.unmount();
  await montrer({ sport: "running", analyse: "pente" });
  expect(screen.getByTestId("labo-offre")).toHaveTextContent(/Tes séances restent les tiennes/);
  expect(screen.queryByTestId("labo-chiffre")).toBeNull();
  // Le seul dessin est un exemple : marqué dans son cadre, inventé, et lu d'un bloc par un lecteur d'écran.
  const exemple = screen.getByTestId("labo-exemple");
  expect(exemple).toHaveTextContent(/^ExempleDes séances inventées, pas les tiennes\./);
  expect(exemple.props).toMatchObject({ accessible: true, accessibilityRole: "image", accessibilityLabel: "Exemple. Des séances inventées, pas les tiennes.", pointerEvents: "none" });
  await toucher("labo-plus");
  expect(nav.navigate).toHaveBeenLastCalledWith("TitanPlus");
  expect(mockAppels.filter(([n]) => n === "titan_routes_v1")).toEqual([]);
});

test("N10 : sans TITAN+, une seule analyse s'essaie un jour sur ses vraies séances ; ensuite l'offre revient", async () => {
  mockCompte.plus = false;
  tracees(mockCompte.active.filter((l) => l.sport === "running").slice(0, 4).map((l) => l.client_event_id!));
  const garde = async () => JSON.parse((await AsyncStorage.getItem("titan.lab-trial.v1:a")) ?? "null");
  await montrer({ sport: "running", analyse: "cycle" });
  expect(screen.getByTestId("labo-offre")).toHaveTextContent(/Un jour, pour une seule analyse\. Sans paiement\./);
  expect(await garde()).toBeNull();
  // Une analyse sans réponse ne prend pas l'essai : une autre peut encore être choisie.
  await toucher("labo-essayer");
  expect(screen.queryByTestId("labo-offre")).toBeNull();
  expect(screen.getByTestId("labo-essai")).toHaveTextContent(/L’essai commence avec le premier résultat\./);
  expect(await garde()).toEqual({ id: "cycle", a: null });
  screen.unmount();
  await montrer({ sport: "running", analyse: "efforts" });
  expect(mockAppels.filter(([n]) => n === "titan_routes_v1")).toEqual([]);
  await toucher("labo-essayer");
  await waitFor(() => expect(screen.getByTestId("labo-essai")).toHaveTextContent(/^Essai ouvert jusqu’au \d/));
  expect((await garde()).id).toBe("efforts");
  expect(screen.queryByTestId("labo-comparer")).toBeNull();
  screen.unmount();
  await montrer({ sport: "running", analyse: "pente" });
  expect(screen.getByTestId("labo-offre")).toBeTruthy();
  expect(screen.queryByTestId("labo-essayer")).toBeNull();
  screen.unmount();
  await AsyncStorage.setItem("titan.lab-trial.v1:a", JSON.stringify({ id: "efforts", a: Date.now() - 25 * 3_600_000 }));
  await montrer({ sport: "running", analyse: "efforts" });
  expect(screen.getByTestId("labo-offre")).toBeTruthy();
  expect(screen.queryByTestId("labo-essayer")).toBeNull();
});

test("chaque analyse fermée, et composer, a son exemple ; aucune ne lit une sortie", async () => {
  mockCompte.plus = false;
  for (const [sport, analyse] of [["running", "coeur"], ["running", "efforts"], ["running", "pente"], ["running", "cycle"], ["running", "jours"], ["tous", "sommeil"], ["muscu_gym", "muscles"], ["running", "composer"]] as const) {
    await montrer({ sport, analyse });
    expect(screen.getAllByTestId("labo-exemple")).toHaveLength(1);
    expect(screen.queryByTestId("labo-chiffre")).toBeNull();
    expect(screen.queryByTestId("labo-base")).toBeNull();
    screen.unmount();
  }
  expect(mockAppels.filter(([n]) => n === "titan_routes_v1")).toEqual([]);
});

test("un iPhone qui ne vend rien ne montre que ce qui s'ouvre", async () => {
  Object.assign(mockCompte, { plus: false, vend: false });
  await montrer({ sport: "running" });
  expect(dit()).not.toMatch(/TITAN\+/);
  expect(screen.queryByTestId("labo-analyse-pente")).toBeNull();
  expect(screen.queryByTestId("labo-composer")).toBeNull();
  expect(screen.queryByTestId("labo-bilan-ouvrir")).toBeNull();
  await toucher("labo-ranger");
  expect(dit()).not.toMatch(/TITAN\+/);
  screen.unmount();
  await montrer({ sport: "running", analyse: "coeur" });
  expect(screen.queryByTestId("labo-essayer")).toBeNull();
  screen.unmount();
  await montrer({ sport: "running", analyse: "charge" });
  expect(screen.queryByTestId("labo-comparer-plus")).toBeNull();
});

test("le cœur sans accord : ce qui manque est dit, et l'accord se demande ici ; aucune trace n'est lue avant", async () => {
  mockCompte.sante = false;
  tracees(["c0", "c1"]);
  await montrer({ sport: "running", analyse: "coeur" });
  expect(mockAppels.filter(([n]) => n === "titan_routes_v1")).toEqual([]);
  await toucher("labo-accord");
  expect(mockAccord).toHaveBeenCalledTimes(1);
});

test("peu de sorties se lisent toutes seules ; davantage attendent un toucher, et s'arrêtent", async () => {
  tracees(["c0", "c1", "c2"]);
  await montrer({ sport: "running", analyse: "efforts" });
  await waitFor(() => expect(mockAppels.filter(([n]) => n === "titan_route_get_v1")).toHaveLength(3));
  screen.unmount();
  oublierLabo(); await AsyncStorage.clear(); mockAppels.length = 0;
  const ids = Array.from({ length: 8 }, (_, k) => `c${k}`);
  tracees(ids);
  await montrer({ sport: "running", analyse: "efforts" });
  expect(await screen.findByTestId("labo-lire")).toHaveTextContent(/Lire 8 sorties/);
  expect(mockAppels.filter(([n]) => n === "titan_route_get_v1")).toHaveLength(0);
  let suivante: (() => void) | null = null;
  mockServeur.titan_route_get_v1 = () => new Promise((ok) => { suivante = () => ok({ track: TRACE() }); });
  await toucher("labo-lire");
  expect(await screen.findByTestId("labo-lecture")).toHaveTextContent(/0 sur 8/);
  await act(async () => { suivante!(); });
  await waitFor(() => expect(screen.getByTestId("labo-lecture")).toHaveTextContent(/1 sur 8/));
  await act(async () => { fireEvent.press(screen.getByTestId("labo-arreter")); suivante!(); });
  expect(await screen.findByTestId("labo-lire")).toHaveTextContent(/Lire 7 sorties/);
});

test("sans réseau, la lecture le dit et reprend toute seule quand il revient", async () => {
  mockCompte.enLigne = false;
  tracees(["c0", "c1"]);
  await montrer({ sport: "running", analyse: "efforts" });
  expect(await screen.findByTestId("labo-lecture-ratee")).toHaveTextContent(/Pas de réseau/);
  mockCompte.enLigne = true;
  await act(async () => { mockRetours.forEach((f) => f()); });
  await waitFor(() => expect(mockAppels.filter(([n]) => n === "titan_route_get_v1")).toHaveLength(2));
  await waitFor(() => expect(screen.queryByTestId("labo-lecture-ratee")).toBeNull());
});

test("une lecture commencée puis coupée reprend sans être redemandée ; ce qui n'a pas pu être lu n'est pas passé sous silence", async () => {
  const ids = Array.from({ length: 8 }, (_, k) => `c${k}`);
  tracees(ids);
  let n = 0;
  mockServeur.titan_route_get_v1 = () => { if (++n > 2) throw new Error("503"); return { track: TRACE() }; };
  await montrer({ sport: "running", analyse: "efforts" });
  await act(async () => { fireEvent.press(await screen.findByTestId("labo-lire")); });
  expect(await screen.findByTestId("labo-lecture-ratee")).toHaveTextContent(/n’ont pas pu être lues/);
  mockServeur.titan_route_get_v1 = () => ({ track: TRACE() });
  await act(async () => { mockRetours.forEach((f) => f()); });
  await waitFor(() => expect(screen.queryByTestId("labo-lecture-ratee")).toBeNull());
  await waitFor(() => expect(screen.queryByTestId("labo-lecture")).toBeNull());
  expect(screen.queryByTestId("labo-lire")).toBeNull();
  expect(Object.keys((await chargerLabo("a")).resumes)).toHaveLength(8);
  // Un seul échec au milieu : les autres sont gardées, et l'écran le dit.
  screen.unmount(); oublierLabo(); await AsyncStorage.clear(); n = 0;
  tracees(ids.slice(0, 4));
  mockServeur.titan_route_get_v1 = () => { if (++n === 2) throw new Error("503"); return { track: TRACE() }; };
  await montrer({ sport: "running", analyse: "efforts" });
  expect(await screen.findByTestId("labo-lecture-ratee")).toHaveTextContent(/n’ont pas pu être lues/);
  await toucher("labo-relire");
  await waitFor(() => expect(screen.queryByTestId("labo-lecture-ratee")).toBeNull());
  expect(Object.keys((await chargerLabo("a")).resumes)).toHaveLength(4);
});

test("composer : un croisement qui ne dirait rien est refusé avec sa raison ; une analyse gardée se retrouve, se renomme et se supprime", async () => {
  await montrer({ sport: "running", analyse: "composer" });
  expect(titre()).toBe("Composer une analyse");
  await toucher("labo-choix-x");
  await toucher("labo-choix-x-charge"); // la charge contient déjà la durée
  expect(screen.getByTestId("labo-reponse-refus")).toBeTruthy();
  expect(screen.queryByTestId("labo-garder")).toBeNull();
  await toucher("labo-choix-y");
  await toucher("labo-choix-y-distance");
  await toucher("labo-garder");
  fireEvent.changeText(screen.getByTestId("labo-nom"), "  ");
  await toucher("labo-nom-envoyer");
  expect(dit()).toMatch(/Il faut un nom/);
  fireEvent.changeText(screen.getByTestId("labo-nom"), "Long et dur");
  await toucher("labo-nom-envoyer");
  const { d } = await chargerLabo("a"), id = d.compositions[0]!.id;
  expect(d.compositions[0]).toMatchObject({ nom: "Long et dur", def: { x: "charge", y: "distance", filtres: { sport: "running" } } });
  expect(nav.setParams).toHaveBeenCalledWith({ analyse: id });
  screen.unmount();
  await montrer({ sport: "running", analyse: id });
  expect(titre()).toBe("Long et dur");
  expect(screen.queryByTestId("labo-garder")).toBeNull(); // rien n'a changé
  await toucher("labo-supprimer");
  const boutons = mockAlerte.mock.calls[0]![2] as { style?: string; onPress?: () => Promise<void> }[];
  await act(async () => { await boutons.find((b) => b.style === "destructive")!.onPress!(); });
  expect((await chargerLabo("a")).d.compositions).toEqual([]);
  expect(nav.goBack).toHaveBeenCalled();
});

test("une analyse gardée puis supprimée ailleurs n'existe plus, et le dit", async () => {
  await montrer({ analyse: "00000000-0000-4000-8000-0000000000aa" });
  expect(screen.getByTestId("labo-inconnue")).toBeTruthy();
});

test("le bilan : une période, une question, un mot, puis un PDF partagé ; le suivant s'ouvre sur la même question", async () => {
  await montrer({ sport: "running" });
  await toucher("labo-bilan-ouvrir");
  expect(dit()).toMatch(/Du 1er au \d+ /);
  await toucher("labo-bilan-question");
  await toucher("labo-question-rythme");
  fireEvent.changeText(screen.getByTestId("labo-mot"), "Un bon mois.");
  await toucher("labo-bilan-creer");
  await waitFor(() => expect(mockPartage).toHaveBeenCalledTimes(1));
  const [nom, octets, type] = mockPartage.mock.calls[0] as unknown as [string, Uint8Array, string];
  expect(nom).toMatch(/^[\w.-]+\.pdf$/);
  expect(type).toBe("application/pdf");
  expect(String.fromCharCode(...octets.slice(0, 5))).toBe("%PDF-");
  await waitFor(async () => expect((await chargerLabo("a")).d.bilan).toMatchObject({ question: "rythme", sport: "running", commentaire: "Un bon mois." }));
  await toucher("labo-bilan-ouvrir");
  expect(screen.getByTestId("labo-mot").props.value).toBe("Un bon mois.");
  expect(screen.getByTestId("labo-bilan-question")).toHaveTextContent(new RegExp("rythme|régul", "i"));
});

test("un mois sans séance ne fait pas de PDF, et un partage impossible se dit", async () => {
  mockCompte.active = [course(20), course(21), course(22)]; // rien depuis dix semaines
  await montrer({ sport: "running" });
  await toucher("labo-bilan-ouvrir");
  await toucher("labo-bilan-creer");
  expect(screen.getByTestId("labo-bilan-refus")).toBeTruthy();
  expect(mockPartage).not.toHaveBeenCalled();
  screen.unmount();
  mockCompte.active = [course(0), course(1)];
  mockPartage.mockRejectedValueOnce(new Error("sans partage"));
  await montrer({ sport: "running" });
  await toucher("labo-bilan-ouvrir");
  await toucher("labo-bilan-creer");
  expect(await screen.findByTestId("labo-bilan-refus")).toBeTruthy();
  expect((await chargerLabo("a")).d.bilan).toBeNull();
});

test("aucune séance : une phrase et un bouton", async () => {
  mockCompte.active = [];
  await montrer();
  await toucher("labo-noter");
  expect(nav.navigate).toHaveBeenCalledWith("NewSession");
});

test("les phrases françaises de l'application sont celles du site, mot pour mot", () => {
  const dit = messages.fr as Record<string, string | { one: string; other: string }>, vues = new Set<string>(), PROPRES = ["laboratoire.aucuneMesure", "laboratoire.sortiesEfforts"], SITE = ["onglet", "autres", "sports", "graphiques.caseVaut"];
  const suivre = (o: Record<string, unknown>, chemin = "") => {
    for (const [k, v] of Object.entries(o)) {
      const cle = chemin ? `${chemin}.${k}` : k, x = v as { un?: string; plusieurs?: string };
      if (SITE.includes(cle)) continue;
      if (typeof v === "string") expect([cle, dit[`laboratoire.${cle}`]]).toEqual([cle, v]);
      else if (x.un !== undefined && x.plusieurs !== undefined) expect([cle, dit[`laboratoire.${cle}`]]).toEqual([cle, { one: x.un, other: x.plusieurs }]);
      else { suivre(v as Record<string, unknown>, cle); continue; }
      vues.add(`laboratoire.${cle}`);
    }
  };
  suivre(siteFr);
  expect(Object.keys(dit).filter((k) => !vues.has(k)).sort()).toEqual(PROPRES.sort());
});
