/* F24 — the hamlet: what changed at home thanks to sport, the people who live there, and what the person arranged. The same screen as
   js/app/hameau.js on the website. Rules: core/web/hameau.js. It works without the Atlas, without network, and with reduced motion. */
import { useNavigation } from "@react-navigation/native";
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { Hameau, type HameauDecor, type HameauPlace } from "../../core/hameau";
import { useServerFlag } from "../../data/flags";
import { HAMEAU_FLAG, useHameau, type VueHameau } from "../../data/hameau";
import { useLogs } from "../../data/hooks";
import { t } from "../../i18n";
import { ditHameau as dit, existeHameau } from "../../i18n/hameau";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip, TextField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { AdventureSheet } from "../adventure/sheets";
import { direBouge, nomVillage, PlaceVillage, Village, type Bouge } from "./Village";

export function HameauScreen() {
  const vue = useHameau(), navigation = useNavigation(), titre = vue ? nomVillage(vue.etat) : t("hameau.titre");
  const ouvert = useServerFlag(HAMEAU_FLAG);
  useEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  // A link of the website may lead here while the flag is closed: the map is the way in.
  useEffect(() => { if (!ouvert) navigation.navigate("Tabs", { screen: "Adventure" }); }, [navigation, ouvert]);
  return <Screen>{!vue ? null : vue.attente ? <Attente raison={vue.attente} onRetry={vue.relire} /> : <Page vue={vue} />}</Screen>;
}

/** A new phone, before the journal is whole: the room of the picture, and why. An empty village would say that everything was lost. */
function Attente({ raison, onRetry }: { raison: NonNullable<VueHameau["attente"]>; onRetry: () => void }) {
  return (
    <View style={styles.page} testID="hameau">
      <View style={styles.image}><PlaceVillage /></View>
      <View style={{ gap: 8 }} accessibilityLiveRegion="polite">
        <Txt testID={`hameau-attente-${raison}`}>{dit(`attente.${raison}`)}</Txt>
        <Txt as="secondary">{t("hameau.attente.calme")}</Txt>
      </View>
      {raison === "panne" ? <Button kind="secondary" label={t("common.retry")} onPress={onRetry} testID="hameau-reessayer" /> : null}
    </View>
  );
}

function Page({ vue }: { vue: VueHameau }) {
  const { etat, options, neuf, garde, retenir } = vue, { logs, active } = useLogs(), lumiere = Hameau.lumiere();
  const [parle, setParle] = useState<string | null>(null), [arrange, setArrange] = useState(false);
  const derniere = useMemo(() => [...active].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0], [active]), idDerniere = derniere ? String(derniere.client_event_id ?? derniere.id) : undefined;
  /** What this visit shows as new: decided once for each state, then kept while the screen is open. */
  const [visite, setVisite] = useState<{ stade: number; bouge: Bouge | null; depuis: number } | null>(null);
  /** What was shown is no longer new. With an incomplete journal the news is already on screen: it is noted when the rest arrives. */
  const note = useRef<number | null>(null);
  useEffect(() => {
    if (!options.entier || visite?.stade !== etat.stade || note.current === etat.stade) return;
    note.current = etat.stade;
    // Someone who just moved in stays « new » until the person has spoken to them.
    retenir({ vu: visite.bouge?.genre !== "habitant", geste: idDerniere });
  }, [visite, etat.stade, options.entier, idDerniere, retenir]);
  useEffect(() => {
    if (visite?.stade === etat.stade) return;
    const m = !neuf && derniere && garde.geste !== idDerniere ? Hameau.mouvement(derniere, logs, options) : null;
    setVisite({ stade: etat.stade, bouge: neuf ?? (m?.genre === "geste" ? m : null), depuis: neuf?.genre === "stade" ? neuf.de : etat.stade });
  }, [visite, etat.stade, neuf, derniere, idDerniere, garde.geste, logs, options]);
  const { suivre } = vue;
  useEffect(() => { suivre(); }, [suivre]);
  const gens = etat.habitants.filter((id) => existeHameau(`habitant.${id}.nom`)), bouge = visite?.bouge ?? null;
  return (
    <View style={styles.page} testID="hameau">
      <View style={styles.image}><Village etat={etat} lumiere={lumiere} depuis={visite?.depuis} geste={bouge?.genre === "geste" ? bouge.id : null} arrive={bouge?.genre === "habitant" ? bouge.id : null} /></View>
      <View style={{ gap: 8 }}>
        <Txt testID="hameau-phrase">{dit(`etat.${etat.id}`)}</Txt>
        {bouge ? <View accessibilityLiveRegion="polite"><Txt as="row" tone="space" testID={`hameau-neuf-${bouge.genre}`}>{direBouge(bouge)}</Txt></View> : null}
        {!etat.suivant ? <Txt as="secondary" testID="hameau-complet">{t("hameau.complet")}</Txt> : etat.reste === null ? <Txt as="secondary" testID="hameau-incomplet">{t("hameau.incomplet")}</Txt>
          : <Txt as="row" testID="hameau-reste">{t("hameau.reste", { count: etat.reste, suite: dit(`suite.${etat.suivant}`) })}</Txt>}
        {etat.suivant && etat.reste !== null && vue.atlas ? <Txt as="secondary">{t("hameau.ouvrage")}</Txt> : null}
      </View>
      <Section title={t("hameau.gens.titre")} first>
        {gens.length ? gens.map((id, i) => <ListRow key={id} title={dit(`habitant.${id}.nom`)} detail={dit(`habitant.${id}.role`)} onPress={() => setParle(id)} last={i === gens.length - 1} testID={`habitant-${id}`} />) : <Txt as="secondary">{t("hameau.gens.vide")}</Txt>}
      </Section>
      <Button kind="secondary" label={t("hameau.arranger.ouvrir")} onPress={() => setArrange(true)} testID="hameau-arranger" />
      {parle ? <Parler id={parle} vue={vue} onClose={() => { vue.rencontrer(parle); setParle(null); }} /> : null}
      {arrange ? <Arranger vue={vue} onClose={() => setArrange(false)} /> : null}
    </View>
  );
}

