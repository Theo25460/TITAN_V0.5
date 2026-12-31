/* Les étapes, les vagues, le repos et les réparations, en allemand, au tutoiement. Les mêmes fonctions que ../../../../progression/phrases.mjs et economie/phrases.mjs. */
import * as C from "../calcul.mjs";
import { dateDe as date, enChiffres, grand } from "../../../../memoire/langues/de/mots.mjs";

export const NOMS = Object.freeze({ puits: "der Brunnen", tour: "der Wachturm", remparts: "der Wall", auberge: "das Gasthaus", forge: "die Schmiede", ecurie: "der Stall", infirmerie: "die Krankenstube", renard: "der Fuchsbau", marche: "der Markt", cloture: "der Zaun", four: "der Backofen", moulin: "die Mühle", scene: "die kleine Bühne" });
const cas = (vers) => (id) => { const [article, ...nom] = NOMS[id].split(" "), t = nom.join(" "); return `${vers[article]} ${vers.die === "der" ? t.replace("kleine", "kleinen") : t}`; };
export const den = cas({ der: "den", die: "die", das: "das" }), dem = cas({ der: "dem", die: "der", das: "dem" }); // « den Wall », « nach der kleinen Bühne »
export const PHASES = ["das Fundament", "die Mauern", "das Dach"], NOMS_PIEGES = Object.freeze({ lanternes: "Laternen", clochettes: "Glöckchen", braises: "Glut" });
export const EFFETS = Object.freeze({
  tour: ["sein Licht hält 4 Monster auf", "sein Licht hält 12 Monster auf", "sein Licht hält 21 Monster auf"],
  remparts: ["Holz: hält 3 Monster auf", "Stein: hält 10 Monster auf", "Stein und Eisen: hält 16 Monster auf"],
  auberge: ["der Abenteurer kommt alle zwei Wochen vorbei", "du wählst zwischen zwei Quests", "seine Quests führen an einen versteckten Ort"],
  forge: ["Thaïs verkauft Laternen und Glöckchen, 10 % stärker", "sie verkauft auch Glut; Fallen sind 20 % stärker", "Fallen sind 30 % stärker"],
  ecurie: ["jemand geht auf Expedition", "du wählst das Ziel", "zwei sind gleichzeitig unterwegs"],
  infirmerie: ["Reparaturen kosten 20 % weniger", "35 % weniger", "50 % weniger"],
  renard: ["ein erstes Kunststück", "er folgt einer Spur an einen vergessenen Ort", "ein Kunststück zu zweit mit jemandem aus dem Dorf"],
  marche: ["zwei Stile, jede Woche andere", "vier Stile, jede Woche andere", "acht Stile"],
});
const QUI = { tomaz: "ein Zimmermann", thais: "eine Schmiedin", solene: "eine Heilerin", cyprien: "ein Händler", basile: "ein Gastwirt", maia: "eine Musikerin" };
const pieces = (n) => `${enChiffres(n)} Taler`, LETTRES = ["", "Ein Schaden", "Zwei Schäden", "Drei Schäden", "Vier Schäden", "Fünf Schäden", "Sechs Schäden", "Sieben Schäden", "Acht Schäden", "Neun Schäden", "Zehn Schäden", "Elf Schäden", "Zwölf Schäden"], liste = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} und ${L.at(-1)}` : L[0]);

export const enMain = (s) => { const n = C.enMain(s); return n ? `Du warst aktiv: ${n > 1 ? `${n} Bauschritte` : "Ein Bauschritt"} frei.` : ""; };
export function etape(s, id) { const p = C.etape(s, id); return p && `${grand(NOMS[id])}, Level ${p.niveau}: ${p.phase === null ? "die 2 Schritte von heute, " : `${PHASES[p.phase]}, Schritt ${p.etape} von ${p.sur}, `}${pieces(p.prix)}.`; }
export const etapeDabord = () => "Erst weiterbauen? Die Bewohner reparieren solange kostenlos.";
export function attend(s, id, jour) {
  const a = C.attend(s, id, jour);
  if (a.non === "PIECES") return `Es ${a.n === 1 ? "fehlt" : "fehlen"} ${pieces(a.n)}. Das kann warten.`;
  if (a.non === "OUVRE") return a.habitant ? `Hier fehlt noch jemand: ${QUI[a.habitant]}.` : `${grand(NOMS[id])} kommt nach ${dem(a.batiment)}.`;
  if (a.non === "TROP_TOT") return `Noch ${a.n} Level woanders, dann geht es.`;
  return { FINI: "Es ist fertig, und es ist schön.", PAUSE: "Das Dorf macht Pause.", ABIME: "Zuerst wird repariert.", ATTAQUE: "Die Monster sind da. Zuerst in den Unterschlupf.", BOUGER: "Der nächste Schritt kommt, wenn du wieder aktiv bist." }[a.non] || "";
}
/* ---------------------------------------------------------------- les vagues de monstres */
export const approche = (s) => { const v = C.vague(s); return `${v.ombres} Monster ${v.ombres > 1 ? "kommen" : "kommt"} am ${date(s.attaque.arrive)}${C.parGroupes(v) ? " in kleinen Gruppen" : ""} aus dem Nebel.${v.grande ? " Ein großes Monster kommt zuletzt." : ""}`; };
export function prevue(s) {
  const v = C.vague(s), n = v.choses.length;
  if (!v.passent) return C.avecPieges(s) ? "Das Licht des Turms und deine Fallen reichen aus." : "Der Turm und der Wall reichen aus, ohne Fallen.";
  if (C.toutTombe(v)) return `Die Welle ist zu stark für das Dorf. Alles wird zu reparieren sein, für ${pieces(v.cout)}.`;
  return `Die Welle ist zu stark für das Dorf.${n ? ` ${LETTRES[n]} ${n > 1 ? "werden" : "wird"} zu reparieren sein, für ${pieces(v.cout)}.` : ""}`;
}
export const piege = (id) => `${grand(NOMS_PIEGES[id])}: ${pieces(C.prixPiege(id))}. Die Monster werden langsamer, und der Turm hat mehr Zeit.`;
const enListe = (L) => liste(L.map(([p, n]) => `${["", "", "zweimal ", "dreimal "][n]}${NOMS_PIEGES[p]}`));
export function parer(s) { const p = C.pare(s); return p && `Damit nichts durchkommt: ${enListe(p.pieges)}. Das kostet ${pieces(p.prix)}.`; }
export function pasEnVente(s, id) { const n = C.manqueForge(s, id); return n === null ? null : n ? `Thaïs verkauft ${NOMS_PIEGES[id]}, sobald die Schmiede Level ${n} hat.` : "Thaïs verkauft Fallen, sobald ihre Schmiede steht."; }
export function conseiller(s) {
  const c = C.conseille(s);
  return c && `Am günstigsten: ${enListe(c.pieges)}, für ${pieces(c.prix)}. ${c.reste ? "Es bleibt etwas zu reparieren." : "Nichts käme durch."}`;
}
export function fragile(s, id = null) { const f = C.fragile(s, id); return f && `${f === "apres" ? `Nach ${dem(id)} kommt eine gewöhnliche Welle durch.` : "Eine gewöhnliche Welle kommt schon durch."} Der Turm oder der Wall könnte sie aufhalten.`; }
export function apres(e) {
  if (!e.passent) return `Die Monster sind zurück im Nebel. Nichts ist kaputt. ${pieces(e.n)} für das Dorf.`;
  return `${e.fuient ? "Die Monster sind in den Wald geflohen. " : ""}Alle sind wieder aus dem Unterschlupf heraus.${e.crans ? ` ${LETTRES[e.crans]} ${e.crans > 1 ? "sind" : "ist"} zu reparieren.` : " Sonst ist nichts kaputt."}`;
}
export function laisserFaire(s) { const { choses, equipe, reste } = C.laisse(s); return `Die Bewohner machen lassen: kostenlos. ${equipe > 1 ? `In deiner nächsten aktiven Woche beheben sie ${LETTRES[equipe].toLowerCase().replace("schäden", "Schäden")}.` : choses > 1 ? "Sie schaffen eine Reparatur für jede aktive Woche." : "In deiner nächsten aktiven Woche ist es fertig."}${reste ? ` Vor dem nächsten Ausbau ${reste === 1 ? "bleibt" : "bleiben"} ${pieces(reste)} zu zahlen.` : ""}`; }
/** Sous « Tout réparer », quand le jeu garde de quoi bâtir. */
export const onGarde = (s, jour) => { const n = C.garde(s, jour); return n ? `Wir behalten ${pieces(n)} für deinen nächsten Bau.` : null; };
export const signerPacte = () => `Den Pakt schließen: Dein Wall ist ${C.MALUS.pacte.jours / 7} Wochen lang ein Level schwächer. Dafür gibt es eine seltene Seite, wenn eine Welle kommt.`;
export const malus = (s) => (s.malus ? `Der Pakt gilt bis zum ${date(s.malus.fin)}. Ein Level weniger für den Wall, dann eine seltene Seite. Du kannst ihn brechen, ohne die Seite.` : null);
export const RENSEIGNEMENT = "Ein Hinweis und geschenkte Laternen. Sie wirken, sobald die Schmiede steht.";
/* ---------------------------------------------------------------- le repos : jamais sa raison */
export const avantArret = () => `Das Dorf ruht sich mit dir aus. Kein Monster kommt, und nichts geht verloren. Es kommen auch keine Taler dazu, mindestens ${C.SANS_PIECES} Tage lang. Deine Taler kannst du weiter ausgeben.`;
export const arrete = () => "Das Dorf wartet auf dich. Nimm dir die Zeit, die du brauchst.";
export const rouvert = (e, jour) => (!e.vague ? "Das Dorf macht weiter. Nichts hat sich geändert."
  : `Das Dorf macht weiter. ${e.pieces > jour ? `Die Taler kommen am ${date(e.pieces)} zurück. ` : ""}${e.vague > jour ? `Keine Monster vor dem ${date(e.vague)}.` : "Die Monster haben im Nebel gewartet. Sie sind da."}`);
/* ---------------------------------------------------------------- réparer, bâtir, la caravane */
export const reparerTout = (s) => { const r = C.tout(s); return `Alles reparieren: ${pieces(r.prix)}${r.planches ? ", Bretter schon abgezogen" : ""}.${r.rouvre ? " Das Dorf öffnet sofort wieder." : ""}`; };
export const reparerUne = (s, id) => { const r = C.une(s, id); return `Nur ${den(id)} reparieren: ${pieces(r.prix)}.${r.rouvre ? " Das Dorf öffnet sofort wieder." : ""}${r.reste ? " Um den Rest kümmern sich die Bewohner." : ""}`; };
export const batir = (s, id) => { const b = C.bati(s, id); return `${grand(NOMS[id])}, Level ${b.niveau}: ${pieces(b.prix)}${b.enPlus ? `, davon ${enChiffres(b.enPlus)} für die letzten Reparaturen` : ""}.`; };
export function rempart(s, id = null) {
  const r = C.rempart(s, id); if (!r) return null;
  return `${r.apres ? `Baust du zuerst ${den(id)}, wird dein Wall zu schwach.` : "Dein Wall ist zu schwach."} Eine Monsterwelle hinterlässt dann einen Schaden.${!r.niveau ? "" : r.encore ? ` Das nächste Level öffnet nach ${r.encore} ${r.encore > 1 ? "weiteren Bauten" : "weiteren Bau"}.` : ` Level ${r.niveau} kostet ${pieces(r.prix)}.`}`;
}
export const CARAVANE = Object.freeze({
  planches: `Bretter: ${C.PLANCHES} Taler weniger bei deiner nächsten Reparatur.`,
  renseignement: "Ein Hinweis: woher die Welle kommt. Die Laternen stehen schon.",
  voyageur: "Jemand auf der Durchreise. Manchmal bringt das einen versteckten Ort oder ein neues Gesicht.",
  trouvaille: "Ein Fund von dieser Straße, für dein Heft.",
  recit: "Eine Geschichte von unterwegs.",
});
