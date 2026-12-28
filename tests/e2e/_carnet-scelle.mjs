// Outils des parcours du Carnet scellé (mission F21) : un compte de démonstration, un serveur simulé qui suit la migration 20270105330100, et la
// vraie fonction de signature (functions/carnet-sceau.mjs) avec une clé fabriquée à chaque passage. Aucun hôte externe n'est joint.
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { traiter } from "../../functions/carnet-sceau.mjs";
import { fabriquer } from "../../tools/carnet-cle.mjs";
import { Carnet, compte } from "../carnet-fixture.mjs";
import { OWNER } from "../../tools/visual/fixture-connected.mjs";
import { ouvrir } from "./_progres.mjs";

const Accords = createRequire(import.meta.url)("../../js/core/accords.js");
export { Carnet, OWNER };
export const CLE = fabriquer(), MIENNE = "5e1c0a9b7d2f4836a1b2c3d4e5f60718", BASE = "https://base.example.test", JOUR = 864e5;
export const lignes = (cles) => `(typeof window!=="undefined"?window:globalThis).TitanCarnetCles=${JSON.stringify(cles)};`;
/** Une séance comme le serveur la garde. */
export const seance = (n, date, extra = {}) => {
  const id = `00000000-0000-4000-8000-${String(21000 + n).padStart(12, "0")}`;
  return { id, user_id: OWNER, client_event_id: id, sport: "running", category: "cardio", val: 10.2, unit: "km", xp: 120, credits: 12, status: "valid", is_suspicious: false, revision: 1, archived_at: null, date, created_at: date,
    details: { duration: 52, val1: 10.2, val2: 52, note: `Sortie ${n}`, client_event_id: id, bio: { rpe: 6 }, extras: { avg_hr: 148 }, timezone: "Europe/Paris" }, ...extra };
};
export const ilYA = (jours, heure = 7) => { const d = new Date(Date.now() - jours * JOUR); d.setUTCHours(heure, 12, 0, 0); return d.toISOString(); };

