/* N2 : Mes modèles, un modèle et son éditeur. La bibliothèque est la vraie (src/data/modeles), le serveur n'a pas encore la migration : tout reste
   sur l'appareil et tout marche. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { StyleSheet } from "react-native";
import { Structure } from "../src/core";
import type { Structuree } from "../src/core/structureTypes";
import { _oublierAbsence, changerModeles, chargerModeles, envoyerModeles, garderModele, oublierModeles, ouvrirStructure } from "../src/data/modeles";
import { setLocaleForTests } from "../src/i18n";
import { chaqueSerie, deEdition, enEdition, exerciceNeuf, nomLibre, partieNeuve, sansCible } from "../src/lib/edition";

jest.setTimeout(60000);
const mockMessage = jest.fn(), mockAlert = jest.fn(), mockPrevent = jest.fn();
/** Le compte, quand il a la migration : ce qu'il garde, et combien il en permet. null : il ne l'a pas. */
let mockCompte: { templates: { id: string; title: string; structure: object }[]; limite: number } | null = null;
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: (on: boolean, f: unknown) => mockPrevent(on, f) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a" }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: async (_: string, _nom: string, { p_ops = [] }: { p_ops?: { do: string; id: string; title: string; structure: object }[] }) => {
  const C = mockCompte;
  if (!C) throw Object.assign(new Error("absent"), { code: "PGRST202" });
  const refused: { id: string; code: string }[] = [];
  for (const { do: quoi, id, title, structure } of p_ops) {
    if (quoi !== "template") C.templates = C.templates.filter((x) => x.id !== id);
    else if (C.templates.some((x) => x.id === id)) C.templates = C.templates.map((x) => (x.id === id ? { id, title, structure } : x));
    else if (C.templates.length < C.limite) C.templates = [{ id, title, structure }, ...C.templates];
    else refused.push({ id, code: "FULL" });
  }
  return JSON.parse(JSON.stringify({ refused, library: { v: 1, templates: C.templates, exercises: [], limits: { templates: C.limite, exercises: 100 } } }));
} }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ active: [{ id: "l", sport: "muscu_gym", details: { exercises: [{ name: "Tirage serviette" }] } }] }), useProfile: () => ({ data: null }) }));
jest.mock("../src/ui/Message", () => ({ ...jest.requireActual("../src/ui/Message"), useMessage: () => mockMessage }));
jest.mock("../src/components/Dialog", () => ({ ...jest.requireActual("../src/components/Dialog"), Alert: { alert: (...a: unknown[]) => mockAlert(...a) } }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ModelesScreen } = require("../src/screens/modeles/ModelesScreen");
const { ModeleScreen } = require("../src/screens/modeles/ModeleScreen");
const { EditeurScreen } = require("../src/screens/modeles/EditeurScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), dispatch: jest.fn() };
const ouvrir = async (Ecran: React.ComponentType<object>, params?: object) => {
  const vue = render(<SafeAreaProvider initialMetrics={metrics}><Ecran {...{ navigation: nav, route: { key: "k", name: "x", params } }} /></SafeAreaProvider>);
  await act(async () => { await chargerModeles("a"); });
  return vue;
};
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const ecrire = async (id: string, v: string) => { await act(async () => { fireEvent.changeText(screen.getByTestId(id), v); }); };
const garder = (n: number, titre: string, s: Structuree) => changerModeles("a", garderModele(titre, s, id(n)));
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const tous = async () => (await chargerModeles("a")).templates;
const dernier = (f: jest.Mock) => f.mock.calls.at(-1)!;
/** Les espaces insécables se lisent comme des espaces. */
const lu = (s: unknown) => String(s).replace(/[\u00a0\u202f]/g, " ");

const JAMBES: Structuree = { v: 1, parts: [{ sport: "muscu_gym", blocks: [
  { ex: "squat", name: "Squat", kind: "weighted", rest: 120, sets: [{ plan: { reps: 8, kg: 60 } }, { plan: { reps: 8, kg: 60 } }, { plan: { reps: 6, kg: 70 } }] },
  { name: "Gainage", kind: "hold", sets: [{ plan: { s: 45 } }] },
] }] };
const BRIQUE: Structuree = { v: 1, parts: [{ sport: "cycling", plan: { min: 60, km: 30 } }, { sport: "transition" }, { sport: "running", plan: { min: 25, km: 5 } }] };

beforeEach(async () => {
  [...Object.values(nav), mockMessage, mockAlert, mockPrevent].forEach((f) => f.mockClear());
  await AsyncStorage.clear();
  mockCompte = null;
  oublierModeles(); _oublierAbsence();
  ouvrirStructure(true);
});
afterEach(() => { ouvrirStructure(false); setLocaleForTests("fr"); });

describe("Mes modèles", () => {
  test("vide : une phrase, et de quoi en créer un ; créer commence par le sport", async () => {
    await ouvrir(ModelesScreen);
    expect(screen.getByText("Garde une séance que tu refais souvent : elle t’attendra ici.")).toBeTruthy();
    await press("modele-creer");
    await press("pv-tous-running");
    expect(nav.navigate).toHaveBeenCalledWith("ModeleEdit", { sport: "running" });
  });
  test("chacun avec son sport et ce qu'il y a dedans ; ce que le compte n'a pas encore le dit", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await garder(2, "Enchaînement", BRIQUE);
    await ouvrir(ModelesScreen);
    const ligne = screen.getByTestId(`modele-${id(1)}`);
    expect(within(ligne).getByText("Jambes lourdes")).toBeTruthy();
    expect(within(ligne).getByText("Gardé sur cet appareil")).toBeTruthy();
    expect(ligne.props.accessibilityRole).toBe("button");
    expect(ligne.props.accessibilityLabel).toMatch(/^Jambes lourdes, .*2 exercices/);
    fireEvent.press(screen.getByTestId(`modele-${id(2)}`));
    expect(nav.navigate).toHaveBeenLastCalledWith("Modele", { id: id(2) });
  });
  test("la liste pleine le dit avant de faire choisir un sport", async () => {
    for (let n = 1; n <= 5; n++) await garder(n, `Modèle ${n}`, BRIQUE);
    await ouvrir(ModelesScreen);
    await press("modele-creer");
    expect(mockMessage).toHaveBeenCalledWith({ text: "Tu as déjà 5 modèles." });
    expect(screen.queryByTestId("pv-tous-running")).toBeNull();
  });
  test("TITAN+ terminé, douze modèles pour cinq permis : tous restent, s'ouvrent et se modifient ; seul un treizième est refusé", async () => {
    const douze = Array.from({ length: 12 }, (_, k) => ({ id: id(k + 1), title: `Modèle ${k + 1}`, structure: JAMBES }));
    mockCompte = { templates: douze, limite: 5 };
    await act(async () => { await envoyerModeles("a", { lire: true }); });
    let vue = await ouvrir(ModelesScreen);
    for (const m of douze) expect(screen.getByTestId(`modele-${m.id}`)).toBeTruthy();
    await press("modele-creer");
    expect(mockMessage).toHaveBeenLastCalledWith({ text: "Tu as déjà 5 modèles." });
    expect(screen.queryByTestId("pv-tous-running")).toBeNull();
    vue.unmount();
    vue = await ouvrir(ModeleScreen, { id: id(7) });
    expect(screen.getByText("Squat")).toBeTruthy();
    vue.unmount();
    vue = await ouvrir(EditeurScreen, { id: id(7) });
    await ecrire("e-titre", "Jambes du jeudi");
    await ecrire("e-0-0-0-kg", "65");
    await press("modele-garder");
    expect(screen.queryByTestId("e-titre-error")).toBeNull();
    expect(nav.goBack).toHaveBeenCalledTimes(1);
    vue.unmount();
    // Un treizième, par l'éditeur : la même phrase, et rien ne se perd.
    vue = await ouvrir(EditeurScreen, { sport: "yoga" });
    await ecrire("e-titre", "Le treizième");
    await ecrire("e-0-duree-m", "30");
    await press("modele-garder");
    expect(screen.getByText("Tu as déjà 5 modèles.")).toBeTruthy();
    vue.unmount();
    // Le compte a répondu : douze modèles, avec le nouveau nom et la nouvelle cible.
    await act(async () => { await envoyerModeles("a", { lire: true }); });
    for (const liste of [await tous(), mockCompte.templates]) {
      expect(liste).toHaveLength(12);
      expect(liste.find((m) => m.id === id(7))).toMatchObject({ title: "Jambes du jeudi", structure: { parts: [{ blocks: [{ name: "Squat", sets: [{ plan: { reps: 8, kg: 65 } }, {}, {}] }, {}] }] } });
    }
  });
  test("drapeau fermé : la page ne montre rien et ne propose rien", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    ouvrirStructure(false);
    await ouvrir(ModelesScreen);
    expect(screen.queryByTestId("modele-creer")).toBeNull();
    expect(screen.queryByText("Jambes lourdes")).toBeNull();
  });
});

