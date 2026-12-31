// V1.6.2 — Rapprochement des séances, website. Real journal, real session sheet and real entry form, against a local fake of the two
// RPCs of migration 20261130100100 (their contract is proven on a real PostgreSQL by sql/tests/300_session_match_review.sql) and of the
// training_logs read-back. Scenarios: a real duplicate shown with both sources, their times and the diverging fields; an uncertain
// link split into two sessions and joined back (reversible, journaled); a typed session next to a GPX entry asks first and keeps the
// athlete's « two sessions » decision with the new session. External requests are blocked; no production account is used.
import { FEUILLE, plat, quand } from "./_seance.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const OWNER = "00000000-0000-4000-8000-0000000162aa";
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const RIDE = uuid(1), LIFT = uuid(2), RUN = uuid(3);
const at = (iso) => new Date(iso).toISOString();
const row = (id, o) => ({ id, user_id: OWNER, client_event_id: id, category: "cardio", xp: 120, revision: 1, archived_at: null, ...o });

function cloudState() {
  return {
    logs: [
      row(RIDE, { sport: "mountain_bike", unit: "km", val: 32, date: at("2026-11-14T08:00:00Z"), created_at: at("2026-11-14T11:00:00Z"), details: { duration: 120, note: "Boue au col" } }),
      row(LIFT, { sport: "muscu_gym", category: "strength", unit: "min", val: 60, date: at("2026-11-17T18:00:00Z"), created_at: at("2026-11-17T19:10:00Z"), details: { duration: 60 } }),
      row(RUN, { sport: "running", unit: "km", val: 8, date: at("2026-11-12T06:00:00Z"), created_at: at("2026-11-12T07:00:00Z"), details: { duration: 45 } }),
    ],
    links: [
      { source: "health_connect", external_id: "hc-ride", status: "linked", log_id: RIDE, linked_log_id: RIDE, split_log_id: null, sport: "cycling", started_at: at("2026-11-14T08:03:00Z"), duration_minutes: 118, distance_km: null, imported_at: at("2026-11-14T12:00:00Z"), match_rule: "v15_group_overlap", match_overlap: 0.983, needs_review: false, reasons: [], decision: null, decided_at: null, events: [{ action: "linked", actor: "engine", at: at("2026-11-14T12:00:00Z") }] },
      { source: "health_connect", external_id: "hc-lift", status: "linked", log_id: LIFT, linked_log_id: LIFT, split_log_id: null, sport: "weightlifting", started_at: at("2026-11-17T18:40:00Z"), duration_minutes: 20, distance_km: null, imported_at: at("2026-11-17T20:00:00Z"), match_rule: "v15_group_overlap", match_overlap: 1, needs_review: true, reasons: ["duration_gap"], decision: null, decided_at: null, events: [{ action: "flagged", actor: "engine", at: at("2026-11-17T20:00:00Z") }] },
    ],
    calls: [],
  };
}
let cloud = cloudState();

// The decision, with the semantics of public.titan_resolve_session_match_v1 (split creates once, rejoin archives, split again restores).
function resolve({ p_source, p_external_id, p_decision }) {
  const r = cloud.links.find((l) => l.source === p_source && l.external_id === p_external_id);
  if (!r) return { status: 400, body: { code: "22023", message: "MATCH_UNKNOWN" } };
  const now = new Date().toISOString();
  if (p_decision === "distinct" && r.status === "linked") {
    let split = r.split_log_id && cloud.logs.find((l) => l.id === r.split_log_id);
    if (split) split.archived_at = null;
    else {
      split = row(uuid(100 + cloud.logs.length), { sport: r.sport, category: "strength", unit: "min", val: r.duration_minutes, date: r.started_at, created_at: now, details: { duration: r.duration_minutes, match: { distinct_from: [r.linked_log_id] } } });
      cloud.logs.push(split);
    }
    Object.assign(r, { status: "imported", log_id: split.id, split_log_id: split.id, decision: "distinct", decided_at: now, needs_review: false });
    r.events = [...r.events, { action: "split", actor: "user", at: now }];
  } else if (p_decision === "same" && r.status === "imported") {
    cloud.logs.find((l) => l.id === r.log_id).archived_at = now;
    Object.assign(r, { status: "linked", log_id: r.linked_log_id, decision: "same", decided_at: now, needs_review: false });
    r.events = [...r.events, { action: "rejoined", actor: "user", at: now }];
  } else if (p_decision === "same") {
    Object.assign(r, { decision: "same", decided_at: now, needs_review: false });
    r.events = [...r.events, { action: "confirmed", actor: "user", at: now }];
  }
  return { status: 200, body: r };
}

