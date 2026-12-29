// Un compte fictif, tel que public.export_own_data le rend, avec tout ce qu'un carnet ne doit jamais emporter : amis, messages, cordée, mots
// de coach, adresse, coordonnées. Le mot AUTRUI marque ce qui appartient à quelqu'un d'autre, PRIVE ce qui ne sort que dans l'export complet.
import { createRequire } from "node:module";
import { createHash, generateKeyPairSync, sign } from "node:crypto";

const require = createRequire(import.meta.url);
for (const f of ["format.js", "../training-store.js", "effort.js", "sports-catalog.js", "sports.js", "sport-contracts.js", "../sport-insights.js", "progress.js", "sync-state.js", "session-match.js", "history-ledger.js", "gpx.js", "fuseau.js", "../renaissance-catalog.js", "atlas-moteur.js", "atlas-aube.js", "atlas-partie.js"]) require(`../js/core/${f}`);
export const Migration = require("../js/core/history-migration.js");
export const nacl = (globalThis.nacl = require("../js/vendor/tweetnacl-1.0.3.js"));
export const cles = require("../js/core/carnet-cles.js");
export const Carnet = require("../js/core/carnet-scelle.js");
const ATLAS = require("../js/textes/atlas.js");

export const UID = "0f21f21f-0000-4000-8000-000000000001";
/** Le numéro au hasard que le serveur donne à ce compte (public.titan_carnet_mark_v1). */
export const MARQUE = "5e1c0a9b7d2f4836a1b2c3d4e5f60718";
export const phrase = (cle, v = {}) => { let o = ATLAS; for (const k of cle.split(".")) o = o?.[k]; return String(o ?? cle).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ""); };
export const noms = () => Carnet.nomsDe({ t: phrase });

export const seance = (n, extra = {}) => {
  const id = `${String(n).padStart(8, "0")}-0000-4000-8000-000000000001`, ref = `${(0xa0000000 + n).toString(16)}-0000-4000-8000-000000000001`;
  return { id, user_id: UID, client_event_id: ref, sport: "running", val: 10.2, unit: "km", xp: 120, credits: 12, status: "valid", is_suspicious: false, revision: 1, date: new Date(Date.UTC(2025, 0, 1, 7) + n * 86400000).toISOString(), created_at: new Date(Date.UTC(2025, 0, 1, 9) + n * 86400000).toISOString(), archived_at: null,
    details: { duration: 52, val1: 10.2, val2: 52, note: "Sortie du matin", client_event_id: ref, bio: { rpe: 6, poids: "PRIVE" }, extras: { avg_hr: 148, cadence: 172 }, timezone: "Europe/Paris", serverReward: { xp: 120 }, historical: false }, ...extra };
};
export function compte({ seances = 3 } = {}) {
  const logs = Array.from({ length: seances }, (_, i) => seance(i + 1));
  if (logs[1]) Object.assign(logs[1], { sport: "muscu_gym", val: 4250, unit: "kg", details: { duration: 60, note: "Jambes", exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 100, reps: 5, rir: 2 }], sets: 1, volume: 500 }], bio: { rpe: 8 } } });
  if (logs[2]) logs[2].details = { ...logs[2].details, hasGpx: true, gpxPath: [[48.8584, 2.2945], [48.8585, 2.2946]], gpxStats: { distanceKm: 10.2, movingMinutes: 52, splits: [{ distanceKm: 1, durationSeconds: 305 }], start: { lat: 48.8584, lon: 2.2945 } }, live: { mot: "PRIVE" }, match: { ami: "AUTRUI" }, coachNote: "AUTRUI", route: { name: "PRIVE" } };
  const avant = logs[0] ? structuredClone(logs[0]) : null;
  if (avant) { avant.val = 9; avant.details = { ...avant.details, val1: 9, note: "Sortie", extras: { avg_hr: 171, cadence: 172 } }; }
  return {
    userId: UID, exportedAt: "2026-12-01T00:00:00Z",
    profile: { id: UID, username: "Alix", email: "PRIVE@exemple.test", friend_code: "PRIVE", level: 12, xp: 5400, created_at: "2025-01-01T08:00:00Z", is_admin: false, admin_notes: "PRIVE", suspension_reason: "PRIVE", privacy: { showStats: true } },
    trainingLogs: logs, trainingRevisions: avant ? [{ id: 1, log_id: logs[0].id, user_id: UID, created_at: "2025-01-03T10:00:00Z", snapshot: avant }] : [],
    friendships: [{ username: "AUTRUI" }], messages: [{ sender: "AUTRUI", content: "AUTRUI" }], coachMessages: [{ body: "AUTRUI" }], buddies: [{ name: "AUTRUI" }], cordee: { members: ["AUTRUI"] }, weekCheers: [{ from: "AUTRUI" }],
    privateZones: [{ lat: 48.8584, lon: 2.2945, label: "PRIVE" }], routes: [{ name: "PRIVE", track: [[48.8584, 2.2945]] }], activities: [{ content: "PRIVE" }],
    adventureRewards: [{ world_id: "aube", chapter: 1, earned_at: "2025-02-01T10:00:00Z", source_ids: [] }],
    atlas: { state: { opened: "2025-03-01", state: { elan: 4 } }, elan: [], marks: [{ region: "aube", place: "pont", word: "AUTRUI" }], events: [{ at: "2025-03-02T10:00:00Z", kind: "acte", region: "aube", note: { t: "balise", lieu: "hameau" } }, { at: "2025-03-03T10:00:00Z", kind: "elan", region: null, note: null }] },
  };
}

/** Une paire de clés jetable, fabriquée à chaque passage : aucune vraie clé n'existe dans le dépôt. */
export function cleJetable(extra = {}) {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519"), brute = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  const id = createHash("sha256").update(brute).digest("hex").slice(0, 16);
  return { id, publicKey, privateKey, publiqueBrute: brute, ligne: { id, publique: brute.toString("base64url"), ...extra }, signer: (m) => sign(null, m, privateKey).toString("base64url") };
}
export async function carnetScelle({ brut = compte(), cle = cleJetable(), marque = MARQUE, le = Date.UTC(2026, 11, 1), options = {} } = {}) {
  const contenu = Carnet.composer(brut, { noms: noms(), le, ...options });
  return { cle, contenu, fichier: await Carnet.sceller(contenu, { cle: cle.id, compte: marque, le, signer: cle.signer }) };
}
