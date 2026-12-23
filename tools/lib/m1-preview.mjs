// M1 — « Essayer un exemple » : what TITAN does with a session, shown before anything is asked. Pure HTML and CSS (no script: the
// public pages only load the shop-window scripts, tools/lib/seo-guard.mjs SCRIPT_ALLOW), so the example costs no request and works
// without JavaScript. Radios choose the sport and the felt effort, a checkbox adds the adventure layer; css/public.css shows the
// matching panel with :has(), and a browser without :has() gets every panel stacked (a static gallery, nothing hidden).
// Every figure comes from the real rules, computed at build time:
//  - the measures each sport keeps are read from the sports catalogue the app uses (js/core/sports-catalog.js);
//  - the XP is js/core/effort.js, the mirror of public.titan_effort_v300 on the server, and is labelled as an estimate — the server
//    stays the only authority, nothing here is credited to anyone.
// Nothing is stored: no account, no session, no storage, no request. The links say what they open and carry the chosen sport only.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { icon, E, esc } from "./public-template.mjs";

const sandbox = { window: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL("../../js/core/sports-catalog.js", import.meta.url), "utf8"), sandbox);
const CATALOG = new Map(sandbox.window.TITAN_SPORTS_SNAPSHOT.map((row) => [row[0], row]));

/* Example sessions: plausible amateur values, written once. `value` is the session's main measure in the sport's own unit. */
export const EXAMPLES = [
  { id: "running", label: "Course à pied", short: "course", icon: "run", value: 8, minutes: 45, line: "8 km en 45 min", derived: "Allure moyenne 5:38 /km, calculée pour toi" },
  { id: "cycling", label: "Vélo", short: "vélo", icon: "bike", value: 32, minutes: 75, line: "32 km en 1 h 15", derived: "Vitesse moyenne 25,6 km/h, calculée pour toi" },
  { id: "muscu_gym", label: "Musculation", short: "musculation", icon: "weight", value: 0, minutes: 60, line: "4 exercices, 16 séries en 1 h", derived: "Séries, répétitions et charges rangées par exercice" },
  { id: "swimming", label: "Natation", short: "natation", icon: "wave", value: 1500, minutes: 40, line: "1 500 m en 40 min", derived: "Allure moyenne 2:40 /100 m, calculée pour toi" },
  { id: "bouldering", label: "Escalade bloc", short: "escalade", icon: "mountain", value: 90, minutes: 90, line: "14 blocs réussis en 1 h 30", derived: "Blocs réussis et essais comptés séance par séance" },
  { id: "hiking", label: "Randonnée", short: "randonnée", icon: "compass", value: 12, minutes: 180, line: "12 km et 650 m de dénivelé en 3 h", derived: "Dénivelé et durée gardés avec la sortie" },
];
/* The three felt efforts offered: the RPE the app asks for after a session (1 to 10). */
export const EFFORTS = [
  { rpe: 3, label: "Facile" },
  { rpe: 6, label: "Modéré" },
  { rpe: 8, label: "Intense" },
];
const DEFAULT_RPE = 6;

/** The XP the server's rule gives this example, capped by the daily ceiling shared by everyone. */
export function exampleXp(ex, rpe) {
  const row = CATALOG.get(ex.id);
  if (!row) throw new Error(`m1-preview: ${ex.id} is not in the sports catalogue`);
  const r = E.effort({ sport: ex.id, profile: row[3], unit: row[2], val: ex.value, details: { duration: ex.minutes, bio: { rpe } } });
  return { xp: Math.min(r.xp, E.DAILY_XP_CAP), capped: r.xp > E.DAILY_XP_CAP };
}
/** The measures the app keeps for this sport, by the catalogue's priority (four at most, optional ones included). */
export function sportMeasures(id, count = 4) {
  const row = CATALOG.get(id);
  if (!row) throw new Error(`m1-preview: ${id} is not in the sports catalogue`);
  return [...row[7]].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99)).slice(0, count).map((m) => m.label);
}
const nb = (n) => n.toLocaleString("fr-FR");
const unitWord = { km: "la distance", m: "la distance", kg: "les séries et les charges", min: "la durée" };

