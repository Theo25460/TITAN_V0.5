// Les mêmes parties jouées par le moteur partagé et par le serveur. Ce script joue ici, note chaque réponse, et écrit un essai SQL qui rejoue
// tout avec private.titan_atlas_apply : le même Élan à chaque coup, le même refus, le même état à la fin.
//   node tools/atlas/parite.mjs           → écrit sql/tests/300_atlas_parity.sql (lancé par « pnpm run test:db ») et mobile/test-fixtures/atlas-region.json
//   node tools/atlas/parite.mjs --check   → refuse une différence (tests/atlas-parite.test.mjs)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AUBE, Atlas, STYLES, gagner, hasard, region } from "./robot.mjs";
const RACINE = fileURLToPath(new URL("../..", import.meta.url));
export const SORTIE = "sql/tests/300_atlas_parity.sql", PARTIE = "mobile/test-fixtures/atlas-region.json";
/** La région jouée d'un bout à l'autre, pour les essais et l'aperçu de l'application. */
export const regionEntiere = () => `[\n${region(AUBE, { jours: () => 5 }, { ...STYLES.COMPLET, choix: 1 }).actions.map((x) => `  ${JSON.stringify(x)}`).join(",\n")}\n]\n`;

/** Une partie notée : [action ou Élan reçu, « ok » ou code du refus, Élan après, note de la chronique]. « debut » : l'état de départ, s'il n'est pas neuf. */
export function noter(actions, debut = null) {
  let s = debut || Atlas.nouveau(AUBE);
  const coups = actions.map((x) => {
    if (typeof x === "number") { s = { ...s, elan: s.elan + x }; return [x, "ok", s.elan]; }
    try { const r = Atlas.agir(AUBE, s, x); s = r.etat; return [x, "ok", s.elan, r.note]; } catch (e) { return [x, e.code, s.elan]; }
  });
  return { ...(debut ? { debut } : {}), coups, fin: s };
}
/** Une seconde lecture de la région, à côté de la première : la même carte, une autre clé. */
function relecture(premiere) {
  const neuf = Atlas.nouveau(AUBE).regions.aube, debut = { ...premiere.fin, elan: 0, region: "aube#2", regions: { ...premiere.fin.regions, "aube#2": neuf } };
  return noter([140, { v: "equiper", savoir: "ouvrage" }, ...region(AUBE, { jours: () => 5 }, { ...STYLES.COMPLET, choix: 1 }).actions, { v: "equiper", savoir: "ouvrage" }], debut);
}
/** Des conditions qui lisent une autre région, et ce que le moteur en répond : { etats, cas: [[numéro de l'état, région du paquet, jeton, vrai ou faux]] }. */
function ailleurs(fin) {
  const avec = (region, cle, faits) => ({ ...fin, region, regions: { ...fin.regions, [cle]: { version: 1, lieu: "hameau", chapitres: 0, faits } } });
  const etats = [fin, avec("marees", "marees", { "vu.hameau": 1, "ouvrage.pont": "bois" }), avec("aube#2", "aube#2", { "balise.hameau": 1 })];
  const jetons = ["aube:ouvrage.pont", ...["pierre", "cordes", "bois"].flatMap((x) => [`aube:ouvrage.pont=${x}`, `!aube:ouvrage.pont=${x}`, `ouvrage.pont=${x}`]), "aube:balises.6", "aube:balises.10",
    "balises.1", "cime:vu.porte", "!cime:vu.porte", "cime:balises.1", ["cime:vu.porte", "aube:vu.porte"], "aube#2:balise.hameau", "aube:objet.lanterne"];
  return { etats, cas: etats.flatMap((s, i) => ["aube", "marees"].flatMap((id) => jetons.map((j) => [i, id, j, Atlas.vrai({ ...AUBE, id }, s, j)]))) };
}
/** Une partie au hasard, avec des coups impossibles, des valeurs absurdes et des Élan trop courts. */
export function auHasard(graine, longueur, debut = null) {
  const de = hasard(graine * 7919), choisir = (l) => l[Math.floor(de() * l.length)], actions = [];
  let s = debut || Atlas.nouveau(AUBE);
  if (!debut && graine % 3 === 0) actions.push(120, ...region(AUBE, { jours: () => 3 }, { ...STYLES.COMPLET, choix: graine % 2 }, { semaines: 7 }).actions);
  for (const x of actions) s = typeof x === "number" ? { ...s, elan: s.elan + x } : Atlas.agir(AUBE, s, x).etat;
  const lieux = Object.keys(AUBE.lieux), chemins = Object.keys(AUBE.chemins), scenes = Object.keys(AUBE.scenes);
  for (let i = 0; i < longueur; i++) {
    const g = Atlas.gestes(AUBE, s), n = de();
    let x;
    if (n < 0.2) x = choisir([6, 4, 2, 1]);
    else if (n < 0.45) x = { v: "voyager", chemin: choisir(Atlas.sorties(AUBE, s)).id };
    else if (n < 0.52) x = choisir([{ v: "voyager", chemin: choisir(chemins) }, { v: "voyager", vers: choisir(lieux) }, { v: "voyager" }, { v: "voyager", vers: null }, { v: "voler" }, {}]);
    else if (n < 0.58) x = { v: "allumer" };
    else if (n < 0.68) { const o = choisir(g.ouvrages.length ? g.ouvrages : [{ id: choisir(Object.keys(AUBE.ouvrages)) }]), c = Object.keys(AUBE.ouvrages[o.id].choix || {}); x = { v: "construire", ouvrage: o.id, ...(c.length && de() < 0.9 ? { choix: choisir(c) } : {}) }; }
    else if (n < 0.74) x = choisir([{ v: "construire", raccourci: choisir(lieux) }, { v: "construire", libre: choisir(["cairn", "banc", "abri", "tour"]) }, { v: "construire", serment: choisir(["obj-1", "obj-2", "", "deux mots"]) }, { v: "construire" }]);
    else if (n < 0.86) { const id = g.scenes.length && de() < 0.85 ? choisir(g.scenes) : choisir(scenes); x = { v: "parler", scene: id, choix: choisir([...Object.keys(AUBE.scenes[id].reponses), "rien"]) }; }
    else if (n < 0.92) { const e = g.epreuve ? gagner(AUBE.epreuves[g.epreuve.id], s.outil, choisir([null, "reconnu", "franchi"])) || [] : ["souffler"]; x = { v: "tenter", gestes: de() < 0.75 ? e : choisir([[...e, "tenir"], e.slice(1), [], ["outil", "outil"], ["danser"]]) }; }
    else x = { v: "equiper", ...choisir([{ savoir: choisir([...Atlas.SAVOIRS, "vol"]) }, { outil: choisir(["corde", "gourde", "cloche", "lanterne", ""]) }, { talisman: choisir(["lanterne", "boussole", "longuevue", ""]) }, { compagnon: choisir(["renard", ""]) }, { cape: choisir([...Object.keys(AUBE.capes), "or"]) }, { aide: choisir([...Atlas.AIDES, "avion"]) }, { nom: choisir(["Lou", "Éloïse d’Hallstatt", "", "<b>", " x", "abcdefghijklmnopqrstuvwxyz"]) }, {}, { nom: 3 }]) };
    actions.push(x);
    if (typeof x === "number") s = { ...s, elan: s.elan + x };
    else try { s = Atlas.agir(AUBE, s, x).etat; } catch { /* un refus fait partie de la partie */ }
  }
  return actions;
}
/** Les pas jusqu'à un lieu par les chemins déjà ouverts, depuis la position du joueur ou depuis un autre lieu. */
function marcher(etat, but, depuis = etat.regions.aube.lieu) {
  etat = { ...etat, regions: { aube: { ...etat.regions.aube, lieu: depuis } } };
  const file = [[etat, []]], vus = new Set([etat.regions.aube.lieu]);
  for (const [s, pas] of file) {
    if (s.regions.aube.lieu === but) return pas;
    for (const x of Atlas.sorties(AUBE, s)) {
      if (x.cout || x.manques?.length || vus.has(x.vers)) continue;
      vus.add(x.vers);
      file.push([Atlas.agir(AUBE, s, { v: "voyager", chemin: x.id }).etat, [...pas, { v: "voyager", chemin: x.id }]]);
    }
  }
  return [];
}
/** F24 : le village arrangé, gardé avec l'Atlas. Il ne coûte rien et n'écrit rien dans la chronique ; un nom ou un décor inconnu est refusé. */
function village() {
  const h = (nom, decors, plus = {}) => ({ v: "equiper", hameau: { nom, decors, ...plus } }), { places, decors } = Atlas.HAMEAU;
  return [h("Val-Clair d'Été", {}), 10, ...places.flatMap((p) => decors.map((d) => h("", { [p]: d }))), h("Val", Object.fromEntries(places.map((p, i) => [p, decors[i]]))),
    h(" Val", {}), h("Val  Clair", {}), h("<b>", {}), h("x".repeat(25), {}), h("Val]", {}), h(3, {}), h("Val", { ailleurs: "banc" }), h("Val", { rive: "chateau" }), h("Val", { rive: 1 }), h("Val", { rive: null }), h("Val", []),
    h("Val", null), h("Val", {}, { autre: 1 }), { v: "equiper", hameau: null }, { v: "equiper", hameau: "Val" }, { v: "equiper", hameau: [] }, { v: "allumer", hameau: { nom: "", decors: {} } }, { v: "equiper", nom: "Isaure" }, h("Le Val", { rive: "ruche" })];
}
export function parties() {
  const plein = { jours: () => 5 };
  const robots = [["reperage", "ouvrage"], ["ouvrage", "parole"], ["traversee", "parole"], ["parole"]].map((savoirs, choix) =>
    [140, ...region(AUBE, plein, { ...STYLES.COMPLET, choix, savoirs }).actions]);
  // Trois rangs dans le même savoir : le plus loin que la région permette d'aller, puis on s'en sert, y compris là où c'est refusé.
  const branches = Atlas.SAVOIRS.map((k, i) => {
    const debut = [160, ...region(AUBE, plein, { ...STYLES.COMPLET, choix: i, savoirs: [k] }).actions];
    let s = debut.reduce((e, x) => (typeof x === "number" ? { ...e, elan: e.elan + x } : Atlas.agir(AUBE, e, x).etat), Atlas.nouveau(AUBE));
    return [...debut, { v: "construire", libre: "banc" }, { v: "construire", libre: "cairn" }, { v: "construire", raccourci: "guet" }, { v: "voyager", vers: "hameau" }, ...marcher(s, "pont"),
      { v: "construire", ouvrage: "pont", choix: "bois" }, { v: "construire", ouvrage: "pont", choix: "pierre" }, { v: "construire", ouvrage: "pont", choix: "cordes" }, ...marcher(s, "halte", "pont"), { v: "parler", scene: "copeaux", choix: "offrir" }, ...marcher(s, "pont", "halte"), { v: "construire", raccourci: "vigie" }, { v: "voyager", chemin: "pont~vigie" }];
  });
  const jouees = [...robots, ...branches, ...Array.from({ length: 12 }, (_, i) => auHasard(i + 1, 110))].map((x) => noter(x));
  return [...jouees, relecture(jouees[0]), noter(village())];
}
export function essai() {
  const p = parties(), json = p.map((x) => JSON.stringify(x));
  const coups = p.reduce((t, x) => t + x.coups.length, 0), codes = [...new Set(p.flatMap((x) => x.coups.map((c) => c[1])))].sort(), conditions = ailleurs(p[0].fin);
  return `-- Produit par tools/atlas/parite.mjs : ${p.length} parties de l'Atlas jouées par js/core/atlas-moteur.js, ${coups} coups, rejouées ici par le serveur.
-- Réponses rencontrées : ${codes.join(", ")}.
-- Ne pas le modifier à la main : relancer « node tools/atlas/parite.mjs » après tout changement de règle.
begin;
create temporary table atlas_games (n integer generated always as identity, game jsonb) on commit drop;
create temporary table atlas_conditions (pack text, state jsonb, token jsonb, answer boolean) on commit drop;
insert into atlas_conditions select t.x ->> 1, d.c -> 'etats' -> (t.x ->> 0)::integer, t.x -> 2, (t.x ->> 3)::boolean
  from (select $g$${JSON.stringify(conditions)}$g$::jsonb as c) d, jsonb_array_elements(d.c -> 'cas') t(x);
insert into atlas_games (game) values
${json.map((j) => `($g$${j}$g$)`).join(",\n")};
do $$
declare
  g record; m record; c record; v_pack jsonb; s jsonb; r jsonb; v_answer text; v_moves integer := 0;
begin
  select pack into strict v_pack from private.atlas_packs where region = 'aube' and version = ${AUBE.version};
  for g in select n, game from atlas_games order by n loop
    s := coalesce(g.game -> 'debut', private.titan_atlas_new(v_pack));
    for m in select value as move, ordinality as i from jsonb_array_elements(g.game -> 'coups') with ordinality loop
      v_answer := 'ok';
      if jsonb_typeof(m.move -> 0) = 'number' then
        s := jsonb_set(s, '{elan}', to_jsonb((s ->> 'elan')::integer + (m.move ->> 0)::integer));
      else
        begin
          r := private.titan_atlas_apply(v_pack, s, m.move -> 0);
          s := r -> 'state';
        exception when sqlstate '22023' then v_answer := sqlerrm;
        end;
        if v_answer = 'ok' and nullif(r -> 'note', 'null'::jsonb) is distinct from nullif(m.move -> 3, 'null'::jsonb) then
          raise exception 'partie %, coup % (%) : chronique % au lieu de %', g.n, m.i, m.move -> 0, r -> 'note', m.move -> 3;
        end if;
      end if;
      if v_answer <> m.move ->> 1 or (s ->> 'elan')::integer <> (m.move ->> 2)::integer then
        raise exception 'partie %, coup % (%) : % et % Élan au lieu de % et %', g.n, m.i, m.move -> 0, v_answer, s ->> 'elan', m.move ->> 1, m.move ->> 2;
      end if;
      v_moves := v_moves + 1;
    end loop;
    if s <> g.game -> 'fin' then raise exception 'partie % : état final différent : % au lieu de %', g.n, s, g.game -> 'fin'; end if;
  end loop;
  assert v_moves = ${coups}, 'tous les coups sont rejoués';
  -- Les conditions qui lisent une autre région, ou une autre lecture de la même.
  assert (select count(*) from atlas_conditions) = ${conditions.cas.length}, 'toutes les conditions sont relues';
  for c in select * from atlas_conditions loop
    if private.titan_atlas_true(jsonb_build_object('id', c.pack), c.state, c.token) is distinct from c.answer then
      raise exception 'dans %, la condition % devrait donner %', c.state ->> 'region', c.token, c.answer;
    end if;
  end loop;
end $$;
rollback;
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const neuf = essai();
  if (process.argv.includes("--check")) {
    if (readFileSync(RACINE + SORTIE, "utf8") !== neuf || readFileSync(RACINE + PARTIE, "utf8") !== regionEntiere()) { console.error(`${SORTIE} n'est plus à jour : node tools/atlas/parite.mjs`); process.exit(1); }
    console.log(`${SORTIE} est à jour`);
  } else { writeFileSync(RACINE + PARTIE, regionEntiere()); writeFileSync(RACINE + SORTIE, neuf); console.log(`${SORTIE} écrit, ${Math.round(neuf.length / 1024)} Ko`); console.log(neuf.split("\n").slice(0, 2).join("\n")); }
}
