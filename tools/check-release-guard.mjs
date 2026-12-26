// Release guard (production incident of 4 November 2026): a Git-linked Netlify build of a branch that lacks the sign-in or the
// server functions replaced a healthy site. This script runs BEFORE every Netlify build (netlify.toml) and in the test suite.
// If it fails, the build fails and Netlify keeps serving the previous deploy: an incomplete branch can never be published.
// No dependency: it reads the repository, and for a PRODUCTION build only, GitHub's public answer about the tests of that commit.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : "");
const problems = [];
const need = (cond, msg) => { if (!cond) problems.push(msg); };

// Git integration may start a production build as soon as main moves. Approve an exact SHA only after release checks.
if (process.env.NETLIFY === "true" && process.env.CONTEXT === "production") {
  const commit = process.env.COMMIT_REF || "";
  need(/^[a-f0-9]{40}$/.test(commit) && process.env.TITAN_APPROVED_RELEASE_SHA === commit,
    "SHA de production non autorisé : TITAN_APPROVED_RELEASE_SHA doit correspondre au commit validé pour cette mise en ligne");
  if (!problems.length) await needGreenTests(commit);
}

// The tests of the very commit about to be published must be green: 17b2a2f went live on 23/12/2026 with red tests (audit 05, F8).
// The last FINISHED run counts: a push to main starts the same tests again, and a cancelled run says nothing. When GitHub stays silent,
// TITAN_TESTS_SEEN_GREEN_SHA (the same number, written by hand after looking at the Actions page) replaces the reading, never a red result.
async function needGreenTests(commit) {
  const page = `https://github.com/theo25460/titan_v0.5/commit/${commit}/checks`;
  let runs = null;
  for (let attempt = 1; attempt <= 3 && !runs; attempt += 1) {
    try {
      const response = await fetch(`https://api.github.com/repos/theo25460/titan_v0.5/actions/workflows/ci.yml/runs?head_sha=${commit}&per_page=50`,
        { headers: { accept: "application/vnd.github+json", "user-agent": "release-guard" }, signal: AbortSignal.timeout(15_000) });
      const body = response.ok ? await response.json() : null;
      if (Array.isArray(body?.workflow_runs)) runs = body.workflow_runs;
    } catch { /* tried again below */ }
    if (!runs && attempt < 3) await new Promise((resolve) => setTimeout(resolve, Number(process.env.TITAN_GUARD_RETRY_MS) || 5_000));
  }
  if (!runs) {
    need(process.env.TITAN_TESTS_SEEN_GREEN_SHA === commit, `GitHub ne répond pas, les tests du commit n'ont pas pu être lus. Relancer la construction dans dix minutes, ou regarder ${page} puis écrire ce même numéro dans TITAN_TESTS_SEEN_GREEN_SHA`);
    return;
  }
  const last = runs.filter((run) => run.status === "completed" && run.conclusion !== "cancelled").sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  need(!!last, `les tests de ce commit ne sont pas encore terminés : attendre leur résultat (${page}), puis relancer la construction`);
  if (last) need(last.conclusion === "success", `les tests sont rouges pour ce commit (${last.conclusion}) : ${page}`);
}

// 1. Server functions that must ship: each Netlify entry exists and re-exports an existing implementation.
const FUNCTIONS = ["assistance", "garmin", "play-billing", "play-notifications", "play-reconcile", "webhook"];
for (const name of FUNCTIONS) {
  const entry = read(`netlify/functions/${name}.mts`);
  need(!!entry, `fonction manquante : netlify/functions/${name}.mts`);
  const target = /from '\.\.\/\.\.\/functions\/([\w-]+\.mjs)'/.exec(entry)?.[1];
  need(!!target && existsSync(join(root, "functions", target)), `l'implémentation de ${name} est introuvable (functions/${target ?? "?"})`);
}
const toml = read("netlify.toml");
need(/\[functions\][^\[]*directory\s*=\s*"netlify\/functions"/s.test(toml), 'netlify.toml : [functions] directory = "netlify/functions" absent');
need(toml.includes("/auth/garmin/callback"), "netlify.toml : adresse de retour Garmin absente");
need(read("netlify/functions/play-reconcile.mts").includes("schedule"), "play-reconcile n'est plus planifiée");

// 2. Sign-in: Google button behind the server flag, the OAuth call, and the e-mail form.
const auth = read("js/app/auth.js");
need(auth.includes("data-google") && auth.includes("Continuer avec Google"), "js/app/auth.js : le bouton « Continuer avec Google » a disparu");
need(auth.includes('"auth.google"') && auth.includes("titan_feature_flags_v1"), "js/app/auth.js : la lecture du drapeau auth.google a disparu");
need(/signInWithOAuth\(\{\s*provider:\s*"google"/.test(auth), "js/app/auth.js : l'appel OAuth Google a disparu");
need(auth.includes("signInWithPassword"), "js/app/auth.js : la connexion par e-mail a disparu");

// 3. The Supabase SDK is shipped. Every page that creates the client loads it BEFORE config.js, except the sign-in page, which loads it
//    AFTER auth.js on purpose (the form paints first: measured mobile LCP 2.7 s -> 1.7 s) and whose actions wait for the client.
need(existsSync(join(root, "js/vendor/supabase-2.111.0.js")), "le SDK Supabase (js/vendor/supabase-2.111.0.js) est absent");
for (const f of readdirSync(root).filter((n) => n.endsWith(".html"))) {
  const html = read(f);
  const config = html.indexOf("/js/config.js");
  if (config < 0) continue;
  const sdk = html.indexOf("/js/vendor/supabase-");
  if (f === "login.html") { need(sdk >= 0, "login.html : le SDK Supabase n'est plus chargé"); continue; }
  need(sdk >= 0 && sdk < config, `${f} : le SDK Supabase doit être chargé avant js/config.js`);
}
need(read("login.html").includes("js/app/auth.js"), "login.html ne charge plus js/app/auth.js");
need(auth.includes("waitForTitanSupabase"), "js/app/auth.js n'attend plus le client Supabase (chargé après le formulaire)");

// 4. The build command runs this guard first.
need(/command\s*=\s*"node tools\/check-release-guard\.mjs && node tools\/build-public\.mjs(?: && [^"\n]*(?:\\"[^"\n]*)*)?"/.test(toml), "netlify.toml : la commande de build doit lancer tools/check-release-guard.mjs avant la construction");
// 5. The SEO guard checks the artifact before Netlify publishes it (docs/seo/SEO_GUARD.md).
need(/command\s*=\s*"[^\n]*&& node tools\/seo-guard\.mjs check --dist dist --context \\"\$CONTEXT\\" --fail-on p0"/.test(toml), "netlify.toml : la commande de build doit lancer tools/seo-guard.mjs sur dist/ (contexte Netlify, P0 bloquant)");

if (problems.length) {
  console.error("GARDE DE PUBLICATION : build refusée, l'ancien déploiement reste en ligne.\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`Garde de publication : ${FUNCTIONS.length} fonctions, connexion Google + e-mail, SDK avant config : OK`);
