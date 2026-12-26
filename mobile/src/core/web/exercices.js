/* TITAN · La bibliothèque d'exercices (mission N2) : retrouver un exercice par son identifiant, par son nom, ou en le cherchant.
   Les données arrivent par installer() : js/core/exercices-fr.js sur le site, src/core/exercices.generated.ts dans l'application, produits
   tous deux depuis tools/content/exercices.mjs. Une entrée : { id, nom, muscle, materiel, genre, consigne, schema, fr?, mots? }.
   nom : le nom affiché, dans la langue de la personne ; fr : le nom français, celui que gardent les séances et les records ; mots : ce qui
   se cherche sans s'afficher (« dc », le nom anglais). muscle et materiel : les listes de js/core/modeles.js.
   Module pur, partagé avec l'application. */
(function (root) {
  "use strict";
  /** Le nom d'un muscle et d'un matériel dans les trois langues : « épaules » ou « kettlebell » trouvent aussi ce qui s'y rapporte. */
  const MUSCLES = { jambes: "jambes cuisses legs beine", fessiers: "fessiers glutes gesass", dos: "dos back rucken", poitrine: "poitrine pectoraux pecs chest brust", epaules: "epaules shoulders schultern", bras: "bras arms arme", tronc: "abdos abdominaux gainage tronc abs core bauch rumpf", corps: "corps entier full body ganzkorper" };
  const MATERIEL = { aucun: "sans materiel poids du corps bodyweight korpergewicht", halteres: "halteres dumbbell kurzhantel", barre: "barre barbell langhantel", machine: "machine gerat", poulie: "poulie cable kabel", kettlebell: "kettlebell", elastique: "elastique band", autre: "" };
  const LIAISONS = new Set(["a", "l", "d", "la", "le", "les", "de", "du", "des", "au", "aux", "en", "the", "of", "with", "mit", "am", "an", "auf"]);

  /** La casse, les accents, les tirets et la ponctuation ne comptent pas. */
  const plier = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
  const ordre = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  let entrees = [], ids = new Map(), noms = new Map(), singuliers = new Map();
  /** Remplace toute la bibliothèque, par exemple quand la langue change. Rend le nombre d'exercices. */
  function installer(liste) {
    entrees = (Array.isArray(liste) ? liste : []).filter((e) => e?.id && e.nom).map((e) => {
      const nom = plier(e.nom), fr = plier(e.fr), autres = `${fr} ${plier(e.mots)}`.trim();
      return { e, nom, fr: fr === nom ? "" : fr, autres, genre: `${MUSCLES[e.muscle] || ""} ${MATERIEL[e.materiel] || ""}` };
    }).sort((a, b) => ordre(a.nom, b.nom));
    ids = new Map(entrees.map((x) => [x.e.id, x.e]));
    noms = new Map();
    // Le nom français d'abord : c'est lui que les séances gardent. Le nom affiché ne prend jamais sa place.
    for (const x of entrees) if (x.e.fr) noms.set(plier(x.e.fr), x.e);
    for (const x of entrees) if (!noms.has(x.nom)) noms.set(x.nom, x.e);
    singuliers = new Map();
    for (const [nom, e] of noms) if (!singuliers.has(singulier(nom))) singuliers.set(singulier(nom), e);
    return entrees.length;
  }
  const tous = () => entrees.map((x) => x.e);
  const parId = (id) => ids.get(id) || null;
  // « Fentes bulgares » dans un journal est la « Fente bulgare » d'ici : le nom exact d'abord, puis le même nom sans ses pluriels.
  const singulier = (nom) => plier(nom).split(" ").map((mot) => (mot.length > 3 ? mot.replace(/[sx]$/, "") : mot)).join(" ");
  const parNom = (nom) => noms.get(plier(nom)) || singuliers.get(singulier(nom)) || null;

  /** Une lettre ajoutée, oubliée, changée, ou deux lettres inversées : combien, jusqu'à max. b peut continuer après a. */
  function fautes(a, b, max) {
    let avant = [], ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const suite = [i];
      for (let j = 1; j <= b.length; j++) {
        suite[j] = Math.min(ligne[j] + 1, suite[j - 1] + 1, ligne[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) suite[j] = Math.min(suite[j], avant[j - 2] + 1);
      }
      if (Math.min(...suite) > max) return max + 1;
      avant = ligne; ligne = suite;
    }
    return Math.min(...ligne);
  }
  const dedans = (mots, texte) => mots.every((m) => ` ${texte}`.includes(` ${m}`));
  const presque = (mots, texte) => mots.every((m) => { const max = m.length < 4 ? 0 : m.length < 8 ? 1 : 2; return texte.split(" ").some((t) => t[0] === m[0] && fautes(m, t, max) <= max); });

  /** Les exercices qui répondent, du plus proche au plus lointain : le nom commence ainsi, le contient, un autre mot, puis le muscle ou le
      matériel. Sans demande : tous, de A à Z. Rien ne répond : une petite faute de frappe est pardonnée. */
  function chercher(demande, { muscle = "", materiel = "", genre = "" } = {}) {
    const choisis = entrees.filter((x) => (!muscle || x.e.muscle === muscle) && (!materiel || x.e.materiel === materiel) && (!genre || x.e.genre === genre));
    const texte = plier(demande), tousMots = texte.split(" ").filter(Boolean), utiles = tousMots.filter((m) => !LIAISONS.has(m));
    if (!texte) return choisis.map((x) => x.e);
    // Un pluriel cherche aussi le singulier : « fentes » trouve « Fente bulgare ».
    const mots = (utiles.length ? utiles : tousMots).map((m) => (m.length > 3 ? m.replace(/s$/, "") : m)), debut = texte.length > 3 ? texte.replace(/s$/, "") : texte;
    const duNom = (nom) => (!nom ? 9 : nom === texte ? 0 : nom.startsWith(debut) ? 1 : ` ${nom}`.includes(` ${debut}`) ? 2 : dedans(mots, nom) ? 3 : 9);
    // Le nom français compte comme un second nom, juste après celui qui s'affiche.
    const rang = (x) => Math.min(duNom(x.nom), duNom(x.fr) + 0.5, dedans(mots, `${x.nom} ${x.autres}`) ? 4 : dedans(mots, `${x.nom} ${x.autres} ${x.genre}`) ? 5 : 9);
    const trouves = choisis.map((x) => ({ x, r: rang(x) })).filter((t) => t.r < 9);
    if (trouves.length) return trouves.sort((a, b) => a.r - b.r).map((t) => t.x.e);
    return choisis.filter((x) => presque(mots, `${x.nom} ${x.autres}`)).map((x) => x.e);
  }

  const api = { installer, tous, parId, parNom, chercher };
  root.TitanExercices = api;
  // Sur le site, les données peuvent être arrivées avant ce module.
  if (root.TitanExercicesFr) installer(root.TitanExercicesFr);
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
