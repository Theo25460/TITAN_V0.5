/* N3 : publier un fond de carte sans jamais casser celui qui sert. Chaque fichier porte sa date et ne change plus ; `carte.json` dit lequel sert.
   Publier, c'est envoyer les fichiers puis `carte.json` en dernier. Revenir en arrière, c'est renvoyer l'ancien `carte.json`. */
import { POLICE } from './polices.mjs';
import { CREDITS, LANGUES, style } from './style.mjs';

/** Un dossier de lettres (0,1 Mo) ne s'efface jamais : il ne change de nom que si la police change. */
const NOTRE = /^(?:(?:fond|courbes|relief)-\d{8,12}\.pmtiles|style-\d{8,12}-(?:app-)?[a-z]{2}\.json)$/;
/** `app` : le dessin de l'application, le même, avec les lettres que MapLibre y demande (polices.mjs). */
export const nomStyle = (version, langue, app = false) => `style-${version}-${app ? 'app-' : ''}${langue}.json`;
const nomsStyles = (m) => [false, ...(m.polices ? [true] : [])].flatMap((app) => LANGUES.map((l) => nomStyle(m.version, l, app)));

/** Null tant que rien n'est réglé : le travail s'arrête là, sans erreur. Un réglage à moitié fait est dit par son nom. */
export function configuration(env = process.env) {
  const noms = ['CARTE_R2_ACCOUNT_ID', 'CARTE_R2_ACCESS_KEY_ID', 'CARTE_R2_SECRET_ACCESS_KEY', 'CARTE_R2_BUCKET', 'CARTE_BASE_URL'], absents = noms.filter((n) => !env[n]?.trim());
  if (absents.length === noms.length) return null;
  if (absents.length) throw new Error(`réglage absent : ${absents.join(', ')}`);
  const base = env.CARTE_BASE_URL.trim().replace(/\/+$/, ''), compartiment = env.CARTE_R2_BUCKET.trim();
  if (/shield|backup/i.test(compartiment)) throw new Error('la carte est publique : jamais dans le compartiment des sauvegardes');
  if (!base.startsWith('https://')) throw new Error('CARTE_BASE_URL doit commencer par https://');
  return { compte: env.CARTE_R2_ACCOUNT_ID.trim(), compartiment, base };
}

const styles = (version, base, app) => Object.fromEntries(LANGUES.map((l) => [l, `${base}/${nomStyle(version, l, app)}`]));
const lettres = (m) => (m.polices ? { polices: m.polices } : {});
const carte = (m) => m && { version: m.version, zone: m.zone, fichiers: m.fichiers, poids: m.poids, ...lettres(m) };

/** `styles` : pour le site. `applications` : pour l'application, absent d'une carte produite sans lettres. */
export const manifeste = ({ version, zone, fichiers, poids, polices = null, avant = null, base }) => ({
  version, zone, fichiers, poids, ...lettres({ polices }), styles: styles(version, base), ...(polices ? { applications: styles(version, base, true) } : {}), credits: CREDITS, precedente: carte(avant),
});

export function retour(actuel, base) {
  if (!actuel?.precedente) throw new Error('aucune carte précédente : rien n’a changé');
  return manifeste({ ...actuel.precedente, avant: actuel, base });
}

/** Ce qui part, dans l'ordre, et ce qui s'efface : seulement nos fichiers que ni cette carte ni la précédente n'utilisent. */
export function plan({ manifeste: m, existants }) {
  const garde = [m, m.precedente].filter(Boolean).flatMap((v) => [...Object.values(v.fichiers), ...nomsStyles(v)]);
  const envoyer = [...Object.values(m.fichiers).filter((f) => !existants.includes(f)), ...nomsStyles(m), 'carte.json'];
  return { envoyer, effacer: existants.filter((f) => NOTRE.test(f) && !garde.includes(f)) };
}

/** En dollars par mois : 0,015 $ par Go au-delà de 10 Go gratuits, sans frais de sortie (tarif Cloudflare R2 relevé par recherche le 26/12/2026). */
export const coutMensuel = (octets) => Math.max(0, octets.reduce((a, b) => a + b, 0) / 1e9 - 10) * .015;

const POUR_TOUJOURS = 'public, max-age=31536000, immutable', UN_MOMENT = 'public, max-age=300';
const envoyerManifeste = (s, m) => s.envoyer('carte.json', JSON.stringify(m), UN_MOMENT);

/** `stockage` : lister, envoyer, envoyerDossier, effacer, enService (le carte.json public), verifier et verifierLettres (lire depuis l'adresse publique). */
export async function publier({ config, rapport: r, stockage: s, contenu, dire = () => {} }) {
  if (r.refus.length) throw new Error(`cette carte n’a pas passé ses contrôles : ${r.refus.join(' ; ')}`);
  if (r.zone === 'france' && /\.r2\.dev$/.test(config.base)) throw new Error('une adresse r2.dev est limitée en débit par Cloudflare : relier un sous-domaine avant de publier la France');
  const avant = await s.enService();
  if (avant?.zone === 'france' && r.zone !== 'france') throw new Error('la carte en service couvre la France : une zone plus petite ne la remplace pas');
  const m = manifeste({ ...r, avant: avant?.version === r.version ? avant.precedente : avant, base: config.base }), { envoyer, effacer } = plan({ manifeste: m, existants: await s.lister() });
  if (m.polices) { await s.envoyerDossier(m.polices, contenu(m.polices), POUR_TOUJOURS); dire(`envoyé : ${m.polices}`); }
  for (const nom of envoyer.slice(0, -1)) {
    const [, app, langue] = /^style-\d{8,12}-(app-)?([a-z]{2})\.json$/.exec(nom) ?? [];
    await s.envoyer(nom, langue ? JSON.stringify(style({ base: config.base, fichiers: m.fichiers, langue, polices: app ? m.polices : null })) : contenu(nom), langue ? UN_MOMENT : POUR_TOUJOURS);
    dire(`envoyé : ${nom}`);
  }
  for (const f of Object.values(m.fichiers)) await s.verifier(f);
  if (m.polices) await s.verifierLettres(`${m.polices}/${POLICE}/0-255.pbf`);
  await envoyerManifeste(s, m); dire(`en service : ${m.version}`);
  for (const nom of effacer) { await s.effacer(nom); dire(`effacé : ${nom}`); }
  return m;
}

export async function revenir({ config, stockage: s }) {
  const m = retour(await s.enService(), config.base);
  for (const f of Object.values(m.fichiers)) await s.verifier(f);
  if (m.polices) await s.verifierLettres(`${m.polices}/${POLICE}/0-255.pbf`);
  await envoyerManifeste(s, m);
  return m.version;
}
