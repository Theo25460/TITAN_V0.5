// N3 : le fond de carte. Ce qui se vérifie sans produire de carte : zones, style, crédit, jugement des contrôles, publication et retour en arrière.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CREDIT, CREDITS, MODES, style, contraste } from '../tools/carte/style.mjs';
import { dansZone, TEMOINS, ZONES } from '../tools/carte/zones.mjs';
import { juger } from '../tools/carte/controles.mjs';
import { dossierPolices, polices } from '../tools/carte/polices.mjs';
import { configuration, coutMensuel, manifeste, plan, publier, retour, revenir } from '../tools/carte/publication.mjs';

const jetons = JSON.parse(readFileSync('design/jetons.json', 'utf8'));
const fichiers = { fond: 'fond-20270104.pmtiles', courbes: 'courbes-20270104.pmtiles', relief: 'relief-20270104.pmtiles' };
const s = style({ base: 'https://carte.example', fichiers });

test('dix lieux témoins, tous en France, avec un nom à lire et au moins trois sommets', () => {
  assert.equal(TEMOINS.length, 10);
  assert.equal(new Set(TEMOINS.map((t) => t.id)).size, 10);
  for (const t of TEMOINS) { assert.ok(dansZone(ZONES.france, t.centre), t.id); assert.ok(t.noms.length, t.id); }
  assert.ok(TEMOINS.filter((t) => t.sommet).length >= 3);
  assert.ok(TEMOINS.some((t) => dansZone(ZONES.annecy, t.centre)), 'la zone d’essai a son témoin');
  assert.ok(TEMOINS.every((t) => dansZone(ZONES.temoins, t.centre)), 'la zone des témoins les réunit tous, pour un essai complet et léger');
  assert.equal(dansZone(ZONES.france, [-3.7, 40.4]), false, 'Madrid est dehors');
  for (const [nom, p] of [['Genève', [6.14, 46.2]], ['Sarrebruck', [7, 49.23]], ['Ajaccio', [8.74, 41.93]], ['Cayenne', [-52.33, 4.93]], ['Mamoudzou', [45.23, -12.78]]]) assert.ok(dansZone(ZONES.france, p), nom);
});

