/* The village in the Aventure tab of the app: the isolated view and what it refuses (AGENTS.md, the only exception), then the native list from
   which everything is played. The rules and the save layer are the real ones; the server plays them too (test-fixtures/village.ts). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AccessibilityInfo, BackHandler, Image, Linking, Platform } from "react-native";
import { around, freshClient } from "../test-fixtures/adventure";
import { journal, partieVillage, serveurVillage } from "../test-fixtures/village";
import { VillageListe, VillageMoteur, type VillageEtatJeu } from "../src/core/village";
import { flagsKey } from "../src/data/flags";
import { oublierAnnoncesPourLesEssais } from "../src/data/annonces";
import { setCoverage } from "../src/data/historyCoverage";
import { queryClient } from "../src/data/queryClient";
import { setLocaleForTests } from "../src/i18n";
import { ToastProvider } from "../src/components/Toast";

/** A wave this village cannot stop, in so many days. */
const VAGUE = (e: VillageEtatJeu, dans: number): Partial<VillageEtatJeu> => ({ degats: null, malus: null, batiments: { auberge: 2, forge: 1, marche: 1 }, attaque: { ...(e.attaque as object), faites: 5, finie: VillageMoteur.plus(e.jour, -6), arrive: VillageMoteur.plus(e.jour, dans) }, progres: { ...e.progres, dit: e.jour, pieges: [], poses: {} } as VillageEtatJeu["progres"] });
let mockServer = serveurVillage(), mockId = 0, mockOnline = true, mockFocused = true, mockFichiers = "";
jest.mock("expo-crypto", () => ({ ...jest.requireActual("expo-crypto"), randomUUID: () => `action-${++mockId}` }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "secret-token" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  rpc: (name: string, args: Record<string, unknown>) => ({ setHeader: async () => (name.startsWith("titan_village_") ? mockServer.rpc(name, args ?? {}) : { data: null, error: { code: "X", message: "x" } }) }),
} }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, useIsFocused: () => mockFocused }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/data/queue", () => ({ ...jest.requireActual("../src/data/queue"), queueSnapshot: () => ({ items: [] }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline, onReconnect: () => () => undefined }));
let mockAdresse: string | null = null;
let mockCalme = true;
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => mockCalme, reducedMotion: () => true }));
let mockLogs: unknown[] = [];
jest.mock("../src/data/hooks", () => { const actual = jest.requireActual("../src/data/hooks"); return { ...actual, useLogs: () => ({ data: mockLogs, logs: mockLogs, active: mockLogs, archived: [], pending: [], confirmed: mockLogs, coverage: { complete: true }, isError: false, isFetching: false, refetch: jest.fn() }), usePrefs: () => actual.prefsOf(null), useGoals: () => ({ data: [] }) }; });
// The real page and the start of the real data, read from this computer instead of the phone.
jest.mock("../src/screens/village/fichiers", () => {
  const { readFileSync: lire } = jest.requireActual("node:fs"), { join } = jest.requireActual("node:path"), de = (f: string) => lire(join(__dirname, "../assets/village", f));
  return { adressePage: () => mockAdresse, lirePage: async () => { if (mockFichiers === "page") throw new Error("absent"); return de("jeu.html").toString("utf8"); },
    lireDonnees: async (donner: (o: string) => Promise<void>, encore: () => boolean, lot = "base") => { if (mockFichiers === "donnees" || mockFichiers === lot) throw new Error("absent"); for (const ou of lot === "base" ? [0, 300] : [600]) if (encore()) await donner(de("donnees.bin").subarray(ou, ou + 300).toString("base64")); } };
});
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { AdventureScreen } = require("../src/screens/adventure/AdventureScreen"), data = require("../src/data/village") as typeof import("../src/data/village");
const { injecte } = require("react-native-webview") as { injecte: string[] };
/* eslint-enable @typescript-eslint/no-require-imports */

async function ouvrir(depart = partieVillage(), { liste = false, drapeau = true, plus = false, memoire = true, annonces = null as unknown[] | null, lettres = [] as { id: string; jour: string }[] } = {}) {
  if (liste) await AsyncStorage.setItem("titan.village-liste.v1", "true");
  mockServer = serveurVillage(depart); mockServer.plus = plus; mockServer.memoire.lettres = lettres; mockServer.muette = !memoire; oublierAnnoncesPourLesEssais(annonces); mockLogs = journal(depart.seances);
  setCoverage("owner-a", { complete: true } as NonNullable<Parameters<typeof setCoverage>[1]>);
  const qc = freshClient();
  for (const c of [queryClient, qc]) c.setQueryData(flagsKey("owner-a"), { flags: { "screens.village": drapeau, "screens.atlas": drapeau } });
  const ui = () => around(qc, <ToastProvider><AdventureScreen /></ToastProvider>), view = render(ui());
  await act(async () => {});
  return { ...view, encore: () => act(async () => { view.rerender(ui()); }) };
}
const jeu = () => screen.getByTestId("village-jeu"), liste = () => screen.findByTestId("village-liste");
/** What the application told the game, read as the game reads it. */
const dits = () => injecte.map((code) => JSON.parse(JSON.parse(/JSON\.parse\(("[\s\S]*")\)\);true;$/.exec(code)![1]!) as string) as { type: string; [k: string]: unknown });
const message = (m: unknown, url = "about:blank") => act(async () => { fireEvent(jeu(), "message", { nativeEvent: { data: typeof m === "string" ? m : JSON.stringify(m), url } }); });
const dit = (type: string, corps: object = {}) => message({ titan: "titan-village", version: 1, type, ...corps });
const touch = (id: string) => act(async () => { fireEvent.press(screen.getByTestId(id)); });

beforeEach(async () => {
  await AsyncStorage.clear();
  data.oublierVillagePourLesEssais();
  mockCalme = true; mockOnline = true; mockFocused = true; mockFichiers = ""; mockAdresse = null; injecte.length = 0; mockNav.navigate.mockClear(); setLocaleForTests("fr");
  jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(false);
});
afterEach(() => { jest.useRealTimers(); });
afterAll(() => { queryClient.clear(); });

test("flag closed: nothing of the village is asked or drawn", async () => {
  await ouvrir(undefined, { drapeau: false });
  expect(screen.queryByTestId("village")).toBeNull();
  expect(mockServer.appels).toEqual([]);
});

