// deux-cents.mjs <copie construite> <profil> <largeurs,> <taille %> [pages…] : débordements, textes qui se touchent, textes coupés, à grande taille,
// sur chaque écran connecté. SORTIE=<dossier> écrit les images. Réseau coupé, données inventées.
import { ouvrir, PAGES } from "./ecrans.mjs";
import { mesureGrand } from "./mesure-grand.mjs";
const [copie, profil, largeurs, taille, ...liste] = process.argv.slice(2), noms = liste.length ? liste : Object.keys(PAGES), o = await ouvrir(copie, profil);
await Promise.all(largeurs.split(",").map(Number).map(async (W) => {
  const c = await o.contexte(W), file = noms.slice(), res = {};
  await Promise.all([0, 1].map(async () => {
    while (file.length) {
      const n = file.shift(), p = await c.newPage();
      try {
        await p.goto(o.adresse + (PAGES[n] || n), { waitUntil: "load" }); await p.waitForTimeout(1500);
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
