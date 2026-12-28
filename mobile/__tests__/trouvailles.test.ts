// F25: the notebook of finds and the companion follow the website's rules on the phone, offline and without an account.
import { Compagnon, Trouvailles } from "../src/core/trouvailles";
import type { TrainingLog } from "../src/core/types";

const NOW = new Date("2026-12-20T20:00:00Z");
const log = (n: number, sport = "running", more: object = {}) =>
  ({ id: `s${n}-${sport}`, client_event_id: `e${n}-${sport}`, sport, date: new Date(NOW.getTime() - n * 86400000 - 3600000).toISOString(), unit: "min", val: 40, syncStatus: "confirmed", details: { duration: 40 }, ...more }) as unknown as TrainingLog;
const days = (k: number, sport?: string) => Array.from({ length: k }, (_, i) => log(k - 1 - i, sport));

test("one active day, one find; the sport of the day opens its page", () => {
  const e = Trouvailles.etat([...days(3), log(0, "swimming", { date: "2026-12-01T10:00:00Z" })], { now: NOW });
  expect(e.pages.find((p) => p.id === "chemin")?.eues).toBe(3);
  expect(e.pages.find((p) => p.id === "rive")?.trouvailles.filter((t) => t.eue && !t.condition)).toHaveLength(1);
});

test("the announced number of days is exact, then the find is there", () => {
  const e = Trouvailles.etat(days(12), { now: NOW }), v = Trouvailles.versLaPage(e, "clairiere");
  expect(v?.ailleurs?.milieu).toBe("chemin");
  const after = Trouvailles.etat(days(12 + (v?.ailleurs?.dans ?? 0)), { now: NOW });
  expect(after.pages.find((p) => p.id === "clairiere")?.trouvailles.find((t) => t.id === v?.ailleurs?.id)?.eue).toBe(true);
});

test("offline: a session still waiting counts only for a visitor, whose journal is the phone", () => {
  const waiting = [log(0, "running", { syncStatus: "pending" })];
  expect(Trouvailles.etat(waiting, { now: NOW }).total).toBe(0);
  expect(Trouvailles.etat(waiting, { now: NOW, visiteur: true }).total).toBe(1);
  expect(Compagnon.etat(waiting, { now: NOW }).age).toBeNull();
  expect(Compagnon.etat(waiting, { now: NOW, visiteur: true }).age).toBe("renardeau");
});

test("a deleted session takes nothing back, from the notebook or from the companion", () => {
  const all = days(12), carnet = Trouvailles.etat(all, { now: NOW }), fox = Compagnon.etat(all, { now: NOW });
  const later = Trouvailles.etat(all.slice(4), { now: NOW, memoire: Trouvailles.retenir(null, carnet) });
  expect(later.total).toBe(carnet.total);
  expect(Trouvailles.decors(later)).toEqual(["aube", "chemin"]);
  expect(Trouvailles.decor(later, "rive")).toBe("aube");
  expect(Compagnon.etat(all.slice(4), { now: NOW, memoire: Compagnon.retenir(null, fox) }).age).toBe(fox.age);
});
