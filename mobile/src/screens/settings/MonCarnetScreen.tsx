/* F21 — Réglages › Exporter › Mon carnet: what the file contains, said before it is written; its seal, or why it has none; then the share
   sheet of the phone, where the person saves it. Same words, same order as on the website. */
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { TitanSwitch } from "../../components/Toggle";
import { Format } from "../../core";
import { CarnetCachet } from "../../core/carnet";
import { useAccords } from "../../data/accords";
import { useOwner } from "../../data/auth";
import { carnetLibre, carnetScelle, LIRE_URL, PAGE_NOM, pageDeLecture, promesse, type CarnetPret } from "../../data/carnet";
import { useLogs, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { shareTextFile } from "../../lib/exportFile";
import { useOnline } from "../../lib/network";
import { colors, space } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

type Erreur = "" | "refusSceau" | "refusGros" | "refusPanne" | "garderRate";
const CONTIENT = ["settings.carnet.contient1", "settings.carnet.contient2", "settings.carnet.contient3"] as const;
const REFUS = { refusSceau: "settings.carnet.refusSceau", refusGros: "settings.carnet.refusGros", refusPanne: "settings.carnet.refusPanne", garderRate: "settings.carnet.garderRate" } as const;
const PROMIS = { scelle: "settings.carnet.prouve", sansCle: "settings.carnet.sansCle", horsLigne: "settings.carnet.horsLigne" } as const;

/** The contour lines of the seal. They go with the words, never in their place: hidden from screen readers. */
function Cachet({ empreinte }: { empreinte: string }) {
  const d = CarnetCachet.dessin(empreinte);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden testID="carnet-cachet">
      <Svg width={84} height={84} viewBox={`0 0 ${d.cote} ${d.cote}`}>
        {d.morceaux[0]!.traits.map((trait, i) => <Path key={i} d={trait} stroke={colors.tx} strokeWidth={1.6} fill="none" />)}
      </Svg>
    </View>
  );
}

