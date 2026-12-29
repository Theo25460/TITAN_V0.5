/* R12 : comparer deux périodes, le bilan et les vues gardées, dans l'application. Le serveur est simulé (test-fixtures/analyses.ts) ; la lecture, la
   vérification et l'écran sont les vrais. Chaque état : attente, réponse, aucune séance, hors ligne, panne, accès refusé, abonnement terminé. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { join } from "path";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setLocaleForTests } from "../src/i18n";
import { CATALOGS } from "../src/i18n/messages";
import { shouldPersist } from "../src/data/queryClient";
import { COMPTE, remettre, serveur, vue } from "../test-fixtures/analyses";

const mockLogs = { active: [] as unknown[], coverage: null as unknown, isLoading: false, refetch: jest.fn() };
const mockMessage = jest.fn(), mockProfil = { data: { is_elite: true } as { is_elite: boolean } };
let mockVend = true;
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { access_token: "t", user: { id: jest.requireActual("../test-fixtures/analyses").COMPTE } } } }) },
  rpc: (nom: string, p: Record<string, unknown>) => ({ setHeader: async () => jest.requireActual("../test-fixtures/analyses").repondre(nom, p) }),
} }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/analyses").COMPTE, useAuth: () => ({ owner: "x", status: "signedIn" }) }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => mockLogs, useProfile: () => mockProfil }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), isOnline: () => jest.requireActual("../test-fixtures/analyses").serveur.enLigne }));
jest.mock("../src/lib/offreVisible", () => ({ offreVisible: (plus: boolean) => plus || mockVend }));
jest.mock("../src/ui/Message", () => ({ ...jest.requireActual("../src/ui/Message"), useMessage: () => mockMessage }));
const mockAller = jest.fn();
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockAller, setOptions: jest.fn(), addListener: () => () => undefined }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { AnalyseScreen } = require("../src/screens/progress/AnalyseScreen");
const { CompareScreen } = require("../src/screens/progress/CompareScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: mockAller, setOptions: jest.fn() };
let qc: QueryClient;
const montrer = (kind: "comparison" | "report" = "comparison", regle: { weeks?: number; sport?: string | null } = {}) => render(
  <QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><AnalyseScreen navigation={nav} route={{ key: "a", name: "Analyse", params: { kind, ...regle } }} /></SafeAreaProvider></QueryClientProvider>);
const lire = (n: unknown): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(lire).join(" ") : n && typeof n === "object" ? lire((n as { children?: unknown }).children) : "");
const dit = () => lire(screen.toJSON()).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "").replace(/\s+/g, " ");
const toucher = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const demandes = (nom: string) => serveur.appels.filter(([n]) => n === nom).map(([, p]) => p);

beforeEach(() => { remettre(); Object.assign(mockLogs, { active: [], coverage: null, isLoading: false }); mockVend = true; mockProfil.data = { is_elite: true }; mockAller.mockClear(); mockMessage.mockClear(); qc = new QueryClient({ defaultOptions: { queries: { networkMode: "offlineFirst" } } }); });
afterEach(() => { qc.clear(); setLocaleForTests("fr"); });

test("quatre semaines contre les quatre d'avant : la phrase, les nombres, l'écart, les semaines une à une", async () => {
  montrer();
  expect(screen.queryByTestId("analyse-comparaison")).toBeNull();
  await screen.findByTestId("analyse-comparaison");
  expect(demandes("titan_compare_periods")).toEqual([{ p_weeks: 4, p_sport: null, p_timezone: expect.any(String) }]);
  expect(dit()).toContain("8 séances, contre 6 avant");
  expect(dit()).toContain("23 nov. – 20 déc., puis 26 oct. – 22 nov.");
  expect(dit()).toMatch(/Séances \+2 8 avant 6/);
  expect(dit()).toMatch(/Temps \+2 h 7 h avant 5 h/);
  expect(dit()).toContain("Semaines entières : celle en cours ne compte pas.");
  expect(dit()).toContain("2 durées estimées");
  await toucher("analyse-detail");
  // Huit semaines, la plus récente en tête.
  expect(screen.getAllByTestId(/^analyse-semaine-\d+$/)).toHaveLength(8);
  expect(screen.getByTestId("analyse-semaine-4").props.accessibilityLabel).toMatch(/23 nov\., Séances 8/);
});

test("N10 : la comparaison montrée en exemple dans l'offre s'ouvre déjà réglée", async () => {
  montrer("comparison", { weeks: 12, sport: "running" });
  await screen.findByTestId("analyse-comparaison");
  expect(demandes("titan_compare_periods")).toEqual([{ p_weeks: 12, p_sport: "running", p_timezone: expect.any(String) }]);
});

test("26 semaines se choisissent : une nouvelle demande, jamais l'ancien nombre sous le nouveau réglage", async () => {
  montrer();
  await screen.findByTestId("analyse-comparaison");
  await toucher("analyse-semaines");
  await toucher("analyse-semaines-26");
  await waitFor(() => expect(demandes("titan_compare_periods").at(-1)).toMatchObject({ p_weeks: 26 }));
  await waitFor(() => expect(dit()).toContain("22 juin – 20 déc."));
});

test("les bilans : le mois, l'année, par sport, et chaque valeur dans sa feuille", async () => {
  montrer("report");
  await screen.findByTestId("analyse-bilan-lu");
  expect(demandes("titan_practice_report")).toEqual([{ p_period: "month", p_offset: 0, p_timezone: expect.any(String) }]);
  expect(dit()).toContain("3 séances en décembre");
  expect(dit()).toContain("Ton plus gros jour : mercredi 2, 1 h 50");
  expect(screen.getAllByTestId(/^analyse-sport-/).map((x) => x.props.testID)).toEqual(["analyse-sport-running", "analyse-sport-yoga"]);
  await toucher("analyse-detail");
  expect(screen.getByTestId("valeurs").props.accessibilityLabel).toBe("Temps de sport, jour par jour");
  await toucher("analyse-bilan");
  await toucher("analyse-bilan-year:1");
  await waitFor(() => expect(demandes("titan_practice_report").at(-1)).toMatchObject({ p_period: "year", p_offset: 1 }));
  await waitFor(() => expect(dit()).toContain("3 séances en 2025"));
  expect(dit()).toContain("Ton plus gros mois : février, 1 h 50");
});

test("aucune séance : une phrase, sans tableau de zéros", async () => {
  serveur.vide = true;
  montrer();
  await screen.findByTestId("analyse-comparaison");
  expect(dit()).toContain("Aucune séance sur ces deux périodes");
  expect(screen.queryByTestId("analyse-detail")).toBeNull();
  screen.unmount();
  montrer("report");
  await screen.findByTestId("analyse-bilan-vide");
  expect(dit()).toContain("Aucune séance en décembre");
});

test("hors ligne : rien n'est demandé, la phrase le dit, et « Réessayer » reprend une fois en ligne", async () => {
  serveur.enLigne = false;
  montrer("comparison", { weeks: 12 });
  await screen.findByTestId("analyse-panne");
  expect(dit()).toContain("Pas de réseau. Le calcul reprendra avec lui.");
  expect(serveur.appels).toEqual([]);
  serveur.enLigne = true;
  await toucher("analyse-reessayer");
  await screen.findByTestId("analyse-comparaison");
});

test("le réseau revient : le calcul reprend seul, comme la phrase le dit", async () => {
  serveur.enLigne = false;
  onlineManager.setOnline(false);
  montrer("comparison", { weeks: 12 });
  await screen.findByTestId("analyse-panne");
  serveur.enLigne = true;
  await act(async () => { onlineManager.setOnline(true); });
  await screen.findByTestId("analyse-comparaison");
});

test("une panne se réessaie, une réponse qui ne se tient pas n'est jamais montrée, une fonction absente ne propose pas de réessayer", async () => {
  serveur.panne = (nom) => (nom === "titan_compare_periods" ? { data: null, error: { message: "boom", code: "XX000" } } : null);
  montrer();
  await screen.findByTestId("analyse-panne");
  expect(dit()).toContain("Le calcul n’est pas arrivé.");
  serveur.panne = (nom) => (nom === "titan_compare_periods" ? { data: { version: 1, owner: "00000000-0000-4000-8000-000000000001", available: true, weeks: 4 }, error: null } : null);
  await toucher("analyse-reessayer");
  await waitFor(() => expect(demandes("titan_compare_periods")).toHaveLength(2));
  expect(screen.queryByTestId("analyse-comparaison")).toBeNull();
  serveur.panne = (nom) => (nom === "titan_compare_periods" ? { data: null, error: { message: "Could not find the function", code: "PGRST202" } } : null);
  await toucher("analyse-reessayer");
  await waitFor(() => expect(dit()).toContain("Cette analyse est indisponible pour le moment."));
  expect(screen.queryByTestId("analyse-reessayer")).toBeNull();
});

test("sans TITAN+ : le refus vient du serveur, une phrase et le chemin de l'offre ; un iPhone qui ne vend rien ne mène à aucun achat", async () => {
  serveur.plus = false;
  montrer("comparison", { weeks: 12 });
  await screen.findByTestId("analyse-refus");
  expect(dit()).toContain("TITAN+ compare 12 et 26 semaines. Sur 4 semaines, c’est gratuit.");
  expect(screen.queryByTestId("analyse-garder")).toBeNull();
  await toucher("analyse-plus");
  expect(mockAller).toHaveBeenCalledWith("TitanPlus");
  screen.unmount();
  mockVend = false;
  montrer("report");
  await screen.findByTestId("analyse-refus");
  expect(screen.queryByTestId("analyse-plus")).toBeNull();
});

test("l'abonnement finit : l'ancien résultat disparaît dès la relecture, les vues se lisent et se suppriment, aucune ne s'ouvre", async () => {
  serveur.vues = [vue(1, "comparison", { weeks: 12, sport: "running" }, "Ma course"), vue(2, "report", { period: "year", offset: 0 })];
  montrer("comparison", { weeks: 12 });
  await screen.findByTestId("analyse-comparaison");
  serveur.plus = false;
  await act(async () => { await qc.refetchQueries({ queryKey: ["analyses"] }); });
  await screen.findByTestId("analyse-refus");
  expect(screen.queryByTestId("analyse-comparaison")).toBeNull();
  await toucher("analyse-vues");
  expect(dit()).toContain("Tes vues restent ici. TITAN+ les ouvre de nouveau.");
  expect(screen.getByTestId(`vue-${serveur.vues[0]!.id}`).props.accessibilityRole).not.toBe("button");
  await toucher(`vue-options-${serveur.vues[0]!.id}`);
  expect(screen.queryByTestId("vue-renommer")).toBeNull();
  await toucher("vue-supprimer");
  expect(dit()).toContain("Supprimer « Ma course » ?");
  await toucher("vue-supprimer-oui");
  await waitFor(() => expect(serveur.vues.map((v) => v.name)).toEqual(["Vue 2"]));
  expect(mockMessage).toHaveBeenCalledWith({ text: "Vue supprimée." });
});

test("garder une vue, la retrouver, l'ouvrir ; un nom pris ou vide est dit sous le champ, le nom tapé reste", async () => {
  serveur.vues = [vue(1, "report", { period: "year", offset: 1 }, "Bilan 2025")];
  montrer();
  await toucherQuand("analyse-garder");
  expect(screen.getByTestId("vue-nom").props.value).toBe("4 semaines, tous les sports");
  fireEvent.changeText(screen.getByTestId("vue-nom"), "  ");
  await toucher("vue-nom-envoyer");
  expect(dit()).toContain("Il faut un nom, de 40 caractères au plus.");
  fireEvent.changeText(screen.getByTestId("vue-nom"), "bilan 2025");
  await toucher("vue-nom-envoyer");
  expect(dit()).toContain("Ce nom est déjà pris.");
  expect(screen.getByTestId("vue-nom").props.value).toBe("bilan 2025");
  fireEvent.changeText(screen.getByTestId("vue-nom"), "Le mois");
  await toucher("vue-nom-envoyer");
  await waitFor(() => expect(mockMessage).toHaveBeenCalledWith({ text: "Vue gardée." }));
  expect(serveur.vues.map((v) => [v.name, v.options])).toEqual([["Le mois", { weeks: 4, sport: null }], ["Bilan 2025", { period: "year", offset: 1 }]]);
  // Ce réglage est déjà gardé : le bouton s'efface.
  await waitFor(() => expect(screen.queryByTestId("analyse-garder")).toBeNull());
  await toucher("analyse-vues");
  await toucher(`vue-${serveur.vues[1]!.id}`);
  await waitFor(() => expect(dit()).toContain("3 séances en 2025"));
});

test("une réponse perdue : la même demande repart, la vue n'est pas en double ; la onzième est refusée ; hors ligne rien ne part", async () => {
  montrer();
  await toucherQuand("analyse-garder");
  serveur.panne = (nom) => (nom === "titan_mutate_analysis_view" ? "reseau" : null);
  await toucher("vue-nom-envoyer");
  expect(dit()).toContain("Pas de réponse. Réessaie : la vue ne sera pas en double.");
  serveur.panne = null;
  serveur.vues = Array.from({ length: 10 }, (_, k) => vue(k + 1, "report", { period: "month", offset: 0 }));
  await toucher("vue-nom-envoyer");
  expect(dit()).toContain("Dix vues au plus. Supprimes-en une pour garder celle-ci.");
  serveur.enLigne = false;
  await toucher("vue-nom-envoyer");
  expect(dit()).toContain("Pas de réseau. Réessaie une fois en ligne.");
  const envois = demandes("titan_mutate_analysis_view");
  expect(envois).toHaveLength(2);
  expect(envois[0]!.p_id).toMatch(/^[0-9a-f-]{36}$/);
  expect(envois[0]!.p_id).toBe(envois[1]!.p_id);
});

test("renommer une vue changée ailleurs : la liste à jour, rien d'écrasé", async () => {
  serveur.vues = [vue(1, "report", { period: "month", offset: 0 }, "Mois")];
  montrer();
  await toucherQuand("analyse-vues");
  serveur.vues = [{ ...serveur.vues[0]!, name: "Du site", revision: 2 }];
  await toucher(`vue-options-${serveur.vues[0]!.id}`);
  await toucher("vue-renommer");
  fireEvent.changeText(screen.getByTestId("vue-nom"), "Du téléphone");
  await toucher("vue-nom-envoyer");
  await waitFor(() => expect(mockMessage).toHaveBeenCalledWith({ text: "Cette vue a changé ailleurs. Voici la liste à jour." }));
  await waitFor(() => expect(dit()).toContain("Du site"));
  expect(serveur.vues[0]!.name).toBe("Du site");
});

/** Une séance le mercredi, n semaines avant celle en cours. */
const seance = (n: number, sport = "running", minutes = 60) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 2 - 7 * n); return { id: `${sport}${n}`, client_event_id: `${sport}${n}`, date: d.toISOString(), sport, val: 10, unit: "km", details: { duration: minutes } }; };
test("F38 : sans TITAN+, 4 semaines se comparent sur ce téléphone, sans rien demander ; 12 et 26 portent « TITAN+ » et mènent à l'offre, sans impasse", async () => {
  serveur.plus = false; mockProfil.data = { is_elite: false };
  mockLogs.active = [seance(0), seance(1), seance(2), seance(3, "yoga", 45), seance(5), seance(9)];
  montrer();
  await screen.findByTestId("analyse-comparaison");
  expect(demandes("titan_compare_periods")).toEqual([]);
  expect(dit()).toContain("3 séances, contre 1 avant");
  expect(screen.queryByTestId("analyse-garder")).toBeNull();
  await toucher("progres-sport");
  await toucher("progres-sport-running");
  expect(dit()).toContain("2 séances, contre 1 avant");
  await toucher("analyse-semaines");
  expect(["4", "12", "26"].map((n) => lire(screen.getByTestId(`analyse-semaines-${n}`)).includes("TITAN+"))).toEqual([false, true, true]);
  await toucher("analyse-semaines-12");
  await screen.findByTestId("analyse-refus");
  expect(screen.queryByTestId("analyse-panne")).toBeNull();
  expect(screen.getByTestId("analyse-plus")).toBeTruthy();
  await toucher("analyse-semaines");
  await toucher("analyse-semaines-4");
  expect(screen.getByTestId("analyse-comparaison")).toBeTruthy();
});
test("F38 : hors ligne, les 4 semaines d'un abonné viennent du téléphone ; un journal incomplet ne donne pas une comparaison fausse", async () => {
  serveur.enLigne = false;
  mockLogs.active = [seance(1), seance(5)];
  montrer();
  await screen.findByTestId("analyse-comparaison");
  expect(dit()).toContain("1 séance, contre 1 avant");
  screen.unmount(); qc.clear();
  serveur.enLigne = true; mockProfil.data = { is_elite: false };
  mockLogs.coverage = { complete: false, count: 1, total: 40, oldest: new Date(Date.now() - 20 * 86_400_000).toISOString(), newest: null, checkedAt: null };
  montrer();
  expect(screen.queryByTestId("analyse-comparaison")).toBeNull();
  expect(screen.getByTestId("coverage-partial")).toBeTruthy();
  expect(demandes("titan_compare_periods")).toEqual([]);
});
test("F38 : TITAN+ fini, ou un iPhone qui ne vend rien : les 4 semaines restent, sans nommer l'offre sur cet iPhone", async () => {
  serveur.plus = false;
  mockLogs.active = [seance(1), seance(5)];
  montrer();
  await screen.findByTestId("analyse-comparaison");
  expect(demandes("titan_compare_periods")).toHaveLength(1);
  expect(screen.queryByTestId("analyse-garder")).toBeNull();
  screen.unmount(); qc.clear();
  mockVend = false; mockProfil.data = { is_elite: false };
  montrer();
  await screen.findByTestId("analyse-comparaison");
  expect(screen.queryByTestId("analyse-semaines")).toBeNull();
  expect(dit()).not.toContain("TITAN+");
});

