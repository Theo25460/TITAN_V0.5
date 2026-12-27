// N6 : la règle du passage appliquée par le module partagé, puis par le serveur. Ce script écrit un essai SQL qui rejoue tout : la même partie
// après la reprise, puis les mêmes réponses quand on joue la suite (le pont « à l'ancienne » se choisit une fois, sans payer).
//   node tools/atlas/parite-passage.mjs           → écrit sql/tests/300_atlas_passage_parity.sql (lancé par « pnpm run test:db »)
//   node tools/atlas/parite-passage.mjs --check   → refuse une différence (tests/atlas-passage-sql.test.mjs)
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { AUBE, Atlas, STYLES, region } from "./robot.mjs";
import { auHasard, noter } from "./parite.mjs";
const Passage = createRequire(import.meta.url)("../../js/core/atlas-passage.js");
const RACINE = fileURLToPath(new URL("../..", import.meta.url));
export const MIGRATION = "supabase/migrations/20270105250100_atlas_passage.sql", SORTIE = "sql/tests/300_atlas_passage_parity.sql";
/** La règle telle que la migration doit la porter, entre deux « $rule$ ». */
export const REGLE = { elan: Passage.ELAN_CHAPITRE, jours: [...Passage.JOURS], regions: { ...Passage.REGIONS },
  faits: Object.fromEntries(Object.entries(Passage.ETAPES).map(([id, etapes]) => [id, etapes.map(Passage.faitsDe)])),
  gardiens: Object.fromEntries(Object.entries(Passage.ETAPES).map(([id, etapes]) => [id, etapes.at(-1).faits])) };

export function parties() {
  const plein = { jours: () => 5 }, neuf = Atlas.nouveau(AUBE), releve = (n, plus = {}) => ({ elan: 0, mondes: n ? { aube: { n } } : {}, ...plus });
  // Une partie déjà commencée, une région finie : ce qui y est ne bouge pas.
  const commencee = region(AUBE, plein, { ...STYLES.COMPLET, choix: 0 }, { semaines: 3 }).etat, finie = region(AUBE, plein, { ...STYLES.COMPLET, choix: 1 }).etat;
  const reprises = [neuf, commencee, finie].flatMap((s) => [...Array.from({ length: 10 }, (_, n) => releve(n, { elan: n % 3 ? 0 : 6 })), releve(4, { gardiens: [{ monde: "aube", issue: "serment_restitue" }] }),
    releve(0, { gardiens: [{ monde: "forge", issue: "foyer_ranime" }], mondes: { forge: { n: 9 } } })].map((r) => [s, r, Passage.poser(AUBE, s, r)]));
  const depuis = (n) => Passage.poser(AUBE, neuf, releve(n)), pont = (choix) => ({ v: "construire", ouvrage: "pont", ...(choix ? { choix } : {}) }), aller = { v: "voyager", chemin: "hameau~pont" };
  const jeux = [
    ...[1, 2, 5, 9].map((n) => noter([140, ...region(AUBE, plein, { ...STYLES.COMPLET, choix: n % 2 }, { debut: depuis(n) }).actions], depuis(n))),
    ...["pierre", "cordes"].map((x) => noter([pont(x), aller, pont("bois"), pont(), pont("or"), { ...pont(x), libre: "banc" }, pont(x), pont(x), pont(x === "pierre" ? "cordes" : "pierre")], depuis(2))),
    // Le bois demande un rang d'ouvrage, comme pour tout le monde ; puis un second rang permet de refaire le pont, au prix ordinaire.
    noter([aller, { v: "equiper", savoir: "ouvrage" }, pont("bois"), pont("pierre"), { v: "equiper", savoir: "ouvrage" }, pont("pierre"), 30, pont("pierre"), pont("cordes")], depuis(9)),
    ...[1, 2, 3, 4, 5, 6].map((g) => { const debut = depuis([2, 9, 4, 3, 7, 5][g - 1]); return noter(auHasard(g + 20, 90, debut), debut); }),
  ];
  return { reprises, jeux, permis: Array.from({ length: 31 }, (_, j) => Passage.permis(j)) };
}
export function essai() {
  const p = parties(), coups = p.jeux.reduce((t, x) => t + x.coups.length, 0);
  return `-- Produit par tools/atlas/parite-passage.mjs : ${p.reprises.length} reprises de l'ancienne Aventure et ${p.jeux.length} parties jouées ensuite par le module partagé (${coups} coups),
-- refaites ici par le serveur. Ne pas le modifier à la main : relancer « node tools/atlas/parite-passage.mjs » après tout changement de règle.
begin;
create temporary table carried (n integer generated always as identity, item jsonb) on commit drop;
create temporary table games (n integer generated always as identity, game jsonb) on commit drop;
insert into carried (item) values
${p.reprises.map((x) => `($g$${JSON.stringify(x)}$g$)`).join(",\n")};
insert into games (game) values
${p.jeux.map((x) => `($g$${JSON.stringify(x)}$g$)`).join(",\n")};
do $$
declare
  c record; g record; m record; v_pack jsonb; s jsonb; r jsonb; v_answer text; v_moves integer := 0;
begin
  select pack into strict v_pack from private.atlas_packs where region = 'aube' and version = ${AUBE.version};
  for c in select n, item from carried order by n loop
    s := private.titan_atlas_carry(v_pack, c.item -> 0, c.item -> 1, (c.item #>> '{1,elan}')::integer);
    if s <> c.item -> 2 then raise exception 'reprise % : % au lieu de %', c.n, s, c.item -> 2; end if;
    if private.titan_atlas_carry(v_pack, s, c.item -> 1, 0) <> s then raise exception 'reprise % : la rejouer change la partie', c.n; end if;
  end loop;
  for g in select n, game from games order by n loop
    s := g.game -> 'debut';
    for m in select value as move, ordinality as i from jsonb_array_elements(g.game -> 'coups') with ordinality loop
      v_answer := 'ok';
      if jsonb_typeof(m.move -> 0) = 'number' then
        s := jsonb_set(s, '{elan}', to_jsonb((s ->> 'elan')::integer + (m.move ->> 0)::integer));
      else
        begin
          r := private.titan_atlas_apply(v_pack, s, m.move -> 0);
          assert (r ->> 'cost')::integer = (s ->> 'elan')::integer - (r #>> '{state,elan}')::integer, 'le prix dit est le prix payé';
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
  assert (select jsonb_agg(private.titan_atlas_carry_most(d) order by d) from generate_series(0, 30) d) = '${JSON.stringify(p.permis)}', 'le plus de balises que des jours actifs permettent';
end $$;
rollback;
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const neuf = essai();
  if (process.argv.includes("--check")) {
    if (readFileSync(RACINE + SORTIE, "utf8") !== neuf) { console.error(`${SORTIE} n'est plus à jour : node tools/atlas/parite-passage.mjs`); process.exit(1); }
    console.log(`${SORTIE} est à jour`);
  } else { writeFileSync(RACINE + SORTIE, neuf); console.log(`${SORTIE} écrit, ${Math.round(neuf.length / 1024)} Ko`); }
}
