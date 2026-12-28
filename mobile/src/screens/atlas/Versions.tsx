/* F19 — the same bridge, two stories. Where a choice was made, a row opens the same place close up: the choice of a person of the Crew who agrees to show
   it, then one's own, in the same frame. A word from the list can be left, and one's own choices shown, or no longer, in one gesture. The server decides of
   all that is seen (data/versions.ts); nothing counts, ranks or says who has not chosen. The website: js/app/atlas-versions.js. */
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Modal, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Shade } from "../../components/Shade";
import { TitanSwitch } from "../../components/Toggle";
import { dit } from "../../core/atlas";
import { DeuxHistoires, type MotVisite, type Visite } from "../../core/deuxHistoires";
import type { AtlasVue } from "../../data/atlas";
import { useOwner } from "../../data/auth";
import { useVersions, type LesVersions } from "../../data/versions";
import { t } from "../../i18n";
import { ditVersions } from "../../i18n/versions";
import { useReducedMotion } from "../../lib/motion";
import { useOnline } from "../../lib/network";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { useTurn } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { enumerer } from "../commune/mots";
import { Pres } from "./Pres";

/** Under the picture, the height over which a line fades. */
const SEUIL = 14;

/** In the sheet of a place: the row, and the visit it opens. Nothing as long as the choice of this place is not made. */
export function AutresVersions({ vue, lieu }: { vue: AtlasVue; lieu: string }) {
  const { pack, base } = vue, v = useVersions(useOwner(), vue), [ouvert, setOuvert] = useState(""), id = DeuxHistoires.duLieu(pack, lieu), reduced = useReducedMotion(), { shown, end } = useTurn(!!ouvert);
  // While the window closes it keeps what it showed.
  const last = useRef(ouvert);
  if (ouvert) last.current = ouvert;
  const fermer = () => setOuvert("");
  return (
    <>
      {id && v.vues.cordee && DeuxHistoires.choix(pack, base.etat, id) ? <ListRow title={ditVersions("ouvrir")} detail={enumerer((v.vues.choix[id]?.visites ?? []).map((x) => x.nom)) || undefined} dense last onPress={() => setOuvert(id)} testID="versions-ouvrir" /> : null}
      <Modal visible={shown} onDismiss={end} animationType={reduced ? "none" : "fade"} onRequestClose={fermer} statusBarTranslucent navigationBarTranslucent>
        <SpaceProvider space="aventure"><View style={styles.root} accessibilityViewIsModal testID="atlas-versions">{last.current ? <LaVisite key={last.current} id={last.current} vue={vue} v={v} onFin={fermer} /> : null}</View></SpaceProvider>
      </Modal>
    </>
  );
}

