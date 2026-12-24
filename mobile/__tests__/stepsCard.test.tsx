/* The QG steps card and the steps screen: a real number with its ring and source, an honest "no number" (never 0), TITAN's own counter
   offered first, Santé Connect second, nothing when there is nothing to say. The hook is replaced by a fixed answer. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { summarize, type DayRow } from "../src/lib/steps";
import { navigateHref } from "../src/navigation/href";

const mockNavigate = jest.fn();
const mockSteps: { value: Record<string, unknown> } = { value: {} };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("../src/data/steps", () => ({ useSteps: () => mockSteps.value }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { StepsCard } = require("../src/components/StepsCard");
const { StepsScreen } = require("../src/screens/steps/StepsScreen");
const { CompteurPas } = require("../src/screens/settings/CompteurPas");
const Dialog = require("../src/components/Dialog");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
/* eslint-enable @typescript-eslint/no-require-imports */

const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
const own = (over: Record<string, unknown> = {}) => ({ supported: true, enabled: false, permission: "unknown", live: false, startedAt: null, partialFirstDay: false, estimatedToday: 0, enable: jest.fn(async () => "granted"), disable: jest.fn(), clear: jest.fn(), ...over });
const base = (rows: DayRow[], goal: number | null, over: Record<string, unknown> = {}) => ({
  view: summarize(rows, today, goal), source: rows.some((r) => r.day === today) ? "health_connect" : null, goal, setGoal: jest.fn(), refresh: jest.fn(), syncing: false, error: null, connected: true, loading: false, hasAny: rows.length > 0, failed: false, own: own(), ...over,
});
const metrics = { frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const screenOf = () => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><StepsScreen /></ToastProvider></SafeAreaProvider>);

beforeEach(() => mockNavigate.mockClear());

