/* The village in the tests of the app: a server that plays the real rules, like tests/e2e/_village.mjs on the site. */
import { jourVillage, VillageMoteur, type VillageAction, type VillageEtatJeu, type VillageRecus, type VillageSeance } from "../src/core/village";

const copie = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
export const avant = (n: number) => VillageMoteur.plus(jourVillage(), -n);
/** A village after active days and actions: `actifs` counts days since the opening, `il_y_a` days ago. */
export function partieVillage({ il_y_a = 0, actifs = [0], pieces = 500, gestes = [] as [number, VillageAction][], fin = (e: VillageEtatJeu) => e } = {}) {
  const ouvert = avant(il_y_a), jour = (n: number) => VillageMoteur.plus(ouvert, n), seances: VillageSeance[] = actifs.map((n) => ({ jour: jour(n), minutes: 40, cree: jour(n) }));
  let etat = VillageMoteur.nouvelle({ ouvert, graine: 7, pieces });
  const lignes: { day: string; told: unknown[] }[] = [];
  for (let n = 0; n <= il_y_a; n++) {
    const r = VillageMoteur.avancer(etat, seances, jour(n));
    etat = r.etat;
    if (r.evenements.length) lignes.push({ day: jour(n), told: r.evenements });
    for (const [quand, a] of gestes) if (quand === n) etat = VillageMoteur.agir(etat, a).etat;
  }
  return { etat: fin(etat), seances, lignes };
}
/** The journal of the account that says the same days as the server. */
export const journal = (seances: VillageSeance[]) => seances.map((s, i) => ({ id: `s${i}`, client_event_id: `s${i}`, sport: "running", unit: "min", val: s.minutes, date: `${s.jour}T08:00:00.000Z`, created_at: `${s.cree}T09:00:00.000Z`, xp: 40, details: { duration: s.minutes, timezone: "Europe/Paris", client_event_id: `s${i}` }, syncStatus: "confirmed", status: "accepted" }));

/** `mode`: "" works; "echec" no network; "absente" functions unknown; anything else, the refusal of every action. */
export function serveurVillage(depart = partieVillage()) {
  const s = { ...depart, mode: "", /** The memory tree: what the account hides. */ masques: [] as string[], /** What the account received, and TITAN+. */ memoire: { lettres: [], longs: [], pages: [], bilans: [] } as Required<VillageRecus>, plus: false, /** The memory cannot be read. */ muette: false, appels: [] as { nom: string; args: Record<string, unknown> }[], recus: new Set<string>(), vu: {} as unknown, /** « Une blessure ? »: the date the account keeps. */ soin: (depart as { soin?: string }).soin ?? null as string | null };
  return Object.assign(s, {
    gestes: () => s.appels.filter((a) => a.nom === "titan_village_act_v1").map((a) => a.args.p_action as VillageAction),
    rpc(nom: string, args: Record<string, unknown>): { data: unknown; error: { code: string; message: string } | null } {
      s.appels.push({ nom, args });
      const refus = (code: string, message: string) => ({ data: null, error: { code, message } });
      if (s.mode === "echec") return refus("", "Network request failed");
      if (s.mode === "absente") return refus("PGRST202", `Could not find the function public.${nom}`);
      if (nom === "titan_village_seen_v1") { s.vu = args.p_seen; return { data: copie(s.vu), error: null }; }
      if (nom === "titan_village_memory_v1") {
        if (s.muette) return refus("", "Network request failed");
        const p = (args.p_add ?? {}) as { masquer?: string[]; remettre?: string[] } & VillageRecus, m = s.memoire;
        s.masques = [...new Set([...s.masques.filter((x) => !p.remettre?.includes(x)), ...(p.masquer ?? [])])];
        // As on the server: without TITAN+, a letter, a page or a month that is new is left out without a word.
        for (const x of p.longs ?? []) if (!m.longs.some((y) => y.id === x.id)) m.longs.push(x);
        for (const x of p.lettres ?? []) { const la = m.lettres.find((y) => y.id === x.id); if (la) la.choix ??= x.choix; else if (s.plus) m.lettres.push(x); }
        if (s.plus) for (const sorte of ["pages", "bilans"] as const) m[sorte] = [...new Set([...m[sorte], ...(p[sorte] ?? [])])];
        return { data: copie({ ...m, masques: s.masques, plus: s.plus }), error: null };
      }
      if (nom === "titan_village_journal_v1") { const l = s.lignes ?? [], de = Number(args.p_after); return { data: { after: de, total: l.length, lines: copie(l.slice(de, de + Number(args.p_limit))) }, error: null }; }
      const act = nom === "titan_village_act_v1";
      if (act && s.mode) return refus("P0001", s.mode);
      s.etat = VillageMoteur.avancer(s.etat, s.seances, act ? String(args.p_day) : jourVillage()).etat;
      if (act && !s.recus.has(String(args.p_action_id))) {
        try { s.etat = VillageMoteur.agir(s.etat, args.p_action as VillageAction).etat; } catch (e) { return refus("P0001", `VILLAGE_${(e as { code: string }).code}`); }
        s.recus.add(String(args.p_action_id));
        if ((args.p_action as VillageAction).v === "reprendre") s.soin = null;
      }
      return { data: copie({ state: s.etat, seen: s.vu, today: jourVillage(), convalescence: s.soin }), error: null };
    },
  });
}
