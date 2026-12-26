/* N2 : les modèles de séance et les exercices à soi. Un changement se voit tout de suite, même sans réseau ; il attend sur le téléphone et
   part au retour du réseau. Les règles (ce qui se garde, ce qui se refuse, qui gagne entre deux appareils) sont dans le module commun
   src/core/web/modeles.js. Tant que le serveur ne connaît pas la bibliothèque, tout reste sur l'appareil et les écrans marchent.
   Deux copies par compte : la bibliothèque, effacée à la déconnexion comme les autres, et ce que le compte n'a pas (pas encore parti, ou
   refusé faute de place), qui n'existe nulle part ailleurs et reste donc, comme une séance non envoyée. */
import { randomUUID } from "expo-crypto";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { Modeles } from "../core";
import type { Bibliotheque, MonExercice, Operation, Refus, Structuree } from "../core/structureTypes";
import { t } from "../i18n";
import { isOnline, onReconnect } from "../lib/network";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { errorMessage } from "../lib/errors";
import { useMessage } from "../ui/Message";
import { ownerRpc, rpcMissing } from "./api";
import { useAuth, useOwner } from "./auth";
import { useServerFlag } from "./flags";
import { useProfile } from "./hooks";

export const STRUCTURE_FLAG = "screens.structure";
/** Une lecture suffit pour dix minutes ; un envoi, lui, part tout de suite. */
const FRAICHE_MS = 10 * 60_000;
export const cles = { copie: (owner: string) => ownerKey("models", owner), attente: (owner: string) => ownerKey("models-pending", owner) };
export type RefusServeur = { code: string; op: Operation; nom: string };

let ouvert = false, titanPlus = false;
let memoire: { owner: string; lib: Bibliotheque; lue: number } | null = null;
const abonnes = new Set<() => void>();
const dire = () => abonnes.forEach((f) => f());
const suivre = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
export const ouvrirStructure = (v: boolean) => { if (v !== ouvert) { ouvert = v; dire(); } };

let ecritures: Promise<unknown> = Promise.resolve();
const range = <T,>(tache: () => Promise<T>): Promise<T> => { const suite = ecritures.then(tache, tache); ecritures = suite.catch(() => {}); return suite; };
/** Ce qui n'est qu'ici d'abord : si le téléphone s'arrête entre les deux, rien de ce que la personne a changé n'est perdu. */
const poser = (owner: string, lib: Bibliotheque) => {
  memoire = { owner, lib, lue: memoire?.owner === owner ? memoire.lue : 0 };
  dire();
  return range(async () => {
    if (memoire?.owner !== owner) return;
    await writeJSON(cles.attente(owner), { attente: lib.attente, gardes: lib.gardes });
    await writeJSON(cles.copie(owner), { ...lib, attente: [], gardes: [] });
  });
};

const lectures = new Map<string, Promise<Bibliotheque>>();
export function chargerModeles(owner: string): Promise<Bibliotheque> {
  if (memoire?.owner === owner) return Promise.resolve(memoire.lib);
  const deja = lectures.get(owner);
  if (deja) return deja;
  const lecture = range(async () => {
    const [copie, attente] = [await readJSON<unknown>(cles.copie(owner), null), await readJSON<unknown>(cles.attente(owner), null)];
    // Ce qui n'est qu'ici est remis par-dessus : après une déconnexion, il ne reste que cela.
    const lib = Modeles.relire({ ...(copie as object | null), ...(attente as object | null), v: 1 }), vue = [...lib.gardes, ...lib.attente].reduce((l, op) => Modeles.appliquer(l, op), lib);
    if (memoire?.owner !== owner) { memoire = { owner, lib: { ...vue, attente: lib.attente, gardes: lib.gardes }, lue: 0 }; dire(); }
    return memoire!.lib;
  }).finally(() => lectures.delete(owner));
  lectures.set(owner, lecture);
  return lecture;
}
/** Le compte change : sa copie quitte la mémoire. */
export function oublierModeles(owner?: string) { if (!owner || memoire?.owner === owner) { memoire = null; dire(); } }
onAccountErased(oublierModeles);

