/* R8, points 2 et 6 : chaque notification porte son nom. Re-planifier les rappels n'efface plus une lettre à soi-même ; le récap du lundi
   matin part encore si l'application s'ouvre avant neuf heures ; un nouveau téléphone retrouve les réglages du compte. */
type Prog = { identifier: string; content: { title?: string; body?: string; data?: { url?: string } }; trigger: { date: Date } };
const mockTel: Prog[] = [];
const mockDroit = { granted: true };
let mockN = 0;
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(), SchedulableTriggerInputTypes: { DATE: "date" },
  getPermissionsAsync: async () => mockDroit,
  getAllScheduledNotificationsAsync: async () => [...mockTel],
  cancelScheduledNotificationAsync: async (id: string) => { const i = mockTel.findIndex((n) => n.identifier === id); if (i >= 0) mockTel.splice(i, 1); },
  cancelAllScheduledNotificationsAsync: async () => { mockTel.length = 0; },
  // Comme le système : le même nom remplace la même notification.
  scheduleNotificationAsync: async (r: Omit<Prog, "identifier"> & { identifier?: string }) => { const n = { ...r, identifier: r.identifier ?? `uuid-${++mockN}` }; const i = mockTel.findIndex((x) => x.identifier === n.identifier); if (i >= 0) mockTel.splice(i, 1, n); else mockTel.push(n); return n.identifier; },
}));
jest.mock("../src/lib/notificationChannels", () => ({ ACCENT: "#000", CATEGORY_REMINDER: "r", CHANNELS: { recap: { id: "recap" }, reminders: { id: "reminders" } }, ensureChannels: jest.fn() }));
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setLocaleForTests } from "../src/i18n";
import { applyReminders, cancelReminders, DEFAULT_REMINDERS, localDayOf, nextMonday, planLetters, planNouvelles, planSession, readReminders, reminderText, type ReminderSettings } from "../src/lib/reminders";
import { momentsDe } from "../src/lib/rappelSeance";
import { ownerKey, writeJSON } from "../src/lib/storage";

const TOUT: ReminderSettings = { weeklyRecap: true, training: true, days: [1, 3, 5], hour: 18, minute: 0 }, RIEN = { ...TOUT, weeklyRecap: false, training: false };
const JEUDI = new Date(2026, 11, 24, 12);
const noms = () => mockTel.map((n) => n.identifier).sort();
const lettres = () => mockTel.filter((n) => n.content.data?.url === "titan://capsules").map((n) => [localDayOf(n.trigger.date), n.trigger.date.getHours()]);
beforeEach(async () => { mockTel.length = 0; mockDroit.granted = true; setLocaleForTests("fr"); await AsyncStorage.clear(); });

test("une lettre reste programmée quand les rappels sont refaits, changés puis coupés", async () => {
  await planLetters([{ id: "l1", deliverOn: "2027-06-24" }], JEUDI);
  await applyReminders(TOUT, { now: JEUDI });
  await applyReminders({ ...TOUT, days: [2] }, { now: JEUDI });
  await applyReminders(RIEN, { now: JEUDI });
  expect(lettres()).toEqual([["2027-06-24", 9]]);
  expect(mockTel).toHaveLength(1);
});

test("les lettres se replanifient depuis le serveur : rien en double, une lettre ouverte s'en va, les rappels restent", async () => {
  await applyReminders(TOUT, { now: JEUDI });
  const rappels = noms();
  await planLetters([{ id: "l1", deliverOn: "2027-06-24" }, { id: "l2", deliverOn: "2027-03-01" }, { id: "vieille", deliverOn: "2026-12-01" }], JEUDI);
  await planLetters([{ id: "l1", deliverOn: "2027-06-24" }], JEUDI);
  expect(lettres()).toEqual([["2027-06-24", 9]]);
  expect(noms().filter((n) => !n.startsWith("titan.lettre."))).toEqual(rappels);
});

test("sans l'autorisation du téléphone, aucune lettre n'est programmée et rien n'est demandé", async () => {
  mockDroit.granted = false;
  await planLetters([{ id: "l1", deliverOn: "2027-06-24" }], JEUDI);
  expect(mockTel).toEqual([]);
});

test("ce qu'une ancienne version avait programmé sans nom est repris : un seul rappel, une seule lettre", async () => {
  const ancien = (url: string, i: number) => ({ identifier: `0b1c-${i}`, content: { title: "x", data: { url } }, trigger: { date: new Date(2027, 0, 4, 9) } });
  mockTel.push(ancien("titan://plan", 1), ancien("titan://seance", 2), ancien("titan://capsules", 3), { identifier: "titan-rest-end", content: {}, trigger: { date: new Date() } });
  await applyReminders(TOUT, { now: JEUDI });
  expect(noms()).toContain("0b1c-3");
  expect(noms()).not.toContain("0b1c-1");
  expect(noms()).not.toContain("0b1c-2");
  await planLetters([{ id: "l1", deliverOn: "2027-06-24" }], JEUDI);
  expect(noms()).not.toContain("0b1c-3");
  expect(noms()).toContain("titan-rest-end");
});

