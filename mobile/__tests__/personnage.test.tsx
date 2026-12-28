/* F23 : le personnage qui grandit, dans l'application. Ce que la séance a fait gagner se voit une fois, en grand, puis reste ; le nombre de jours est
   exact ; rien ne paraît tant que le drapeau est fermé. Les règles seules sont vérifiées par tests/personnage.test.mjs. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Animated, Image, StyleSheet } from "react-native";
import { ScenePersonnage } from "../src/components/Personnage";
import { Personnage, PersonnageCalques } from "../src/core";
import { ATLAS_IMAGES } from "../src/core/atlasImages.generated";
import { AIDES, CAPES } from "../src/data/personnage";
import { flagsKey } from "../src/data/flags";
import { setLocaleForTests } from "../src/i18n";
import { forgetAccountCache } from "../src/lib/storage";

const mock = { hameau: null as object | null, logs: [] as Record<string, unknown>[], complete: true, panne: false, enLigne: true, visiteur: false, reduit: false, recu: true, atlas: false, adventure: { owner: "owner-a", selected_world: null, level: 1, xp: 0, campaigns: [] } as object };
const mockHaptic = jest.fn(), mockRelire = jest.fn(), mockShare = jest.fn(async (..._: unknown[]) => undefined), mockAd = jest.fn(async (_: { celebrate: boolean }) => false), mockNav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn(), useNavigation: () => mockNav }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: mock.visiteur }) }));
jest.mock("../src/data/atlas", () => ({ ...jest.requireActual("../src/data/atlas"), useAtlasOuvert: () => mock.atlas, useAtlasBilan: () => null, useAtlas: () => ({ vue: mock.atlas ? { etat: { perso: { nom: "", cape: "braise", aide: "fauteuil" } }, pack: { capes: { braise: { couleur: "#8A3B1C" } } } } : null, statut: "pret", annule: 0 }) }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => ({ logs: mock.logs, active: mock.logs, confirmed: mock.logs, archived: [], coverage: { complete: mock.complete }, isError: mock.panne, isFetching: false, refetch: mockRelire }),
  useProfile: () => ({ data: { level: 1, xp: 0, username: null } }),
  usePrefs: () => ({ weeklyGoalSessions: 7, cadencePauses: [] }),
  useSocial: () => ({ data: undefined }),
  useAdventure: () => ({ data: mock.adventure, isFetchedAfterMount: true, isFetching: false, isError: false }),
  useAdventureAction: () => ({ mutateAsync: jest.fn(async () => ({})) }),
  syncNow: jest.fn(async () => undefined),
}));
jest.mock("../src/data/hameauMoment", () => ({ useMomentHameau: (log: { id: string } | null) => (log ? mock.hameau : null) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [], sending: false }), discard: jest.fn(), retryItem: jest.fn() }));
jest.mock("../src/data/receipts", () => ({ useReceipt: () => (mock.recu ? { log_id: "now", xp: 0, credits: 0, requested_xp: 0, level_after: 1, xp_after: 0, leveled_up: 0, reward_held: false } : null) }));
jest.mock("../src/ads/useSessionInterstitial", () => ({ useSessionInterstitial: () => mockAd }));
jest.mock("../src/lib/review", () => ({ maybeAskForReview: jest.fn(async () => false) }));
jest.mock("../src/lib/haptics", () => ({ haptic: (k: string) => mockHaptic(k) }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => mock.reduit, reducedMotion: () => mock.reduit }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mock.enLigne }));
jest.mock("../src/lib/shareImage", () => ({ ...jest.requireActual("../src/lib/shareImage"), sharePersonnage: (...a: unknown[]) => mockShare(...a) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionResultScreen } = require("../src/screens/session/SessionResultScreen");
const { PersonnageProfil } = require("../src/screens/profile/PersonnageProfil");
const { RangeeJeu } = require("../src/screens/home/RangeeJeu");
const { oublierJeuPourLesEssais } = require("../src/data/jeu");
const { oublierPersonnagePourLesEssais } = require("../src/data/personnage");
/* eslint-enable @typescript-eslint/no-require-imports */

