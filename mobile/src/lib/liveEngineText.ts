/* E4.1 (E4-10): the sentences the live engine composes itself (src/core/web/live-engine.js: progress cues, thresholds, the
   reference of a set, the story told at the end) are French templates around figures and names. In English and German each one
   is recognised by its template and rebuilt in the app language. The names inside (missions, curiosities, calm lines, Voies)
   already follow the language through src/core/live.ts; the beat words (« bornes », « relais »…) come from the live.engine.beat
   keys. A sentence no template knows is returned unchanged (`null` here), so nothing is ever lost or invented. */
import { CATALOGS } from "../i18n/messages";

type Lang = "en" | "de";
type Build = (m: string[], lang: Lang) => string;
type Rule = { re: RegExp; en: Build; de: Build };

let beatIndex: Map<string, { one?: string; many?: string }> | null = null;
/** « bornes » → the English or German word for that beat, singular or plural after `n`. */
function beatWord(word: string, n: number, lang: Lang): string {
  if (!beatIndex) {
    beatIndex = new Map();
    for (const [key, value] of Object.entries(CATALOGS.fr)) {
      const m = /^live\.engine\.beat\.([^.]+)\.(one|many)$/.exec(key);
      if (!m || typeof value !== "string") continue;
      const entry = beatIndex.get(value) ?? {};
      entry[m[2] as "one" | "many"] = `live.engine.beat.${m[1]}.${m[2]}`;
      beatIndex.set(value, entry);
    }
  }
  const entry = beatIndex.get(word);
  const key = entry && (n > 1 ? entry.many ?? entry.one : entry.one ?? entry.many);
  const value = key ? (CATALOGS[lang] as Record<string, unknown>)[key] : undefined;
  return typeof value === "string" ? value : word;
}

const NOVEL: Record<string, { en: string; de: string }> = {
  "un lieu que tu n’avais jamais traversé": { en: "a place you had never crossed", de: "ein Ort, den du nie durchquert hattest" },
  "un mouvement nouveau dans ton répertoire": { en: "a new movement in your repertoire", de: "eine neue Bewegung in deinem Repertoire" },
  "une technique que tu n’avais jamais notée": { en: "a technique you had never noted", de: "eine Technik, die du nie notiert hattest" },
  "des conditions que ton atlas ne connaissait pas": { en: "conditions your atlas did not know", de: "Bedingungen, die dein Atlas nicht kannte" },
};
const novel = (s: string, lang: Lang) => NOVEL[s]?.[lang] ?? s;
/** A decimal written the French way inside a sentence (« 3,5 km ») follows the language. */
const dec = (s: string, lang: Lang) => (lang === "en" ? s.replace(/(\d),(\d)/g, "$1.$2") : s);
/** « 12 min sur 30 », « 3,2 km sur 5 », « 4 bornes sur 6 »: progress towards the goal of the session. */
function goal(s: string, lang: Lang): string {
  const m = /^(\d+(?:,\d)?) (min|km|.+?) sur (\d+(?:[.,]\d+)?)$/.exec(s);
  if (!m) return dec(s, lang);
  const unit = m[2] === "min" || m[2] === "km" ? m[2] : beatWord(m[2], Number(m[3]), lang);
  return `${dec(m[1], lang)} ${unit} ${lang === "en" ? "of" : "von"} ${dec(m[3], lang)}`;
}
/** A stage of the plan (« 30 min », « 2,5 km », « 3 bornes »). */
function stage(s: string, lang: Lang): string {
  const m = /^(\d+(?:,\d)?) (.+)$/.exec(s);
  if (!m || m[2] === "min" || m[2] === "km") return dec(s, lang);
  return `${m[1]} ${beatWord(m[2], Number(m[1].replace(",", ".")), lang)}`;
}
/** « a, b et c » → the list in the language. */
const list = (s: string, lang: Lang, item: (x: string) => string = (x) => x) => {
  const parts = s.split(/, | et /);
  const last = parts.pop()!;
  return parts.length ? `${parts.map(item).join(", ")} ${lang === "en" ? "and" : "und"} ${item(last)}` : item(last);
};