/* One card for every sport: the sentences and icons are written once, only the parts that differ carry `data-m1-for="<sport>"` (and
   `data-effort` for the felt effort). css/public.css hides the parts of the sports and efforts not chosen. `data-m1-alt` marks the
   parts of every sport but the first, so that a browser without :has() shows the first example alone. Six full panels weighed 29 KB of
   HTML on the home page, over the shop-window budget of the SEO guard (tools/seo/manifest.json: +30 %); shared, they weigh far less. */
const activity = ex => ex.id === "bouldering" ? "d’escalade" : `de ${esc(ex.short)}`;
function card(list) {
  const each = (fn) => list.map((ex, i) => fn(ex, i)).join("");
  const attrs = (ex, i) => `data-m1-for="${ex.id}"${i ? " data-m1-alt" : ""}`;
  const measures = (ex) => {
    const row = CATALOG.get(ex.id);
    return [unitWord[row[2]] || "la durée", "la durée", "le ressenti", ...sportMeasures(ex.id).map((m) => m.toLowerCase())].filter((m, i, all) => all.indexOf(m) === i).slice(0, 6).join(", ");
  };
  return `<article class="m1-card" aria-label="Exemple de séance" data-m1-panel>
      <p class="m1-card-tag" data-m1-label>Exemple · données fictives · rien n’est enregistré</p>
      <div class="m1-card-head"><h3>${each((ex, i) => `<span ${attrs(ex, i)}>${esc(ex.label)}</span>`)}</h3><p>${each((ex, i) => `<span ${attrs(ex, i)}>${esc(ex.line)}</span>`)} · ressenti ${EFFORTS.map((e) => `<span data-effort="${e.rpe}">${e.label.toLowerCase()}</span>`).join("")}</p></div>
      <p class="m1-figure">${each((ex, i) => `<span ${attrs(ex, i)}>${esc(ex.derived.replace(", calculée pour toi", ""))}</span>`)}</p>
      <details class="m1-info"><summary>Comment est-ce calculé ?</summary>
      <p>${list.length === 1 && list[0].id === "bouldering" ? "Un bloc peut demander plusieurs essais. Garde la cotation de la salle et distingue les passages tentés des blocs réussis." : list.length === 1 && list[0].id === "muscu_gym" ? "Quatre séries pour chacun des quatre exercices donnent seize séries. Note la charge et les répétitions de chacune pour retrouver ta dernière séance." : "La vitesse divise la distance par la durée. L’allure indique le temps par kilomètre ou par 100 m en natation. Une mesure absente reste absente."}</p>
      <ul class="m1-gets">
        <li>${icon("journal")}<span><strong>Ton journal la garde</strong> avec ses vraies mesures : ${each((ex, i) => `<span ${attrs(ex, i)}>${esc(measures(ex))}</span>`)}.</span></li>
        <li>${icon("star")}<span><strong>Premier repère :</strong> la prochaine séance comparable dira si tu le bats. Chaque record garde sa séance source.</span></li>
        <li>${icon("calendar")}<span><strong>Ta semaine avance d’un jour actif</strong> sur le rythme que tu choisis (1 à 7 jours).</span></li>
      </ul></details>
      <div class="m1-rpg-layer" data-m1-rpg>
        <p class="pub-eyebrow">${icon("compass")} Couche aventure · facultative</p>
        <p data-m1-xp>${each((ex, i) => EFFORTS.map((e) => { const x = exampleXp(ex, e.rpe); return `<span ${attrs(ex, i)} data-effort="${e.rpe}"><strong>≈ ${nb(x.xp)} XP</strong> estimés pour ${ex.minutes} min d’effort ${e.label.toLowerCase()}${x.capped ? `, plafonnés à ${nb(E.DAILY_XP_CAP)} XP par jour` : ""}.</span>`; }).join(""))} L’XP suit la durée et le ressenti, pas le nombre de séances. Le calcul officiel est fait par le serveur, avec les mêmes plafonds pour tous ; un exemple ne rapporte rien.</p>
        <p>Ta maîtrise de ce sport grandit séance après séance, et tes jours actifs font avancer la campagne que tu as choisie, si tu en as démarré une.</p>
      </div>
    </article>
    <div class="m1-next">
      ${each((ex, i) => `<a class="asc-btn asc-btn-primary" href="/onboarding?sport=${encodeURIComponent(ex.id)}" data-m1-cta="record" ${attrs(ex, i)}>Enregistrer une vraie séance ${activity(ex)}</a>`)}
      <p class="pub-fine">Sans compte : ta séance reste sur cet appareil, et tu pourras la rattacher à un compte gratuit plus tard. Déjà inscrit ? ${each((ex, i) => `<a href="/login?next=${encodeURIComponent(`/training?sport=${ex.id}`)}" data-m1-cta="login" ${attrs(ex, i)}>Se connecter</a>`)}</p>
    </div>`;
}

