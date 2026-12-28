/* F19 — the same bridge, two stories. Where a choice was made, a row opens the same place close up: the choice of a person of the Crew who agrees to show
   it, then one's own, in the same frame. A word from the list can be left, and one's own choices shown, or no longer, in one gesture. The server decides of
   all that is seen (data/versions.ts); nothing counts, ranks or says who has not chosen. The website: js/app/atlas-versions.js. */
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Modal, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChoisirNom } from "../../components/ChoisirNom";
import { TitanSwitch } from "../../components/Toggle";
import { dit as ditAtlas } from "../../core/atlas";
import { DeuxHistoires, type MotVisite, type Visite } from "../../core/deuxHistoires";
import type { AtlasVue } from "../../data/atlas";
import { useOwner } from "../../data/auth";
import { useVersions, type LesVersions } from "../../data/versions";
import { t } from "../../i18n";
import { ditVersions as dit } from "../../i18n/versions";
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

/** In the sheet of a place: the row, and the visit it opens. Nothing as long as the choice of this place is not made. */
export function AutresVersions({ vue, lieu }: { vue: AtlasVue; lieu: string }) {
  const { pack, base } = vue, v = useVersions(useOwner(), vue), [ouvert, setOuvert] = useState(""), id = DeuxHistoires.duLieu(pack, lieu), reduced = useReducedMotion(), { shown, end } = useTurn(!!ouvert);
  // While the window closes it keeps what it showed.
  const last = useRef(ouvert);
  if (ouvert) last.current = ouvert;
  const fermer = () => setOuvert("");
  return (
    <>
      {id && v.vues.cordee && DeuxHistoires.choix(pack, base.etat, id) ? <ListRow title={dit("ouvrir")} detail={enumerer((v.vues.choix[id]?.visites ?? []).map((x) => x.nom)) || undefined} dense last onPress={() => setOuvert(id)} testID="versions-ouvrir" /> : null}
      <Modal visible={shown} onDismiss={end} animationType={reduced ? "none" : "fade"} onRequestClose={fermer} statusBarTranslucent navigationBarTranslucent>
        <SpaceProvider space="aventure"><View style={styles.root} accessibilityViewIsModal testID="atlas-versions">{last.current ? <LaVisite key={last.current} id={last.current} vue={vue} v={v} onFin={fermer} /> : null}</View></SpaceProvider>
      </Modal>
    </>
  );
}

function LaVisite({ id, vue: { pack, base: { etat } }, v, onFin }: { id: string; vue: AtlasVue; v: LesVersions; onFin: () => void }) {
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions(), online = useOnline(), defile = useRef<ScrollView>(null);
  /** `chez` : the person visited, "" for oneself. `phase` : "seul" without network, where nothing of the others is shown. */
  const [chez, setChez] = useState(""), [phase, setPhase] = useState<"lire" | "pret" | "seul">("lire"), [liste, setListe] = useState(false), [fait, setFait] = useState("");
  const mien = DeuxHistoires.choix(pack, etat, id), { visites = [], mots = [] } = v.vues.choix[id] ?? {}, hote = phase === "pret" ? visites.find((x) => x.id === chez) : undefined;
  const valeur = hote?.choix ?? mien, r = DeuxHistoires.recit(pack, etat, id, valeur), [nom, ...role] = r.qui ? ditAtlas(`qui.${r.qui}`).split(", ") : [""], avis = v.refus || fait;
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

  const oublier = () => { setFait(""); v.oublier(); };
  const aller = (x: Visite | null) => {
    oublier(); setListe(false); setChez(x?.id ?? ""); defile.current?.scrollTo({ y: 0, animated: false });
    AccessibilityInfo.announceForAccessibility(ditAtlas(DeuxHistoires.recit(pack, etat, id, x?.choix ?? mien).choix));
  };
  const poser = (x: Visite, mot: MotVisite | "") => { setListe(false); if (mot === x.mot) return; oublier(); void v.laisser(id, x, mot).then(setFait); };
  return (
    <>
      <View style={{ height: Math.round(height * 0.38) }}><Pres pack={pack} etat={etat} id={id} valeur={valeur} /></View>
      <ScrollView ref={defile} style={{ flex: 1 }} contentContainerStyle={styles.dedans}>
        <Txt as="section">{ditAtlas(`lieu.${DeuxHistoires.lieuDe(pack, id)}`)}</Txt>
        {phase === "pret" && visites.length ? (
          <View style={styles.qui} accessibilityLabel={dit("qui")}>
            <Chip label={dit("toi")} selected={!hote} onPress={() => aller(null)} testID="versions-moi" />
            {visites.map((x) => <Chip key={x.id} label={x.nom} selected={x === hote} onPress={() => aller(x)} testID={`versions-${x.id}`} />)}
          </View>
        ) : null}
        <View style={styles.version} testID="versions-recit">
          <View style={{ gap: 2 }}>
            <Txt as="screen">{ditAtlas(r.choix)}</Txt>
            <Txt as="secondary">{!hote ? dit("tien") : valeur === mien ? dit("pareil") : dit("autre", { choix: ditAtlas(DeuxHistoires.recit(pack, etat, id, mien).choix) })}</Txt>
          </View>
          <Txt as="label">{hote ? dit("voit", { nom: hote.nom }) : dit("tuVois")}</Txt>
          {r.lieu.map((k) => <Txt key={k}>{ditAtlas(k)}</Txt>)}
          {r.suite ? <View style={{ gap: 4 }}>{nom ? <View style={styles.parle}><Txt as="button" tone="space">{nom}</Txt>{role.length ? <Txt as="secondary">{role.join(", ")}</Txt> : null}</View> : null}<Txt>{ditAtlas(r.suite)}</Txt></View> : null}
        </View>
        {hote ? <LeMot x={hote} ouvert={liste} ouvrir={() => { oublier(); setListe(true); }} poser={(m) => poser(hote, m)} montrer={(y) => defile.current?.scrollTo({ y, animated: true })} />
          : phase === "seul" ? <Txt as="secondary" testID="versions-reseau">{dit("reseau")}</Txt>
          : phase === "pret" && v.vues.cordee ? (
            <>
              {visites.length ? null : <Txt as="secondary" testID="versions-rien">{dit("rien")}</Txt>}
              {mots.length ? <View style={styles.recus}><Txt as="label">{dit("recus")}</Txt>{mots.map((x) => <Txt key={x.id} testID={`versions-recu-${x.id}`}>{dit("recu", { nom: x.nom, mot: dit(`mot.${x.mot}`) })}</Txt>)}</View> : null}
              <Accord v={v} feuille avant={oublier} apres={setFait} />
            </>
          ) : null}
        {avis ? <Txt as="secondary" color={colors.tx} testID="versions-avis">{avis}</Txt> : null}
      </ScrollView>
      <View style={[styles.pied, { paddingBottom: insets.bottom + 16 }]}><Button kind="secondary" label={t("common.close")} onPress={onFin} testID="versions-fermer" /></View>
      {/* iOS shows a sheet over this window only from inside it. */}
      <ChoisirNom />
    </>
  );
}

