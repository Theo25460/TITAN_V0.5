/* F15 — « Pierre après pierre » dans l'application : chacun sa mesure, une pierre par jour noté, quel que soit le résultat. Les mêmes situations que
   tests/e2e/commune-cairn.e2e.mjs côté site. Le serveur est simulé ; ses refus à lui sont dans sql/tests/300_shared_cairn.sql. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StyleSheet, type ViewStyle } from "react-native";
import { ToastProvider } from "../src/components/Toast";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { CairnImage } from "../src/core/cairn";
import type { TrainingLog } from "../src/core/types";
import { autre, cairn, cle, LINA, mienne, MOI, SACHA, serveur, type Modele, type Serveur } from "../test-fixtures/commune";
import { Alone, plain } from "../test-fixtures/stack";

jest.setTimeout(30000);
const lent = { timeout: 8000 };
const mockRpc = jest.fn(), mockNet = { online: true }, mockJournal: { logs: TrainingLog[] } = { logs: [] };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }), getQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), syncNow: async () => undefined, useLogs: () => ({ active: mockJournal.logs, logs: mockJournal.logs }), useProfile: () => ({ data: null }), usePrefs: () => ({ favoriteSports: [] }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CairnScreen } = require("../src/screens/commune/Cairn");
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { TeamScreen } = require("../src/screens/community/TeamScreen");
const { SyncManager } = require("../src/data/SyncManager");
/* eslint-enable @typescript-eslint/no-require-imports */

/** Une nage de 1 000 m, il y a n jours : « 2:01 /100 m » pour 20,1 minutes. */
const nage = (i: number, n: number, minutes: number, plus: Partial<TrainingLog> = {}): TrainingLog => {
  const id = `99999999-0000-4000-8000-${String(i).padStart(12, "0")}`, d = new Date(); d.setDate(d.getDate() - n); d.setHours(9, 0, 0, 0);
  return { id, client_event_id: id, sport: "swimming", val: 1, unit: "km", date: (d > new Date() ? new Date(Date.now() - 60_000) : d).toISOString(), xp: 200, credits: 20, details: { val1: 1, val2: minutes, duration: minutes, serverReward: true }, syncStatus: "confirmed", ...plus } as unknown as TrainingLog;
};
const AVANT = [nage(1, 30, 21), nage(2, 26, 20), nage(3, 22, 20.5)];

