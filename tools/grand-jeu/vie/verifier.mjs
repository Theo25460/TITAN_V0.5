/* Ce qui rendrait une journée impossible. Rend la liste des fautes : vide, tout tient debout. */
import { LIEUX, existe, longueur, place, distance } from "./lieux.mjs";
import { HABITANTS } from "./habitants/index.mjs";
import { JOUR, chezDe } from "./moteur.mjs";

const debutDe = (s, qui) => (s.points ? s.points[0] : s.point || place(s.lieu, qui)), finDe = (s, qui) => (s.points ? s.points.at(-1) : s.point || place(s.lieu, qui));
export function incoherences(J) {
  const out = [];
  // Quelqu'un revient à l'heure de la soupe : on va le voir d'abord, et tant pis pour la soupe.
  const accueil = (J.village.evenements || []).some((e) => e.type === "retour" || e.type === "arrivee");
  for (const [qui, g] of Object.entries(J.gens)) {
    const non = (x, s) => out.push(`${J.jour} ${qui} : ${x}${s ? ` (${s.type} ${s.action?.id || s.vers || ""} ${s.de}-${s.a})` : ""}`), segs = g.segments, chez = chezDe(qui, J.village), arrive = segs[0].type === "absent";
    if (segs[0].de !== 0 || segs.at(-1).a !== JOUR) non("la journée a un trou au début ou à la fin");
    if ((!arrive && segs[0].lieu !== chezDe(qui, J.village0 || J.village)) || segs.at(-1).lieu !== chez) non("minuit loin de chez soi");
    segs.forEach((s, i) => {
      const suivant = segs[i + 1];
      if (!(s.a > s.de)) non("ne dure rien", s);
      if (suivant && suivant.de !== s.a) non("trou ou chevauchement", s);
      if (suivant && distance(finDe(s, qui), debutDe(suivant, qui)) > 0.02) non("saute d'un endroit à l'autre", s);
      if (s.lieu && !existe(s.lieu, J.village)) non(`${s.lieu} n'existe pas encore`, s);
      if (s.points && longueur(s.points) / (s.a - s.de) > HABITANTS[qui].vitesse * (s.fuite ? 2.41 : 1.01) && !s.second) non("va trop vite", s);
      if (s.avec && !s.points) {
        const la = J.gens[s.avec]?.segments.find((x) => x.action === s.action && x.de === s.de && x.lieu === s.lieu);
        if (!la && !J.attaques.some((x) => x.cloche >= s.de && x.cloche <= s.a + 60)) non(`${s.avec} n'est pas au rendez-vous`, s);
      }
    });
    const dort = segs.filter((s) => s.type === "sommeil").reduce((t, s) => t + s.a - s.de, 0);
    if (dort < (qui === "renard" ? 240 : 290) && !arrive && !J.attaques.length) non(`dort ${dort} minutes`);
    if (!J.attaques.length && qui !== "renard" && !arrive) for (const r of ["matin", "midi", "soir"]) if (!(r === "soir" && accueil) && !segs.some((s) => s.action?.repas === r || (r === "soir" && s.action?.tablee))) non(`pas de repas : ${r}`);
  }
  for (const a of J.attaques) for (const [qui, g] of Object.entries(J.gens)) for (const s of g.segments) if (s.de < a.fin && s.a > a.debut && !(s.type === "abri" && LIEUX[s.lieu].abri && !a.casse.includes(s.lieu))) out.push(`${J.jour} ${qui} : pas à l'abri pendant le passage`);
  return out;
}