/** Seul drapeau ouvert ici : la ligne de jeu de l'Accueil est la sienne. */
const RangeePersonnage = () => <RangeeJeu jour="2026-12-28" />;
const CLE = "titan.personnage.v1:owner-a";
const seance = (jours: number, id = `d${jours}`, plus: object = {}) => { const d = new Date(Date.now() - jours * 86400000 - 60000).toISOString(); return { id, client_event_id: id, sport: "running", date: d, created_at: d, val: 8, unit: "km", xp: 100, syncStatus: "confirmed", details: { duration: 44 }, ...plus }; };
/** `k` jours actifs, un sur deux ; la séance qui vient d'être faite s'appelle « now ». */
const avant = (k: number) => Array.from({ length: k }, (_, i) => seance((i + 1) * 2));
const apres = (k: number) => [...avant(k - 1), seance(0, "now")];
const plat = (x: unknown): string => (typeof x === "string" ? x : Array.isArray(x) ? x.map(plat).join("") : x && typeof x === "object" ? plat((x as { children?: unknown }).children) : "").replace(/[\u00a0\u202f\u2060]/g, (c) => (c === "\u2060" ? "" : " "));
const texte = () => plat(screen.toJSON());
const garde = async () => JSON.parse((await AsyncStorage.getItem(CLE)) ?? "{}");
let qc = new QueryClient();
const monter = async (node: React.ReactNode, ouvert = true) => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(flagsKey("owner-a"), { flags: { "screens.personnage": ouvert } });
  const vue = render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider>{node}</ToastProvider></SafeAreaProvider></QueryClientProvider>);
  await act(async () => {}); await act(async () => {});
  return vue;
};
const resultat = (ouvert = true) => monter(<><RangeePersonnage /><SessionResultScreen navigation={mockNav} route={{ key: "r", name: "SessionResult", params: { eventId: "now" } }} /></>, ouvert);
/** Ce que le téléphone savait avant la séance : les pièces de `k` jours, déjà montrées. */
const savait = (acquis: number, vu = acquis) => AsyncStorage.setItem(CLE, JSON.stringify({ memoire: { acquis, vu, objets: ["endurance"], vus: ["endurance"] } }));
const terminer = async () => { const t = Date.now(); const horloge = jest.spyOn(Date, "now").mockReturnValue(t + 2000); await act(async () => { fireEvent.press(screen.getByTestId("result-done")); }); horloge.mockRestore(); };
const cache = { includeHiddenElements: true };

beforeEach(async () => {
  await AsyncStorage.clear(); oublierPersonnagePourLesEssais(); oublierJeuPourLesEssais(); setLocaleForTests("fr"); jest.clearAllMocks();
  Object.assign(mock, { hameau: null, logs: [], complete: true, panne: false, enLigne: true, visiteur: false, reduit: true, recu: true, atlas: false });
});

test("drapeau fermé : rien ne paraît, rien n'est gardé, et « Terminer » s'en va", async () => {
  mock.logs = apres(10);
  await resultat(false);
  expect(screen.queryByTestId(/^personnage-|^accueil-personnage/)).toBeNull();
  await terminer();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
});

test("la dixième journée : le sac se pose une fois, en grand, avec la suite et le nombre exact ; l'Accueil monté derrière ne fait rien perdre", async () => {
  await savait(6);
  mock.logs = apres(10);
  await resultat();
  // L'Accueil, ouvert derrière, a déjà retenu la pièce ; elle n'a pas encore été montrée.
  expect((await garde()).memoire).toMatchObject({ acquis: 10, vu: 6 });
  expect(screen.getByTestId("personnage-gagne")).toBeTruthy();
  expect(texte()).toContain("Encore 5 jours actifs");
  await terminer();
  expect(screen.getByTestId("personnage-scene", cache)).toBeTruthy();
  expect(mockNav.navigate).not.toHaveBeenCalled();
  expect((await garde()).memoire).toMatchObject({ acquis: 10, vu: 10 });
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-continuer", cache)); });
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
  // Une pièce gagnée ne finit pas sur une publicité.
  expect(mockAd).toHaveBeenCalledWith({ celebrate: true });
});

