import { Reponses } from "../src/core/reponses";
import type { TrainingLog } from "../src/core/types";

/* Le calcul est essayé sur le site (tests/reponses.test.mjs) ; ici, l'application charge la même copie et lit les mêmes faits. */
const MAINTENANT = new Date(2026, 11, 23, 20);
const course = (recul: number, km: number, min: number) => {
  const d = new Date(2026, 11, 23, 12);
  d.setDate(d.getDate() - recul);
  return { id: `c${recul}`, sport: "running", unit: "km", val: km, date: d.toISOString(), details: { duration: min } } as unknown as TrainingLog;
};

test("l'application lit les réponses, les records et la phrase d'une séance comme le site", () => {
  const logs = [course(3, 15.8, 88), course(10, 10, 52), course(17, 10, 55), course(24, 10, 56), course(31, 10, 57), course(38, 5, 27)];
  const faits = Reponses.construire(logs, { sport: "running", now: MAINTENANT });
  expect(faits.reponses.map((r) => [r.id, r.forme])).toEqual([["volume", "barres"], ["allure", "ligne"], ["programme", "programme"]]);
  const { liste, dernier } = Reponses.records(logs, { sport: "running", now: MAINTENANT });
  expect(liste.slice(0, 2).map((r) => r.km)).toEqual([5, 10]);
  expect(dernier?.id).toBe("distance:running");
  expect(Reponses.seance(logs[1], logs)).toMatchObject({ id: "meilleure", sur: 3, toutes: true });
  expect(Reponses.mesures(logs, { now: MAINTENANT })).toEqual(["seances", "temps", "distance"]);
});