async function device() {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: "block", timezoneId: "Europe/Paris" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  await context.route("**/rest/v1/rpc/titan_session_matches_v1", async (route) => {
    const body = JSON.parse(route.request().postData() || "{}");
    cloud.calls.push(`matches:${body.p_log_id || "all"}`);
    const list = body.p_log_id ? cloud.links.filter((l) => [l.log_id, l.linked_log_id, l.split_log_id].includes(body.p_log_id)) : cloud.links.filter((l) => l.status === "linked" || l.linked_log_id);
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(list) });
  });
  await context.route("**/rest/v1/rpc/titan_resolve_session_match_v1", async (route) => {
    const body = JSON.parse(route.request().postData() || "{}");
    cloud.calls.push(`resolve:${body.p_external_id}:${body.p_decision}`);
    const r = resolve(body);
    return route.fulfill({ status: r.status, contentType: "application/json", body: JSON.stringify(r.body) });
  });
  await context.route("**/rest/v1/training_logs?*", async (route) => {
    const url = new URL(route.request().url());
    const ids = (url.searchParams.get("id") || "").replace(/^in\.\(|\)$/g, "").split(",").map((s) => s.replace(/"/g, ""));
    cloud.calls.push(`read:${ids.length}`);
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(cloud.logs.filter((l) => ids.includes(l.id))) });
  });
  await context.route("**/rest/v1/rpc/titan_submit_training_session", async (route) => {
    const body = JSON.parse(route.request().postData() || "{}");
    cloud.calls.push(`submit:${JSON.stringify(body.p_details?.match || null)}`);
    const id = uuid(500 + cloud.logs.length);
    cloud.logs.push(row(id, { sport: body.p_sport, unit: body.p_unit, val: body.p_val, date: body.p_date, created_at: new Date().toISOString(), details: body.p_details, client_event_id: body.p_details.client_event_id }));
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ log_id: id, xp: 120, credits: 10, xp_after: 120, credits_after: 10, level_after: 1 }]) });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return { context, page, errors };
}