const entiere = (r: unknown) => { const o = (r ?? {}) as { library?: unknown }, b = (o.library ?? o) as { templates?: unknown; exercises?: unknown }; return Array.isArray(b.templates) && Array.isArray(b.exercises); };
let absenteDepuis = 0;
let envoi: { owner: string; suite: Promise<RefusServeur[]> } | null = null;
/** Ce que le compte refuse se dit une fois, d'où que parte l'envoi : un changement, un écran, le retour du réseau. */
let direRefus: ((phrase: string) => void) | null = null;
/** Envoie ce qui attend, puis lit la bibliothèque si elle date. Rend ce que le serveur a refusé. Ne lève rien : ce qui n'est pas parti attend. */
export function envoyerModeles(owner: string, { lire = false }: { lire?: boolean } = {}): Promise<RefusServeur[]> {
  // Un changement fait pendant un envoi repart juste après lui.
  if (envoi?.owner === owner) return envoi.suite.then((r) => (!lire && memoire?.owner === owner && memoire.lib.attente.length && !envoi ? envoyerModeles(owner) : r));
  const suite = (async () => {
    const refus: RefusServeur[] = [];
    let demandee = lire;
    await chargerModeles(owner);
    // Une fonction que le serveur ne connaît pas n'est pas redemandée avant cinq minutes.
    if (!isOnline() || Date.now() - absenteDepuis < 5 * 60_000) return refus;
    try {
      for (let tour = 0; tour < 20 && memoire?.owner === owner; tour++) {
        // Ce qui a changé pendant la réponse d'avant, une lecture comprise, part à ce tour.
        const ops = Modeles.aEnvoyer(memoire.lib);
        if (!ops.length && !demandee && Date.now() - memoire.lue < FRAICHE_MS) break;
        const reponse = ops.length ? await ownerRpc<unknown>(owner, "titan_session_library_save_v1", { p_ops: ops }) : await ownerRpc<unknown>(owner, "titan_session_library_v1", {});
        if (memoire?.owner !== owner || !entiere(reponse)) break;
        const r = Modeles.recu(memoire.lib, reponse, ops);
        demandee = false;
        refus.push(...r.refus);
        memoire.lue = Date.now();
        await poser(owner, r.etat);
      }
    } catch (e) { if (rpcMissing(e)) absenteDepuis = Date.now(); }
    const phrase = memoire?.owner === owner ? refusServeurDit(refus) : "";
    if (phrase) direRefus?.(phrase);
    return refus;
  })().finally(() => { envoi = null; });
  envoi = { owner, suite };
  return suite;
}
/** Pour les essais : la fonction absente est oubliée. */
export const _oublierAbsence = () => { absenteDepuis = 0; };

/** Cinq modèles, vingt avec TITAN+ : la règle du serveur, dite aussi tant qu'il n'a pas répondu. */
export const LIMITES = { libre: 5, plus: 20 };
export const limiteModeles = (lib: Bibliotheque | null, plus: boolean) => Math.max((lib ?? Modeles.VIDE).limits.templates, plus ? LIMITES.plus : LIMITES.libre);
export const avecTitanPlus = (v: boolean) => { titanPlus = v; };
/** Garde un changement sur le téléphone. null : c'est fait ; sinon, pourquoi non. retour : « Annuler » après une suppression. */
export async function changerModeles(owner: string, op: Operation, options?: { retour?: boolean }): Promise<Refus | null> {
  const lib = await chargerModeles(owner), non = Modeles.refus({ ...lib, limits: { ...lib.limits, templates: limiteModeles(lib, titanPlus) } }, op, options);
  if (non) return non;
  await poser(owner, Modeles.appliquer(lib, op));
  return null;
}

