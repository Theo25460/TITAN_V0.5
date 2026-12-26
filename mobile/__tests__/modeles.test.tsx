/* N2 : la bibliothèque du compte. Le serveur est simulé avec ses vraies règles (contrat de la migration 20270102010100) : le changement le plus
   récent gagne, cinq modèles, un refus porte son code. Rien n'est appelé tant que le drapeau est fermé ou que le réseau manque. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render } from "@testing-library/react-native";
import { AppState } from "react-native";
import { Modeles } from "../src/core";
import type { Bibliotheque, MonExercice, Operation, Structuree } from "../src/core/structureTypes";
import { _oublierAbsence, avecTitanPlus, changerModeles, chargerModeles, cles, envoyerModeles, garderExercice, garderModele, ModelesSync, oublierModeles, ouvrirStructure, refusDit, retirerModele } from "../src/data/modeles";
import { forgetAccountCache } from "../src/lib/storage";

let mockOnline = true, mockFlag = true, mockOwner: string | null = "a";
const mockReconnect = new Set<() => void>();
type Serveur = { templates: { id: string; title: string; structure: Structuree }[]; exercises: MonExercice[]; at: Record<string, number>; limite: number; absent: boolean; panne: boolean; /** Ce qui se passe sur le téléphone pendant que le serveur répond. */ pendant: (() => Promise<unknown>) | null };
const mockServeur: Serveur = { templates: [], exercises: [], at: {}, limite: 5, absent: false, panne: false, pendant: null };
const mockAppel = jest.fn(), mockDire = jest.fn();
jest.mock("../src/ui/Message", () => ({ useMessage: () => mockDire }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), isOnline: () => mockOnline, onReconnect: (f: () => void) => { mockReconnect.add(f); return () => mockReconnect.delete(f); } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ owner: mockOwner }) }));
jest.mock("../src/data/flags", () => ({ useServerFlag: () => mockFlag }));
jest.mock("../src/data/hooks", () => ({ useProfile: () => ({ data: { is_elite: false } }) }));
jest.mock("../src/data/api", () => ({
  rpcMissing: (e: { code?: string }) => e?.code === "PGRST202",
  ownerRpc: async (owner: string, name: string, params: { p_ops?: Operation[] }) => {
    const S = mockServeur;
    mockAppel(owner, name, params);
    if (S.panne) throw new Error("503");
    if (S.absent) throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" });
    const refused: { id: string; code: string }[] = [];
    for (const op of params.p_ops ?? []) {
      if ((S.at[op.id] ?? 0) > op.at) { refused.push({ id: op.id, code: "OLDER" }); continue; }
      S.at[op.id] = op.at;
      if (op.do === "template") {
        const deja = S.templates.some((x) => x.id === op.id);
        if (!deja && S.templates.length >= S.limite) { refused.push({ id: op.id, code: "FULL" }); continue; }
        const m = { id: op.id, title: op.title, structure: op.structure };
        S.templates = deja ? S.templates.map((x) => (x.id === op.id ? m : x)) : [m, ...S.templates];
      } else if (op.do === "exercise") { const { do: _, at: __, ...e } = op; S.exercises = [e, ...S.exercises.filter((x) => x.id !== op.id)]; }
      else { S.templates = S.templates.filter((x) => x.id !== op.id); S.exercises = S.exercises.filter((x) => x.id !== op.id); }
    }
    const library = JSON.parse(JSON.stringify({ v: 1, templates: S.templates, exercises: S.exercises, limits: { templates: S.limite, exercises: 100 } }));
    const pendant = S.pendant;
    S.pendant = null;
    await pendant?.();
    return params.p_ops ? { refused, library } : library;
  },
}));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const S: Structuree = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Squat", kind: "weighted", sets: [{ plan: { reps: 8, kg: 60 } }] }] }] };
const modele = (n: number, title = `Modèle ${n}`, structure = S) => garderModele(title, structure, id(n));
const noms = (l: Bibliotheque) => l.templates.map((m) => m.title);
const garde = async (cle: string) => JSON.parse((await AsyncStorage.getItem(cle)) ?? "null");