const RULES: Rule[] = [
  // Progress cues
  { re: /^La moitié de ton cap est derrière toi \((.+)\)\.$/, en: ([g], l) => `Half of your goal is behind you (${goal(g, l)}).`, de: ([g], l) => `Die Hälfte deines Ziels liegt hinter dir (${goal(g, l)}).` },
  { re: /^Plan tenu : (.+)\. La suite est libre\.$/, en: ([s], l) => `Plan held: ${stage(s, l)}. The rest is up to you.`, de: ([s], l) => `Plan eingehalten: ${stage(s, l)}. Der Rest ist frei.` },
  { re: /^Étape (\d+) sur (\d+) franchie : (.+)\.$/, en: ([a, b, s], l) => `Stage ${a} of ${b} done: ${stage(s, l)}.`, de: ([a, b, s], l) => `Etappe ${a} von ${b} geschafft: ${stage(s, l)}.` },
  { re: /^Découverte : (.+)\.$/, en: ([d], l) => `Discovery: ${novel(d, l)}.`, de: ([d], l) => `Entdeckung: ${novel(d, l)}.` },
  { re: /^Au-delà de ta médiane récente : (\d+) (.+) contre (\d+)\.$/, en: ([n, w, m], l) => `Beyond your recent median: ${n} ${beatWord(w, Number(n), l)} against ${m}.`, de: ([n, w, m], l) => `Über deinem jüngsten Median: ${n} ${beatWord(w, Number(n), l)} gegenüber ${m}.` },
  { re: /^Ton Écho a (\d+) (.+) d’avance\. Il reste du temps pour le rejoindre, à ton rythme\.$/, en: ([n, w], l) => `Your Echo is ${n} ${beatWord(w, Number(n), l)} ahead. There is still time to catch it, at your own pace.`, de: ([n, w], l) => `Dein Echo hat ${n} ${beatWord(w, Number(n), l)} Vorsprung. Es bleibt Zeit, es einzuholen, in deinem Tempo.` },
  // Thresholds (« Se dépasser »)
  { re: /^Seuil franchi : (\d+) min, un peu plus que ta médiane récente \((\d+) min\), sans hausser l’intensité\.$/, en: ([a, b]) => `Threshold reached: ${a} min, a little more than your recent median (${b} min), without raising the intensity.`, de: ([a, b]) => `Schwelle geschafft: ${a} min, etwas mehr als dein jüngster Median (${b} min), ohne die Intensität zu steigern.` },
  { re: /^Seuil du jour : (\d+) min, un peu plus que ta médiane récente \((\d+) min\), à la même intensité\. La vitesse n’entre pas en compte\.$/, en: ([a, b]) => `Today’s threshold: ${a} min, a little more than your recent median (${b} min), at the same intensity. Speed does not count.`, de: ([a, b]) => `Schwelle des Tages: ${a} min, etwas mehr als dein jüngster Median (${b} min), bei gleicher Intensität. Tempo zählt nicht.` },
  { re: /^Seuil franchi sur (.+), avec de la réserve\. Une seule tentative suffisait : la suite se fait dans ta zone habituelle\.$/, en: ([x]) => `Threshold reached on ${x}, with reps in reserve. One attempt was enough: the rest happens in your usual zone.`, de: ([x]) => `Schwelle bei ${x} geschafft, mit Reserve. Ein Versuch genügte: Der Rest läuft in deiner gewohnten Zone.` },
  { re: /^Séance de récupération : aucun seuil aujourd’hui\.$/, en: () => "Recovery session: no threshold today.", de: () => "Erholungseinheit: heute keine Schwelle." },
  { re: /^Effort ressenti élevé : le seuil est mis de côté\. C’est la bonne décision\.$/, en: () => "High perceived effort: the threshold is set aside. That is the right decision.", de: () => "Hohe gefühlte Anstrengung: Die Schwelle wird zurückgestellt. Das ist die richtige Entscheidung." },
  { re: /^Un seul seuil aujourd’hui : sur un exercice déjà pratiqué, une répétition de plus à la même charge ou un petit palier, en gardant de la réserve\.$/, en: () => "Only one threshold today: on an exercise you already do, one more rep at the same load or a small step up, keeping reps in reserve.", de: () => "Heute nur eine Schwelle: bei einer bekannten Übung eine Wiederholung mehr mit gleichem Gewicht oder eine kleine Steigerung, mit Reserve." },
  { re: /^Pas encore d’exercice comparable : TITAN observe cette séance, elle servira de repère la prochaine fois\.$/, en: () => "No comparable exercise yet: TITAN watches this session, and it will be the reference next time.", de: () => "Noch keine vergleichbare Übung: TITAN beobachtet diese Einheit, sie dient beim nächsten Mal als Bezug." },
  { re: /^Pas encore trois séances comparables : TITAN observe celle-ci, sans seuil\.$/, en: () => "Not three comparable sessions yet: TITAN watches this one, with no threshold.", de: () => "Noch keine drei vergleichbaren Einheiten: TITAN beobachtet diese, ohne Schwelle." },
  { re: /^Dans cette Voie, se dépasser passe par une mission à la fois, jamais par un chiffre imposé\.$/, en: () => "On this Path, pushing further means one mission at a time, never a number you must hit.", de: () => "Auf diesem Weg heißt über sich hinauswachsen eine Mission nach der anderen, nie eine vorgegebene Zahl." },
  // Reference and suggestion of a set (Forge)
  { re: /^(\d+(?:,\d+)?) kg × (\d+)(?:, ou (\d+(?:,\d+)?) kg)?, en gardant au moins une répétition en réserve$/, en: ([a, r, b], l) => `${dec(a, l)} kg × ${r}${b ? `, or ${dec(b, l)} kg` : ""}, keeping at least one rep in reserve`, de: ([a, r, b]) => `${a} kg × ${r}${b ? ` oder ${b} kg` : ""}, mit mindestens einer Wiederholung in Reserve` },
  { re: /^(\d+) répétitions, en gardant au moins une en réserve$/, en: ([r]) => `${r} reps, keeping at least one in reserve`, de: ([r]) => `${r} Wiederholungen, mit mindestens einer in Reserve` },
  { re: /^(\d+) répétitions$/, en: ([r]) => `${r} reps`, de: ([r]) => `${r} Wiederholungen` },
  // The story told at the end
  { re: /^Plan tenu jusqu’au bout : (.+)\. Tu avais dit ce que tu ferais, et tu l’as fait\.$/, en: ([s], l) => `Plan held to the end: ${stage(s, l)}. You said what you would do, and you did it.`, de: ([s], l) => `Plan bis zum Schluss eingehalten: ${stage(s, l)}. Du hattest gesagt, was du tun würdest, und hast es getan.` },
  { re: /^(\d+) étapes? sur (\d+) franchies?\. Ce qui est fait reste fait\.$/, en: ([a, b]) => `${a} of ${b} stages done. What is done stays done.`, de: ([a, b]) => `${a} von ${b} Etappen geschafft. Was getan ist, bleibt getan.` },
  { re: /^(\d+) min d’effort(?:, (\d+) (.+?))?\. Le cap attendra, le chemin est tracé\.$/, en: ([m, n, w], l) => `${m} min of effort${n ? `, ${n} ${beatWord(w, Number(n), l)}` : ""}. The goal can wait; the path is drawn.`, de: ([m, n, w], l) => `${m} min Anstrengung${n ? `, ${n} ${beatWord(w, Number(n), l)}` : ""}. Das Ziel kann warten, der Weg ist gezeichnet.` },
  { re: /^Seuil franchi sur (.+), avec de la réserve : un progrès mesuré, pas un coup de chance\.$/, en: ([x]) => `Threshold reached on ${x}, with reps in reserve: measured progress, not luck.`, de: ([x]) => `Schwelle bei ${x} geschafft, mit Reserve: messbarer Fortschritt, kein Glück.` },
  { re: /^Seuil franchi : (\d+) min à la même intensité\. Un progrès mesuré, sans forcer\.$/, en: ([a]) => `Threshold reached: ${a} min at the same intensity. Measured progress, without forcing.`, de: ([a]) => `Schwelle geschafft: ${a} min bei gleicher Intensität. Messbarer Fortschritt, ohne zu forcieren.` },
  { re: /^Le seuil a été mis de côté quand il le fallait\. Renoncer au bon moment fait partie du progrès\.$/, en: () => "The threshold was set aside when it had to be. Knowing when to stop is part of progress.", de: () => "Die Schwelle wurde zurückgestellt, als es nötig war. Zur rechten Zeit zu verzichten gehört zum Fortschritt." },
  { re: /^Le seuil du jour attendra une prochaine séance comparable\. Rien n’est perdu : celle-ci compte comme les autres\.$/, en: () => "Today’s threshold will wait for a next comparable session. Nothing is lost: this one counts like the others.", de: () => "Die Schwelle des Tages wartet auf eine nächste vergleichbare Einheit. Nichts ist verloren: Diese zählt wie die anderen." },
  { re: /^Pas encore de séance comparable : celle-ci servira de repère la prochaine fois\.$/, en: () => "No comparable session yet: this one will be the reference next time.", de: () => "Noch keine vergleichbare Einheit: Diese dient beim nächsten Mal als Bezug." },
  { re: /^(\d+) min d’effort dans (.+)\.$/, en: ([m, v]) => `${m} min of effort in ${v}.`, de: ([m, v]) => `${m} min Anstrengung in ${v}.` },
  { re: /^Sur ton chemin : (.+)\.$/, en: ([s], l) => `On your way: ${list(s, l, (x) => novel(x, l))}.`, de: ([s], l) => `Auf deinem Weg: ${list(s, l, (x) => novel(x, l))}.` },
  { re: /^Séance libre, sans aucun chiffre : le monde a simplement avancé avec toi\.$/, en: () => "A free session, without a single number: the world simply moved forward with you.", de: () => "Eine freie Einheit, ganz ohne Zahlen: Die Welt ist einfach mit dir vorangekommen." },
  { re: /^(Des|\d+) repos tenus\. (.+)$/, en: ([n, c]) => `${n === "Des" ? "Several" : n} rests kept. ${c}`, de: ([n, c]) => `${n === "Des" ? "Mehrere" : n} Pausen eingehalten. ${c}` },
  { re: /^Missions? accomplies? : (.+)\.$/, en: ([s]) => `${s.includes(", ") ? "Missions" : "Mission"} completed: ${s}.`, de: ([s]) => `${s.includes(", ") ? "Missionen" : "Mission"} erfüllt: ${s}.` },
  { re: /^Séance de récupération : le monde avance aussi avec le calme\.$/, en: () => "Recovery session: the world moves forward with calm too.", de: () => "Erholungseinheit: Auch mit Ruhe kommt die Welt voran." },
];

/** The engine's sentence in English or German, or `null` when no template recognises it. */
export function engineSentence(text: string, lang: Lang): string | null {
  for (const rule of RULES) {
    const m = rule.re.exec(text);
    if (m) return rule[lang](m.slice(1), lang);
  }
  return null;
}
export const ENGINE_RULE_COUNT = RULES.length;
