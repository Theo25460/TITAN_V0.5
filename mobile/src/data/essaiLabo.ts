/* N10 : l'essai d'une analyse du laboratoire, une seule, un jour, sur les séances de la personne. La règle est commune avec le site
   (js/core/offres.js). Rien n'est lu ni gardé avant son geste ; l'essai reste sur ce téléphone. */
import { useCallback, useEffect, useState } from "react";
import { Offres, type Essai } from "../core/offres";
import { ownerKey, readJSON, writeJSON } from "../lib/storage";

export const cleEssai = (owner: string) => ownerKey("lab-trial", owner);

export function useEssaiLabo(owner: string) {
  const [lu, setLu] = useState<{ owner: string; v: Essai | null } | null>(null);
  useEffect(() => {
    let ici = true;
    readJSON<unknown>(cleEssai(owner), null).then((v) => { if (ici) setLu({ owner, v: Offres.essai.lire(v) }); }).catch(() => { if (ici) setLu({ owner, v: null }); });
    return () => { ici = false; };
  }, [owner]);
  // Tant qu'il n'est pas relu, l'essai ne se propose pas : il a pu être pris.
  const connu = lu?.owner === owner, v = connu ? lu.v : null;
  const poser = useCallback(async (suite: Essai | null) => {
    if (!suite) return false;
    try { await writeJSON(cleEssai(owner), suite); } catch { return false; }
    setLu({ owner, v: suite });
    return true;
  }, [owner]);
  return {
    possible: connu && Offres.essai.possible(v), fin: Offres.essai.fin(v), ouvre: (id: string) => Offres.essai.ouvre(v, id),
    commencer: (id: string) => poser(Offres.essai.commencer(v, id)),
    /** Un résultat est à l'écran : le jour commence. Sans résultat, l'essai reste entier. */
    constater: (id: string) => { if (v?.id === id && v.a === null) void poser(Offres.essai.constater(v, id)); },
  };
}
export type EssaiLabo = ReturnType<typeof useEssaiLabo>;