beforeEach(async () => {
  Object.assign(mockServeur, { templates: [], exercises: [], at: {}, limite: 5, absent: false, panne: false, pendant: null });
  mockOnline = true; mockFlag = true; mockOwner = "a";
  mockAppel.mockClear(); mockDire.mockClear(); mockReconnect.clear();
  oublierModeles(); _oublierAbsence(); ouvrirStructure(false); avecTitanPlus(false);
  await AsyncStorage.clear();
});

test("un modèle gardé se voit tout de suite, part une fois, et reste sur le téléphone", async () => {
  expect(await changerModeles("a", modele(1))).toBeNull();
  expect(noms(await chargerModeles("a"))).toEqual(["Modèle 1"]);
  await envoyerModeles("a");
  expect(mockAppel).toHaveBeenCalledWith("a", "titan_session_library_save_v1", { p_ops: [expect.objectContaining({ do: "template", id: id(1) })] });
  expect(mockServeur.templates).toHaveLength(1);
  expect((await chargerModeles("a")).attente).toEqual([]);
  expect((await garde(cles.copie("a"))).templates).toHaveLength(1);
  mockAppel.mockClear();
  await envoyerModeles("a");
  expect(mockAppel).not.toHaveBeenCalled(); // lue il y a moins de dix minutes, et rien n'attend
});

test("hors ligne : tout marche, et tout repart une fois au retour du réseau, même après un arrêt de l'application", async () => {
  mockOnline = false;
  await changerModeles("a", modele(1));
  await changerModeles("a", modele(1, "Bas du corps"));
  await changerModeles("a", garderExercice({ id: id(9), name: "Tirage serviette", muscle: "dos", equipment: "autre", kind: "bodyweight", note: "" }));
  await envoyerModeles("a");
  expect(mockAppel).not.toHaveBeenCalled();
  oublierModeles(); // l'application s'arrête
  const lib = await chargerModeles("a");
  expect([noms(lib), lib.exercises.map((e) => e.name), lib.attente.length]).toEqual([["Bas du corps"], ["Tirage serviette"], 2]);
  mockOnline = true;
  await envoyerModeles("a");
  expect(mockAppel).toHaveBeenCalledTimes(1);
  expect(mockServeur.templates.map((m) => m.title)).toEqual(["Bas du corps"]);
});

test("une réponse perdue : le même changement repart, le serveur ne le garde qu'une fois", async () => {
  await changerModeles("a", modele(1));
  mockServeur.panne = true;
  await envoyerModeles("a");
  expect((await chargerModeles("a")).attente).toHaveLength(1);
  mockServeur.panne = false;
  await envoyerModeles("a");
  await envoyerModeles("a", { lire: true });
  expect(mockServeur.templates).toHaveLength(1);
});

test("deux appareils : le plus récent gagne, dans les deux sens", async () => {
  await changerModeles("a", modele(1));
  await envoyerModeles("a");
  mockServeur.templates = [{ id: id(1), title: "Changé ailleurs", structure: S }];
  mockServeur.at[id(1)] = Date.now() + 60_000;
  await changerModeles("a", modele(1, "Changé ici, avant"));
  await envoyerModeles("a");
  expect(noms(await chargerModeles("a"))).toEqual(["Changé ailleurs"]);
});

test("sans la migration : la bibliothèque reste sur l'appareil, et le serveur n'est pas redemandé à chaque écran", async () => {
  mockServeur.absent = true;
  await changerModeles("a", modele(1));
  await envoyerModeles("a");
  await changerModeles("a", modele(2));
  await envoyerModeles("a");
  expect(mockAppel).toHaveBeenCalledTimes(1);
  const lib = await chargerModeles("a");
  expect([noms(lib), lib.attente.length]).toEqual([["Modèle 2", "Modèle 1"], 2]);
  _oublierAbsence(); mockServeur.absent = false; // la migration est appliquée
  await envoyerModeles("a");
  expect(mockServeur.templates).toHaveLength(2);
});