/**
 * The example section. `only` keeps one sport (the sport pages: the chosen sport is the page's), otherwise the six sports are offered.
 * The ids of the inputs are fixed (`m1-sport-<id>`, `m1-effort-<rpe>`, `m1-rpg`): one section per page.
 */
export function previewSection({ only = null, eyebrow = "Essayer sans compte" } = {}) {
  const list = only ? EXAMPLES.filter((e) => e.id === only) : EXAMPLES;
  if (!list.length) throw new Error(`m1-preview: unknown sport ${only}`);
  const heading = only ? `Une séance ${activity(list[0])} en exemple,<br>avant de t’inscrire.` : "Essaie avec ton sport.";
  const sports = list.length > 1
    ? `<fieldset class="m1-choices m1-sport"><legend>1. Ton sport</legend><div class="m1-chips">${list.map((e, i) => `<input type="radio" class="m1-in" name="m1-sport" id="m1-sport-${e.id}" value="${e.id}"${i === 0 ? " checked" : ""}><label class="m1-chip" for="m1-sport-${e.id}">${icon(e.icon)}${esc(e.label)}</label>`).join("")}</div><p class="pub-fine"><a href="/sports">Les 260 sports</a> gardent chacun leurs mesures.</p></fieldset>`
    : `<input type="radio" class="m1-in" name="m1-sport" id="m1-sport-${list[0].id}" value="${list[0].id}" checked hidden>`;
  return `<section class="pub-section m1" id="essayer" aria-labelledby="m1-title"><div class="pub-wrap">
  <div class="pub-head"><p class="pub-eyebrow">${icon("play")} ${esc(eyebrow)}</p><h2 id="m1-title">${heading}</h2><p class="pub-lead">Choisis ton effort pour voir le résultat.</p></div>
  <div class="m1-try${list.length === 1 ? " is-single" : ""}" data-m1 role="group" aria-label="Exemple interactif">
    ${sports}
    <fieldset class="m1-choices m1-effort"><legend>${list.length > 1 ? "2. " : ""}Ton ressenti</legend><div class="m1-chips">${EFFORTS.map((e) => `<input type="radio" class="m1-in" name="m1-effort" id="m1-effort-${e.rpe}" value="${e.rpe}"${e.rpe === DEFAULT_RPE ? " checked" : ""}><label class="m1-chip" for="m1-effort-${e.rpe}">${e.label}</label>`).join("")}</div></fieldset>
    <div class="m1-result" aria-live="polite">${card(list)}</div>
    <div class="m1-switch"><input type="checkbox" class="m1-in" id="m1-rpg" name="m1-rpg"><label for="m1-rpg"><span>Estimer les XP de cette séance</span></label></div>
  </div>
</div></section>`;
}