function LaVisite({ id, vue: { pack, base: { etat } }, v, onFin }: { id: string; vue: AtlasVue; v: LesVersions; onFin: () => void }) {
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions(), online = useOnline(), reduced = useReducedMotion(), defile = useRef<ScrollView>(null);
  /** `chez` : the person visited, "" for oneself. `phase` : "seul" without network, where nothing of the others is shown. */
  const [chez, setChez] = useState(""), [phase, setPhase] = useState<"lire" | "pret" | "seul">("lire"), [liste, setListe] = useState(false), [fait, setFait] = useState("");
  const mien = DeuxHistoires.choix(pack, etat, id), { visites = [], mots = [] } = v.vues.choix[id] ?? {}, hote = phase === "pret" ? visites.find((x) => x.id === chez) : undefined;
  const valeur = hote?.choix ?? mien, r = DeuxHistoires.recit(pack, id, valeur), [nom, ...role] = r.qui ? dit(`qui.${r.qui}`).split(", ") : [""], avis = v.refus || fait;
  // Always today's answer: a version taken back in the meantime is not shown, not even for an instant.
  const relire = useRef(v.relire), finir = useRef(onFin), lu = useRef(false);
  relire.current = v.relire; finir.current = onFin;
  useEffect(() => {
    if (lu.current) return;
    if (!online) { setPhase("seul"); return; }
    let ici = true;
    void relire.current().then(({ data, isError }) => {
      if (!ici) return;
      if (isError) { setPhase("seul"); return; }
      if (data === null) { finir.current(); return; }
      const autres = DeuxHistoires.lire(pack, etat, data).choix[id]?.visites ?? [];
      lu.current = true;
      setChez((autres.find((x) => x.choix !== mien) ?? autres[0])?.id ?? "");
      setPhase("pret");
    });
    return () => { ici = false; };
  }, [online, pack, etat, id, mien]);
  useEffect(() => { if (avis) AccessibilityInfo.announceForAccessibility(avis); }, [avis]);

  /** The list opens under the edge of a small screen: it comes up, once its place and the new height are both known. So does what a gesture did. */
  const motsA = useRef<number | null>(null), descendre = () => { if (motsA.current !== null) defile.current?.scrollTo({ y: motsA.current - SEUIL, animated: !reduced }); else if (avis) defile.current?.scrollToEnd({ animated: !reduced }); };
  const oublier = () => { setFait(""); v.oublier(); };
  const aller = (x: Visite | null) => {
    oublier(); motsA.current = null; setListe(false); setChez(x?.id ?? ""); defile.current?.scrollTo({ y: 0, animated: false });
    AccessibilityInfo.announceForAccessibility(dit(DeuxHistoires.recit(pack, id, x?.choix ?? mien).choix));
  };
  const poser = (x: Visite, mot: MotVisite | "") => { motsA.current = null; setListe(false); if (mot === x.mot) return; oublier(); void v.laisser(id, x, mot).then(setFait); };
  return (
    <>
      <View style={{ height: Math.round(height * 0.38) }}><Pres pack={pack} etat={etat} id={id} valeur={valeur} /></View>
      <View style={{ flex: 1 }}>
      <ScrollView ref={defile} style={{ flex: 1 }} contentContainerStyle={styles.dedans} onContentSizeChange={descendre}>
        <Txt as="section">{dit(`lieu.${DeuxHistoires.lieuDe(pack, id)}`)}</Txt>
        {phase === "pret" && visites.length ? (
          <View style={styles.qui} accessibilityLabel={ditVersions("qui")}>
            <Chip label={ditVersions("toi")} selected={!hote} onPress={() => aller(null)} testID="versions-moi" />
            {visites.map((x) => <Chip key={x.id} label={x.nom} selected={x === hote} onPress={() => aller(x)} testID={`versions-${x.id}`} />)}
          </View>
        ) : null}
        <View style={styles.version} testID="versions-recit">
          <View style={{ gap: 2 }}>
            <Txt as="screen">{dit(r.choix)}</Txt>
            <Txt as="secondary">{!hote ? ditVersions("tien") : valeur === mien ? ditVersions("pareil") : ditVersions("autre", { choix: dit(DeuxHistoires.recit(pack, id, mien).choix) })}</Txt>
          </View>
          <Txt as="label">{hote ? ditVersions("voit", { nom: hote.nom }) : ditVersions("tuVois")}</Txt>
          {r.lieu.map((k) => <Txt key={k}>{dit(k)}</Txt>)}
          {r.suite ? <View style={{ gap: 4 }}>{nom ? <View style={styles.parle}><Txt as="button" tone="space">{nom}</Txt>{role.length ? <Txt as="secondary">{role.join(", ")}</Txt> : null}</View> : null}<Txt>{dit(r.suite)}</Txt></View> : null}
        </View>
        {hote ? <LeMot x={hote} ouvert={liste} ouvrir={() => { oublier(); motsA.current = null; setListe(true); }} poser={(m) => poser(hote, m)} ou={(y) => { motsA.current = y; descendre(); }} />
          : phase === "seul" ? <Txt as="secondary" testID="versions-reseau">{ditVersions("reseau")}</Txt>
          : phase === "pret" && v.vues.cordee ? (
            <>
              {visites.length ? null : <Txt as="secondary" testID="versions-rien">{ditVersions("rien")}</Txt>}
              {mots.length ? <View style={styles.recus}><Txt as="label">{ditVersions("recus")}</Txt>{mots.map((x) => <Txt key={x.id} testID={`versions-recu-${x.id}`}>{ditVersions("recu", { nom: x.nom, mot: ditVersions(`mot.${x.mot}`) })}</Txt>)}</View> : null}
              <Accord v={v} feuille avant={oublier} apres={setFait} />
            </>
          ) : null}
        {avis ? <Txt as="secondary" color={colors.tx} testID="versions-avis">{avis}</Txt> : null}
      </ScrollView>
      {/* A line that goes under the picture fades there instead of being cut. */}
      <View style={styles.seuil} pointerEvents="none"><Shade from={1} to={0} start={0} /></View>
      </View>
      <View style={[styles.pied, { paddingBottom: insets.bottom + 16 }]}><Button kind="secondary" label={t("common.close")} onPress={onFin} testID="versions-fermer" /></View>
      {/* iOS shows a sheet over this window only from inside it. */}
      <ChoisirNom />
    </>
  );
}

