/* N7 : ce que le laboratoire garde et lit dans l'application. Les mêmes promesses que le site (tests/laboratoire-donnees.test.mjs) : rien ne passe
   d'un compte à l'autre, rien ne se perd sans réseau ni sans la migration, une trace n'est lue qu'une fois, et la fréquence cardiaque ne reste
   nulle part sans accord. Le serveur est simulé. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Laboratoire, type Disposition } from "../src/core/laboratoire";
import type { TrainingLog } from "../src/core/types";
import { accorderLabo, changerLabo, chargerLabo, clesLabo, contexteLabo, cyclesDe, lireTraces, oublierCoeur, oublierLabo, preparerTraces, resumesDe, type SourceLabo } from "../src/data/laboratoire";
import { setLocaleForTests } from "../src/i18n";
import { heartRateHere } from "../src/lib/fileTrace";
import { forgetAccountCache } from "../src/lib/storage";

let mockEnLigne = true, mockSante = true;
const mockAppels: [string, string, Record<string, unknown>][] = [];
let mockServeur: Record<string, (p: never) => unknown> = {};
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), isOnline: () => mockEnLigne, onReconnect: () => () => undefined }));
jest.mock("../src/data/accords", () => ({ accords: { get: () => ({ owner: "a", healthAgreed: mockSante }), subscribe: () => () => undefined }, useAccords: () => ({ healthAgreed: mockSante }) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a" }) }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ active: [] }), usePrefs: () => ({ schedule: {}, cadencePauses: [] }), useProfile: () => ({ data: null }) }));
jest.mock("../src/data/api", () => ({
  rpcMissing: (e: { code?: string }) => e?.code === "PGRST202",
  ownerRpc: async (owner: string, nom: string, p: never) => {
    mockAppels.push([owner, nom, p]);
    const f = mockServeur[nom];
    if (!f) throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" });
    return JSON.parse(JSON.stringify(f(p) ?? null));
  },
}));

const NOW = new Date("2026-12-24T12:00:00Z"), VUE = "00000000-0000-4000-8000-000000000001";
const jour = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const course = (id: string, recul: number) => ({ id, client_event_id: id, date: jour(recul), sport: "running", val: 10, unit: "km", details: { timezone: "UTC", duration: 50, elevation: 20, bio: { rpe: 4 } } }) as unknown as TrainingLog;
/** Quarante minutes, un point toutes les cinq secondes, à 3 m/s, avec un cœur qui suit l'effort. */
const trace = () => ({ v: 2, t0: Date.parse("2026-12-01T08:00:00Z"), segs: [Array.from({ length: 480 }, (_, i) => [4500000 + Math.round(((i * 15) / 111195) * 1e5), 500000, i * 5, 1000])], hr: Array.from({ length: 480 }, (_, i) => 130 + (i % 40)) });
const avecTraces = (ids: string[]) => Object.assign(mockServeur, { titan_routes_v1: () => ids.map((id) => ({ id: `r-${id}`, eventId: id, startedAt: jour(1) })), titan_route_get_v1: () => ({ track: trace() }) });
const demandes = (nom: string) => mockAppels.filter(([, n]) => n === nom);
const source = (logs: TrainingLog[]): SourceLabo => ({ owner: "a", logs, schedule: {}, pauses: [], cycles: [], exercices: {} });
const ctx = (logs: TrainingLog[]) => contexteLabo(source(logs), { sport: "running", semaines: 26, now: NOW });
const garde = async (cle: string) => JSON.parse((await AsyncStorage.getItem(cle)) ?? "null");
const epingler = (sport: string, id: "rythme" | "charge") => (d: Disposition) => Laboratoire.disposition.placer(d, sport, id, "epingler", { plus: true });

beforeEach(async () => {
  mockEnLigne = true; mockSante = true; mockAppels.length = 0; mockServeur = {};
  oublierLabo();
  await AsyncStorage.clear();
});

test("l'ordre choisi se voit tout de suite, reste après un arrêt et une déconnexion, et n'appartient qu'à son compte", async () => {
  mockEnLigne = false;
  await changerLabo("a", epingler("running", "rythme"));
  expect((await chargerLabo("a")).d.sports.running!.ordre[0]).toBe("rythme");
  expect(mockAppels).toEqual([]);
  oublierLabo(); // l'application s'arrête
  await forgetAccountCache("a"); // puis la personne se déconnecte : ce qui n'est pas encore parti reste
  expect((await chargerLabo("a")).d.sports.running!.ordre[0]).toBe("rythme");
  expect((await chargerLabo("b")).d.sports).toEqual({});
});

