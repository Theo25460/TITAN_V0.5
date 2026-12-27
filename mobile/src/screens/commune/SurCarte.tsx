/* La Cordée sur la carte de l'Atlas (N8) : les cairns des relations et leur mot, ce que la Cordée a bâti, le mot de son propre cairn, l'épreuve
   d'un défi. Tout vient en plus : sans réponse du serveur, la carte reste celle d'avant et l'histoire ne dépend jamais des autres. */
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { type ImageSourcePropType, View } from "react-native";
import { Atlas } from "../../core/atlas";
import { Commune, type Mot } from "../../core/commune";
import type { AtlasVue } from "../../data/atlas";
import { ownerRpc } from "../../data/api";
import { type CairnAmi, communeKey, type Ouvrage, refusCommune, useCairns, useCordeeCommune, useGeste } from "../../data/commune";
import { formatDate, t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { Button } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { AdventureSheet } from "../adventure/sheets";
import { enumerer, image, nomOuvrage } from "./mots";
import { Vue } from "./pieces";

/* i18n-dynamic: "commune.mot." */
/** Où se voit un ouvrage de la Cordée : le lieu de l'histoire où il a sa place, et le décalage de sa vignette sur la carte. */
const OU: Record<string, readonly [string, number, number]> = { four: ["hameau", 86, -58], passerelle: ["passerelle", -78, -66], salle: ["refuge", 80, -70] };
export type Signe = { quoi: "cairn" | "ouvrage"; cle: string; lieu: string; x: number; y: number; image?: ImageSourcePropType };
export type DefiEpreuve = { defi: string; epreuve: string };
export type Envoi = { ok: boolean; texte: string };

const monCairn = ({ pack, etat }: AtlasVue, lieu: string) => Atlas.faits(pack, etat)[`libre.${lieu}`] === "cairn";
/** Le dernier de chaque ouvrage : une seule vignette par lieu. `bati` arrive du plus récent au plus ancien. */
const derniers = (bati: Ouvrage[]) => [...new Map([...bati].reverse().filter((o) => OU[o.work]).map((o) => [o.work, o])).values()];
const motDe = (cairns: CairnAmi[], lieu: string) => cairns.find((m) => m.place === lieu && m.who?.me)?.word ?? null;

export function useSurCarte(owner: string, vue: AtlasVue) {
  const lue = useCordeeCommune(owner), lus = useCairns(owner, vue.pack.id), online = useOnline(), qc = useQueryClient(), navigation = useNavigation(), { geste } = useGeste(owner);
  const [ouvert, setOuvert] = useState<Ouvrage | null>(null), { ouverte, bati } = lue, cairns = useMemo(() => (lus.data ?? []).filter((m) => m.kind === "cairn"), [lus.data]), batis = useMemo(() => derniers(bati), [bati]);
  const signes = useMemo<Signe[]>(() => {
    if (!ouverte) return [];
    const lieux = vue.pack.carte.lieux, poses = new Set(cairns.map((m) => m.place));
    for (const k of Object.keys(Atlas.faits(vue.pack, vue.etat))) if (k.startsWith("libre.") && monCairn(vue, k.slice(6))) poses.add(k.slice(6));
    return [
      ...batis.filter((o) => lieux[OU[o.work]![0]]).map((o): Signe => { const [l, x, y] = OU[o.work]!; return { quoi: "ouvrage", cle: o.work, lieu: l, x: lieux[l]![0] + x, y: lieux[l]![1] + y, image: image(o.work, 3, o.decor) }; }),
      ...[...poses].filter((l) => lieux[l]).map((l): Signe => ({ quoi: "cairn", cle: `cairn-${l}`, lieu: l, x: lieux[l]![0] + 40, y: lieux[l]![1] - 12 })),
    ];
  }, [ouverte, vue, cairns, batis]);
  /** Un mot de la liste sur son cairn. Rien ne s'écrit à la main : personne ne peut blesser. */
  const mots = (lieu: string) => {
    const actif = motDe(cairns, lieu) ?? "";
    const poser = async (mot: string) => {
      if (mot === actif) return;
      await geste("cairn", "titan_cairn_word_v1", { p_region: vue.pack.id, p_place: lieu, p_word: mot }, null, { relire: ["cairns"], ...(mot ? { dit: t("commune.carte.cairnPose") } : {}) });
    };
    return { titre: t("commune.carte.cairnMot"), options: [{ id: "", title: t("commune.carte.cairnSans") }, ...Commune.MOTS.map((m: Mot) => ({ id: m, title: t(`commune.mot.${m}`) }))], faire: (mot: string) => { void poser(mot); } };
  };
  /** Ce que la feuille d'un lieu ajoute. `onMot` ouvre la liste des mots. */
  const dansLieu = (lieu: string, onMot: () => void) => {
    if (!ouverte) return null;
    const siens = cairns.filter((m) => m.place === lieu && !m.who?.me).slice(0, 3), ici = Atlas.ici(vue.pack, vue.etat).lieu === lieu, mot = motDe(cairns, lieu), nes = batis.filter((o) => OU[o.work]![0] === lieu), mien = ici && online && monCairn(vue, lieu);
    if (!siens.length && !nes.length && !mien) return null;
    const nom = (m: CairnAmi) => m.who?.name || t("commune.membre");
    return (
      <View testID="feuille-cordee">
        {siens.map((m, i) => <Txt key={m.who?.id ?? i} as="secondary" testID={`cairn-${m.who?.id ?? i}`}>{m.word ? t("commune.carte.cairnDe", { nom: nom(m), mot: t(`commune.mot.${m.word}`) }) : t("commune.carte.cairnMuet", { nom: nom(m) })}</Txt>)}
        {nes.map((o, i) => <ListRow key={o.id} title={nomOuvrage(o.work)} detail={t("commune.carte.bati")} dense last={i === nes.length - 1 && !mien} onPress={() => setOuvert(o)} testID={`bati-${o.work}`} />)}
        {mien ? <ListRow title={t("commune.carte.cairnMot")} detail={mot ? t(`commune.mot.${mot}`) : undefined} dense last onPress={onMot} testID="cairn-mot" /> : null}
      </View>
    );
  };
  /** L'épreuve d'un défi : le serveur rejoue les gestes. Le personnage ne bouge pas, rien ne se gagne. */
  const envoyer = async (d: DefiEpreuve, moves: string[], tool: string): Promise<Envoi> => {
    try {
      await ownerRpc(owner, "titan_defi_result_v1", { p_challenge: d.defi, p: { moves, tool } });
      void qc.invalidateQueries({ queryKey: communeKey(owner, "defis") });
      return { ok: true, texte: t("commune.defis.compte") };
    } catch (e) {
      return { ok: false, texte: online ? refusCommune(e) : t("community.offline") };
    }
  };
  const noms = ouvert ? enumerer((ouvert.names ?? []).map((p) => (p.me ? t("community.common.you") : p.name || t("commune.membre")))) : "";
  const feuille = (
    <AdventureSheet visible={!!ouvert} title={ouvert ? nomOuvrage(ouvert.work) : ""} onClose={() => setOuvert(null)}>
      {ouvert ? (
        <View style={{ gap: 12, paddingTop: 8 }} testID="bati-feuille">
          <Vue source={image(ouvert.work, 3, ouvert.decor)} />
          {ouvert.inscription ? <Txt>{t("commune.cite", { texte: ouvert.inscription })}</Txt> : null}
          {noms && ouvert.finishedAt ? <Txt as="secondary">{t("commune.chronique.par", { noms, jour: formatDate(ouvert.finishedAt, { day: "numeric", month: "long", year: "numeric" }) })}</Txt> : null}
          <Button kind="secondary" label={t("commune.nom")} onPress={() => { setOuvert(null); navigation.navigate("Team"); }} testID="bati-cordee" />
        </View>
      ) : null}
    </AdventureSheet>
  );
  return { ouverte, signes, mots, dansLieu, envoyer, feuille, laisser: ouverte && online ? (epreuve: string) => navigation.navigate("Tabs", { screen: "Community", params: { vue: "defis", epreuve } }) : null, voirDefi: () => navigation.navigate("Tabs", { screen: "Community", params: { vue: "defis" } }) };
}
export type SurCarte = ReturnType<typeof useSurCarte>;