describe("the isolated view", () => {
  test("it is closed on every side, and nothing in it is an address", async () => {
    await ouvrir();
    const p = jeu().props, ouvrirLien = jest.spyOn(Linking, "openURL");
    expect(p).toMatchObject({
      incognito: true, cacheEnabled: false, domStorageEnabled: false, sharedCookiesEnabled: false, thirdPartyCookiesEnabled: false, allowFileAccess: false, allowFileAccessFromFileURLs: false, allowUniversalAccessFromFileURLs: false,
      mixedContentMode: "never", geolocationEnabled: false, mediaCapturePermissionGrantType: "deny", javaScriptCanOpenWindowsAutomatically: false, webviewDebuggingEnabled: false, allowsLinkPreview: false,
      // A list here would send the other addresses to the phone's browser: the library does it by itself.
      originWhitelist: ["*"],
    });
    expect(Object.keys(p.source)).toEqual(["html"]);
    for (const url of ["https://example.com/", "http://example.com/", "titan://result/1", "tel:112", "intent://x#Intent;end", "file:///etc/hosts", "javascript:1", "data:image/svg+xml,x", "about:blank.example.com", "blob:null/1"]) expect([url, p.onShouldStartLoadWithRequest({ url })]).toEqual([url, false]);
    expect(p.onShouldStartLoadWithRequest({ url: "about:blank" })).toBe(true);
    expect(ouvrirLien).not.toHaveBeenCalled();
    for (const interdit of ["injectedJavaScript", "injectedJavaScriptObject", "basicAuthCredential", "applicationNameForUserAgent"]) expect(p[interdit]).toBeUndefined();
  });
  test("on Android its page is read in the application: the same closed view, and this one address only", async () => {
    await ouvrir();
    const texte = jeu().props;
    screen.unmount();
    mockAdresse = "file:///android_res/raw/assets_village_jeu.html"; mockFichiers = "page"; // its text is not read at all
    await ouvrir();
    const p = jeu().props;
    expect(p.source).toEqual({ uri: mockAdresse });
    for (const nom of Object.keys(texte).filter((n) => n !== "source" && typeof texte[n] !== "function")) expect([nom, p[nom]]).toEqual([nom, texte[nom]]);
    expect(p.onShouldStartLoadWithRequest({ url: mockAdresse })).toBe(true);
    for (const url of ["about:blank", "null", "", "file:///", "file:///android_res/raw/assets_village_donnees.bin", `${mockAdresse}#x`, `${mockAdresse}?x`, "file:///android_asset/index.android.bundle", "file:///data/data/fr.titanapp.app/databases/", "https://example.com/"]) expect([url, p.onShouldStartLoadWithRequest({ url })]).toEqual([url, false]);
    // Android says where a message comes from, not its address.
    await message({ titan: "titan-village", version: 1, type: "pret" }, "https://example.com");
    expect(injecte).toEqual([]);
    await message({ titan: "titan-village", version: 1, type: "pret" }, "file://");
    expect(dits()[0]!.type).toBe("etat");
    await act(async () => { fireEvent(jeu(), "loadStart", { nativeEvent: { url: "file:///android_asset/index.android.bundle" } }); });
    expect(await liste()).toBeTruthy();
  });
  test("the address is the one Android gives the page, and the minifier keeps it; an iPhone or a development server has none", () => {
    const { adressePage } = jest.requireActual("../src/screens/village/fichiers") as typeof import("../src/screens/village/fichiers"), os = Platform.OS, nom = jest.spyOn(Image, "resolveAssetSource");
    const { getAndroidResourceIdentifier } = jest.requireActual("@react-native/assets-registry/path-support") as { getAndroidResourceIdentifier: (a: object) => string };
    try {
      expect(adressePage()).toBeNull();
      Platform.OS = "android";
      nom.mockReturnValue({ uri: getAndroidResourceIdentifier({ httpServerLocation: "/assets/assets/village", name: "jeu", type: "html" }) } as never);
      expect(adressePage()).toBe("file:///android_res/raw/assets_village_jeu.html");
      nom.mockReturnValue({ uri: "http://10.0.2.2:8081/assets/jeu.html" } as never);
      expect(adressePage()).toBeNull();
    } finally { Platform.OS = os; nom.mockRestore(); }
    const config = readFileSync(join(__dirname, "../app.config.ts"), "utf8");
    expect(config).toContain('extraProguardRules: "-keep class fr.titanapp.app.R$raw { *; }"');
    expect(config).toContain('"fr.titanapp.app"');
  });
  // Android reads these with no check: a word in the place of a list is not refused, it stops the whole application (SIGSEGV on 29/12/2026).
  test("what the native view reads as a list is given as a list", async () => {
    await ouvrir();
    const spec = readFileSync(require.resolve("react-native-webview/src/RNCWebViewNativeComponent.ts"), "utf8"), p = jeu().props;
    const listes = [...spec.matchAll(/^ {2}(\w+)\??: (?:WithDefault<\s*)?ReadonlyArray</gm)].map((m) => m[1]!);
    expect(listes).toContain("dataDetectorTypes");
    for (const nom of listes) expect([nom, p[nom] === undefined || Array.isArray(p[nom])]).toEqual([nom, true]);
  });
  test("it receives the village and its words: no account, no session of sport, no token", async () => {
    await ouvrir();
    expect(injecte).toEqual([]);
    await dit("pret");
    const [etat] = dits();
    expect(Object.keys(etat!).sort()).toEqual(["calme", "courrier", "ecran", "etat", "evenements", "jour", "langue", "textes", "titan", "type", "version", "vie"]);
    expect(injecte.join()).not.toMatch(/owner-a|secret-token|running|client_event_id|email|heart|weight/);
  });
  test("its data comes from the application, in order, and it is asked for once", async () => {
    await ouvrir();
    await dit("recu"); await dit("pret"); await dit("pret");
    // One slice at a time: the next one leaves once the game has the last.
    const recus = () => dits().map((d) => [d.type, d.lot, d.absent ? "absent" : d.fin ? "fin" : d.octets ? "octets" : undefined]), base = [["etat", undefined, undefined], ["donnees", undefined, "octets"], ["donnees", undefined, "octets"], ["donnees", undefined, "fin"]];
    expect(recus()).toEqual(base.slice(0, 2));
    await dit("recu");
    expect(recus()).toEqual(base.slice(0, 3));
    await dit("recu"); await dit("recu");
    expect(recus()).toEqual(base);
  });
  test("the rest of its files leaves only when it asks, one part after the other; one that cannot be read is only missing", async () => {
    mockFichiers = "auberge-2";
    await ouvrir();
    await dit("pret"); await dit("besoin", { lots: ["gens-lison", "auberge-2"] });
    const lots = () => dits().filter((d) => d.lot).map((d) => [d.lot, d.absent ? "absent" : d.fin ? "fin" : "octets"]);
    expect(lots()).toEqual([]); // the base first
    await dit("recu"); await dit("recu");
    expect(lots()).toEqual([["gens-lison", "octets"]]);
    await dit("recu");
    expect(lots()).toEqual([["gens-lison", "octets"], ["gens-lison", "fin"], ["auberge-2", "absent"]]);
    await dit("besoin", { lots: ["../../secret"] });
    expect(lots()).toHaveLength(3);
    expect(screen.getByTestId("village-jeu")).toBeTruthy();
  });
  test.each(["page", "donnees"])("a file of the game cannot be read (%s): the list takes its place", async (quoi) => {
    mockFichiers = quoi;
    await ouvrir();
    if (quoi === "donnees") await dit("pret");
    await liste();
    expect(screen.getByTestId("village-rouvrir")).toBeTruthy();
  });
  test("a resident is touched: the application chooses the sentence, the game gets nothing else", async () => {
    await ouvrir();
    await dit("pret"); await dit("debout", { dessine: ["tour"] });
    const n = injecte.length;
    await dit("parler", { id: "isaure" });
    const paroles = dits().slice(n).filter((d) => d.type === "parole");
    expect(paroles).toEqual([{ titan: "titan-village", version: 1, type: "parole", id: "isaure", texte: expect.stringMatching(/\S/) }]);
    await dit("parler", { id: "anselme" }); // not here yet
    expect(dits().filter((d) => d.type === "parole")).toHaveLength(1);
  });
  test("a level the game draws: the message says who is at work, and can be undone", async () => {
    await ouvrir();
    await dit("pret"); await dit("debout", { dessine: ["tour"] });
    await dit("geste", { n: 1, action: { v: "batir", id: "tour" } });
    expect(screen.getByText("Les habitants construisent la tour.")).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText("Annuler")); });
    expect((dits().at(-1)!.ecran as { pieces: number }).pieces).toBe(500);
  });
  test("what a gesture did is told once: a later state plays nothing again, and what the game shows is not said on top", async () => {
    const v = await ouvrir(partieVillage({ fin: (e) => ({ ...e, batiments: { ...(e.batiments as object), forge: 1 }, rafistoles: { forge: 1 } }) }));
    await dit("pret"); await dit("debout", { dessine: ["tour", "forge"] });
    await dit("geste", { n: 1, action: { v: "finir", id: "forge" } });
    const avec = () => dits().filter((d) => d.type === "etat" && (d.evenements as { type: string }[]).some((e) => e.type === "finir")).length;
    expect(avec()).toBe(1);
    const n = dits().length;
    mockCalme = false;
    await v.encore();
    expect(dits().slice(n)).toEqual([expect.objectContaining({ type: "etat", calme: false, evenements: [] })]);
    expect(avec()).toBe(1);
    expect(screen.queryByText("C’est réparé.")).toBeNull();
  });
  test("a word that looks like code stays a word", async () => {
    await ouvrir(partieVillage({ fin: (e) => ({ ...e, premier: "\u2028'\"</script>`${1}\\" as never }) }));
    await dit("pret");
    expect((dits()[0]!.etat as { premier: string }).premier).toBe("\u2028'\"</script>`${1}\\");
  });
  test("it asks for an action: the rules judge it, the account receives it, the coins follow", async () => {
    await ouvrir();
    await dit("pret");
    await dit("geste", { n: 1, action: { v: "batir", id: "tour" } });
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "batir", id: "tour" }]));
    expect((dits().at(-1)!.ecran as { pieces: number }).pieces).toBe(430);
    // The game counts the coins on the screen; the title counts them only above the list.
    expect(screen.queryByTestId("village-pieces")).toBeNull();
    await dit("geste", { n: 2, action: { v: "batir", id: "forge" } });
    expect(dits().at(-1)).toMatchObject({ type: "refus", n: 2, phrase: "Ce n’est plus possible. Tes pièces sont intactes." });
    expect(mockServer.gestes()).toHaveLength(1);
  });
  test("hostile messages do nothing: another shape, another address, too long, before « pret »", async () => {
    await ouvrir();
    const geste = { titan: "titan-village", version: 1, type: "geste", n: 1, action: { v: "batir", id: "tour" } };
    await message(geste); // the game has not said it is ready
    await dit("pret");
    const n = injecte.length;
    for (const m of ["", "null", "[]", "{", "x".repeat(5000), { ...geste, titan: "autre" }, { ...geste, version: 2 }, { ...geste, plus: 1 }, { ...geste, action: { v: "batir", id: "tour", pieces: 9999 } }, { ...geste, action: { v: "batir", id: "../tour" } }, { ...geste, action: { v: "constructor" } }, { ...geste, n: -1 },
      { titan: "titan-village", version: 1, type: "ouvrir", quoi: "https://example.com" }, { titan: "titan-village", version: 1, type: "ouvrir", quoi: "Settings" }, { titan: "titan-village", version: 1, type: "etat" }, { ...geste, type: "__proto__" }]) await message(m);
    await message(geste, "https://example.com/");
    await message(geste, "titan://demonstration/qg/contenu/0");
    expect(mockServer.gestes()).toEqual([]);
    expect(mockNav.navigate).not.toHaveBeenCalled();
    // A verb the rules do not know is answered, never played.
    expect(dits().slice(n).every((d) => d.type === "refus")).toBe(true);
  });
  test("a game that runs away: some thirty messages pass, not three hundred", async () => {
    await ouvrir();
    await dit("pret");
    await act(async () => { for (let i = 0; i < 300; i++) fireEvent(jeu(), "message", { nativeEvent: { data: JSON.stringify({ titan: "titan-village", version: 1, type: "geste", n: i, action: { v: "inconnu" } }), url: "about:blank" } }); });
    expect(dits().filter((d) => d.type === "refus").length).toBeLessThan(45);
  });
  test.each(["error", "httpError", "renderProcessGone", "contentProcessDidTerminate"])("it breaks (%s): the list takes its place and offers to reopen it", async (panne) => {
    await ouvrir();
    await act(async () => { fireEvent(jeu(), panne, { nativeEvent: {} }); });
    await liste();
    expect(screen.queryByTestId("village-jeu")).toBeNull();
    await touch("village-rouvrir");
    jeu();
    // The list chosen by the person says nothing of the kind.
    await touch("village-basculer");
    expect(screen.queryByTestId("village-rouvrir")).toBeNull();
  });
  test("it managed to leave its page: it is taken down at once", async () => {
    await ouvrir();
    await act(async () => { fireEvent(jeu(), "loadStart", { nativeEvent: { url: "about:blank" } }); });
    jeu();
    await act(async () => { fireEvent(jeu(), "loadStart", { nativeEvent: { url: "https://example.com/" } }); });
    await liste();
  });
  test("it never answers: the list after twelve seconds", async () => {
    await ouvrir();
    jest.useFakeTimers();
    await touch("village-basculer"); await touch("village-basculer");
    await act(async () => { jest.advanceTimersByTime(12_100); });
    expect(screen.getByTestId("village-liste")).toBeTruthy();
  });
  test("it answers, then never draws: the list after a minute; once it stands, nothing takes it down", async () => {
    await ouvrir();
    jest.useFakeTimers();
    await touch("village-basculer"); await touch("village-basculer");
    await dit("pret");
    await act(async () => { jest.advanceTimersByTime(59_000); });
    jeu();
    await act(async () => { jest.advanceTimersByTime(1_100); });
    expect(screen.getByTestId("village-liste")).toBeTruthy();
    await touch("village-rouvrir");
    await dit("pret"); await dit("debout", { dessine: [] });
    await act(async () => { jest.advanceTimersByTime(600_000); });
    jeu();
  });
  test("leaving the tab takes it down, coming back puts it back", async () => {
    const { encore } = await ouvrir();
    jeu();
    mockFocused = false; await encore();
    expect(screen.queryByTestId("village-jeu")).toBeNull();
    mockFocused = true; await encore();
    jeu();
  });
});

