// Les épreuves d'une région, jouées en entier : toutes les suites de gestes, avec et sans outil. Même moteur que le site.
import { Atlas, explorer, reactions } from "../../atlas/robot.mjs";

export function epreuves(pack) {
  return Object.entries(pack.epreuves).map(([id, ep]) => {
    const lit = (geste) => { let e = Atlas.epreuveDebut(ep), fin = null; while (!(fin = Atlas.issue(ep, e))) e = Atlas.epreuveTour(ep, e, Atlas.permis(ep, e, geste) ? geste : "souffler"); return fin; };
    const x = explorer(ep);
    return { id, franchi: x.franchi, reconnu: x.reconnu, court: x.court.length, hasard: x.chance, reactions: reactions().filter((r) => r.jouer(ep) !== "rate").map((r) => r.nom),
      presse: lit("avancer"), immobile: lit("tenir"), outils: ["corde", "gourde", "cloche"].map((o) => { const y = explorer(ep, o); return { outil: o, franchi: y.franchi, reconnu: y.reconnu }; }) };
  });
}
export const bonnes = (liste) => liste.every((x) => x.franchi && x.reconnu && x.presse === "rate" && x.immobile === "rate" && x.outils.every((o) => o.franchi && o.reconnu));
export const tableau = (liste) => liste.map((x) => ({ epreuve: x.id, franchi: x.franchi, reconnu: x.reconnu, "tours au plus court": x.court, "au hasard": `${(x.hasard * 100).toFixed(1)} %` }));
