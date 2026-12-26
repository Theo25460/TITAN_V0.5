/* N3 : la chaîne du fond de carte. Mode d'emploi : docs/CARTE.md.

     node tools/carte/carte.mjs produire  --zone annecy --sortie .carte [--garder-relief] [--source URL]
     node tools/carte/carte.mjs controler --sortie .carte [--accepter-changement]
     node tools/carte/carte.mjs publier   --sortie .carte
     node tools/carte/carte.mjs revenir

   Rien ne part sans les cinq réglages CARTE_… ; sans eux, `publier` le dit et s'arrête, sans erreur. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { juger, mesurer } from './controles.mjs';
import { ecrirePolices } from './polices.mjs';
import { configuration, coutMensuel, publier, revenir } from './publication.mjs';
import { ZONES, ZOOMS } from './zones.mjs';

const ICI = import.meta.dirname, SITE = 'https://titan-app.fr';
/** La construction du jour de Protomaps ; à défaut, son miroir officiel, plus ancien. Aucun de ces deux hôtes ne sert jamais la carte aux utilisateurs. */
const DU_JOUR = 'https://build.protomaps.com', MIROIR = ['--bucket=https://s3.us-west-2.amazonaws.com', 'us-west-2.opendata.source.coop/protomaps/openstreetmap/v4.pmtiles'];
const { values: o, positionals: [ordre] } = parseArgs({ allowPositionals: true, options: { zone: { type: 'string' }, sortie: { type: 'string', default: '.carte' }, source: { type: 'string' }, 'garder-relief': { type: 'boolean' }, 'accepter-changement': { type: 'boolean' } } });
const dire = (t) => console.log(t), dans = (...n) => path.join(o.sortie, ...n);

function lancer(outil, args, env = process.env, muet = false) {
  const r = spawnSync(outil, args, { env, stdio: ['ignore', muet ? 'pipe' : 'inherit', 'inherit'], encoding: 'utf8', maxBuffer: 64e6 });
  if (r.error) throw new Error(`${outil} : ${r.error.code === 'ENOENT' ? 'outil introuvable (docs/CARTE.md, « Outils »)' : r.error.message}`);
  if (r.status) throw new Error(`${outil} ${args[0]} a échoué (code ${r.status})`);
  return r.stdout;
}

