/* N3 : un fond de carte est-il bon ? `mesurer` ouvre les lieux témoins dans un vrai navigateur, avec MapLibre et le style de TITAN, sans aucun
   accès au réseau ; `juger` dit ce qui ne va pas. Rien n'est publié tant que `juger` a quelque chose à dire. */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { style } from './style.mjs';
import { dansZone, POIDS, TEMOINS, ZONES, ZOOMS } from './zones.mjs';

const ECART_POIDS = .15, ECART_IMAGE = .35, ECART_ALTITUDE = 80;
const mo = (o) => Math.round(o / 1e6);

/** `accepte` : une personne a regardé et voulu ce changement. Les comparaisons avec la carte en service sont levées, jamais le reste. */
export function juger({ zone, poids, avant, zooms, lieux, accepte = false }) {
  const refus = [];
  for (const [f, o] of Object.entries(poids)) {
    const [bas, haut] = POIDS[zone][f], v = avant?.[f];
    if (o / 1e6 < bas || o / 1e6 > haut) refus.push(`${f} : ${mo(o)} Mo, attendu entre ${bas} et ${haut} Mo`);
    else if (!accepte && v && Math.abs(o - v) / v > ECART_POIDS) refus.push(`${f} : ${mo(o)} Mo, contre ${mo(v)} Mo pour la carte en service`);
    if (String(zooms[f]) !== String(ZOOMS[f])) refus.push(`${f} : zooms ${zooms[f].join(' à ')}, attendu ${ZOOMS[f].join(' à ')}`);
  }
  for (const t of TEMOINS.filter((x) => dansZone(ZONES[zone], x.centre))) {
    const l = lieux.find((x) => x.id === t.id);
    if (!l) { refus.push(`${t.id} : pas contrôlé`); continue; }
    if (l.erreurs.length) refus.push(`${t.id} : ${l.erreurs.join(' ; ')}`);
    for (const n of t.noms) if (!l.noms.includes(n)) refus.push(`${t.id} : « ${n} » manque`);
    if (!l.credit) refus.push(`${t.id} : le crédit OpenStreetMap n’est pas visible`);
    if (t.sommet && !l.courbes) refus.push(`${t.id} : aucune courbe de niveau`);
    if (t.sommet && !(Math.abs((l.altitude ?? -1e4) - t.sommet.altitude) <= ECART_ALTITUDE)) refus.push(`${t.id} : altitude de ${t.sommet.nom} ${l.altitude === null ? 'illisible' : `${Math.round(l.altitude)} m`}, attendu ${t.sommet.altitude} m`);
    if (!accepte && l.change !== null && l.change > ECART_IMAGE) refus.push(`${t.id} : ${Math.round(l.change * 100)} % de l’image a changé, à regarder avant de publier`);
  }
  return refus;
}

/** Un serveur local qui rend des morceaux de fichier, comme l'hébergeur. `/ancien/…` : la carte en service, lue par ce programme et non par la page.
    Un fichier gardé de la carte en service (le relief change rarement) vient aussi de là. */