async function signIn(page, path) {
  await page.goto(BASE + path);
  await page.waitForFunction(() => ["ready", "error"].includes(window.TitanAdventure?.status) && window.TitanQueue && window.state?.user);
  await page.evaluate(async ({ owner, logs }) => {
    window.state.user.id = owner;
    window.titanClient.auth.getSession = async () => ({ data: { session: { user: { id: owner }, access_token: "synthetic-token" } }, error: null });
    window.state.history = logs.filter((l) => !l.archived_at).map((l) => ({ ...l, cat: l.category, syncStatus: "confirmed" }));
    window.state.archivedHistory = [];
    window.dispatchEvent(new CustomEvent("titan:history-updated"));
  }, { owner: OWNER, logs: cloud.logs });
}
/** La page de la séance, puis la feuille qui montre d'où elle vient. */
const ouvrirSources = async (page, id) => {
  await page.locator(`[data-liste] [data-open="${id}"]`).click();
  await page.locator(`[data-fiche="${id}"][data-pret="true"]`).waitFor();
  await page.locator('[data-action="menu"]').click();
  await page.locator('dialog[open] [data-menu="sources"]').click();
  const bloc = page.locator("dialog[open] .pg-source").first();
  await bloc.waitFor();
  return bloc;
};
const fermer = async (page) => { await page.locator("dialog[open] [data-fermer]").last().click(); await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille")); await page.goBack(); await page.locator("[data-liste] [data-open]").first().waitFor(); };
const counted = (page) => page.evaluate(() => window.state.history.filter((l) => !l.archived_at).length);

test("a real duplicate is shown with both sources and counts once; an uncertain link is split then joined back, journaled", async () => {
  cloud = cloudState();
  const { page, context, errors } = await device();
  try {
    await signIn(page, "/journal");
    // Le signe de la liste : seulement quand il y a une question. Deux sources sûres se lisent en clair.
    await page.locator(`[data-liste] [data-open="${LIFT}"] [data-alerte]`, { hasText: "À vérifier" }).waitFor();
    assert.match(plat(await page.locator(`[data-liste] [data-open="${RIDE}"]`).innerText()), /2 sources/);
    assert.equal(await page.locator(`[data-liste] [data-open="${RIDE}"] [data-alerte]`).count(), 0);
    assert.equal(await counted(page), 3);

    // 1. Le doublon sûr : les deux sources, leurs heures, ce qui diffère, qui l'a décidé ; une séance comptée.
    let bloc = await ouvrirSources(page, RIDE);
    const texte = plat(await bloc.innerText());
    for (const mots of ["Santé Connect", "Saisie manuelle", "rattachée automatiquement"]) assert.ok(texte.includes(mots), `« ${mots} » : ${texte}`);
    assert.equal(await bloc.locator("tr[data-differe]", { hasText: "Distance" }).count(), 1, "la distance qu'une seule source connaît est marquée");
    assert.equal(await bloc.locator("tr[data-differe]", { hasText: "Début" }).count(), 0, "trois minutes d'écart ne sont pas une différence");
    assert.equal(await bloc.locator('[data-decision="distinct"]').count(), 1, "même un lien sûr se sépare");
    await fermer(page);

    // 2. Le lien incertain : la raison, deux réponses. « Non, deux séances » → le serveur crée la seconde.
    bloc = await ouvrirSources(page, LIFT);
    assert.match(plat(await bloc.innerText()), /Les durées diffèrent nettement\./);
    await bloc.locator('[data-decision="distinct"]').click();
    await page.waitForFunction(() => window.state.history.filter((l) => !l.archived_at).length === 4);
    assert.ok(cloud.calls.includes("resolve:hc-lift:distinct"));
    const split = cloud.links.find((l) => l.external_id === "hc-lift").log_id;
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille")); await page.goBack();
    await page.locator(`[data-liste] [data-open="${split}"]`).waitFor();

    // 3. Réversible : réunir archive la seconde, la liste en compte de nouveau trois.
    bloc = await ouvrirSources(page, split);
    await bloc.locator('[data-decision="same"]').click();
    await page.waitForFunction(() => window.state.history.filter((l) => !l.archived_at).length === 3);
    assert.equal(await page.evaluate((id) => window.state.archivedHistory.some((l) => l.id === id), split), true, "archivée, pas effacée");
    await page.goto(BASE + "/journal");
    await signIn(page, "/journal");
    bloc = await ouvrirSources(page, LIFT);
    assert.deepEqual((await bloc.locator(".t-legende").allInnerTexts()).map((h) => plat(h).replace(/^.* : /, "")), ["rattachée, à vérifier", "séparée en deux séances par toi", "réunie en une séance par toi"]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("a typed session next to a GPX entry asks first with what differs, then keeps the « two sessions » decision with the new session", async () => {
  cloud = cloudState();
  cloud.logs.push(row(uuid(9), { sport: "running", unit: "km", val: 12.5, date: at("2026-11-22T17:00:00Z"), created_at: at("2026-11-22T18:30:00Z"), details: { duration: 62, hasGpx: true, gpxStats: { source: "gpx_import", distanceKm: 12.5, movingMinutes: 62 } } }));
  const { page, context, errors } = await device();
  try {
    await signIn(page, "/training?sport=running");
    await page.locator('[data-k="distance"]').waitFor();
    // 18:00 in Paris on 22 November, 60 minutes, 10 km: the GPX entry of the same hour says 12.5 km.
    await page.evaluate(() => {
      const set = (k, v) => { const el = document.querySelector(`[data-k="${k}"]`); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
      set("distance", "10"); set("durH", "1"); set("durM", "0");
    });
    await quand(page, "other", { date: "2026-11-22", heure: "18:00" });
    await page.locator('[data-act="save"]').click();
    const dialog = page.locator(FEUILLE);
    await dialog.waitFor();
    const text = plat(await dialog.textContent());
    for (const words of ["Déjà dans ton journal ?", "Course à pied, dimanche 22 novembre", "Distance : 12,5 km au journal, 10 km ici", "Garder les deux", "Ne rien ajouter"])
      assert.ok(text.includes(words), `question shows « ${words} »: ${text}`);
    assert.ok(!cloud.calls.some((c) => c.startsWith("submit:")), "nothing saved before the athlete decides");
    await dialog.locator('[data-reponse="oui"]').click();
    for (let i = 0; i < 100 && !cloud.calls.some((c) => c.startsWith("submit:")); i++) await page.waitForTimeout(100);
    const submitted = cloud.calls.find((c) => c.startsWith("submit:"));
    assert.ok(submitted, "the session is saved once the athlete said they are two");
    assert.deepEqual(JSON.parse(submitted.slice(7)).distinct_from, [uuid(9)], "the decision travels with the new session");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

/* Mission R9 — « Compléter la séance existante ». Le faux compte suit le contrat de la migration 20261226090100, prouvé sur un vrai
   PostgreSQL par sql/tests/300_complete_session.sql : lui seul dit ce qui est vide, et il ne remplit que cela. */
async function saitCompleter(context) {
  await context.route("**/rest/v1/rpc/titan_session_gaps_v1", (route) => {
    const l = cloud.logs.find((x) => x.id === JSON.parse(route.request().postData()).p_id);
    const vides = [l.unit === "min" && "distance", l.details.elevation === undefined && "elevation", !l.details.extras?.avg_hr && "avg_hr"].filter(Boolean);
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(vides) });
  });
  await context.route("**/rest/v1/rpc/titan_complete_session_v1", (route) => {
    const p = JSON.parse(route.request().postData()), l = cloud.logs.find((x) => x.id === p.p_id);
    cloud.calls.push(`complete:${JSON.stringify({ revision: p.p_revision, values: p.p_values, ref: p.p_ref })}`);
    const c = { ...(l.details.completed || {}) };
    for (const [champ, { value, source }] of Object.entries(p.p_values)) c[champ] = { value, unit: champ === "distance" ? "km" : champ === "elevation" ? "m" : undefined, source, ref: p.p_ref, at: new Date().toISOString() };
    l.details = { ...l.details, completed: c, ...(c.elevation ? { elevation: c.elevation.value } : {}), ...(c.avg_hr ? { extras: { ...l.details.extras, avg_hr: c.avg_hr.value } } : {}) };
    if (c.distance) Object.assign(l, { unit: "km", val: c.distance.value });
    l.revision += 1;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(l) });
  });
}
const SORTIE = uuid(40);
/** Une course venue de Santé Connect : 45 minutes, sans distance. */
const sansDistance = () => row(SORTIE, { sport: "running", unit: "min", val: 45, date: at("2026-11-22T17:00:00Z"), created_at: at("2026-11-22T18:30:00Z"), details: { duration: 45, note: "Pluie fine" } });
const saisirCourse = async (page) => {
  await page.locator('[data-k="distance"]').waitFor();
  await page.evaluate(() => {
    const set = (k, v) => { const el = document.querySelector(`[data-k="${k}"]`); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    set("distance", "8.2"); set("durH", "0"); set("durM", "46");
  });
  await quand(page, "other", { date: "2026-11-22", heure: "18:01" });
  await page.locator('[data-act="save"]').click();
  await page.locator(FEUILLE).waitFor();
  return page.locator(FEUILLE);
};

test("R9: the second source completes the session already there: one session, its distance, and nothing the athlete wrote is replaced", async () => {
  cloud = cloudState();
  cloud.logs.push(sansDistance());
  const { page, context, errors } = await device();
  try {
    await saitCompleter(context);
    await signIn(page, "/training?sport=running");
    const avant = await counted(page), dialog = await saisirCourse(page), dit = plat(await dialog.innerText());
    for (const mots of ["À ajouter : distance 8,2 km.", "Compléter la séance", "Garder les deux", "Ne rien ajouter"]) assert.ok(dit.includes(mots), `« ${mots} » : ${dit}`);
    await dialog.locator('[data-reponse="oui"]').click();
    await page.locator(".toast", { hasText: "Séance complétée" }).waitFor();
    assert.ok(!cloud.calls.some((c) => c.startsWith("submit:")), "aucune seconde séance n'est créée");
    assert.deepEqual(JSON.parse(cloud.calls.find((c) => c.startsWith("complete:")).slice(9)), { revision: 1, values: { distance: { value: 8.2, source: "manual" } }, ref: null });
    assert.equal(await counted(page), avant, "le journal compte toujours autant de séances");
    const log = await page.evaluate((id) => window.state.history.find((l) => l.id === id), SORTIE);
    assert.deepEqual([log.unit, log.val, log.details.duration, log.details.note], ["km", 8.2, 45, "Pluie fine"]);
    assert.equal(await page.locator('[data-act="save"]').count(), 0, "la saisie est finie");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("R9: « Garder les deux » still makes two sessions, and an account that does not know how to complete keeps the question of before", async () => {
  for (const sait of [true, false]) {
    cloud = cloudState();
    cloud.logs.push(sansDistance());
    const { page, context, errors } = await device();
    try {
      if (sait) await saitCompleter(context);
      else await context.route("**/rest/v1/rpc/titan_session_gaps_v1", (route) => route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "PGRST202", message: "Could not find the function public.titan_session_gaps_v1" }) }));
      await signIn(page, "/training?sport=running");
      const dialog = await saisirCourse(page);
      assert.equal(await dialog.locator('[data-reponse="autre"]').count(), sait ? 1 : 0);
      if (!sait) assert.ok(!plat(await dialog.innerText()).includes("Compléter"));
      await Promise.all([page.waitForRequest("**/rest/v1/rpc/titan_submit_training_session"), dialog.locator(`[data-reponse="${sait ? "autre" : "oui"}"]`).click()]);
      await page.waitForFunction(() => window.state.history.length === 5);
      assert.deepEqual(JSON.parse(cloud.calls.find((c) => c.startsWith("submit:")).slice(7)).distinct_from, [SORTIE]);
      assert.ok(!cloud.calls.some((c) => c.startsWith("complete:")));
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("R9: a linked import that knows the distance offers it from the sources sheet; the page then says where it comes from", async () => {
  cloud = cloudState();
  cloud.logs.push(sansDistance());
  cloud.links.push({ ...cloud.links[0], external_id: "hc-run", log_id: SORTIE, linked_log_id: SORTIE, sport: "running", started_at: at("2026-11-22T17:01:00Z"), duration_minutes: 45, distance_km: 8.2, needs_review: false, reasons: [], decision: null });
  const { page, context, errors } = await device();
  try {
    await saitCompleter(context);
    await signIn(page, "/journal");
    const bloc = await ouvrirSources(page, SORTIE);
    await bloc.locator("[data-completer]").click();
    await page.locator("[data-origine]").waitFor();
    assert.equal(plat(await page.locator("[data-origine]").innerText()), "Complétée avec Santé Connect : distance.");
    assert.deepEqual(JSON.parse(cloud.calls.find((c) => c.startsWith("complete:")).slice(9)), { revision: 1, values: { distance: { value: 8.2, source: "health_connect" } }, ref: "hc-run" });
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    await page.locator('[data-action="menu"]').click();
    await page.locator('dialog[open] [data-menu="sources"]').click();
    await page.locator("dialog[open] .pg-source").first().waitFor();
    assert.equal(await page.locator("dialog[open] [data-completer]").count(), 0, "une fois ajoutée, elle n'est plus proposée");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

/** Une course de 46 minutes lue dans un GPX qui porte 151 battements par minute. */
const avecCardio = () => `<gpx xmlns:g="x"><trk><type>running</type><trkseg>${Array.from({ length: 24 }, (_, i) => `<trkpt lat="${45 + i * 0.0032}" lon="6"><time>${new Date(Date.parse("2026-11-22T17:01:00Z") + i * 120000).toISOString()}</time><extensions><g:hr>151</g:hr></extensions></trkpt>`).join("")}</trkseg></trk></gpx>`;
test("R7: a heart rate read in a file completes the session only with the health agreement; a refusal adds the rest", async () => {
  for (const cas of ["refus", "accord", "fermée", "cardio seul, refus"]) {
    cloud = cloudState();
    const seul = cas === "cardio seul, refus";
    cloud.logs.push(seul ? { ...sansDistance(), unit: "km", val: 8.2, details: { duration: 45, elevation: 12 } } : sansDistance());
    const { page, context, errors } = await device();
    try {
      await saitCompleter(context);
      await signIn(page, "/training?sport=running");
      await page.evaluate((owner) => {
        window.__ecrits = [];
        // Comme le vrai client : ce que le compte reçoit revient avec la session suivante.
        const user = { id: owner, user_metadata: { age_band: "15+" } };
        localStorage.setItem("titan_supabase_auth_v1", JSON.stringify({ access_token: "synthetic-token", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "synthetic", user }));
        window.titanClient.auth.getSession = async () => ({ data: { session: { user: structuredClone(user), access_token: "synthetic-token" } }, error: null });
        window.titanClient.auth.updateUser = async ({ data }) => { window.__ecrits.push(data); Object.assign(user.user_metadata, data); return { data: { user: structuredClone(user) }, error: null }; };
      }, OWNER);
      await page.locator('input[type="file"]').first().setInputFiles({ name: "sortie.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(avecCardio()) });
      await page.locator("[data-gpx-summary]").waitFor();
      await page.locator('[data-act="save"]').click();
      const dialog = page.locator(FEUILLE);
      await dialog.locator('[data-reponse="autre"]').waitFor();
      assert.match(plat(await dialog.innerText()), /cardio moyen 151 bpm/, cas);
      await dialog.locator('[data-reponse="oui"]').click();
      const question = page.locator("dialog[open]").filter({ hasText: "Noter des données de santé" });
      await question.waitFor();
      assert.ok(!cloud.calls.some((c) => c.startsWith("complete:")), "rien ne part avant la réponse");
      if (cas === "fermée") {
        await page.keyboard.press("Escape");
        await question.waitFor({ state: "detached" });
      } else await question.getByRole("button", { name: cas === "accord" ? "J’accepte" : "Je refuse" }).click();
      if (cas === "fermée" || seul) {
        if (seul) await page.locator("#seance-status", { hasText: "Rien à ajouter sans la fréquence cardiaque." }).waitFor();
        assert.equal(await page.locator('[data-act="save"]').isEnabled(), true, "la saisie reste");
        assert.ok(!cloud.calls.some((c) => c.startsWith("complete:") || c.startsWith("submit:")), cas);
      } else {
        await page.locator(".toast", { hasText: "Séance complétée" }).waitFor();
        const { values } = JSON.parse(cloud.calls.find((c) => c.startsWith("complete:")).slice(9));
        assert.equal(values.distance.source, "gpx");
        assert.deepEqual(values.avg_hr, cas === "accord" ? { value: 151, source: "gpx" } : undefined, cas);
        assert.ok(!cloud.calls.some((c) => c.startsWith("submit:")), "aucune seconde séance");
      }
      assert.deepEqual((await page.evaluate(() => window.__ecrits)).map((e) => e.health_consent.granted), cas === "fermée" ? [] : [cas === "accord"], cas);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});
