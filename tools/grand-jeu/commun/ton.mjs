// Le ton, vérifié de la même façon dans toutes les régions. Rend la liste des fautes : vide, tout va bien.
import { BANNIES, MOTS_PAR_PHRASE } from "../../ecriture.mjs";
import { debut, jouer, possibles } from "./visites.mjs";

/** Tous les textes d'un objet, avec leur clé. */
export const plat = (o, c = "") => (typeof o === "string" ? [[c, o]] : o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => plat(v, c ? `${c}.${k}` : k)) : []);
/** Les phrases qu'une énigme choisit elle-même, dans tous ses états. */
export function enigmes(interieurs) {
  const vus = new Set(), out = [];
  for (const [id, i] of Object.entries(interieurs)) for (const file = [debut(i)]; file.length;) {
    const e = file.pop(), k = JSON.stringify([id, e]);
    if (vus.has(k)) continue;
    vus.add(k); out.push([`${id}.enigme`, i.enigme.dire(e.enigme)]);
    for (const g of Object.values(i.enigme.gestes)) if (g.si && !g.si(e.enigme)) out.push([`${id}.enigme`, g.sinon(e.enigme)]);
    if (!e.finie) for (const a of possibles(i, e)) file.push(jouer(i, e, a));
  }
  return out;
}
const TECHNIQUE = /(?:^|\.)(?:lieu|scene|entree|trouvaille|epreuve|faible|apaise|si|pieces)$/;
export function fautes(textes) {
  const out = [];
  for (const [c, t] of textes) {
    if (TECHNIQUE.test(c)) continue;
    const non = (pourquoi, x = t) => out.push(`${pourquoi} · ${c} · ${x}`);
    for (const phrase of t.split(/(?<=[.!?…:])\s+/)) if (phrase.replace(/[«»]/g, "").trim().split(/\s+/).length > MOTS_PAR_PHRASE) non("trop long", phrase);
    for (const [mot, re] of BANNIES) { re.lastIndex = 0; if (re.test(t)) non(mot); }
    if (/[—–']/.test(t)) non("tiret long ou apostrophe droite");
    if (/\b(?:tu|t’|te|toi) ?(?:es|étais|seras|voilà) (?!au )(?:\p{L}+ )?\p{L}+(?:é|ée|i|ie|u|ue|if|ive|eux|euse|êt|ête|eul|eule)(?!\p{L})/iu.test(t)) non("genre supposé");
    if (/\bXP\b|crédit|calorie|performance|dernière chance|vite avant|expire|dépêche|bravo|félicitations|tu aurais|tu devrais|il faut que tu|n’abandonne/i.test(t)) non("pression");
  }
  return [...new Set(out)];
}
