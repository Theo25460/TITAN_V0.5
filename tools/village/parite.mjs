// Les mêmes parties du village jouées par le moteur partagé et par le serveur. Ce script joue ici, note chaque réponse, et écrit un essai SQL qui rejoue
// tout avec private.titan_village_advance et private.titan_village_apply : les mêmes pièces à chaque coup, les mêmes événements, le même refus, le même
// état à la fin.
//   node tools/village/parite.mjs                    → écrit sql/tests/300_village_parity.sql (lancé par « pnpm run test:db »)
//   node tools/village/parite.mjs --check            → refuse une différence (tests/village-parite.test.mjs)
//   node tools/village/parite.mjs --sonde 500 /tmp/x.sql [première graine]   → d'autres parties, pour chercher un écart ; ne se garde pas
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), RACINE = fileURLToPath(new URL("../..", import.meta.url));
globalThis.TitanAtlas = require("../../js/core/atlas-moteur.js");
export const V = require("../../js/core/village-moteur.js");
const { MOMENTS } = V.M["progression/habitants.mjs"], { cle, nombre } = V;
export const SORTIE = "sql/tests/300_village_parity.sql";

/** Un hasard rejouable. */
export const hasard = (graine) => { let n = 0; return () => V.tirage(graine * 7919 + 13, n++); };
/** Les manières de jouer. jours : combien de jours actifs par semaine. soin : la part des gestes sensés. defend : la part des vagues trop fortes où elle pose des pièges. */
const PROFILS = [
  { nom: "régulier", jours: 3, soin: 0.95, defend: 0.7, repos: 0.05 }, { nom: "assidu", jours: 6, soin: 0.95, defend: 0.9, repos: 0.6 }, { nom: "rare", jours: 1, soin: 0.9, defend: 0.3, repos: 0.15 }, { nom: "désordre", jours: 4, soin: 0.35, defend: 0.4, repos: 0.3 },
  { nom: "absences", jours: 3, soin: 0.9, defend: 0.5, repos: 0.03, trous: true }, { nom: "jamais de paiement", jours: 4, soin: 0.95, defend: 0, repos: 0.1, avare: true },
];
const BETISES = [{}, { v: "voler" }, { v: 3 }, { v: null }, { v: "batir" }, { v: "batir", id: "chateau" }, { v: "batir", id: 4 }, { v: "batir", id: "tour", de: 1 }, { v: "visite", id: "tour" }, { v: "regarder", defenses: ["bruit"] }, { v: "poser" }, { v: "poser", piege: "filet" }, { v: "poser", piege: ["lanternes"] },
  { v: "poser", id: "lanternes" }, { v: "parer" }, { v: "parer", pieges: [] }, { v: "parer", pieges: "braises" }, { v: "parer", pieges: ["filet"] }, { v: "parer", pieges: [1] }, { v: "parer", pieges: ["braises", "braises", "braises", "braises"] }, { v: "parer", piege: "braises" }, { v: "retirer", piege: "braises" }, { v: "retirer", piege: "constructor" }, { v: "reparer", id: null }, { v: "reparer", id: "four" }, { v: "finir" }, { v: "finir", id: "cloture" }, { v: "acheter", style: "cos_card_chalk" }, { v: "acheter" }, { v: "rendre", style: "cape-99" }, { v: "vivre" }, { v: "vivre", id: "isaure-9" },
  { v: "vivre", id: "constructor" }, { v: "partir" }, { v: "choisir", quoi: "planches" }, { v: "accueillir" }, { v: "constructor" }, { v: "batir", id: "constructor" }];
const PIEGES = Object.keys(V.PIEGES), STYLES = Object.keys(V.STYLES).filter((x) => !Object.hasOwn(V.ATELIER, x));

