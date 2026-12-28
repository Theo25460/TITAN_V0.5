// N8 : l'envoi des avis sur téléphone. Aucun réseau : la base et le service d'Expo sont joués ici.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import envoyer, { OU, PHRASES } from "../functions/avis-envoi.mjs";

const BASE = "https://base.exemple.test", vrai = globalThis.fetch, erreurs = console.error;
afterEach(() => { globalThis.fetch = vrai; delete globalThis.Netlify; console.error = erreurs; });
const reglage = (v = {}) => { const e = { PUSH_ENABLED: "true", SUPABASE_URL: BASE, SUPABASE_SECRET_KEY: "sb_secret_essai", ...v }; globalThis.Netlify = { env: { get: (n) => e[n] } }; };
const json = (corps, status = 200) => new Response(JSON.stringify(corps), { status, headers: { "Content-Type": "application/json" } });
/** dus : ce que la base rend, un lot par lecture. expo : ce que le service répond aux messages d'un envoi. */
function jouer({ dus = [], expo = (m) => json({ data: m.map(() => ({ status: "ok", id: "x" })) }), marque = () => json(1) } = {}) {
  const appels = [];
  globalThis.fetch = async (url, init) => {
    const corps = JSON.parse(init.body); appels.push({ url: String(url), corps, tetes: init.headers });
    if (String(url).endsWith("titan_notices_due_v1")) { const r = dus.shift() ?? []; return r instanceof Response ? r : json(r); }
    if (String(url).endsWith("titan_notices_sent_v1")) return marque(corps);
    assert.equal(String(url), "https://exp.host/--/api/v2/push/send");
    return expo(corps);
  };
  return { appels, vers: (bout) => appels.filter((a) => a.url.endsWith(bout)) };
}
const avis = (id, kind = "reponse", ...to) => ({ id, kind, to: to.length ? to : [{ token: `ExponentPushToken[${id}]`, lang: "fr" }] });
const lire = async (r) => ({ status: r.status, ...(await r.json()) });

test("éteint par défaut : aucun appel, et rien d'anormal dans le journal", async () => {
  for (const v of [{ PUSH_ENABLED: undefined }, { PUSH_ENABLED: "1" }]) {
    reglage(v); const j = jouer();
    assert.deepEqual(await lire(await envoyer()), { status: 200, sent: 0, gone: 0, failed: 0, disabled: true });
    assert.equal(j.appels.length, 0);
  }
});

test("allumé mais mal réglé : une alerte, sans appel", async () => {
  for (const v of [{ SUPABASE_URL: "" }, { SUPABASE_URL: "http://base.exemple.test" }, { SUPABASE_SECRET_KEY: "" }]) {
    reglage(v); const j = jouer();
    assert.equal((await envoyer()).status, 503); assert.equal(j.appels.length, 0);
  }
});

test("chaque téléphone reçoit la phrase de sa langue, sans nom, avec l'écran où aller", async () => {
  reglage(); const j = jouer({ dus: [[avis("a", "invitation", { token: "T1", lang: "de" }, { token: "T2", lang: "en" }), avis("b", "ouvrage"), avis("c", "sortie", { token: "T3", lang: "xx" })]] });
  assert.deepEqual(await lire(await envoyer()), { status: 200, sent: 3, gone: 0, failed: 0 });
  const [envoi] = j.vers("/push/send"), m = envoi.corps;
  assert.deepEqual(m.map((x) => x.body), [PHRASES.de.invitation, PHRASES.en.invitation, PHRASES.fr.ouvrage, PHRASES.fr.sortie]);
  assert.deepEqual(m[0], { to: "T1", title: "TITAN", body: PHRASES.de.invitation, data: { url: OU.invitation }, channelId: "avis", ttl: 3600, priority: "default" });
  assert.equal(envoi.tetes.Authorization, undefined, "le secret de la base ne part jamais vers Expo");
  assert.doesNotMatch(JSON.stringify(envoi), /sb_secret_/);
  assert.deepEqual(j.vers("titan_notices_sent_v1")[0].corps, { p_sent: ["a", "b", "c"], p_gone: [] });
});

test("un téléphone sans TITAN s'efface ; l'avis est parti si un autre téléphone l'a reçu", async () => {
  reglage(); const perdu = { status: "error", details: { error: "DeviceNotRegistered" } };
  const j = jouer({ dus: [[avis("a", "reponse", { token: "T1", lang: "fr" }, { token: "T2", lang: "fr" }), avis("b")]], expo: () => json({ data: [perdu, { status: "ok" }, perdu] }) });
  assert.deepEqual(await lire(await envoyer()), { status: 200, sent: 1, gone: 2, failed: 0 });
  assert.deepEqual(j.vers("titan_notices_sent_v1")[0].corps, { p_sent: ["a"], p_gone: ["T1", "ExponentPushToken[b]"] });
});

