/* F25 — Accueil shows one line of the game, not three: the character (F23), the finds (F25) or the hamlet (F24), whichever has the nearest next step. The
   rule is the website's (core/web/accueil.js, « jeu »). The phone keeps the last day each line was shown, so that a tie gives everyone a turn. */
import { useEffect, useSyncExternalStore } from "react";
import { Accueil } from "../core/planning";
import { Trouvailles } from "../core/trouvailles";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useOwner } from "./auth";
import { useFlagConnu } from "./flags";
import { HAMEAU_FLAG, useHameau } from "./hameau";
import { PERSONNAGE_FLAG, usePersonnage } from "./personnage";
import { TROUVAILLES_FLAG, useTrouvailles } from "./trouvailles";

export type Jeu = "personnage" | "trouvailles" | "hameau";
type Vues = Partial<Record<Jeu, string>>;
const keyOf = (owner: string) => ownerKey("accueil-jeu", owner);
/** null: not read yet, or erased with the account. */
let store: { owner: string; vues: Vues | null } = { owner: "", vues: null };
const listeners = new Set<() => void>();
const publish = (next: typeof store) => { store = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
function load(owner: string) {
  if (store.owner === owner) return;
  store = { owner, vues: null };
  void readJSON<Vues>(keyOf(owner), {}).then((vues) => { if (store.owner === owner && !store.vues) publish({ owner, vues: vues && typeof vues === "object" ? vues : {} }); });
}
function voir(owner: string, id: Jeu, jour: string) {
  if (store.owner !== owner || !store.vues || store.vues[id] === jour) return;
  const vues = { ...store.vues, [id]: jour };
  publish({ owner, vues });
  void writeJSON(keyOf(owner), vues).catch(() => {});
}
onAccountErased((owner) => { if (store.owner === owner) publish({ owner, vues: null }); });
export const oublierJeuPourLesEssais = () => { store = { owner: "", vues: null }; };

/** Which line Accueil shows on this day, or null: nothing open, or something open that the phone has not read yet. */
export function useJeu(jour: string) {
  const owner = useOwner(), personnage = usePersonnage(), trouvailles = useTrouvailles(), hameau = useHameau();
  const attendus = [[useFlagConnu(PERSONNAGE_FLAG), personnage], [useFlagConnu(TROUVAILLES_FLAG), trouvailles], [useFlagConnu(HAMEAU_FLAG), hameau]], ouvert = attendus.some(([o]) => o);
  if (ouvert && owner) load(owner);
  const vues = useSyncExternalStore(subscribe, () => (store.owner === owner ? store.vues : null));
  // A first whole reading keeps what the history has earned, for all three: nothing is announced to someone who already had it.
  useEffect(() => { personnage?.retenir(); }, [personnage]);
  useEffect(() => { trouvailles?.retenir(); }, [trouvailles]);
  useEffect(() => { hameau?.retenir(); }, [hameau]);
  const candidats: { id: Jeu; neuf?: boolean; dans?: number | null }[] = [];
  if (personnage) candidats.push(personnage.attente ? { id: "personnage" } : { id: "personnage", neuf: !!personnage.neuve, dans: personnage.etat.suivante?.reste });
  if (trouvailles) candidats.push(trouvailles.attente ? { id: "trouvailles" } : { id: "trouvailles", neuf: trouvailles.neuves.length > 0, dans: Trouvailles.aChercher(trouvailles.etat.carnet)[0]?.dans });
  if (hameau) candidats.push(hameau.attente ? { id: "hameau" } : { id: "hameau", neuf: !!hameau.neuf, dans: hameau.etat.suivant ? hameau.etat.reste : null });
  const choix = vues && attendus.every(([o, vue]) => !o || vue) ? Accueil.jeu(candidats, vues, jour) : null;
  useEffect(() => { if (choix) voir(owner, choix, jour); }, [owner, choix, jour]);
  return { choix, personnage, trouvailles, hameau };
}
