/* What the screens of the Atlas share: play an action and say what came of it, in one sentence at most. */
import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useRef } from "react";
import type { AtlasAction, AtlasEvent, AtlasPack, AtlasEtatJeu } from "../../core/atlas";
import { Atlas, dit } from "../../core/atlas";
import { agirAtlas, useAtlas } from "../../data/atlas";
import { useOwner } from "../../data/auth";
import { getLocale } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { useMessage } from "../../ui/Message";

export function useJeu() {
  const owner = useOwner(), say = useMessage(), navigation = useNavigation();
  /** Plays an action; null when it was refused, and then the person has been told. */
  const jouer = useCallback((action: AtlasAction): AtlasEvent[] | null => {
    try { return agirAtlas(owner, action); } catch (e) {
      say({ text: dit(String((e as { code?: string })?.code ?? "").startsWith("ATLAS_") ? "fait.annule" : "fait.erreur") });
      return null;
    }
  }, [owner, say]);
  /** The chapter first, then what was found, then the beacon. */
  const annoncer = useCallback((events: AtlasEvent[]) => {
    const of = (t: string) => events.filter((e) => e.t === t);
    if (of("chapitre").length) { haptic("success"); say({ text: dit("fait.chapitre"), action: { label: dit("fait.savoir"), onPress: () => navigation.navigate("AtlasPersonnage") } }); }
    else if (of("objet").length) say({ text: dit("fait.objet", { objet: of("objet").map((e) => dit(`objet.${e.id}`)).join(", ") }) });
    else if (of("balise").length) { haptic("success"); say({ text: dit("fait.balise") }); }
  }, [navigation, say]);
  return { jouer, annoncer };
}
/** An action refused by the account after it was shown: said once, wherever the person is in the Atlas. */
export function useRefus() {
  const { annule } = useAtlas(), say = useMessage(), last = useRef(annule);
  useEffect(() => { if (annule > last.current) say({ text: dit("fait.annule") }); last.current = annule; }, [annule, say]);
}
/** How far the region is: its beacons, then its gate. */
export const avancee = (pack: AtlasPack, etat: AtlasEtatJeu) => (Atlas.vrai(pack, etat, `balise.${pack.porte}`) ? dit("carte.finie") : Atlas.balises(pack, etat) >= pack.balisesPorte ? dit("carte.porteOuverte") : dit("carte.balises", { count: Atlas.balises(pack, etat) }));
export const elan = (n: number) => dit("feuilleBas.cout", { n });
/** The cost at the end of a row: a figure and its unit, or the chevron of a row that costs nothing. */
export const cout = (n?: number) => (n ? { value: String(n), unit: dit("carte.elan", { n: "" }).trim(), chevron: false } : {});
export const nomDe = (nom: string) => nom || dit("perso.anonyme");
/** Inside a sentence, French and English write a name without its capital; German nouns keep theirs. */
export const dedans = (text: string) => (getLocale() === "de" ? text : text.charAt(0).toLocaleLowerCase(getLocale()) + text.slice(1));
/** What the Momentum in hand can do now (AtlasPartie.idee), in words. */
export const ideeAtlas = ({ k, id }: { k: string; id?: string }) => (k === "ouvrage" ? dit(`ouvrage.${id}`) : k === "balise" ? dit("feuilleBas.allumer") : dit(k === "chemin" ? "bilan.chemin" : "bilan.epreuve"));