test("la même séance rouverte, ou refaite après une suppression, ne rejoue rien", async () => {
  await savait(10);
  mock.logs = apres(10);
  await resultat();
  expect(screen.queryByTestId("personnage-gagne")).toBeNull();
  await terminer();
  expect(screen.queryByTestId("personnage-scene", cache)).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledTimes(1);
});

test("un jour sans pièce dit ce qui s'est rapproché ; une deuxième séance du jour ne compte pas deux fois", async () => {
  await savait(10);
  mock.logs = apres(12);
  const vue = await resultat();
  expect(screen.getByTestId("personnage-rapproche")).toBeTruthy();
  expect(texte()).toContain("Encore 3 jours actifs");
  vue.unmount();
  mock.logs = [...apres(12), seance(0, "matin")];
  await resultat();
  expect(screen.getByTestId("personnage-compte")).toBeTruthy();
  expect(texte()).toContain("Encore 3 jours actifs");
});

test("avant la réponse du serveur, rien n'est annoncé comme gagné ; un journal incomplet n'annonce aucun nombre", async () => {
  await savait(6);
  mock.recu = false;
  mock.logs = [...avant(9), seance(0, "now", { syncStatus: "pending" })];
  const vue = await resultat();
  expect(screen.getByTestId("personnage-attente")).toBeTruthy();
  await terminer();
  expect(screen.queryByTestId("personnage-scene", cache)).toBeNull();
  vue.unmount();
  Object.assign(mock, { recu: true, complete: false, logs: apres(10) });
  await resultat();
  expect(screen.getByTestId("personnage-incomplet")).toBeTruthy();
  expect(screen.getByTestId("personnage-sans-nombre")).toBeTruthy();
  expect(texte()).not.toMatch(/Encore \d+ jour/);
  expect((await garde()).memoire).toMatchObject({ acquis: 6, vu: 6 });
});

test("téléphone neuf : le Profil garde la place de la figure tant que le journal n'est pas entier, puis la montre", async () => {
  Object.assign(mock, { complete: false, logs: avant(1) });
  const vue = await monter(<PersonnageProfil />);
  expect(texte()).toBe("Ton journal arrive encore.Ton personnage t’attend tel quel.");
  expect(screen.queryByTestId(/^personnage-(figure|suivante|silhouette|pieces|partager|date)/, cache)).toBeNull();
  const forme = (id: string) => { const { width, aspectRatio } = StyleSheet.flatten(screen.getAllByTestId(id, cache)[0]!.props.style); return [width, aspectRatio]; }, place = forme("personnage-place");
  expect(await garde()).toEqual({});
  vue.unmount();
  Object.assign(mock, { complete: true, logs: avant(62) });
  await monter(<PersonnageProfil />);
  expect(forme("personnage-figure")).toEqual(place);
  expect((await garde()).memoire).toMatchObject({ acquis: 60, vu: 60 });
});

test("téléphone neuf : hors ligne ou lecture en échec, le Profil le dit et « Réessayer » relit ; l'Accueil et la fin de séance attendent aussi", async () => {
  Object.assign(mock, { complete: false, enLigne: false, logs: apres(2) });
  const a = await monter(<PersonnageProfil />);
  expect(texte()).toContain("Hors ligne. Ton journal n’est pas encore sur cet appareil.");
  a.unmount();
  Object.assign(mock, { enLigne: true, panne: true });
  const b = await monter(<PersonnageProfil />);
  expect(texte()).toContain("Ton journal n’a pas pu être lu.");
  fireEvent.press(screen.getByTestId("journal-reessayer"));
  expect(mockRelire).toHaveBeenCalledTimes(1);
  b.unmount();
  mock.panne = false;
  const c = await monter(<RangeePersonnage />);
  expect(texte()).toContain("Ton journal arrive encore.");
  expect(screen.queryByTestId("personnage-figure", cache)).toBeNull();
  c.unmount();
  await resultat();
  expect(screen.getByTestId("journal-encore")).toBeTruthy();
  expect(screen.queryByTestId(/^personnage-(figure|silhouette|sans-nombre)/, cache)).toBeNull();
});

