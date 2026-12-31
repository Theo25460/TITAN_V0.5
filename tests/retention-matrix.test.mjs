// Q-002 / LEG31: what is published must be what the code runs. The durations in the migration are the source;
// the matrix, the privacy policy and the deletion page are compared with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const migration = read('supabase/migrations/20261020030000_retention_purge.sql');
const insert = migration.slice(migration.indexOf('insert into private.titan_retention_rules'), migration.indexOf('on conflict (id) do update'));
const rules = [...insert.matchAll(/\('([a-z_]+)',\s*'([^']+)',\s*'([^']+)',\s*interval '(\d+) (months|days)'/g)]
  .map((m) => ({ id: m[1], relation: m[2], keep: Number(m[4]), unit: m[5] }));
const french = (r) => `${r.keep} ${r.unit === 'months' ? 'mois' : 'jours'}`;
const canon = (t) => t.replace(/ /g, ' ');

test('the migration declares the rules the matrix is about', () => {
  assert.equal(rules.length, 18, 'eighteen rules');
  assert.equal(new Set(rules.map((r) => r.id)).size, rules.length, 'unique ids');
});

test('every rule appears in docs/DATA_RETENTION.md with the same duration', () => {
  const doc = canon(read('docs/DATA_RETENTION.md'));
  for (const rule of rules) {
    const row = doc.split('\n').find((line) => line.startsWith(`| \`${rule.id}\``));
    assert.ok(row, `rule ${rule.id} missing from the matrix`);
    const cells = row.split('|').map((c) => c.trim());
    assert.ok(cells[3] === french(rule) || cells[3].startsWith(`${french(rule)} après`) || cells[3].startsWith(`${french(rule)} (`), `duration cell of ${rule.id}: expected ${french(rule)}, found "${cells[3]}"`);
  }
});

// The rules added since, by whichever migration: one that is not in the matrix would delete data nobody was told about.
test('every rule added by a later migration is in the matrix too, with its duration', () => {
  const doc = canon(read('docs/DATA_RETENTION.md')).split('\n'), added = new Map();
  for (const file of readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter((f) => f > '20261020030000_z').sort()) {
    for (const [block] of read(`supabase/migrations/${file}`).matchAll(/insert into private\.titan_retention_rules[\s\S]*?;/g))
      for (const m of block.matchAll(/\('([a-z_]+)',\s*'([^']+)',\s*'([^']+)',\s*interval '(\d+) (months|days|hours)'/g)) added.set(m[1], `${m[4]} ${{ months: 'mois', days: 'jours', hours: 'heures' }[m[5]]}`);
  }
  assert.ok(added.size >= 9, `the later rules are read: ${[...added.keys()]}`);
  for (const [id, keep] of added) {
    const cell = doc.find((line) => line.startsWith(`| \`${id}\``))?.split('|')[3].trim();
    assert.ok(cell === keep || cell?.startsWith(`${keep} `), `${id}: expected ${keep} in the matrix, found ${cell}`);
  }
});

test('the privacy policy and the deletion page state the executed durations and nothing longer', () => {
  const privacy = canon(read('legal_privacy.html')), page = canon(read('supprimer-mon-compte.html'));
  const has = (text, d) => new RegExp(`(^|[^0-9])${d.replace(' ', '[  ]')}`).test(text);
  for (const text of ['6 mois', '13 mois', '12 mois', '24 mois', '3 mois']) assert.ok(has(privacy, text), `privacy policy states ${text}`);
  for (const text of ['13 mois', '24 mois', '12 mois']) assert.ok(has(page, text), `deletion page states ${text}`);
  const kept = new Set(rules.map((r) => french(r)));
  // The marker of an erased account (v2-12) is purged by its own migration: its duration is read there, and compared with the six pages below.
  kept.add(`${read('supabase/migrations/20261226060200_shield_guard.sql').match(/titan_shield_erasures where deleted_at < now\(\) - interval '(\d+) days'/)[1]} jours`);
  // The encrypted backup copies: the storage rule erases them, and its figure is compared with the six pages below.
  kept.add(`${read('docs/TITAN_SHIELD.md').match(/\| `backups\/` \| \*Delete uploaded objects after\* \*\*(\d+) days/)[1]} jours`);
  // This is a local GA4 confirmation window, not a server retention rule. Only exempt this exact sentence.
  const marker = 'Un repère de création de compte reste dans ce navigateur pour reconnaître la confirmation pendant 24 heures au maximum.';
  assert.ok(privacy.includes(marker));
  assert.match(read('js/ga4-consent.js'), /age < 86400000/);
  // R10: the page or invitation asked for before signing up waits on the device, not on the server. Same rule: this exact text, and the code's figure.
  const suite = 'la page ou l’invitation ouverte avant de créer ton compte (7 jours au plus, effacée quand elle a servi)';
  assert.ok(privacy.includes(suite));
  assert.match(read('js/app/invitation.js'), /DUREE = 7 \* 86400000;/);
  // R7: the age groups declared at sign-up are ages, not durations. Same rule: these exact texts, and the figures of the code.
  const { age } = JSON.parse(read('tools/content/etat-commercial.json'));
  const ages = [`13 ou 14 ans, ou ${age.suivi} ans ou plus`, `n’a pas déclaré ${age.suivi} ans ou plus`, `Avant ${age.suivi} ans, demande l’accord d’un parent.`,
    // F41: the track shown to friends, for the older age group only, checked by the server.
    `réservé aux comptes qui déclarent ${age.suivi} ans ou plus`, `Il n’est plus montré si tu déclares avoir ${age.minimum} ou ${age.suivi - 1} ans`];
  for (const texte of ages) assert.ok(privacy.includes(texte), texte);
  assert.match(read('js/core/accords.js'), new RegExp(`AGE_MIN = ${age.minimum}, AGE_PUBLICITE = ${age.publicite}, AGE_SUIVI = ${age.suivi}\\b`));
  assert.match(read('supabase/migrations/20270105360100_friend_traces.sql'), new RegExp(`'age_band' = '${age.suivi}\\+'`));
  const durees = [marker, suite, ...ages].reduce((t, s) => t.replaceAll(s, ""), privacy);
  for (const found of new Set([...(durees + page).matchAll(/(\d+) (mois|jours|ans?|heures?|semaines?)/g)].map((m) => m[0]))) {
    // "30 jours" (unconfirmed sign-ups), "3 ans" (inactive accounts), "72 heures" (breach notification), "13 ans" (minimum age) and "un mois" (answer time) belong to older rules and to the rights procedure
    assert.ok(kept.has(found) || ['30 jours', '1 mois', '3 ans', '72 heures', '13 ans'].includes(found), `a published duration is not executed by a rule: ${found}`);
  }
});

test('the deletion page is public, indexable, linked and in the sitemap', () => {
  const page = read('supprimer-mon-compte.html');
  assert.match(page, /<link rel="canonical" href="https:\/\/titan-app\.fr\/supprimer-mon-compte">/);
  assert.match(page, /<meta name="robots" content="index, follow/);
  assert.match(page, /Profil/);
  assert.match(page, /SUPPRIMER/);
  assert.match(page, /mailto:titanteam\.app@gmail\.com/);
  assert.match(page, /ne résilie pas l’abonnement/, 'warns that deleting the account does not cancel TITAN+');
  assert.match(read('sitemap.xml'), /https:\/\/titan-app\.fr\/supprimer-mon-compte</);
  assert.match(read('legal_hub.html'), /href="\/supprimer-mon-compte"/);
  assert.match(read('legal_privacy.html'), /href="\/supprimer-mon-compte"/);
  assert.match(read('netlify.toml'), /from = "\/supprimer-mon-compte"\nto = "\/supprimer-mon-compte\.html"/);
});

test("le repère d'un compte supprimé : la durée du code est celle que disent les deux pages légales, dans les trois langues", () => {
  const sql = read("supabase/migrations/20261226060200_shield_guard.sql");
  const durees = [...sql.matchAll(/delete from private\.titan_shield_erasures where deleted_at < [\w.]*now\(\) - interval '(\d+) days'/g)].map((m) => m[1]);
  assert.equal(durees.length, 2, "effacé à chaque suppression de compte, et chaque nuit");
  assert.equal(new Set(durees).size, 1, "une seule durée");
  const pages = {
    "legal_privacy.html": [/Repère d’un compte supprimé/, "jours"], "supprimer-mon-compte.html": [/Repère du compte supprimé/, "jours"],
    "en/privacy.html": [/Marker of a deleted account/, "days"], "en/delete-account.html": [/Marker of the deleted account/, "days"],
    "de/datenschutz.html": [/Merkzeichen eines gelöschten Kontos/, "Tage"], "de/konto-loeschen.html": [/Merkzeichen des gelöschten Kontos/, "Tage"],
  };
  for (const [page, [nom, unite]] of Object.entries(pages)) {
    const ligne = read(page).replace(/&shy;|<wbr>/g, "").replace(/&nbsp;|[\u00a0\u202f]/g, " ").split("</tr>").find((l) => nom.test(l));
    assert.ok(ligne, `${page} : la ligne manque`);
    assert.match(ligne, new RegExp(`\\b${durees[0]} ${unite}\\b`), `${page} : la durée du code`);
  }
  assert.match(read("docs/DATA_RETENTION.md"), new RegExp(`titan_shield_erasures\` garde ${durees[0]} jours`));
});

test("les copies de sauvegarde : qui les fait, où elles sont, sans la clé, et combien de temps, dans les six pages", () => {
  const guide = read("docs/TITAN_SHIELD.md"), [, jours] = guide.match(/\| `backups\/` \| \*Delete uploaded objects after\* \*\*(\d+) days\*\* \|/);
  assert.match(read("tools/shield/shield.mjs"), new RegExp(`planRetention\\(objects, \\{ now = Date\\.now\\(\\), days = ${jours - 1},`), "TITAN les retire la veille du jour où Cloudflare les efface");
  assert.match(read("tools/shield/backup.sh"), /\.eu\.r2\.cloudflarestorage\.com/, "rangées dans l'Union européenne");
  assert.doesNotMatch(read(".github/workflows/shield-backup.yml") + read(".github/workflows/shield-restore-drill.yml"), /upload-artifact/, "GitHub ne garde pas la copie");
  const texte = (page) => read(page).replace(/&shy;|<wbr>/g, "").replace(/&nbsp;|[\u00a0\u202f]/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const dit = {
    "legal_privacy.html": ["GitHub (États-Unis)", "Cloudflare (sauvegardes)", "dans l’Union européenne", "n’a pas la clé", `Environ ${jours} jours`, `les sauvegardes chiffrées déjà faites expirent en ${jours} jours environ`],
    "en/privacy.html": ["GitHub (United States)", "Cloudflare (backups)", "in the European Union", "does not have the key", `About ${jours} days`, `encrypted backups already made expire after about ${jours} days`],
    "de/datenschutz.html": ["GitHub (USA)", "Cloudflare (Sicherungen)", "in der Europäischen Union", "hat den Schlüssel nicht", `Etwa ${jours} Tage`, `bereits erstellte verschlüsselte Sicherungen laufen nach etwa ${jours} Tagen ab`],
    "supprimer-mon-compte.html": ["dans l’Union européenne", `après environ ${jours} jours`],
    "en/delete-account.html": ["in the European Union", `after about ${jours} days`],
    "de/konto-loeschen.html": ["in der Europäischen Union", `nach etwa ${jours} Tagen`],
  };
  for (const [page, mots] of Object.entries(dit)) for (const mot of mots) assert.ok(texte(page).includes(mot), `${page} ne dit pas « ${mot} »`);
});

test("ce qui reste à un groupe, un parrainage ou un tirage après une suppression : détaché du compte dans le code, et dit dans les six pages", () => {
  const clubs = ["20261030090000_clubs", "20261130104400_club_season", "20261130104600_club_agenda"].map((f) => read(`supabase/migrations/${f}.sql`));
  for (const sql of clubs) assert.match(sql, /\bcreated_by uuid references auth\.users\(id\) on delete set null/, "le texte reste, le lien vers son auteur part");
  assert.match(read("supabase/migrations/20261030110000_factions_pantheon_trophies.sql"), /\bawarded_by uuid references auth\.users\(id\) on delete set null/);
  const contraintes = read("tools/db/baseline/02-constraints.sql");
  for (const colonne of ["referrals_referrer_user_id", "referrals_referred_user_id", "contest_draws_winner_user_id"]) {
    assert.match(contraintes, new RegExp(`${colonne}_fkey FOREIGN KEY \\([a-z_]+\\) REFERENCES [a-z_.]+\\(id\\) ON DELETE SET NULL`), colonne);
  }
  const pages = {
    "legal_privacy.html": [/Textes écrits pour un club ou une guilde/, /Parrainages et tirages au sort/], "supprimer-mon-compte.html": [/Textes écrits pour un club ou une guilde/, /Parrainages et tirages au sort/],
    "en/privacy.html": [/Texts written for a club or a guild/, /Referrals and prize draws/], "en/delete-account.html": [/Texts written for a club or a guild/, /Referrals and prize draws/],
    "de/datenschutz.html": [/Texte für einen Club oder eine Gilde/, /Empfehlungen und Verlosungen/], "de/konto-loeschen.html": [/Texte für einen Club oder eine Gilde/, /Empfehlungen und Verlosungen/],
  };
  for (const [page, lignes] of Object.entries(pages)) for (const ligne of lignes) assert.match(read(page).replace(/&shy;|<wbr>/g, ""), ligne, page);
  const matrice = read("docs/DATA_RETENTION.md");
  assert.match(matrice, /\| Nom et présentation d'un club ou d'une guilde/);
  assert.match(matrice, /\| `referrals`, `contest_draws` \|/);
});
