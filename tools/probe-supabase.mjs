#!/usr/bin/env node
// Step « Supabase » of the production probe (.github/workflows/probe-prod.yml), read only, with the public key the site itself serves.
//   1. Supabase Auth must answer with its settings (`external`): a paused project answers {"code":540,"message":"Project paused"},
//      which the probe used to print as empty values before succeeding (audit 05, F3);
//   2. the hourly summary (public.titan_health_v1, migration 20261226060100) must be recent and « ok ». Until the owner has applied that
//      migration the function does not exist: said, not failed.
// The log is public: neither the key nor any figure is printed. Exit 1 when something is wrong, and GitHub writes to the maintainer.
// PROBE_SITE and PROBE_SUPABASE only serve tests/probe-supabase.test.mjs.
const SITE = process.env.PROBE_SITE || 'https://titan-app.fr';
const SUPABASE = process.env.PROBE_SUPABASE || 'https://oubmftfufwwzwpgvrcag.supabase.co';
const STALE_MS = 3 * 3_600_000;
const PROBLEMS = {
  confirmations_stopped: 'des gens s’inscrivent et personne ne confirme son e-mail depuis 24 h',
  sessions_stopped: 'aucune séance reçue depuis 24 h, alors qu’il en arrivait chaque jour',
  jobs_failed: 'une tâche planifiée de la base a échoué depuis 24 h',
  purchases_waiting: 'un achat Google Play ou App Store attend depuis plus de deux heures : voir docs/URGENCE.md, ligne 9',
  capacity: 'la base a passé un seuil de remplissage : ouvrir « Est-ce que tout tient ? » dans l’administration, puis docs/URGENCE.md, sous le tableau',
  totals_late: 'les totaux communs (but mondial, quête, factions, expédition) ne sont plus recalculés : voir docs/URGENCE.md, sous le tableau',
  summary_stale: 'le résumé horaire n’est plus calculé : les tâches planifiées sont arrêtées',
};

let failed = false;
const ok = (text) => console.log(`ok : ${text}`);
const fail = (text) => { failed = true; console.log(`::error::ÉCHEC : ${text}`); };
async function ask(url, options = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20_000) });
      const text = await response.text();
      let body = null;
      try { body = JSON.parse(text); } catch { /* not JSON: said by the caller */ }
      return { status: response.status, text, body, location: response.headers.get('location') || '' };
    } catch (error) {
      if (attempt === 2) return { status: 0, text: '', body: null, location: '', error: error.name };
    }
  }
}

const key = (await ask(`${SITE}/js/config.js`)).text.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_publishable_[\w-]+/)?.[0];
if (!key) fail('clé publique introuvable dans js/config.js : Supabase n’a pas pu être contrôlé');
else {
  const headers = { apikey: key };
  const auth = await ask(`${SUPABASE}/auth/v1/settings`, { headers });
  if (auth.status !== 200 || !auth.body?.external) fail(`Supabase Auth ne donne pas ses réglages (HTTP ${auth.status || 'aucune réponse'}) : projet en pause ou en panne ? Voir https://status.supabase.com`);
  else {
    ok(`Supabase Auth répond, connexions ouvertes : ${Object.keys(auth.body.external).filter((name) => auth.body.external[name]).join(', ')}`);
    if (auth.body.disable_signup) fail('les inscriptions sont fermées dans Supabase (Authentication, Sign In / Providers)');
    const google = await ask(`${SUPABASE}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(`${SITE}/login?via=google`)}`, { headers, redirect: 'manual' });
    console.log(`connexion Google -> ${google.status} ${google.location.split('?')[0]}`);
  }
  const health = await ask(`${SUPABASE}/rest/v1/rpc/titan_health_v1`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: '{}' });
  if (health.status === 404) console.log('résumé horaire pas encore installé (migration 20261226060100, à appliquer par le propriétaire)');
  else if (health.status !== 200 || !Array.isArray(health.body?.problems)) fail(`le résumé horaire ne répond pas (HTTP ${health.status || 'aucune réponse'})`);
  else {
    const problems = new Set(health.body.problems);
    if (!(Date.now() - Date.parse(health.body.computedAt) < STALE_MS)) problems.add('summary_stale');
    for (const code of problems) fail(PROBLEMS[code] || code);
    if (!problems.size) ok(`résumé horaire normal, calculé à ${health.body.computedAt}`);
  }
}
process.exit(failed ? 1 : 0);