describe("un modèle", () => {
  test("ce qu'il y a dedans, puis « Commencer »", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await ouvrir(ModeleScreen, { id: id(1) });
    expect(nav.setOptions).toHaveBeenLastCalledWith({ title: "Jambes lourdes" });
    const squat = within(screen.getByTestId("modele-bloc-0-0"));
    expect(squat.getByText("Squat")).toBeTruthy();
    expect(squat.getByText(/2 × 8 à 60\skg, 1 × 6 à 70\skg, Repos 2:00/)).toBeTruthy();
    expect(screen.queryByTestId("modele-partie-0")).toBeNull();
    await press("modele-commencer");
    expect(nav.navigate).toHaveBeenLastCalledWith("SessionForm", { sport: "muscu_gym", modele: id(1) });
  });
  test("plusieurs sports : chacun a son titre ; une partie sans cible reste visible", async () => {
    await garder(1, "Enchaînement", BRIQUE);
    await ouvrir(ModeleScreen, { id: id(1) });
    expect([0, 1, 2].map((k) => screen.getByTestId(`modele-partie-${k}`).props.children)).toEqual(["Vélo", "Transition", "Course à pied"]);
    expect(screen.queryByTestId("modele-plan-1")).toBeNull();
    await press("modele-prevoir");
    expect(nav.navigate).toHaveBeenLastCalledWith("Plan", { ouvrir: "demain", modele: { sport: "cycling", note: "Enchaînement", minutes: 85, km: null } });
  });
  test("dupliquer donne un nom libre et ouvre la copie", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await ouvrir(ModeleScreen, { id: id(1) });
    await press("modele-dupliquer");
    await press("modele-dupliquer");
    expect((await tous()).map((m) => m.title).sort()).toEqual(["Jambes lourdes", "Jambes lourdes, copie", "Jambes lourdes, copie 2"]);
    expect(nav.replace).toHaveBeenLastCalledWith("Modele", { id: (await tous()).find((m) => m.title.endsWith("copie 2"))!.id });
  });
  test("supprimer revient à la liste ; annuler rend le même modèle", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await ouvrir(ModeleScreen, { id: id(1) });
    await press("modele-supprimer");
    expect([(await tous()).length, nav.goBack.mock.calls.length]).toEqual([0, 1]);
    const { text, action } = dernier(mockMessage)[0];
    expect([text, action.label]).toEqual(["Modèle supprimé", "Annuler"]);
    await act(async () => { action.onPress(); });
    await waitFor(async () => expect(await tous()).toMatchObject([{ id: id(1), title: "Jambes lourdes", structure: JAMBES }]));
  });
  test("un modèle qui n'est plus là : une phrase", async () => {
    await ouvrir(ModeleScreen, { id: id(9) });
    expect(screen.getByText("Ce modèle n’est plus là.")).toBeTruthy();
  });
});

