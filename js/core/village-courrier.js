/* TITAN · Le courrier du village : les annonces de TITAN, le mot de chaque habitant à son arrivée, ses lettres, le bilan du mois et l'album. Pur : ni page, ni réseau,
   ni horloge. Le site (js/app/village-etat.js, village.js, notifications.js) et l'application s'en servent. Les textes viennent de js/core/village-lettres.js.
   Ce qu'un compte a reçu le suit (titan_village_memory_v1), et l'appareil en garde une copie :
     lettres [{ id, jour, choix? }]   longs [{ id, jour }]   pages ["2027-03-14"]   bilans ["2027-03"]
     attend  la même forme : ce que le compte n'a pas encore reçu     plus  TITAN+, dit par le serveur     lu  cet appareil a déjà lu le compte
     vus     les noms des courriers ouverts sur cet appareil */
(function (root) {
  "use strict";
  const L = () => root.TitanVillageLettres;
  const BOITE = "mailbox", CLOCHE = ["all", "dashboard"], MAINTENANCE = "maintenance", LANGUES = ["en", "de"], PAR_ENVOI = 100, VUS = 300;
  const SORTES = ["lettres", "longs", "pages", "bilans"], nomDe = (x) => (typeof x === "string" ? x : x.id), liste = (v) => (Array.isArray(v) ? v : []);

  /* ---------- Les annonces ---------- */
  // Un caractère de contrôle ou un retournement du sens d'écriture n'a rien à faire dans une annonce ; un retour à la ligne, si.
  // eslint-disable-next-line no-control-regex
  const texte = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max) : "");
  /** Une page de TITAN, et elle seule : « /tarifs ». Le reste n'est pas un lien. */
  const page = (v) => (/^\/(?![/\\])[A-Za-z0-9/_.?=&%#-]{0,300}$/.test(v || "") ? v : null);
  const jourDe = (quand, decale) => (Number.isFinite(quand) ? new Date(quand - decale * 60000).toISOString().slice(0, 10) : null);
  /**
   * Les annonces en cours, prêtes à montrer. Une langue qui manque se lit en français.
   * lignes : la table « announcements ». maintenant : en millisecondes. decale : getTimezoneOffset() de la personne.
   * boite : au village. cloche : dans la cloche ; une maintenance y est toujours. bandeau : le jour même d'une maintenance.
   */
  function annonces(lignes, { maintenant, decale = 0, langue = "fr" }) {
    const auj = jourDe(maintenant, decale);
    return liste(lignes).flatMap((r) => {
      const debut = Date.parse(r?.starts_at || r?.created_at), fin = r?.ends_at ? Date.parse(r.ends_at) : Infinity;
      if (!r || r.is_active === false || !Number.isFinite(debut) || debut > maintenant || !(fin > maintenant)) return [];
      const mots = LANGUES.includes(langue) && r.translations && typeof r.translations === "object" ? r.translations[langue] : null, traduite = mots && texte(mots.title, 120) && texte(mots.message, 2000);
      const dit = traduite ? mots : r, titre = texte(dit.title, 120), message = texte(dit.message, 2000), href = page(r.cta_url), libelle = texte(traduite ? mots.cta_label : r.cta_label, 40);
      const maintenance = r.type === MAINTENANCE;
      return titre && message ? [{
        id: `annonce/${r.id}`, genre: "annonce", jour: jourDe(debut, decale), titre, texte: message, lien: href && libelle ? { href, libelle } : null, maintenance,
        boite: r.placement === BOITE, cloche: maintenance || CLOCHE.includes(r.placement), bandeau: maintenance && [jourDe(debut, decale), jourDe(fin, decale)].includes(auj),
      }] : [];
    }).sort((a, b) => (a.jour < b.jour ? 1 : a.jour > b.jour ? -1 : 0));
  }

  /* ---------- Ce que le compte a reçu ---------- */
  const VIDE = () => ({ lettres: [], longs: [], pages: [], bilans: [], attend: {}, plus: false, lu: false, vus: [] });
  const propre = (sorte, v) => liste(v).filter((x) => (sorte === "pages" || sorte === "bilans" ? typeof x === "string" : x && typeof x.id === "string" && typeof x.jour === "string"));
  /** Une lettre par jour, une réponse par lettre, et un nom une seule fois : la première gardée reste. */
  function joindre(sorte, avant, neufs) {
    const la = [...avant];
    for (const x of neufs) {
      const i = la.findIndex((y) => nomDe(y) === nomDe(x));
      if (i >= 0) { if (sorte === "lettres" && x.choix && !la[i].choix) la[i] = { ...la[i], choix: x.choix }; }
      else if (sorte !== "lettres" || !la.some((y) => y.jour === x.jour)) la.push(x);
    }
    return la.sort((a, b) => ((a.jour || a) < (b.jour || b) ? -1 : (a.jour || a) > (b.jour || b) ? 1 : 0)); // de la plus ancienne à la plus récente : les règles des lettres le demandent
  }
  /** La personne vient de recevoir une lettre, d'entendre une phrase longue, d'ouvrir une page. compte : cela doit partir au serveur. */
  function ajouter(memoire, neufs, { compte }) {
    const m = memoire || VIDE(), out = { ...m, attend: { ...m.attend } };
    for (const s of SORTES) if (neufs[s]?.length) { out[s] = joindre(s, m[s], neufs[s]); if (compte) out.attend[s] = [...liste(m.attend[s]).filter((x) => !neufs[s].some((y) => nomDe(y) === nomDe(x))), ...neufs[s]]; }
    return out;
  }
  /** Ce qui part au compte, un lot à la fois, ou null. */
  function envoi(memoire) {
    const lot = {};
    let reste = PAR_ENVOI;
    for (const s of SORTES) { const x = liste(memoire?.attend?.[s]).slice(0, reste); if (x.length) { lot[s] = x; reste -= x.length; } }
    return Object.keys(lot).length ? lot : null;
  }
  /** La réponse du compte fait foi : une lettre refusée faute de TITAN+ s'en va. Ce qui attend encore reste par-dessus. parti : ce qui vient d'être reçu, ou refusé. */
  function recu(memoire, reponse, parti = null) {
    const m = memoire || VIDE(), attend = {}, out = { ...m, attend };
    for (const s of SORTES) {
      const fini = new Set(liste(parti?.[s]).map((x) => JSON.stringify(x))), reste = liste(m.attend[s]).filter((x) => !fini.has(JSON.stringify(x)));
      if (reste.length) attend[s] = reste;
      if (reponse && Array.isArray(reponse[s])) out[s] = joindre(s, propre(s, reponse[s]), reste);
    }
    if (reponse) { out.lu = true; if (typeof reponse.plus === "boolean") out.plus = reponse.plus; }
    return out;
  }
  /** Le courrier ouvert, sur cet appareil. */
  const voir = (memoire, ids) => { const m = memoire || VIDE(); return { ...m, vus: [...new Set([...m.vus, ...ids])].slice(-VUS) }; };
  /** Le compte vient d'être créé sur cet appareil : il prend la suite de ce qui a été dit et ouvert sans lui. */
  const suivre = (memoire) => (memoire ? { ...VIDE(), longs: memoire.longs, vus: memoire.vus, attend: memoire.longs.length ? { longs: memoire.longs } : {} } : undefined);

  /* ---------- Le village, tel que les textes le lisent ---------- */
  /** lignes : le journal du compte (js/core/village-arbre.js, page). Sans compte il n'y en a pas : on sait seulement qui est arrivé, et quand. */
  const village = ({ etat, lignes, changes }) => ({
    ouvert: etat.ouvert, graine: etat.graine, changes,
    evenements: lignes ? L().lireJournal(lignes) : Object.entries(etat.progres.habitants).map(([id, jour]) => ({ type: "habitant", id, jour })).sort((a, b) => (a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : 0)),
  });
  const moisAvant = (jour) => { const [a, m] = jour.split("-").map(Number); return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`; };
  const premierApres = (mois) => { const [a, m] = mois.split("-").map(Number); return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, "0")}-01`; };
  /** Ce qui arrive aujourd'hui, avec TITAN+ : la lettre du jour et le bilan du mois fini. {} : rien, ou pas de quoi le dire juste. sansRepos : ne parler d'aucun jour sans séance. */
  function duJour({ v, seances, complet, jour, memoire, sansRepos = false }) {
    const m = memoire || VIDE(), out = {};
    if (!complet || !m.lu || !L().recoitDesLettres({ plus: m.plus })) return out;
    const l = m.lettres.some((x) => x.jour === jour) ? null : L().lettreDuJour({ village: v, seances, complet, jour, recues: m.lettres, sansRepos });
    if (l) out.lettres = [{ id: l.id, jour }];
    const mois = moisAvant(jour);
    if (mois >= v.ouvert.slice(0, 7) && !m.bilans.includes(mois) && L().bilan({ village: v, seances, complet, mois })) out.bilans = [mois];
    return out;
  }
  /**
   * Tout le courrier, du plus récent au plus ancien : { id, genre, jour, qui, texte, choix, choisi, titre?, lien?, mois?, neuf }[].
   * Une lettre devenue fausse (une séance supprimée) se corrige ou se retire, sans message. carnet incomplet : ce qui parle de sport attend.
   */
  function courrier({ v, seances, complet, memoire, annonces: dites = [], langue = "fr" }) {
    const m = memoire || VIDE(), vus = new Set(m.vus), o = { village: v, seances, complet, langue }, out = dites.filter((a) => a.boite).map((a) => ({ ...a, qui: null }));
    for (const jour of new Set(v.evenements.filter((e) => e.type === "habitant").map((e) => e.jour))) for (const x of L().motsDuJour(v, jour, langue)) out.push({ id: x.id, genre: "mot", jour, qui: x.qui, texte: x.texte });
    if (complet) {
      for (const r of m.lettres) { const x = L().encoreVraie(r, o); if (x) out.push({ id: `lettre/${r.id}`, genre: "lettre", jour: r.jour, qui: x.qui, texte: x.texte, choix: x.choix, choisi: r.choix || null, lettre: r.id }); }
      for (const mois of m.bilans) { const x = L().bilan({ ...o, mois }); if (x) out.push({ id: `bilan/${mois}`, genre: "bilan", jour: premierApres(mois), qui: x.qui, texte: x.texte, mois }); }
    }
    return out.map((x) => ({ ...x, neuf: !vus.has(x.id) })).sort((a, b) => (a.jour < b.jour ? 1 : a.jour > b.jour ? -1 : 0));
  }

  /* ---------- L'album ---------- */
  /** Les pages, de la plus ancienne à la plus récente. ouverte : la première est à tout le monde, une page déjà ouverte le reste, les autres viennent avec TITAN+. */
  function album({ v, seances, complet, jour, memoire, langue = "fr" }) {
    const m = memoire || VIDE(), pages = complet ? L().souvenirs({ village: v, seances, complet, jour, gardes: m.pages, langue }) : [];
    return pages.map((p) => ({ jour: p.jour, titre: p.titre, phrase: p.phrase, seance: p.seance, partage: p.partage, ouverte: L().accesPage(pages, p.jour, { plus: m.plus, garde: m.pages.includes(p.jour) }).oui }));
  }
  /** Ce que dit un habitant qui se souvient de plus loin, ou null. */
  const long = ({ habitant, v, seances, complet, jour, memoire, langue = "fr" }) => {
    const m = memoire || VIDE();
    return L().souvenirLong({ habitant, village: v, seances, complet, jour, dits: m.longs, recues: m.lettres, langue });
  };

  const api = { BOITE, VIDE, annonces, ajouter, envoi, recu, voir, suivre, village, duJour, courrier, album, long };
  root.TitanVillageCourrier = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
