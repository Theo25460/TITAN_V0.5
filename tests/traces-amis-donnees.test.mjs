// F41 : ce que le site demande et garde des tracés (js/app/traces-amis.js). Drapeau fermé, serveur sans la migration, hors ligne, autre compte : rien ne
// s'affiche et rien ne casse. Rien ne s'écrit sur l'appareil. Le serveur est simulé ; ses refus sont dans sql/tests/300_friend_traces.sql.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const T = createRequire(import.meta.url)("../js/core/trace-amis.js"), CODE = readFileSync(new URL("../js/app/traces-amis.js", import.meta.url), "utf8");
const MOI = "aaaaaaaa-0000-4000-8000-000000000001", AUTRE = "aaaaaaaa-0000-4000-8000-000000000002";
const id = (n) => `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, "0")}`, LIGNE = { v: 1, w: 1000, h: 500, lines: [[0, 500, 1000, 0]] };
const pas = (x) => JSON.parse(JSON.stringify(x));

function page({ drapeau = true, repondre = {}, enLigne = true } = {}) {
  const appels = [], etat = { repondre, heure: 1_000_000, enLigne };
  const w = {
    state: { user: { id: MOI } }, TitanTraceAmis: T, titanFlags: { enabled: (cle, defaut) => (cle === "screens.traces_amis" ? drapeau : defaut) }, navigator: { get onLine() { return etat.enLigne; } },
    titanClient: {
      auth: { getSession: async () => ({ data: { session: { access_token: `jeton-${w.state.user.id}`, user: { id: w.state.user.id } } }, error: null }) },
      rpc: (nom, params) => ({ setHeader: async (_, jeton) => {
        appels.push([nom, pas(params), jeton]);
        const r = etat.repondre[nom];
        return typeof r === "function" ? r(params) : r?.error ? { data: null, error: r.error } : { data: r === undefined ? null : r, error: null };
      } }),
    },
  };
  Object.defineProperty(w, "localStorage", { get() { throw new Error("rien ne s'écrit sur l'appareil"); } });
  vm.runInNewContext(CODE, { window: w, Date: { now: () => etat.heure }, Promise, Map, Set, Object, Array, String, Boolean, Error });
  return { w, A: w.TitanTracesAmis, appels, etat };
}
const partout = (params) => ({ data: Object.fromEntries(params.p_ids.map((i) => [i, LIGNE])), error: null });
const ABSENTE = { error: { code: "PGRST202", message: "Could not find the function" } };

test("drapeau fermé : aucune demande", async () => {
  const p = page({ drapeau: false, repondre: { titan_moment_traces_v1: partout } });
  assert.equal(p.A.ouverte(), false);
  assert.deepEqual(pas(await p.A.lire([id(1)])), {});
  assert.equal(await p.A.apercu(id(1)), null);
  assert.equal(p.appels.length, 0);
});

test("les partages se demandent par vingt, une fois chacun, avec le jeton du compte", async () => {
  const p = page({ repondre: { titan_moment_traces_v1: partout } }), ids = Array.from({ length: 25 }, (_, i) => id(i));
  const [a, b] = await Promise.all([p.A.lire(ids), p.A.lire(ids.slice(0, 3))]);
  assert.equal(Object.keys(a).length, 25);
  assert.equal(Object.keys(b).length, 3);
  assert.deepEqual(p.appels.map(([, x]) => x.p_ids.length), [20, 5]);
  assert.ok(p.appels.every(([, , jeton]) => jeton === `Bearer jeton-${MOI}`));
  await p.A.lire([...ids.slice(5, 9), id(30), id(30), "pas-un-identifiant", null]);
  assert.deepEqual(p.appels[2][1].p_ids, [id(30)], "seulement ce qui manque");
});

test("un partage sans tracé n'est pas redemandé ; après cinq minutes, tout se relit", async () => {
  const p = page({ repondre: { titan_moment_traces_v1: { [id(1)]: LIGNE } } });
  assert.deepEqual(pas(await p.A.lire([id(1), id(2)])), { [id(1)]: LIGNE });
  await p.A.lire([id(1), id(2)]);
  assert.equal(p.appels.length, 1);
  p.etat.heure += 5 * 60_000 + 1; p.etat.repondre.titan_moment_traces_v1 = {};
  assert.deepEqual(pas(await p.A.lire([id(1), id(2)])), {}, "retiré par son auteur, il disparaît");
  assert.equal(p.appels.length, 2);
});

test("ce qui est déjà lu se dit sans rien demander : un dessin, aucun, ou pas encore lu ; jamais celui d'un autre compte", async () => {
  const p = page({ repondre: { titan_moment_traces_v1: { [id(1)]: LIGNE } } });
  assert.equal(p.A.connu(id(1)), undefined);
  await p.A.lire([id(1), id(2)]);
  assert.deepEqual(pas([p.A.connu(id(1)), p.A.connu(id(2)), p.A.connu(id(3)) === undefined]), [LIGNE, null, true]);
  assert.equal(p.appels.length, 1);
  p.w.state.user.id = AUTRE;
  assert.equal(p.A.connu(id(1)), undefined);
});

