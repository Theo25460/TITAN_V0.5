/* F23 — the character that grows with the active days. Every number comes from the journal the phone already holds (core/web/personnage.js, the
   same file as the website): no request, no table. The phone keeps three small things: the last piece earned (it never goes back), the last one
   shown (no scene plays twice), and the look chosen here while the Atlas is closed. Nothing is read while « screens.personnage » is closed. */
import { useMemo, useSyncExternalStore } from "react";
import { Personnage, type PersonnageEtat, type PersonnageMemoire, type Piece } from "../core";
import type { AtlasAide } from "../core/atlas";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useAtlas, useAtlasOuvert } from "./atlas";
import { useAuth, useOwner } from "./auth";
import { useServerFlag } from "./flags";
import { useLogs } from "./hooks";
import { useJournalEntier, type AttenteJournal } from "./journal";

export const PERSONNAGE_FLAG = "screens.personnage";
/** The four capes anyone can wear without the Atlas; the others are earned there. The same as js/app/personnage.js. */
export const CAPES = { sarcelle: "#1F5560", garance: "#7A2A2A", ocre: "#9A6B22", mousse: "#46562E" } as const;
export const AIDES: AtlasAide[] = ["aucune", "baton", "bequilles", "fauteuil", "lame"];
export type Cape = keyof typeof CAPES;
export type Look = { aide: AtlasAide; cape: string; couleur: string };
type Garde = { memoire?: PersonnageMemoire; apparence?: { aide?: AtlasAide; cape?: string } };

const keyOf = (owner: string) => ownerKey("personnage", owner);
/** null: not read yet. Until then nothing is « new » and no scene plays. */
let store: { owner: string; garde: Garde | null } = { owner: "", garde: null };
const listeners = new Set<() => void>();
const publish = (next: typeof store) => { store = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
function load(owner: string) {
  if (store.owner === owner) return;
  store = { owner, garde: null };
  void readJSON<Garde | null>(keyOf(owner), null).then((g) => { if (store.owner === owner && !store.garde) publish({ owner, garde: g && typeof g === "object" ? g : {} }); });
}
function keep(owner: string, next: Garde) {
  if (store.owner !== owner || !store.garde) return;
  const garde = { ...store.garde, ...next };
  if (JSON.stringify(garde) === JSON.stringify(store.garde)) return;
  publish({ owner, garde });
  // A full phone forgets a little; the journal gives everything back.
  void writeJSON(keyOf(owner), garde).catch(() => undefined);
}
// Erased: nothing is shown nor kept any more. An empty memory instead would let the line of Accueil, still open behind, write it again.
onAccountErased((owner) => { if (store.owner === owner) publish({ owner, garde: null }); });
export const oublierPersonnagePourLesEssais = () => { store = { owner: "", garde: null }; };

export type Vue = {
  /** A new phone does not know the character yet: why the screen waits, or null. */ attente: AttenteJournal;
  etat: PersonnageEtat; look: Look; /** A piece this person has not looked at yet on this phone. */ neuve: Piece | null; options: { visiteur: boolean; memoire: PersonnageMemoire | null; entier: boolean };
  /** Keeps what is earned; `vue`: the last piece has just been shown. The first reading of a whole journal shows everything as already known. */ retenir: (o?: { vue?: boolean; etat?: PersonnageEtat }) => void; regler: (look: { aide?: AtlasAide; cape?: Cape }) => void; atlas: boolean;
};
/** null while the flag is closed, or before the phone has read what it keeps. */
export function usePersonnage(): Vue | null {
  const owner = useOwner(), { isDiscovery } = useAuth(), open = useServerFlag(PERSONNAGE_FLAG), { logs } = useLogs();
  const atlas = useAtlasOuvert(), { vue: partie } = useAtlas();
  if (open && owner) load(owner);
  const { entier, attente: attendre } = useJournalEntier();
  const garde = useSyncExternalStore(subscribe, () => (store.owner === owner ? store.garde : null));
  const attente = attendre(Number.isInteger(garde?.memoire?.acquis));
  return useMemo(() => {
    if (!open || !garde) return null;
    const options = { visiteur: isDiscovery === true, memoire: garde.memoire ?? null, entier };
    const etat = Personnage.etat(logs, options), seuil = etat.rang ? Personnage.PIECES[etat.rang - 1]!.jours : 0;
    const perso = atlas ? partie?.etat.perso : garde.apparence, couleur = (atlas && partie ? partie.pack.capes[perso?.cape ?? ""]?.couleur : undefined) ?? CAPES[perso?.cape as Cape];
    return {
      attente, etat, options, atlas, look: { aide: AIDES.includes(perso?.aide as AtlasAide) ? perso!.aide as AtlasAide : "aucune", cape: couleur ? perso!.cape! : "sarcelle", couleur: couleur ?? CAPES.sarcelle },
      neuve: garde.memoire && etat.entier && seuil > garde.memoire.vu ? etat.piece : null,
      retenir: (o = {}) => { const e = o.etat ?? etat; if (e.entier) keep(owner, { memoire: Personnage.retenir(garde.memoire, e, { vue: o.vue === true || !garde.memoire }) }); },
      regler: (look) => keep(owner, { apparence: { ...garde.apparence, ...look } }),
    };
  }, [open, garde, isDiscovery, entier, attente, logs, atlas, partie, owner]);
}
