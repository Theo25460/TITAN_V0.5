/* Personnaliser (L7 : PRF-08, 09, 10, AVE-16). Les crédits viennent de l'entraînement : ces essais fixent ce que la personne lit après un
   échange. Un objet n'est dit « à toi » et porté que si le serveur a accepté l'échange, puis le changement d'apparence. */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Cime } from "../src/core";
import { setLocaleForTests } from "../src/i18n";
import { AtelierScreen } from "../src/screens/profile/AtelierScreen";

const mockDire = jest.fn(), mockPurchase = jest.fn(), mockAppearance = jest.fn(), mockAvatar = jest.fn(), mockAlert = jest.fn(), mockNavigate = jest.fn(), mockSetOptions = jest.fn();
const ITEMS = () => [
  { id: "cos_frame_base", slot: "frame", cosmetic: "base", name: "Cadre Classique", unlock: "default", price: 0, owned: true, min_level: 1, permanent: true },
  { id: "frame-ember", slot: "frame", cosmetic: "ember", name: "Cadre Braise", unlock: "credits", price: 120, owned: false, min_level: 1, permanent: false },
  { id: "frame-aurora", slot: "frame", cosmetic: "aurora", name: "Cadre Aurore", unlock: "plus", price: 0, owned: false, min_level: 1, permanent: false },
  { id: "frame-titan", slot: "frame", cosmetic: "titan", name: "Cadre Titan", unlock: "rank", price: 0, owned: false, min_level: 9, permanent: false },
  { id: "map-dusk", slot: "map", cosmetic: "map-dusk", name: "Crépuscule", unlock: "credits", price: 200, owned: false, min_level: 1, permanent: false },
  { id: "card-forge", slot: "card", cosmetic: "card-forge", name: "Carte Forge", unlock: "credits", price: 90, owned: true, min_level: 1, permanent: true },
];
const mockAtelier = { credits: 300, week_credits: 40, week_credit_cap: 200, level: 4, appearance: { frame: "base" } as Record<string, string>, items: ITEMS() };
let mockLu: { data?: unknown; isLoading?: boolean; error?: unknown } = {};
let mockVue: { avatar?: string; portraits?: Record<string, number> } = { avatar: "scout" };
const mockRelire = jest.fn();
let mockSellsPlus = false, mockOnline = true, mockOwner = "owner-a";
jest.mock("../src/lib/appleBilling", () => {
  const actual = jest.requireActual("../src/lib/appleBilling");
  return Object.defineProperty({ ...actual }, "IOS_BILLING_BUILD", { get: () => mockSellsPlus });
});
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate, setOptions: mockSetOptions }) }));
jest.mock("@tanstack/react-query", () => ({ ...jest.requireActual("@tanstack/react-query"), useQueryClient: () => ({ invalidateQueries: jest.fn(async () => undefined) }) }));
jest.mock("../src/data/hooks", () => ({
  keys: { atelier: (o: string) => ["atelier", o], profile: (o: string) => ["profile", o], adventure: (o: string) => ["adventure", o] },
  useAtelier: () => ({ isLoading: false, isRefetching: false, refetch: mockRelire, ...mockLu }),
  useAdventure: () => ({ data: { level: 4, selected_world: "marees", ...mockVue } }), useProfile: () => ({ data: { username: "Alex", appearance: {} } }),
  useAdventureAction: () => ({ mutateAsync: mockAvatar }), useLogs: () => ({ active: [] }),
}));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline }));
jest.mock("../src/ui/Message", () => ({ useMessage: () => mockDire }));
jest.mock("../src/components/RpgBonusCard", () => ({ RpgBonusCard: () => { const { View } = require("react-native"); return <View testID="bonus" />; } }));
jest.mock("../src/components/Dialog", () => ({ Alert: { alert: (...args: unknown[]) => mockAlert(...args) } }));
jest.mock("../src/data/api", () => ({ purchaseItem: (...a: unknown[]) => mockPurchase(...a), setAppearance: (...a: unknown[]) => mockAppearance(...a) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, bottom: 16, left: 0, right: 0 } };
const page = () => <SafeAreaProvider initialMetrics={metrics}><AtelierScreen /></SafeAreaProvider>;
const ouvrir = (genre?: "frame" | "map" | "card") => { const v = render(page()); if (genre) fireEvent.press(screen.getByTestId(`atelier-genre-${genre}`)); return v; };
const textes = () => { const out: string[] = []; const lire = (x: unknown): void => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach(lire); else if (x && typeof x === "object") lire((x as { children?: unknown }).children); }; lire(screen.toJSON()); return out.join(" "); };
type Bouton = { text: string; onPress?: () => Promise<void> };
const demande = () => mockAlert.mock.calls.at(-1) as [string, string, Bouton[]];
const accepter = async () => { await act(async () => { await demande()[2].find((b) => b.text === "Débloquer et choisir")!.onPress!(); }); };
async function echanger() {
  ouvrir("frame");
  fireEvent.press(screen.getByTestId("atelier-preview-frame-ember"));
  expect(screen.getByText("120 crédits. Il t’en restera 180.")).toBeTruthy();
  expect(mockPurchase).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId("atelier-debloquer"));
  expect(mockAlert).toHaveBeenCalledTimes(1);
  expect(demande().slice(0, 2)).toEqual(["Débloquer « Braise » ?", "120 crédits. Il t’en restera 180."]);
  await accepter();
}

