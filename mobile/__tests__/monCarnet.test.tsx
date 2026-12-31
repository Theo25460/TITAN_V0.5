/* F21 — le Carnet scellé dans l'application : ce que dit l'écran avant d'écrire, le sceau relu sur le téléphone avant d'être annoncé, le même
   carnet sans sceau quand il le faut, et le réimport. Les règles viennent des modules partagés avec le site ; la clé est jetable, faite ici. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Migration } from "../src/core";
import { Carnet, CarnetCles, nacl } from "../src/core/carnet";
import { setLocaleForTests } from "../src/i18n";

const OWNER = "owner-a", MARQUE = "5e1c0a9b7d2f4836a1b2c3d4e5f60718", AUTRE = "00112233445566778899aabbccddeeff";
const mockEtat = { online: true, flag: true, health: false, owner: OWNER, logs: [] as unknown[], archived: [] as unknown[] };
const mockShare = jest.fn(async (..._a: unknown[]): Promise<void> => undefined), mockOpen = jest.fn(async (..._a: unknown[]) => true), mockNavigate = jest.fn();
const mockApi = { siteFunction: jest.fn(), exportOwnData: jest.fn(), carnetMark: jest.fn(), importCall: jest.fn(), importBatches: jest.fn(async () => []), importBatchOpen: jest.fn(), importBatchRows: jest.fn(), importBatchReport: jest.fn(), assertOwner: jest.fn(async () => ({})) };
jest.mock("../src/data/api", () => ({ ...Object.fromEntries(Object.keys(mockApi).map((k) => [k, (...a: unknown[]) => (mockApi as Record<string, jest.Mock>)[k](...a)])) }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("expo-crypto", () => ({ CryptoDigestAlgorithm: { SHA512: "SHA-512" }, digestStringAsync: async (_: string, text: string) => jest.requireActual<typeof import("node:crypto")>("node:crypto").createHash("sha512").update(text, "utf8").digest("hex") }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockEtat.owner, useAuth: () => ({ owner: mockEtat.owner }) }));
jest.mock("../src/data/accords", () => ({ useAccords: () => ({ healthAgreed: mockEtat.health, canNote: mockEtat.health, healthRight: "yes" }) }));
jest.mock("../src/data/flags", () => ({ useServerFlag: () => mockEtat.flag }));
jest.mock("../src/data/hooks", () => ({ keys: { logs: (o: string) => ["logs", o] }, useLogs: () => ({ logs: mockEtat.logs, archived: mockEtat.archived, coverage: { complete: true } }), useProfile: () => ({ data: { username: "Alix", level: 12, xp: 5400 } }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockEtat.online, isOnline: () => mockEtat.online }));
jest.mock("../src/lib/exportFile", () => ({ ...jest.requireActual("../src/lib/exportFile"), shareTextFile: (...a: unknown[]) => mockShare(...a) }));
const mockFile = { text: "", size: 0 };
jest.mock("expo-document-picker", () => ({ getDocumentAsync: async () => ({ canceled: false, assets: [{ uri: "file:///carnet.json", name: "carnet.json", size: mockFile.size || mockFile.text.length }] }) }));
jest.mock("expo-file-system/legacy", () => ({ EncodingType: { Base64: "base64", UTF8: "utf8" }, readAsStringAsync: async (_: string, o?: { length?: number }) => (o?.length ? Buffer.from(mockFile.text.slice(0, o.length)).toString("base64") : mockFile.text) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { Linking } = require("react-native");
const { MonCarnetScreen } = require("../src/screens/settings/MonCarnetScreen");
const { DataExportScreen } = require("../src/screens/settings/DataExportScreen");
const { HistoryImportScreen } = require("../src/screens/settings/HistoryImportScreen");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
/* eslint-enable @typescript-eslint/no-require-imports */

const DAY = 864e5, ilYa = (days: number) => new Date(Math.floor((Date.now() - days * DAY) / 60000) * 60000).toISOString();
const seance = (n: number, days: number, more: object = {}) => ({ id: `${n}`, client_event_id: `a000000${n}-0000-4000-8000-000000000001`, user_id: OWNER, sport: "running", val: 10.2, unit: "km", xp: 120, status: "valid", date: ilYa(days), created_at: ilYa(days),
  details: { duration: 52, note: `Note ${n}`, bio: { rpe: 6 }, extras: { avg_hr: 148, cadence: 172 }, timezone: "Europe/Paris" }, ...more });
