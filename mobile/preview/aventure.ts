/* Preview only: what the server would answer to the screens of the adventure (the map, the notebook, the encounters, the camp, the
   letters). `#Adventure&state=…` keeps its meaning; `#Adventure?monde=marees&balise=4&jours=1` puts one beacon under way. */
import type { AdventureSnapshot } from "../src/core/types";
import { previewState } from "./state";

const MINE = ["Adventure", "World", "Sentiers", "Carnet", "Rencontres", "Camp", "Capsules"];
export const aventure = MINE.includes(previewState.route);
const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const day = (days: number) => at(days).slice(0, 10);
const p = previewState.params;

/** One beacon under way (`monde`, `balise`, `jours`, `cible`, `effort`), or the whole snapshot as it is. */
export function etape(s: AdventureSnapshot): AdventureSnapshot {
  if (!aventure || !p.monde) return s;
  const chapter = Number(p.balise ?? 4), target = Number(p.cible ?? 3), effort = Number(p.effort ?? 0);
  return { ...s, selected_world: p.monde, campaigns: s.campaigns.map((c) => (c.id === p.monde
    ? { ...c, chapter, route: p.chemin === "journal" ? "journal" : "rhythm", started_at: chapter ? at(-6) : null, target, effort_target: effort, evidence: { days: Number(p.jours ?? 1), effort: Number(p.minutes ?? 0), source_ids: [] } } : c)) } as AdventureSnapshot;
}

const TARGET = 15;
function rencontre(world: string) {
  const earned = p.rencontre === "choix" ? [1] : [1, 2];
  return { version: 1, owner: "owner-a", world, active: p.rencontre !== "aucune", chapter: 9, target: TARGET, days: 3, effort: 50, familyTitles: [],
    rewards: earned.map((ordinal) => ({ ordinal, choice: ordinal === 2 ? 0 : null, earnedAt: at(-3) })),
    milestones: Array.from({ length: 18 }, (_, i) => ({ ordinal: i + 1, arc: Math.floor(i / 6) + 1, chapter: Math.ceil((i + 1) / 2), kind: "x", effortTarget: (i + 1) * TARGET, daysTarget: Math.ceil((i + 1) / 2), ready: i === earned.length, earned: i < earned.length })),
    branchContract: 1, guardianContract: 1, guardian: { state: "none" },
    branch: earned.length === 1 ? { state: "entered", pilot: "aube-arc1", version: 1, enteredAt: at(-1) } : { state: "confirmed", pilot: "aube-arc1", version: 1, route: "corniche", effortSince: 20, daysSince: 1, clue: null,
      steps: [{ ordinal: 3, kind: "scene", effortTarget: 15, daysTarget: 1, branchReady: true, earned: false }, { ordinal: 4, kind: "clue", effortTarget: 30, daysTarget: 2, branchReady: false, earned: false }] } };
}
const quest = (id: string, from: string, to: string, state: string, clues: object[]) => ({ id, version: 1, from, to, state, clue: state === "locked" ? null : (clues[0] as { id: string }).id, clues, attempts: 0, daysTarget: 1 });

export function reponse(name: string, args: Record<string, unknown>): unknown {
  if (!aventure || previewState.loading) return null;
  switch (name) {
    case "titan_adventure_campaign_snapshot_v1": return rencontre(String(args.p_world));
    case "titan_adventure_consequences_v1": return { contract: 1, owner: "owner-a", items: [] };
    case "titan_adventure_chronicles_v1": return { contract: 1, owner: "owner-a", rules: 1, arcs: [] };
    case "titan_adventure_quests_v1": return { contract: 1, owner: "owner-a",
      clues: [{ id: "symbole-cerf", chain: "atelier-oublie", version: 1, origin: { world: "aube", route: "ruines", outcome: "serment_restitue", fact: "consequence" }, foundAt: at(-2), destination: "forge", state: "found" }],
      chains: [quest("atelier-oublie", "aube", "forge", "available", [{ id: "symbole-cerf", origin: { world: "aube", route: "ruines", outcome: "serment_restitue", fact: "consequence" }, foundAt: at(-2) }, { id: "cairn-fendu", origin: { world: "aube", route: "corniche", outcome: "passage_rouvert", fact: "consequence" }, foundAt: null }]),
        quest("feux-cote", "marees", "aurores", "locked", [{ id: "carte-phares", origin: { world: "marees", route: "carte", outcome: "chenal_ouvert", fact: "outcome" }, foundAt: null }, { id: "chant-etoiles", origin: { world: "marees", route: "gardienne", outcome: "large_franchi", fact: "outcome" }, foundAt: null }])] };
    case "titan_periodic_quests_v1": return { version: 1, souvenirs: { weeks: 3, months: 1 },
      week: { kind: "constancy", scope: "week", period_start: day(-2), ends_at: at(4), target: { days: 3, sessions: 3 }, progress: { days: 2, sessions: 2 }, complete: false, claimed: false },
      month: { kind: "multisport", scope: "month", period_start: day(-20), ends_at: at(10), target: { days: 6, sports: 3 }, progress: { days: 5, sports: 2 }, complete: false, claimed: false } };
    case "titan_season_v1": return { current: { id: "s1", name: "La saison des lanternes", rules: "Compte tes minutes de sport jusqu’à la fin de la saison.", startsOn: day(-20), endsOn: day(12), state: "running", participants: 1240, joined: true, myMinutes: 320, myDays: 7 }, past: [] };
    case "titan_expedition_titles": return [{ id: "t1", title: "Traverseur des brumes", expedition: "La traversée des brumes", ended_at: at(-40) }];
    case "titan_live_world_v1": return { version: 1, enabled: true, wallet: { eclats: 140, essences: { souffle: 60, acier: 220, prisme: 40, ardeur: 0, seve: 15 } }, buildings: { forge: 2, observatoire: 1 }, collection: [], voies: { force: { sessions: 6, days: 5 }, endurance: { sessions: 3, days: 3 } }, days: 8, distinctVoies: 2 };
    case "titan_capsules_v1": return { delivered: [{ id: "c1", message: "Tiens bon, tu vas y arriver.", months: 6, writtenOn: day(-190), deliverOn: day(-5), opened: p.lettre === "ouverte", then: { minutes: 240, days: 6 }, now: { minutes: 600, days: 11 } }], waiting: [{ id: "c2", months: 12, deliverOn: day(200) }] };
    default: return null;
  }
}
