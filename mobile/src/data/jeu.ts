/* F25 — Accueil shows one line of the game, not three: the character (F23), the finds (F25) or the hamlet (F24), whichever is furthest on the way to its
   next step. The rule is the website's (core/web/accueil.js, « jeu »): it gives everyone a turn, from the small memory the phone keeps. */
import { useEffect, useSyncExternalStore } from "react";
import { Personnage, Progress } from "../core";
import { Hameau } from "../core/hameau";
import { Accueil, type JeuMemoire } from "../core/planning";
import { Trouvailles } from "../core/trouvailles";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useOwner } from "./auth";
import { useFlagConnu } from "./flags";
import { useLogs } from "./hooks";
import { HAMEAU_FLAG, useHameau } from "./hameau";
import { PERSONNAGE_FLAG, usePersonnage } from "./personnage";
import { TROUVAILLES_FLAG, useTrouvailles } from "./trouvailles";

export type Jeu = "personnage" | "trouvailles" | "hameau";
type Memoire = JeuMemoire<Jeu>;
const keyOf = (owner: string) => ownerKey("accueil-jeu", owner);
/** null: not read yet, or erased with the account. */
let store: { owner: string; memoire: Memoire | null } = { owner: "", memoire: null };
const listeners = new Set<() => void>();
const publish = (next: typeof store) => { store = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
function load(owner: string) {
  if (store.owner === owner) return;
  store = { owner, memoire: null };
  void readJSON<Memoire>(keyOf(owner), {}).then((memoire) => { if (store.owner === owner && !store.memoire) publish({ owner, memoire: memoire && typeof memoire === "object" ? memoire : {} }); });
}
function garder(owner: string, memoire: Memoire) {
  if (store.owner !== owner || !store.memoire || store.memoire === memoire) return;
  publish({ owner, memoire });
  void writeJSON(keyOf(owner), memoire).catch(() => {});
}
onAccountErased((owner) => { if (store.owner === owner) publish({ owner, memoire: null }); });
export const oublierJeuPourLesEssais = () => { store = { owner: "", memoire: null }; };

/** Which line Accueil shows on this day, or null: nothing open, or something open that the phone has not read yet. */
export function useJeu(jour: string) {
  const owner = useOwner(), { active } = useLogs(), personnage = usePersonnage(), trouvailles = useTrouvailles(), hameau = useHameau();
  const attendus = [[useFlagConnu(PERSONNAGE_FLAG), personnage], [useFlagConnu(TROUVAILLES_FLAG), trouvailles], [useFlagConnu(HAMEAU_FLAG), hameau]], ouvert = attendus.some(([o]) => o);
  if (ouvert && owner) load(owner);
  const memoire = useSyncExternalStore(subscribe, () => (store.owner === owner ? store.memoire : null));
  // A first whole reading keeps what the history has earned, for all three: nothing is announced to someone who already had it.
  useEffect(() => { personnage?.retenir(); }, [personnage]);
  useEffect(() => { trouvailles?.retenir(); }, [trouvailles]);
  useEffect(() => { hameau?.retenir(); }, [hameau]);
  const candidats: { id: Jeu; neuf?: boolean; part?: number | null }[] = [];
  if (personnage) candidats.push(personnage.attente ? { id: "personnage" } : { id: "personnage", neuf: !!personnage.neuve, part: Personnage.part(personnage.etat) });
  if (trouvailles) candidats.push(trouvailles.attente ? { id: "trouvailles" } : { id: "trouvailles", neuf: trouvailles.neuves.length > 0, part: Trouvailles.part(trouvailles.etat.carnet) });
  if (hameau) candidats.push(hameau.attente ? { id: "hameau" } : { id: "hameau", neuf: !!hameau.neuf, part: Hameau.part(hameau.etat) });
  const lu = memoire && attendus.every(([o, vue]) => !o || vue) ? Accueil.jeu(candidats, memoire, { jour, actifs: Progress.activeDays(active).size }) : null;
  // While the journal is still arriving, its count of active days means nothing: the choice is not kept.
  const choix = lu?.id ?? null, aGarder = choix && !(personnage?.attente || trouvailles?.attente || hameau?.attente) ? lu!.memoire : null;
  useEffect(() => { if (aGarder) garder(owner, aGarder); }, [owner, aGarder]);
  return { choix, personnage, trouvailles, hameau };
}