const cadre = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
let s: Serveur, client: QueryClient;
const allers: [string, object | undefined][] = [];
const arbre = (Ecran: unknown, params?: object) => <QueryClientProvider client={client}><SafeAreaProvider initialMetrics={cadre}><ToastProvider><Alone screen={Ecran as never} params={params} navigate={(n, p) => { allers.push([n, p]); }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>;
/** Un écran, un serveur et un journal tenus en main. */
function monter(Ecran: unknown, changer: Partial<Modele> = {}, { journal = AVANT, params }: { journal?: TrainingLog[]; params?: object } = {}) {
  mockJournal.logs = journal; allers.length = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  s = serveur({ cairn: cairn(), ...changer, drapeaux: { "screens.cairn": true, ...changer.drapeaux } });
  for (const l of [...journal]) s.m.seances[l.id] = l.date.slice(0, 10);
  mockRpc.mockImplementation(s.rpc);
  return render(arbre(Ecran, params));
}
const page = (changer: Partial<Modele> = {}, journal?: TrainingLog[]) => monter(CairnScreen, changer, { journal });
const trouver = (id: string) => screen.findByTestId(id, undefined, lent);
const toucher = async (id: string) => { const el = await trouver(id); await act(async () => { fireEvent.press(el); }); };
const lire = (el: { children: unknown[] }): string => el.children.map((c) => (typeof c === "string" ? plain(c) : lire(c as never))).join(" ");
const dit = async (id: string) => lire((await trouver(id)) as never);
const envois = () => s.vers("titan_cairn_note_v1").map((a) => a.p as { cairn: string; logs: string[]; word: string | null; figure?: { v: number } });
const actes = () => s.vers("titan_cairn_act_v1");
beforeEach(async () => { jest.clearAllMocks(); resetDialogs(); mockNet.online = true; await AsyncStorage.clear(); });

// En premier : ce téléphone n'a encore rien lu, il ne connaît que la date gardée par une visite précédente.
test("ailleurs dans l'application : une séance confirmée pose sa pierre ; sans mesure choisie, le serveur n'est pas dérangé", async () => {
  await AsyncStorage.setItem("titan.cairn.v1:owner-a", JSON.stringify(cle(14)));
  const v = monter(SyncManager, {}, { journal: [nage(5, 0, 20.1), ...AVANT] });
  await waitFor(() => expect(envois()).toHaveLength(1), lent);
  expect(s.m.cairn!.stones).toBe(39);
  v.unmount();
  // La mesure quittée : la date s'efface, et plus rien n'est demandé hors de la page.
  const w = page({ cairn: cairn({ mine: null }) });
  await trouver("cairn-choisir");
  await waitFor(async () => expect(await AsyncStorage.getItem("titan.cairn.v1:owner-a")).toBeNull(), lent);
  w.unmount();
  monter(SyncManager);
  await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
  expect(s.appels).toEqual([]);
});

test("premier jour : une mesure choisie en deux gestes, et le cairn commence sans rien attendre de personne", async () => {
  page({ cairn: null });
  await toucher("cairn-commencer");
  expect(await dit("cairn-choix")).toMatch(/Prends ce que tu notes déjà\. Aucun effort maximal n’est demandé/);
  // La première proposée est celle de mon sport le plus noté.
  expect((await trouver("cairn-mesure-nage")).props.accessibilityState).toMatchObject({ checked: true });
  await toucher("cairn-garder");
  await waitFor(() => expect(actes()).toEqual([{ p_action: "choose", p: { sport: "swimming", measure: "nage" } }]), lent);
  expect(await dit("cairn-pierres")).toBe("Le cairn commence ici");
  expect(await dit("cairn-moi")).toMatch(/Toi.*Choisie.*Natation, allure/);
  expect(await dit("cairn-regle")).toMatch(/^Natation : ta prochaine séance pose ta première pierre\. À noter : [^.]*distance[^.]*\. Quel que soit le résultat, la pierre est la même\.$/);
  expect(screen.queryByTestId("cairn-choisir")).toBeNull();
});

test("un groupe en cours : mes séances déjà notées posent leurs pierres une fois ; chacun a un mot, dans l'ordre reçu et de la même couleur", async () => {
  page({}, [nage(5, 1, 19.2), nage(4, 6, 22), ...AVANT]);
  await waitFor(() => expect(screen.getByTestId("cairn-pierres").props.children).toBe("40 pierres"), lent);
  expect(envois()).toHaveLength(1);
  expect(envois()[0]).toEqual({ cairn: "cairn-1", logs: expect.arrayContaining([nage(5, 1, 1).id, nage(4, 6, 1).id]), word: "amelioree" });
  expect(await dit("cairn-moi")).toMatch(/Améliorée/);
  const lignes = screen.getAllByTestId(/^cairn-(moi|personne-)/);
  expect(lignes.map((x) => lire(x as never).match(/Toi|Lina|Noé|Sacha/)?.[0])).toEqual(["Toi", "Lina", "Noé", "Sacha"]);
  expect(lire(lignes[3] as never)).toMatch(/Au refuge/);
  const teinte = (mot: string) => { const l = [screen.getAllByText(mot)[0]!.props.style].flat(Infinity) as { color?: string }[]; return l.reduce<string | undefined>((c, x) => x?.color ?? c, undefined); };
  expect(teinte("Notée")).toBe(teinte("Améliorée"));
  expect(lignes.map((x) => lire(x as never)).join(" ")).not.toMatch(/\d/);
});

test.each([2, 4, 10])("à %i, une séance de plus pose une pierre, lente ou rapide", async (n) => {
  const gens = [autre(MOI, "Camille", "swimming", "nage", null), ...Array.from({ length: n - 1 }, (_, i) => autre(`p${i}`, `Personne ${i}`, "running", "allure", null))];
  for (const minutes of [40, 15.5]) {
    const v = page({ cairn: cairn({ stones: 12, people: gens }) }, [nage(9, 0, minutes), ...AVANT]);
    await waitFor(() => expect(screen.getByTestId("cairn-pierres").props.children).toBe("13 pierres"), lent);
    expect(screen.getAllByTestId(/^cairn-(moi|personne-)/)).toHaveLength(n);
    v.unmount();
  }
});

test("l'image : le lieu et les pierres gardent la même échelle, à la taille du téléphone", async () => {
  // React Native donne à une image embarquée sa taille d'origine quand son style ne dit pas la sienne : le lieu paraissait deux fois trop grand, et le
  // cairn flottait devant la maison.
  await page({ cairn: cairn({ stones: 7, mine: mienne() }) });
  const lieu = await screen.findByTestId("cairn-lieu", { includeHiddenElements: true }, lent), images = lieu.findAll((n: { type: unknown }) => n.type === "Image");
  const taille = (n: { props: { style?: unknown } }) => StyleSheet.flatten(n.props.style as ViewStyle), fond = taille(images[0]), plan = CairnImage.plan(7)!;
  let boite = images[0].parent;
  while (boite && (boite.type as unknown) !== "View") boite = boite.parent;
  const cadre = taille(boite!);
  expect(images.length).toBeGreaterThan(7);
  expect(cadre.width).toEqual(expect.any(Number));
  expect([fond.width, fond.height]).toEqual([cadre.width, cadre.height]);
  expect(Number(fond.width) / Number(fond.height)).toBeCloseTo(plan.largeur / plan.hauteur, 5);
  for (const i of images) expect([typeof taille(i).width, typeof taille(i).height]).toEqual(["number", "number"]);
});

test("mon chiffre se montre à une personne et se retire ; il ne part que pendant l'accord", async () => {
  page({}, [nage(5, 1, 20.1), ...AVANT]);
  await toucher("cairn-moi");
  expect(await dit("cairn-mienne")).toMatch(/Ton départ : 2:03 \/100 m, le milieu de trois séances.*Ta dernière mesure : 2:01 \/100 m.*Ces chiffres restent pour toi/);
  expect(screen.queryByTestId(`cairn-montrer-${SACHA}`)).toBeNull(); // au refuge : personne à qui montrer
  expect(envois().every((e) => !("figure" in e))).toBe(true);
  await toucher(`cairn-montrer-${LINA}`);
  await waitFor(() => expect(envois().at(-1)?.figure).toMatchObject({ v: 2.01 }), lent);
  expect(await dit("cairn-mienne")).toMatch(/Ta dernière mesure se lit chez les personnes choisies/);
  const n = envois().length;
  await toucher(`cairn-montrer-${LINA}`);
  await waitFor(() => expect(actes().at(-1)).toEqual({ p_action: "hide", p: { cairn: "cairn-1", person: LINA } }), lent);
  expect(s.m.cairn!.mine).toMatchObject({ shows: [], figure: null });
  expect(await dit("cairn-mienne")).toMatch(/Ces chiffres restent pour toi/);
  expect(envois()).toHaveLength(n);
});

test("le chiffre d'une autre personne se lit seulement s'il est arrivé ; retiré, il disparaît", async () => {
  page({ cairn: cairn({ people: [autre(MOI, "Camille", "swimming", "nage", null), autre(LINA, "Lina Moreau", "climbing", "cotation", "egalee", { figure: { v: 13, text: "6b" } })] }) });
  expect(await dit(`cairn-personne-${LINA}`)).toMatch(/Chiffre partagé avec toi : 6b/);
  delete s.m.cairn!.people[1]!.figure;
  await act(async () => { await client.invalidateQueries(); });
  await waitFor(() => expect(screen.queryByText(/6b/)).toBeNull(), lent);
});

test("une personne bloquée ou partie n'est plus là : lui montrer mon chiffre est refusé, et la page se remet à jour", async () => {
  page();
  await toucher("cairn-moi");
  await trouver(`cairn-montrer-${LINA}`);
  s.m.cairn!.people = s.m.cairn!.people.filter((p) => p.id !== LINA);
  await toucher(`cairn-montrer-${LINA}`);
  expect(await dit("cairn-mienne")).toMatch(/Cette personne n’est plus dans ce cairn/);
  await waitFor(() => expect(screen.queryByTestId(`cairn-montrer-${LINA}`)).toBeNull(), lent);
  expect(s.m.cairn!.mine!.shows).toEqual([]);
});

test("changer de mesure garde les pierres ; quitter les laisse aux autres", async () => {
  page({ cairn: cairn({ mine: mienne({ days: [cle(-1)], word: "egalee" }) }) });
  await toucher("cairn-moi"); await toucher("cairn-changer");
  expect(await dit("cairn-choix")).toMatch(/Ton départ et ton mot recommencent\. Tes pierres restent/);
  await toucher("cairn-mesure-seance"); await toucher("cairn-garder");
  await waitFor(() => expect(actes().at(-1)).toEqual({ p_action: "choose", p: { cairn: "cairn-1", sport: "swimming", measure: "seance" } }), lent);
  expect(await dit("cairn-pierres")).toBe("38 pierres");
  await toucher("cairn-moi");
  expect(await dit("cairn-mienne")).toMatch(/Ta séance suffit/);
  expect(screen.queryByTestId("cairn-montrer")).toBeNull();
  await toucher("cairn-quitter");
  await act(async () => { fireEvent.press(await screen.findByText("Quitter", undefined, lent)); });
  await waitFor(() => expect(actes().at(-1)).toMatchObject({ p_action: "leave" }), lent);
  expect(await dit("cairn-pierres")).toBe("38 pierres");
  expect(await trouver("cairn-choisir")).toBeTruthy();
});

test("fini : le cairn reste, un autre peut commencer, et rien ne dit que c'était raté", async () => {
  page({ cairn: cairn({ over: true, startsOn: cle(-40), endsOn: cle(-13), stones: 9, mine: mienne({ since: cle(-40), days: [cle(-20)], word: "notee" }) }) });
  expect(await dit("cairn-page")).toMatch(/9 pierres.*Terminé le.*Ce cairn reste plus bas dans la page quand un autre commence/);
  expect(await dit("cairn-page")).not.toMatch(/raté|manqu|échou|perdu|moins|dernier/i);
  await toucher("cairn-recommencer"); await toucher("cairn-garder");
  await waitFor(() => expect(actes().at(-1)).toEqual({ p_action: "choose", p: { sport: "swimming", measure: "nage" } }), lent);
  expect(await dit("cairn-page")).toMatch(/Les cairns d’avant.*9 pierres/);
});

test("hors ligne, rien ne part et rien n'est perdu ; au retour, la pierre se pose une seule fois", async () => {
  const v = page();
  await trouver("cairn-pierres");
  mockNet.online = false;
  mockJournal.logs = [nage(7, 0, 20.4), ...AVANT]; s.m.seances[nage(7, 0, 1).id] = cle(0);
  await act(async () => { v.rerender(arbre(CairnScreen)); });
  expect(envois()).toHaveLength(0);
  expect(await dit("cairn-pierres")).toBe("38 pierres");
  mockNet.online = true; mockJournal.logs = [...mockJournal.logs];
  await act(async () => { v.rerender(arbre(CairnScreen)); });
  await waitFor(() => expect(screen.getByTestId("cairn-pierres").props.children).toBe("39 pierres"), lent);
  mockJournal.logs = [...mockJournal.logs];
  await act(async () => { v.rerender(arbre(CairnScreen)); });
  expect(envois()).toHaveLength(1);
});

test("une séance que le serveur n'a pas encore attend sa pierre, et la page le dit sans presser", async () => {
  page({}, [nage(8, 0, 20.2, { syncStatus: "pending" } as Partial<TrainingLog>), ...AVANT]);
  await toucher("cairn-moi");
  expect(await dit("cairn-mienne")).toMatch(/1 séance attend le réseau\. Sa pierre se posera ensuite/);
  expect(envois()).toHaveLength(0);
});

test("un refus du serveur ne se répète pas en boucle", async () => {
  const v = page({ refus: { titan_cairn_note_v1: "CAIRN_CLOSED" } }, [nage(5, 1, 20.1), ...AVANT]);
  await waitFor(() => expect(envois()).toHaveLength(1), lent);
  mockJournal.logs = [...mockJournal.logs];
  await act(async () => { v.rerender(arbre(CairnScreen)); });
  expect(envois()).toHaveLength(1);
  expect(await dit("cairn-pierres")).toBe("38 pierres");
});

test("la Cordée et les Défis mènent au cairn : parmi les défis en cours une fois sa mesure choisie, sinon parmi ceux qui se lancent", async () => {
  const v = monter(CommunityScreen, {}, { params: { vue: "defis" } });
  expect(await dit("cairn-rangee")).toMatch(/Pierre après pierre.*38 pierres, jusqu’au/);
  await toucher("cairn-rangee");
  expect(allers).toContainEqual(["Cairn", undefined]);
  v.unmount();
  const w = monter(CommunityScreen, { cairn: null }, { params: { vue: "defis" } });
  expect(await dit("cairn-rangee")).toMatch(/Chacun son sport, chacun sa mesure, un seul cairn/);
  w.unmount();
  monter(TeamScreen);
  expect(within(await trouver("cordee-page")).getByTestId("cairn-rangee")).toBeTruthy();
});

test("la rangée ne lit pas le journal et n'envoie rien : elle retient la date, et le suivi de l'application pose les pierres", async () => {
  const u = monter(CommunityScreen, { cairn: cairn({ mine: null }) }, { params: { vue: "defis" } }); // aucune mesure choisie encore sur ce téléphone
  await trouver("cairn-rangee");
  u.unmount();
  const v = monter(CommunityScreen, {}, { params: { vue: "defis" }, journal: [nage(41, 0, 20.1), ...AVANT] });
  await trouver("cairn-rangee");
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem("titan.cairn.v1:owner-a"))!)).toBe(cle(15)), lent);
  expect(envois()).toHaveLength(0);
  v.unmount();
  monter(SyncManager, {}, { journal: [nage(41, 0, 20.1), ...AVANT] });
  await waitFor(() => expect(envois()).toHaveLength(1), lent);
});

test("drapeau fermé, ou serveur sans la migration : aucune rangée, aucune question en trop, et la page le dit simplement", async () => {
  const v = monter(CommunityScreen, { drapeaux: { "screens.cairn": false } }, { params: { vue: "defis" } });
  await trouver("lancer-jours");
  expect(screen.queryByTestId("cairn-rangee")).toBeNull();
  expect(s.vers("titan_cairn_v1")).toHaveLength(0);
  v.unmount();
  const w = monter(CommunityScreen, { absent: ["titan_cairn_v1"] }, { params: { vue: "defis" } });
  await trouver("lancer-jours");
  await waitFor(() => expect(s.vers("titan_cairn_v1")).toHaveLength(1), lent);
  expect(screen.queryByTestId("cairn-rangee")).toBeNull();
  w.unmount();
  page({ absent: ["titan_cairn_v1"] });
  await screen.findByText("Cette page n’est pas encore ouverte.", undefined, lent);
});
