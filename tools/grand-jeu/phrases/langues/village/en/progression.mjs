/* Les étapes, les vagues, le repos et les réparations, en anglais britannique. Les mêmes fonctions que ../../../../progression/phrases.mjs et economie/phrases.mjs. */
import * as C from "../calcul.mjs";
import { dateDe as date, enChiffres, grand } from "../../../../memoire/langues/en/mots.mjs";

export const NOMS = Object.freeze({ puits: "the well", tour: "the watchtower", remparts: "the rampart", auberge: "the inn", forge: "the forge", ecurie: "the stable", infirmerie: "the infirmary", renard: "the fox’s den", marche: "the market", cloture: "the fence", four: "the oven", moulin: "the mill", scene: "the small stage" });
export const PHASES = ["the foundations", "the walls", "the roof"], NOMS_PIEGES = Object.freeze({ lanternes: "lanterns", clochettes: "little bells", braises: "embers" });
export const EFFETS = Object.freeze({
  tour: ["its light stops 4 monsters", "its light stops 12 monsters", "its light stops 21 monsters"],
  remparts: ["wood: holds back 3 monsters", "stone: holds back 10 monsters", "stone and iron: holds back 16 monsters"],
  auberge: ["the adventurer stops by, every other week", "you choose between two quests", "the quests lead to a hidden place"],
  forge: ["Thaïs sells lanterns and little bells, 10% stronger", "she also sells embers; traps are 20% stronger", "traps are 30% stronger"],
  ecurie: ["one villager leaves on an expedition", "you choose where they go", "two villagers are away at the same time"],
  infirmerie: ["repairs cost 20% less", "35% less", "50% less"],
  renard: ["a first trick", "it follows a trail to a forgotten place", "a trick with one of the villagers"],
  marche: ["two styles, new ones every week", "four styles, new ones every week", "eight styles"],
});
const QUI = { tomaz: "a carpenter", thais: "a blacksmith", solene: "a healer", cyprien: "a merchant", basile: "an innkeeper", maia: "a musician" };
const pieces = (n) => `${enChiffres(n)} coin${n === 1 ? "" : "s"}`, LETTRES = ["", "One thing", "Two things", "Three things", "Four things", "Five things", "Six things", "Seven things", "Eight things", "Nine things", "Ten things", "Eleven things", "Twelve things"], liste = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} and ${L.at(-1)}` : L[0]);

export const enMain = (s) => { const n = C.enMain(s); return n ? `You’ve been active: ${n > 1 ? `${n} steps` : "one step"} to build.` : ""; };
export function etape(s, id) { const p = C.etape(s, id); return p && `${grand(NOMS[id])}, level ${p.niveau}: ${p.phase === null ? "today’s 2 steps, " : `${PHASES[p.phase]}, step ${p.etape} of ${p.sur}, `}${pieces(p.prix)}.`; }
export const etapeDabord = () => "A step first? The villagers repair for free in the meantime.";
export function attend(s, id, jour) {
  const a = C.attend(s, id, jour);
  if (a.non === "PIECES") return `${grand(pieces(a.n))} short. It can wait.`;
  if (a.non === "OUVRE") return a.habitant ? `${grand(NOMS[id])} is waiting for someone to arrive: ${QUI[a.habitant]}.` : `${grand(NOMS[id])} will come after ${NOMS[a.batiment]}.`;
  if (a.non === "TROP_TOT") return `After ${a.n} more level${a.n > 1 ? "s" : ""} elsewhere, it will be possible.`;
  return { FINI: "It’s finished, and it’s beautiful.", PAUSE: "The village is paused.", ABIME: "Repairs come first.", ATTAQUE: "The monsters are here. Everyone to the shelter first.", BOUGER: "The next step will come on a day when you’re active." }[a.non] || "";
}
/* ---------------------------------------------------------------- les vagues de monstres */
export const approche = (s) => { const v = C.vague(s); return `${v.ombres} monster${v.ombres > 1 ? "s" : ""} will come out of the fog on ${date(s.attaque.arrive)}.${C.parGroupes(v) ? " They come in small groups." : ""}${v.grande ? " A big monster will come last." : ""}`; };
export function prevue(s) {
  const v = C.vague(s), n = v.choses.length;
  if (!v.passent) return C.avecPieges(s) ? "The light of the tower and your traps will be enough." : "The tower and the rampart will be enough, without traps.";
  if (C.toutTombe(v)) return `The wave is too strong for the village. Everything will need repair, for ${pieces(v.cout)}.`;
  return `The wave is too strong for the village.${n ? ` ${LETTRES[n]} will need repair, for ${pieces(v.cout)}.` : ""}`;
}
export const piege = (id) => `${grand(NOMS_PIEGES[id])}: ${pieces(C.prixPiege(id))}. The monsters slow down, and the tower has more time.`;
const enListe = (L) => liste(L.map(([p, n]) => `${["", "", "two sets of ", "three sets of "][n]}${NOMS_PIEGES[p]}`));
export function parer(s) { const p = C.pare(s); return p && `To let nothing through: ${enListe(p.pieges)}. That costs ${pieces(p.prix)}.`; }
export function pasEnVente(s, id) { const n = C.manqueForge(s, id); return n === null ? null : n ? `Thaïs will sell ${NOMS_PIEGES[id]} once the forge is at level ${n}.` : "Thaïs will sell traps once her forge is standing."; }
export function conseiller(s) {
  const c = C.conseille(s);
  return c && `Cheapest choice: ${enListe(c.pieges)}, for ${pieces(c.prix)}. ${c.reste ? "A little will be left to repair." : "Nothing would get through."}`;
}
export function fragile(s, id = null) { const f = C.fragile(s, id); return f && `${f === "apres" ? `After ${NOMS[id]}, an ordinary wave will get through.` : "An ordinary wave already gets through."} The tower or the rampart would stop it.`; }
export function apres(e) {
  if (!e.passent) return `The monsters have gone back into the fog. Nothing is broken. ${grand(pieces(e.n))} for the village.`;
  return `${e.fuient ? "The monsters have fled into the forest. " : ""}Everyone has left the shelter.${e.crans ? ` ${LETTRES[e.crans]} need${e.crans > 1 ? "" : "s"} repair.` : " Nothing more is broken."}`;
}
export function laisserFaire(s) { const { choses, equipe, reste } = C.laisse(s); return `Let the villagers do it: free. ${equipe > 1 ? `They repair ${LETTRES[equipe].toLowerCase()} the next week you’re active.` : choses > 1 ? "They repair one thing for each week you’re active." : "It will be done the next week you’re active."}${reste ? ` Before the next level, ${pieces(reste)} will be left to pay.` : ""}`; }
/** Sous « Tout réparer », quand le jeu garde de quoi bâtir. */
export const onGarde = (s, jour) => { const n = C.garde(s, jour); return n ? `We’re keeping ${pieces(n)} for your next build.` : null; };
export const signerPacte = () => `Sign the pact: your rampart loses one level for ${C.MALUS.pacte.jours / 7} weeks. In return, a rare page if a wave comes.`;
export const malus = (s) => (s.malus ? `The pact holds until ${date(s.malus.fin)}. Your rampart loses one level, then you get a rare page. You can break it, without the page.` : null);
export const RENSEIGNEMENT = "A tip, and free lanterns. They work as soon as the forge is standing.";
/* ---------------------------------------------------------------- le repos : jamais sa raison */
export const avantArret = () => `The village rests with you. No monsters come, and nothing is lost. No coins come in either, for at least ${C.SANS_PIECES} days. You can still spend the ones you have.`;
export const arrete = () => "The village is waiting for you. Take all the time you need.";
export const rouvert = (e, jour) => (!e.vague ? "The village is back. Nothing has changed."
  : `The village is back. ${e.pieces > jour ? `Coins come back on ${date(e.pieces)}. ` : ""}${e.vague > jour ? `No monsters before ${date(e.vague)}.` : "The monsters were waiting in the fog. They are here."}`);
/* ---------------------------------------------------------------- réparer, bâtir, la caravane */
export const reparerTout = (s) => { const r = C.tout(s); return `Repair everything: ${pieces(r.prix)}${r.planches ? ", planks included" : ""}.${r.rouvre ? " The village reopens right away." : ""}`; };
export const reparerUne = (s, id) => { const r = C.une(s, id); return `Repair only ${NOMS[id]}: ${pieces(r.prix)}.${r.rouvre ? " The village reopens right away." : ""}${r.reste ? " The villagers see to the rest." : ""}`; };
export const batir = (s, id) => { const b = C.bati(s, id); return `${grand(NOMS[id])}, level ${b.niveau}: ${pieces(b.prix)}${b.enPlus ? `, including ${enChiffres(b.enPlus)} to finish its repairs` : ""}.`; };
export function rempart(s, id = null) {
  const r = C.rempart(s, id); if (!r) return null;
  return `${r.apres ? `Build ${NOMS[id]} first, and your rampart becomes too weak.` : "Your rampart is too weak."} A wave of monsters will leave one thing broken.${!r.niveau ? "" : r.encore ? ` The next level opens after ${r.encore} more building${r.encore > 1 ? "s or levels" : " or level"}.` : ` Level ${r.niveau} costs ${pieces(r.prix)}.`}`;
}
export const CARAVANE = Object.freeze({
  planches: `Planks: ${C.PLANCHES} coins off your next repair.`,
  renseignement: "A tip: where the wave will come from. Lanterns are already in place.",
  voyageur: "A traveller: an encounter, sometimes a hidden place or a new villager.",
  trouvaille: "A find from this road, to keep in your notebook.",
  recit: "A tale from the road.",
});
