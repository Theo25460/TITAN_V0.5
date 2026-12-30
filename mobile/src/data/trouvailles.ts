/* F25 — the finds and the companion. Every number comes from the journal the phone already holds (core/web/trouvailles.js and compagnon.js, the same
   files as the website): no request, no table. The phone keeps what was found (it never goes back), what was already shown, who goes along and in front
   of which landscape. Nothing is read while « screens.trouvailles » is closed. */
import { useMemo, useSyncExternalStore } from "react";
import { Compagnon, Trouvailles, type CarnetEtat, type CarnetMemoire, type CarnetOptions, type CompagnonEtat, type CompagnonMemoire, type CompagnonOptions, type Milieu } from "../core/trouvailles";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useAuth, useOwner } from "./auth";
import { useFlagConnu } from "./flags";
import { useLogs } from "./hooks";
import { useTaniere } from "./village";
import { useJournalEntier, type AttenteJournal } from "./journal";

// i18n-dynamic: "trouvailles." (i18n/trouvailles.ts ; tests/trouvailles-textes.test.mjs vérifie chaque texte)
export const TROUVAILLES_FLAG = "screens.trouvailles";
export type Decor = "aube" | Milieu;
type Garde = { carnet?: CarnetMemoire; compagnon?: CompagnonMemoire; qui?: string; decor?: string };
const keyOf = (owner: string) => ownerKey("trouvailles", owner);
/** null: not read yet. Until then nothing is « new ». */
let store: { owner: string; garde: Garde | null } = { owner: "", garde: null };
const listeners = new Set<() => void>();
const publish = (next: typeof store) => { store = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
function load(owner: string) {
  if (store.owner === owner) return;
  store = { owner, garde: null };
  void readJSON<Garde>(keyOf(owner), {}).then((garde) => { if (store.owner === owner && !store.garde) publish({ owner, garde: garde && typeof garde === "object" ? garde : {} }); });
}
/** Without room left on the phone the screen works all the same, until it is closed. */
function keep(owner: string, next: Garde) {
  if (store.owner !== owner || !store.garde) return;
  const garde = { ...store.garde, ...next };
  if (JSON.stringify(garde) === JSON.stringify(store.garde)) return;
  publish({ owner, garde });
  void writeJSON(keyOf(owner), garde).catch(() => {});
}
// Erased: nothing is shown nor kept any more. An empty memory instead would let the line of Accueil, still open behind, write it again.
onAccountErased((owner) => { if (store.owner === owner) publish({ owner, garde: null }); });
export const oublierTrouvaillesPourLesEssais = () => { store = { owner: "", garde: null }; };

export type EtatTrouvailles = { carnet: CarnetEtat; compagnon: CompagnonEtat; decor: Decor };
export type VueTrouvailles = {
  /** The village is open: its fox brings the finds, and this is its den. No other animal, and nothing noted about the companion. */ taniere: boolean;
  /** A new phone does not know the notebook yet: why the screen waits, or null. */ attente: AttenteJournal;
  etat: EtatTrouvailles; options: { carnet: CarnetOptions; compagnon: CompagnonOptions }; /** The finds this person has not seen here yet. */ neuves: string[];
  /** Keeps what is earned. The first reading of a whole journal gives everything as already known. */ retenir: (o?: { vu?: boolean }) => void;
  /** The scene of a session was shown. */ montrer: (etat: EtatTrouvailles) => void;
  choisir: (quoi: { qui?: string; decor?: Decor }) => void; decorDe: (e: CarnetEtat) => Decor;
};
/** The game apart: null while its flag is closed, or before the phone has read what it keeps. */
export const useTrouvailles = () => useVue(useFlagConnu(TROUVAILLES_FLAG), false);
/** The same finds, at the den of the village's fox: null until it is built. */
export const useTrouvaillesDuRenard = () => useVue(useTaniere(), true);
function useVue(open: boolean, taniere: boolean): VueTrouvailles | null {
  const owner = useOwner(), { isDiscovery } = useAuth(), { logs } = useLogs();
  if (open && owner) load(owner);
  const { entier, attente: attendre } = useJournalEntier();
  const garde = useSyncExternalStore(subscribe, () => (store.owner === owner ? store.garde : null)), attente = attendre(!!garde?.carnet);
  return useMemo(() => {
    if (!open || !garde) return null;
    const { carnet: m, compagnon: k, qui, decor } = garde, commun = { visiteur: isDiscovery === true, entier };
    const options = { carnet: { ...commun, memoire: m ?? null }, compagnon: { ...commun, memoire: k ?? null, choix: qui } };
    const carnet = Trouvailles.etat(logs, options.carnet), compagnon = taniere ? Compagnon.auVillage() : Compagnon.etat(logs, options.compagnon), decorDe = (e: CarnetEtat) => Trouvailles.decor(e, decor);
    const garder = (e: Pick<EtatTrouvailles, "carnet" | "compagnon">, vu: boolean) => keep(owner, { carnet: Trouvailles.retenir(m, e.carnet, { vue: vu || !m }), ...(!taniere && { compagnon: Compagnon.retenir(k, e.compagnon, { vu: vu || !k }) }) });
    return {
      taniere, attente, etat: { carnet, compagnon, decor: decorDe(carnet) }, options, decorDe,
      neuves: m ? carnet.pages.flatMap((p) => p.trouvailles).filter((x) => x.eue && !m.vues.includes(x.id)).map((x) => x.id) : [],
      retenir: ({ vu = false } = {}) => { if (entier) garder({ carnet, compagnon }, vu); },
      montrer: (e) => garder(e, true),
      choisir: (quoi) => keep(owner, quoi),
    };
  }, [open, taniere, garde, isDiscovery, entier, attente, logs, owner]);
}