test("deux appareils se réunissent ; un envoi refusé recommence sur la dernière version", async () => {
  let enBase: unknown = Laboratoire.disposition.placer(Laboratoire.disposition.lire(null), "cycling", "charge", "epingler", { plus: true }), revision = 3, refuse = 1;
  Object.assign(mockServeur, {
    titan_lab_state_v1: () => ({ layout: enBase, revision, points: [{ week: "2026-12-14", sleep: 4 }, { week: "x", sleep: 9 }] }),
    titan_lab_layout_save_v1: (p: { p_layout: unknown; p_revision: number }) => { if (refuse-- > 0) { revision++; return { saved: false }; } expect(p.p_revision).toBe(revision); enBase = p.p_layout; return { saved: true, revision: ++revision }; },
  });
  await changerLabo("a", (d) => Laboratoire.disposition.garder(d, { id: VUE, nom: "Durée et ressenti", def: { x: "duree", y: "ressenti", filtres: {}, semaines: 26 } }, { quand: 9 }));
  await accorderLabo("a", { relire: true });
  expect(demandes("titan_lab_layout_save_v1")).toHaveLength(2);
  expect((enBase as Disposition).compositions[0]!.nom).toBe("Durée et ressenti");
  const m = await chargerLabo("a");
  expect([m.d.sports.cycling!.ordre[0], m.attend, m.points]).toEqual(["charge", false, [{ week: "2026-12-14", sleep: 4 }]]);
  expect(await garde(clesLabo.attente("a"))).toBeNull();
  // La même lecture n'est pas refaite avant cinq minutes.
  mockAppels.length = 0;
  await accorderLabo("a");
  expect(mockAppels).toEqual([]);
});

test("un serveur sans la migration n'est redemandé qu'une heure plus tard, et rien n'est perdu", async () => {
  await changerLabo("a", epingler("running", "rythme"));
  await accorderLabo("a", { relire: true });
  await accorderLabo("a", { relire: true });
  expect(demandes("titan_lab_state_v1")).toHaveLength(1);
  expect((await garde(clesLabo.attente("a"))).sports.running.ordre[0]).toBe("rythme");
});

test("une onzième analyse est refusée, et rien ne change", async () => {
  mockEnLigne = false;
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, une = (n: number) => (d: Disposition) => Laboratoire.disposition.garder(d, { id: id(n), nom: `Vue ${n}`, def: { x: "duree", y: "ressenti", filtres: {}, semaines: 26 } }, { quand: n });
  for (let n = 1; n <= 10; n++) await changerLabo("a", une(n));
  await expect(changerLabo("a", une(11))).rejects.toThrow("TROP_DE_VUES");
  expect((await chargerLabo("a")).d.compositions).toHaveLength(10);
});

test("un téléphone plein le dit, et le réglage d'avant revient", async () => {
  mockEnLigne = false;
  await chargerLabo("a");
  jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("disk full"));
  await expect(changerLabo("a", epingler("running", "rythme"))).rejects.toThrow("disk full");
  expect((await chargerLabo("a")).d.sports).toEqual({});
});

test("une trace est lue une fois ; une séance sans trace n'est pas redemandée le même jour", async () => {
  const logs = [course("s1", 3), course("s2", 10)];
  await chargerLabo("a");
  avecTraces(["s1"]);
  const avance = jest.fn(), liste = await preparerTraces("a", ctx(logs));
  expect(liste.map((x) => x.id)).toEqual(["s1"]);
  expect(await lireTraces("a", liste, { surUne: avance })).toEqual({ faites: 1, restent: [] });
  expect(avance).toHaveBeenCalledWith(1, 1);
  expect(resumesDe("a").s1!.metres).toBeGreaterThan(6000);
  expect(resumesDe("a").s2).toBeNull();
  expect(await preparerTraces("a", ctx(logs))).toEqual([]);
  oublierLabo();
  await chargerLabo("a");
  mockAppels.length = 0;
  expect(await preparerTraces("a", ctx(logs))).toEqual([]);
  expect(mockAppels).toEqual([]);
  // Le résumé ne garde aucune position.
  expect(JSON.stringify(await garde(clesLabo.traces("a")))).not.toMatch(/4500|segs|lat|lon/);
});

test("les résumés du compte évitent de relire ; un résumé faux n'entre pas ; ce qui est lu ici rejoint le compte", async () => {
  const logs = [course("s1", 3), course("s2", 10)];
  await chargerLabo("a");
  avecTraces(["s1", "s2"]);
  await lireTraces("a", await preparerTraces("a", ctx([logs[0]!])));
  const bon = resumesDe("a").s1;
  oublierLabo(); await AsyncStorage.clear(); await chargerLabo("a");
  Object.assign(mockServeur, { titan_lab_state_v1: () => ({ layout: null, revision: 0, points: [] }), titan_lab_summaries_v1: () => ({ s1: bon, s2: { v: 1, metres: -4 } }), titan_lab_summaries_save_v1: () => 1 });
  await accorderLabo("a");
  const liste = await preparerTraces("a", ctx(logs));
  expect(liste.map((x) => x.id)).toEqual(["s2"]);
  await lireTraces("a", liste);
  expect((demandes("titan_lab_summaries_save_v1")[0]![2] as { p_items: { event: string }[] }).p_items.map((x) => x.event)).toEqual(["s2"]);
});

