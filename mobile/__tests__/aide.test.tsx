/* L'Aide (L7 : AID-01) : chercher, dix questions, un seul « Nous écrire ». Les réponses sont dans l'app et se lisent hors ligne. */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setLocaleForTests, t } from "../src/i18n";
import settings from "../src/i18n/messages/settings";
import { composeMail } from "../src/lib/feedback";
import { HelpScreen } from "../src/screens/settings/HelpScreen";

const go = jest.fn();
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, bottom: 16, left: 0, right: 0 } };
const show = () => render(<SafeAreaProvider initialMetrics={metrics}><HelpScreen navigation={{ navigate: go } as never} route={{ key: "h", name: "Help" } as never} /></SafeAreaProvider>);
beforeEach(() => { go.mockClear(); setLocaleForTests("fr"); });
afterEach(() => setLocaleForTests("fr"));

test("dix questions, un seul bouton pour écrire ; une réponse à la fois, dans une feuille", () => {
  show();
  expect(screen.getAllByTestId(/^help-q\d+$/)).toHaveLength(10);
  expect(screen.getAllByText("Nous écrire")).toHaveLength(1);
  expect(screen.queryByTestId("help-answer")).toBeNull();
  fireEvent.press(screen.getByTestId("help-q1"));
  expect(screen.getByTestId("help-answer").props.children).toMatch(/gardée sur ce téléphone/);
  expect(screen.getAllByText("Nous écrire")).toHaveLength(1);
  fireEvent.press(screen.getByTestId("help-write"));
  expect(go).toHaveBeenCalledWith("Feedback");
});

test("ACC-14 : le calcul de l'XP est expliqué ici, avec ses plafonds, et mène à toutes les règles", () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  show();
  fireEvent.press(screen.getByTestId("help-q3"));
  expect(String(screen.getByTestId("help-answer").props.children).replace(/\s/g, " ")).toMatch(/durée et ton ressenti.*10 XP.*1 800 XP par jour et 9 600 par semaine/);
  fireEvent.press(screen.getByTestId("help-xp-rules"));
  expect(open.mock.calls[0]![0]).toMatch(/\/niveaux-et-xp$/);
  open.mockRestore();
});

test("chercher : les accents et les majuscules ne comptent pas, la réponse compte aussi ; sans résultat, une phrase", () => {
  show();
  const chercher = (mots: string) => { fireEvent.changeText(screen.getByTestId("help-search"), mots); return screen.queryAllByTestId(/^help-q\d+$/).map((x) => x.props.testID); };
  expect(chercher("CREDITS")).toContain("help-q7");
  expect(chercher("harcele")).toEqual(["help-q10"]);
  expect(chercher("ressenti")).toEqual(["help-q3"]);
  expect(screen.queryByTestId("help-center")).toBeNull();
  expect(chercher("zzz")).toEqual([]);
  expect(screen.getByTestId("help-none")).toBeTruthy();
  expect(screen.getByTestId("help-write")).toBeTruthy();
  expect(chercher("")).toHaveLength(10);
});

test("AID-02 : questions, puis contact ; aucune visite ni guide. L'aide du site, le recours et À propos restent à un toucher", () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  show();
  fireEvent.press(screen.getByTestId("help-about"));
  expect(go).toHaveBeenLastCalledWith("About");
  expect(screen.queryByText(/visite|guide|Bien démarrer/i)).toBeNull();
  const ordre = screen.getAllByTestId(/^help-(q\d+|write|center|contest|web|about)$/).map((x) => x.props.testID);
  expect(ordre).toEqual([...Array.from({ length: 10 }, (_, i) => `help-q${i + 1}`), "help-write", "help-center", "help-contest", "help-about"]);
  expect(screen.getByText("Toutes les réponses, les votes et les idées")).toBeTruthy();
  fireEvent.press(screen.getByTestId("help-center"));
  fireEvent.press(screen.getByTestId("help-contest"));
  expect(open.mock.calls.map((c) => c[0])).toEqual(["https://titan-app.fr/service", "https://titan-app.fr/recours"]);
  open.mockRestore();
});

test.each([
  ["club", 11, "Un club se crée sur titan-app.fr. Tu le rejoins ensuite ici.", "https://titan-app.fr/chat#clubs"],
  ["créer un club", 11, "Un club se crée sur titan-app.fr. Tu le rejoins ensuite ici.", "https://titan-app.fr/chat#clubs"],
  ["resultat defi", 12, "Les résultats se lisent sur titan-app.fr, dans Communauté, Défis.", "https://titan-app.fr/chat#defis"],
  ["faction", 14, "Elles sont sur titan-app.fr, dans le Carnet de l’Aventure.", "https://titan-app.fr/adventure#carnet"],
  ["distinctions", 14, "Elles sont sur titan-app.fr, dans le Carnet de l’Aventure.", "https://titan-app.fr/adventure#carnet"],
])("NAV-10 : chercher « %s » trouve où cela se fait, et y mène", (mots, n, phrase, adresse) => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  show();
  // Au repos, l'Aide garde ses dix questions : ces réponses attendent que l'on cherche.
  expect(screen.queryByTestId(`help-q${n}`)).toBeNull();
  fireEvent.changeText(screen.getByTestId("help-search"), mots);
  fireEvent.press(screen.getByTestId(`help-q${n}`));
  expect(String(screen.getByTestId("help-answer").props.children)).toBe(phrase);
  fireEvent.press(screen.getByTestId("help-site"));
  expect(open.mock.calls).toEqual([[adresse]]);
  open.mockRestore();
});

test("R12 : chercher ses vues enregistrées mène dans l'application, sans lien vers le site", () => {
  show();
  expect(screen.queryByTestId("help-q13")).toBeNull();
  fireEvent.changeText(screen.getByTestId("help-search"), "vues enregistrées");
  fireEvent.press(screen.getByTestId("help-q13"));
  expect(String(screen.getByTestId("help-answer").props.children)).toBe("Dans Progrès, touche Comparer, puis ouvre une analyse. Tes vues sont en dessous.");
  expect(screen.queryByTestId("help-site")).toBeNull();
});

test("les réponses existent dans les trois langues, sans nommer un magasin (un iPhone les lit aussi)", () => {
  for (const langue of ["fr", "en", "de"] as const) {
    const textes = settings[langue] as unknown as Record<string, string>;
    for (let n = 1; n <= 14; n++) expect(textes[`settings.help.q${n}`] && textes[`settings.help.a${n}`]).toBeTruthy();
    expect(Object.entries(textes).filter(([k]) => /^settings\.help\.[qa]\d/.test(k)).map(([, v]) => v).join(" ")).not.toMatch(/Google Play|App Store|Android|€/);
  }
});

test("une question de compte ou de données part avec son sujet", () => {
  expect(composeMail("account", "Je veux changer mon adresse.", null, "iOS").subject).toBe("TITAN iOS — Compte ou données");
  expect(t("settings.feedback.account")).toBe("Mon compte");
});
