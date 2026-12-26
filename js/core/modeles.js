/* TITAN · Les modèles de séance et les exercices à soi (mission N2) : ce que l'appareil en garde, et ce qui attend d'être envoyé.
   Un changement se voit tout de suite, même hors ligne ; il attend dans « attente » et repart avec son identifiant, donc une seule fois. Le
   serveur (titan_session_library_v1, titan_session_library_save_v1) rend toute la bibliothèque : elle prend la place de la copie, puis ce qui
   attend encore est remis par-dessus. Entre deux appareils, le changement le plus récent gagne. Ce que le compte refuse (plus de place) reste
   sur l'appareil, dans « gardes », et repart quand une place se libère : rien n'est effacé. Module pur, partagé avec l'application. */
(function (root) {
  "use strict";
  const S = () => root.TitanStructure || (typeof require === "function" ? require("./structure.js") : null);
  const TITRE = 60, NOTE = 200, LOT = 20;
  const MUSCLES = ["jambes", "fessiers", "dos", "poitrine", "epaules", "bras", "tronc", "corps"];
  const MATERIEL = ["aucun", "halteres", "barre", "machine", "poulie", "kettlebell", "elastique", "autre"];
  const GENRES = ["weighted", "bodyweight", "hold"];
  const VIDE = Object.freeze({ v: 1, templates: Object.freeze([]), exercises: Object.freeze([]), limits: Object.freeze({ templates: 5, exercises: 100 }), attente: Object.freeze([]), gardes: Object.freeze([]) });
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const texte = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).trim();
  const objet = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  const liste = (v) => (Array.isArray(v) ? v : []);
  const parmi = (v, choix, defaut) => (choix.includes(v) ? v : defaut);

  function modele(m) {
    const title = texte(m?.title, TITRE), structure = objet(m) && UUID.test(m.id) ? S().enModele(S().nettoyer(m.structure)) : null;
    return title && structure ? { id: m.id, title, structure } : null;
  }
  function exercice(e) {
    const name = texte(e?.name, S().MAX.nom), note = texte(e?.note, NOTE);
    return name && UUID.test(e?.id) ? { id: e.id, name, muscle: parmi(e.muscle, MUSCLES, "corps"), equipment: parmi(e.equipment, MATERIEL, "autre"), kind: parmi(e.kind, GENRES, "weighted"), note } : null;
  }
  const RAYONS = { template: ["templates", modele], exercise: ["exercises", exercice] };
  const rayon = (op) => RAYONS[String(op?.do || "").replace(/_remove$/, "")] || null;
  const retire = (op) => /_remove$/.test(op.do);

  /** Une opération lisible, bornée ; null sinon. */
  function operation(op) {
    const r = rayon(op), at = Number(op?.at) > 0 ? Math.round(Number(op.at)) : 0;
    if (!r || !UUID.test(op.id)) return null;
    if (retire(op)) return { do: op.do, id: op.id, at };
    const valeur = r[1](op);
    return valeur ? { do: op.do, ...valeur, at } : null;
  }
  /** Le changement, sur l'écran seulement. */
  function poser(etat, op) {
    const [cle] = rayon(op), reste = etat[cle].filter((x) => x.id !== op.id);
    if (retire(op)) return { ...etat, [cle]: reste };
    const { do: _, at: __, code: ___, ...valeur } = op, i = etat[cle].findIndex((x) => x.id === op.id);
    return { ...etat, [cle]: i < 0 ? [valeur, ...reste] : etat[cle].map((x) => (x.id === op.id ? valeur : x)) };
  }
  /** Pourquoi ce changement ne peut pas être gardé ; null quand il le peut. retour : « Annuler » remet ce que l'on vient de retirer. */
  function refus(etat, op, { retour = false } = {}) {
    const r = rayon(op);
    if (!r || retire(op)) return null;
    const nom = op.do === "template" ? op.title : op.name, [cle] = r, autres = etat[cle].filter((x) => x.id !== op.id);
    if (!texte(nom, TITRE)) return "sansNom";
    if (!operation(op)) return "vide";
    if (autres.some((x) => S().cle(x.title || x.name) === S().cle(texte(nom, S().MAX.nom)))) return "pris";
    return !retour && autres.length >= etat.limits[cle] && autres.length === etat[cle].length ? "plein" : null;
  }
  /** Garde un changement : visible tout de suite, envoyé dès que possible. Un seul envoi par modèle, le dernier. */
  function appliquer(etat, demande) {
    const op = operation(demande);
    return op ? { ...poser(etat, op), attente: [...sans(etat.attente, op.id), op], gardes: sans(etat.gardes, op.id) } : etat;
  }
  const sans = (ops, id) => ops.filter((o) => o.id !== id);
  /** Il n'est que sur cet appareil : pas encore envoyé, ou refusé par le compte. */
  const enAttente = (etat, id) => [...etat.attente, ...etat.gardes].some((o) => o.id === id);
  const aEnvoyer = (etat) => etat.attente.slice(0, LOT);

  const limites = (l, avant) => ({ templates: Number(l?.templates) > 0 ? Number(l.templates) : avant.templates, exercises: Number(l?.exercises) > 0 ? Number(l.exercises) : avant.exercises });
  /** La bibliothèque du serveur, puis ce qui n'est pas encore parti. envoyees : les opérations auxquelles il répond (aucune pour une lecture).
      Un refus : FULL (plus de place), INVALID (illisible pour le compte), OLDER (changé plus tard sur un autre appareil).
      @returns {{ etat: any, refus: { code: string, op: any, nom: string }[] }} */
  function recu(etat, reponse, envoyees = []) {
    const b = objet(reponse?.library) ? reponse.library : reponse, parties = new Set(envoyees.map((o) => JSON.stringify(o)));
    const attente = etat.attente.filter((o) => !parties.has(JSON.stringify(o)));
    const nomDe = (op) => { const x = etat[rayon(op)[0]].find((y) => y.id === op.id) || {}; return op.title || op.name || x.title || x.name || ""; };
    const refuses = liste(reponse?.refused).map((r) => ({ code: String(r?.code || ""), op: envoyees.find((o) => o.id === r?.id) })).filter((r) => r.op).map((r) => ({ ...r, nom: nomDe(r.op) }));
    const lue = { v: 1, templates: liste(b?.templates).map(modele).filter(Boolean), exercises: liste(b?.exercises).map(exercice).filter(Boolean), limits: limites(b?.limits, etat.limits) };
    // Ce que le compte n'a pas pris reste ici. Une place s'est libérée depuis : cela repart, autant qu'il y a de places. Jamais aussitôt refusé.
    const restes = refuses.filter((r) => r.code !== "OLDER" && !retire(r.op)).map((r) => ({ ...r.op, code: r.code }));
    const ici = [...etat.gardes.filter((g) => !restes.some((r) => r.id === g.id)), ...restes].filter((g) => !attente.some((o) => o.id === g.id));
    const places = Object.fromEntries(["templates", "exercises"].map((cle) => [cle, lue.limits[cle] - lue[cle].length - attente.filter((o) => !retire(o) && rayon(o)[0] === cle && !lue[cle].some((x) => x.id === o.id)).length]));
    const repart = ici.filter((g) => { const cle = rayon(g)[0]; return g.code === "FULL" && !restes.includes(g) && (lue[cle].some((x) => x.id === g.id) || places[cle]-- > 0); });
    const suite = { ...lue, attente: [...attente, ...repart.map(operation)], gardes: ici.filter((g) => !repart.includes(g)) };
    return { etat: [...suite.gardes, ...suite.attente].reduce(poser, suite), refus: refuses };
  }
  /** Ce que l'appareil avait gardé ; vide s'il n'est plus lisible. */
  function relire(v) {
    if (!objet(v) || v.v !== 1) return VIDE;
    return { v: 1, templates: liste(v.templates).map(modele).filter(Boolean), exercises: liste(v.exercises).map(exercice).filter(Boolean), limits: limites(v.limits, VIDE.limits), attente: liste(v.attente).map(operation).filter(Boolean),
      gardes: liste(v.gardes).flatMap((g) => { const op = operation(g); return op && !retire(op) ? [{ ...op, code: String(g.code || "") }] : []; }) };
  }

  /** Remplace un exercice pour la suite. Ses séries restent ; la charge s'en va : elle ne vaut que pour l'exercice où elle a été choisie. */
  function remplacer(structure, avant, { ex, name, kind }) {
    return S().nettoyer({ ...structure, parts: structure.parts.map((p) => ({ ...p, blocks: liste(p.blocks).map((b) => {
      if (S().cle(b.name) !== S().cle(avant)) return b;
      const { ex: _, variant: __, kind: ___, ...reste } = b;
      return { ...reste, ...(ex ? { ex } : {}), name, kind: kind || b.kind, sets: b.sets.map((s) => { const { kg: ____, ...plan } = s.plan || {}; return { plan }; }) };
    }) })) });
  }
  /** Le modèle d'une séance prévue : même sport d'abord, même nom. */
  const duPlan = (etat, prevue) => (texte(prevue?.note, TITRE) ? etat.templates.find((m) => m.structure.parts[0].sport === prevue.sport && S().cle(m.title) === S().cle(prevue.note)) || null : null);

  const api = { VIDE, MUSCLES, MATERIEL, TITRE, NOTE, refus, appliquer, enAttente, aEnvoyer, recu, relire, remplacer, duPlan };
  root.TitanModeles = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
