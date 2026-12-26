/* N7 : la lecture des traces, telle qu'un écran la suit. Peu de sorties se lisent toutes seules ; au-delà, la personne choisit le moment, peut
   arrêter, et garde ce qui est lu. Quitter l'écran, changer de sport ou de compte l'arrête. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Laboratoire, type Contexte } from "../core/laboratoire";
import { onReconnect } from "../lib/network";
import { lireTraces, preparerTraces, SEULES, type AReprendre } from "./laboratoire";

type Etat = { etat: "" | "prepare" | "liste" | "lit" | "rate"; /** les sorties déjà lues */ n: number; /** celles qui restaient au départ */ total: number };
export type Lecture = Etat & { lire: () => void; arreter: () => void; relire: () => void };
const RIEN: Etat = { etat: "", n: 0, total: 0 };

/** `contexte` : ce que l'analyse à l'écran attend ; null quand rien n'est à lire, ou quand l'écran n'est pas devant. */
export function useLecture(owner: string, contexte: Contexte | null): Lecture {
  const [e, setE] = useState<Etat>(RIEN), [tour, setTour] = useState(0);
  const enCours = useRef<AbortController | null>(null), liste = useRef<AReprendre[]>([]), dernier = useRef(contexte);
  /** La lecture avait commencé : après une panne, elle reprend sans être redemandée. */
  const voulue = useRef("");
  dernier.current = contexte;
  const cle = contexte ? [owner, contexte.sport, contexte.semaines, contexte.comparer, contexte.sante, contexte.logs.length].join("|") : "";
  const lire = useCallback(async () => {
    enCours.current?.abort();
    const arret = new AbortController(), aLire = liste.current;
    enCours.current = arret;
    voulue.current = cle;
    const finir = (etat: Etat["etat"], reste: AReprendre[]) => { if (enCours.current !== arret) return; liste.current = reste; setE({ etat, n: 0, total: reste.length }); };
    setE({ etat: "lit", n: 0, total: aLire.length });
    try {
      const { restent } = await lireTraces(owner, aLire, { arret, surUne: (n) => { if (enCours.current === arret) setE({ etat: "lit", n, total: aLire.length }); } });
      // Arrêtée, la suite attend un toucher. Finie, ce qui n'a pas pu être lu se dit.
      if (arret.signal.aborted) voulue.current = "";
      finir(!restent.length ? "" : arret.signal.aborted ? "liste" : "rate", restent);
    } catch { finir("rate", aLire); }
  }, [owner, cle]);
  useEffect(() => {
    setE(RIEN);
    liste.current = [];
    if (!cle || !dernier.current || !Laboratoire.aLire(dernier.current).length) return;
    const arret = new AbortController();
    enCours.current = arret;
    setE({ ...RIEN, etat: "prepare" });
    preparerTraces(owner, dernier.current, arret).then((reste) => {
      if (enCours.current !== arret) return;
      liste.current = reste;
      if (reste.length && (voulue.current === cle || reste.length <= SEULES)) void lire();
      else setE({ etat: reste.length ? "liste" : "", n: 0, total: reste.length });
    }, (raison) => { if (enCours.current === arret && (raison as Error)?.message !== "ANNULE") setE({ ...RIEN, etat: "rate" }); });
    return () => { enCours.current?.abort(); enCours.current = null; };
  }, [cle, tour, owner, lire]);
  const relire = useCallback(() => setTour((n) => n + 1), []);
  // « La lecture reprendra avec le réseau » : elle reprend.
  const rate = e.etat === "rate";
  useEffect(() => { if (!rate) return; const fin = onReconnect(relire); return () => { fin(); }; }, [rate, relire]);
  return { ...e, lire: () => void lire(), arreter: () => enCours.current?.abort(), relire };
}