test("un compte vraiment neuf voit son personnage sans pièce ; un téléphone qui se souvient montre ce qu'il a retenu", async () => {
  mock.logs = [];
  const v = await monter(<PersonnageProfil />);
  expect(screen.getByTestId("personnage-figure")).toBeTruthy();
  v.unmount();
  await savait(60);
  Object.assign(mock, { complete: false, logs: avant(1) });
  await monter(<><PersonnageProfil /><RangeePersonnage /></>);
  expect(screen.getAllByTestId("personnage-figure", cache).length).toBeGreaterThan(0);
  expect(within(screen.getByTestId("accueil-personnage")).getByTestId("personnage-figure", cache)).toBeTruthy();
  expect(screen.queryByTestId(/^journal-/)).toBeNull();
});

test("sans compte, les séances de l'appareil comptent", async () => {
  await savait(0);
  Object.assign(mock, { visiteur: true, recu: false, complete: false, logs: [seance(0, "now", { syncStatus: "pending" })] });
  await resultat();
  expect(screen.getByTestId("personnage-gagne")).toBeTruthy();
  expect(texte()).toContain("Encore 2 jours actifs");
});

test("la scène dure moins de trois secondes, un geste la pose, et elle ne se ferme pas seule", async () => {
  mock.reduit = false;
  await savait(6);
  mock.logs = apres(10);
  await resultat();
  const timing = jest.spyOn(Animated, "timing");
  await terminer();
  const siennes = timing.mock.calls.map(([, c]) => (c.delay ?? 0) + (c.duration ?? 0));
  expect(Math.max(...siennes)).toBeLessThanOrEqual(3000);
  timing.mockRestore();
  const pose = () => StyleSheet.flatten(screen.getByTestId("personnage-apres", cache).props.style).opacity;
  expect(pose()).toBeLessThan(1);
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-abreger", cache)); });
  expect(pose()).toBe(1);
  expect(mockNav.navigate).not.toHaveBeenCalled();
});

test("la scène vibre une fois, légèrement", async () => {
  mock.logs = apres(10);
  const etat = Personnage.etat(mock.logs as never), scene = Personnage.scene(mock.logs.at(-1) as never, mock.logs as never)!;
  expect(etat.piece).toBe("sac");
  await monter(<ScenePersonnage scene={scene} look={{ aide: "baton", cape: "ocre", couleur: CAPES.ocre }} onContinue={jest.fn()} onClose={jest.fn()} />);
  expect(mockHaptic.mock.calls).toEqual([["light"]]);
});

test("le mouvement réduit montre la pièce déjà posée", async () => {
  await savait(6);
  mock.logs = apres(10);
  await resultat();
  await terminer();
  expect(StyleSheet.flatten(screen.getByTestId("personnage-apres", cache).props.style).opacity).toBe(1);
});

test("un ancien joueur reçoit tout d'un coup : l'Accueil ne lui annonce rien de nouveau", async () => {
  mock.logs = avant(120);
  await monter(<RangeePersonnage />);
  expect((await garde()).memoire).toMatchObject({ acquis: 100, vu: 100 });
  expect(texte()).toContain("Encore 30 jours actifs");
  expect(texte()).not.toContain("Nouvelle pièce");
  await act(async () => { fireEvent.press(screen.getByTestId("accueil-personnage")); });
  expect(mockNav.navigate).toHaveBeenCalledWith("Profile");
});