/** Ce que ferait la personne maintenant. */
function geste(s, de, p) {
  const pris = (l) => l[Math.floor(de() * l.length)], jour = s.jour, n = de();
  if (n > 0.995) return pris(BETISES);
  if (n > p.soin) return pris([{ v: "batir", id: pris(Object.keys(V.BATIMENTS)) }, { v: "annuler" }, { v: "regarder" }, { v: "poser", piege: pris(PIEGES) }, { v: "parer", pieges: Array.from({ length: 1 + Math.floor(de() * 3) }, () => pris(PIEGES)) }, { v: "retirer", piege: pris(PIEGES) }, { v: "reparer" }, { v: "reparer", id: pris(["cloture", "tour", "auberge", "remparts"]) }, { v: "laisser" }, { v: "finir", id: pris(Object.keys(V.BATIMENTS)) },
    { v: "vivre", id: pris(MOMENTS).id }, { v: "accepter" }, { v: "refuser" }, { v: "partir" }, { v: "acheter", style: pris(STYLES) }, { v: "rendre", style: pris([...Object.keys(s.styles), ...s.rendus, pris(STYLES)]) }, { v: "lever" }, { v: "pactiser" }, { v: s.pause ? "reprendre" : "pause" }, { v: "reprendre" }, pris(BETISES)]);
  // Au repos, on revient au bout d'un jour, d'une semaine ou de trois, et l'on dépense parfois ce qu'on a.
  if (s.pause) return de() < p.repos ? { v: "reprendre" } : de() < 0.2 ? { v: "batir", id: pris(Object.keys(V.BATIMENTS)) } : de() < 0.1 ? { v: "reparer" } : null;
  // Un piège se pose dès l'annonce, jusqu'à ce que la vague soit jouée.
  const utile = s.attaque.arrive && V.prevision(s).passent && s.progres.pieges.length < 3;
  // Le plus souvent, les pièges que la liste propose, pour que rien ne passe ou pour sauver le plus ; parfois sans avoir de quoi, ou un de trop.
  if (utile && de() < 0.3) { const x = V.secours(s); if (x) return { v: "parer", pieges: de() < 0.12 && x.pieges.length < 3 ? [...x.pieges, pris(PIEGES)] : x.pieges }; }
  if (utile && de() < (s.attaque.arrive <= jour ? p.defend : p.defend / 2)) return { v: "poser", piege: pris(PIEGES) };
  if (s.progres.pieges.length === V.PIEGES_MAX && V.prevision(s).passent && de() < 0.3) return { v: "poser", piege: pris(PIEGES) };
  if (s.progres.pieges.length && de() < 0.1) return { v: "retirer", piege: pris(s.progres.pieges) };
  if (s.attaque.arrive && s.attaque.arrive <= jour) { const r = de(); return r < 0.03 ? { v: "pause" } : r < 0.08 ? { v: "batir", id: pris(Object.keys(V.BATIMENTS)) } : { v: "regarder" }; }
  if (s.attaque.arrive && de() < 0.04) return { v: "pause" };
  if (s.degats && !p.avare) { const r = de(); if (r < 0.6) return { v: "reparer" }; if (r < 0.75) return { v: "reparer", id: pris(s.degats.choses) }; if (r < 0.9) return { v: "laisser" }; }
  if (s.degats && !s.degats.laisse) return { v: "laisser" };
  const m = V.M["progression/habitants.mjs"].momentPret(s, jour);
  if (m && de() < 0.8) return { v: "vivre", id: m.id };
  if (s.batiments.ecurie && s.expeditions.length < 1 + (s.batiments.ecurie >= 3) && de() < 0.6) return { v: "partir" };
  if (s.quete?.etat === "offerte") return { v: de() < 0.85 ? "accepter" : "refuser" };
  const finir = Object.keys(s.rafistoles);
  if (finir.length && de() < 0.3) return { v: "finir", id: pris(finir) };
  const bons = V.choix(s).filter((id) => !V.empeche(s, id, jour));
  if (bons.length && de() < 0.85) return { v: "batir", id: pris(bons) };
  const finis = Object.keys(V.BATIMENTS).filter((id) => !V.prochain(s, id));
  if (finis.length && de() < 0.05) return { v: "batir", id: pris(finis) };
  if (de() < 0.08) return { v: "pactiser" };
  if (s.pieces > 500 && de() < 0.2) return { v: "acheter", style: pris([...V.etal(V.lundi(jour), s.batiments.marche || 0), "couleur-" + (1 + Math.floor(de() * 12))]) };
  return de() < 0.03 ? pris([{ v: "annuler" }, { v: "pause" }, { v: "lever" }]) : null;
}