describe("QG steps card", () => {
  test("shows today's number with its goal and opens the detail on tap", () => {
    mockSteps.value = base([{ day: today, steps: 6500, updatedAt: "2026-11-02T09:00:00Z" }], 10000);
    render(<StepsCard />);
    expect(screen.getByText("6 500")).toBeTruthy();
    expect(screen.getByText(/sur 10 000 · ≈ 4,9 km/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("steps-card"));
    expect(mockNavigate).toHaveBeenCalledWith("Steps");
  });

  test("TITAN's own counter says it is live, and the sentence says where the number comes from", () => {
    mockSteps.value = base([{ day: today, steps: 1234, sources: ["titan"] }], 8000, { source: "titan", own: own({ enabled: true, permission: "granted", live: true }) });
    render(<StepsCard />);
    expect(screen.getByTestId("steps-live")).toBeTruthy();
    expect(screen.getByTestId("steps-freshness").props.children.join("")).toMatch(/Compteur de ton téléphone/);
    expect(screen.getAllByText(/En direct/)).toHaveLength(1); // said once: the badge
  });

  test("a delayed source is never called live", () => {
    mockSteps.value = base([{ day: today, steps: 900, updatedAt: "2020-01-01T10:00:00Z" }], null);
    render(<StepsCard />);
    expect(screen.queryByTestId("steps-live")).toBeNull();
    expect(screen.getByTestId("steps-freshness").props.children.join("")).toMatch(/Santé Connect · Données anciennes/);
  });

  test("no number today is said plainly and is never shown as zero", () => {
    mockSteps.value = base([{ day: "2020-01-01", steps: 4000 }], null);
    render(<StepsCard />);
    expect(screen.getByText("Pas de chiffre pour aujourd’hui pour le moment.")).toBeTruthy();
    expect(screen.queryByText("0")).toBeNull();
  });

  test("first, the invitation is TITAN's own counter, with the permission explained only if it was refused", () => {
    const enable = jest.fn(async () => "granted");
    mockSteps.value = base([], null, { hasAny: false, own: own({ enable }) });
    render(<StepsCard />);
    expect(screen.getByText(/Sans compte tiers/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("steps-start-open"));
    expect(enable).toHaveBeenCalled();
    expect(screen.queryByText(/activité physique/)).toBeNull();
  });

  // Jest's react-native preset answers "ios" by default: the Android cases say so, the iPhone ones are checked next to them (E5).
  const onOS = (os: "ios" | "android", run: () => void) => {
    const RN = require("react-native");
    const before = RN.Platform.OS;
    RN.Platform.OS = os;
    try { run(); } finally { RN.Platform.OS = before; }
  };

  test("a refused permission is explained and says what to do (Android settings, or Réglages › TITAN on iPhone)", () => {
    mockSteps.value = base([], null, { hasAny: false, own: own({ permission: "blocked" }) });
    onOS("android", () => {
      render(<StepsCard />);
      expect(screen.getByText(/réglages d’Android/)).toBeTruthy();
    });
    onOS("ios", () => {
      render(<StepsCard />);
      expect(screen.getByText(/Mouvements et forme.*Réglages › TITAN/)).toBeTruthy();
    });
  });

  test("on an Android phone without the sensor, Santé Connect is offered, with the no-reward promise", () => {
    mockSteps.value = base([], null, { hasAny: false, connected: false, own: own({ supported: false }) });
    onOS("android", () => {
      render(<StepsCard />);
      expect(screen.getByText(/pas de capteur de pas/)).toBeTruthy();
      expect(screen.getByText(/ne créent ni séance ni récompense/)).toBeTruthy();
      fireEvent.press(screen.getByTestId("steps-connect-open"));
      expect(mockNavigate).toHaveBeenCalledWith("HealthConnect");
    });
  });

  test("an iPhone is never sent to Santé Connect (Android-only), whatever its state (E5)", () => {
    mockSteps.value = base([], null, { hasAny: false, connected: false, own: own({ supported: false }) });
    onOS("ios", () => {
      render(<StepsCard />);
      expect(screen.queryByTestId("steps-connect-open")).toBeNull();
    });
  });

  test("a server without the function and no sensor shows nothing at all", () => {
    mockSteps.value = base([], null, { failed: true, hasAny: false, own: own({ supported: false }) });
    const { toJSON } = render(<StepsCard />);
    expect(toJSON()).toBeNull();
  });

  test("while the sensor, storage and permission answer, a placeholder holds the room instead of popping in (V12-05)", () => {
    mockSteps.value = base([], null, { loading: true, hasAny: false });
    const { rerender } = render(<StepsCard />);
    expect(screen.getByTestId("steps-loading")).toBeTruthy();
    mockSteps.value = base([], null, { loading: false, hasAny: false });
    rerender(<StepsCard />);
    expect(screen.queryByTestId("steps-loading")).toBeNull();
    expect(screen.getByTestId("steps-start")).toBeTruthy();
  });
});

/* L3 (PRO-37) : les pas sont une mesure de Progrès ; d'où viennent les nombres se règle dans Réglages › Sources. */
const dits = () => screen.queryAllByText(/./).map((n) => [n.props.children].flat(9).filter((x) => typeof x === "string").join("")).join("\n").replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const compteur = () => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><CompteurPas s={mockSteps.value} /></ToastProvider></SafeAreaProvider>);

describe("la page Pas", () => {
  test("attend les premières lectures avant de dire qu'il n'y a rien", () => {
    jest.useFakeTimers();
    try {
      mockSteps.value = base([], null, { loading: true, hasAny: false });
      screenOf();
      act(() => { jest.advanceTimersByTime(400); });
      expect(screen.getByRole("progressbar")).toBeTruthy();
      expect(dits()).not.toMatch(/Pas encore/);
    } finally { jest.useRealTimers(); }
  });

  test("le nombre du jour, ce qui reste, la semaine et les 30 jours ; ni aventure, ni réglage de source (PRO-10, PRO-37)", () => {
    mockSteps.value = base([{ day: today, steps: 3000, sources: ["titan"] }], 8000, { source: "titan", own: own({ enabled: true, permission: "granted" }) });
    screenOf();
    expect(screen.getByLabelText("3 000 pas aujourd’hui")).toBeTruthy();
    expect(dits()).toMatch(/Encore 5 000 pas jusqu’à ton objectif/);
    expect(dits()).toMatch(/3 000 pas par jour cette semaine/);
    expect(dits()).not.toMatch(/Sentiers|En baisse|Honnête/);
    expect(screen.queryByTestId("steps-own-toggle")).toBeNull();
    expect(screen.queryByTestId("steps-clear")).toBeNull();
    fireEvent.press(screen.getByTestId("steps-sources"));
    expect(mockNavigate).toHaveBeenLastCalledWith("Sources");
  });

  test("un jour sans nombre n'est jamais un zéro, ni sous le doigt ni dans le tableau", () => {
    mockSteps.value = base([], 8000, { hasAny: true });
    screenOf();
    expect(dits()).toMatch(/Pas encore de nombre pour aujourd’hui/);
    expect(screen.queryByText("0")).toBeNull();
    screen.unmount();
    const s = base([{ day: today, steps: 3000 }], 8000);
    mockSteps.value = s;
    screenOf();
    fireEvent.press(screen.getByRole("button", { name: /Voir les valeurs/ }));
    expect(screen.getAllByText("–").length).toBe(6);
  });

  test("les Sentiers restent à leur adresse et dans l'Aventure", () => {
    navigateHref({ navigate: mockNavigate }, "/adventure?world=aube#sentiers");
    expect(mockNavigate).toHaveBeenLastCalledWith("Sentiers");
    navigateHref({ navigate: mockNavigate }, "/adventure");
    expect(mockNavigate).toHaveBeenLastCalledWith("Tabs", { screen: "Adventure" });
  });

  test("l'objectif se choisit dans une feuille ; atteint, il est dit", () => {
    const s = base([{ day: today, steps: 9000 }], 8000);
    mockSteps.value = s;
    screenOf();
    expect(dits()).toMatch(/Objectif de 8 000 pas atteint/);
    fireEvent.press(screen.getByTestId("steps-goal"));
    fireEvent.press(screen.getByTestId("goal-12000"));
    expect(s.setGoal).toHaveBeenLastCalledWith(12000);
    fireEvent.press(screen.getByTestId("steps-goal"));
    fireEvent.press(screen.getByTestId("goal-plus"));
    expect(s.setGoal).toHaveBeenLastCalledWith(9000);
    fireEvent.press(screen.getByTestId("goal-moins"));
    expect(s.setGoal).toHaveBeenLastCalledWith(7000);
    fireEvent.press(screen.getByTestId("goal-aucun"));
    expect(s.setGoal).toHaveBeenLastCalledWith(null);
  });

  test("le premier jour dit depuis quand il compte, et une répartition est dite estimée", () => {
    mockSteps.value = base([{ day: today, steps: 3000, sources: ["titan"] }], 8000, { source: "titan", own: own({ enabled: true, partialFirstDay: true, startedAt: new Date(2026, 10, 4, 14, 12).getTime(), estimatedToday: 450 }) });
    screenOf();
    expect(dits()).toMatch(/Compté depuis 14:12/);
    expect(dits()).toMatch(/Dont environ 450 pas estimés/);
  });

  test("actualiser est un bouton, et une erreur laisse les nombres déjà reçus", () => {
    const s = base([{ day: today, steps: 1200 }], null, { error: "Actualisation impossible pour le moment. Les pas déjà reçus restent affichés." });
    mockSteps.value = s;
    screenOf();
    fireEvent.press(screen.getByTestId("steps-refresh"));
    expect(s.refresh).toHaveBeenCalledWith(false);
    expect(screen.getByLabelText("1 200 pas aujourd’hui")).toBeTruthy();
    expect(dits()).toMatch(/Les pas déjà reçus restent affichés/);
  });

  test("rien n'est compté : une phrase et un bouton vers les sources", () => {
    mockSteps.value = base([], null, { hasAny: false, connected: false, own: own() });
    screenOf();
    fireEvent.press(screen.getByRole("button", { name: "Choisir une source" }));
    expect(mockNavigate).toHaveBeenLastCalledWith("Sources");
  });

  test("chaque jour de la semaine se lit avec son nom", () => {
    const s = base([], null, { hasAny: true });
    mockSteps.value = { ...s, view: { ...s.view, weekAverage: 3500, week: [{ day: "2026-11-03", steps: 3000 }, { day: "2026-11-04", steps: 4000 }] } };
    screenOf();
    const courbe = screen.getByTestId("chart");
    expect(courbe.props.accessibilityValue.text).toBe("mercredi 4 novembre, 4 000");
    fireEvent(courbe, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    expect(screen.getByTestId("chart").props.accessibilityValue.text).toBe("mardi 3 novembre, 3 000");
  });
});

describe("le compteur du téléphone, dans Réglages › Sources", () => {
  test("il s'allume ici, et la réponse du téléphone est dite", async () => {
    const enable = jest.fn(async () => "blocked");
    mockSteps.value = base([], 8000, { own: own({ enabled: false, enable }) });
    compteur();
    fireEvent.press(screen.getByTestId("steps-own-toggle"));
    expect(enable).toHaveBeenCalled();
    expect(await screen.findByText("Autorisation refusée")).toBeTruthy();
  });

  test("sans capteur, l'interrupteur est éteint et dit pourquoi", () => {
    mockSteps.value = base([], null, { hasAny: false, own: own({ supported: false }) });
    compteur();
    expect(screen.getByText(/n’a pas de capteur de pas/)).toBeTruthy();
    expect(screen.getByTestId("steps-own-toggle").props.accessibilityState.disabled).toBe(true);
    expect(screen.queryByTestId("steps-clear")).toBeNull();
  });

  test("les pas comptés s'effacent, après confirmation", () => {
    const o = own({ enabled: true, startedAt: Date.now() - 1000 });
    mockSteps.value = base([], null, { own: o });
    const alerte = jest.spyOn(Dialog.Alert, "alert").mockImplementation(() => undefined);
    compteur();
    fireEvent.press(screen.getByTestId("steps-clear"));
    expect(o.clear).not.toHaveBeenCalled();
    const boutons = alerte.mock.calls[0][2] as { style?: string; onPress?: () => void }[];
    boutons.find((b) => b.style === "destructive")!.onPress!();
    expect(o.clear).toHaveBeenCalled();
    alerte.mockRestore();
  });
});