test("les refus : cinq modèles, vingt avec TITAN+, un nom déjà pris, un nom vide, un modèle vide ; et celui du serveur", async () => {
  for (let n = 1; n <= 5; n++) expect(await changerModeles("a", modele(n))).toBeNull();
  expect(await changerModeles("a", modele(6))).toBe("plein");
  expect(refusDit("plein", await chargerModeles("a"))).toBe("Tu as déjà 5 modèles.");
  avecTitanPlus(true);
  expect(await changerModeles("a", modele(6))).toBeNull();
  expect(await changerModeles("a", modele(7, " modele 1 "))).toBe("pris");
  expect(await changerModeles("a", modele(7, "  "))).toBe("sansNom");
  expect(await changerModeles("a", modele(7, "Vide", { v: 1, parts: [] }))).toBe("vide");
  // Le serveur ne connaît pas (ou plus) TITAN+ : il dit lequel, et ce modèle reste sur l'appareil.
  const refuses = await envoyerModeles("a");
  expect(refuses).toMatchObject([{ code: "FULL", op: { id: id(6) }, nom: "Modèle 6" }]);
  expect(noms(await chargerModeles("a"))).toHaveLength(6);
  expect(mockServeur.templates).toHaveLength(5);
});

test("le compte est plein : le modèle reste ici, survit à un arrêt et à une déconnexion, et repart quand une place se libère", async () => {
  avecTitanPlus(true);
  for (let n = 1; n <= 6; n++) await changerModeles("a", modele(n));
  await envoyerModeles("a");
  const seulIci = async () => { const lib = await chargerModeles("a"); return lib.templates.filter((m) => Modeles.enAttente(lib, m.id)).map((m) => m.title); };
  expect(await seulIci()).toEqual(["Modèle 6"]);
  // Il n'est pas redemandé à chaque envoi.
  mockAppel.mockClear();
  await envoyerModeles("a");
  expect(mockAppel).not.toHaveBeenCalled();
  oublierModeles(); // l'application s'arrête
  expect(await seulIci()).toEqual(["Modèle 6"]);
  expect(noms(await chargerModeles("a"))).toHaveLength(6);
  oublierModeles();
  await forgetAccountCache("a"); // déconnexion : la copie du compte s'efface, pas ce qui n'existe qu'ici
  expect([await seulIci(), noms(await chargerModeles("a"))]).toEqual([["Modèle 6"], ["Modèle 6"]]);
  await envoyerModeles("a", { lire: true });
  expect(noms(await chargerModeles("a"))).toHaveLength(6);
  await changerModeles("a", retirerModele(id(1)));
  await envoyerModeles("a");
  expect(await seulIci()).toEqual([]);
  expect(mockServeur.templates.map((m) => m.title).sort()).toEqual(["Modèle 2", "Modèle 3", "Modèle 4", "Modèle 5", "Modèle 6"]);
});

test("« Annuler » après une suppression rend le modèle, même quand la liste est au-delà de la limite", async () => {
  avecTitanPlus(true);
  for (let n = 1; n <= 7; n++) await changerModeles("a", modele(n));
  avecTitanPlus(false); // TITAN+ s'est terminé : sept modèles, cinq permis
  await changerModeles("a", retirerModele(id(3)));
  expect(await changerModeles("a", modele(3))).toBe("plein");
  expect(await changerModeles("a", modele(3), { retour: true })).toBeNull();
  expect(noms(await chargerModeles("a"))).toContain("Modèle 3");
});

test("ce qui change pendant une réponse part au tour suivant, une simple lecture comprise", async () => {
  mockServeur.pendant = () => changerModeles("a", modele(1));
  await envoyerModeles("a", { lire: true });
  expect(mockAppel.mock.calls.map(([, nom]) => nom)).toEqual(["titan_session_library_v1", "titan_session_library_save_v1"]);
  mockServeur.pendant = () => changerModeles("a", modele(3));
  await changerModeles("a", modele(2));
  await envoyerModeles("a");
  expect(mockServeur.templates.map((m) => m.title).sort()).toEqual(["Modèle 1", "Modèle 2", "Modèle 3"]);
  expect((await chargerModeles("a")).attente).toEqual([]);
});