test("compte supprimé pendant que la ligne de l'Accueil est encore là : elle ne réécrit rien, et se tait", async () => {
  mock.logs = avant(10);
  await monter(<RangeePersonnage />);
  expect((await garde()).memoire).toBeTruthy();
  await act(async () => { await forgetAccountCache("owner-a", { keepQueue: false }); });
  await act(async () => {});
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
  expect(screen.queryByTestId("accueil-personnage")).toBeNull();
});

test("une pièce pas encore regardée s'annonce à l'Accueil jusqu'à ce que le Profil soit ouvert", async () => {
  await savait(10, 6);
  mock.logs = avant(10);
  const accueil = await monter(<RangeePersonnage />);
  expect(texte()).toContain("Nouvelle pièce");
  accueil.unmount();
  const profil = await monter(<PersonnageProfil />);
  expect(screen.getByTestId("personnage-neuve")).toBeTruthy();
  profil.unmount();
  await monter(<RangeePersonnage />);
  expect(texte()).not.toContain("Nouvelle pièce");
});

test("Profil : avant et maintenant côte à côte, et une image sans nom, sans date et sans lieu", async () => {
  mock.logs = avant(100);
  await monter(<PersonnageProfil />);
  expect(screen.getByLabelText(/longue cape/)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-date-premier")); });
  expect(texte()).toContain("1 jour actif");
  const image = plat(screen.getByTestId("personnage-image", cache));
  expect(image).toMatch(/100 jours actifs/);
  expect(image).not.toMatch(/\d{4}|running|course|km|owner/i);
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-partager")); });
  expect(mockShare).toHaveBeenCalledTimes(1);
});

test("Profil : la cape et l'aide se choisissent ici tant que l'Atlas est fermé, puis l'Atlas décide", async () => {
  mock.logs = avant(10);
  const vue = await monter(<PersonnageProfil />);
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-pieces")); });
  for (const c of Object.keys(CAPES)) expect(screen.getByTestId(`personnage-cape-${c}`, cache)).toBeTruthy();
  for (const a of AIDES) {
    await act(async () => { fireEvent.press(screen.getByTestId(`personnage-aide-${a}`, cache)); });
    expect((await garde()).apparence.aide).toBe(a);
  }
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-cape-garance", cache)); });
  expect((await garde()).apparence).toEqual({ aide: "lame", cape: "garance" });
  vue.unmount();
  mock.atlas = true;
  await monter(<PersonnageProfil />);
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-pieces")); });
  expect(screen.queryByTestId("personnage-cape-garance", cache)).toBeNull();
  expect(screen.UNSAFE_getAllByProps({ tintColor: PersonnageCalques.teinte("braise") }).length).toBeGreaterThan(0);
});

test("les calques : chacun à sa place sur une toile 3 : 4 qui couvre le cadre, haut ou large", async () => {
  mock.logs = avant(12);
  await monter(<PersonnageProfil />);
  const figure = screen.getByTestId("personnage-figure");
  for (const [l, h] of [[300, 400], [400, 300], [200, 600]] as const) {
    fireEvent(figure, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: l, height: h } } });
    const toile = figure.children[0] as unknown as { props: { style: { width: number; height: number; left: number; top: number } } }, s = toile.props.style;
    expect(s.width / s.height).toBeCloseTo(0.75, 5);
    expect(s.left).toBeLessThanOrEqual(0.01); expect(s.top).toBeLessThanOrEqual(0.01);
    expect(s.left + s.width).toBeGreaterThanOrEqual(l - 0.01); expect(s.top + s.height).toBeGreaterThanOrEqual(h - 0.01);
  }
  const vus = within(figure).UNSAFE_getAllByType(Image).map((i) => i.props.source), attendus = PersonnageCalques.calques(4, "aucune", ["endurance"]).map((c) => ATLAS_IMAGES[c.image]);
  expect(vus).toEqual(attendus);
  expect(attendus.every(Boolean)).toBe(true);
});