// F39 : le bilan a quitté Comparer pour Statistiques, comme sur le site ; ses règles sont tenues dans statistiques.test.tsx.
test("Comparer mène aux périodes, et le bilan n'y est plus", async () => {
  const comparer = () => render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><CompareScreen /></SafeAreaProvider></QueryClientProvider>);
  mockProfil.data = { is_elite: false };
  comparer();
  await toucher("comparer-periodes");
  expect(mockAller.mock.calls).toEqual([["Analyse", { kind: "comparison" }]]);
  screen.unmount();
  mockVend = false;
  comparer();
  // F38 : comparer 4 semaines est gratuit, sur un iPhone aussi. Rien n'y parle d'une offre qu'il ne vend pas.
  expect(screen.getByTestId("comparer-periodes")).toBeTruthy();
  expect(screen.queryByTestId("comparer-bilan")).toBeNull();
  expect(dit()).not.toContain("TITAN+");
  screen.unmount();
  mockProfil.data = { is_elite: true };
  comparer();
  expect(screen.getByTestId("comparer-periodes")).toBeTruthy();
  expect(screen.queryByTestId("comparer-bilan")).toBeNull();
});

test("rien n'est gardé sur le téléphone, et l'application ne nomme ni le site, ni un magasin, ni un prix", () => {
  expect(shouldPersist(["analyses", COMPTE, "vues"])).toBe(false);
  for (const langue of ["fr", "en", "de"] as const) {
    const mots = Object.entries(CATALOGS[langue]).filter(([k]) => /^(analyses|vuesGardees|routines)\./.test(k)).map(([, v]) => JSON.stringify(v)).join(" ");
    expect(mots).not.toMatch(/titan-app|Google|Play Store|App Store|Android|iPhone|€|\$/i);
  }
});

test("les phrases françaises sont celles du site", () => {
  require(join(__dirname, "../../js/textes/fr.js"));
  type Texte = string | { [cle: string]: Texte };
  const site = (globalThis as unknown as { TITAN_TEXTES: Record<string, Texte> }).TITAN_TEXTES, ecarts: string[] = [];
  let lues = 0;
  const comparer = (objet: Texte, chemin: string) => { for (const [cle, v] of Object.entries(objet)) {
    const natif = CATALOGS.fr[`${chemin}.${cle}`];
    if (typeof v !== "string") { if (!("un" in v)) comparer(v, `${chemin}.${cle}`); }
    else if (typeof natif === "string") { lues++; if (natif !== v) ecarts.push(`${chemin}.${cle} : ${natif} ≠ ${v}`); }
  } };
  for (const g of ["analyses", "vuesGardees"]) comparer(site[g]!, g);
  expect(ecarts).toEqual([]);
  expect(lues).toBeGreaterThan(40);
});

async function toucherQuand(id: string) { await screen.findByTestId(id); await toucher(id); }
