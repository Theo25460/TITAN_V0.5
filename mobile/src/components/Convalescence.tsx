/* « Une blessure ? » (lot K): the line of Accueil and Profile, the sheet, and the question after a session. The same words and the same order as
   js/app/convalescence.js. What stops is said before; one button, which is also the agreement to keep the date. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { ConvalescenceRegles } from "../core/convalescence";
import { jourVillage } from "../core/village";
import { useConvalescence } from "../data/convalescence";
import { t } from "../i18n";
import { jourProche } from "../screens/village/mots";
import { radius } from "../theme/tokens";
import { Button } from "../ui/Button";
import { useMessage } from "../ui/Message";
import { ListRow } from "../ui/Rows";
import { LocalSheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import { ask } from "./Dialog";

/* eslint-disable @typescript-eslint/no-require-imports */
const PLATRE = require("../../assets/convalescence/platre-1.webp") as number, VIGNETTE = require("../../assets/convalescence/platre-1-petit.webp") as number;
/* eslint-enable @typescript-eslint/no-require-imports */

/** The two presses, and what is said after. false: nothing changed. */
function useGestes() {
  const { depuis, changer } = useConvalescence(), message = useMessage();
  const commencer = useCallback(async () => {
    const r = await changer(true);
    message({ text: t(r ? "convalescence.commence" : "convalescence.echec") });
    return Boolean(r);
  }, [changer, message]);
  const reprendre = useCallback(async () => {
    const r = await changer(false);
    message({ text: !r ? t("convalescence.echec") : [t("convalescence.repris"), r.pieces ? t("convalescence.retour", { jour: jourProche(r.pieces, jourVillage()) }) : ""].filter(Boolean).join(" ") });
    return Boolean(r);
  }, [changer, message]);
  return { depuis, commencer, reprendre };
}

/** « Tu te reposes », « Je reprends », or nothing. */
export function LigneConvalescence() {
  const { depuis, reprendre } = useGestes(), [envoie, setEnvoie] = useState(false);
  if (!depuis) return null;
  return (
    <View testID="convalescence-ligne">
      <ListRow last visual={<Image source={VIGNETTE} style={styles.petit} accessible={false} />} visualWidth={44} title={t("convalescence.ligne")}
        control={<Button kind="text" label={t("convalescence.reprendre")} disabled={envoie} testID="convalescence-reprendre" onPress={() => { setEnvoie(true); void reprendre().finally(() => setEnvoie(false)); }} />} />
    </View>
  );
}

/** Before: what stops, then one button. During it: the same sheet offers to come back. */
export function FeuilleBlessure({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { depuis, commencer, reprendre } = useGestes(), [envoie, setEnvoie] = useState(false);
  const faire = (geste: () => Promise<boolean>) => { setEnvoie(true); void geste().then((oui) => { if (oui) onClose(); }).finally(() => setEnvoie(false)); };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t(depuis ? "convalescence.ligne" : "convalescence.rangee")} footer={depuis
      ? <Button label={t("convalescence.reprendre")} disabled={envoie} onPress={() => faire(reprendre)} testID="convalescence-feuille-reprendre" />
      : <View style={{ gap: 8 }}>
          <Button label={t("convalescence.commencer")} disabled={envoie} onPress={() => faire(commencer)} testID="convalescence-commencer" />
          <Txt as="legend" style={{ textAlign: "center" }}>{t("convalescence.accord")}</Txt>
        </View>}>
      <View style={{ gap: 12 }}>
        <Image source={PLATRE} style={styles.image} resizeMode="contain" accessible accessibilityLabel={t("convalescence.image")} />
        {depuis ? <Txt as="text">{t("convalescence.pendant")}</Txt> : <>
          <Txt as="text">{t("convalescence.phrase")}</Txt>
          <Txt as="text">{t("convalescence.pieces")}</Txt>
        </>}
        <Txt as="secondary">{t("convalescence.sante")}</Txt>
        {depuis ? null : <Txt as="secondary">{t("convalescence.date")}</Txt>}
      </View>
    </LocalSheet>
  );
}

/** Once a session the account has confirmed: « Tu reprends ? ». « Pas encore » changes nothing. libre: no scene is being shown above. */
export function TuReprends({ eventId, libre }: { eventId: string; libre: boolean }) {
  const { depuis } = useConvalescence();
  return depuis ? <Question depuis={depuis} eventId={eventId} libre={libre} /> : null;
}
function Question({ depuis, eventId, libre }: { depuis: string; eventId: string; libre: boolean }) {
  const { reprendre } = useGestes(), posee = useRef("");
  useEffect(() => {
    if (!libre || posee.current === eventId) return;
    posee.current = eventId;
    const jour = jourVillage(), le = ConvalescenceRegles.piecesLe(depuis, jour);
    void ask(t("convalescence.question.titre"), le ? t("convalescence.question.attend", { jour: jourProche(le, jour) }) : t("convalescence.question.paye"), { confirmLabel: t("convalescence.question.oui"), cancelLabel: t("convalescence.question.non"), plain: true })
      .then((oui) => (oui ? reprendre() : false));
  }, [depuis, libre, eventId, reprendre]);
  return null;
}

const styles = StyleSheet.create({
  petit: { width: 44, height: 58, borderRadius: radius.r1 },
  image: { width: "100%", height: 240 },
});