describe("l'éditeur", () => {
  test("créer une séance de musculation : un nom, un exercice de la bibliothèque, une cible ; rien ne part avant", async () => {
    await ouvrir(EditeurScreen, { sport: "muscu_gym" });
    await press("modele-garder");
    expect(screen.getByTestId("e-titre-error").props.children).toBe("Donne-lui un nom.");
    await ecrire("e-titre", "Bas du corps");
    await press("modele-garder");
    expect(screen.getByTestId("e-titre-error").props.children).toBe("Ajoute au moins un exercice ou une durée.");
    await press("e-partie-0-exercice");
    await ecrire("exo-recherche", "squat");
    await press("exo-squat");
    expect(screen.getByTestId("e-0-0-series").props.value).toBe("3");
    // Sans cible, l'exercice disparaîtrait : la phrase est sous sa case.
    await press("modele-garder");
    expect(screen.getByTestId("e-0-0-reps-error").props.children).toBe("Écris ce que tu vises pour squat.");
    expect(await tous()).toEqual([]);
    await ecrire("e-0-0-reps", "8");
    expect(screen.queryByTestId("e-0-0-reps-error")).toBeNull();
    await ecrire("e-0-0-kg", "62,5");
    await ecrire("e-0-0-repos", "120");
    await press("modele-garder");
    const [m] = await tous();
    expect(m).toMatchObject({ title: "Bas du corps", structure: { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ ex: "squat", kind: "weighted", rest: 120, sets: Array(3).fill({ plan: { reps: 8, kg: 62.5 } }) }] }] } });
    expect(nav.replace).toHaveBeenCalledWith("Modele", { id: m!.id });
    expect(mockMessage).toHaveBeenLastCalledWith({ text: "Ce modèle est gardé." });
  });
  test("chaque série a sa cible ; on en ajoute, on en retire", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await ouvrir(EditeurScreen, { id: id(1) });
    expect([0, 1, 2].map((i) => screen.getByTestId(`e-0-0-${i}-kg`).props.value)).toEqual(["60", "60", "70"]);
    await press("e-0-0-serie");
    await ecrire("e-0-0-3-reps", "4");
    await press("e-0-0-0-retirer");
    await press("e-0-1-monter");
    await press("modele-garder");
    expect((await tous())[0]!.structure.parts[0]!.blocks).toMatchObject([{ name: "Gainage" }, { name: "Squat", sets: [{ plan: { reps: 8, kg: 60 } }, { plan: { reps: 6, kg: 70 } }, { plan: { reps: 4, kg: 70 } }] }]);
    expect(nav.goBack).toHaveBeenCalledTimes(1);
  });
  test("une course : distance, durée, répétitions avec leur repos", async () => {
    await ouvrir(EditeurScreen, { sport: "running" });
    await ecrire("e-titre", "Fractionné");
    await ecrire("e-0-distance", "8,5");
    await ecrire("e-0-duree-m", "45");
    await press("e-partie-0-effort");
    await ecrire("e-0-0-fois", "6");
    await press("modele-garder");
    expect(screen.getByTestId("e-0-0-n-error").props.children).toMatch(/^Écris ce que tu vises pour/);
    await ecrire("e-0-0-n", "400");
    await ecrire("e-0-0-repos", "90");
    await press("modele-garder");
    expect((await tous())[0]!.structure).toEqual({ v: 1, parts: [{ sport: "running", plan: { min: 45, km: 8.5 }, blocks: [{ name: "Répétitions prévues", kind: "effort", rest: 90, sets: Array(6).fill({ plan: { m: 400 } }) }] }] });
  });
  test("plusieurs sports : ajouter, une transition, remonter, retirer ; une partie peut n'avoir aucune cible", async () => {
    await ouvrir(EditeurScreen, { sport: "muscu_gym" });
    await ecrire("e-titre", "Muscu puis course");
    expect(screen.getByTestId("e-ajouter-sport").props.accessibilityLabel).toBe("Ajouter un sport");
    await press("e-ajouter-transition");
    expect(screen.queryByTestId("e-ajouter-transition")).toBeNull();
    await press("e-ajouter-sport");
    await press("pv-tous-running");
    await press("e-ajouter-sport");
    await press("pv-tous-yoga");
    await press("e-partie-3-retirer");
    await press("e-partie-1-retirer");
    await press("e-partie-1-monter");
    await press("modele-garder");
    expect((await tous())[0]!.structure).toEqual({ v: 1, parts: [{ sport: "running" }, { sport: "muscu_gym" }] });
  });
  test("partir avec des changements pose la question ; sans changement, non", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await ouvrir(EditeurScreen, { id: id(1) });
    expect(dernier(mockPrevent)[0]).toBe(false);
    await ecrire("e-titre", "Jambes");
    const [actif, partir] = dernier(mockPrevent);
    expect(actif).toBe(true);
    act(() => partir({ data: { action: { type: "GO_BACK" } } }));
    const [titre, , choix] = dernier(mockAlert);
    expect([lu(titre), choix.map((c: { text: string }) => c.text)]).toEqual(["Garder tes changements ?", ["Ne pas garder", "Garder"]]);
    await act(async () => { choix[1].onPress(); });
    expect((await tous())[0]!.title).toBe("Jambes");
  });
  test("tout ce qui se touche est un vrai bouton, avec un nom et 44 points", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await ouvrir(EditeurScreen, { id: id(1) });
    await press("e-ajouter-transition");
    const touches = screen.UNSAFE_root.findAll((n) => typeof n.type === "string" && n.props.accessible === true && typeof n.props.onClick === "function" && typeof n.props.testID === "string");
    expect(touches.length).toBeGreaterThan(10);
    for (const { props } of touches) {
      expect([props.testID, Boolean(props.accessibilityRole), Boolean(props.accessibilityLabel)]).toEqual([props.testID, true, true]);
      const { minHeight, height } = StyleSheet.flatten(props.style) ?? {}, slop = typeof props.hitSlop === "number" ? 2 * props.hitSlop : (props.hitSlop?.top ?? 0) + (props.hitSlop?.bottom ?? 0), haut = Math.max(Number(minHeight) || 0, Number(height) || 0) + slop;
      expect([props.testID, haut >= 44]).toEqual([props.testID, true]);
    }
  });
  test("un nom déjà pris se dit sous le nom", async () => {
    await garder(1, "Jambes lourdes", JAMBES);
    await ouvrir(EditeurScreen, { sport: "yoga" });
    await ecrire("e-titre", "jambes  LOURDES");
    await ecrire("e-0-duree-m", "30");
    await press("modele-garder");
    expect(screen.getByTestId("e-titre-error").props.children).toBe("Un modèle porte déjà ce nom.");
  });
});

