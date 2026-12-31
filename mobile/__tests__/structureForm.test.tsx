/* N2 : la saisie d'une séance structurée. Un modèle ouvert, une séance de plusieurs sports, un exercice remplacé : ce que la personne voit,
   touche, retrouve après une coupure, et ce qui part. Drapeau fermé, rien de tout cela n'existe. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { Structure } from "../src/core";
import { buildSession, toPayload, type SessionDraft } from "../src/core/session";
import type { Structuree } from "../src/core/structureTypes";
import type { TrainingLog } from "../src/core/types";
import * as drafts from "../src/data/drafts";
import { changerModeles, chargerModeles, garderModele, oublierModeles, ouvrirStructure } from "../src/data/modeles";
import { ownerKey } from "../src/lib/storage";
import { declaredAdult, healthAgreed, undeclared } from "../test-fixtures/accords";

jest.setTimeout(60000);
const mockBag: { logs: TrainingLog[]; /** Les routines, comme le compte les garde. */ routines: unknown[] } = { logs: [], routines: [] };
const mockSave = jest.fn(async (_: SessionDraft) => ({ details: { client_event_id: "e1" } }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: () => {} }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: async () => { throw Object.assign(new Error("absent"), { code: "PGRST202" }); } }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ logs: mockBag.logs, active: mockBag.logs, confirmed: mockBag.logs }), usePrefs: () => ({ routines: jest.requireActual("../src/core/routines").routinesOf(mockBag.routines) }), useProfile: () => ({ data: null }),
  useRecordSession: () => ({ mutateAsync: mockSave, isPending: false }),
}));
jest.mock("../src/data/routines", () => ({ ...jest.requireActual("../src/data/routines"), useSaveRoutine: () => ({ isPending: false, mutateAsync: async (c: unknown) => { mockBag.routines = jest.requireActual("../src/core/routines").changeRoutines(mockBag.routines, c); return "done"; } }) }));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => null }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
const mockAsk = jest.fn<Promise<boolean | null>, []>(async () => true);
jest.mock("../src/lib/askHealth", () => ({ askHealth: () => mockAsk() }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const show = (params: object) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params }} /></ToastProvider></SafeAreaProvider>);
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const ecrire = async (id: string, v: string) => { await act(async () => { fireEvent.changeText(screen.getByTestId(id), v); }); };
const valeur = (id: string) => screen.getByTestId(id).props.value as string;
const titre = () => nav.setOptions.mock.calls.map(([o]) => o.title).filter(Boolean).at(-1);
const stored = async () => JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "owner-a"))) ?? "null")?.draft;
/** L'application s'arrête net, puis se rouvre sur ce que le téléphone a gardé. */
const couper = async (vue: { unmount: () => void }, sport: string, attendu: (d: Record<string, unknown>) => void) => {
  await waitFor(async () => attendu(await stored()));
  vue.unmount();
  await act(async () => { await drafts.loadDrafts("owner-a"); });
  return show({ sport });
};
/** Ce qui part au serveur, construit comme le fait useRecordSession. */
const envoyee = () => { const d = mockSave.mock.calls.at(-1)![0], b = buildSession(d); expect(b.errors).toEqual([]); return toPayload(b, d.sport, M1, "Europe/Paris", false); };

const M1 = "00000000-0000-4000-8000-000000000001", M2 = "00000000-0000-4000-8000-000000000002";
const JAMBES: Structuree = { v: 1, parts: [{ sport: "muscu_gym", blocks: [
  { ex: "squat", name: "Squat", kind: "weighted", rest: 120, sets: [{ plan: { reps: 8, kg: 60 } }, { plan: { reps: 8, kg: 60 } }, { plan: { reps: 6, kg: 70 } }] },
  { name: "Gainage", kind: "hold", sets: [{ plan: { s: 45 } }] },
] }] };
const FRACTIONNE: Structuree = { v: 1, parts: [{ sport: "running", plan: { min: 45, km: 8 }, blocks: [{ name: "400 m", kind: "effort", rest: 90, sets: Array.from({ length: 6 }, () => ({ plan: { m: 400 } })) }] }] };
const garder = (id: string, title: string, s: Structuree) => changerModeles("owner-a", garderModele(title, s, id));

