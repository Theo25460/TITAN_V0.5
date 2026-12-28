/* TITAN · Le même pont, deux histoires (mission F19) : une fois son choix fait, on visite celui d'une personne de sa Cordée qui veut bien le montrer.
   Les règles que le site et l'application partagent. Le serveur décide (supabase/migrations/20270105350100_story_versions.sql) : avant mon choix, il
   ne dit rien, pas même que quelque chose existe. Ce fichier relit sa réponse avec la même règle. Recopié tel quel dans l'application
   (mobile/scripts/sync-web-core.mjs). Aucune lecture, aucune horloge. */
(function (root) {
  "use strict";
  const A = () => root.TitanAtlas || (typeof require !== "undefined" ? require("./atlas-moteur.js") : null);
  const P = () => root.TitanAtlasPartie || (typeof require !== "undefined" ? require("./atlas-partie.js") : null);
  /** Ce qu'on peut laisser chez quelqu'un. Une liste fermée, la même dans la base : rien ne s'écrit à la main, rien ne juge un choix. */
  const MOTS = Object.freeze(["bien_ici", "belle_vue", "belle_histoire", "pas_pense", "merci", "bonne_route"]);
  const objet = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {}), liste = (x) => (Array.isArray(x) ? x : []);

  /** Les choix qui se visitent : un ouvrage à plusieurs manières, une scène dont plusieurs réponses se paient. Même règle que
      private.titan_story_forks(). */
  const paye = (scene) => Object.keys(scene.reponses).filter((k) => "cout" in scene.reponses[k]);
  const bifurcations = (pack) => [...Object.keys(pack.ouvrages).filter((k) => pack.ouvrages[k].choix).map((k) => `ouvrage.${k}`), ...Object.keys(pack.scenes).filter((k) => paye(pack.scenes[k]).length > 1).map((k) => `scene.${k}`)];
  const piece = (pack, id) => { const [genre, nom] = String(id).split("."); return genre === "ouvrage" ? pack.ouvrages[nom] : genre === "scene" ? pack.scenes[nom] : undefined; };
  const options = (pack, id) => { const x = piece(pack, id); return !x ? [] : x.choix ? Object.keys(x.choix) : x.reponses ? paye(x) : []; };
  const lieuDe = (pack, id) => piece(pack, id)?.lieu || "";
  /** Le choix d'un lieu, ou "" : il n'y en a jamais deux. */
  const duLieu = (pack, lieu) => bifurcations(pack).find((id) => lieuDe(pack, id) === lieu) || "";
  /** Ce que la personne a choisi, ou "" : pas encore, ou un pont repris de l'ancienne Aventure, qu'elle n'a pas choisi. */
  function choix(pack, etat, id) {
    const v = A().faits(pack, etat)[id];
    return typeof v === "string" && options(pack, id).includes(v) ? v : "";
  }
  /** Tous mes choix, en une ligne : quand elle change, il y a de nouvelles versions à demander. "" : aucun, et rien à demander. */
  const signature = (pack, etat) => bifurcations(pack).map((id) => [id, choix(pack, etat, id)]).filter(([, v]) => v).map((x) => x.join("=")).join(" ");

  /** Ma carte avec un seul choix changé : c'est la version de l'autre, sans rien dire du reste de son histoire. */
  function avec(pack, etat, id, valeur) {
    const cle = A().nomRegion(etat.region) === pack.id ? etat.region : pack.id, r = etat.regions[cle];
    return { ...etat, regions: { ...etat.regions, [cle]: { ...r, faits: { ...r.faits, [`vu.${lieuDe(pack, id)}`]: 1, [id]: valeur } } } };
  }
  /** Les textes d'une version (clés du catalogue de l'Atlas) : le choix, ce qu'il a changé au lieu, ce qui a été dit alors, et par qui. */
  function recit(pack, id, valeur) {
    // Lu dans une partie neuve où seul ce choix est fait, moins ce que le lieu disait avant : rien ne vient de ma partie à moi (une balise que j'ai
    // allumée), qui serait peut-être faux chez quelqu'un d'autre.
    const [genre, nom] = id.split("."), neuf = A().nouveau(pack), lieuId = lieuDe(pack, id), avant = P().decrire(pack, neuf, lieuId);
    const lieu = P().decrire(pack, avec(pack, neuf, id, valeur), lieuId).filter((c) => !avant.includes(c));
    if (genre === "scene") return { choix: `scene.${nom}.${valeur}`, lieu, suite: `scene.${nom}.${valeur}Suite`, qui: pack.scenes[nom].qui || "" };
    // Un chantier décidé en parlant à quelqu'un : ce que cette personne a répondu.
    const [scene, reponse] = Object.keys(pack.scenes).flatMap((s) => Object.entries(pack.scenes[s].reponses).filter(([, r]) => r.construire?.[0] === nom && r.construire[1] === valeur).map(([k]) => [s, k]))[0] || [];
    return { choix: `maniere.${nom}-${valeur}`, lieu, suite: scene ? `scene.${scene}.${reponse}Suite` : "", qui: scene ? pack.scenes[scene].qui || "" : "" };
  }

  /** De près : tout ce que ce choix peut changer sur la carte (sa pièce, ses lumières) tient dans l'image, à la même place pour chaque version.
      Rend l'échelle et le décalage de la carte pour une image de l sur h. */
  function cadre(pack, id, { l, h }) {
    const lieu = lieuDe(pack, id), [L, H] = pack.carte.taille, [px, py] = pack.carte.lieux[lieu], repere = pack.carte.places[`${lieu}-r`] || pack.carte.places[lieu], AIR = 44;
    const boites = [repere || [px - 200, py - 200, 400, 400], ...Object.values(pack.carte.marques || {}).filter((m) => m.lieu === lieu).flatMap((m) => m.lueurs.map(([x, y, r]) => [x - r, y - r, 2 * r, 2 * r]))];
    const bord = (k, t) => [Math.min(...boites.map((b) => b[k])), Math.max(...boites.map((b) => b[k] + b[t]))], [x0, x1] = bord(0, 2), [y0, y1] = bord(1, 3);
    const z = Math.max(l / L, h / H, Math.min(1.6, l / (x1 - x0 + 2 * AIR), h / (y1 - y0)));
    const caler = (taille, vue, milieu) => Math.max(vue - taille, Math.min(0, vue / 2 - milieu));
    return { z, x: caler(L * z, l, ((x0 + x1) / 2) * z), y: caler(H * z, h, ((y0 + y1) / 2) * z) };
  }

  /** La réponse du serveur, relue. Ce qui n'est pas un choix que j'ai fait moi-même est jeté, comme un mot hors de la liste. */
  function lire(pack, etat, brut) {
    const x = objet(brut), forks = objet(x.forks), out = { cordee: x.crew === true, montre: x.shows === true, choix: {} };
    const personne = (q) => (typeof q?.who?.id === "string" && q.who.id && typeof q.who.name === "string" ? { id: q.who.id, nom: q.who.name.slice(0, 60) } : null);
    for (const id of bifurcations(pack)) {
      if (!forks[id] || !choix(pack, etat, id)) continue;
      const visites = liste(forks[id].visits).filter((v) => personne(v) && options(pack, id).includes(v.choice)).map((v) => ({ ...personne(v), choix: v.choice, mot: MOTS.includes(v.word) ? v.word : "" }));
      const mots = liste(forks[id].words).filter((v) => personne(v) && MOTS.includes(v.word)).map((v) => ({ ...personne(v), mot: v.word }));
      if (visites.length || mots.length) out.choix[id] = { visites, mots };
    }
    return out;
  }
  const code = (e) => `${e?.code || ""} ${e?.message || ""}`;
  /** Un refus qui a sa phrase : « versions.refus.… ». Une version partie n'explique jamais pourquoi. */
  const refus = (e) => (/STORY_GONE/.test(code(e)) ? "partie" : /STORY_ALONE/.test(code(e)) ? "seul" : /RATE_LIMITED/.test(code(e)) ? "doucement" : "");
  /** Le serveur ne connaît pas les versions, ou les a fermées : l'écran reste celui d'avant. */
  const absent = (e) => /PGRST202|FEATURE_DISABLED/.test(code(e));

  const api = Object.freeze({ MOTS, bifurcations, options, lieuDe, duLieu, choix, signature, avec, recit, cadre, lire, refus, absent });
  root.TitanDeuxHistoires = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