describe("les exercices", () => {
  const choisir = async () => { await ouvrir(EditeurScreen, { sport: "muscu_gym" }); await press("e-partie-0-exercice"); };
  test("la fiche : muscle, matériel, consigne et schéma, puis l'ajouter", async () => {
    await choisir();
    await ecrire("exo-recherche", "squat");
    expect(screen.getByTestId("voir-squat").props).toMatchObject({ accessibilityRole: "button", accessibilityLabel: "Voir Squat" });
    await press("voir-squat");
    const fiche = within(screen.getByTestId("fiche-exercice"));
    expect(fiche.getByLabelText(/^Squat\s?: départ, puis arrivée$/)).toBeTruthy();
    expect(fiche.getAllByText(/Jambes/).length).toBeGreaterThan(0);
    await press("fiche-prendre");
    expect(screen.getByTestId("e-0-0")).toBeTruthy();
  });
  test("un exercice à soi : créé, gardé pour la prochaine fois, supprimé, rendu", async () => {
    await choisir();
    await ecrire("exo-recherche", "Tirage bidon");
    await press("exo-creer");
    expect(screen.getByTestId("creation-nom").props.value).toBe("Tirage bidon");
    await press("creation-muscle-dos");
    await press("creation-kind-bodyweight");
    await ecrire("creation-note", "Coudes serrés");
    await press("creation-garder");
    const [mien] = (await chargerModeles("a")).exercises;
    expect(mien).toMatchObject({ name: "Tirage bidon", muscle: "dos", kind: "bodyweight", note: "Coudes serrés" });
    await press("e-partie-0-exercice");
    await press(`voir-mine:${mien!.id}`);
    expect(screen.getByText("Coudes serrés")).toBeTruthy();
    await press("fiche-supprimer");
    expect((await chargerModeles("a")).exercises).toEqual([]);
    await press("exo-annuler");
    expect((await chargerModeles("a")).exercises).toEqual([mien]);
  });
  test("ceux du journal restent proposés ; un nom inconnu se crée", async () => {
    await choisir();
    await ecrire("exo-recherche", "serviette");
    expect(screen.getByText("Tirage serviette")).toBeTruthy();
    await ecrire("exo-recherche", "zzzz");
    expect(lu(screen.getByTestId("exo-creer").props.accessibilityLabel)).toBe("Créer « zzzz »");
  });
});