beforeEach(async () => {
  mockBag.logs = []; mockBag.routines = [];
  [...Object.values(nav), mockSave, mockAsk].forEach((f) => f.mockClear());
  await AsyncStorage.clear();
  oublierModeles();
  ouvrirStructure(true);
  await drafts.loadDrafts("owner-a");
  await garder(M1, "Jambes lourdes", JAMBES);
  await garder(M2, "Fractionné court", FRACTIONNE);
});
afterEach(async () => { drafts.setStopwatch("owner-a", { elapsed: 0, started: null }); await drafts.discardDraft("owner-a"); ouvrirStructure(false); });

describe("ouvrir un modèle", () => {
  test("son nom, ses cibles au-dessus de chaque série, des cases vides ; ni « Changer », ni les deux façons de noter", async () => {
    show({ sport: "muscu_gym", modele: M1 });
    expect(titre()).toBe("Jambes lourdes");
    expect(screen.getAllByText("Prévu 60 × 8")).toHaveLength(2);
    expect(screen.getByText("Prévu 70 × 6")).toBeTruthy();
    expect([valeur("exercise-0-set-0-weight"), valeur("exercise-0-set-0-reps")]).toEqual(["", ""]);
    expect(screen.queryByTestId("entry-mode-live")).toBeNull();
    // Rien n'est fait : rien ne part.
    await press("session-save");
    expect(mockSave).not.toHaveBeenCalled();
  });

  test("cocher prend la cible ; une série laissée reste prévue ; la séance retrouve tout après une coupure", async () => {
    let vue = show({ sport: "muscu_gym", modele: M1 });
    await press("exercise-0-set-0-done");
    expect([valeur("exercise-0-set-0-weight"), valeur("exercise-0-set-0-reps")]).toEqual(["60", "8"]);
    vue = await couper(vue, "muscu_gym", (d) => expect(d).toMatchObject({ structure: { origine: M1, titre: "Jambes lourdes" } }));
    expect(screen.getAllByText(/^Prévu 60 × 8|^Prévu 70 × 6/).length).toBeGreaterThanOrEqual(2);
    vue = await couper(vue, "muscu_gym", (d) => expect(d).toMatchObject({ exercises: [{ sets: [{ done: true, reps: "8" }, { reps: "" }, { reps: "" }] }, {}] }));
    expect(titre()).toBe("Jambes lourdes");
    await ecrire("exercise-0-set-1-reps", "7");
    await ecrire("exercise-0-set-1-weight", "62,5");
    await press("exercise-0-set-1-done");
    await press("exercise-1");
    await press("exercise-1-set-0-done");
    vue = await couper(vue, "muscu_gym", (d) => expect((d.exercises as { sets: object[] }[])[1]!.sets[0]).toMatchObject({ seconds: "45", done: true }));
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const { details } = envoyee();
    expect(details.exercises!.map((e) => [e.name, e.setRows.length])).toEqual([["Squat", 2], ["Gainage", 1]]);
    expect(Structure.valide(details.structure)).toBe(true);
    expect(details.structure).toMatchObject({ from: M1, parts: [{ blocks: [{ name: "Squat", sets: [{ plan: { reps: 8, kg: 60 } }, { plan: { reps: 8, kg: 60 } }, { plan: { reps: 6, kg: 70 } }] }, { name: "Gainage" }] }] });
  });

  test("toucher « Prévu » recopie la cible sans cocher la série", async () => {
    show({ sport: "muscu_gym", modele: M1 });
    await act(async () => { fireEvent.press(screen.getByLabelText("Série 3, reprendre le prévu, 70 × 6")); });
    expect([valeur("exercise-0-set-2-weight"), valeur("exercise-0-set-2-reps")]).toEqual(["70", "6"]);
    expect((await stored())?.exercises?.[0]?.sets?.[2]?.done).toBeFalsy();
  });

  test("une course : la cible en gris, une puce qui la recopie, puis un simple rappel ; ses répétitions se cochent", async () => {
    show({ sport: "running", modele: M2 });
    expect(screen.getByTestId("distance").props).toMatchObject({ value: "", placeholder: "8" });
    expect(screen.getByTestId("duration-m").props).toMatchObject({ value: "", placeholder: "45" });
    expect(within(screen.getByTestId("prevu")).getByText("Prévu : 8 km, 45 min")).toBeTruthy();
    await press("prevu");
    expect([valeur("distance"), valeur("duration-m")]).toEqual(["8", "45"]);
    expect(screen.queryByTestId("prevu")).toBeNull();
    expect(screen.getByTestId("prevu-rappel")).toBeTruthy();
    expect(screen.getByText("6 × 400 m")).toBeTruthy();
    expect(screen.getByText("Fait comme prévu, Repos 1:30")).toBeTruthy();
    const bouton = screen.getByTestId("seance-effort-0");
    expect(bouton.props.accessibilityRole).toBe("switch");
    await act(async () => { fireEvent(bouton, bouton.props.onValueChange ? "valueChange" : "press", true); });
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(envoyee()).toMatchObject({ val: 8, unit: "km", details: { duration: 45, structure: { from: M2, parts: [{ sport: "running", plan: { km: 8, min: 45 } }] } } });
    expect(envoyee().details.structure!.parts[0]!.blocks![0]!.sets.every((x) => x.done?.m === 400)).toBe(true);
  });

  test("un modèle lu après l'ouverture arrive dans la saisie, sauf si on a déjà écrit", async () => {
    oublierModeles();
    show({ sport: "running", modele: M2 });
    expect(screen.queryByTestId("prevu")).toBeNull();
    await act(async () => { await chargerModeles("owner-a"); });
    expect(screen.getByTestId("prevu")).toBeTruthy();
    expect(titre()).toBe("Fractionné court");
  });

  test("seulement des maintiens : la séance demande sa durée et compte en minutes", async () => {
    await garder(M1, "Tronc", { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Gainage", kind: "hold", sets: [{ plan: { s: 45 } }] }] }] });
    show({ sport: "muscu_gym", modele: M1 });
    await press("exercise-0-set-0-done");
    await press("session-save");
    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.getByTestId("duration-error")).toBeTruthy();
    await ecrire("duration-m", "12");
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(envoyee()).toMatchObject({ val: 12, unit: "min" });
  });
});

describe("la séance prévue aujourd'hui, sans modèle", () => {
  test("ce qui est prévu reste une cible : les cases sont vides", async () => {
    show({ sport: "running", mode: "done", prevue: { minutes: 45, km: 8, cible: true } });
    expect([valeur("distance"), valeur("duration-m")]).toEqual(["", ""]);
    expect(screen.getByText("Prévu : 8 km, 45 min")).toBeTruthy();
    await press("prevu");
    expect(valeur("distance")).toBe("8");
  });
  test("« Déjà fait » remplit toujours les cases", () => {
    show({ sport: "running", mode: "done", prevue: { minutes: 45, km: 8 } });
    expect(valeur("distance")).toBe("8");
    expect(screen.queryByTestId("prevu")).toBeNull();
  });
});

describe("une séance de plusieurs sports", () => {
  const mesure = async (id: string) => { if (!screen.queryByTestId(`add-${id}`)) await press("add-other"); await press(`add-${id}`); };
  const ajouter = async (sport: string) => { await press("add-other"); await press("add-sport"); await press(`pv-tous-${sport}`); };

  test("ajouter un sport, une transition, écrire, couper à chaque étape, enregistrer une seule ligne", async () => {
    let vue = show({ sport: "running" });
    await ecrire("distance", "5");
    await ecrire("duration-m", "25");
    await ajouter("cycling");
    expect(titre()).toBe("Course à pied, Vélo");
    expect([valeur("partie-0-distance"), valeur("partie-0-duree-m")]).toEqual(["5", "25"]);
    expect(screen.queryByTestId("entry-mode-live")).toBeNull();
    vue = await couper(vue, "running", (d) => expect(d).toMatchObject({ structure: { parties: [{ sport: "running", distance: "5" }, { sport: "cycling" }] } }));
    // Chaque sport veut sa durée : la phrase est sous la case du deuxième.
    await press("session-save");
    expect(screen.getByTestId("partie-1-duree-error").props.children).toBe("Écris la durée de chaque sport.");
    await ecrire("partie-1-distance", "20");
    await ecrire("partie-1-duree-m", "50");
    expect(screen.queryByTestId("partie-1-duree-error")).toBeNull();
    await press("ajouter-transition");
    expect(screen.queryByTestId("ajouter-transition")).toBeNull();
    await ecrire("partie-2-duree-m", "2");
    await ecrire("partie-2-duree-s", "30");
    expect(screen.getByTestId("total-parties").props.children).toMatch(/^Total 25\skm, 1:17:30$/);
    await press("partie-2-monter");
    vue = await couper(vue, "running", (d) => expect((d.structure as { parties: { sport: string }[] }).parties.map((p) => p.sport)).toEqual(["running", "transition", "cycling"]));
    expect([valeur("partie-1-duree-m"), valeur("partie-1-duree-s"), valeur("partie-2-distance")]).toEqual(["2", "30", "20"]);
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(envoyee()).toMatchObject({ val: 77.5, unit: "min", details: { duration: 77.5, extras: { distance_unknown: true }, structure: { parts: [{ sport: "running", done: { km: 5, min: 25 } }, { sport: "transition", done: { min: 2.5 } }, { sport: "cycling", done: { km: 20, min: 50 } }] } } });
  });

  test("retirer un sport se défait ; il n'en reste qu'un autre : sa saisie s'ouvre avec ce qui était écrit", async () => {
    show({ sport: "running" });
    await ecrire("distance", "5");
    await ajouter("yoga");
    await ecrire("partie-1-duree-m", "30");
    await press("partie-1-retirer");
    expect(valeur("distance")).toBe("5");
    await press("toast-action");
    expect(valeur("partie-1-duree-m")).toBe("30");
    await press("partie-0-retirer");
    expect(nav.replace).toHaveBeenLastCalledWith("SessionForm", { sport: "yoga" });
    show({ sport: "yoga" });
    expect(screen.getAllByTestId("duration-m").at(-1)!.props.value).toBe("30");
  });

  test("renforcement et course : les exercices de la partie viennent de la bibliothèque et partent avec elle", async () => {
    show({ sport: "running" });
    await ecrire("duration-m", "25");
    await ajouter("muscu_gym");
    await press("partie-1-exercise-new");
    await ecrire("exo-recherche", "squat");
    await press("exo-squat");
    await ecrire("partie-1-exercise-0-set-0-reps", "8");
    await ecrire("partie-1-exercise-0-set-0-weight", "60");
    await ecrire("partie-1-duree-m", "20");
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(envoyee()).toMatchObject({ val: 45, unit: "min", details: { exercises: [{ setRows: [{ weight: 60, reps: 8 }] }] } });
    expect(envoyee().details.structure!.parts[1]).toMatchObject({ sport: "muscu_gym", done: { min: 20 }, blocks: [{ ex: "squat" }] });
  });

  test("un triathlon se détaille d'un bouton : ses parties, et les mesures qu'elles disent déjà ne sont plus proposées", async () => {
    show({ sport: "triathlon" });
    await press("detailler");
    expect(titre()).toBe("Triathlon");
    expect([0, 1, 2, 3, 4].map((k) => screen.getByTestId(`partie-${k}-nom`).props.children)).toEqual(["Natation", "Transition", "Vélo", "Transition", "Course à pied"]);
    for (const id of ["run_km", "swim_m", "bike_km", "transitions_s"]) expect(screen.queryByTestId(`add-${id}`)).toBeNull();
    await ecrire("partie-0-distance", "1500");
    await ecrire("partie-0-duree-m", "30");
    await ecrire("partie-2-distance", "40");
    await ecrire("partie-2-duree-m", "70");
    await ecrire("partie-4-distance", "10");
    await ecrire("partie-4-duree-m", "50");
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(envoyee()).toMatchObject({ val: 51.5, unit: "km", details: { duration: 150, extras: { run_km: 10, bike_km: 40, swim_m: 1500 } } });
  });

  test("la dernière fréquence cardiaque ne se rouvre pas sans accord, et revient avec lui (R7)", async () => {
    mockBag.logs = [{ id: "h1", sport: "cycling", category: "endurance", val: 40, unit: "km", date: new Date(Date.now() - 864e5).toISOString(), details: { duration: 80, extras: { avg_hr: 148 } } }] as unknown as TrainingLog[];
    undeclared("owner-a");
    let vue = show({ sport: "cycling" });
    await ajouter("running");
    expect(screen.queryByTestId("metric-avg_hr")).toBeNull();
    vue.unmount();
    await act(async () => { await drafts.discardDraft("owner-a"); });
    healthAgreed("owner-a");
    vue = show({ sport: "cycling" });
    await ajouter("running");
    // Changed on purpose: the field opens again, and empty. A grey 148 read as already written.
    expect(screen.getByTestId("metric-avg_hr").props).toMatchObject({ value: "", placeholder: "0" });
    vue.unmount();
  });

  test.each([[true, 151], [false, undefined]])("vélo puis course suivent l'accord sur les données de santé : %s (R7)", async (oui, attendu) => {
    declaredAdult("owner-a");
    mockAsk.mockImplementation(async () => { if (oui) healthAgreed("owner-a"); return oui; });
    show({ sport: "cycling" });
    await ajouter("running");
    await ecrire("partie-0-distance", "20");
    await ecrire("partie-0-duree-m", "38");
    await ecrire("partie-1-distance", "5");
    await ecrire("partie-1-duree-m", "25");
    await mesure("avg_hr");
    expect(mockAsk).toHaveBeenCalledTimes(1);
    if (oui) await ecrire("metric-avg_hr", "151");
    else expect(screen.queryByTestId("metric-avg_hr")).toBeNull();
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const { details } = envoyee() as { details: { structure: { parts: unknown[] }; extras?: Record<string, unknown> } };
    expect(details.structure.parts).toHaveLength(2);
    expect(details.extras?.avg_hr).toEqual(attendu);
  });

  test("seules quatre épreuves se détaillent : une course à obstacles, un raid, un pentathlon moderne gardent leur saisie", async () => {
    for (const sport of ["obstacle_course", "adventure_racing", "modern_pentathlon"]) {
      const vue = show({ sport });
      expect(screen.getByTestId("session-save")).toBeTruthy();
      expect(screen.queryByTestId("detailler")).toBeNull();
      if (screen.queryByTestId("add-other")) { await press("add-other"); expect(screen.queryByTestId("add-sport")).toBeNull(); }
      vue.unmount();
    }
    for (const sport of ["triathlon", "duathlon", "aquathlon", "swimrun"]) { const vue = show({ sport }); expect(screen.getByTestId("detailler")).toBeTruthy(); vue.unmount(); }
  });

  test("un total déjà tapé : la séance dit qu'il viendra de chaque sport, « Annuler » le remet", async () => {
    show({ sport: "triathlon" });
    await ecrire("distance", "51,5");
    await ecrire("duration-h", "2");
    await press("detailler");
    expect(screen.getByText("Le total viendra de chaque sport.")).toBeTruthy();
    expect(valeur("partie-0-distance")).toBe("");
    await press("toast-action");
    expect(screen.queryByTestId("parties")).toBeNull();
    expect([valeur("distance"), valeur("duration-h")]).toEqual(["51,5", "2"]);
  });

  test("rien n'était tapé, ou tout est gardé : aucun message", async () => {
    let vue = show({ sport: "triathlon" });
    await press("detailler");
    expect(screen.queryByTestId("toast-action")).toBeNull();
    vue.unmount();
    await act(async () => { await drafts.discardDraft("owner-a"); });
    vue = show({ sport: "running" });
    await ecrire("distance", "5");
    await ajouter("cycling");
    expect([valeur("partie-0-distance"), screen.queryByTestId("toast-action")]).toEqual(["5", null]);
    vue.unmount();
  });

  test("des cotations, une valeur : ce détail n'est pas gardé, la séance le dit et le remet", async () => {
    let vue = show({ sport: "bouldering" });
    await press("grade-6A-more");
    await ajouter("running");
    expect(screen.getByText("À plusieurs sports, ce détail n’est pas gardé.")).toBeTruthy();
    // Ce qui ne serait pas gardé n'est pas proposé.
    expect(screen.queryByTestId("climb-attempts")).toBeNull();
    expect(screen.queryByTestId("add-attempts")).toBeNull();
    await press("toast-action");
    expect(screen.getByTestId("climb-total").props.children).toMatch(/6A/);
    vue.unmount();
    await act(async () => { await drafts.discardDraft("owner-a"); });
    vue = show({ sport: "skydiving" });
    await ecrire("value", "3");
    await ajouter("running");
    expect(screen.getByText("À plusieurs sports, ce détail n’est pas gardé.")).toBeTruthy();
    await press("toast-action");
    expect(valeur("value")).toBe("3");
    vue.unmount();
  });

  test("le dénivelé, le cardio et les mesures du sport restent à l'écran et partent ; une erreur est sur sa case ; aucun fichier à lire", async () => {
    healthAgreed("owner-a"); // R7 : sans accord, la fréquence cardiaque demande d'abord
    show({ sport: "cycling" });
    await ecrire("distance", "40");
    await ecrire("duration-h", "2");
    await mesure("elevation");
    await ecrire("elevation", "620");
    await ajouter("running");
    expect(valeur("elevation")).toBe("620");
    await press("add-other");
    expect(screen.queryByTestId("gpx-import")).toBeNull();
    await mesure("avg_hr");
    await ecrire("metric-avg_hr", "900");
    await ecrire("partie-1-duree-m", "20");
    await ecrire("partie-1-distance", "-4");
    await press("session-save");
    expect(mockSave).not.toHaveBeenCalled();
    await ecrire("metric-avg_hr", "148");
    await press("session-save");
    expect(screen.getByTestId("partie-1-distance-error").props.children).toBe("Écris un nombre, par exemple 5,2.");
    await ecrire("partie-1-distance", "4");
    await press("session-save");
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(envoyee()).toMatchObject({ sport: "cycling", val: 140, unit: "min", details: { elevation: 620, extras: { avg_hr: 148 } } });
  });

  test("chaque commande est un vrai bouton, avec son nom entier", async () => {
    show({ sport: "running" });
    await ajouter("cycling");
    for (const [id, nom] of [["ajouter-sport", "Ajouter un sport"], ["ajouter-transition", "Ajouter une transition"], ["partie-1-monter", "Monter Vélo"], ["partie-1-retirer", "Retirer Vélo"]] as const)
      expect(screen.getByTestId(id).props).toMatchObject({ accessibilityRole: "button", accessibilityLabel: nom });
  });
});

describe("remplacer un exercice", () => {
  const remplacer = async () => { await press("exercise-0-options"); await press("exercise-rename"); await ecrire("exo-recherche", "presse"); await act(async () => { fireEvent.press(screen.getAllByTestId(/^exo-presse/)[0]!); }); };
  test("aujourd'hui seulement : la séance le dit, le modèle ne change pas", async () => {
    show({ sport: "muscu_gym", modele: M1 });
    await remplacer();
    await press("remplacer-jour");
    expect(screen.getByText("À la place de Squat")).toBeTruthy();
    expect(screen.getAllByText("Prévu 8").length).toBeGreaterThan(0); // la cible garde ses répétitions
    expect(screen.queryByText("Prévu 60 × 8")).toBeNull();
    expect((await chargerModeles("owner-a")).templates.find((m) => m.id === M1)!.structure.parts[0]!.blocks![0]!.name).toBe("Squat");
  });
  test("aussi dans le modèle : le modèle a le nouvel exercice", async () => {
    show({ sport: "muscu_gym", modele: M1 });
    await remplacer();
    await press("remplacer-suite");
    await waitFor(async () => expect((await chargerModeles("owner-a")).templates.find((m) => m.id === M1)!.structure.parts[0]!.blocks![0]!.name).toMatch(/presse/i));
    expect(screen.queryByText("À la place de Squat")).toBeNull();
  });
});

describe("garder comme modèle", () => {
  test("une séance écrite devient un modèle, et la séance en porte le nom", async () => {
    show({ sport: "muscu_gym" });
    expect(screen.queryByTestId("garder-modele")).toBeNull();
    await press("exercise-new");
    await ecrire("exo-recherche", "squat");
    await press("exo-squat");
    await ecrire("exercise-0-set-0-reps", "8");
    await press("garder-modele");
    await press("modele-nom-envoyer");
    expect(screen.getByText("Donne-lui un nom.")).toBeTruthy();
    await ecrire("modele-nom", "Bas du corps");
    await press("modele-nom-envoyer");
    await waitFor(() => expect(titre()).toBe("Bas du corps"));
    const m = (await chargerModeles("owner-a")).templates.find((x) => x.title === "Bas du corps")!;
    expect(m.structure.parts[0]).toMatchObject({ sport: "muscu_gym", blocks: [{ ex: "squat", sets: [{ plan: { reps: 8 } }] }] });
    expect(valeur("exercise-0-set-0-reps")).toBe("8");
  });
});

describe("les routines, drapeau ouvert", () => {
  const JEUDI = { id: "r1", label: "Jeudi", exercises: [{ name: "Squat", variant: "", kind: "weighted", setRows: [{ weight: 80, reps: 5, rir: null }] }] };
  test("qui en a déjà les modifie encore : garder sous le même nom remplace la routine", async () => {
    mockBag.routines = [JEUDI];
    show({ sport: "muscu_gym" });
    expect(screen.queryByTestId("routine-keep")).toBeNull(); // aucune série remplie
    await press("routines-open");
    await press("routine-r1");
    await ecrire("exercise-0-set-0-weight", "85");
    expect(screen.getByTestId("garder-modele")).toBeTruthy();
    await press("routine-keep");
    expect(valeur("routine-name")).toBe("Jeudi");
    await press("routine-name-envoyer");
    await waitFor(() => expect(mockBag.routines).toMatchObject([{ label: "Jeudi", exercises: [{ name: "Squat", setRows: [{ weight: 85, reps: 5 }] }] }]));
    expect(mockBag.routines).toHaveLength(1);
  });
  test("qui n'en a pas ne voit que « Garder comme modèle »", async () => {
    show({ sport: "muscu_gym" });
    await press("exercise-new");
    await ecrire("exo-recherche", "squat");
    await press("exo-squat");
    await ecrire("exercise-0-set-0-reps", "8");
    expect(screen.getByTestId("garder-modele")).toBeTruthy();
    expect([screen.queryByTestId("routine-keep"), screen.queryByTestId("routine-tools")]).toEqual([null, null]);
  });
});

test("refaire une séance qui avait un plan : ses cibles reviennent, les cases sont vides", () => {
  mockBag.logs = [{ id: "l1", client_event_id: "c1", user_id: "owner-a", sport: "running", category: "x", val: 7.4, unit: "km", xp: 1, date: new Date(Date.now() - 86400000).toISOString(), revision: 1, syncStatus: "confirmed", details: { duration: 42, structure: { v: 1, from: M2, parts: [{ sport: "running", plan: { km: 8, min: 45 }, done: { km: 7.4, min: 42 } }] } } } as unknown as TrainingLog];
  show({ sport: "running", duplicateOf: "l1" });
  expect(valeur("distance")).toBe("");
  expect(screen.getByText("Prévu : 8 km, 45 min")).toBeTruthy();
});

describe("drapeau fermé", () => {
  beforeEach(() => ouvrirStructure(false));
  test.each(["running", "muscu_gym", "bodyweight", "swimming", "triathlon", "football", "bouldering"])("%s : aucun mot ni bouton nouveau, et le brouillon n'a pas de structure", async (sport) => {
    show({ sport, modele: M1 });
    for (const id of ["garder-modele", "detailler", "prevu", "parties", "add-sport"]) expect(screen.queryByTestId(id)).toBeNull();
    if (screen.queryByTestId("add-other")) { await press("add-other"); expect(screen.queryByTestId("add-sport")).toBeNull(); }
    expect(screen.queryByText(/modèle/i)).toBeNull();
    expect((await stored())?.structure).toBeUndefined();
  });
  test("un brouillon qui a déjà plusieurs sports s'ouvre : rien de ce qui a été tapé ne se perd", async () => {
    ouvrirStructure(true);
    const vue = show({ sport: "running" });
    await ecrire("distance", "5");
    await press("add-other"); await press("add-sport"); await press("pv-tous-cycling");
    await ecrire("partie-1-duree-m", "50");
    ouvrirStructure(false);
    await couper(vue, "running", (d) => expect(d).toMatchObject({ structure: { parties: [{ distance: "5" }, { durM: "50" }] } }));
    expect([valeur("partie-0-distance"), valeur("partie-1-duree-m")]).toEqual(["5", "50"]);
  });
});