/** One word from the list, in the window itself: nothing is written by hand. The same gesture changes it, or takes it back. */
function LeMot({ x, ouvert, ouvrir, poser, ou }: { x: Visite; ouvert: boolean; ouvrir: () => void; poser: (mot: MotVisite | "") => void; /** Where the list starts in the page. */ ou: (y: number) => void }) {
  const titre = ditVersions("laisser", { nom: x.nom });
  if (ouvert) return (
    <View key="mots" accessibilityLabel={titre} onLayout={(e) => ou(e.nativeEvent.layout.y)} testID="versions-mots">
      <Txt as="label">{titre}</Txt>
      {(["", ...DeuxHistoires.MOTS] as const).map((m, i, tous) => <ListRow key={m || "aucun"} title={m ? ditVersions(`mot.${m}`) : ditVersions("sans")} selected={m === x.mot} dense last={i === tous.length - 1} onPress={() => poser(m)} testID={`versions-mot-${m || "aucun"}`} />)}
    </View>
  );
  return <View key="mot" style={{ gap: 4 }}><ListRow title={titre} detail={x.mot ? ditVersions(`mot.${x.mot}`) : ditVersions("sans")} dense last onPress={ouvrir} testID="versions-mot" /><Txt as="secondary">{ditVersions("visite", { nom: x.nom })}</Txt></View>;
}

/** Closed until the person opens it. All it gives is said under it: what, when, to whom later, and how to stop. */
function Accord({ v, feuille = false, avant, apres }: { v: LesVersions; feuille?: boolean; avant?: () => void; apres?: (fait: string) => void }) {
  /** Where the finger put the switch, until the server answers. */
  const [voulu, setVoulu] = useState<boolean | null>(null);
  const changer = async (oui: boolean) => { avant?.(); setVoulu(oui); const fait = await v.montrer(oui, feuille); setVoulu(null); apres?.(fait); };
  return (
    <View style={feuille && styles.recus}>
      <ListRow title={ditVersions("montrer")} detail={ditVersions("montrerAide")} dense last control={<TitanSwitch value={voulu ?? v.vues.montre} disabled={voulu !== null} onValueChange={(oui) => { void changer(oui); }} label={ditVersions("montrer")} hint={ditVersions("montrerAide")} testID="versions-accord" />} />
      <Txt as="secondary">{["regle.apres", "regle.membres", "regle.arret"].map((k) => ditVersions(k)).join(" ")}</Txt>
    </View>
  );
}
/** The same switch in the page of the story. */
export function AccordHistoire({ vue }: { vue: AtlasVue }) {
  const v = useVersions(useOwner(), vue);
  return v.vues.cordee ? <Accord v={v} /> : null;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  seuil: { position: "absolute", left: 0, right: 0, top: 0, height: SEUIL },
  dedans: { gap: 14, paddingTop: SEUIL, paddingBottom: 18, paddingHorizontal: layout.margin, width: "100%", maxWidth: 560, alignSelf: "center" },
  qui: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  version: { gap: 10 },
  parle: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 },
  recus: { gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  pied: { width: "100%", maxWidth: 560, alignSelf: "center", paddingTop: 12, paddingHorizontal: layout.margin },
});