describe("les cases et le format", () => {
  const cas = JSON.parse(readFileSync(join(__dirname, "../../tests/fixtures/seance-structuree.json"), "utf8")) as { valides: { nom: string; s: Structuree }[] };
  // Un bloc d'efforts a une seule cible dans l'éditeur, et une série sans répétitions y est demandée : ces cas ont leur propre essai.
  const pareils = (s: Structuree) => s.parts.every((p) => (p.blocks ?? []).every((b) => b.kind !== "effort" || b.sets.every((x) => JSON.stringify(x.plan) === JSON.stringify(b.sets[0]!.plan))));
  const modeles = cas.valides.map(({ nom, s }) => [nom, Structure.enModele(s)] as const).filter((x): x is readonly [string, Structuree] => !!x[1] && pareils(x[1]) && !sansCible(enEdition(x[1])));
  // L'éditeur, ici comme sur le site, écrit le genre par défaut et n'a pas de case pour les répétitions en réserve ni pour une charge de zéro.
  const attendu = (s: Structuree): Structuree => ({ ...s, parts: s.parts.map((p) => (p.blocks ? { ...p, blocks: p.blocks.map((b) => ({ ...b, kind: b.kind ?? "weighted", sets: b.sets.map(({ plan }) => { const { rir: _, kg, ...reste } = plan!; return { plan: { ...reste, ...(kg ? { kg } : {}) } }; }) })) } : p)) });
  test("il reste assez de cas partagés", () => expect(modeles.length).toBeGreaterThanOrEqual(5));
  test.each(modeles)("aller et retour : %s", (_, s) => { const rendu = deEdition(enEdition(s, "T")); if (s.parts.length > 1 || s.parts[0]!.plan || s.parts[0]!.blocks?.length) expect(rendu).toEqual(attendu(s)); else expect(rendu).toBeNull(); });
  test("ce qui manque se trouve à sa case ; « Régler chaque série » part de la cible commune", () => {
    const b = { ...exerciceNeuf({ name: "Squat", ex: "squat", kind: "weighted" }), reps: "8" }, e = { titre: "", parts: [{ ...partieNeuve("muscu_gym"), blocs: [{ ...chaqueSerie(b), sets: [{ reps: "8", kg: "" }, { reps: "", kg: "60" }] }] }] };
    expect(chaqueSerie(b).sets).toEqual(Array(3).fill({ reps: "8", kg: "" }));
    expect(sansCible(e)).toEqual({ nom: "Squat", champ: "0-0-1-reps" });
  });
  test("un nom libre", () => expect(nomLibre(["A", "a, copie"], "A, copie")).toBe("A, copie 2"));
});

test("en anglais et en allemand, aucune clé ni phrase française ne se voit", async () => {
  await garder(1, "Legs", JAMBES);
  for (const langue of ["en", "de"] as const) {
    setLocaleForTests(langue);
    const vue = await ouvrir(ModeleScreen, { id: id(1) });
    expect(screen.queryByText(/modeles\./)).toBeNull();
    expect(screen.queryByText(/Commencer|Prévoir|Repos/)).toBeNull();
    vue.unmount();
  }
});