test("serveur sans la migration : une demande, puis plus rien", async () => {
  const p = page({ repondre: { titan_moment_traces_v1: ABSENTE } });
  assert.deepEqual(pas(await p.A.lire([id(1)])), {});
  await p.A.lire([id(2)]);
  assert.equal(p.appels.length, 1);
  assert.equal(p.A.ouverte(), false);
});

test("hors ligne ou en panne : ce qui est déjà lu reste, le reste se redemande", async () => {
  const p = page({ repondre: { titan_moment_traces_v1: { [id(1)]: LIGNE } } });
  await p.A.lire([id(1)]);
  p.etat.enLigne = false;
  assert.deepEqual(pas(await p.A.lire([id(1), id(2)])), { [id(1)]: LIGNE });
  assert.equal(p.appels.length, 1);
  p.etat.enLigne = true; p.etat.repondre.titan_moment_traces_v1 = { error: { code: "57014", message: "timeout" } };
  assert.deepEqual(pas(await p.A.lire([id(1), id(2)])), { [id(1)]: LIGNE });
  p.etat.repondre.titan_moment_traces_v1 = { [id(2)]: LIGNE };
  assert.deepEqual(pas(await p.A.lire([id(2)])), { [id(2)]: LIGNE });
});

test("un autre compte ne voit rien de ce que le premier a lu, même arrivé en retard", async () => {
  let rendre;
  const p = page({ repondre: { titan_moment_traces_v1: () => new Promise((ok) => { rendre = () => ok({ data: { [id(1)]: LIGNE }, error: null }); }) } });
  const vol = p.A.lire([id(1)]);
  while (!rendre) await new Promise((ok) => setImmediate(ok));
  p.w.state.user.id = AUTRE; rendre();
  assert.deepEqual(pas(await vol), {});
  p.etat.repondre.titan_moment_traces_v1 = {};
  assert.deepEqual(pas(await p.A.lire([id(1)])), {});
  assert.equal(p.appels[1][2], `Bearer jeton-${AUTRE}`);
});

test("l'aperçu : ce que les amis verront, départ caché ou non, ou rien", async () => {
  const p = page({ repondre: { titan_moment_trace_preview_v1: { cut: { ...LIGNE, km: 9.6, s: 2870 }, whole: { ...LIGNE, km: null, s: null }, km: [10.42], min: [52], elsewhere: true } } });
  assert.deepEqual(pas(await p.A.apercu(id(7))), { cache: { dessin: LIGNE, km: 9.6, s: 2870 }, entier: { dessin: LIGNE, km: null, s: null }, reelKm: [10.42], reelMin: [52], ailleurs: true });
  assert.deepEqual(p.appels[0].slice(0, 2), ["titan_moment_trace_preview_v1", { p_log_id: id(7) }]);
  for (const r of [null, { v: 2 }, LIGNE, ABSENTE, { error: { code: "P0001", message: "SOCIAL_RATE_LIMIT" } }]) { p.etat.repondre.titan_moment_trace_preview_v1 = r; assert.equal(await p.A.apercu(id(7)), null); }
  assert.equal(await p.A.apercu("local-1"), null, "une séance pas encore reçue n'a pas d'aperçu");
});

test("retirer : le dessin part de l'écran quand le serveur l'a confirmé, même drapeau fermé", async () => {
  const p = page({ repondre: { titan_moment_traces_v1: partout, titan_moment_trace_remove_v1: true } });
  await p.A.lire([id(1)]);
  assert.equal(await p.A.retirer(id(1)), true);
  assert.deepEqual(pas(await p.A.lire([id(1)])), {});
  assert.equal(p.appels.length, 2, "rien à redemander");
  p.etat.repondre.titan_moment_trace_remove_v1 = { error: { code: "57014", message: "timeout" } };
  await assert.rejects(p.A.retirer(id(2)));
  const ferme = page({ drapeau: false, repondre: { titan_moment_trace_remove_v1: true } });
  assert.equal(await ferme.A.retirer(id(1)), true);
});

test("le dessin : un trait et son bord sombre, son nom pour qui ne le voit pas, jamais plus haut que large", () => {
  const { A } = page();
  const s = A.dessin(LIGNE, { nom: "Tracé de <Lina>" });
  assert.match(s, /^<svg class="tr-amis" viewBox="-\d+ -\d+ \d+ \d+" role="img" aria-label="Tracé de &lt;Lina&gt;"><path class="bord" d="M0 500L1000 0"\/><path d="M0 500L1000 0"\/><\/svg>$/);
  assert.equal(A.dessin({ v: 2 }), "");
  const boite = (d) => A.dessin(d, { nom: "" }).match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
  const [x, , l, h] = boite({ v: 1, w: 300, h: 1000, lines: [[0, 0, 300, 1000]] });
  assert.ok(l >= h * 1.6 && x < 0, "un tracé étroit reste au milieu");
  for (const d of [LIGNE, { v: 1, w: 1000, h: 1, lines: [[0, 0, 1000, 1]] }, { v: 1, w: 300, h: 1000, lines: [[0, 0, 300, 1000]] }]) { const [, , a, b] = boite(d); assert.ok(Math.abs(a / b - 390 / 160) < .02, "la même place pour tous les tracés"); }
});