/* ---------- Ce que les écrans lisent ---------- */
export const useStructure = () => useSyncExternalStore(suivre, () => ouvert);
const lue = (owner: string) => (memoire?.owner === owner ? memoire.lib : null);
/** La bibliothèque du compte ; null le temps que le téléphone la lise. */
export function useModeles(): Bibliotheque | null {
  const owner = useOwner(), lib = useSyncExternalStore(suivre, () => lue(owner));
  useEffect(() => { if (ouvert && !lib) void chargerModeles(owner).catch(() => {}); }, [owner, lib]);
  return lib;
}

export const refusDit = (code: Refus, lib: Bibliotheque | null, quoi: "template" | "exercise" = "template") => {
  if (code === "plein") return quoi === "template" ? t("modeles.refus.plein", { count: limiteModeles(lib, titanPlus) }) : t("modeles.refus.exercicePlein", { count: (lib ?? Modeles.VIDE).limits.exercises });
  if (code === "pris") return t(quoi === "template" ? "modeles.refus.pris" : "modeles.refus.exercicePris");
  return t(code === "sansNom" ? "modeles.refus.sansNom" : "modeles.refus.vide");
};

/** Pourquoi on ne peut pas en créer un de plus ; vide quand il reste de la place. */
export const listePleine = (lib: Bibliotheque | null) => ((lib?.templates.length ?? 0) >= limiteModeles(lib, titanPlus) ? refusDit("plein", lib) : "");

/** Ce que le compte n'a pas pris. */
function refusServeurDit(refus: RefusServeur[]): string {
  const r = refus.find((x) => x.nom);
  return r ? t(r.code === "FULL" ? "modeles.refus.comptePlein" : r.code === "OLDER" ? "modeles.refus.autreAppareil" : "modeles.refus.serveur", { nom: r.nom }) : "";
}

/** Changer la bibliothèque : l'écran voit le changement tout de suite, l'envoi suit. Rend la phrase d'un refus, vide quand c'est fait. */
export function useChangerModeles() {
  const owner = useOwner();
  return useCallback(async (op: Operation, options?: { retour?: boolean }): Promise<string> => {
    let non: Refus | null;
    try { non = await changerModeles(owner, op, options); } catch (e) { return errorMessage(e); }
    if (non) return refusDit(non, lue(owner), op.do.startsWith("template") ? "template" : "exercise");
    void envoyerModeles(owner);
    return "";
  }, [owner]);
}
export const garderModele = (title: string, structure: Structuree, id: string = randomUUID()): Operation => ({ do: "template", id, title: title.trim(), structure, at: Date.now() });
export const retirerModele = (id: string): Operation => ({ do: "template_remove", id, at: Date.now() });
export const garderExercice = (e: Omit<MonExercice, "id"> & { id?: string }): Operation => ({ ...e, do: "exercise", id: e.id ?? randomUUID(), at: Date.now() });
export const retirerExercice = (id: string): Operation => ({ do: "exercise_remove", id, at: Date.now() });

/* ---------- Au démarrage ---------- */
/** Posé une fois dans App : lit le drapeau du compte, charge sa bibliothèque, puis l'envoie au retour du réseau et de l'application. */
export function ModelesSync() {
  const { owner } = useAuth();
  return owner ? <CompteModeles key={owner} owner={owner} /> : null;
}
function CompteModeles({ owner }: { owner: string }) {
  const drapeau = useServerFlag(STRUCTURE_FLAG), plus = useProfile().data?.is_elite === true, message = useMessage();
  useEffect(() => { direRefus = (text) => message({ text }); return () => { direRefus = null; }; }, [message]);
  useEffect(() => { avecTitanPlus(plus); }, [plus]);
  useEffect(() => { ouvrirStructure(drapeau); }, [drapeau]);
  useEffect(() => () => { ouvrirStructure(false); oublierModeles(owner); }, [owner]);
  useEffect(() => {
    if (!drapeau) return;
    const partir = () => void envoyerModeles(owner).catch(() => {});
    partir();
    const reseau = onReconnect(partir), retour = AppState.addEventListener("change", (s) => { if (s === "active") partir(); });
    return () => { reseau(); retour.remove(); };
  }, [drapeau, owner]);
  return null;
}
