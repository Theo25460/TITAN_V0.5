/* Le Profil (L7) : le portrait, l'année, la vitrine, une rangée par endroit. Titres, vitrine et niveau dans une feuille ; rien de l'ancien
   compte ne reste. Les calculs et les phrases sont ceux du site (js/app/profil.js, js/textes/fr.js) : le début du fichier les compare. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ProfileScreen } from "../src/screens/profile/ProfileScreen";
import { Format, Progress, Training } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import { rememberCoach } from "../src/data/coachMemory";
import { setLocaleForTests } from "../src/i18n";
import profil from "../src/i18n/messages/profil";
import { annee, reperes } from "../src/lib/annee";
import { dessiner, gagnes } from "../src/lib/insignes";

const mockNavigate = jest.fn(), mockSetOptions = jest.fn(), mockDire = jest.fn(), mockPorter = jest.fn(), mockMontrer = jest.fn(), mockRelire = jest.fn();
type Lu = { data?: unknown; error?: unknown; isLoading?: boolean };
const mockEtat: Record<string, Lu> & { owner?: string; online?: boolean; titresLus?: boolean } = {} as never;
let mockLogs: TrainingLog[] = [];
let mockOwner = "owner-a", mockOnline = true, mockVend = false;
const mockTitresLus: boolean[] = [];
const mockQ = (nom: string) => ({ isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: mockRelire, data: undefined, ...(mockEtat[nom] as Lu) });
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate, setOptions: mockSetOptions }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
const mockLire = jest.fn(async (_o: string, _n: string, _p: { p_action?: string }): Promise<unknown> => { throw new Error("AUTH_REQUIRED"); });
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: (o: string, n: string, p: object) => mockLire(o, n, p) }));
jest.mock("../src/ui/Message", () => ({ useMessage: () => mockDire }));
jest.mock("../src/lib/appleBilling", () => Object.defineProperty({}, "IOS_BILLING_BUILD", { get: () => mockVend }));
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ owner: mockOwner }), useOwner: () => mockOwner }));
jest.mock("../src/data/hooks", () => {
  const { Progress: P } = jest.requireActual("../src/core");
  return { useProfile: () => mockQ("profile"), useAdventure: () => mockQ("adventure"), useLogs: () => ({ ...mockQ("logs"), active: P.activeLogs(mockLogs), coverage: null }) };
});
jest.mock("../src/data/profil", () => ({
  usePorte: () => mockQ("porte"), useVitrine: () => mockQ("vitrine"), usePionnier: () => mockQ("pionnier"),
  useTitres: (lire: boolean) => { mockTitresLus.push(lire); return lire ? mockQ("titres") : { data: undefined, isLoading: false }; },
  usePorter: () => ({ mutate: mockPorter, isPending: false }), useMontrer: () => ({ mutate: mockMontrer, isPending: false }),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, bottom: 16, left: 0, right: 0 } };
let garde = new QueryClient();
const page = (el: ReactElement = <ProfileScreen />) => <QueryClientProvider client={garde}><SafeAreaProvider initialMetrics={metrics}>{el}</SafeAreaProvider></QueryClientProvider>;
const ouvrir = async () => { const v = render(page()); await act(async () => {}); return v; };
const jour = (k: number) => { const d = new Date(); d.setHours(8, 0, 0, 0); d.setDate(d.getDate() - k); return d.toISOString(); };
const course = (k: number, minutes = 50): TrainingLog => ({ id: `c${k}`, sport: "running", val: 9, unit: "km", xp: 400, date: jour(k), details: { duration: minutes } } as unknown as TrainingLog);
const plat = (v: unknown) => String(v).replace(/[\u202f\u00a0]/g, " ");
const RECOMPENSES = [{ world: "aube", chapter: 1, earned_at: jour(90) }, { world: "aube", chapter: 2, earned_at: jour(40) }, { world: "marees", chapter: 1, earned_at: jour(10) }];
const nomDe = (key: string) => dessiner({ key }).nom;

beforeEach(() => {
  jest.clearAllMocks();
  setLocaleForTests("fr");
  mockTitresLus.length = 0;
  garde = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  mockOwner = "owner-a"; mockOnline = true; mockVend = false;
  mockLogs = Array.from({ length: 80 }, (_, k) => course(k * 4 + 1));
  Object.assign(mockEtat, {
    profile: { data: { id: "owner-a", username: "Alex Martin", level: 14, xp: 0, created_at: "2025-02-03T10:00:00Z", appearance: {} } },
    adventure: { data: { owner: "owner-a", level: 14, xp: 2100, next_level_xp: 4000, avatar: "scout", credits: 1260, rewards: RECOMPENSES } },
    logs: { data: [] }, porte: { data: { key: "chapter:aube:2", label: null } }, vitrine: { data: [{ key: "chapter:aube:1", label: null }] }, pionnier: { data: null }, titres: { data: [{ id: "e1", title: "Passeur du Col", expedition: "La Traversée" }] },
  });
});
afterEach(() => setLocaleForTests("fr"));

/* ---------- Les mêmes calculs et les mêmes mots que le site ---------- */
test("l'année compte 52 semaines : les séances actives, leur temps, les semaines où l'on a bougé", () => {
  const now = new Date("2026-12-24T12:00:00"), a = annee(mockLogs, now), attendues = Progress.activeLogs(mockLogs, now);
  expect(a.debuts).toHaveLength(52);
  expect(Format.dateKey(a.debuts[51]!)).toBe(Format.dateKey(Format.weekStart(now)));
  expect(annee([course(400)], new Date()).seances).toBe(0);
  expect(annee(attendues, now).seances).toBe(a.seances);
  expect(a.total).toBe(a.minutes.reduce((x, y) => x + y, 0));
  expect(a.actives).toBe(a.minutes.filter((m) => m > 0).length);
  const mois = reperes(a.debuts, (d) => String(d.getMonth()));
  expect(mois).toHaveLength(3);
  expect(mois[2]!.index - mois[1]!.index).toBeGreaterThan(10);
});