describe("the list", () => {
  test("a screen reader opens it by itself", async () => {
    jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(true);
    await ouvrir();
    await liste();
  });
  test("choose, build, then undo gives the coins back", async () => {
    await ouvrir(undefined, { liste: true });
    await liste();
    await touch("village-geste");
    await touch("village-batir-tour");
    // Touching the row shows the building; only the button spends.
    expect(screen.getByTestId("village-effet")).toHaveTextContent("Sa lumière arrête 4 monstres.");
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("500 pièces");
    expect(screen.getByText("Construire la tour : 70 pièces")).toBeTruthy();
    await touch("village-construire");
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("430 pièces");
    expect(screen.getByText("Tour de guet : niveau 1 terminé.")).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText("Annuler")); });
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("500 pièces");
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "batir", id: "tour" }, { v: "annuler" }]));
  });
  test("a rest that comes from a convalescence says so, in the list as in the game, and the same button ends it", async () => {
    const depart = partieVillage({ il_y_a: 6, actifs: [0, 2], gestes: [[3, { v: "pause" }]] });
    (depart as { soin?: string }).soin = VillageMoteur.plus(depart.etat.jour, -3);
    await ouvrir(depart, { liste: true });
    await liste();
    expect(screen.getByText("Tu te reposes")).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText("Je reprends")); });
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "reprendre" }]));
    expect(screen.queryByText("Tu te reposes")).toBeNull();
  });
  test("from the announcement, before the day of the wave: its number, one piece of advice, and the traps to set", async () => {
    await ouvrir(partieVillage({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (e) => ({ ...e, ...VAGUE(e, 2), pieces: 300 }) }), { liste: true });
    await liste();
    await touch("village-rang-vague");
    expect(screen.getByTestId("village-presage")).toHaveTextContent(/^Trop forte : \d choses? sera?(?:ont)? à réparer\.$/);
    expect(screen.getByText(/^8 monstres sortiront du brouillard\. /)).toBeTruthy();
    await touch("village-piege-lanternes");
    await touch("village-payer");
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("250 pièces");
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "poser", piege: "lanternes" }]));
  });
  test("the day of the wave: a trap is paid in two touches, taken back at its price", async () => {
    await ouvrir(partieVillage({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (e) => ({ ...e, ...VAGUE(e, 0), pieces: 300 }) }), { liste: true });
    await liste();
    const { attaque: a } = VillageListe.ecran(mockServer.etat, mockServer.etat.jour), cher = a!.offres.find((o) => o.id === "lanternes")!;
    expect(a!.passent).toBeGreaterThan(0);
    await touch("village-rang-vague");
    expect(screen.getByTestId("village-presage")).toHaveTextContent(/^Trop forte : \d choses? sera?(?:ont)? à réparer\.$/);
    await touch("village-piege-lanternes");
    expect(mockServer.gestes()).toEqual([]);
    expect(screen.getByText("Il te restera 250 pièces.")).toBeTruthy();
    await touch("village-payer");
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("250 pièces");
    expect(screen.getByText("Des lanternes, c’est posé.")).toBeTruthy();
    expect(cher.prix).toBe(50);
    await touch("village-rang-vague"); await touch("village-retirer-lanternes");
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("300 pièces");
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "poser", piege: "lanternes" }, { v: "retirer", piege: "lanternes" }]));
  });
  test("a trap that changes nothing is shown, not sold; useful with another one, it says so, and everything is worked out again", async () => {
    // The giant breaks one thing: the lanterns alone change nothing, nor the bells; both together stop it.
    await ouvrir(partieVillage({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (e) => { const v = VAGUE(e, 0); return { ...e, ...v, graine: 4, pieces: 140, batiments: { tour: 3, remparts: 3, ecurie: 3, infirmerie: 3, renard: 3, marche: 2, forge: 2 }, attaque: { ...(v.attaque as object), faites: 7 }, progres: { ...v.progres!, abime: true } } as VillageEtatJeu; } }), { liste: true });
    await liste();
    await touch("village-rang-vague");
    expect(screen.getAllByText("Utile avec un autre piège")).toHaveLength(2);
    await touch("village-piege-lanternes"); await touch("village-payer");
    await touch("village-rang-vague");
    expect(screen.getByTestId("village-piege-lanternes")).toHaveTextContent(/Ne suffit pas/);
    expect(screen.getByTestId("village-piege-clochettes")).toHaveTextContent(/1 réparation de moins/);
    await touch("village-piege-lanternes");
    expect(screen.queryByTestId("village-payer")).toBeNull();
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "poser", piege: "lanternes" }]));
  });
  test("so that nothing gets through: one sentence, its price, one button, and every trap is set at once; before the forge, nothing is for sale", async () => {
    await ouvrir(partieVillage({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (e) => { const v = VAGUE(e, 2); return { ...e, ...v, graine: 4, pieces: 140, batiments: { tour: 3, remparts: 3, ecurie: 3, infirmerie: 3, renard: 3, marche: 2, forge: 2 }, attaque: { ...(v.attaque as object), faites: 7 }, progres: { ...v.progres!, abime: true } } as VillageEtatJeu; } }), { liste: true });
    await liste();
    await touch("village-rang-vague");
    expect(screen.getByTestId("village-parade")).toHaveTextContent("Pour que rien ne passe : un piège à lanternes et un piège à clochettes, 135 pièces.");
    await touch("village-parer");
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("5 pièces");
    expect(screen.getByText("C’est posé. Rien ne passera.")).toBeTruthy();
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "parer", pieges: ["lanternes", "clochettes"] }]));
  });
  test.each([[2, 100, /Il manque 35 pièces/], [0, 900, /Thaïs vendra des pièges quand sa forge sera debout\./]] as const)("forge %s, %s coins: the reason is said, and there is no button", async (n, pieces, dit) => {
    await ouvrir(partieVillage({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (e) => { const v = VAGUE(e, 2); return { ...e, ...v, graine: 4, pieces, batiments: { tour: 3, remparts: 3, ecurie: 3, infirmerie: 3, renard: 3, marche: 2, ...(n && { forge: n }) }, attaque: { ...(v.attaque as object), faites: 7 }, progres: { ...v.progres!, abime: true } } as VillageEtatJeu; } }), { liste: true });
    await liste();
    await touch("village-rang-vague");
    expect(screen.getAllByText(dit).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("village-parer")).toBeNull();
    if (!n) expect(screen.queryByTestId("village-piege-lanternes")).toBeNull();
  });
  test("the monsters are there: one button, and what they did is what the forecast said", async () => {
    await ouvrir(partieVillage({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (e) => ({ ...e, ...VAGUE(e, 0), pieces: 300 }) }), { liste: true });
    await liste();
    const { attaque: a } = VillageListe.ecran(mockServer.etat, mockServer.etat.jour);
    expect(screen.getByTestId("village-geste-defendre")).toBeTruthy();
    await touch("village-geste");
    expect(mockServer.gestes()[0]).toEqual({ v: "regarder" });
    expect(screen.getByText(/^Les monstres sont repartis\. À réparer : \S.+\.$/)).toBeTruthy();
    expect(mockServer.etat.degats?.choses).toEqual(a!.choses);
  });
  test("the village rests: nothing comes, coins can still be spent, and coming back says when both return", async () => {
    await ouvrir(partieVillage({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (e) => ({ ...e, ...VAGUE(e, 2), pieces: 300 }) }), { liste: true });
    await liste();
    await touch("village-rang-autres"); await touch("village-pause");
    expect(screen.getByText("Le village se repose avec toi.")).toBeTruthy();
    expect(screen.getByTestId("village-geste-reprendre")).toBeTruthy();
    expect(screen.queryByTestId("village-rang-vague")).toBeNull();
    await touch("village-rang-batir");
    expect(screen.getByTestId("village-batir-forge")).toBeTruthy();
  });
  test("a repair is paid in two touches: its row, then the button that says the price", async () => {
    await ouvrir(partieVillage({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], gestes: [[0, { v: "batir", id: "tour" }]], fin: (e) => ({ ...e, pieces: 300, attaque: { ...(e.attaque as object), faites: 1, arrive: null }, degats: { choses: ["tour"], semaine: e.jour, reste: 1, ferme: false } as never }) }), { liste: true });
    await liste();
    await touch("village-rang-reparer");
    expect(screen.getByText(/^C’est gratuit\. Une réparation par semaine où tu bouges\./)).toBeTruthy();
    await touch("village-reparer-tour");
    expect(mockServer.gestes()).toEqual([]);
    expect(screen.getByText("Il te restera 210 pièces.")).toBeTruthy();
    await touch("village-payer");
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "reparer", id: "tour" }]));
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("210 pièces");
  });
  test("the whole village is damaged and the coins are short: the tower and the rampart first, the villagers do the rest", async () => {
    await ouvrir(partieVillage({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (e) => ({ ...e, pieces: 200, batiments: { tour: 1, remparts: 1, auberge: 1, forge: 1 }, progres: { ...e.progres, pose: e.jour }, attaque: { ...(e.attaque as object), faites: 5, arrive: null }, degats: { choses: ["auberge", "forge", "remparts", "tour"], semaine: e.jour, reste: 1, ferme: false } as never }) }), { liste: true });
    await liste();
    expect(screen.getByTestId("village-rang-reparer")).toHaveTextContent(/4 choses à réparer/);
    await touch("village-rang-reparer");
    expect(screen.getByText(/^C’est gratuit\. 2 réparations la prochaine semaine où tu bouges\./)).toBeTruthy();
    expect(screen.getByTestId("village-reparer-tout")).toHaveTextContent(/Réparer ce que je peux.*2 sur 4, le plus utile d’abord/);
    await touch("village-reparer-tout"); await touch("village-payer");
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "reparer" }]));
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("20 pièces");
  });
  test("eight days without a step: repairing keeps the price of the next one, and says so", async () => {
    await ouvrir(partieVillage({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (e) => ({ ...e, pieces: 400, batiments: { tour: 1, remparts: 1, auberge: 1, forge: 1 }, progres: { ...e.progres, pose: VillageMoteur.plus(e.jour, -8) }, attaque: { ...(e.attaque as object), faites: 5, arrive: null }, degats: { choses: ["auberge", "forge", "remparts", "tour"], semaine: e.jour, reste: 1, ferme: false } as never }) }), { liste: true });
    await liste();
    const { tout } = VillageListe.ecran(mockServer.etat, mockServer.etat.jour).degats!;
    expect(tout!.garde).toBeGreaterThan(0);
    await touch("village-rang-reparer");
    expect(screen.getByTestId("village-reparer-tout")).toHaveTextContent(new RegExp(`On garde ${tout!.garde} pièces pour ton prochain chantier\\.`));
    await touch("village-reparer-tout"); await touch("village-payer");
    expect(screen.getByTestId("village-pieces")).toHaveTextContent(`${400 - tout!.prix} pièces`);
  });
  test("a resident shows their moment once, then speaks of a session", async () => {
    await ouvrir(partieVillage({ il_y_a: 12, actifs: [0, 2, 9, 12] }), { liste: true });
    await liste();
    await touch("village-rang-gens"); await touch("village-gens-isaure");
    expect(screen.getByTestId("village-dit")).toHaveTextContent(/^Isaure pose deux bols/);
    await waitFor(() => expect(mockServer.gestes()).toEqual([{ v: "vivre", id: "isaure-1" }]));
  });
  test("offline: the action waits and says so; refused at the return of the network, one sentence", async () => {
    await ouvrir(undefined, { liste: true });
    await liste();
    // Those that wait for a villager hold in one row, that opens: no building disappears.
    await touch("village-geste");
    const vus = screen.getAllByTestId(/^village-batir-(?!autres)/).length;
    await touch("village-batir-autres");
    expect(screen.getByText("Avec les prochains habitants")).toBeTruthy();
    expect(vus + screen.getAllByTestId(/^village-batir-/).length).toBe(Object.keys(VillageMoteur.BATIMENTS).length);
    fireEvent.press(screen.getAllByLabelText("Fermer").at(-1)!);
    mockServer.mode = "echec";
    await touch("village-geste"); await touch("village-batir-tour"); await touch("village-construire");
    expect(await screen.findByTestId("village-attend")).toHaveTextContent("1 geste partira avec le réseau.");
    mockServer.mode = "VILLAGE_ABIME";
    await act(async () => { await data.relireVillage("owner-a"); });
    expect(screen.getByText("Le village a changé ailleurs. Ton dernier geste est annulé. Tes pièces sont intactes.")).toBeTruthy();
    expect(screen.getByTestId("village-pieces")).toHaveTextContent("500 pièces");
  });
  test.each([["en", "coins", "Scout, keeper of the fire", "Isaure puts two bowls by the fire. Nobody takes the second one.", "Isaure has something to show you"],
    ["de", "Taler", "Kundschafterin, hütet das Feuer", "Isaure stellt zwei Schalen ans Feuer. Die zweite nimmt niemand.", "Isaure möchte dir etwas zeigen"]] as const)("in %s: every word is translated, the residents speak, and no French sentence shows", async (langue, monnaie, metier, moment, montre) => {
    setLocaleForTests(langue);
    const francais = () => screen.queryAllByText(/[éèêàçù]|’(?!s |re |ll |ve |s\.)| le | la | une |pièce|village\./i).map((n) => n.props.children).filter((x) => langue === "en" || !/[Ll]e |’/.test(String(x)));
    await ouvrir(partieVillage({ il_y_a: 12, actifs: [0, 2, 9, 12] }), { liste: true });
    await liste();
    expect(screen.getByTestId("village-pieces")).toHaveTextContent(new RegExp(monnaie));
    expect(screen.getByText(montre)).toBeTruthy();
    expect(francais()).toEqual([]);
    await touch("village-rang-gens");
    expect(screen.getByText(metier)).toBeTruthy();
    await touch("village-gens-isaure");
    expect(screen.getByTestId("village-dit")).toHaveTextContent(moment);
    expect(francais()).toEqual([]);
  });
  test.each(["en", "de"] as const)("in %s, the game receives nothing in French, and what a resident answers is translated", async (langue) => {
    setLocaleForTests(langue);
    await ouvrir(partieVillage({ il_y_a: 40, actifs: [0, 2, 9, 12, 20, 33, 40] }));
    await dit("pret"); await dit("debout", { dessine: ["tour"] });
    const recu = dits().find((d) => d.type === "etat") as unknown as { vie: { change: { texte: string } | null; moment: { texte: string } | null; surprises: { texte: string }[] }; ecran: { moment: { texte: string } | null } };
    const phrases = [recu.vie.change, recu.vie.moment, recu.ecran.moment, ...recu.vie.surprises].flatMap((x) => (x ? [x.texte] : []));
    expect(phrases.length).toBeGreaterThan(0);
    for (const p of phrases) expect(p).not.toMatch(/[éèêàçù]|\b(?:le|les|une|est|dans|avec|pour)\b/);
    await dit("parler", { id: "isaure" });
    expect(String(dits().find((d) => d.type === "parole")!.texte)).not.toMatch(/[éèêàçù]|\b(?:le|les|une|est|dans|avec|pour)\b/);
  });
  test("nothing on the phone and no network: said in one sentence, with a way to try again", async () => {
    mockOnline = false;
    await ouvrir();
    expect(screen.getByText("Le village n’a pas répondu.")).toBeTruthy();
    mockOnline = true;
    await touch("village-relire");
    jeu();
  });
});

