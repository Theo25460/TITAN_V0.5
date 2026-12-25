/* Les noms de mesures du catalogue, tels qu'ils s'affichent : le catalogue garde ses identifiants et ses mots, l'écran a les accents. */
import { Sports } from "../src/core";
import { metricFields, metricLabel, metricOptionLabel } from "../src/core/sportMetrics";

test("aucun nom de mesure ni de choix ne s'affiche sans ses accents", () => {
  const SANS = /\b(apres|intensite|qualite|decisives|reussi(e|es|s|tes)?|percue?|controle|equipe|series?|technicite|travaillee|amenes|defens(es|eur|ifs)|gagnes|cadres|cles|metres|portes au|repetitions?|precision|denivele|developpe|souleve|epauler?|equilibre|exterieur|reglage|libero|tete|role)\b/i;
  const vus = new Set<string>();
  for (const s of Sports.all() as { id: string }[]) for (const f of metricFields(s.id, true)) {
    vus.add(metricLabel(f));
    for (const o of f.options ?? []) vus.add(metricOptionLabel(o));
  }
  expect(vus.size).toBeGreaterThan(300);
  expect([...vus].filter((v) => SANS.test(v))).toEqual([]);
  expect(vus).toContain("Douleur après");
  expect(vus).toContain("Intensité sparring");
});