export function MonCarnetScreen() {
  useLocale();
  const owner = useOwner(), online = useOnline(), { healthAgreed } = useAccords(), { logs, archived } = useLogs(), profile = useProfile().data;
  const [sante, setSante] = useState<boolean | null>(null), [occupe, setOccupe] = useState<"" | "carnet" | "page">(""), [erreur, setErreur] = useState<Erreur>(""), [fait, setFait] = useState<CarnetPret | null>(null), [plus, setPlus] = useState(false);
  const la = useRef(owner), avec = sante ?? healthAgreed, promis = promesse(online);
  // A carnet that arrives once the screen is left, or for another account, is neither shown nor shared.
  useEffect(() => { la.current = owner; return () => { la.current = ""; }; }, [owner]);
  // What was refused for want of a connection is said again only if it is still true.
  useEffect(() => setErreur(""), [promis]);

  const partager = (texte: string) => shareTextFile(`carnet-titan-${Format.dateKey(new Date())}.json`, texte, "application/json");
  async function faire(sans: boolean) {
    if (occupe) return;
    const moi = owner, vise = sans || promis !== "scelle" ? "libre" : "scelle";
    setOccupe("carnet"); setErreur("");
    let pret: CarnetPret | null = null;
    try {
      pret = vise === "scelle" ? await carnetScelle(moi, avec) : await carnetLibre(moi, avec, online, { profile: { username: profile?.username, level: profile?.level, xp: profile?.xp }, trainingLogs: [...logs, ...archived] });
      if (la.current !== moi) return;
      await partager(pret.texte);
      if (la.current !== moi) return;
      setFait(pret);
    } catch (e) {
      if (la.current !== moi) return;
      setErreur(pret || vise === "libre" ? "refusPanne" : (e as { code?: string })?.code === "TROP_GROS" ? "refusGros" : "refusSceau");
    }
    setOccupe("");
  }
  async function garder() {
    if (occupe) return;
    const moi = owner;
    setOccupe("page"); setErreur("");
    try {
      const page = await pageDeLecture();
      if (la.current !== moi) return;
      await shareTextFile(PAGE_NOM, page, "text/html");
    } catch { if (la.current === moi) setErreur("garderRate"); }
    if (la.current === moi) setOccupe("");
  }

  const suite = (
    <View>
      <ListRow title={t("settings.carnet.lire")} detail={t("settings.carnet.lireDetail")} onPress={() => { Linking.openURL(LIRE_URL).catch(() => {}); }} testID="carnet-lire" />
      <ListRow title={t("settings.carnet.garder")} detail={t("settings.carnet.garderDetail")} chevron={false} control={<Icon name="download" size={22} color={colors.tx2} />} onPress={occupe ? undefined : () => void garder()} last testID="carnet-garder" />
    </View>
  );
  const alerte = erreur ? <View accessibilityLiveRegion="assertive" accessibilityRole="alert"><Txt tone="error" testID="carnet-erreur">{t(REFUS[erreur])}</Txt></View> : null;
  if (fait) return (
    <Screen testID="carnet">
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.s4 }} testID={`carnet-fait-${fait.verdict.etat}`}>
        {fait.verdict.etat === "scelle" ? <Cachet empreinte={fait.verdict.empreinte ?? ""} /> : null}
        <View style={{ flex: 1, gap: 4 }} accessibilityLiveRegion="polite">
          <Txt as="row" beside={fait.verdict.etat === "scelle" ? 84 + space.s4 : 0}>{t(fait.verdict.etat === "scelle" ? "settings.carnet.faitScelle" : "settings.carnet.faitLibre")}</Txt>
          <Txt as="secondary">{t("settings.carnet.faitDetail", { count: fait.n })}</Txt>
          {fait.source === "appareil" ? <Txt as="secondary">{t("settings.carnet.faitAppareil")}</Txt> : null}
        </View>
      </View>
      {alerte}
      <Button kind="secondary" icon="download" label={t("settings.carnet.encore")} onPress={() => partager(fait.texte).catch(() => setErreur("refusPanne"))} testID="carnet-encore" />
      {suite}
    </Screen>
  );
  // One sentence, the warning, the health measures, the button. A file that will carry no seal says so here; the rest is behind « En savoir plus » (F39).
  const promesseDite = <Txt as="secondary" testID={`carnet-promesse-${promis}`}>{t(PROMIS[promis])}</Txt>;
  return (
    <Screen testID="carnet">
      <Txt>{t("settings.carnet.intro")}</Txt>
      <Txt as="secondary">{t("settings.carnet.relire")}</Txt>
      <ListRow title={t("settings.carnet.sante")} detail={t("settings.carnet.santeDetail")} last
        control={<TitanSwitch value={avec} onValueChange={setSante} disabled={!!occupe} label={t("settings.carnet.sante")} hint={t("settings.carnet.santeDetail")} testID="carnet-sante" />} />
      {promis === "scelle" ? null : <View style={{ gap: 6 }}>{promesseDite}{!online ? <Txt as="secondary">{t("settings.carnet.appareil")}</Txt> : null}</View>}
      {alerte}
      <Button icon="download" loading={occupe === "carnet"} disabled={!!occupe} label={t(occupe === "carnet" ? "settings.carnet.enCours" : erreur && erreur !== "garderRate" ? "settings.carnet.reessayer" : "settings.carnet.enregistrer")} onPress={() => faire(false)} testID="carnet-enregistrer" />
      {erreur === "refusSceau" || erreur === "refusGros" ? <Button kind="secondary" label={t("settings.carnet.sans")} disabled={!!occupe} onPress={() => faire(true)} testID="carnet-sans" /> : null}
      {plus ? (
        <>
          <View style={{ gap: 6 }} testID="carnet-dedans">
            <Txt as="section">{t("settings.carnet.dedans")}</Txt>
            {CONTIENT.map((k) => <View key={k} style={{ flexDirection: "row", gap: 10 }}><Txt as="secondary" accessible={false}>•</Txt><Txt as="secondary" beside={18} style={{ flex: 1 }}>{t(k)}</Txt></View>)}
            <Txt as="secondary">{t("settings.carnet.absents")}</Txt>
          </View>
          {promis === "scelle" ? <View style={{ gap: 6 }}><Txt as="section">{t("settings.carnet.sceau")}</Txt>{promesseDite}</View> : null}
          {suite}
        </>
      ) : <Button kind="text" label={t("settings.carnet.plus")} onPress={() => setPlus(true)} testID="carnet-plus" />}
    </Screen>
  );
}