const compte = (logs: unknown[]) => ({ userId: OWNER, profile: { username: "Alix", email: "PRIVE", level: 12, xp: 5400 }, trainingLogs: logs, trainingRevisions: [], friendships: [{ username: "AUTRUI" }], messages: [{ content: "AUTRUI" }] });

const { publicKey, privateKey } = generateKeyPairSync("ed25519"), brute = publicKey.export({ format: "der", type: "spki" }).subarray(-32), KEY = { id: createHash("sha256").update(brute).digest("hex").slice(0, 16), publique: brute.toString("base64url") };
const sceller = (Carnet as unknown as { sceller(c: unknown, o: object): Promise<Record<string, unknown>> }).sceller;
/** What the function of the website answers, with the key made for this run. */
const scelle = (logs: unknown[], { marque = MARQUE as string | null, sante = true } = {}) =>
  sceller(Carnet.composer(compte(logs), { noms: Carnet.nomsDe({ t: null }), sante }), { cle: KEY.id, compte: marque, nacl, signer: (m: Uint8Array) => sign(null, m, privateKey).toString("base64url") });
const montrer = (node: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider>{node}</ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
const presser = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const partage = (i = 0) => { const [name, text, mime] = mockShare.mock.calls[i] as [string, string, string]; return { name, text, mime, file: Carnet.lire(text) }; };

beforeEach(() => {
  jest.clearAllMocks();
  setLocaleForTests("fr", "fr-FR");
  Object.assign(mockEtat, { online: true, flag: true, health: false, owner: OWNER, logs: [seance(1, 60), seance(2, 5)], archived: [] });
  Object.assign(mockFile, { text: "", size: 0 });
  mockApi.importBatches.mockResolvedValue([]);
  mockApi.exportOwnData.mockResolvedValue(compte([seance(1, 60), seance(2, 5)]));
  mockApi.carnetMark.mockResolvedValue(MARQUE);
  jest.spyOn(Linking, "openURL").mockImplementation((...a: unknown[]) => mockOpen(...a));
  CarnetCles.length = 0;
  CarnetCles.push(KEY);
});
afterEach(() => { CarnetCles.length = 0; });

test("la rangée « Mon carnet » n'existe que si le drapeau est ouvert", async () => {
  mockEtat.flag = false;
  const { unmount } = montrer(<DataExportScreen />);
  expect(screen.queryByTestId("account-carnet")).toBeNull();
  expect(screen.getByTestId("account-export-csv")).toBeTruthy();
  unmount();
  mockEtat.flag = true;
  montrer(<DataExportScreen />);
  await presser("account-carnet");
  expect(mockNavigate).toHaveBeenCalledWith("MonCarnet");
});

// F39 (changé exprès) : ce que contient le fichier se lit toujours avant de l'écrire, à un toucher ; l'avertissement sur les notes reste visible sans rien ouvrir.
test("l'écran dit ce que contient le fichier avant de l'écrire, puis partage un carnet scellé et relu ici", async () => {
  mockApi.siteFunction.mockResolvedValue({ status: 200, body: await scelle([seance(1, 60), seance(2, 5)], { sante: false }) });
  montrer(<MonCarnetScreen />);
  expect(screen.getByText("Une note peut nommer un lieu ou une personne. Relis tes notes avant de partager ton carnet.")).toBeTruthy();
  expect(screen.queryByTestId("carnet-dedans")).toBeNull();
  await presser("carnet-plus");
  for (const dit of ["Tes notes, telles que tu les as écrites.", "Il ne contient aucun tracé GPS. Il ne dit rien de tes amis, ton coach ou tes messages.", "TITAN scelle ton carnet. Le sceau prouve qu’il vient de TITAN et n’a pas changé. Il ne prouve pas qu’une séance a eu lieu."]) expect(screen.getByText(dit)).toBeTruthy();
  expect(mockShare).not.toHaveBeenCalled();
  await presser("carnet-enregistrer");
  await screen.findByText("Ton carnet est prêt et scellé");
  expect(mockApi.siteFunction.mock.calls[0].slice(0, 3)).toEqual([OWNER, "carnet-sceau", { sante: false }]);
  const { name, mime, file } = partage();
  expect([/^carnet-titan-\d{4}-\d{2}-\d{2}\.json$/.test(name), mime]).toEqual([true, "application/json"]);
  expect((await Carnet.verifier(file, { nacl, cles: [KEY], hacher: null })).etat).toBe("scelle");
  expect(screen.getByText("2 séances")).toBeTruthy();
  expect(screen.getByTestId("carnet-cachet", { includeHiddenElements: true })).toBeTruthy();
  // La feuille de partage a pu être refermée : le même fichier repart, sans redemander un sceau.
  await presser("carnet-encore");
  expect(mockShare).toHaveBeenCalledTimes(2);
  expect(mockShare.mock.calls[1]![1]).toBe(mockShare.mock.calls[0]![1]);
  expect(mockApi.siteFunction).toHaveBeenCalledTimes(1);
});

test("un sceau que le téléphone ne reconnaît pas n'est ni annoncé ni partagé ; la personne choisit la suite", async () => {
  const faux = await scelle([seance(1, 60)]) as { contenu: { seances: { valeur: number }[] } };
  faux.contenu.seances[0]!.valeur = 42;
  mockApi.siteFunction.mockResolvedValue({ status: 200, body: faux });
  montrer(<MonCarnetScreen />);
  await presser("carnet-enregistrer");
  await screen.findByText("TITAN n’a pas pu sceller ton carnet. Réessaie, ou enregistre-le sans sceau.");
  expect(mockShare).not.toHaveBeenCalled();
  await presser("carnet-sans");
  await screen.findByText("Ton carnet est prêt, sans sceau");
  expect(partage().file.sceau).toBeNull();
  expect(screen.queryByTestId("carnet-cachet", { includeHiddenElements: true })).toBeNull();
});

test("un carnet trop gros pour être scellé a sa phrase ; une fonction fermée aussi", async () => {
  mockApi.siteFunction.mockResolvedValue({ status: 413, body: { ok: false, code: "TROP_GROS" } });
  montrer(<MonCarnetScreen />);
  await presser("carnet-enregistrer");
  await screen.findByText("Ton carnet est trop gros pour être scellé. Tu peux l’enregistrer sans sceau.");
  mockApi.siteFunction.mockResolvedValue({ status: 404, body: null });
  await presser("carnet-enregistrer");
  await screen.findByText("TITAN n’a pas pu sceller ton carnet. Réessaie, ou enregistre-le sans sceau.");
});

test("sans clé : le carnet s'écrit depuis le compte, sans sceau, et l'écran le dit avant", async () => {
  CarnetCles.length = 0;
  montrer(<MonCarnetScreen />);
  expect(screen.getByText("TITAN ne scelle pas encore les carnets. Le tien se lira normalement, sans sceau.")).toBeTruthy();
  await presser("carnet-enregistrer");
  await screen.findByText("Ton carnet est prêt, sans sceau");
  expect(mockApi.siteFunction).not.toHaveBeenCalled();
  const { text, file } = partage();
  expect(/AUTRUI|PRIVE|OWNER|owner-a/.test(text)).toBe(false);
  expect(file.contenu).toMatchObject({ source: "compte", sante: "sans" });
  expect(Carnet.seancesDe(file).map((s) => s.details?.extras)).toEqual([{ cadence: 172 }, { cadence: 172 }]);
});

test("en avion : les séances du téléphone, archives comprises, sans une séance refusée ; la santé seulement si elle est cochée", async () => {
  Object.assign(mockEtat, { online: false, logs: [seance(1, 60), seance(2, 5, { syncStatus: "pending" }), seance(3, 4, { syncStatus: "error" })], archived: [seance(4, 90, { archived_at: ilYa(80) })] });
  montrer(<MonCarnetScreen />);
  expect(screen.getByText("Sans connexion, ton carnet ne sera pas scellé. Il se lira normalement.")).toBeTruthy();
  expect(screen.getByText("Il contiendra seulement les séances gardées sur ce téléphone.")).toBeTruthy();
  await presser("carnet-sante");
  await presser("carnet-enregistrer");
  await screen.findByText("Il contient seulement les séances de ce téléphone.");
  expect([mockApi.siteFunction.mock.calls.length, mockApi.exportOwnData.mock.calls.length]).toEqual([0, 0]);
  const { file } = partage(), lues = Carnet.seancesDe(file);
  expect(file.contenu.source).toBe("appareil");
  expect(lues.map((s) => [String(s.ref).slice(0, 8), s.archivee ? "archivée" : "", s.details?.extras?.avg_hr])).toEqual([["a0000004", "archivée", 148], ["a0000001", "", 148], ["a0000002", "", 148]]);
});

test("un carnet qui arrive après un changement de compte n'est ni montré ni partagé", async () => {
  let rendre: (v: unknown) => void = () => {};
  mockApi.siteFunction.mockReturnValue(new Promise((ok) => { rendre = ok; }));
  const { unmount } = montrer(<MonCarnetScreen />);
  await presser("carnet-enregistrer");
  unmount();
  await act(async () => { rendre({ status: 200, body: await scelle([seance(1, 60)]) }); });
  await new Promise((r) => setImmediate(r));
  expect(mockShare).not.toHaveBeenCalled();
});

test("la page de lecture : ouverte dans le navigateur, ou gardée en un fichier ; une page qui n'est pas la bonne n'est pas donnée", async () => {
  const page = "<!doctype html><script>/* TitanCarnetScelle */</script>", avant = globalThis.fetch;
  try {
    globalThis.fetch = jest.fn(async () => ({ ok: true, text: async () => page })) as never;
    montrer(<MonCarnetScreen />);
    await presser("carnet-plus");
    await presser("carnet-lire");
    expect(mockOpen).toHaveBeenCalledWith("https://titan-app.fr/lire-mon-carnet");
    await presser("carnet-garder");
    await waitFor(() => expect(mockShare).toHaveBeenCalledWith("lire-mon-carnet-titan.html", page, "text/html"));
    globalThis.fetch = jest.fn(async () => ({ ok: true, text: async () => "<html>portail</html>" })) as never;
    await presser("carnet-garder");
    await screen.findByText("La page n’a pas pu être préparée. Réessaie avec une connexion.");
    expect(mockShare).toHaveBeenCalledTimes(1);
  } finally { globalThis.fetch = avant; }
});

/* ---------- Réimporter ---------- */
const lot = (o: object = {}) => ({ id: "b1", format: "titan_carnet", file_name: "carnet.json", total_rows: 2, status: "done", created_at: ilYa(0), finished_at: ilYa(0), withdrawn_at: null, withdraw_report: null, done_rows: 2, next_row: 2, counts: { added: 2, linked: 0, duplicate: 0, skipped: 0, review: 0 }, reasons: {}, ...o });
const choisir = async (file: unknown) => { mockFile.text = typeof file === "string" ? file : Carnet.ecrire(file); montrer(<HistoryImportScreen />); await presser("history-pick"); };

/** Ce qui ne se lit que derrière « Voir le détail ». */
const TECHNIQUE = /ignorée|associée|à ajouter|à vérifier|lot |ligne|%/i;
const lu = () => screen.getAllByText(/./).map((n: { props: { children?: unknown } }) => [n.props.children].flat(9).filter((x) => typeof x === "string").join("")).join(" ");
const RIEN = { added: 0, linked: 0, duplicate: 0, skipped: 0, review: 0 };

test("carnet intact du même compte : trois informations et un bouton, puis tout revient, exercices et séances récentes compris", async () => {
  mockEtat.logs = [];
  mockEtat.health = true;
  mockApi.importCall.mockImplementation(async (_: string, [name]: [string]) => (name === "titan_carnet_open_v1" ? lot({ status: "open", done_rows: 0, next_row: 1, counts: RIEN }) : lot({ processed: 2 })));
  mockApi.importBatchReport.mockResolvedValue({ ...lot({ counts: { ...RIEN, added: 2, duplicate: 3 }, total_rows: 5, done_rows: 5 }), rows: [{ row: 1, outcome: "added", reason: null, external_id: null, log_id: null, needs_review: false, withdrawn: null, session: null }] });
  await choisir(await scelle([seance(1, 60), seance(2, 5)]));
  await screen.findByTestId("history-carnet-scelle");
  expect(screen.getByTestId("history-carnet-bilan")).toHaveTextContent("2 séances vont revenir.");
  expect(screen.getByText("Ces séances reviennent sans XP, sans crédit et sans rang.")).toBeTruthy();
  expect(screen.queryByTestId("history-carnet-wait")).toBeNull();
  expect(lu()).not.toMatch(TECHNIQUE);
  // Le carnet est lu : l'introduction s'efface, « Changer de fichier » reste sous le bouton.
  expect([screen.queryByText("Fichiers acceptés"), screen.queryByTestId("history-pick"), screen.queryByTestId("history-intro")]).toEqual([null, null, null]);
  expect(lu()).toMatch(/Reprendre 2 séances Changer de fichier$/);
  // Le détail est fermé ; ouvert, il dit chaque séance et ce qui revient.
  expect([screen.queryByText(/^Séance 1/), screen.queryByTestId("history-carnet-kept")]).toEqual([null, null]);
  await presser("history-carnet-detail");
  expect(screen.getByText("Vont revenir : 2")).toBeTruthy();
  expect(screen.getByText(/^Séance 1, Course à pied/)).toBeTruthy();
  expect(screen.getByTestId("history-carnet-kept")).toHaveTextContent(/Repris : date, sport, valeur, durée, ressenti, note, exercices et mesures\./);
  await act(async () => { fireEvent.press(screen.getByText("Reprendre 2 séances")); });
  await screen.findByTestId("history-carnet-final");
  const calls = mockApi.importCall.mock.calls.map((c) => c[1] as [string, Record<string, unknown>]);
  expect(calls.map((c) => c[0])).toEqual(["titan_carnet_open_v1", "titan_carnet_rows_v1"]);
  expect(calls[1]![1].p_mark).toBe(MARQUE);
  expect(JSON.stringify(calls[1]![1].p_items)).toMatch(/"avg_hr":148/);
  expect([mockApi.importBatchOpen.mock.calls.length, mockApi.importBatchRows.mock.calls.length]).toEqual([0, 0]);
  expect(screen.getByTestId("history-carnet-final")).toHaveTextContent("2 séances sont revenues. 3 y étaient déjà.");
  expect(lu()).not.toMatch(TECHNIQUE);
  expect(screen.queryByTestId("history-withdraw")).toBeNull();
  await presser("history-carnet-detail");
  expect([screen.getByText("Séance 1, Revenue"), screen.getByTestId("history-withdraw")].every(Boolean)).toBe(true);
  await presser("history-carnet-journal");
  expect(mockNavigate).toHaveBeenCalledWith("Journal");
});

test("le réseau tombe après la dernière séance : l'écran dit quand même ce qui est revenu", async () => {
  mockEtat.logs = [];
  mockApi.importCall.mockResolvedValue(lot());
  mockApi.importBatchReport.mockRejectedValue(new Error("Failed to fetch"));
  await choisir(await scelle([seance(1, 60), seance(2, 5)]));
  await act(async () => { fireEvent.press(await screen.findByText("Reprendre 2 séances")); });
  expect(await screen.findByTestId("history-carnet-final")).toHaveTextContent("2 séances sont revenues.");
  expect(screen.queryByTestId("history-run")).toBeNull();
});

test("rien à reprendre : aucun bouton pour importer, le journal à la place", async () => {
  await choisir(await scelle([seance(1, 60), seance(2, 5)]));
  await screen.findByTestId("history-carnet-scelle");
  expect(screen.getByTestId("history-carnet-bilan")).toHaveTextContent("Aucune séance ne revient aujourd’hui. 2 sont déjà dans ton journal.");
  expect(screen.queryByTestId("history-run")).toBeNull();
  await presser("history-carnet-journal");
  expect(mockNavigate).toHaveBeenCalledWith("Journal");
});

test("carnet d'un autre compte : la question juste au-dessus du bouton, et les séances récentes attendent avec leur date", async () => {
  mockEtat.logs = [];
  await choisir(await scelle([seance(1, 60), seance(2, 5)], { marque: AUTRE }));
  await screen.findByText("Ce carnet vient d’un autre compte.");
  expect(screen.getByTestId("history-carnet-bilan")).toHaveTextContent(/^1 séance va revenir\. 1 attend le \d+(er)? \S+\.$/);
  expect(screen.getByTestId("history-carnet-wait")).toHaveTextContent("Les séances de moins de 30 jours attendent. Ce délai garde les classements justes. Rouvre ce fichier à cette date.");
  expect(screen.getByTestId("history-carnet-health")).toBeTruthy();
  await presser("history-run");
  expect(mockApi.importCall).not.toHaveBeenCalled();
  await presser("history-carnet-mine");
  const fin = { counts: { ...RIEN, added: 1, skipped: 1 }, reasons: { recent: 1 } };
  mockApi.importCall.mockResolvedValue(lot(fin));
  mockApi.importBatchReport.mockResolvedValue({ ...lot(fin), rows: [{ row: 2, outcome: "skipped", reason: "recent", external_id: null, log_id: null, needs_review: false, withdrawn: null, session: null }] });
  await presser("history-run");
  const calls = mockApi.importCall.mock.calls.map((c) => c[1] as [string, Record<string, unknown>]);
  expect(calls[0]![0]).toBe("titan_carnet_open_v1");
  expect(JSON.stringify(calls)).not.toContain(AUTRE);
  expect(screen.getByTestId("history-carnet-final")).toHaveTextContent(/^1 séance est revenue\. 1 attend le \d+(er)? \S+\.$/);
  await presser("history-carnet-detail");
  expect(screen.getByText("Séance 2, En attente")).toBeTruthy();
});

test("« Changer de fichier » revient au choix du fichier", async () => {
  mockEtat.logs = [];
  await choisir(await scelle([seance(1, 60)]));
  await presser("history-carnet-change");
  expect([screen.getByTestId("history-pick"), screen.getByTestId("history-batches")].every(Boolean)).toBe(true);
  expect(screen.queryByTestId("history-summary")).toBeNull();
});

test("ce qui reste de côté : la raison se lit en premier dans le détail, avant et après", async () => {
  mockEtat.logs = [];
  await choisir(await scelle([seance(1, 60), seance(2, 50, { archived_at: ilYa(1) })]));
  expect(await screen.findByTestId("history-carnet-bilan")).toHaveTextContent("1 séance va revenir. 1 reste de côté.");
  await presser("history-carnet-detail");
  expect(lu()).toMatch(/Masquer le détail De côté : 1 Séance archivée dans l’export : elle reste hors du journal\.\sSéance 2 /);
  const fin = lot({ counts: { ...RIEN, added: 1, skipped: 1 }, reasons: { archived_in_export: 1 } });
  mockApi.importCall.mockResolvedValue(fin);
  mockApi.importBatchReport.mockResolvedValue({ ...fin, rows: [] });
  await presser("history-run");
  expect(await screen.findByTestId("history-carnet-final")).toHaveTextContent("1 séance est revenue. 1 reste de côté.");
  await presser("history-carnet-detail");
  expect(lu()).toMatch(/Masquer le détail De côté : 1 Séance archivée dans l’export : elle reste hors du journal\. /);
});

test("carnet sans marque : l'écran propose d'en enregistrer un nouveau", async () => {
  mockEtat.logs = [];
  await choisir(await scelle([seance(1, 60), seance(2, 5)], { marque: null }));
  expect(await screen.findByTestId("history-carnet-nomark")).toHaveTextContent("Ce carnet ne dit pas de quel compte il vient. Enregistres-en un nouveau : il le dira.");
});

test("« Mes imports » dit d'un carnet ce qui est revenu, pas des comptes", async () => {
  mockApi.importBatches.mockResolvedValue([lot({ counts: { ...RIEN, added: 12, duplicate: 34 } })] as never);
  montrer(<HistoryImportScreen />);
  expect(await screen.findByText("12 séances sont revenues. 34 y étaient déjà.")).toBeTruthy();
});

test("carnet modifié : refusé avec sa phrase et un lien pour le lire ; carnet abîmé : refusé", async () => {
  const f = await scelle([seance(1, 60)]) as { contenu: { seances: { valeur: number }[] } };
  f.contenu.seances[0]!.valeur = 42;
  await choisir(f);
  expect(await screen.findByTestId("history-refused")).toHaveTextContent("Ce carnet a été modifié depuis que TITAN l’a scellé. Il ne peut pas être importé. Tu peux toujours le lire.");
  expect(mockApi.carnetMark).not.toHaveBeenCalled();
  expect(screen.queryByTestId("history-run")).toBeNull();
  await presser("history-read-carnet");
  expect(mockOpen).toHaveBeenCalledWith("https://titan-app.fr/lire-mon-carnet");
  mockFile.text = Carnet.ecrire(await scelle([seance(1, 60)])).slice(0, 900);
  await presser("history-pick");
  await waitFor(() => expect(screen.getByTestId("history-refused")).toHaveTextContent(/^Ce carnet est abîmé ou incomplet/));
  expect(screen.queryByTestId("history-read-carnet")).toBeNull();
});

test("serveur sans la migration : le carnet entre comme un ancien export, par les anciens appels", async () => {
  mockEtat.logs = [];
  mockApi.carnetMark.mockResolvedValue(null);
  mockApi.importBatchOpen.mockResolvedValue(lot());
  mockApi.importCall.mockResolvedValue(lot());
  mockApi.importBatchReport.mockResolvedValue({ ...lot({ format: "titan_json" }), rows: [] });
  await choisir(await scelle([seance(1, 60), seance(2, 5)]));
  await screen.findByTestId("history-carnet-scelle");
  await presser("history-carnet-detail");
  expect(screen.getByTestId("history-carnet-kept")).toHaveTextContent(/Repris : date, sport, valeur, durée, ressenti et note\./);
  await presser("history-run");
  const [name, args] = mockApi.importCall.mock.calls[0]![1] as [string, Record<string, unknown>];
  expect([name, args.p_format]).toEqual(["titan_import_batch_open_v1", "titan_json"]);
  // Une séance attend : l'empreinte n'est pas celle du fichier seul, il pourra revenir plus tard.
  expect([/^[0-9a-f]{16}$/.test(String(args.p_file_hash)), args.p_file_hash === Migration.fileHash(mockFile.text)]).toEqual([true, false]);
});

test("un carnet peut peser plus de 20 Mo, un autre fichier non ; au-delà de 30 Mo, aucun", async () => {
  Object.assign(mockFile, { size: 25 * 1024 * 1024 });
  await choisir(await scelle([seance(1, 60)]));
  await screen.findByTestId("history-carnet-scelle");
  mockFile.size = 31 * 1024 * 1024;
  await presser("history-carnet-change");
  await presser("history-pick");
  expect(await screen.findByTestId("history-refused")).toHaveTextContent("Ce carnet dépasse 30 Mo : TITAN ne peut pas le lire.");
  Object.assign(mockFile, { size: 25 * 1024 * 1024, text: "date;sport\n" });
  await presser("history-pick");
  await screen.findByText("Le fichier doit faire moins de 20 Mo : découpe-le en plusieurs fichiers.");
});

test("les trois langues disent le sceau de la même façon : d'où il vient, et ce qu'il ne prouve pas", () => {
  expect(Migration.CARNET.CARNET_MODIFIE).toBe("Ce carnet a été modifié depuis que TITAN l’a scellé. Il ne peut pas être importé. Tu peux toujours le lire.");
  for (const [locale, pas] of [["fr", /ne prouve pas/], ["en", /does not prove/], ["de", /beweist nicht/]] as const) {
    setLocaleForTests(locale);
    const { unmount } = montrer(<MonCarnetScreen />);
    fireEvent.press(screen.getByTestId("carnet-plus"));
    expect(screen.getByTestId("carnet-promesse-scelle")).toHaveTextContent(pas);
    unmount();
  }
});