/** One word from the list, in the window itself: nothing is written by hand. The same gesture changes it, or takes it back. */
function LeMot({ x, ouvert, ouvrir, poser, montrer }: { x: Visite; ouvert: boolean; ouvrir: () => void; poser: (mot: MotVisite | "") => void; montrer: (y: number) => void }) {
  const titre = dit("laisser", { nom: x.nom });
  if (ouvert) return (
    <View accessibilityLabel={titre} onLayout={(e) => montrer(e.nativeEvent.layout.y)} testID="versions-mots">
      <Txt as="label">{titre}</Txt>
      {(["", ...DeuxHistoires.MOTS] as const).map((m, i, tous) => <ListRow key={m || "aucun"} title={m ? dit(`mot.${m}`) : dit("sans")} selected={m === x.mot} dense last={i === tous.length - 1} onPress={() => poser(m)} testID={`versions-mot-${m || "aucun"}`} />)}
    </View>
  );
  return <View style={{ gap: 4 }}><ListRow title={titre} detail={x.mot ? dit(`mot.${x.mot}`) : dit("sans")} dense last onPress={ouvrir} testID="versions-mot" /><Txt as="secondary">{dit("visite", { nom: x.nom })}</Txt></View>;
}

/** Closed until the person opens it. All it gives is said under it: what, when, to whom later, and how to stop. */
function Accord({ v, feuille = false, avant, apres }: { v: LesVersions; feuille?: boolean; avant?: () => void; apres?: (fait: string) => void }) {
  /** Where the finger put the switch, until the server answers. */
  const [voulu, setVoulu] = useState<boolean | null>(null);
  const changer = async (oui: boolean) => { avant?.(); setVoulu(oui); const fait = await v.montrer(oui, feuille); setVoulu(null); apres?.(fait); };
  return (
    <View style={feuille && styles.recus}>
      <ListRow title={dit("montrer")} detail={dit("montrerAide")} dense last control={<TitanSwitch value={voulu ?? v.vues.montre} disabled={voulu !== null} onValueChange={(oui) => { void changer(oui); }} label={dit("montrer")} hint={dit("montrerAide")} testID="versions-accord" />} />
      <Txt as="secondary">{["regle.apres", "regle.membres", "regle.arret"].map((k) => dit(k)).join(" ")}</Txt>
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
  dedans: { gap: 14, paddingTop: 4, paddingBottom: 18, paddingHorizontal: layout.margin, width: "100%", maxWidth: 560, alignSelf: "center" },
  qui: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  version: { gap: 10 },
  parle: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 },
  recus: { gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  pied: { width: "100%", maxWidth: 560, alignSelf: "center", paddingTop: 12, paddingHorizontal: layout.margin },
});
