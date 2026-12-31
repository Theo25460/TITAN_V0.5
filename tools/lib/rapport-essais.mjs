// Rapport pour tools/run-tests.mjs : une ligne JSON par fichier terminé (durée, nombre d'essais), une par échec.
// La raison d'un échec s'écrit aussi tout de suite dans le journal : Node ne la donne qu'à la fin, et un lot coupé à sa limite de temps n'y arrive pas.
const phrase = (e) => String(e?.cause?.message ?? e?.message ?? e ?? "").split("\n").slice(0, 6).join("\n").slice(0, 600);
export default async function* rapport(source) {
  for await (const { type, data } of source) {
    if (type === "test:summary" && data.file) yield `${JSON.stringify({ fichier: data.file, ms: Math.round(data.duration_ms), essais: data.counts.tests, sautes: data.counts.skipped })}\n`;
    if (type === "test:fail" && data.details?.error?.failureType !== "subtestsFailed") {
      const raison = phrase(data.details?.error);
      console.log(`  ${data.name}, ligne ${data.line} : ${raison}`);
      yield `${JSON.stringify({ echec: data.name, fichier: data.file, ligne: data.line, raison })}\n`;
    }
  }
}
