/* TITAN · Le passage de l'ancienne Aventure à l'Atlas (mission N6). Sans interface et sans réseau : le site et l'application s'en servent tous
   les deux (copie dans mobile/src/core/web/). Le serveur applique la même règle avec la même liste (supabase/migrations/20270105250100) ;
   tests/atlas-passage.test.mjs et tests/atlas-passage-sql.test.mjs refusent que l'une change sans l'autre.

   Un relevé dit ce que la personne avait : { elan, mondes: { aube: { n, dates, commence } }, gardiens }. poser() l'ajoute à une partie : il ne remplace
   rien et ne retire rien, donc le rejouer ne change plus rien. Ce qui vient du passage porte la valeur « ancien ». */
(function (root) {
  "use strict";
  const A = () => root.TitanAtlas || (typeof require !== "undefined" ? require("./atlas-moteur.js") : null);
  const ANCIEN = "ancien", ELAN_CHAPITRE = 6;
  /** Les jours actifs que demandait chaque chapitre de l'ancienne Aventure. */
  const JOURS = Object.freeze([1, 2, 2, 2, 3, 2, 3, 3, 3]);
  /** Ancien monde → région de l'Atlas. */
  const REGIONS = Object.freeze({ aube: "aube", marees: "marees", forge: "obsidienne", aurores: "aurores" });
  /** Par région, dans l'ordre des anciens chapitres : la balise, les chemins qui y mènent, et ce qu'elle suppose déjà fait. Une région s'ajoute ici. */
  const ETAPES = Object.freeze({
    aube: [
      { balise: "hameau", chemins: [], faits: [] },
      { balise: "pont", chemins: ["hameau~pont"], faits: ["ouvrage.pont"] },
      { balise: "halte", chemins: ["pont~halte"], faits: [] },
      { balise: "refuge", chemins: ["hameau~clairiere", "clairiere~refuge"], faits: [] },
      { balise: "ilot", chemins: ["hameau~ponton", "ponton~ilot"], faits: ["ouvrage.barque"] },
      { balise: "atelier", chemins: ["halte~gue", "gue~atelier"], faits: [] },
      { balise: "montee", chemins: ["refuge~guet", "guet~passerelle", "passerelle~montee"], faits: [] },
      { balise: "cercle", chemins: ["atelier~cercle"], faits: ["epreuve.cercle"] },
      { balise: "porte", chemins: ["cercle~porte"], faits: ["epreuve.porte"] },
    ],
  });

  /** Les faits d'une étape, dans la langue du moteur. */
  const faitsDe = (e) => [...e.chemins.flatMap((id) => [`chemin.${id}`, ...id.split("~").map((l) => `vu.${l}`)]), ...e.faits, `vu.${e.balise}`, `balise.${e.balise}`];
  /** Les balises allumées d'un ancien monde. Le chapitre dit celui qu'on joue : les précédents sont finis. */
  const chapitre = (c) => Math.max(0, Math.min(10, Math.floor(Number(c?.chapter)) || 0));
  const gagne = (c) => {
    const e = c.evidence || {}, k = chapitre(c), jours = Number(c.target) || 0;
    return k >= 1 && k <= 9 && jours > 0 && Number(e.days) >= jours && (k < 9 || Number(e.effort) >= (Number(c.effort_target) || Infinity));
  };

  /** Ce que la personne avait dans l'ancienne Aventure, ou null s'il n'y a rien à reprendre. jour(instant) rend « AAAA-MM-JJ ».
      suite : après le passage, seules les balises vraiment allumées comptent. Les séances d'après sont déjà comptées par l'Atlas. */
  function releve(ancienne, { jour = (x) => String(x || "").slice(0, 10), suite = false } = {}) {
    const mondes = {}, recompenses = Array.isArray(ancienne?.rewards) ? ancienne.rewards : [];
    let elan = 0;
    for (const c of Array.isArray(ancienne?.campaigns) ? ancienne.campaigns : []) {
      if (!c || !Object.hasOwn(REGIONS, c.id)) continue;
      const finies = Math.max(0, chapitre(c) - 1), prete = !suite && gagne(c), n = finies + (prete ? 1 : 0);
      const commence = !suite && !prete && chapitre(c) >= 1 && chapitre(c) <= 9 && Number(c.evidence?.days) >= 1;
      if (commence) elan += ELAN_CHAPITRE;
      if (n || commence) mondes[c.id] = { n, dates: recompenses.filter((r) => r?.world === c.id && r.chapter <= finies).sort((x, y) => x.chapter - y.chapter).map((r) => jour(r.earned_at)), ...(commence ? { commence } : {}) };
    }
    return Object.keys(mondes).length ? { elan, mondes } : null;
  }
  /** Ajoute un relevé à une partie : ce qui y est déjà ne bouge pas. Rend une nouvelle partie. */
  function poser(pack, etat, reprise) {
    const s = JSON.parse(JSON.stringify(etat));
    if (!reprise) return s;
    const monde = Object.keys(REGIONS).find((id) => REGIONS[id] === pack.id), etapes = ETAPES[pack.id] || [], ici = s.regions[A().nomRegion(s.region) === pack.id ? s.region : pack.id];
    const faits = etapes.slice(0, reprise.mondes?.[monde]?.n || 0).flatMap(faitsDe);
    if (etapes.length && reprise.gardiens?.some((g) => g.monde === monde)) faits.push(...etapes.at(-1).faits);
    for (const f of faits) if (!Object.hasOwn(ici.faits, f)) ici.faits[f] = ANCIEN;
    ici.chapitres = Math.max(ici.chapitres || 0, A().chapitresFinis(pack, s));
    s.elan += reprise.elan || 0;
    return s;
  }
  /** Sur l'appareil : met une partie d'accord avec l'ancienne Aventure. Tout la première fois (« passage » n'existe pas encore), puis seulement les
      balises allumées depuis, si le drapeau s'est refermé entre-temps. Rend la même partie quand rien ne change. */
  function passer(pack, base, ancienne, { le, jour } = {}) {
    if (base.passage === undefined) { const r = releve(ancienne, { jour }); return { ...base, etat: poser(pack, base.etat, r), passage: r && { le, ...r } }; }
    const avant = base.passage?.mondes || {}, mondes = releve(ancienne, { jour, suite: true })?.mondes || {}, plus = Object.keys(mondes).filter((id) => mondes[id].n > (avant[id]?.n || 0));
    if (!plus.length) return base;
    const tous = { ...avant, ...Object.fromEntries(plus.map((id) => [id, { ...avant[id], ...mondes[id] }])) };
    return { ...base, etat: poser(pack, base.etat, { elan: 0, mondes: tous }), passage: { le, elan: 0, ...base.passage, mondes: tous } };
  }
  /** Un relevé fait sans compte, dit au serveur à la création du compte : des nombres, sans les dates, et seulement ce que le compte n'a pas déjà
      repris (« deja »). Null s'il n'y a rien à dire. Puis le même, relu ici en attendant la réponse. */
  function envoi(passage, deja = null) {
    const mondes = {};
    for (const [id, m] of Object.entries(passage?.mondes || {})) {
      const la = deja?.mondes?.[id], commence = Boolean(m.commence) && !la?.commence && m.n >= (la?.n || 0);
      if (m.n > (la?.n || 0) || commence) mondes[id] = { n: m.n, ...(commence ? { commence } : {}) };
    }
    return Object.keys(mondes).length ? { v: "passage", mondes } : null;
  }
  const relu = (action) => ({ elan: ELAN_CHAPITRE * Object.values(action.mondes).filter((m) => m.commence).length, mondes: action.mondes });
  /** Le plus de balises que tant de jours actifs aient pu allumer dans un monde. */
  function permis(jours) {
    let n = 0;
    for (let reste = jours; n < JOURS.length && reste >= JOURS[n]; n++) reste -= JOURS[n];
    return n;
  }

  root.TitanAtlasPassage = { ANCIEN, ELAN_CHAPITRE, JOURS, REGIONS, ETAPES, faitsDe, releve, poser, passer, envoi, relu, permis };
  if (typeof module !== "undefined") module.exports = root.TitanAtlasPassage;
})(typeof window !== "undefined" ? window : globalThis);
