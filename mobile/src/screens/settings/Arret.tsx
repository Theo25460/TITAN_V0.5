/* Partir de TITAN+ (F3), sur une feuille : la date, ce qui s'arrête, ce qui reste, et la porte du magasin. TITAN n'arrête pas l'abonnement
   lui-même : le magasin l'encaisse. « Résilier » (N10) ouvre le magasin sans passer par ici.
   La même feuille que sur le site (js/app/titan-plus.js) ; sur iPhone, aucun autre
   magasin n'est nommé. */
import { useState } from "react";
import { Linking, View } from "react-native";
import { SHOWS_ADS } from "../../ads/iosAdIds";
import { Icon, type IconName } from "../../components/Icon";
import type { MyPlan } from "../../data/api";
import { useAtelier } from "../../data/hooks";
import { getLocale, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { SITE_URL } from "../../lib/config";
import { localizedWebUrl } from "../../lib/webHub";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { dayOf } from "../community/coachReads";

const futur = (v?: string | null) => (v && Date.parse(v) > Date.now() ? dayOf(v) : "");
/** Ce que le compte sait de l'échéance : une date à venir, ou rien. */
export function useEcheance() { const lu = useAtelier().data?.plus; return { fin: futur(lu?.ends_at), suite: futur(lu?.renews_at) }; }
/** Résilier, d'un toucher, à la taille de « S'abonner » : les abonnements du magasin s'ouvrent. */
export const Resilier = ({ bloque, onPress }: { bloque: boolean; onPress: () => void }) => <Button kind="secondary" label={t("profil.offre.resilier")} disabled={bloque} onPress={onPress} testID="plus-resilier" />;
/** TITAN+ offert par un coach : rien à résilier ni à rembourser. La phrase dit qui l'offre et quand il s'arrête, le bouton mène au coach. */
export const offertPar = (plan: Pick<MyPlan, "coachName"> | null | undefined) => `${t("profil.offre.arret.coach", { coach: plan?.coachName || t("common.inbox.yourCoach") })} ${t("settings.plus.seatBody")}`;
export const VoirCoach = ({ bloque, onPress }: { bloque: boolean; onPress: () => void }) => <Button kind="secondary" label={t("profil.offre.arret.voirCoach")} disabled={bloque} onPress={onPress} testID="plus-coach" />;
/** La page des conditions de vente (/legal_cgu, 4.4). */
const REMBOURSER = "https://support.google.com/googleplay/answer/2479637";
const FINIT: MessageKey[] = ["profil.offre.arret.comparaisons", "profil.offre.arret.pieces"], RESTE: MessageKey[] = ["profil.offre.arret.journal", "profil.offre.arret.aventure", "profil.offre.arret.acquises"];
type Props = { /** Avec une offre Coach, les suivis s'arrêtent aussi. */ plan: Pick<MyPlan, "coach"> | null; magasin: { libelle: string; onPress: () => void } | null; /** L'abonnement se prend sur Google Play : sa page de remboursement s'ouvre d'ici. */ google?: boolean };

export function Arret({ bloque = false, ...p }: Props & { bloque?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Button kind="text" label={t("profil.offre.partir")} disabled={bloque} onPress={() => setOuvert(true)} testID="plus-stop" />
      <LocalSheet visible={ouvert} onClose={() => setOuvert(false)} title={t("profil.offre.arret.titre")}>{ouvert ? <Contenu {...p} fermer={() => setOuvert(false)} /> : null}</LocalSheet>
    </>
  );
}
function Contenu({ plan, magasin, google = false, fermer }: Props & { fermer: () => void }) {
  const { fin, suite } = useEcheance();
  const quand = fin ? t("profil.offre.arret.fin", { jour: fin }) : suite ? t("profil.offre.arret.jusque", { jour: suite }) : t("profil.offre.arret.sansDate");
  const partir = async (faire?: () => void) => { fermer(); await sheetsClosed(); faire?.(); };
  const lien = (libelle: string, url: string, id: string) => <Button kind="text" label={libelle} onPress={() => { Linking.openURL(url).catch(() => {}); }} testID={id} />;
  return (
    <View style={{ gap: layout.section - 8, paddingBottom: 8 }} testID="plus-arret">
      <Txt testID="plus-arret-date">{quand}</Txt>
      <Liste titre={t("profil.offre.arret.finit")} signe="close" lignes={[...FINIT.map((k) => t(k)), ...(plan?.coach ? [t("profil.offre.arret.places")] : []), ...(SHOWS_ADS ? [t("profil.offre.avantages.pub")] : [])]} />
      <Liste titre={t("profil.offre.arret.reste")} signe="check" lignes={RESTE.map((k) => t(k))} />
      <View style={{ gap: 8 }}>
        <Txt as="secondary">{t("profil.offre.arret.magasin")}</Txt>
        {magasin ? <Button label={magasin.libelle} onPress={() => void partir(magasin.onPress)} testID="manage-subscription" /> : null}
        <Txt as="secondary">{t("profil.offre.arret.remboursement")}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 4 }}>
          {google ? lien(t("profil.offre.arret.demander"), `${REMBOURSER}?hl=${getLocale()}`, "plus-arret-remboursement") : null}
          {lien(t("profil.offre.arret.conditions"), localizedWebUrl(`${SITE_URL}/legal_cgu`), "plus-arret-conditions")}
        </View>
      </View>
    </View>
  );
}
const Liste = ({ titre, signe, lignes }: { titre: string; signe: IconName; lignes: string[] }) => (
  <View style={{ gap: 6 }}>
    <Txt as="row" accessibilityRole="header">{titre}</Txt>
    {lignes.map((x) => <View key={x} style={{ flexDirection: "row", gap: 10 }}><View style={{ paddingTop: 2 }}><Icon name={signe} size={20} color={colors.tx2} /></View><Txt style={{ flex: 1 }}>{x}</Txt></View>)}
  </View>
);