export async function servir({ dossier, ancien = null }) {
  const racine = path.dirname(createRequire(import.meta.url).resolve('maplibre-gl/package.json')), pm = path.join(path.dirname(createRequire(import.meta.url).resolve('pmtiles')), '..', 'pmtiles.js');
  const police = path.resolve(import.meta.dirname, '../../css/fonts/archivo-latin-variable.woff2');
  const types = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html; charset=utf-8' };
  const serveur = createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    try {
      if (p === '/') { res.writeHead(200, { 'content-type': types['.html'] }); return res.end(PAGE); }
      const loin = p.startsWith('/ancien/') || (/^\/[a-z]+-\d{8,12}\.pmtiles$/.test(p) && !existsSync(path.join(dossier, path.basename(p))));
      if (loin && ancien?.startsWith('https://')) {
        const r = await fetch(`${ancien}/${path.basename(p)}`, { headers: req.headers.range ? { range: req.headers.range } : {} });
        res.writeHead(r.status, Object.fromEntries(['content-type', 'content-range', 'content-length', 'etag'].flatMap((h) => (r.headers.get(h) ? [[h, r.headers.get(h)]] : []))));
        return res.end(Buffer.from(await r.arrayBuffer()));
      }
      const f = p === '/pmtiles.js' ? pm : p === '/archivo.woff2' ? police : p.startsWith('/maplibre/') ? path.join(racine, 'dist', path.basename(p)) : p.startsWith('/ancien/') ? path.join(ancien ?? '', path.basename(p)) : path.join(dossier, path.basename(p));
      if (!existsSync(f)) { res.writeHead(404); return res.end(); }
      const taille = statSync(f).size, m = /^bytes=(\d+)-(\d+)?/.exec(req.headers.range ?? ''), a = m ? +m[1] : 0, b = m ? Math.min(taille - 1, m[2] ? +m[2] : taille - 1) : taille - 1;
      res.writeHead(m ? 206 : 200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream', 'content-length': b - a + 1, 'accept-ranges': 'bytes', ...(m ? { 'content-range': `bytes ${a}-${b}/${taille}` } : {}) });
      createReadStream(f, { start: a, end: b }).pipe(res);
    } catch (e) { if (!res.headersSent) res.writeHead(502); res.end(String(e.message)); }
  });
  await new Promise((r) => serveur.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${serveur.address().port}`, fermer: () => new Promise((r) => { serveur.close(r); serveur.closeAllConnections(); }) };
}

/** La même mise en place que dans TITAN : le crédit n'est jamais replié. */
const PAGE = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Fond de carte</title>
<link rel="stylesheet" href="/maplibre/maplibre-gl.css"><style>@font-face{font-family:Archivo;src:url(/archivo.woff2);font-weight:100 900}html,body,#carte{margin:0;height:100%}</style><div id="carte"></div>
<script src="/pmtiles.js"></script><script type="module">
import * as M from '/maplibre/maplibre-gl.mjs';
M.setWorkerUrl?.('/maplibre/maplibre-gl-worker.mjs');
await document.fonts.load('16px Archivo');
const lecteur = new pmtiles.Protocol(); M.addProtocol('pmtiles', lecteur.tile);
window.erreurs = [];
window.ouvrir = (style, centre, zoom) => new Promise((ok) => {
  window.vue?.remove(); window.erreurs.length = 0;
  const c = window.vue = new M.Map({ container: 'carte', style, center: centre, zoom, attributionControl: { compact: false }, fadeDuration: 0, interactive: false });
  c.on('error', (e) => window.erreurs.push(e.error?.message ?? String(e)));
  c.once('idle', () => ok());
});
window.altitude = async (archive, [lon, lat]) => {
  const z = 11, n = 2 ** z, X = (lon + 180) / 360 * n, Y = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
  const t = await new pmtiles.PMTiles(archive).getZxy(z, Math.floor(X), Math.floor(Y)); if (!t) return null;
  const i = await createImageBitmap(new Blob([t.data])), k = new OffscreenCanvas(i.width, i.height).getContext('2d', { willReadFrequently: true }); k.drawImage(i, 0, 0);
  // Le plus haut des 7 × 7 points voisins : une crête tombe rarement au centre d'un point de 26 m.
  const d = k.getImageData(Math.max(0, Math.floor(X % 1 * i.width) - 3), Math.max(0, Math.floor(Y % 1 * i.height) - 3), 7, 7).data; let h = -1e4;
  for (let j = 0; j < d.length; j += 4) h = Math.max(h, d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768);
  return h;
};
window.entete = async (archive) => { const h = await new pmtiles.PMTiles(archive).getHeader(); return [h.minZoom, h.maxZoom]; };
window.pret = true;
</script></html>`;

/** Rend les mesures des lieux de la zone. `images` : un dossier où ranger une vue de chaque lieu, pour les yeux. */
export async function mesurer({ navigateur, dossier, fichiers, zone, ancien = null, images = null, taille = { width: 640, height: 640 } }) {
  const s = await servir({ dossier, ancien: ancien?.base ?? null }), contexte = await navigateur.newContext({ viewport: taille, deviceScaleFactor: 1 });
  try {
    await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort('internetdisconnected'));
    const page = await contexte.newPage(); await page.goto(s.url); await page.waitForFunction(() => window.pret);
    const lieux = [];
    for (const t of TEMOINS.filter((x) => dansZone(ZONES[zone], x.centre))) {
      const vue = async (base, f) => {
        await page.evaluate(([st, c, z]) => window.ouvrir(st, c, z), [style({ base, fichiers: f }), t.centre, t.zoom]);
        return page.screenshot();
      };
      const neuve = await vue(s.url, fichiers);
      if (images) writeFileSync(path.join(images, `${t.id}.png`), neuve);
      const lu = await page.evaluate(async ([archive, sommet]) => {
        const c = window.vue, noms = new Set(), a = document.querySelector('.maplibregl-ctrl-attrib a[href="https://www.openstreetmap.org/copyright"]'), b = a?.getBoundingClientRect();
        for (const couche of ['villes', 'villages', 'lieux-dits', 'noms-lacs', 'noms-rivieres']) for (const f of c.queryRenderedFeatures({ layers: [couche] })) { noms.add(f.properties.name); noms.add(f.properties['name:fr']); }
        return {
          noms: [...noms].filter(Boolean), courbes: c.queryRenderedFeatures({ layers: ['courbes'] }).length, erreurs: [...new Set(window.erreurs)],
          credit: !!b && b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === a && a.textContent === '© OpenStreetMap',
          altitude: sommet ? await window.altitude(archive, sommet.ou) : null,
        };
      }, [`${s.url}/${fichiers.relief}`, t.sommet ?? null]);
      const vieille = ancien ? await vue(`${s.url}/ancien`, ancien.fichiers) : null;
      const change = vieille ? await page.evaluate(async ([x, y]) => {
        const lire = async (b64) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), k = new OffscreenCanvas(i.width, i.height).getContext('2d'); k.drawImage(i, 0, 0); return k.getImageData(0, 0, i.width, i.height).data; };
        const [p, q] = [await lire(x), await lire(y)]; let n = 0;
        for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 48) n++;
        return n / (p.length / 4);
      }, [neuve.toString('base64'), vieille.toString('base64')]) : null;
      lieux.push({ id: t.id, ...lu, change });
    }
    const zooms = {}; for (const [k, f] of Object.entries(fichiers)) zooms[k] = await page.evaluate((u) => window.entete(u), `${s.url}/${f}`);
    return { zone, poids: Object.fromEntries(Object.entries(fichiers).map(([k, f]) => [k, existsSync(path.join(dossier, f)) ? statSync(path.join(dossier, f)).size : ancien.poids[k]])), avant: ancien?.poids ?? null, zooms, lieux };
  } finally { await contexte.close(); await s.fermer(); }
}
