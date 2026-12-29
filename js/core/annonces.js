/* TITAN · Les annonces écrites dans l'administration : lesquelles se montrent, et où. Pur : ni page, ni réseau, ni horloge.
   La boîte aux lettres du village, la cloche et le bandeau de maintenance lisent la même liste, sur le site et dans l'application. */
(function (root) {
  "use strict";
  const BOITE = "mailbox", CLOCHE = ["all", "dashboard"], MAINTENANCE = "maintenance", LANGUES = ["en", "de"];
  // Un caractère de contrôle ou un retournement du sens d'écriture n'a rien à faire dans une annonce ; un retour à la ligne, si.
  // eslint-disable-next-line no-control-regex
  const texte = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max) : "");
  /** Une page de TITAN, et elle seule : « /tarifs ». Le reste n'est pas un lien. */
  const page = (v) => (/^\/(?![/\\])[A-Za-z0-9/_.?=&%#-]{0,300}$/.test(v || "") ? v : null);
  const jourDe = (quand, decale) => (Number.isFinite(quand) ? new Date(quand - decale * 60000).toISOString().slice(0, 10) : null);
  /**
   * Les annonces en cours, de la plus récente à la plus ancienne. Une langue qui manque se lit en français.
   * lignes : la table « announcements ». maintenant : en millisecondes. decale : getTimezoneOffset() de la personne.
   * boite : au village. cloche : dans la cloche ; une maintenance y est toujours. bandeau : le jour même d'une maintenance.
   */
  function lire(lignes, { maintenant, decale = 0, langue = "fr" }) {
    const auj = jourDe(maintenant, decale);
    return (Array.isArray(lignes) ? lignes : []).flatMap((r) => {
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
  const api = { BOITE, lire };
  root.TitanAnnonces = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