async function source() {
  if (o.source) return [o.source];
  for (let j = 0; j < 7; j++) {
    const url = `${DU_JOUR}/${new Date(Date.now() - j * 864e5).toISOString().slice(0, 10).replaceAll('-', '')}.pmtiles`;
    const r = await fetch(url, { headers: { range: 'bytes=0-6' }, signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (r?.status === 206 && (await r.text()) === 'PMTiles') return [url];
  }
  dire('::warning::construction du jour injoignable : le miroir est utilisé, ses données OpenStreetMap ont plusieurs mois');
  return MIROIR;
}

/** Le carte.json public, ou null s'il n'y en a pas encore. Une adresse en panne n'est pas « pas de carte ». */
async function enService(base) {
  const r = await fetch(`${base}/carte.json`, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${base}/carte.json répond ${r.status}`);
  return r.json();
}

function r2(c) {
  const env = { ...process.env, AWS_ACCESS_KEY_ID: process.env.CARTE_R2_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY: process.env.CARTE_R2_SECRET_ACCESS_KEY, AWS_DEFAULT_REGION: 'auto', AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required', AWS_RESPONSE_CHECKSUM_VALIDATION: 'when_required' };
  const aws = (args, muet) => lancer('aws', ['--endpoint-url', `https://${c.compte}.r2.cloudflarestorage.com`, ...args], env, muet);
  return {
    enService: () => enService(c.base),
    lister: async () => { const t = aws(['s3api', 'list-objects-v2', '--bucket', c.compartiment, '--query', 'Contents[].Key', '--output', 'json'], true).trim(); return t ? JSON.parse(t) ?? [] : []; },
    envoyer: async (nom, contenu, cache) => {
      const f = nom.endsWith('.json') ? dans(nom) : contenu; if (f !== contenu) { mkdirSync(o.sortie, { recursive: true }); writeFileSync(f, contenu); }
      aws(['s3', 'cp', '--only-show-errors', f, `s3://${c.compartiment}/${nom}`, '--cache-control', cache, '--content-type', nom.endsWith('.json') ? 'application/json' : 'application/vnd.pmtiles']);
    },
    envoyerDossier: async (nom, dossier, cache) => { aws(['s3', 'cp', '--recursive', '--only-show-errors', dossier, `s3://${c.compartiment}/${nom}`, '--cache-control', cache, '--content-type', 'application/x-protobuf']); },
    verifierLettres: async (nom) => {
      const r = await fetch(`${c.base}/${nom}`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok || !(await r.arrayBuffer()).byteLength) throw new Error(`${nom} : l’adresse publique répond ${r.status}, la carte en service n’a pas changé`);
    },
    effacer: async (nom) => { aws(['s3', 'rm', '--only-show-errors', `s3://${c.compartiment}/${nom}`]); },
    verifier: async (nom) => {
      const r = await fetch(`${c.base}/${nom}`, { headers: { range: 'bytes=0-6', origin: SITE }, signal: AbortSignal.timeout(20000) });
      if (r.status !== 206) throw new Error(`${nom} : l’adresse publique répond ${r.status} au lieu de 206, la carte en service n’a pas changé`);
      if ((await r.text()) !== 'PMTiles') throw new Error(`${nom} : contenu inattendu à l’adresse publique`);
      if (!['*', SITE].includes(r.headers.get('access-control-allow-origin'))) throw new Error(`${nom} : ${SITE} n’a pas le droit de lire ce fichier (règle CORS, docs/CARTE.md)`);
    },
  };
}

const ORDRES = {
  async produire() {
    const zone = o.zone; if (!ZONES[zone]) throw new Error(`--zone : ${Object.keys(ZONES).join(', ')}`);
    mkdirSync(o.sortie, { recursive: true }); writeFileSync(dans('zone.geojson'), JSON.stringify(ZONES[zone]));
    const version = new Date().toISOString().replace(/\D/g, '').slice(0, 12), fichiers = { fond: `fond-${version}.pmtiles`, courbes: `courbes-${version}.pmtiles`, relief: `relief-${version}.pmtiles` };
    const c = configuration(), avant = o['garder-relief'] && c ? await enService(c.base) : null;
    const [origine, ...reste] = await source(); dire(`source : ${reste[0] ?? origine}`);
    lancer(process.env.PMTILES || 'pmtiles', ['extract', origine, ...reste, dans(fichiers.fond), `--region=${dans('zone.geojson')}`, `--maxzoom=${ZOOMS.fond[1]}`, '--quiet']);
    if (avant?.zone === zone) { fichiers.courbes = avant.fichiers.courbes; fichiers.relief = avant.fichiers.relief; dire(`relief et courbes gardés : ${fichiers.relief}`); }
    else lancer(process.env.PYTHON || 'python3', ['-I', path.join(ICI, 'relief.py'), '--zone', dans('zone.geojson'), '--sortie', o.sortie, '--version', version]);
    const polices = ecrirePolices(o.sortie);
    writeFileSync(dans('produit.json'), JSON.stringify({ version, zone, fichiers, polices }));
    dire(`produit : ${version}, zone ${zone}`);
  },
  async controler() {
    const p = JSON.parse(readFileSync(dans('produit.json'), 'utf8')), c = configuration(), carte = c ? await enService(c.base) : null;
    // Deux zones différentes ne se comparent pas.
    const ancien = carte?.zone === p.zone ? { base: c.base, fichiers: carte.fichiers, poids: carte.poids } : null;
    const { chromium } = await import('playwright'), images = dans('vues'); mkdirSync(images, { recursive: true });
    const navigateur = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
      const m = await mesurer({ navigateur, dossier: o.sortie, fichiers: p.fichiers, zone: p.zone, ancien, images }), refus = juger({ ...m, accepte: o['accepter-changement'] === true });
      writeFileSync(dans('rapport.json'), JSON.stringify({ ...p, poids: m.poids, refus, lieux: m.lieux }, null, 1));
      for (const l of m.lieux) dire(`${l.id} : ${l.courbes} courbes, ${l.altitude === null ? 'sans sommet' : `sommet lu à ${Math.round(l.altitude)} m`}, crédit ${l.credit ? 'visible' : 'ABSENT'}${l.change === null ? '' : `, ${Math.round(l.change * 100)} % de l’image a changé`}`);
      const cout = coutMensuel([...Object.values(m.poids), ...Object.entries(ancien?.fichiers ?? {}).filter(([k, f]) => p.fichiers[k] !== f).map(([k]) => ancien.poids[k])]);
      dire(`poids : ${Object.entries(m.poids).map(([k, v]) => `${k} ${(v / 1e6).toFixed(1)} Mo`).join(', ')} ; stockage estimé à ${cout.toFixed(2)} $ par mois`);
      for (const r of refus) dire(`::error::${r}`);
      if (refus.length) process.exitCode = 1; else dire('contrôles : tout est bon');
    } finally { await navigateur.close(); }
  },
  async publier() {
    const config = configuration(); if (!config) return dire('::notice::aucun réglage CARTE_… : rien n’est envoyé');
    await publier({ config, rapport: JSON.parse(readFileSync(dans('rapport.json'), 'utf8')), stockage: r2(config), contenu: dans, dire });
  },
  async revenir() {
    const config = configuration(); if (!config) return dire('::notice::aucun réglage CARTE_… : rien à changer');
    dire(`en service : ${await revenir({ config, stockage: r2(config) })}`);
  },
};
if (!ORDRES[ordre]) { console.error(`ordre attendu : ${Object.keys(ORDRES).join(', ')}`); process.exit(2); }
try { await ORDRES[ordre](); } catch (e) { console.error(`::error::${e.message}`); process.exit(1); }