describe("the memory tree", () => {
  const entrer = async (o = {}) => { const v = await ouvrir(partieVillage({ il_y_a: 5, actifs: [0, 2, 4] }), { liste: true, ...o }); await liste(); await touch("village-rang-arbre"); return v; };
  const envois = (type: string) => dits().filter((d) => d.type === type) as unknown as { entree: { langue: string; souvenirs: { id: string; jour: string; seance: string | null; page: boolean }[]; masques: string[] } | null; liste: boolean }[];
  test("alone from the list: neither the game's data nor the village, sentences only", async () => {
    await entrer();
    await dit("pret");
    expect(dits().map((d) => d.type)).toEqual(["souvenirs"]);
    expect(screen.getByTestId("village-titre")).toHaveTextContent("Souvenirs");
    expect(screen.queryByTestId("village-basculer")).toBeNull();
    const { entree } = envois("souvenirs")[0]!;
    expect(entree!.souvenirs.map((s) => s.id)).toContain("village ouverture");
    expect(new Set(entree!.souvenirs.filter((s) => s.page).map((s) => s.jour)).size).toBeLessThanOrEqual(1); // the first page of the album is for everybody
    expect(injecte.join()).not.toMatch(/owner-a|secret-token|client_event_id|email|heart|weight/);
    await dit("arbre", { ouvert: true });
    expect(dits().map((d) => d.type)).toEqual(["souvenirs"]); // the same thing is not sent twice
    await dit("arbre", { ouvert: false });
    expect(screen.queryByTestId("village-jeu")).toBeNull();
    await liste();
  });
  test("it only opens a session of the journal, hides only what has the shape of a memory, and plays nothing", async () => {
    const v = await entrer();
    await dit("pret"); await dit("arbre", { ouvert: true });
    for (const id of ["inconnue", "../Settings", "s0 ", ""]) await dit("seance", { id });
    for (const id of ["Settings", "village ../x", "seance <b>"]) await dit("masquer", { id });
    await dit("page", { jour: "2026-12-05" });
    await dit("geste", { n: 1, action: { v: "batir", id: "tour" } });
    await dit("ouvrir", { quoi: "seance" });
    expect(mockNav.navigate).not.toHaveBeenCalled();
    expect([mockServer.gestes(), mockServer.masques]).toEqual([[], []]);
    await dit("masquer", { id: "village ouverture" });
    expect(mockServer.masques).toEqual(["village ouverture"]);
    expect(envois("souvenirs").at(-1)!.entree!.masques).toEqual(["village ouverture"]);
    await dit("remettre", { ids: ["village ouverture"] });
    expect(mockServer.masques).toEqual([]);
    // The account gave the session another identifier than the one it was written with, which the memory keeps.
    mockLogs = (mockLogs as { id: string }[]).map((l) => ({ ...l, id: `compte-${l.id}` }));
    await v.encore();
    await dit("seance", { id: "s0" });
    expect(mockNav.navigate).toHaveBeenCalledWith("SessionDetail", { id: "compte-s0" });
  });
  test("over the game: the game stays, Android's back button goes to the tree, then the village is there again", async () => {
    const appuis: Parameters<typeof BackHandler.addEventListener>[1][] = [], retire = jest.fn();
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_, f) => { appuis.push(f); return { remove: retire }; });
    await ouvrir();
    await dit("pret"); await dit("debout", { dessine: ["tour"] });
    await dit("ouvrir", { quoi: "souvenirs" });
    expect(envois("souvenirs")).toHaveLength(1);
    await dit("arbre", { ouvert: true });
    expect(screen.getByTestId("village-titre")).toHaveTextContent("Souvenirs");
    await act(async () => { appuis.at(-1)!({} as never); });
    expect(dits().at(-1)!.type).toBe("retour");
    await dit("arbre", { ouvert: false });
    expect(retire).toHaveBeenCalled();
    expect(screen.getByTestId("village-titre")).toHaveTextContent("Ton village");
    expect(jeu()).toBeTruthy();
  });
  describe("when it cannot be drawn", () => {
    const ESSAI = "titan.village-arbre.v1", essai = () => AsyncStorage.getItem(ESSAI);
    const vues = () => envois("souvenirs").map((e) => [(e as unknown as { calme: boolean }).calme, e.liste]);
    beforeEach(() => { mockCalme = false; });
    test("the same memories open as a list, once; if that fails too, one sentence", async () => {
      await entrer();
      await dit("pret");
      expect(vues()).toEqual([[false, false]]);
      await dit("arbre", { ouvert: false, echec: true });
      await dit("pret");
      expect(vues()).toEqual([[false, false], [true, true]]);
      expect(envois("souvenirs")[1]!.entree!.souvenirs).toEqual(envois("souvenirs")[0]!.entree!.souvenirs);
      await dit("arbre", { ouvert: false, echec: true });
      expect(screen.queryByTestId("village-jeu")).toBeNull();
      expect(screen.getByText("L’arbre ne s’ouvre pas. Réessaie dans un moment.")).toBeTruthy();
      await liste();
    });
    test("over the game, its page stopped by the phone: the list of memories, then the village as a list", async () => {
      await ouvrir();
      await dit("pret"); await dit("debout", { dessine: ["tour"] }); await dit("ouvrir", { quoi: "souvenirs" });
      expect(vues()).toEqual([[false, false]]);
      await act(async () => { jeu().props.onRenderProcessGone(); });
      await dit("pret");
      expect(vues()).toEqual([[false, false], [true, true]]);
      await dit("arbre", { ouvert: true }); await dit("arbre", { ouvert: false });
      await liste();
    });
    test("a phone that fell while drawing it gets the list next time, until the next version; once open, nothing is remembered", async () => {
      const v = await entrer();
      await dit("pret");
      const garde = await essai();
      expect(garde).not.toBeNull();
      await dit("arbre", { ouvert: true });
      expect(await essai()).toBeNull();
      await v.unmount();
      await AsyncStorage.setItem(ESSAI, garde!);
      injecte.length = 0;
      const w = await entrer();
      await dit("pret");
      expect(vues()).toEqual([[true, true]]);
      expect(await essai()).toBe(garde);
      await w.unmount();
      await AsyncStorage.setItem(ESSAI, JSON.stringify("0.0.1 (1)"));
      injecte.length = 0;
      await entrer();
      await dit("pret");
      expect(vues()).toEqual([[false, false]]);
    });
    test("left before it is there, by the person: neither a list nor a trace", async () => {
      const appuis: Parameters<typeof BackHandler.addEventListener>[1][] = [];
      jest.spyOn(BackHandler, "addEventListener").mockImplementation((_, f) => { appuis.push(f); return { remove: jest.fn() }; });
      await entrer();
      await dit("pret");
      await act(async () => { appuis.at(-1)!({} as never); });
      expect(screen.queryByTestId("village-jeu")).toBeNull();
      expect(await essai()).toBeNull();
    });
  });
  test("a screen reader gets the list of memories at once", async () => {
    jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(true);
    await entrer({ liste: false });
    await dit("pret");
    expect(envois("souvenirs")[0]!.liste).toBe(true);
  });
  test.each(["en", "de"] as const)("in %s", async (langue) => {
    setLocaleForTests(langue);
    await entrer();
    await dit("pret");
    expect(envois("souvenirs")[0]!.entree!.langue).toBe(langue);
  });
  test("no network the first time: one sentence, and the list stays", async () => {
    await ouvrir(undefined, { liste: true, memoire: false });
    await liste();
    mockOnline = false;
    await touch("village-rang-arbre");
    expect(screen.getByText("L’arbre ne s’ouvre pas. Réessaie dans un moment.")).toBeTruthy();
    expect(screen.queryByTestId("village-jeu")).toBeNull();
  });
  test("it never answers: twelve seconds, one sentence, the list; over the game, the game stays", async () => {
    jest.useFakeTimers();
    await entrer();
    await act(async () => { await jest.advanceTimersByTimeAsync(12_100); });
    expect(screen.queryByTestId("village-jeu")).toBeNull();
    expect(screen.getByText("L’arbre ne s’ouvre pas. Réessaie dans un moment.")).toBeTruthy();
    await touch("village-basculer");
    await dit("pret"); await dit("debout", { dessine: ["tour"] });
    await dit("ouvrir", { quoi: "souvenirs" });
    await act(async () => { await jest.advanceTimersByTimeAsync(12_100); });
    expect(jeu()).toBeTruthy();
    expect(envois("souvenirs").at(-1)!.entree).toBeNull();
  });
});