test("le site et l'application comptent la même année", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const code = require("node:fs").readFileSync(require("node:path").join(__dirname, "../../js/app/profil.js"), "utf8");
  /* eslint-enable @typescript-eslint/no-require-imports */
  // Le vrai fichier du site, sans page : il rend alors le seul calcul de l'année, avec les modules communs.
  const module = { exports: {} as { annee: typeof annee } };
  new Function("module", "window", "document", code)(module, { TitanFormat: Format, TitanProgress: Progress, TitanTraining: Training }, undefined);
  const site = module.exports;
  const now = new Date(), a = annee(mockLogs, now);
  expect(site.annee(mockLogs, now)).toEqual(a);
  expect(a.seances).toBeGreaterThan(50);
  // N10 : les deux périodes de l'offre viennent du même fichier que le site (js/core/offres.js) ; tests/offre-periodes.test.mjs les compte.
});

test("les phrases communes au site et à l'application sont les mêmes", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TEXTES } = require("../../js/textes/fr.js");
  // Ce qui se dit autrement ici : un lien envoyé par le téléphone, la page où sont les bilans.
  const ailleurs = ["publique.envoyer", "publique.message", "objets.ferme", "objets.pasPorte", "objets.semaineTenueDetail", "objets.reseauAchat", "offre.coachs"];
  const forme = (v: unknown): unknown => (v && typeof v === "object" ? Object.values(v).map(forme) : String(v).replace(/\{(count|n)\}/g, "{n}"));
  const differentes = Object.entries(profil.fr).flatMap(([cle, ici]) => {
    const nom = cle.replace(/^profil\./, ""), site = nom.split(".").reduce((o: unknown, k) => (o as Record<string, unknown> | undefined)?.[k], TEXTES.profil);
    return ailleurs.includes(nom) || JSON.stringify(forme(site)) === JSON.stringify(forme(ici)) ? [] : [[nom, site, ici]];
  });
  expect(differentes).toEqual([]);
});