test("zéro jour : une phrase simple, aucun reproche ; et dans les trois langues, aucun mot oublié", async () => {
  for (const langue of ["fr", "en", "de"] as const) for (const k of [0, 1, 10, 100, 365, 731]) {
    setLocaleForTests(langue); oublierPersonnagePourLesEssais(); await AsyncStorage.clear();
    mock.logs = avant(k);
    const vue = await monter(<PersonnageProfil />);
    expect(texte()).not.toMatch(/personnage\.|[{}]|NaN|undefined/);
    expect(screen.getByTestId(k > 730 ? "personnage-toutes" : "personnage-suivante")).toBeTruthy();
    vue.unmount();
  }
});

/** F24 se branche ici : une source facultative. Un faux hameau suffit à tenir le contrat (src/data/hameauMoment.ts). */
const vu = jest.fn();
const fauxHameau = () => {
  const { Text } = require("react-native"); // eslint-disable-line @typescript-eslint/no-require-imports
  return { ligne: "Le moulin tourne", detail: "Encore 4 jours actifs", vu, Scene: ({ onContinue }: { onContinue: () => void }) => <Text testID="hameau-scene" onPress={onContinue}>Le moulin</Text> };
};

test("le hameau seul, personnage fermé : sa ligne, puis sa scène, une fois ; aucune publicité derrière", async () => {
  mock.logs = apres(10); mock.hameau = fauxHameau();
  await resultat(false);
  expect(screen.getByTestId("result-hameau")).toBeTruthy();
  expect(texte()).toContain("Le moulin tourne");
  await terminer();
  expect(vu).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.press(screen.getByTestId("hameau-scene")); });
  expect(screen.queryByTestId("hameau-scene")).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
  expect(mockAd).toHaveBeenCalledWith({ celebrate: true });
});

test("les deux ouverts : le personnage en grand, le hameau en une ligne ; un jour sans pièce, le hameau prend la grande scène", async () => {
  await savait(6);
  mock.logs = apres(10); mock.hameau = fauxHameau();
  const vue = await resultat();
  expect(screen.getByTestId("result-hameau")).toBeTruthy();
  await terminer();
  expect(screen.getByTestId("personnage-scene", cache)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("personnage-continuer", cache)); });
  expect(vu).not.toHaveBeenCalled();
  expect(mockNav.navigate).toHaveBeenCalledTimes(1);
  vue.unmount();
  mock.logs = apres(11);
  await resultat();
  expect(screen.getByTestId("personnage-rapproche")).toBeTruthy();
  await terminer();
  expect(screen.getByTestId("hameau-scene")).toBeTruthy();
  expect(screen.queryByTestId("personnage-scene", cache)).toBeNull();
});

test("un petit changement au hameau n'a que sa ligne : aucune grande scène, l'écran se ferme tout de suite", async () => {
  mock.logs = apres(10); mock.hameau = { ligne: "Le moulin tourne" };
  await resultat(false);
  expect(screen.getByTestId("result-hameau")).toBeTruthy();
  await terminer();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
});

test("le hameau ne dit rien avant la réponse du serveur ; absent, il ne change rien", async () => {
  mock.recu = false; mock.logs = apres(10).map((l) => (l.id === "now" ? { ...l, syncStatus: "pending" } : l)); mock.hameau = fauxHameau();
  const vue = await resultat(false);
  expect(screen.queryByTestId("result-hameau")).toBeNull();
  await terminer();
  expect(mockNav.navigate).toHaveBeenCalledTimes(1);
  vue.unmount();
  // Le vrai hameau, drapeau fermé : rien, même pour une séance confirmée.
  const vrai = jest.requireActual("../src/data/hameauMoment"), lu = jest.fn(), Lire = () => { lu(vrai.useMomentHameau(mock.logs.at(-1), mock.logs)); return null; };
  mock.logs = apres(10);
  await monter(<Lire />);
  expect(lu).toHaveBeenCalled();
  expect(lu.mock.calls.every(([x]) => x === null)).toBe(true);
});