test("un refus se dit une fois, avec le nom et la raison, d'où que parte l'envoi", async () => {
  const vue = render(<ModelesSync />);
  await act(async () => {});
  avecTitanPlus(true);
  for (let n = 1; n <= 6; n++) await changerModeles("a", modele(n));
  await act(async () => { await envoyerModeles("a"); });
  expect(mockDire.mock.calls).toEqual([[{ text: "Ton compte est plein : « Modèle 6 » reste sur cet appareil." }]]);
  mockDire.mockClear();
  mockServeur.at[id(2)] = Date.now() + 60_000;
  await changerModeles("a", modele(2, "Changé ici, avant"));
  await act(async () => { await envoyerModeles("a"); });
  expect(mockDire.mock.calls).toEqual([[{ text: "« Changé ici, avant » a changé plus tard sur un autre appareil." }]]);
  vue.unmount();
});

test("supprimer puis annuler revient au même modèle", async () => {
  await changerModeles("a", modele(1));
  await envoyerModeles("a");
  await changerModeles("a", retirerModele(id(1)));
  await envoyerModeles("a");
  expect(mockServeur.templates).toEqual([]);
  await changerModeles("a", modele(1));
  await envoyerModeles("a");
  expect(mockServeur.templates).toMatchObject([{ id: id(1), title: "Modèle 1" }]);
});

test("changer de compte : la copie s'efface, ce qui n'est pas parti reste pour ce compte ; supprimer le compte efface tout", async () => {
  await changerModeles("a", modele(1));
  await envoyerModeles("a");
  mockOnline = false;
  await changerModeles("a", modele(2));
  oublierModeles("a");
  await forgetAccountCache("a");
  expect(await garde(cles.copie("a"))).toBeNull();
  expect(noms(await chargerModeles("b"))).toEqual([]);
  expect(noms(await chargerModeles("a"))).toEqual(["Modèle 2"]);
  mockOnline = true;
  await envoyerModeles("a");
  expect(noms(await chargerModeles("a")).sort()).toEqual(["Modèle 1", "Modèle 2"]);
  await changerModeles("a", modele(3));
  await forgetAccountCache("a", { keepQueue: false });
  expect((await AsyncStorage.getAllKeys()).filter((k) => k.includes("models"))).toEqual([]);
});

test("une réponse qui arrive après un changement de compte n'écrit rien", async () => {
  await changerModeles("a", modele(1));
  const envoi = envoyerModeles("a");
  oublierModeles("a");
  await chargerModeles("b");
  await envoi;
  expect(noms(await chargerModeles("b"))).toEqual([]);
  expect(await garde(cles.copie("b"))).toBeNull();
});

test("le cycle dans l'application : rien drapeau fermé ; ouvert, il lit, puis repart au retour du réseau et de l'application", async () => {
  const retour = jest.spyOn(AppState, "addEventListener");
  mockFlag = false;
  const vue = render(<ModelesSync />);
  await act(async () => {});
  expect(mockAppel).not.toHaveBeenCalled();
  mockFlag = true;
  await act(async () => { vue.rerender(<ModelesSync />); });
  expect(mockAppel).toHaveBeenCalledWith("a", "titan_session_library_v1", {});
  mockOnline = false;
  await changerModeles("a", modele(1));
  mockOnline = true;
  await act(async () => { mockReconnect.forEach((f) => f()); });
  expect(mockServeur.templates).toHaveLength(1);
  await changerModeles("a", modele(2));
  await act(async () => { (retour.mock.calls.at(-1)![1] as (s: string) => void)("active"); });
  expect(mockServeur.templates).toHaveLength(2);
  vue.unmount();
  expect(mockReconnect.size).toBe(0);
  retour.mockRestore();
});