/** One or two sentences, then a small scene the person may accept. Nothing is won, nothing is asked twice. */
function Parler({ id, vue, onClose }: { id: string; vue: VueHameau; onClose: () => void }) {
  const { logs } = useLogs(), [mot] = useState(() => Hameau.parole(id, logs, vue.options)), [suite, setSuite] = useState(false), d = (x: string) => dit(`habitant.${id}.${x}`), presente = mot === "arrivee";
  return (
    <AdventureSheet visible title={d("nom")} onClose={onClose}>
      <View style={{ gap: 16 }} testID={`parole-${mot}`}>
        <Txt as="secondary">{d("role")}</Txt>
        <View style={{ gap: 12 }} accessibilityLiveRegion="polite"><Txt as="section">{d(suite ? "suite" : mot)}</Txt>{suite || presente ? null : <Txt>{d("scene")}</Txt>}</View>
        {suite || presente ? null : <Button label={d("choix")} onPress={() => setSuite(true)} testID="hameau-scene" />}
        <Button kind="text" label={suite || presente ? t("common.close") : t("hameau.gens.autre")} onPress={onClose} testID="hameau-parole-fermer" />
      </View>
    </AdventureSheet>
  );
}

function Arranger({ vue, onClose }: { vue: VueHameau; onClose: () => void }) {
  const { etat } = vue, [place, setPlace] = useState<HameauPlace>(Hameau.PLACES[0]!.id), [nom, setNom] = useState(etat.village.nom), [plein, setPlein] = useState(false);
  const ranger = async (village: typeof etat.village) => setPlein(!(await vue.arranger(village)));
  const nommer = () => { const propre = Hameau.nomPropre(nom); setNom(propre); if (propre !== etat.village.nom) void ranger({ ...etat.village, nom: propre }); };
  const poser = (d: HameauDecor | "") => { const v = Hameau.poser({ ...etat.village, nom: Hameau.nomPropre(nom) }, place, d, etat.stade); if (v) void ranger(v); };
  return (
    <AdventureSheet visible title={t("hameau.arranger.ouvrir")} onClose={() => { nommer(); onClose(); }}>
      <View style={{ gap: 16 }}>
        <TextField label={`${t("hameau.arranger.nom")}. ${t("hameau.arranger.nomAide")}`} value={nom} onChangeText={setNom} onEndEditing={nommer} returnKeyType="done" maxLength={Hameau.NOM_MAX} autoCorrect={false} testID="hameau-nom" />
        <Txt as="secondary">{t("hameau.arranger.aide")}</Txt>
        <View style={styles.choix} accessibilityLabel={t("hameau.arranger.ouvrir")}>{Hameau.PLACES.map((p) => <Chip key={p.id} label={dit(`place.${p.id}`)} selected={p.id === place} onPress={() => setPlace(p.id)} testID={`place-${p.id}`} />)}</View>
        <View style={styles.choix} accessibilityLabel={dit(`place.${place}`)}>{(["", ...etat.offerts] as const).map((d) => <Chip key={d || "rien"} label={d ? dit(`decor.${d}`) : t("hameau.arranger.rien")} selected={(etat.village.decors[place] ?? "") === d} onPress={() => poser(d)} testID={`poser-${d || "rien"}`} />)}</View>
        <Txt as="legend" accessibilityLiveRegion="polite" testID="hameau-garde">{t(plein ? "hameau.arranger.plein" : vue.compte ? "hameau.arranger.compte" : "hameau.arranger.appareil")}</Txt>
      </View>
    </AdventureSheet>
  );
}

const styles = StyleSheet.create({ page: { gap: layout.section }, image: { marginHorizontal: -layout.margin }, choix: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 } });