test("deux replanifications en même temps ne font pas deux rappels", async () => {
  await Promise.all([applyReminders(TOUT, { now: JEUDI }), applyReminders(TOUT, { now: JEUDI })]);
  expect(new Set(noms()).size).toBe(mockTel.length);
  const jours = mockTel.filter((n) => n.identifier.startsWith("titan.rappel.jour.")).map((n) => localDayOf(n.trigger.date));
  expect(jours).toEqual(["2026-12-25", "2026-12-28", "2026-12-30", "2027-01-01", "2027-01-04", "2027-01-06"]);
});

test("un lundi avant neuf heures : le récap de ce matin parle de la semaine finie, celui d'après est prévu aussi", async () => {
  const lundi = new Date(2026, 11, 28, 7, 30);
  expect(nextMonday(lundi)).toEqual(new Date(2026, 11, 28, 9));
  expect(nextMonday(new Date(2026, 11, 28, 9))).toEqual(new Date(2027, 0, 4, 9));
  await applyReminders({ ...RIEN, weeklyRecap: true }, { now: lundi, weekTarget: 2, week: { sessions: 0, minutes: 0, activeDays: 0 }, lastWeek: { sessions: 2, minutes: 80, activeDays: 2 } });
  const recap = mockTel.filter((n) => n.identifier.startsWith("titan.rappel.recap."));
  expect(recap.map((n) => [localDayOf(n.trigger.date), n.trigger.date.getHours(), n.content.title])).toEqual([["2026-12-28", 9, "Semaine tenue !"], ["2027-01-04", 9, "Ta semaine TITAN"]]);
});

test("une séance prévue a son rappel : un seul ce jour-là, qui survit aux autres et s'en va quand on le retire", async () => {
  await planSession({ at: new Date(2026, 11, 25, 18), title: "Vélo, 45 min" });
  await applyReminders(TOUT, { now: JEUDI, except: "2026-12-25" });
  const du25 = mockTel.filter((n) => localDayOf(n.trigger.date) === "2026-12-25");
  expect(du25.map((n) => [n.content.title, n.content.body])).toEqual([["Vélo, 45 min", "C’est prévu aujourd’hui."]]);
  await planSession(null);
  expect(mockTel.some((n) => localDayOf(n.trigger.date) === "2026-12-25")).toBe(false);
  expect(mockTel.length).toBeGreaterThan(3);
});

test("les heures proposées ne sont jamais déjà passées", () => {
  expect(momentsDe("2026-12-25", JEUDI)).toEqual(["matin", "midi", "soir"]);
  expect(momentsDe("2026-12-24", JEUDI)).toEqual(["midi", "soir"]);
  expect(momentsDe("2026-12-24", new Date(2026, 11, 24, 19))).toEqual([]);
});

test("un nouveau téléphone relit les réglages du compte ; ceux du téléphone gardent la main ; une valeur abîmée reprend le départ", async () => {
  const compte = { weeklyRecap: true, training: true, days: [6, 2, 2, 9], hour: 7, minute: 15 };
  expect(await readReminders("a", compte)).toEqual({ weeklyRecap: true, training: true, days: [2, 6], hour: 7, minute: 15 });
  expect(await readReminders("a", null)).toEqual(DEFAULT_REMINDERS);
  expect(await readReminders("a", { training: "oui", hour: 44, days: "lundi" })).toEqual(DEFAULT_REMINDERS);
  await writeJSON(ownerKey("reminders", "a"), RIEN);
  expect(await readReminders("a", compte)).toEqual(RIEN);
  expect((await readReminders("b", compte)).hour).toBe(7);
});

test("à la déconnexion, tout s'en va, les lettres aussi", async () => {
  await planLetters([{ id: "l1", deliverOn: "2027-06-24" }], JEUDI); await applyReminders(TOUT, { now: JEUDI });
  await cancelReminders();
  expect(mockTel).toEqual([]);
});

test.each(["fr", "en", "de"] as const)("aucun rappel ne presse (%s)", (langue) => {
  setLocaleForTests(langue);
  const { title } = reminderText(new Date(2026, 11, 25, 18), new Set(["2026-12-21"]), 2);
  expect(title).toBe({ fr: "Encore un jour actif si tu en as envie", en: "One more active day if you feel like it", de: "Noch ein aktiver Tag, wenn du Lust hast" }[langue]);
});

test("« Des nouvelles du village » : ses jours à dix-huit heures, dans les trois langues sans jamais dire pourquoi, et elles s'en vont seules", async () => {
  await planLetters([{ id: "l1", deliverOn: "2027-06-24" }], JEUDI);
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    await planNouvelles(["2026-12-20", "2027-01-07", "2027-02-06"], JEUDI);
    const dites = mockTel.filter((n) => n.identifier.startsWith("titan.nouvelles."));
    expect(dites.map((n) => [localDayOf(n.trigger.date), n.trigger.date.getHours()])).toEqual([["2027-01-07", 18], ["2027-02-06", 18]]);
    for (const n of dites) expect(`${n.content.title} ${n.content.body}`).not.toMatch(/bless|convalesc|injur|verletz|repos|rest\\b|santé|health|gesund/i);
  }
  await planNouvelles([], JEUDI);
  expect(noms()).toEqual(["titan.lettre.l1"]);
});