/* Le renard du village : sa tanière garde les trouvailles, et le jeu à part reste fermé. */
describe("the fox's den", () => {
  const batie = (niveau: number) => partieVillage({ il_y_a: 5, actifs: [0, 2, 4], fin: (s) => ({ ...s, batiments: { ...(s.batiments as object), ecurie: 1, renard: niveau } }) });
  test("before it is built, nothing speaks of finds", async () => {
    await ouvrir(batie(0), { liste: true }); await liste();
    expect(screen.queryByTestId("village-rang-taniere")).toBeNull();
  });
  test("its row counts what the fox brought back, and leads to the screen of the den", async () => {
    await ouvrir(batie(1), { liste: true }); await liste();
    expect(await screen.findByText(/^Trouvailles\s:\s\d+\ssur\s80$/)).toBeTruthy();
    await touch("village-rang-taniere");
    expect(mockNav.navigate).toHaveBeenCalledWith("Trouvailles");
  });
  test("its sheet leads there too, and so does the game", async () => {
    await ouvrir(batie(1), { liste: true }); await liste();
    await touch("village-geste"); await touch("village-batir-renard"); await touch("village-trouvailles");
    expect(mockNav.navigate).toHaveBeenCalledWith("Trouvailles");
  });
  test("a game that asks for a den not built is not followed", async () => {
    await ouvrir(batie(0));
    await dit("pret"); await dit("ouvrir", { quoi: "taniere" });
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });
});

