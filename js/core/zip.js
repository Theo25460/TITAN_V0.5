/* TITAN · Plusieurs fichiers en un seul (mission N9) : un ZIP écrit sur l'appareil, sans compression. Pur : aucun envoi, aucune dépendance.
     TitanZip.creer([{ nom: "Rapport.pdf", octets }], new Date()) → Uint8Array */
(function (root) {
  "use strict";
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const controle = (octets) => { let c = 0xffffffff; for (const o of octets) c = TABLE[(c ^ o) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  /** Deux fichiers du même nom : le second dit (2). Un nom ne contient ni dossier, ni signe refusé par un ordinateur. */
  function nommer(noms) {
    const vus = new Set();
    return noms.map((n) => {
      const propre = String(n || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").replace(/^[\s.]+/, "").trim() || "Fichier", [, base, fin] = /^(.*?)(\.[a-z0-9]{1,5})?$/i.exec(propre);
      let essai = propre;
      for (let k = 2; vus.has(essai.toLocaleLowerCase("fr-FR")); k++) essai = `${base} (${k})${fin || ""}`;
      vus.add(essai.toLocaleLowerCase("fr-FR"));
      return essai;
    });
  }
  function creer(fichiers, date = new Date()) {
    const noms = nommer(fichiers.map((f) => f.nom)), utf8 = new TextEncoder(), morceaux = [], tables = [];
    const heure = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1), jour = (Math.max(0, date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const entete = (longueur, valeurs) => { const o = new Uint8Array(longueur), v = new DataView(o.buffer); for (const [ou, taille, valeur] of valeurs) v[taille === 4 ? "setUint32" : "setUint16"](ou, valeur, true); return o; };
    let ici = 0;
    const poser = (o, liste = morceaux) => { liste.push(o); return o.length; };
    fichiers.forEach((f, i) => {
      const nom = utf8.encode(noms[i]), somme = controle(f.octets), n = f.octets.length, debut = ici;
      // 0x0800 : le nom est écrit en UTF-8, avec ses accents.
      const commun = (de) => [[de, 2, 20], [de + 2, 2, 0x0800], [de + 4, 2, 0], [de + 6, 2, heure], [de + 8, 2, jour], [de + 10, 4, somme], [de + 14, 4, n], [de + 18, 4, n], [de + 22, 2, nom.length]];
      ici += poser(entete(30, [[0, 4, 0x04034b50], ...commun(4)])) + poser(nom) + poser(f.octets);
      poser(entete(46, [[0, 4, 0x02014b50], [4, 2, 20], ...commun(6), [42, 4, debut]]), tables); poser(nom, tables);
    });
    const taille = tables.reduce((n, o) => n + o.length, 0), tout = [...morceaux, ...tables, entete(22, [[0, 4, 0x06054b50], [8, 2, fichiers.length], [10, 2, fichiers.length], [12, 4, taille], [16, 4, ici]])];
    const sortie = new Uint8Array(tout.reduce((n, o) => n + o.length, 0));
    let ou = 0;
    for (const o of tout) { sortie.set(o, ou); ou += o.length; }
    return sortie;
  }
  const api = { creer, nommer, controle };
  root.TitanZip = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