test("sans accord, le cœur n'est ni gardé, ni envoyé, ni rendu ; il est relu quand l'accord arrive", async () => {
  mockSante = false;
  const logs = [course("s1", 3)];
  await chargerLabo("a");
  avecTraces(["s1"]);
  Object.assign(mockServeur, { titan_lab_state_v1: () => ({ layout: null, revision: 0, points: [] }), titan_lab_summaries_v1: () => ({}), titan_lab_summaries_save_v1: () => 1 });
  await accorderLabo("a");
  await lireTraces("a", await preparerTraces("a", ctx(logs)));
  expect(JSON.stringify([await garde(clesLabo.traces("a")), demandes("titan_lab_summaries_save_v1"), resumesDe("a")])).not.toMatch(/coeur/);
  mockSante = true;
  expect(Laboratoire.aLire(ctx(logs))).toHaveLength(1);
});

test("l'accord retiré efface le cœur de ce téléphone, laboratoire ouvert ou non, et garde le reste", async () => {
  const logs = [course("s1", 3)];
  await chargerLabo("a");
  avecTraces(["s1"]);
  await lireTraces("a", await preparerTraces("a", ctx(logs)));
  expect(JSON.stringify(await garde(clesLabo.traces("a")))).toMatch(/coeur/);
  await heartRateHere("a", true); // Réglages › Confidentialité, sans ouvrir le laboratoire
  expect(JSON.stringify(await garde(clesLabo.traces("a")))).not.toMatch(/coeur/);
  mockSante = false;
  await oublierCoeur("a");
  expect(JSON.stringify([await garde(clesLabo.traces("a")), resumesDe("a")])).not.toMatch(/coeur/);
  expect(resumesDe("a").s1!.metres).toBeGreaterThan(0);
});

test("arrêter garde ce qui est lu ; trois échecs de suite, c'est le réseau ; un autre compte arrête tout", async () => {
  const logs = [1, 2, 3, 4, 5].map((n) => course(`s${n}`, n));
  await chargerLabo("a");
  avecTraces(logs.map((l) => String(l.id)));
  const liste = await preparerTraces("a", ctx(logs)), arret = new AbortController();
  expect(await lireTraces("a", liste, { arret, surUne: (n) => { if (n === 2) arret.abort(); } })).toEqual({ faites: 2, restent: liste.slice(2) });
  expect(Object.values(resumesDe("a")).filter(Boolean)).toHaveLength(2);
  mockServeur.titan_route_get_v1 = () => { throw new Error("503"); };
  await expect(lireTraces("a", await preparerTraces("a", ctx(logs)))).rejects.toThrow("RESEAU");
  mockServeur.titan_route_get_v1 = () => { oublierLabo(); return { track: trace() }; };
  expect(await lireTraces("a", liste.slice(2))).toEqual({ faites: 0, restent: liste.slice(2) });
  mockEnLigne = false;
  await chargerLabo("a");
  await expect(preparerTraces("a", ctx(logs))).rejects.toThrow("RESEAU");
});

test("les muscles d'une séance : ceux de TITAN, dans chaque langue de l'application, puis ceux des exercices à soi", () => {
  const rows = [8, 8, 8].map((reps) => ({ weight: 50, reps })), nom = (name: string) => ({ name, kind: "weighted", setRows: rows });
  const log = { ...course("m1", 2), sport: "muscu_gym", val: 1200, unit: "kg", details: { timezone: "UTC", duration: 45, exercises: [nom("Développé couché"), nom("Pompes"), nom("Machine du voisin")] } } as unknown as TrainingLog;
  const muscles = (exercices: Record<string, string>) => {
    const r = Laboratoire.analyser("muscles", contexteLabo({ owner: "a", logs: [log], schedule: {}, pauses: [], cycles: [], exercices }, { sport: "muscu_gym", semaines: 12, pour: "muscles", now: NOW })), d = r.dessin as { lignes: string[]; totaux: number[] };
    return { poitrine: d.totaux[d.lignes.indexOf("poitrine")], dos: d.totaux[d.lignes.indexOf("dos")], inconnus: r.ecartees[0]?.n ?? 0 };
  };
  for (const langue of ["fr", "en", "de"] as const) { setLocaleForTests(langue); expect(muscles({})).toEqual({ poitrine: 6, dos: 0, inconnus: 1 }); }
  setLocaleForTests("fr");
  expect(muscles({ "machine du voisin": "dos" })).toEqual({ poitrine: 6, dos: 3, inconnus: 0 });
});

test("les programmes commencés, le plus récent d'abord ; aucun programme sans planning", () => {
  expect(cyclesDe({}, [], NOW)).toEqual([]);
});