/** L'état du serveur, partagé entre l'export, l'import et la relecture du journal. */
export function serveur({ logs, marque = MIENNE, migration = true, budget = 5000 } = {}) {
  const s = { logs, lots: [], appels: [], budget, marque, scelle: 200, dernier: null, avance: 0 };
  const vue = (b) => {
    const r = Object.values(b.rangs), n = (o) => r.filter((x) => x.outcome === o).length, reasons = {};
    for (const x of r) if (x.reason) reasons[x.reason] = (reasons[x.reason] || 0) + 1;
    const { rangs, ...reste } = b;
    return { ...reste, done_rows: r.length, next_row: Math.max(0, ...r.map((x) => x.row)) + 1, counts: { added: n("added"), linked: n("linked"), duplicate: n("duplicate"), skipped: n("skipped"), review: 0 }, reasons };
  };
  const ouvrirLot = (format) => ({ p_file_hash, p_total, p_file_name }) => {
    if (format === "titan_carnet") for (const x of s.lots) if (x.file_hash === p_file_hash && x.status === "done") x.file_hash = `rendu-${x.id}`;
    let b = s.lots.find((x) => x.file_hash === p_file_hash && x.status !== "withdrawn");
    const repris = Boolean(b);
    if (!b) s.lots.push(b = { id: randomUUID(), format, file_hash: p_file_hash, file_name: p_file_name, total_rows: p_total, status: "open", created_at: new Date().toISOString(), rangs: {} });
    return { ...vue(b), resumed: repris };
  };
  const ranger = (recentes) => ({ p_batch, p_items, p_mark }) => {
    const b = s.lots.find((x) => x.id === p_batch);
    let processed = 0, limited = false;
    for (const it of p_items) {
      if (b.rangs[it.row]) continue;
      const t = Date.parse(it.startedAt), tard = it.startedAt && t > Date.now() + s.avance - 30 * JOUR && !(recentes && p_mark === s.marque);
      const ici = recentes && it.skip === "recent" && s.logs.find((l) => l.client_event_id === it.ref);
      if (ici) { b.rangs[it.row] = { row: it.row, outcome: "duplicate", log_id: ici.id }; processed++; continue; }
      if (it.skip || tard) { b.rangs[it.row] = { row: it.row, outcome: "skipped", reason: it.skip || "recent" }; processed++; continue; }
      const meme = s.logs.find((l) => l.sport === it.sport && Math.abs(Date.parse(l.date) - t) < 30 * 60000);
      if (meme) { b.rangs[it.row] = { row: it.row, outcome: "linked", log_id: meme.id }; processed++; continue; }
      if (s.budget <= 0) { limited = true; break; }
      s.budget--;
      const id = randomUUID();
      s.logs.push({ ...seance(0, it.startedAt), id, client_event_id: id, sport: it.sport, val: it.value ?? it.km ?? it.minutes, unit: it.unit || "min", xp: 0, credits: 0, created_at: new Date().toISOString(), details: { ...(it.details || {}), duration: it.minutes, note: it.note, historical: true } });
      b.rangs[it.row] = { row: it.row, outcome: "added", log_id: id }; processed++;
    }
    if (Object.keys(b.rangs).length >= b.total_rows) b.status = "done";
    return { ...vue(b), processed, limited, busy: false, replayed: 0 };
  };
  const refus = (message, code = "42501") => ({ __erreur: { message, code } });
  const RPC = {
    journal: () => s.logs,
    export_own_data: () => ({ ...compte({ seances: 0 }), userId: OWNER, profile: { ...compte().profile, id: OWNER, username: "Alix" }, trainingLogs: s.logs, trainingRevisions: [] }),
    titan_import_batches_v1: () => s.lots.map(vue).reverse(),
    titan_import_batch_open_v1: (a) => ouvrirLot(a.p_format)(a),
    titan_import_batch_rows_v1: ranger(false),
    titan_import_batch_v1: ({ p_batch, p_outcome }) => { const b = s.lots.find((x) => x.id === p_batch); return { ...vue(b), rows: Object.values(b.rangs).filter((r) => !p_outcome || r.outcome === p_outcome).slice(0, 200).map((r) => { const l = s.logs.find((x) => x.id === r.log_id); return { ...r, session: l ? { date: l.date, sport: l.sport, val: l.val, unit: l.unit } : null }; }) }; },
    ...(migration ? { titan_carnet_mark_v1: () => s.marque ?? refus("FEATURE_DISABLED"), titan_carnet_open_v1: ouvrirLot("titan_carnet"), titan_carnet_rows_v1: ranger(true) } : { titan_carnet_mark_v1: () => refus("Could not find the function public.titan_carnet_mark_v1", "PGRST202") }),
  };
  s.repondre = (nom, args) => { s.appels.push([nom, args]); return RPC[nom](args || {}); };
  s.noms = Object.keys(RPC);
  /** La vraie fonction, avec sa clé et une base simulée. */
  s.sceller = async (requete) => {
    if (s.scelle !== 200) return Response.json({ ok: false, code: s.scelle === 413 ? "TROP_GROS" : "INDISPONIBLE" }, { status: s.scelle });
    const avant = [globalThis.Netlify, globalThis.fetch], vars = { SUPABASE_URL: BASE, SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fictive", TITAN_CARNET_KEY: CLE.secrete };
    globalThis.Netlify = { env: { get: (n) => vars[n] || "" } };
    globalThis.fetch = async (url, init) => {
      if (!String(url).startsWith(BASE)) return avant[1](url, init);
      const r = s.repondre(new URL(url).pathname.split("/").at(-1), {});
      return r?.__erreur ? Response.json(r.__erreur, { status: r.__erreur.code === "PGRST202" ? 404 : 403 }) : Response.json(r);
    };
    try { const r = await traiter(requete, { cles: [CLE.ligne] }); return new Response(await r.text(), { status: r.status, headers: r.headers }); } finally { globalThis.fetch = avant[1]; if (avant[0] === undefined) delete globalThis.Netlify; else globalThis.Netlify = avant[0]; }
  };
  return s;
}

/** Réglages, avec ce serveur derrière. cles : les clés publiques que le site connaît. */
export async function reglages(t, srv, { drapeau = true, cles = [CLE.ligne], sante = false, chemin = "/reglages#exporter", ...options } = {}) {
  const script = `;(() => { const c = window.titanClient, rpc = c.rpc.bind(c), A = ${JSON.stringify(srv.noms)};
    c.rpc = (nom, a) => { if (!A.includes(nom)) return rpc(nom, a);
      const p = (async () => { if (!navigator.onLine) return { data: null, error: { message: "TypeError: Failed to fetch" } }; const r = await window.__srv(nom, a || {}); return r?.__erreur ? { data: null, error: r.__erreur } : { data: r, error: null }; })();
      p.setHeader = () => p; return p; }; })();`;
  const f = await ouvrir("regulier", "/aujourdhui", { ...options, ajout: script, changer: (d) => {
    d.history = srv.logs;
    for (const o of [d.flags, d.rpc.titan_feature_flags_v1.flags]) o["screens.carnet"] = drapeau;
  } });
  await f.context.addInitScript(([cle, dit]) => { if (dit) localStorage.setItem(cle, dit); else localStorage.removeItem(cle); }, [`titan_accords_v1:${OWNER}`, sante ? JSON.stringify(Accords.repondreSante(true)) : ""]);
  await f.context.exposeFunction("__srv", (nom, a) => srv.repondre(nom, a));
  await f.context.route((u) => u.pathname === "/js/core/carnet-cles.js", (r) => r.fulfill({ contentType: "text/javascript", body: lignes(cles) }));
  await f.context.route("**/.netlify/functions/carnet-sceau", async (r) => {
    const q = r.request(); srv.dernier = q.postData();
    const rep = await srv.sceller(new Request("https://titan.example.test/.netlify/functions/carnet-sceau", { method: "POST", headers: { "content-type": "application/json", Authorization: q.headers().authorization }, body: q.postData() }));
    await r.fulfill({ status: rep.status, contentType: "application/json", body: await rep.text() });
  });
  await f.page.goto(new URL(chemin, f.page.url()).href, { waitUntil: "load" });
  await f.page.waitForFunction(() => window.titanHistoryMigration && window.titanCloudHistoryLoadedAt);
  // Le journal se relit après un import : celui de ce serveur, pas celui de l'ouverture de la page.
  await f.page.evaluate(() => { window.TitanTraining = { ...window.TitanTraining, paginate: async () => ({ logs: await window.__srv("journal", {}) }) }; });
  t.after?.(async () => { await f.context.close(); });
  return f;
}