beforeEach(() => { jest.resetAllMocks(); setLocaleForTests("fr"); mockSellsPlus = false; mockOnline = true; mockOwner = "owner-a"; mockAtelier.credits = 300; mockAtelier.items = ITEMS(); mockLu = { data: mockAtelier }; mockVue = { avatar: "scout" }; });

test("PRF-08, AVE-16 : l'aperçu reste en haut, à 160 points au moins ; quatre catégories, une grille", () => {
  ouvrir();
  const portrait = StyleSheet.flatten(within(screen.getByTestId("atelier-scene")).getByTestId("avatar").props.style);
  expect(portrait.width).toBeGreaterThanOrEqual(160);
  expect(screen.getAllByTestId(/^atelier-genre-/).map((x) => x.props.testID)).toEqual(["portrait", "frame", "map", "card"].map((g) => `atelier-genre-${g}`));
  expect(screen.getByTestId("atelier-objets-portrait")).toBeTruthy();
  for (const genre of ["frame", "map", "card"] as const) {
    fireEvent.press(screen.getByTestId(`atelier-genre-${genre}`));
    expect(screen.getByTestId(`atelier-objets-${genre}`)).toBeTruthy();
    expect(screen.getByTestId("atelier-scene")).toBeTruthy();
  }
});

test("PRF-08 : trois colonnes ; deux sur un écran étroit ou en grand texte", () => {
  const ecran = jest.spyOn(require("react-native"), "useWindowDimensions");
  for (const [width, fontScale, largeur] of [[412, 1, "33.33%"], [360, 1, "33.33%"], [320, 1, "50%"], [412, 2, "50%"]] as const) {
    ecran.mockReturnValue({ width, height: 800, scale: 2, fontScale });
    const v = ouvrir();
    expect(StyleSheet.flatten(screen.getByTestId("atelier-preview-scout").props.style).width).toBe(largeur);
    v.unmount();
  }
  ecran.mockRestore();
});

test("PRF-09, 10 : une mention par objet, et aucune liste de ce que l'objet ne donne pas", () => {
  ouvrir("frame");
  const dits = screen.getAllByTestId(/^atelier-preview-/).map((x) => x.props.accessibilityLabel);
  expect(dits).toEqual(["Classique, Choisi", "Braise, 120 crédits", "Aurore, À débloquer", "Titan, Niveau 9"]);
  expect(textes()).not.toMatch(/Purement visuel|aucun avantage|compte à rebours|rotation/i);
});

test("un objet échangé puis refusé à porter est à toi, et la phrase dit comment l'utiliser", async () => {
  mockPurchase.mockResolvedValue(undefined);
  mockAppearance.mockRejectedValue(new Error("NETWORK"));
  await echanger();
  expect(mockPurchase).toHaveBeenCalledWith("owner-a", "frame-ember");
  expect(mockAppearance).toHaveBeenCalledWith("owner-a", "frame", "frame-ember");
  expect(mockDire.mock.calls).toEqual([[{ text: "Braise est à toi. Touche « Choisir » pour l’utiliser." }]]);
});

test("un objet échangé et porté se dit en une phrase", async () => {
  mockPurchase.mockResolvedValue(undefined);
  mockAppearance.mockResolvedValue(undefined);
  await echanger();
  expect(mockDire.mock.calls).toEqual([[{ text: "Braise est à toi." }]]);
});

test("un échange refusé n'essaie pas de porter l'objet et explique le refus", async () => {
  mockPurchase.mockRejectedValue(new Error("INSUFFICIENT_CREDITS"));
  await echanger();
  expect(mockAppearance).not.toHaveBeenCalled();
  expect(mockDire).toHaveBeenCalledTimes(1);
  expect(mockDire.mock.calls[0][0].text).not.toMatch(/est à toi/);
});

