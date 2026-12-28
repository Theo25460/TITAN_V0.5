/* F15 — le cairn : ce que l'application lit, ce qu'elle envoie du journal, et le peu qu'elle retient. Derrière « screens.cairn » et la Cordée
   commune, fermés : rien n'est demandé. Même logique que js/app/cairn-suivi.js. Un serveur sans titan_cairn_v1 n'affiche rien.
   Aucune file à part : le journal du compte est comparé à ce que le serveur a déjà, et ce qui manque part. Une séance faite hors ligne pose sa
   pierre quand le serveur l'a reçue ; un double envoi ne pose rien de plus. Le chiffre ne part que si quelqu'un peut le lire. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { HistoryWindow } from "../core";
import { Cairn, type VueCairn } from "../core/cairn";
import type { TrainingLog } from "../core/types";
import { isOnline } from "../lib/network";
import { ownerKey, readJSON, remove, writeJSON } from "../lib/storage";
import { ownerRpc } from "./api";
import { communeKey, ouRien, useLecture, type Geste } from "./commune";
import { useServerFlag } from "./flags";
import { coverageOf } from "./historyCoverage";

export const CAIRN_FLAG = "screens.cairn";
const cairnKey = (owner: string) => communeKey(owner, "cairn");

export function useCairn(owner: string, active = true) {
  const drapeau = useServerFlag(CAIRN_FLAG), l = useLecture<VueCairn>(owner, cairnKey(owner), () => ouRien<VueCairn>(owner, "titan_cairn_v1"), drapeau && active);
  return { ...l, /** Le serveur connaît le cairn, et il a répondu. */ ouverte: l.lue && l.data !== null, ferme: !drapeau || (l.lue && l.data === null), cairn: l.data?.cairn ?? null, groupe: l.data?.crew ?? null };
}
export type LuCairn = ReturnType<typeof useCairn>;

/** Le journal de ce téléphone remonte jusqu'à cet instant : sans cela, aucun nouveau mot ne se calcule. */
export const suiviCairn = (owner: string, vue: VueCairn | null, logs: TrainingLog[]) => Cairn.suivi(vue, logs, { couvre: (t) => HistoryWindow.covers(coverageOf(owner), t) !== false });

/* ---------- Ce téléphone retient, pour ce compte, jusqu'à quel jour une séance peut encore poser sa pierre ---------- */
const bornes = new Map<string, string>(), ecoute = new Set<() => void>();
const cle = (owner: string) => ownerKey("cairn", owner), dire = () => ecoute.forEach((f) => f());
function retenir(owner: string, vue: VueCairn | null) {
  const c = vue?.cairn, jour = c?.mine ? new Date(Date.parse(c.endsOn) + (Cairn.REGLES.retardJours + 1) * 86_400_000).toISOString().slice(0, 10) : "";
  if (bornes.get(owner) === jour) return;
  bornes.set(owner, jour); dire();
  void (jour ? writeJSON(cle(owner), jour) : remove(cle(owner))).catch(() => { /* sans stockage, la pierre se pose à la prochaine visite du cairn */ });
}
/** Une mesure est choisie et ses quatre semaines courent encore : seulement alors l'application lit le cairn hors de sa page. */
export function useCairnCourt(owner: string | null): boolean {
  const jour = useSyncExternalStore((f) => { ecoute.add(f); return () => { ecoute.delete(f); }; }, () => (owner && bornes.get(owner)) || "");
  useEffect(() => { if (owner && !bornes.has(owner)) void readJSON(cle(owner), "").then((j) => { if (!bornes.has(owner)) { bornes.set(owner, String(j)); dire(); } }); }, [owner]);
  return jour >= new Date().toISOString().slice(0, 10);
}

/** Une page qui montre seulement le cairn retient sa date ; le suivi de l'application (SyncManager) lit alors le journal et envoie. */
export function useRetenirCairn(owner: string, vue: VueCairn | null) {
  useEffect(() => { if (vue) retenir(owner, vue); }, [owner, vue]);
}

/* ---------- L'envoi ---------- */
let vol: { owner: string; suite: Promise<VueCairn | null> } | null = null, refuse = "";
/** Rend la réponse du serveur, ou null : rien à dire, hors ligne, ou refusé. Un envoi que le serveur n'a pas pris ne repart pas à l'identique. */
export function envoyerCairn(owner: string, vue: VueCairn | null, logs: TrainingLog[]): Promise<VueCairn | null> {
  const e = isOnline() ? suiviCairn(owner, vue, logs)?.envoi : null, corps = e ? `${owner}:${JSON.stringify(e)}` : "";
  if (vol?.owner === owner) return vol.suite;
  if (!e || corps === refuse) return Promise.resolve(null);
  const suite = ownerRpc<VueCairn | null>(owner, "titan_cairn_note_v1", { p: e })
    .then((neuve) => { if (neuve) refuse = corps; return neuve ?? null; }, (x: { code?: string } | null) => { if (x?.code) refuse = corps; return null; })
    .finally(() => { vol = null; });
  vol = { owner, suite };
  return suite;
}
/** Dès que le journal ou la réponse change, ce que le serveur ignore encore part. */
export function useEnvoiCairn(owner: string, vue: VueCairn | null, logs: TrainingLog[]) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!vue) return;
    let ici = true;
    retenir(owner, vue);
    void envoyerCairn(owner, vue, logs).then((neuve) => { if (neuve && ici) qc.setQueryData(cairnKey(owner), neuve); });
    return () => { ici = false; };
  }, [owner, vue, logs, qc]);
}

/** Une action rend l'état entier. Après elle, un même envoi peut repartir : le chiffre remontré, par exemple. */
export const agirCairn = async (geste: Geste, action: "choose" | "leave" | "show" | "hide", p: Record<string, unknown>, suite?: Parameters<Geste>[4]) => {
  const r = await geste<VueCairn>(`cairn-${action}`, "titan_cairn_act_v1", { p_action: action, p }, "cairn", suite);
  if (r.ok) refuse = "";
  return r;
};