/** Les gestes des quatre parties témoins de tools/grand-jeu/progression/temoins.json, 26 semaines chacune. La caravane est fermée dans TITAN : ses gestes sont refusés des deux côtés. */
export function temoin({ graine, ouvert, seances, gestes }) {
  const debut = { ouvert, graine, pieces: V.BIENVENUE, paye: ouvert }, coups = [], jours = seances.map((i) => ({ jour: cle(nombre(ouvert) + i), minutes: 45, cree: cle(nombre(ouvert) + i) }));
  let s = V.nouvelle(debut), dites = 0;
  for (const [i, x] of gestes) {
    const jour = cle(nombre(ouvert) + i), plus = x ? [] : jours.slice(dites).filter((y) => y.jour <= jour), quoi = x || { j: jour, ...(plus.length && { plus }) };
    try { const r = x ? V.agir(s, x) : V.avancer(s, jours.slice(0, dites += plus.length), jour); s = r.etat; coups.push([quoi, "ok", s.pieces, r.evenements]); }
    catch (e) { if (!e.code) throw e; coups.push([quoi, e.code, s.pieces]); }
  }
  return { debut, coups, fin: s };
}
export const TEMOINS = JSON.parse(readFileSync(RACINE + "tools/grand-jeu/progression/temoins.json", "utf8"));
/** Une partie : { debut, coups, fin }. Un coup : [ce qui arrive, « ok » ou le refus, pièces, événements]. Ce qui arrive : un jour { j, plus, moins }, ou un geste. */
export function partie(graine, jours = 150, profil = PROFILS[graine % PROFILS.length]) {
  const de = hasard(graine), ouvert = cle(nombre("2027-01-01") + Math.floor(de() * 500)), quand = de();
  // Un tiers des parties commence avant le passage aux pièces, un sixième n'y passe jamais.
  const paye = quand < 0.17 ? null : cle(nombre(ouvert) + Math.floor(quand < 0.55 ? 1 + de() * 56 : de() * -21)); // n'importe quel jour de la semaine
  const debut = { ouvert, graine: Math.floor(de() * 2147483647), pieces: Math.floor(de() * 5) * (paye ? 100 : 2000), paye }, coups = [];
  let s = V.nouvelle(debut), seances = [], trou = 0;
  const noter = (quoi, faire) => { try { const r = faire(); s = r.etat; coups.push([quoi, "ok", s.pieces, r.evenements]); } catch (e) { if (!e.code) throw e; coups.push([quoi, e.code, s.pieces]); } };
  for (let d = 0; d < jours; d++) {
    const jour = cle(nombre(ouvert) + d), plus = [];
    if (profil.trous && de() < 0.04) trou = de() < 0.04 ? 130 + Math.floor(de() * 60) : 5 + Math.floor(de() * 25); // parfois plus long que ce qui est relu
    if (trou-- > 0) continue;
    if (de() * 7 < profil.jours) for (let k = 0; k <= Math.floor(de() * 1.3); k++) plus.push({ jour, minutes: [4, 9.9, 9.95, 10, 25, 45, 200][Math.floor(de() * 7)] + (de() < 0.7 ? 20 : 0), cree: jour });
    // Une séance ancienne ajoutée aujourd'hui, une importée qui a été créée avant l'ouverture, et une retirée.
    if (de() < 0.05) plus.push({ jour: cle(nombre(jour) - Math.floor(de() * 45)), minutes: 40, cree: jour });
    if (d === 0) plus.push({ jour: cle(nombre(jour) - 3), minutes: 50, cree: cle(nombre(jour) - 3) });
    // Le serveur sait parfois mieux que la date qui a payé une séance : une horloge changée, un jour des pièces écrit en pleine journée.
    if (paye) for (const x of plus) if (Math.abs(nombre(x.cree) - nombre(paye)) < 3 && de() < 0.4) x.avant = de() < 0.5;
    const moins = de() < 0.02 && seances.length ? seances[Math.floor(de() * seances.length)].jour : null;
    seances = [...seances.filter((x) => x.jour !== moins), ...plus];
    if (!plus.length && !moins && de() < 0.25) continue; // le village n'est pas ouvert ce jour-là
    // Un appareil en retard d'un jour : le serveur ne recule pas.
    const vu = de() < 0.02 ? cle(nombre(jour) - 2) : jour;
    noter({ j: vu, ...(plus.length && { plus }), ...(moins && { moins }) }, () => V.avancer(s, seances, vu));
    for (let k = 0; k < 4; k++) { const x = geste(s, de, profil); if (!x) break; noter(x, () => V.agir(s, x)); }
    if (de() < 0.04) noter({ v: "annuler" }, () => V.agir(s, { v: "annuler" }));
  }
  return { debut, coups, fin: s };
}
export const parties = () => [...Array.from({ length: 12 }, (_, i) => partie(i + 1, 130)), partie(101, 560, PROFILS[1]), partie(102, 420, PROFILS[5]), partie(103, 420, PROFILS[4]), ...TEMOINS.map(temoin)];