test('le style ne parle qu’à un seul hôte, et jamais aux serveurs publics d’OpenStreetMap', () => {
  const hotes = [...JSON.stringify(s.sources).replaceAll(JSON.stringify(CREDIT).slice(1, -1), '').matchAll(/https?:\/\/([^/"\\]+)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(hotes)], ['carte.example']);
  assert.doesNotMatch(JSON.stringify(s), /tile\.openstreetmap|openstreetmap\.org\/\d/);
  assert.equal(s.glyphs, undefined);
  assert.equal(style({ base: 'https://carte.example', fichiers, polices: 'polices' }).glyphs, 'https://carte.example/polices/{fontstack}/{range}.pbf');
});

test('le crédit OpenStreetMap accompagne la carte, avec son lien ; le relief est crédité dans les mentions', () => {
  assert.equal(s.sources.fond.attribution, CREDIT);
  assert.match(CREDIT, /<a href="https:\/\/www\.openstreetmap\.org\/copyright"[^>]*>© OpenStreetMap<\/a>/);
  assert.match(CREDITS.relief, /Copernicus WorldDEM-30 © DLR e\.V\. 2010-2014 et © Airbus Defence and Space GmbH 2014-2018/);
  assert.ok(readFileSync('tools/carte/relief.py', 'utf8').replace(/"\s*\n\s*"/g, '').includes(CREDITS.relief), 'le même crédit est écrit dans le fichier du relief');
  // La couche « landcover » vient d'ESA WorldCover : l'afficher demanderait un crédit de plus.
  assert.ok(!s.layers.some((l) => l['source-layer'] === 'landcover'));
});

test('chaque couche a une source, un identifiant à elle, et des couleurs tirées de la charte', () => {
  const connues = { fond: ['boundaries', 'buildings', 'landuse', 'places', 'pois', 'roads', 'water'], courbes: ['courbes'] };
  assert.equal(new Set(s.layers.map((l) => l.id)).size, s.layers.length);
  for (const l of s.layers) {
    if (l.type === 'background') continue;
    if (l.type === 'hillshade') { assert.equal(l.source, 'relief'); continue; }
    assert.ok(connues[l.source].includes(l['source-layer']), `${l.id} : ${l.source}/${l['source-layer']}`);
  }
  const autre = structuredClone(jetons); autre.couleurs.fond.sombre = '#FFFFFF';
  assert.notDeepEqual(style({ base: 'https://carte.example', fichiers, jetons: autre }).layers[0].paint, s.layers[0].paint);
});

test('la carte claire et la carte de nuit ont les mêmes couches, chacune avec les couleurs de son mode', () => {
  assert.deepEqual(MODES, ['clair', 'sombre']);
  const jour = style({ base: 'https://carte.example', fichiers, mode: 'clair' });
  assert.deepEqual(jour.layers.map((l) => l.id), s.layers.map((l) => l.id));
  assert.notEqual(jour.layers[0].paint['background-color'], s.layers[0].paint['background-color']);
  assert.throws(() => style({ base: 'https://carte.example', fichiers, mode: 'gris' }), /mode/);
});

for (const mode of MODES) test(`les noms se lisent, carte en mode ${mode} : contraste d’au moins 4,5 sur le sol, l’eau et la forêt`, () => {
  const s = style({ base: 'https://carte.example', fichiers, mode });
  const fond = (id) => { const p = s.layers.find((l) => l.id === id).paint; return p['background-color'] ?? p['fill-color']; };
  for (const l of s.layers.filter((x) => x.type === 'symbol')) for (const sur of ['sol', 'bois', 'eau']) {
    const c = contraste(l.paint['text-color'], fond(sur));
    assert.ok(c >= 4.5, `${l.id} sur ${sur} : ${c.toFixed(2)}`);
  }
});

test('trois langues, avec le nom local quand la traduction manque', () => {
  for (const langue of ['fr', 'en', 'de']) {
    const villes = style({ base: 'https://carte.example', fichiers, langue }).layers.find((l) => l.id === 'villes');
    assert.deepEqual(villes.layout['text-field'], ['coalesce', ['get', `name:${langue}`], ['get', 'name']]);
  }
  assert.throws(() => style({ base: 'https://carte.example', fichiers, langue: 'xx' }), /langue/);
});

const bon = () => ({
  zone: 'france',
  poids: { fond: 6400e6, courbes: 220e6, relief: 1150e6 }, avant: { fond: 6300e6, courbes: 220e6, relief: 1150e6 },
  zooms: { fond: [0, 15], courbes: [11, 12], relief: [8, 11] },
  lieux: TEMOINS.map((t) => ({ id: t.id, noms: [...t.noms], credit: true, courbes: 40, altitude: t.sommet?.altitude ?? null, erreurs: [], change: .02 })),
});

test('un bon fond passe ; chaque défaut est refusé avec son nom', () => {
  assert.deepEqual(juger(bon()), []);
  const cas = [
    [(m) => { m.poids.fond = 3e9; }, /fond : 3000 Mo/],
    [(m) => { m.poids.fond = 7.9e9; }, /fond : 7900 Mo/],
    [(m) => { m.zooms.fond = [0, 14]; }, /fond : zooms 0 à 14/],
    [(m) => { m.lieux[0].noms.pop(); }, new RegExp(`${TEMOINS[0].id} : .* manque`)],
    [(m) => { m.lieux[3].credit = false; }, /crédit OpenStreetMap/],
    [(m) => { m.lieux.find((l) => TEMOINS.find((t) => t.id === l.id).sommet).altitude -= 200; }, /altitude/],
    [(m) => { m.lieux.find((l) => TEMOINS.find((t) => t.id === l.id).sommet).courbes = 0; }, /aucune courbe/],
    [(m) => { m.lieux[5].change = .6; }, /60 % de l’image/],
    [(m) => { m.lieux[2].erreurs.push('404'); }, /404/],
    [(m) => { m.lieux.splice(4, 1); }, new RegExp(`${TEMOINS[4].id} : pas contrôlé`)],
  ];
  for (const [casser, dit] of cas) { const m = bon(); casser(m); const r = juger(m); assert.equal(r.length, 1, `${dit} → ${r.join(' | ')}`); assert.match(r[0], dit); }
});

test('un changement voulu, accepté par une personne, ne passe que sur les comparaisons', () => {
  const m = bon(); m.lieux[5].change = .6; m.poids.fond = 7.9e9;
  assert.equal(juger(m).length, 2);
  assert.deepEqual(juger({ ...m, accepte: true }), []);
  m.lieux[5].credit = false;
  assert.match(juger({ ...m, accepte: true }).join(), /crédit/);
});

test('la première carte n’a rien à comparer, et la zone d’essai a ses propres limites', () => {
  const m = bon(); m.avant = null; for (const l of m.lieux) l.change = null;
  assert.deepEqual(juger(m), []);
  const essai = { ...bon(), zone: 'annecy', avant: null, poids: { fond: 9.7e6, courbes: .19e6, relief: 1.7e6 }, lieux: bon().lieux.filter((l) => l.id === 'annecy') };
  assert.deepEqual(juger(essai), []);
});

const config = { compte: 'abc', compartiment: 'titan-carte', base: 'https://carte.example' };
const poids = { fond: 6.4e9, courbes: .22e9, relief: 1.15e9 };
const ancien = { version: '20261004', fichiers: { fond: 'fond-20261004.pmtiles', courbes: 'courbes-20261004.pmtiles', relief: 'relief-20261004.pmtiles' }, poids, zone: 'france' };

test('sans configuration, rien ne part ; le compartiment des sauvegardes est refusé', () => {
  assert.equal(configuration({}), null);
  const env = { CARTE_R2_ACCOUNT_ID: 'abc', CARTE_R2_ACCESS_KEY_ID: 'k', CARTE_R2_SECRET_ACCESS_KEY: 's', CARTE_R2_BUCKET: 'titan-carte', CARTE_BASE_URL: 'https://carte.example/' };
  assert.deepEqual(configuration(env), config);
  assert.throws(() => configuration({ ...env, CARTE_R2_BUCKET: 'titan-shield-backups' }), /sauvegardes/);
  assert.throws(() => configuration({ ...env, CARTE_BASE_URL: 'http://carte.example' }), /https/);
  assert.throws(() => configuration({ ...env, CARTE_R2_SECRET_ACCESS_KEY: '' }), /CARTE_R2_SECRET_ACCESS_KEY/);
});

test('le manifeste part en dernier, la carte précédente reste, et seules les plus vieilles s’effacent', () => {
  const neuf = manifeste({ version: '20270104', fichiers, poids, zone: 'france', avant: ancien, base: config.base });
  assert.deepEqual(neuf.precedente, ancien);
  assert.deepEqual(neuf.credits, CREDITS);
  assert.deepEqual(Object.keys(neuf.styles), ['fr', 'en', 'de']);
  const existants = [...Object.values(ancien.fichiers), 'fond-20260706.pmtiles', 'style-20260706-fr.json', 'carte.json', 'photo.jpg'];
  const p = plan({ manifeste: neuf, existants });
  assert.equal(p.envoyer.at(-1), 'carte.json');
  assert.ok(p.envoyer.includes('fond-20270104.pmtiles') && p.envoyer.includes('style-20270104-fr.json'));
  assert.deepEqual(p.effacer.sort(), ['fond-20260706.pmtiles', 'style-20260706-fr.json'], 'ni la carte d’avant, ni un fichier inconnu');
  // Un relief gardé d'une carte à l'autre ne repart pas et ne s'efface pas.
  const garde = plan({ manifeste: manifeste({ version: '20270104', fichiers: { ...fichiers, relief: ancien.fichiers.relief, courbes: ancien.fichiers.courbes }, poids, zone: 'france', avant: ancien, base: config.base }), existants });
  assert.ok(!garde.envoyer.some((n) => /relief|courbes/.test(n)));
});

test('revenir en arrière : la carte d’avant reprend sa place, sans rien renvoyer d’autre', () => {
  const neuf = manifeste({ version: '20270104', fichiers, poids, zone: 'france', avant: ancien, base: config.base }), avant = retour(neuf, config.base);
  assert.equal(avant.version, ancien.version);
  assert.deepEqual(avant.fichiers, ancien.fichiers);
  assert.equal(avant.styles.fr, 'https://carte.example/style-20261004-fr.json');
  assert.equal(avant.precedente.version, '20270104', 'et on peut y revenir aussi');
  assert.throws(() => retour({ ...neuf, precedente: null }, config.base), /aucune carte précédente/);
});

/** Un stockage de papier : il note l'ordre des gestes. */
function stockage({ existants = [], enService = null, lisible = true } = {}) {
  const gestes = [];
  return { gestes, lister: async () => existants, envoyer: async (nom, contenu, cache) => { gestes.push(['envoyer', nom, cache]); if (nom === 'carte.json') enService = JSON.parse(contenu); }, effacer: async (nom) => { gestes.push(['effacer', nom]); },
    enService: async () => enService, envoyerDossier: async (nom) => { gestes.push(['envoyer', nom]); }, verifierLettres: async (nom) => { gestes.push(['verifier', nom]); }, verifier: async (nom) => { gestes.push(['verifier', nom]); if (!lisible) throw new Error(`${nom} : illisible depuis le site`); } };
}
const rapport = { version: '20270104', zone: 'france', fichiers, poids, refus: [] };

test('publier : les fichiers, la vérification depuis l’adresse publique, puis seulement le changement de carte', async () => {
  const s = stockage({ existants: [...Object.values(ancien.fichiers), 'fond-20260706.pmtiles', 'carte.json'], enService: ancien });
  await publier({ config, rapport, stockage: s, contenu: (n) => n });
  const noms = s.gestes.map(([g, n]) => `${g} ${n}`), i = (n) => noms.indexOf(n);
  assert.ok(i('envoyer fond-20270104.pmtiles') < i('verifier fond-20270104.pmtiles') && i('verifier fond-20270104.pmtiles') < i('envoyer carte.json') && i('envoyer carte.json') < i('effacer fond-20260706.pmtiles'));
  assert.match(s.gestes.find(([g, n]) => g === 'envoyer' && n.startsWith('fond'))[2], /immutable/);
  assert.match(s.gestes.find(([g, n]) => g === 'envoyer' && n === 'carte.json')[2], /max-age=300/);
  assert.equal((await s.enService()).precedente.version, '20261004');
});

test('publier s’arrête avant le changement si un fichier ne se lit pas, et refuse une carte qui n’a pas passé ses contrôles', async () => {
  const s = stockage({ enService: ancien, lisible: false });
  await assert.rejects(publier({ config, rapport, stockage: s, contenu: (n) => n }), /illisible/);
  assert.ok(!s.gestes.some(([, n]) => n === 'carte.json')); assert.equal((await s.enService()).version, '20261004');
  const t = stockage();
  await assert.rejects(publier({ config, rapport: { ...rapport, refus: ['paris : « Paris » manque'] }, stockage: t, contenu: (n) => n }), /contrôles/);
  await assert.rejects(publier({ config, rapport: { ...rapport, zone: 'temoins' }, stockage: stockage({ enService: ancien }), contenu: (n) => n }), /plus petite/);
  assert.deepEqual(t.gestes, []);
});

test('une adresse r2.dev sert à essayer, jamais à la vraie carte : Cloudflare en limite le débit', async () => {
  const essai = { ...config, base: 'https://pub-1.r2.dev' }, s = stockage();
  await assert.rejects(publier({ config: essai, rapport, stockage: s, contenu: (n) => n }), /r2\.dev/);
  assert.deepEqual(s.gestes, []);
  await publier({ config: essai, rapport: { ...rapport, zone: 'temoins' }, stockage: s, contenu: (n) => n });
  assert.equal((await s.enService()).zone, 'temoins');
});

test('revenir : un seul fichier change', async () => {
  const s = stockage({ enService: manifeste({ version: '20270104', fichiers, poids, zone: 'france', avant: ancien, base: config.base }) });
  assert.equal(await revenir({ config, stockage: s }), '20261004');
  assert.deepEqual(s.gestes.map(([g, n]) => `${g} ${n}`), ['verifier fond-20261004.pmtiles', 'verifier courbes-20261004.pmtiles', 'verifier relief-20261004.pmtiles', 'envoyer carte.json']);
});

test('le coût annoncé : le stockage au-delà de 10 Go, avec deux cartes gardées', () => {
  assert.equal(coutMensuel([7.77e9]), 0);
  assert.equal(coutMensuel([7.77e9, 7.77e9]).toFixed(2), '0.08');
});

test('le travail GitHub : rien n’est envoyé depuis une demande de fusion ni sans configuration', () => {
  const y = readFileSync('.github/workflows/carte.yml', 'utf8');
  const essai = y.slice(y.indexOf('\n  essai:'), y.indexOf('\n  produire:'));
  assert.ok(essai.length > 200 && !/secrets\./.test(essai), 'l’essai ne voit aucun secret');
  assert.match(y, /produire:[\s\S]*?if: \$\{\{ github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main' \}\}/);
  assert.match(y, /cron: "\d+ \d+ \d+ 1,4,7,10 \*"/);
  assert.match(y, /permissions:\n  contents: read\n/);
});

/* ---------- Les lettres de l'application (N4) ---------- */
/** Relire une tranche comme MapLibre la relit. */
function relire(b) {
  const lireTout = (x) => { const out = []; let p = 0; const n = () => { let v = 0, k = 1, o; do { o = x[p++]; v += (o & 127) * k; k *= 128; } while (o > 127); return v; }; while (p < x.length) { const t = n(), c = t >> 3; if ((t & 7) === 2) { const l = n(); out.push([c, x.subarray(p, p + l)]); p += l; } else out.push([c, n()]); } return out; };
  const pile = lireTout(lireTout(b)[0][1]), signe = (v) => (v & 1 ? -(v + 1) / 2 : v / 2);
  return { nom: pile[0][1].toString(), tranche: pile[1][1].toString(), lettres: new Map(pile.filter(([c]) => c === 3).map(([, g]) => { const o = Object.fromEntries(lireTout(g)); return [o[1], { image: o[2] ?? null, width: o[3], height: o[4], left: signe(o[5]), top: signe(o[6]), advance: o[7] }]; })) };
}
test('les lettres de l’application : chaque tranche existe, chaque lettre a la taille que MapLibre attend', () => {
  const t = polices(); assert.equal(t.length, 256); assert.deepEqual([t[0][0], t[255][0]], ['Archivo/0-255.pbf', 'Archivo/65280-65535.pbf']);
  const latin = relire(t[0][1]); assert.equal(latin.nom, 'Archivo'); assert.equal(latin.tranche, '0-255');
  for (const [n, contenu] of t) { const r = relire(contenu); assert.equal(`Archivo/${r.tranche}.pbf`, n); for (const l of r.lettres.values()) assert.equal(l.image?.length ?? 0, l.width ? (l.width + 6) * (l.height + 6) : 0); }
  for (const c of 'AÀÂÉÈÊÎÔÛÇéèêëïôùûçñöüäßŒœ’–0123456789·,.()-▲') assert.ok(relire(t[c.codePointAt(0) >> 8][1]).lettres.has(c.codePointAt(0)), c);
  // La hauteur d'une majuscule, sa ligne de base et l'espace : une police mal lue se verrait ici.
  const H = latin.lettres.get(72), p = latin.lettres.get(112), espace = latin.lettres.get(32);
  assert.ok(H.height >= 16 && H.height <= 18); assert.ok(p.top - p.height < H.top - H.height, 'le p descend sous la ligne'); assert.equal(espace.width, 0); assert.ok(espace.advance >= 4 && espace.advance <= 8);
  // Au milieu de la barre du H on est dedans, au coin de l'image on est dehors.
  const large = H.width + 6; assert.ok(H.image[Math.round((H.height + 6) / 2) * large + 5] > 191); assert.ok(H.image[0] < 191);
});
test('le site et l’application reçoivent le même dessin ; seul celui de l’application nomme les lettres', async () => {
  const s = stockage(), p = dossierPolices(); assert.match(p, /^polices-[0-9a-f]{8}$/);
  await publier({ config, rapport: { ...rapport, polices: p }, stockage: s, contenu: (n) => n });
  const m = await s.enService(), noms = s.gestes.map(([g, n]) => `${g} ${n}`);
  assert.equal(m.applications.de, 'https://carte.example/style-20270104-app-de.json'); assert.equal(m.polices, p);
  assert.ok(noms.indexOf(`envoyer ${p}`) >= 0 && noms.indexOf(`verifier ${p}/Archivo/0-255.pbf`) < noms.indexOf('envoyer carte.json') && noms.includes('envoyer style-20270104-app-fr.json'));
  // F39 : la carte de jour a ses propres fichiers. L'ancien nom reste celui de la nuit : une application installée avant ne connaît que lui.
  assert.equal(m.clairs.en, 'https://carte.example/style-20270104-clair-en.json'); assert.equal(m.applicationsClaires.fr, 'https://carte.example/style-20270104-clair-app-fr.json');
  assert.equal(m.styles.en, 'https://carte.example/style-20270104-en.json');
  assert.equal(noms.filter((n) => /^envoyer style-20270104-/.test(n)).length, 12, 'trois langues, le site et l’application, le jour et la nuit');
  assert.equal(retour(manifeste({ ...rapport, clair: true, avant: ancien, base: config.base }), config.base).clairs, undefined, 'la carte d’avant n’a pas de dessin de jour : elle n’en promet pas');
  assert.deepEqual(plan({ manifeste: m, existants: ['style-20260706-clair-app-fr.json', 'style-20270104-clair-fr.json'] }).effacer, ['style-20260706-clair-app-fr.json']);
  const site = style({ base: config.base, fichiers }), { glyphs, ...app } = style({ base: config.base, fichiers, polices: p });
  assert.deepEqual(app, site); assert.equal(glyphs, `https://carte.example/${p}/{fontstack}/{range}.pbf`);
  // Revenir à une carte sans lettres : l'application n'a plus de fond, elle garde le tracé. Un dossier de lettres ne s'efface jamais.
  assert.equal(retour(manifeste({ ...rapport, polices: p, avant: ancien, base: config.base }), config.base).applications, undefined);
  assert.equal(retour(manifeste({ ...rapport, avant: { ...ancien, polices: p }, base: config.base }), config.base).applications.fr, 'https://carte.example/style-20261004-app-fr.json');
  assert.deepEqual(plan({ manifeste: m, existants: [`${p}/Archivo/0-255.pbf`, 'polices-00000000/Archivo/0-255.pbf', 'style-20260706-app-fr.json'] }).effacer, ['style-20260706-app-fr.json']);
});
