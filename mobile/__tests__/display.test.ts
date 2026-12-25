/* Ce qui distingue un record. */
import { precision } from "../src/lib/recordPhrases";

test("un record garde ce qui le distingue, sans la règle ; une formulation inconnue ne s'affiche pas", () => {
  const charge = { kind: "strength", unite: "kg" } as const;
  expect(precision({ ...charge, contexte: "Charge la plus élevée déclarée, réalisée sur 5 répétitions. Ce n’est pas un 1RM estimé." }).replace(/\s/g, " ")).toBe("5 reps");
  expect(precision({ ...charge, contexte: "Charge la plus élevée déclarée, réalisée sur 5 répétitions. Variante : front. Ce n’est pas un 1RM estimé." }).replace(/\s/g, " ")).toBe("5 reps, variante front");
  expect(precision({ kind: "climbing", unite: "", contexte: "Fontainebleau bloc · Bloc. Les systèmes de cotation restent séparés." })).toBe("Fontainebleau bloc, Bloc");
  expect(precision({ kind: "duration", unite: "min", contexte: "Un repère historique, pas une recommandation de durée." })).toBe("");
  expect(precision({ ...charge, contexte: "Une formulation que l’application ne connaît pas encore." })).toBe("");
});