export function essai(p = parties()) {
  const coups = p.reduce((t, x) => t + x.coups.length, 0), codes = [...new Set(p.flatMap((x) => x.coups.map((c) => c[1])))].sort();
  return `-- Produit par tools/village/parite.mjs : ${p.length} parties du village jouées par js/core/village-moteur.js, ${coups} coups, rejouées ici par le serveur.
-- Réponses rencontrées : ${codes.join(", ")}.
-- Ne pas le modifier à la main : relancer « node tools/village/parite.mjs » après tout changement de règle.
begin;
create temporary table village_games (n integer generated always as identity, game jsonb) on commit drop;
insert into village_games (game) values
${p.map((x) => `($g$${JSON.stringify(x)}$g$)`).join(",\n")};
do $$
declare
  g record; m record; v_rules jsonb; s jsonb; r jsonb; v_sessions jsonb; v_answer text; v_moves integer := 0; v_move jsonb;
begin
  select rules into strict v_rules from private.village_rules where version = ${V.REGLES};
  for g in select n, game from village_games order by n loop
    s := (v_rules -> 'neuve') || (g.game -> 'debut') || jsonb_build_object('jour', g.game #> '{debut,ouvert}');
    v_sessions := '[]';
    for m in select value as move, ordinality as i from jsonb_array_elements(g.game -> 'coups') with ordinality loop
      v_answer := 'ok';
      v_move := m.move -> 0;
      if v_move ? 'j' then
        select coalesce(jsonb_agg(x.value), '[]') || coalesce(v_move -> 'plus', '[]') into v_sessions from jsonb_array_elements(v_sessions) x where x.value ->> 'jour' is distinct from v_move ->> 'moins';
        r := private.titan_village_advance(v_rules, s, v_sessions, (v_move ->> 'j')::date);
      else
        begin
          r := private.titan_village_apply(v_rules, s, v_move);
        exception when sqlstate '22023' then v_answer := replace(sqlerrm, 'VILLAGE_', '');
        end;
      end if;
      if v_answer = 'ok' then
        s := r -> 'etat';
        if r -> 'evenements' <> m.move -> 3 then raise exception 'partie %, coup % (%) : % au lieu de %', g.n, m.i, v_move, r -> 'evenements', m.move -> 3; end if;
      end if;
      if v_answer <> m.move ->> 1 or (s ->> 'pieces')::integer <> (m.move ->> 2)::integer then
        raise exception 'partie %, coup % (%) : % et % pièces au lieu de % et %', g.n, m.i, v_move, v_answer, s ->> 'pieces', m.move ->> 1, m.move ->> 2;
      end if;
      v_moves := v_moves + 1;
    end loop;
    if s <> g.game -> 'fin' then
      raise exception 'partie % : état final différent : %', g.n, (select jsonb_object_agg(k, jsonb_build_array(s -> k, g.game -> 'fin' -> k)) from jsonb_object_keys(s || (g.game -> 'fin')) k where s -> k is distinct from g.game -> 'fin' -> k);
    end if;
  end loop;
  assert v_moves = ${coups}, 'tous les coups sont rejoués';
end $$;
rollback;
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sonde = process.argv.indexOf("--sonde");
  if (sonde > 0) {
    const [n, sortie, depart = 1000] = process.argv.slice(sonde + 1), p = Array.from({ length: Number(n) }, (_, i) => partie(Number(depart) + i, i % 10 ? 120 : 700)), neuf = essai(p);
    writeFileSync(sortie, neuf);
    console.log(neuf.split("\n").slice(0, 2).join("\n"));
  } else {
    const neuf = essai();
    if (process.argv.includes("--check")) {
      if (readFileSync(RACINE + SORTIE, "utf8") !== neuf) { console.error(`${SORTIE} n'est plus à jour : node tools/village/parite.mjs`); process.exit(1); }
      console.log(`${SORTIE} est à jour`);
    } else { writeFileSync(RACINE + SORTIE, neuf); console.log(`${SORTIE} écrit, ${Math.round(neuf.length / 1024)} Ko`); console.log(neuf.split("\n").slice(0, 2).join("\n")); }
  }
}