test("Expo ne répond pas, ou refuse : rien n'est marqué parti, le passage suivant recommencera", async () => {
  for (const expo of [() => json({}, 500), () => { throw new Error("réseau"); }, (m) => json({ data: m.map(() => ({ status: "error", details: { error: "MessageRateExceeded" } })) })]) {
    reglage(); const dit = []; console.error = (x) => dit.push(x);
    const j = jouer({ dus: [[avis("a"), avis("b")]], expo });
    assert.deepEqual(await lire(await envoyer()), { status: 503, sent: 0, gone: 0, failed: 2 });
    assert.equal(j.vers("titan_notices_sent_v1").length, 0);
    assert.doesNotMatch(dit.join(), /ExponentPushToken|sb_secret_/, "aucun jeton dans le journal");
  }
});

// F37 : le service refuse un envoi entier pour un seul message qu'il ne lit pas. Les autres téléphones reçoivent le leur.
test("un message refusé ne retient pas les autres : seul le sien attend", async () => {
  reglage(); const dus = Array.from({ length: 40 }, (_, i) => avis(`a${i}`)), refuse = "ExponentPushToken[a13]";
  const j = jouer({ dus: [dus], expo: (m) => (m.some((x) => x.to === refuse) ? json({ errors: [{ code: "VALIDATION_ERROR" }] }, 400) : json({ data: m.map(() => ({ status: "ok" })) })) });
  assert.deepEqual(await lire(await envoyer()), { status: 503, sent: 39, gone: 0, failed: 1 });
  assert.deepEqual(j.vers("titan_notices_sent_v1")[0].corps.p_sent.sort(), dus.map((x) => x.id).filter((id) => id !== "a13").sort());
  assert.ok(j.vers("/push/send").length < 16, "par moitiés, pas un par un");
  const recus = j.vers("/push/send").filter((e) => !e.corps.some((x) => x.to === refuse)).flatMap((e) => e.corps.map((x) => x.to));
  assert.equal(new Set(recus).size, recus.length, "personne ne reçoit deux fois le même avis");
});

test("un service en panne n'est pas rappelé pour chaque moitié", async () => {
  for (const status of [500, 429, 401]) {
    reglage(); const j = jouer({ dus: [[avis("a"), avis("b")]], expo: () => json({}, status) });
    assert.equal((await lire(await envoyer())).failed, 2); assert.equal(j.vers("/push/send").length, 1);
  }
});

test("la marque « parti » s'essaie deux fois : sans elle, le même avis repartirait", async () => {
  reglage(); let n = 0;
  const j = jouer({ dus: [[avis("a")]], marque: () => (n++ ? json(1) : json({}, 500)) });
  assert.deepEqual(await lire(await envoyer()), { status: 200, sent: 1, gone: 0, failed: 0 });
  assert.equal(j.vers("titan_notices_sent_v1").length, 2); assert.equal(j.vers("/push/send").length, 1);
});

test("sans la migration, la base ne connaît pas les avis : rien ne part et rien n'est anormal", async () => {
  reglage(); const j = jouer({ dus: [json({ code: "PGRST202" }, 404)] });
  assert.deepEqual(await lire(await envoyer()), { status: 200, sent: 0, gone: 0, failed: 0, absent: true });
  assert.equal(j.appels.length, 1);
});

test("un lot plein fait relire la base ; le temps imparti arrête la suite", async () => {
  const cent = (p) => Array.from({ length: 100 }, (_, i) => avis(`${p}${i}`));
  reglage(); let j = jouer({ dus: [cent("a"), cent("b"), [avis("c")]] });
  assert.equal((await lire(await envoyer())).sent, 201); assert.equal(j.vers("titan_notices_due_v1").length, 3);
  assert.ok(j.vers("/push/send").every((a) => a.corps.length <= 100));
  let t = 0; j = jouer({ dus: [cent("a"), cent("b")] });
  assert.equal((await lire(await envoyer(null, { budgetMs: 5, now: () => (t += 4) }))).sent, 100);
});

test("les trois langues disent les cinq motifs de la base, et chaque adresse est connue de l'application", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20270105210100_community_crew.sql", import.meta.url), "utf8"), motifs = ["reponse", "invitation", "sortie", "coach", "ouvrage"];
  for (const m of motifs) assert.ok(sql.includes(`, '${m}'`), m);
  for (const l of ["fr", "en", "de"]) { assert.deepEqual(Object.keys(PHRASES[l]).sort(), [...motifs].sort()); for (const p of Object.values(PHRASES[l])) assert.doesNotMatch(p, /[{}—–;]/); }
  const liens = readFileSync(new URL("../mobile/src/navigation/linking.ts", import.meta.url), "utf8");
  for (const u of Object.values(OU)) assert.ok(liens.includes(`"${/titan:\/\/([a-z]+)/.exec(u)[1]}"`), u);
});

test("la fonction planifiée porte bien ce code, quatre fois par heure", () => {
  const f = readFileSync(new URL("../netlify/functions/avis-envoi.mts", import.meta.url), "utf8");
  assert.match(f, /functions\/avis-envoi\.mjs/); assert.match(f, /schedule: '7,22,37,52 \* \* \* \*'/);
});
