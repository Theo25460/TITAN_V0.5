// Le contrôle d'un paquet de région : ce qu'aucune région ne doit oublier. Lancé par tests/atlas-moteur.test.mjs et tools/build-atlas-sql.mjs.
const REGIONS = ["aube", "marees", "obsidienne", "aurores", "cime"];

/** Toutes les conditions du paquet, carte comprise, « ! » retiré. */
export function conditions(pack) {
  const out = new Set(), lire = (v) => { if (typeof v === "string") out.add(v.replace(/^!/, "")); else if (Array.isArray(v)) v.forEach(lire); };
  const passer = (o) => { if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { if (["si", "releve", "cache", "balise"].includes(k) && Array.isArray(v)) lire(v); else passer(v); } };
  passer(pack);
  return out;
}

/** Les choix payants que rien ne relit. Une réponse qui coûte de l'Élan doit être relue par une condition du paquet, ou nommer dans « suite » une
    autre région qui la relira ; une manière de bâtir doit être relue ou avoir sa pièce sur la carte (la première est celle du lieu relevé). */
export function sansSuite(pack) {
  const lues = conditions(pack), out = [];
  for (const [id, sc] of Object.entries(pack.scenes)) for (const [choix, r] of Object.entries(sc.reponses)) {
    if (r.cout && !lues.has(`scene.${id}=${choix}`) && !(r.suite !== pack.id && REGIONS.includes(r.suite))) out.push(`scene.${id}=${choix}`);
  }
  for (const [id, o] of Object.entries(pack.ouvrages)) Object.keys(o.choix || {}).forEach((choix, i) => {
    if (!lues.has(`ouvrage.${id}=${choix}`) && !pack.carte.places[i ? `${o.lieu}-${choix}` : `${o.lieu}-r`]) out.push(`ouvrage.${id}=${choix}`);
  });
  return out;
}
