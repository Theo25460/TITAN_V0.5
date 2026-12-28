// Les lieux où l'on entre : le petit moteur commun à toutes les régions, et la preuve qu'on n'y reste jamais coincé.
export const COMMUN = { entrer: "Entrer", sortir: "Sortir. Tout reste en place", indice: "Un indice", reprendre: "Reprendre la visite", trouve: "Tu as trouvé : {objet}" };

/* -------------------------------------------------- le petit moteur des visites : sans hasard, sans horloge, sans réseau */
export const debut = (i) => ({ salle: i.entree, gagne: false, enigme: i.enigme.depart });
/** Tout ce que l'on peut faire maintenant. « finir » attend un des deux choix de la scène. */
export function possibles(i, e) {
  const s = i.salles[e.salle], out = Object.entries(s.vers).filter(([, p]) => !p.si || e.gagne).map(([vers]) => ({ t: "aller", vers }));
  if (s.enigme && !e.gagne) for (const [id, g] of Object.entries(i.enigme.gestes)) if (!g.si || g.si(e.enigme)) out.push({ t: "geste", id });
  if (s.fin) out.push({ t: "finir" });
  return out;
}
export function jouer(i, e, a) {
  if (!possibles(i, e).some((p) => p.t === a.t && p.vers === a.vers && p.id === a.id)) throw new Error("VISITE_REFUS");
  if (a.t === "aller") return { ...e, salle: a.vers };
  if (a.t === "geste") { const enigme = i.enigme.gestes[a.id].faire(e.enigme); return { ...e, enigme, gagne: i.enigme.gagne(enigme) }; }
  return { ...e, finie: true };
}

/** Tous les états d'une visite. « impasses » : ceux d'où l'on ne peut plus finir. */
export function visites(interieurs) {
  return Object.entries(interieurs).map(([id, i]) => {
    const cle = JSON.stringify, d = new Map([[cle(debut(i)), 0]]), file = [debut(i)], vers = new Map(), salles = new Set();
    let court = null; const fins = [];
    while (file.length) {
      const e = file.shift(), k = cle(e); salles.add(e.salle);
      if (e.finie) { fins.push(k); court ??= d.get(k); continue; }
      for (const a of possibles(i, e)) { const n = jouer(i, e, a), kn = cle(n); vers.set(kn, [...(vers.get(kn) || []), k]); if (!d.has(kn)) { d.set(kn, d.get(k) + 1); file.push(n); } }
    }
    const bons = new Set(fins), pile = [...fins];
    while (pile.length) for (const k of vers.get(pile.pop()) || []) if (!bons.has(k)) { bons.add(k); pile.push(k); }
    return { id, etats: d.size, salles: salles.size, court, impasses: [...d.keys()].filter((k) => !bons.has(k)).length };
  });
}
