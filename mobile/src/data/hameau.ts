/* F24 — the hamlet that comes alive with the active days. Every number comes from the journal the phone already holds (core/web/hameau.js, the
   same file as the website): no request, no table. The phone keeps what is earned (it never goes back), what was already shown, whom the person
   has met, the name of the village and what they placed. Nothing is read while « screens.hameau » is closed. */
import { useMemo, useSyncExternalStore } from "react";
import { Hameau, type HameauEtat, type HameauMemoire, type HameauMouvement, type HameauOptions, type HameauVillage } from "../core/hameau";
import { existeHameau } from "../i18n/hameau";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { agirAtlas, useAtlas, useAtlasOuvert } from "./atlas";
import { useAuth, useOwner } from "./auth";
import { useFlagConnu } from "./flags";
import { useLogs } from "./hooks";
import { useOnline } from "../lib/network";
// i18n-dynamic: "hameau."

export const HAMEAU_FLAG = "screens.hameau";
type Garde = { memoire?: HameauMemoire; village?: HameauVillage; /** Arranged here, not yet given to the account. */ attend?: boolean; parles?: string[]; /** The last session whose small change was seen. */ geste?: string };
const keyOf = (owner: string) => ownerKey("hameau", owner);
/** null: not read yet. Until then nothing is « new ». */
let store: { owner: string; garde: Garde | null } = { owner: "", garde: null };
const listeners = new Set<() => void>();
const publish = (next: typeof store) => { store = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
function load(owner: string) {
  if (store.owner === owner) return;
  store = { owner, garde: null };
  void readJSON<Garde | null>(keyOf(owner), null).then((g) => { if (store.owner === owner && !store.garde) publish({ owner, garde: g && typeof g === "object" ? g : {} }); });
}
/** false when the phone has no room left: the screen says it only when the person was arranging the village. */
async function keep(owner: string, next: Garde): Promise<boolean> {
  if (store.owner !== owner || !store.garde) return false;
  const avant = store.garde, garde = { ...avant, ...next };
  if (JSON.stringify(garde) === JSON.stringify(avant)) return true;
  publish({ owner, garde });
  try { await writeJSON(keyOf(owner), garde); return true; } catch { return false; }
}
onAccountErased((owner) => { if (store.owner === owner) publish({ owner, garde: {} }); });
export const oublierHameauPourLesEssais = () => { store = { owner: "", garde: null }; };

export type HameauNeuf = Extract<HameauMouvement, { genre: "stade" | "habitant" }>;
export type VueHameau = {
  /** A new phone does not know the village yet: why the screen waits, or null. */ attente: "encore" | "horsLigne" | "panne" | null; relire: () => void;
  etat: HameauEtat; options: HameauOptions; garde: Garde; atlas: boolean; /** What this person has not seen here yet. */ neuf: HameauNeuf | null;
  /** Keeps what is earned. The first reading of a whole journal shows everything as already known. */ retenir: (o?: { vu?: boolean; geste?: string }) => void;
  /** The big scene of a session was shown: only what it showed is seen. */ montrer: (etat: HameauEtat, m: HameauMouvement) => void;
  arranger: (village: HameauVillage) => Promise<boolean>; /** The server keeps the village (v2-35): it follows the person to another device. */ compte: boolean;
  /** Gives the account what was arranged here, and keeps here what it received from another device. */ suivre: () => void; rencontrer: (id: string) => void;
};
/** null while the flag is closed, or before the phone has read what it keeps. */
export function useHameau(): VueHameau | null {
  const owner = useOwner(), { isDiscovery } = useAuth(), open = useFlagConnu(HAMEAU_FLAG), { logs, coverage, isError, isFetching, refetch } = useLogs(), online = useOnline();
  const atlas = useAtlasOuvert(), { vue: partie } = useAtlas();
  if (open && owner) load(owner);
  const garde = useSyncExternalStore(subscribe, () => (store.owner === owner ? store.garde : null));
  return useMemo(() => {
    if (!open || !garde) return null;
    const visiteur = isDiscovery === true, entier = visiteur || coverage?.complete === true, m = garde.memoire;
    // Until the screen of the passage (N6) is read, nothing leaves: a first action would say it was.
    const la = atlas && partie && !visiteur ? { etat: partie.etat, sait: partie.base?.hameau === true && !partie.aDire } : null, { village, envoyer } = Hameau.accorder(garde, la);
    const options: HameauOptions = { visiteur, entier, memoire: m ?? null, village, parles: garde.parles ?? [], atlas: atlas ? partie?.etat ?? null : null };
    const etat = Hameau.etat(logs, options), venu = m && etat.habitants.find((id) => !m.vus.includes(id) && existeHameau(`habitant.${id}.nom`));
    return {
      attente: etat.connu ? null : !online ? "horsLigne" : isError && !isFetching ? "panne" : "encore", relire: () => void refetch(),
      etat, options, garde, atlas, neuf: !m ? null : etat.stade > m.vu ? { genre: "stade", id: etat.id, de: m.vu, a: etat.stade } : venu ? { genre: "habitant", id: venu } : null,
      retenir: ({ vu = false, geste } = {}) => { if (entier) void keep(owner, { memoire: Hameau.retenir(m, etat, { vu: vu || !m }), ...(geste ? { geste } : {}) }); },
      montrer: (e, x) => void keep(owner, { memoire: Hameau.apresScene(m, e, x) }),
      compte: la?.sait === true,
      arranger: (v) => keep(owner, { village: v, attend: !visiteur }),
      suivre: () => {
        if (envoyer) {
          // Noted before acting: the action draws the screen again, and comes back here.
          void keep(owner, { village, attend: false });
          try { agirAtlas(owner, { v: "equiper", hameau: village }); } catch { void keep(owner, { attend: true }); /* it waits for the next visit */ }
        }
        else if (la?.etat.hameau && !garde.attend) void keep(owner, { village });
      },
      rencontrer: (id) => void keep(owner, { parles: [...new Set([...(garde.parles ?? []), id])], ...(m && !m.vus.includes(id) ? { memoire: { ...m, vus: [...m.vus, id] } } : {}) }),
    };
  }, [open, garde, isDiscovery, coverage?.complete, logs, atlas, partie, owner, online, isError, isFetching, refetch]);
}