describe("the mailbox and the album", () => {
  const vieux = (o = {}) => partieVillage({ il_y_a: 60, actifs: Array.from({ length: 30 }, (_, i) => i * 2), ...o });
  const ANNONCE = { id: "a1", title: "Le village est ouvert", message: "Il t’attend.\nBonne visite.", type: "info", placement: "mailbox", cta_label: "Voir", cta_url: "/titan-plus", starts_at: new Date(Date.now() - 3_600_000).toISOString(), is_active: true, translations: { en: { title: "The village is open", message: "It is waiting for you.", cta_label: "See" } } };
  const rangs = () => screen.queryAllByTestId(/^village-courrier-(?!vide|anciens)/);
  const boite = async () => { await touch("village-rang-boite"); };

  test("the flag counts what is new; one touch shows all the mail; a letter opened is no longer new", async () => {
    await ouvrir(vieux(), { liste: true, annonces: [ANNONCE] });
    await liste();
    const n = Number(/(\d+) courriers? à lire/.exec(JSON.stringify(screen.toJSON()))![1]);
    await boite();
    expect(rangs()[0]).toHaveTextContent(/^Le village est ouvert/);
    expect(rangs()).toHaveLength(n); // what is older than two weeks waits behind one button
    await touch("village-courrier-anciens");
    expect(rangs().length).toBeGreaterThan(n);
    expect(rangs()[0]).toHaveTextContent(/^Le village est ouvert/);
    expect(screen.queryByTestId("village-courrier-anciens")).toBeNull();
    await act(async () => { fireEvent.press(rangs()[0]!); });
    expect(screen.getByTestId("village-lettre")).toHaveTextContent("Il t’attend.Bonne visite.");
    await touch("village-tout-courrier");
    expect(screen.queryAllByText("Pas encore lu")).toHaveLength(n - 1);
    await act(async () => { fireEvent.press(rangs()[0]!); });
    await touch("village-lien");
    expect(mockNav.navigate).toHaveBeenCalledWith("TitanPlus");
  });
  test("TITAN+: a letter asks something; the answer is given once and follows the account", async () => {
    const depart = vieux();
    await ouvrir(depart, { liste: true, plus: true, lettres: [{ id: "joren/matin-ou-soir", jour: VillageMoteur.plus(depart.etat.ouvert, 12) }] });
    await liste();
    await boite();
    await touch("village-courrier-anciens");
    await touch("village-courrier-lettre/joren/matin-ou-soir");
    expect(screen.getAllByTestId(/^village-repondre-/)).toHaveLength(2);
    await touch("village-repondre-soir");
    expect(screen.queryAllByTestId(/^village-repondre-/)).toHaveLength(0);
    expect(screen.getByTestId("village-choisi")).toHaveTextContent(/^Ta réponse : /);
    expect(mockServer.memoire.lettres.find((l) => l.id === "joren/matin-ou-soir")!.choix).toBe("soir");
    expect(mockServer.memoire.bilans.length).toBeGreaterThan(0); // the month that ended came by itself
  });
  test("a resident: what they say, who they are, since when; a building: how long at one's own pace", async () => {
    await ouvrir(vieux({ pieces: 5000, fin: (e: VillageEtatJeu) => ({ ...e, progres: { ...e.progres, etapes: 60 } }) }), { liste: true });
    await liste();
    await touch("village-rang-gens");
    await touch("village-gens-isaure");
    expect(screen.getByTestId("village-dit")).toBeTruthy();
    expect(screen.getByTestId("village-registre")).toHaveTextContent(/^Isaure .+ Au village depuis le .+\.$/);
    await touch("village-rang-batir");
    await act(async () => { fireEvent.press(screen.getAllByTestId(/^village-batir-/)[0]!); });
    expect(screen.getByTestId("village-temps")).toHaveTextContent(/^Environ .+ à ton rythme$/);
  });
  test("the album opens from the tree; without TITAN+, the first page whole, then the only invitation", async () => {
    await ouvrir(vieux(), { liste: true });
    await liste();
    await touch("village-rang-arbre");
    await dit("pret"); await dit("arbre", { ouvert: true });
    const { souvenirs } = (dits().find((d) => d.type === "souvenirs") as unknown as { entree: { souvenirs: { jour: string; page: boolean }[] } }).entree, une = souvenirs.find((s) => s.page)!;
    expect(new Set(souvenirs.filter((s) => s.page).map((s) => s.jour)).size).toBe(1);
    await dit("page", { jour: une.jour });
    expect(screen.getByTestId("village-page")).toBeTruthy();
    expect(screen.queryByTestId("village-page-avant")).toBeNull();
    await touch("village-page-apres");
    expect(screen.getByText("Avec TITAN+, les grands jours de ton village ont leur page.")).toBeTruthy();
    expect(screen.queryByTestId("village-page")).toBeNull();
    expect(mockServer.memoire.pages).toEqual([]);
    expect(screen.queryByTestId("village-voir-plus")).toBeNull(); // an iPhone that sells nothing keeps the sentence without its button
    const android = jest.replaceProperty(Platform, "OS", "android");
    await touch("village-page-avant"); await touch("village-page-apres");
    await touch("village-voir-plus");
    android.restore();
    expect(mockNav.navigate).toHaveBeenCalledWith("TitanPlus");
  });
  test("TITAN+: a page opened is kept by the account, and leads to its session", async () => {
    await ouvrir(vieux(), { liste: true, plus: true });
    await liste();
    await touch("village-rang-arbre");
    await dit("pret"); await dit("arbre", { ouvert: true });
    const { souvenirs } = (dits().find((d) => d.type === "souvenirs") as unknown as { entree: { souvenirs: { jour: string; page: boolean }[] } }).entree, jours = [...new Set(souvenirs.filter((s) => s.page).map((s) => s.jour))].sort();
    expect(jours.length).toBeGreaterThan(1);
    await dit("page", { jour: jours[1] });
    expect(mockServer.memoire.pages).toEqual([jours[1]]);
    await touch("village-page-avant");
    expect(screen.getByTestId("village-page")).toBeTruthy();
  });
  test.each(["en", "de"] as const)("%s: the mail, the resident and the album speak the person's language", async (langue) => {
    setLocaleForTests(langue);
    await ouvrir(vieux(), { liste: true, annonces: [ANNONCE] });
    await liste();
    await boite();
    expect(rangs()[0]).toHaveTextContent(langue === "en" ? /^The village is open/ : /^Le village est ouvert/); // a missing language is read in French
    await touch("village-courrier-anciens");
    await act(async () => { fireEvent.press(rangs().at(-1)!); });
    const mot = screen.getByTestId("village-lettre");
    expect(mot).toHaveTextContent(langue === "en" ? /\b(the|you|I)\b/ : /\b(der|die|das|du|ich)\b/i);
    expect(mot).not.toHaveTextContent(/\b(le|les|tu|est)\b/);
  });
});
