/* Ce que le village a vécu, jour par jour, avec ses titres et ses phrases. Lu par l'album (souvenirs.mjs) et par les bulles de l'arbre (bulles.mjs). Pur. */
import { FETES, TEMPS_QUI_PASSE } from "../progression/annee.mjs";
import { MOMENTS } from "../progression/habitants.mjs";
import { villageAu } from "./journal.mjs";
import { remplir } from "./mots.mjs";

/** Ce qui s'est passé au village, jour par jour. */
export function duVillage(village, jour, { souvenirs: T }) {
  const v = villageAu(village, jour), out = [], premiere = Number(village.ouvert.slice(0, 4)), dire = (le, taille, type, [titre, phrase], o = {}) => out.push({ jour: le, taille, type, titre, phrase, ...o });
  dire(village.ouvert, 3, "ouverture", T.PREMIER_JOUR);
  for (const [id, le] of Object.entries(v.arrivees)) if (le !== village.ouvert && !(id === "nine" && v.arrivees.ruben === le)) dire(le, 2, `arrive-${id}`, T.ARRIVE[id], { qui: id });
  let premiers = 0;
  for (const b of v.finis) {
    if (b.niveau === 1) premiers++;
    const [titre, phrase] = T.BATI[b.id][b.niveau - 1];
    dire(b.jour, b.niveau === 1 ? 2 : b.niveau === 3 ? 1 : 0, `bati-${b.id}-${b.niveau}`, [titre, b.id === "marche" && b.niveau === 1 && T.RANGS[premiers] ? remplir(T.HUITIEME, { rang: T.RANGS[premiers] }) : phrase]);
  }
  if (v.complet) dire(v.complet, 3, "complet", T.COMPLET);
  const [a] = v.attaques, g = v.attaques.find((x) => x.grande);
  if (a && !a.grande) dire(a.jour, 2, "vague", a.crans ? T.ATTAQUE.casse : v.finis.some((b) => b.id === "remparts" && b.jour <= a.jour) ? T.ATTAQUE.tient : T.ATTAQUE.tientSans);
  if (g) dire(g.jour, 1, "grande-ombre", T.ATTAQUE.geant);
  for (const m of v.moments) { const x = MOMENTS.find((k) => k.id === m.id); if (x) dire(m.jour, 0, `moment-${m.id}`, [T.MOMENT[x.qui[0]][x.rang], T.MOMENT_TEXTE[x.id]], { fort: x.reste ? 1 : 0 }); }
  for (const [id, le] of Object.entries(v.changes)) {
    const [genre, nom, an] = id.split("-"), rang = (Number(an) - premiere) % 3, fete = genre === "fete" && FETES.find((f) => f.id === nom), t = TEMPS_QUI_PASSE.find((x) => x.id === id);
    if (fete) dire(le, 1, id, [T.FETES[nom][0], T.FETES[nom][1][(Number(an) - premiere) % fete.ans.length]]);
    else if (genre === "saison" && T.SAISONS[nom]) dire(le, 0, id, [T.SAISON[nom], T.SAISONS[nom][rang]]);
    else if (t && T.TEMPS[id]) dire(le, 0, id, [T.TEMPS[id], T.TEMPS_TEXTE[id]]);
  }
  return { v, out };
}