/* ---------- L'écran ---------- */
test("PRF-01, 02, 03, 05 : portrait, année, vitrine, puis une rangée par endroit ; onze commandes au plus, réglages derrière la roue", async () => {
  await ouvrir();
  expect(screen.getByText("Alex Martin")).toBeTruthy();
  expect(screen.getByTestId("profile-title").props.accessibilityLabel).toBe(`Titre porté : ${nomDe("chapter:aube:2")}. Le changer`);
  expect(plat(screen.getByTestId("profile-level").props.accessibilityLabel)).toBe("Niveau 14, Gardien");
  const a = annee(mockLogs);
  expect(within(screen.getByTestId("profile-year")).getByTestId("chart")).toBeTruthy();
  expect(plat(screen.getByTestId("year-seances").props.accessibilityLabel)).toBe(`${a.seances} séances`);
  // F39 (changé exprès, avis du 29/12) : la même écriture que dans Séances et Statistiques, à la minute.
  expect(plat(screen.getByTestId("year-temps").props.accessibilityLabel)).toBe(`${plat(Format.duration(a.total))} de sport`);
  expect(screen.getByTestId("insigne-chapter:aube:1").props.accessibilityLabel).toBe(nomDe("chapter:aube:1"));
  expect(within(screen.getByTestId("insigne-chapter:aube:1")).getByTestId("dessin-aube-1", { includeHiddenElements: true })).toBeTruthy();
  for (const [id, dit, route] of [["profile-coach", "Mon coach", "MyCoach"], ["profile-atelier", "Personnaliser, 1 260 crédits", "Atelier"], ["profile-card", "Carte publique", "PublicCard"]] as const) {
    expect(plat(screen.getByTestId(id).props.accessibilityLabel)).toBe(dit);
    fireEvent.press(screen.getByTestId(id));
    expect(mockNavigate).toHaveBeenLastCalledWith(route);
  }
  fireEvent.press(screen.getByTestId("profile-stats"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "stats" } });
  for (const texte of ["Confidentialité", "Notifications", "Réglages", "Aide", "TITAN DNA", "Mes sports"]) expect(screen.queryByText(texte)).toBeNull();
  // L'en-tête : partager l'année, puis la roue.
  const { headerRight } = mockSetOptions.mock.calls.at(-1)![0];
  const outils = render(headerRight());
  fireEvent.press(outils.getByTestId("profile-share"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Retro", { year: new Date().getFullYear() });
  fireEvent.press(outils.getByTestId("profile-settings"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Settings");
});

test("L8, COA-06 : sans coach, la rangée invite ; avec un coach, « Mon coach » ; l'Espace coach pour qui en a un ; cinquante-cinq mots et onze commandes au plus, sans compter les séances en images", async () => {
  // F39 : la grille des dernières séances est un contenu, comme les images d'un fil. Ses cases et leurs mesures se comptent à part, plus bas.
  type Noeud = { children: unknown[]; props?: { testID?: string } };
  const mots = () => { const lire = (n: Noeud): string => (n.props?.testID === "profile-sessions" ? "" : n.children.map((c) => (typeof c === "string" ? c : lire(c as Noeud))).join(" ")); return (plat(lire(screen.UNSAFE_root as never)).match(/[\p{L}\p{N}]+(?:[’',.][\p{L}\p{N}]+)*/gu) ?? []).length; };
  // Les rangées, le titre, le niveau et la vitrine ; puis le partage et la roue de l'en-tête.
  const cases = () => within(screen.getByTestId("profile-sessions")).getAllByRole("button");
  const commandes = () => screen.getAllByRole("button").length - cases().length + 2;
  const suivi = { id: "l1", coach_name: "Hélène Marchetti" }, dit = () => screen.getByTestId("profile-coach").props.accessibilityLabel;
  // Le cas le plus long : l'offre est là aussi.
  mockVend = true;
  const v = await ouvrir();
  expect(cases()).toHaveLength(9);
  expect(plat(cases()[0]!.props.accessibilityLabel)).toMatch(/^Course à pied, 9 km, 50 min, Hier$/);
  fireEvent.press(cases()[0]!);
  expect(mockNavigate).toHaveBeenLastCalledWith("SessionDetail", { id: "c1" });
  expect(dit()).toBe("Mon coach"); // ce téléphone ne sait pas encore
  expect(screen.queryByTestId("profile-coach-space")).toBeNull();
  for (const [liens, espace, phrase] of [[[], false, "Inviter mon coach"], [[suivi], false, "Mon coach"], [[suivi], true, "Mon coach"], [[], true, "Inviter mon coach"]] as const) {
    act(() => rememberCoach(garde, "owner-a", { links: [...liens], space: espace }));
    v.rerender(page());
    expect(dit()).toBe(phrase);
    expect(screen.queryAllByTestId("profile-coach-space")).toHaveLength(espace ? 1 : 0);
    expect(commandes()).toBeLessThanOrEqual(11);
    expect(mots()).toBeLessThanOrEqual(55);
  }
  fireEvent.press(screen.getByTestId("profile-coach-space"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Coach");
  // Un autre compte de ce téléphone n'hérite de rien.
  mockOwner = "owner-b"; v.rerender(page());
  expect(dit()).toBe("Mon coach");
  expect(screen.queryByTestId("profile-coach-space")).toBeNull();
});

test("F3 : coach sur un téléphone neuf : le Profil apprend une fois qu'il y a un espace coach, sans être passé par « Mon coach », et ne le redemande pas", async () => {
  mockLire.mockImplementation(async (_o, _n, p) => (p.p_action === "snapshot" ? { owner: "owner-a", plan: null, links: [{ id: "s", coach_id: "owner-a", athlete_id: "un sportif", coach_name: "Moi", athlete_name: "Sam" }] } : null));
  const lus = () => mockLire.mock.calls.filter(([, , p]) => p.p_action === "snapshot").length;
  await ouvrir();
  expect(await screen.findByTestId("profile-coach-space")).toBeTruthy();
  expect(lus()).toBe(1);
  screen.unmount(); await ouvrir();
  expect(screen.getByTestId("profile-coach-space")).toBeTruthy();
  expect(lus()).toBe(1);
  // Le serveur ne répond pas : le Profil reste celui de toujours, sans demande en boucle.
  screen.unmount(); garde.clear(); mockLire.mockReset(); mockLire.mockRejectedValue(new Error("network"));
  await ouvrir(); await act(async () => {});
  expect(screen.queryByTestId("profile-coach-space")).toBeNull();
  expect(screen.getByTestId("profile-coach")).toBeTruthy();
  expect(lus()).toBe(1);
});

test("aucun titre d'expédition n'est lu à l'ouverture : seulement quand une feuille les montre", async () => {
  await ouvrir();
  expect(mockTitresLus.some(Boolean)).toBe(false);
  fireEvent.press(screen.getByTestId("profile-title"));
  expect(mockTitresLus.at(-1)).toBe(true);
});

test("TITAN+ : une rangée sur Android et sur un iPhone qui vend ; un iPhone qui ne vend rien ne montre que l'accès déjà actif", async () => {
  const v = await ouvrir();
  expect(screen.queryByTestId("profile-subscription")).toBeNull();
  (mockEtat.profile!.data as { is_elite: boolean }).is_elite = true;
  v.rerender(page());
  expect(screen.getByTestId("profile-subscription").props.accessibilityLabel).toBe("TITAN+, Actif");
  (mockEtat.profile!.data as { is_elite: boolean }).is_elite = false; mockVend = true;
  v.rerender(page());
  expect(screen.getByTestId("profile-subscription").props.accessibilityLabel).toBe("TITAN+");
  fireEvent.press(screen.getByTestId("profile-subscription"));
  expect(mockNavigate).toHaveBeenLastCalledWith("TitanPlus");
});

test("le niveau s'ouvre : ce qui manque, le prochain grade, un niveau par sport, puis les paliers", async () => {
  await ouvrir();
  fireEvent.press(screen.getByTestId("profile-level"));
  expect(plat(screen.getByText(/^Encore .* XP avant le niveau 15$/).props.children)).toBe("Encore 1 900 XP avant le niveau 15");
  expect(screen.getByText(/^Prochain grade : Champion/)).toBeTruthy();
  expect(screen.getByText("Membre depuis février 2025")).toBeTruthy();
  const maitrise = Progress.mastery(Progress.activeLogs(mockLogs))[0]!;
  const rangee = within(screen.getByTestId("level-sport-running"));
  expect(rangee.getByText(`Niveau ${maitrise.level}`)).toBeTruthy();
  expect(screen.getByTestId("level-steps-1")).toBeTruthy();
});

test("porter un titre : le serveur est demandé, puis dit ; hors ligne, rien ne part", async () => {
  await ouvrir();
  fireEvent.press(screen.getByTestId("profile-title"));
  expect(screen.getByTestId("title-chapter:aube:2").props.accessibilityState).toEqual({ checked: true });
  expect(screen.getByText("Passeur du Col")).toBeTruthy();
  fireEvent.press(screen.getByTestId("title-exp:e1"));
  expect(mockPorter).toHaveBeenCalledWith("exp:e1", expect.anything());
  const suite = mockPorter.mock.calls[0][1];
  suite.onSuccess({ key: "exp:e1", label: "Passeur du Col" });
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Tu portes « Passeur du Col »." });
  suite.onError(new Error("RATE_LIMITED"));
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Trop de changements. Réessaie dans une heure." });
  suite.onError(new Error("NOT_EARNED"));
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Cet insigne n’est pas encore gagné." });
  mockOnline = false;
  screen.rerender(page());
  fireEvent.press(screen.getByTestId("profile-title"));
  fireEvent.press(screen.getByTestId("title-none"));
  expect(mockPorter).toHaveBeenCalledTimes(1);
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Il faut le réseau pour changer cela." });
});

test("la vitrine : trois insignes au plus, le quatrième attend qu'on en retire un", async () => {
  mockEtat.vitrine = { data: ["chapter:aube:1", "chapter:aube:2"].map((key) => ({ key, label: null })) };
  const v = await ouvrir();
  fireEvent.press(screen.getByTestId("profile-showcase-edit"));
  fireEvent(screen.getByTestId("showcase-chapter:marees:1"), "valueChange", true);
  expect(mockMontrer).toHaveBeenLastCalledWith(["chapter:aube:1", "chapter:aube:2", "chapter:marees:1"], expect.anything());
  mockEtat.vitrine = { data: ["chapter:aube:1", "chapter:aube:2", "chapter:marees:1"].map((key) => ({ key, label: null })) };
  v.rerender(page());
  expect(screen.getByTestId("showcase-exp:e1").props.accessibilityState?.disabled ?? screen.getByTestId("showcase-exp:e1").props.disabled).toBe(true);
  fireEvent(screen.getByTestId("showcase-chapter:aube:1"), "valueChange", false);
  expect(mockMontrer).toHaveBeenLastCalledWith(["chapter:aube:2", "chapter:marees:1"], expect.anything());
});

test("sans séance : une phrase au futur et un bouton ; une lecture ratée propose de réessayer", async () => {
  mockLogs = [];
  const v = await ouvrir();
  expect(screen.getByText("Ton année se dessine séance après séance.")).toBeTruthy();
  expect(screen.getByText("Exemple")).toBeTruthy(); // F39 : le graphique inventé le dit.
  expect(screen.queryByTestId("profile-sessions")).toBeNull();
  expect(screen.getByTestId("couverture-relief")).toBeTruthy();
  fireEvent.press(screen.getByText("Nouvelle séance"));
  expect(mockNavigate).toHaveBeenLastCalledWith("NewSession");
  mockEtat.logs = { data: undefined, error: new Error("NETWORK") };
  v.rerender(page());
  expect(screen.getByText("Tes séances ne sont pas arrivées.")).toBeTruthy();
  fireEvent.press(screen.getByText("Réessayer"));
  expect(mockRelire).toHaveBeenCalled();
});

test("un serveur plus ancien n'a ni titre ni vitrine : l'écran s'en passe, sans bouton mort", async () => {
  mockEtat.porte = { data: null }; mockEtat.vitrine = { data: null };
  await ouvrir();
  expect(screen.queryByTestId("profile-title")).toBeNull();
  expect(screen.queryByTestId("profile-showcase")).toBeNull();
  expect(screen.getByTestId("profile-rows")).toBeTruthy();
});

test("la vitrine n'arrive pas : l'écran le dit et la relit", async () => {
  mockEtat.vitrine = { data: undefined, error: new Error("NETWORK") };
  await ouvrir();
  expect(screen.getByText("Ta vitrine n’est pas arrivée.")).toBeTruthy();
  fireEvent.press(screen.getByText("Réessayer"));
  expect(mockRelire).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId("profile-rows")).toBeTruthy();
});

test("le compte change : la feuille ouverte se ferme", async () => {
  const v = await ouvrir();
  fireEvent.press(screen.getByTestId("profile-level"));
  expect(screen.getByTestId("level-sports")).toBeTruthy();
  mockOwner = "owner-b";
  v.rerender(page());
  await waitFor(() => expect(screen.queryByTestId("level-sports")).toBeNull());
});

test("trois langues : le niveau, l'année et la vitrine", async () => {
  for (const [langue, niveau, an, vitrine] of [["en", "Level 14, ", "My year", "My showcase"], ["de", "Level 14, ", "Mein Jahr", "Meine Vitrine"]] as const) {
    setLocaleForTests(langue);
    const v = await ouvrir();
    expect(screen.getByTestId("profile-level").props.accessibilityLabel).toContain(niveau);
    expect(screen.getByText(an)).toBeTruthy();
    expect(screen.getByText(vitrine)).toBeTruthy();
    v.unmount();
  }
});

test("tant que le compte n'est pas lu, aucun niveau ni grade par défaut", async () => {
  const lus = { profile: mockEtat.profile, adventure: mockEtat.adventure, logs: mockEtat.logs };
  Object.assign(mockEtat, { profile: { isLoading: true }, adventure: { isLoading: true }, logs: { isLoading: true } });
  const v = await ouvrir();
  expect(screen.queryByTestId("profile-level")).toBeNull();
  expect(screen.queryByText(/Niveau \d/)).toBeNull();
  expect(screen.queryByTestId("year-seances")).toBeNull();
  Object.assign(mockEtat, lus);
  v.rerender(page());
  expect(screen.getByTestId("profile-level")).toBeTruthy();
  expect(screen.getByTestId("year-seances")).toBeTruthy();
});

test("un écran étroit et un texte à 200 % : le nom entier reste, les rangées aussi", async () => {
  const nom = "Un pseudo très long de trente-cinq caractères";
  (mockEtat.profile!.data as { username: string }).username = nom;
  const dimensions = jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width: 320, height: 740, fontScale: 2, scale: 1 });
  try {
    await ouvrir();
    expect(screen.getByText(nom).props.numberOfLines).toBeUndefined();
    expect(screen.getByTestId("profile-level")).toBeTruthy();
    for (const id of ["profile-coach", "profile-atelier", "profile-card"]) expect(screen.getByTestId(id)).toBeTruthy();
  } finally {
    dimensions.mockRestore();
  }
});

/* ---------- Les insignes ---------- */
test("un insigne se nomme dans la langue de l'app ; une clé inconnue ne s'affiche pas", () => {
  expect(dessiner({ key: "chapter:aube:1" })).toEqual({ nom: expect.any(String), dessin: "aube-1" });
  expect(dessiner({ key: "exp:x", label: "Passeur" }).dessin).toBe("expedition");
  expect(dessiner({ key: "exp:x", label: "Passeur" }).nom).toBe("Passeur");
  for (const key of ["chapter:lune:1", "chapter:aube:0", "exp:x", "autre"]) expect(dessiner({ key }).nom).toBe("");
  const cles = gagnes(RECOMPENSES as never, [{ id: "e1", title: "Passeur", expedition: "" }]).map((x) => x.key);
  expect(cles).toEqual(["chapter:marees:1", "chapter:aube:2", "chapter:aube:1", "exp:e1"]);
});
