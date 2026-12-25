// deux-cents.mjs <copie construite> <profil> <largeurs,> <taille %> [pages…] : débordements, textes qui se touchent, textes coupés, à grande taille,
// sur chaque écran connecté, ou sur les écrans d'entrée avec « visiteur » à la place du profil. SORTIE=<dossier> écrit les images. Réseau coupé, données inventées.
import { ENTREE, ouvrir, PAGES } from "./ecrans.mjs";
import { mesureGrand } from "./mesure-grand.mjs";
const [copie, profil, largeurs, taille, ...liste] = process.argv.slice(2), visiteur = profil === "visiteur", TOUS = visiteur ? ENTREE : PAGES, noms = liste.length ? liste : Object.keys(TOUS), o = await ouvrir(copie, visiteur ? "nouveau" : profil);
await Promise.all(largeurs.split(",").map(Number).map(async (W) => {
  const c = await o.contexte(W, 844, { visiteur }), file = noms.slice(), res = {};
  await Promise.all([0, 1].map(async () => {
    while (file.length) {
      const n = file.shift(), p = await c.newPage();
      try {
        await p.goto(o.adresse + (TOUS[n] || n), { waitUntil: "load" }); await p.waitForTimeout(1500);
        await p.addStyleTag({ content: `html{font-size:${taille}% !important}` }); await p.waitForTimeout(250);
        res[n] = await p.evaluate(mesureGrand, W);
        if (process.env.SORTIE) await p.screenshot({ path: `${process.env.SORTIE}/${n}-${W}-${taille}.png`, fullPage: true });
      } catch (e) { res[n] = { erreur: e.message.slice(0, 120) }; }
      await p.close();
    }
  }));
  for (const n of noms) { const m = res[n]; if (m.erreur || m.large > 0 || m.touche.length || m.coupes.length || m.colonnes.length || m.casses.length) console.log(W, n, m.erreur || JSON.stringify(m)); }
  console.log(W, "fait", noms.length); await c.close();
}));
await o.fermer();