test("le solde insuffisant permet l'essai et dit le chemin restant, sans bouton", () => {
  mockAtelier.credits = 20;
  ouvrir("frame");
  fireEvent.press(screen.getByTestId("atelier-preview-frame-ember"));
  expect(screen.getByText("Il manque 100 crédits, soit environ 3 séances.")).toBeTruthy();
  expect(screen.queryByTestId("atelier-debloquer")).toBeNull();
  expect(mockAlert).not.toHaveBeenCalled();
});

test("une pièce acquise se choisit sans second échange", async () => {
  mockAppearance.mockResolvedValue(undefined);
  ouvrir("card");
  fireEvent.press(screen.getByTestId("atelier-preview-card-forge"));
  await act(async () => { fireEvent.press(screen.getByTestId("atelier-choisir")); });
  expect(mockPurchase).not.toHaveBeenCalled();
  expect(mockAppearance).toHaveBeenCalledWith("owner-a", "card", "card-forge");
});

/** Les images du village sont là, comme après leur arrivée dans mobile/assets/portraits/. */
const NIVEAUX = { fox: 1, campfire: 3, mill: 6, watchtower: 10, golden_tree: 15 };
const images = () => { Cime.VILLAGE.splice(0, 9, ...Object.keys(NIVEAUX)); };
const DEPART = [...Cime.VILLAGE];
afterEach(() => { Cime.VILLAGE.splice(0, 9, ...DEPART); });
const proposes = () => screen.getAllByTestId(/^atelier-preview-/).map((x) => x.props.accessibilityLabel);

test("les cinq portraits peints ne sont plus proposés ; qui en porte un le garde, et le quitter se dit avant", () => {
  ouvrir();
  expect(proposes()).toEqual(["Ma montagne, Choisi"]);
  screen.unmount();
  mockVue = { avatar: "keeper" };
  ouvrir();
  expect(proposes()).toEqual(["Ma montagne, À toi", "La Gardienne, Choisi"]);
  fireEvent.press(screen.getByTestId("atelier-preview-scout"));
  expect(screen.getByText("Si tu changes, ton portrait actuel ne reviendra pas.")).toBeTruthy();
});

test("les images du village attendent que le serveur les accepte, et se nomment dans les trois langues", () => {
  images();
  ouvrir();
  expect(proposes()).toEqual(["Ma montagne, Choisi"]);
  screen.unmount();
  mockVue = { avatar: "scout", portraits: NIVEAUX };
  for (const [langue, noms] of [["fr", ["Ma montagne", "Le renard", "Le feu de camp", "Le moulin", "La tour de guet", "L’arbre doré"]], ["en", ["My mountain", "The fox", "The campfire", "The mill", "The watchtower", "The golden tree"]], ["de", ["Mein Berg", "Der Fuchs", "Das Lagerfeuer", "Die Mühle", "Der Wachturm", "Der goldene Baum"]]] as const) {
    setLocaleForTests(langue);
    ouvrir();
    expect(proposes().map((x) => x.split(", ")[0])).toEqual(noms);
    screen.unmount();
  }
});

test("le portrait se choisit ici ; un portrait hors de portée dit combien de niveaux il manque", async () => {
  images();
  mockVue = { avatar: "scout", portraits: NIVEAUX };
  mockAvatar.mockResolvedValue({});
  ouvrir();
  const verrouille = screen.getAllByTestId(/^atelier-preview-/).find((x) => /, Niveau \d+$/.test(x.props.accessibilityLabel))!;
  fireEvent.press(verrouille);
  expect(screen.getByText(/^Encore \d+ niveaux? à gagner\.$/)).toBeTruthy();
  expect(screen.queryByTestId("atelier-choisir")).toBeNull();
  const libre = screen.getAllByTestId(/^atelier-preview-/).find((x) => /, À toi$/.test(x.props.accessibilityLabel))!;
  fireEvent.press(libre);
  await act(async () => { fireEvent.press(screen.getByTestId("atelier-choisir")); });
  expect(mockAvatar).toHaveBeenCalledWith({ action: "avatar", params: { avatar: libre.props.testID.replace("atelier-preview-", "") } });
});

