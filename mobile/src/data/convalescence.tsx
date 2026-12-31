/* « Une blessure ? » (lot K). Health data: one date, kept by the account. On this phone it stays in memory (data/queryClient.ts never writes it down),
   it is in no usage event, no link and no notification. The server decides what it changes; the weeks it covers join the paused weeks.
   Nothing of this exists while the flag « screens.village » is closed, for a visitor, or while the server does not answer. */
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { ConvalescenceRegles } from "../core/convalescence";
import { jourVillage } from "../core/village";
import { Accords } from "../core";
import { useAccords } from "./accords";
import { ownerRpc } from "./api";
import { useAuth } from "./auth";
import { usePrefs, useProfile, useSavePrefs } from "./hooks";
import { queryClient } from "./queryClient";
import { convalescenceKey, relireVillage, useVillageOuvert, type ReponseConvalescence } from "./village";

const lire = (owner: string, on?: boolean) => ownerRpc<ReponseConvalescence>(owner, "titan_convalescence_v1", on === undefined ? {} : { p_on: on });
const dite = (r: ReponseConvalescence) => ({ depuis: ConvalescenceRegles.lisible(r?.convalescence) });

export type Convalescence = {
  /** The person may say it: the village is open, and this is an account. */ ouvert: boolean;
  /** « Une blessure ? » is offered: the account can agree to it alone, or it has already begun. The others have the rest of the village. */ propose: boolean;
  /** The day it began; null when there is none, or while nothing is known. */ depuis: string | null;
  /** The account has answered, or there is nothing to ask. Without a network at the start, the phone does not know: it changes no reminder then. */ su: boolean;
  /** One press. null: nothing changed. pieces: the day the coins are back, when it is not today. */ changer(on: boolean): Promise<{ pieces: string | null } | null>;
};
export function useConvalescence(): Convalescence {
  const { owner, isDiscovery } = useAuth(), { age } = useAccords(), ouvert = useVillageOuvert() && Boolean(owner) && !isDiscovery, busy = useRef(false);
  const { data, error } = useQuery({ queryKey: convalescenceKey(owner ?? ""), queryFn: async () => dite(await lire(owner!)), enabled: ouvert, retry: false }, queryClient), depuis = data?.depuis ?? null, su = !ouvert || data !== undefined || (error as { code?: string } | null)?.code === "PGRST202";
  const changer = useCallback(async (on: boolean) => {
    if (!owner || busy.current) return null;
    busy.current = true;
    try {
      const r = await lire(owner, on), pieces = r.told?.find((e) => e.type === "reprendre")?.pieces ?? null;
      await queryClient.cancelQueries({ queryKey: convalescenceKey(owner) });
      queryClient.setQueryData(convalescenceKey(owner), dite(r));
      void relireVillage(owner);
      void queryClient.invalidateQueries({ queryKey: ["profile", owner] });
      return { pieces: pieces && pieces > jourVillage() ? pieces : null };
    } catch { return null; } finally { busy.current = false; }
  }, [owner]);
  return { ouvert, propose: ouvert && (depuis !== null || Accords.santeSeul({ age_band: age })), depuis: ouvert ? depuis : null, su, changer };
}

/** Each week it covers becomes a paused week, once: none counts as missed. Only weeks are kept, as for any pause: nothing there says why. */
export function ConvalescenceSync() {
  const { depuis } = useConvalescence(), { owner } = useAuth(), profile = useProfile().data, { cadencePauses } = usePrefs(), { mutate } = useSavePrefs(), sent = useRef("");
  const jour = jourVillage(), neuves = depuis && profile ? ConvalescenceRegles.pauses(cadencePauses, depuis, jour) : null, cle = neuves ? JSON.stringify([owner, neuves]) : "";
  useEffect(() => {
    if (!cle || sent.current === cle) return;
    sent.current = cle;
    mutate({ prefs: { cadencePauses: (JSON.parse(cle) as [string, string[]])[1] } });
  }, [cle, mutate]);
  return null;
}