test("une pièce prêtée par TITAN+ se choisit, ou se garde contre des crédits", async () => {
  mockAtelier.items = ITEMS().map((i) => (i.id === "frame-ember" ? { ...i, owned: true, plus_access: true } : i));
  ouvrir("frame");
  expect(screen.getByTestId("atelier-preview-frame-ember").props.accessibilityLabel).toBe("Braise, TITAN+");
  fireEvent.press(screen.getByTestId("atelier-preview-frame-ember"));
  expect(screen.getByText("Prêté par TITAN+. À toi pour 120 crédits.")).toBeTruthy();
  expect(screen.getByTestId("atelier-choisir")).toBeTruthy();
  fireEvent.press(screen.getByTestId("atelier-garder"));
  expect(demande()[0]).toBe("Débloquer « Braise » ?");
});

test("hors ligne : on essaie, rien ne part et rien n'est débité", () => {
  mockOnline = false;
  ouvrir("frame");
  fireEvent.press(screen.getByTestId("atelier-preview-frame-ember"));
  fireEvent.press(screen.getByTestId("atelier-debloquer"));
  expect(mockAlert).not.toHaveBeenCalled();
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Il faut le réseau pour débloquer. Tes crédits restent intacts." });
});

test("le compte change pendant la question : l'ancien accord n'achète rien", async () => {
  const v = ouvrir("frame");
  fireEvent.press(screen.getByTestId("atelier-preview-frame-ember"));
  fireEvent.press(screen.getByTestId("atelier-debloquer"));
  mockOwner = "owner-b";
  v.rerender(page());
  await accepter();
  expect(mockPurchase).not.toHaveBeenCalled();
});

test("le compte change pendant l'envoi : la réponse d'avant ne dit rien", async () => {
  let finir!: () => void;
  mockAppearance.mockReturnValue(new Promise<void>((ok) => { finir = ok; }));
  const v = ouvrir("card");
  fireEvent.press(screen.getByTestId("atelier-preview-card-forge"));
  await act(async () => { fireEvent.press(screen.getByTestId("atelier-choisir")); });
  mockOwner = "owner-b";
  v.rerender(page());
  await act(async () => { finir(); });
  expect(mockDire).not.toHaveBeenCalled();
});

test("les crédits : la semaine et son plafond, puis d'où ils viennent, dans une feuille", () => {
  ouvrir();
  const { headerRight } = mockSetOptions.mock.calls.at(-1)![0];
  const solde = render(headerRight());
  expect(solde.getByTestId("atelier-credits").props.accessibilityLabel).toBe("300 crédits, voir d’où ils viennent");
});

test("les objets ne sont pas arrivés : la panne se dit et se relit ; les portraits restent", () => {
  mockLu = { data: undefined, error: new Error("NETWORK") };
  ouvrir();
  expect(screen.getByTestId("atelier-objets-portrait")).toBeTruthy();
  fireEvent.press(screen.getByTestId("atelier-genre-frame"));
  fireEvent.press(screen.getByText("Réessayer"));
  expect(mockRelire).toHaveBeenCalled();
});

// D8 : la vidéo récompensée garde sa place dans cet écran, sur iPhone, derrière le même drapeau (RpgBonusCard le lit).
test("la place de la vidéo récompensée ne change pas", () => {
  ouvrir();
  expect(screen.getByTestId("bonus")).toBeTruthy();
});

// E4.1 (REPO-B1-20): a TITAN+ piece said « TITAN+ · bientôt » with no way out, while TITAN+ is on sale on Android since 19/11.
// (The Jest preset renders as iOS.) An iPhone build without App Store purchases never announces TITAN+; a build that sells it
// — like Android — says the piece comes with TITAN+ and leads to the offer.
test("iPhone build without purchases: a TITAN+ piece stays « to unlock », without a way to an offer it cannot sell", () => {
  ouvrir("frame");
  fireEvent.press(screen.getByTestId("atelier-preview-frame-aurora"));
  expect(screen.getByTestId("atelier-preview-frame-aurora").props.accessibilityLabel).toBe("Aurore, À débloquer");
  expect(screen.queryByText(/bientôt|TITAN\+/)).toBeNull();
  expect(screen.queryByTestId("atelier-see-plus")).toBeNull();
});

test("a build that sells TITAN+: the piece says it comes with TITAN+ and leads to the offer", () => {
  mockSellsPlus = true;
  ouvrir("frame");
  expect(screen.getByTestId("atelier-preview-frame-aurora").props.accessibilityLabel).toBe("Aurore, TITAN+");
  fireEvent.press(screen.getByTestId("atelier-preview-frame-aurora"));
  fireEvent.press(screen.getByTestId("atelier-see-plus"));
  expect(mockNavigate).toHaveBeenCalledWith("TitanPlus");
});
