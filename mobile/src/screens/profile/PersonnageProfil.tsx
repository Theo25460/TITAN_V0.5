/* F23 — the character at the top of the Profil: what it wears, the next piece, « Avant / maintenant », its picture to share, and its look while the
   Atlas does not set it. The same as profilHtml in js/app/personnage.js on the website. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { AttenteJournal } from "../../components/AttenteJournal";
import { Icon } from "../../components/Icon";
import { Figurine, pieceDite, PlaceFigurine, Suivante } from "../../components/Personnage";
import { Tap } from "../../components/Pressable";
import { Personnage, type PersonnageDate, type PersonnageEtat, type Piece } from "../../core";
import { useLogs } from "../../data/hooks";
import { AIDES, CAPES, usePersonnage, type Cape, type Look, type Vue } from "../../data/personnage";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { sharePersonnage } from "../../lib/shareImage";
import { feuille } from "../../theme/mode";
import { colors, layout, radius } from "../../theme/tokens";
import { ButtonRow } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { LARGE, Txt } from "../../ui/Txt";

const maj = (x: string) => x.charAt(0).toLocaleUpperCase() + x.slice(1);
const nomDate = (x: PersonnageDate) => (x.id === "premier" ? t("personnage.premierJour") : t("personnage.ilYA", { count: x.mois }));

export function PersonnageProfil() {
  const vue = usePersonnage(), { logs } = useLogs();
  const [date, setDate] = useState(""), [pieces, setPieces] = useState(false), [montree, setMontree] = useState<Piece | null>(null), image = useRef<View>(null), message = useMessage();
  const large = useWindowDimensions().fontScale > LARGE;
  // Looked at here, a new piece is no longer announced on Accueil; it stays said while this screen is open.
  useEffect(() => {
    if (!vue) return;
    if (vue.neuve) setMontree(vue.neuve);
    vue.retenir({ vue: true });
  }, [vue]);
  const dates = useMemo(() => (vue?.etat.entier ? Personnage.comparaisons(logs, vue.options) : []), [vue, logs]);
  if (!vue) return null;
  if (vue.attente) return <View style={styles.tout} testID="personnage-profil"><PlaceFigurine /><AttenteJournal raison={vue.attente} suite={t("personnage.telQuel")} /></View>;
  const { etat, look } = vue, x = dates.find((d) => d.id === date), avant = x ? Personnage.etatAu(logs, x.jour, vue.options) : null;
  const partager = () => { void sharePersonnage(image, t("personnage.partager")).catch((e) => message({ text: errorMessage(e) })); };
  return (
    <View style={styles.tout} testID="personnage-profil">
      {avant ? <View style={styles.deux}><Moment titre={t("personnage.avant")} etat={avant} look={look} /><Moment titre={t("personnage.maintenant")} etat={etat} look={look} /></View> : <Figurine etat={etat} look={look} />}
      {montree ? <Txt as="row" color={colors.am} testID="personnage-neuve">{t("personnage.gagnee", { piece: pieceDite(montree) })}</Txt> : null}
      {!etat.rang && etat.entier ? <Txt>{t("personnage.vide")}</Txt> : null}
      <Suivante etat={etat} big />
      {dates.length ? (
        <View style={{ gap: 8 }}>
          <Txt as="secondary">{t("personnage.comparer")}</Txt>
          <View style={styles.dates} accessibilityRole="radiogroup" accessibilityLabel={t("personnage.quand")}>
            <Chip label={t("personnage.maintenant")} selected={!x} onPress={() => setDate("")} testID="personnage-date-maintenant" />
            {dates.map((d) => <Chip key={d.id} label={nomDate(d)} selected={x?.id === d.id} onPress={() => setDate(d.id)} testID={`personnage-date-${d.id}`} />)}
          </View>
        </View>
      ) : null}
      <ButtonRow buttons={[{ kind: "secondary", label: t("personnage.pieces"), onPress: () => setPieces(true), testID: "personnage-pieces" }, ...(etat.rang ? [{ kind: "secondary" as const, icon: "share" as const, label: t("personnage.partager"), onPress: partager, testID: "personnage-partager" }] : [])]} />
      <ImageAPartager cadre={image} etat={etat} avant={avant} look={look} />
      <LocalSheet visible={pieces} onClose={() => setPieces(false)} title={t("personnage.pieces")} tall><Pieces vue={vue} large={large} /></LocalSheet>
    </View>
  );
}

const Moment = ({ titre, etat, look }: { titre: string; etat: PersonnageEtat; look: Look }) => (
  <View style={{ flex: 1, gap: 2 }}>
    <Figurine etat={etat} look={look} />
    <Txt as="row">{titre}</Txt>
    {etat.jours === null ? null : <Txt as="secondary">{t("personnage.jours", { count: etat.jours })}</Txt>}
  </View>
);

/** The picture to share, drawn off the screen: the character and its number of days. No name, no date, no place, no sport. */
function ImageAPartager({ cadre, etat, avant, look }: { cadre: React.RefObject<View | null>; etat: PersonnageEtat; avant: PersonnageEtat | null; look: Look }) {
  const jours = (n: number | null) => (n === null ? "" : t("personnage.jours", { count: n }));
  return (
    <View style={styles.dehors} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View ref={cadre} collapsable={false} style={styles.image} testID="personnage-image">
        <View style={{ flexDirection: "row", gap: 3, height: 288 }}>{avant ? <View style={{ flex: 1 }}><Figurine etat={avant} look={look} height="100%" rounded={false} muet /></View> : null}<View style={{ flex: 1 }}><Figurine etat={etat} look={look} height="100%" rounded={false} muet /></View></View>
        <View style={{ paddingHorizontal: 18, paddingTop: 12, gap: 2 }}>
          <Txt as="section" maxFontSizeMultiplier={1}>{t("personnage.imageTitre")}</Txt>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Txt as="secondary" maxFontSizeMultiplier={1}>{avant ? `${jours(avant.jours)} → ${jours(etat.jours)}` : jours(etat.jours)}</Txt><Txt as="row" maxFontSizeMultiplier={1}>TITAN</Txt></View>
        </View>
      </View>
    </View>
  );
}

function Pieces({ vue, large }: { vue: Vue; large: boolean }) {
  const { etat, look, atlas, regler } = vue, portees = [...etat.pieces].reverse(), coche = <Icon name="check" size={22} color={colors.tx2} />;
  return (
    <View style={{ gap: layout.section, paddingBottom: 12 }}>
      <Txt as="secondary">{t("personnage.regle")}</Txt>
      <Suivante etat={etat} />
      {portees.length ? <View>{portees.map((id, i) => <ListRow key={id} visual={coche} title={maj(pieceDite(id))} note={t("personnage.jours", { count: Personnage.PIECES.find((p) => p.id === id)!.jours })} last={i === portees.length - 1} testID={`piece-${id}`} />)}</View> : null}
      {etat.objets.length ? <Section title={t("personnage.objets")} first>{etat.objets.map((f, i) => <ListRow key={f} visual={coche} title={maj(t(`personnage.objet.${f}`))} last={i === etat.objets.length - 1} testID={`objet-${f}`} />)}</Section> : null}
      <Section title={t("personnage.apparence")} first>
        {atlas ? <Txt as="secondary">{t("personnage.apparenceAtlas")}</Txt> : (
          <View style={{ gap: 14 }}>
            <View style={[styles.capes, large && { flexDirection: "column" }]} accessibilityRole="radiogroup" accessibilityLabel={t("personnage.cape")}>
              {(Object.keys(CAPES) as Cape[]).map((c) => {
                const nom = t(`personnage.capes.${c}`), on = look.cape === c;
                return <Tap key={c} onPress={() => regler({ cape: c })} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={nom} style={[styles.cape, on && { backgroundColor: colors.bg4 }]} testID={`personnage-cape-${c}`}><View style={[styles.pastille, { backgroundColor: CAPES[c] }]} /><Txt as="secondary">{nom}</Txt></Tap>;
              })}
            </View>
            <Txt as="secondary">{t("personnage.aide")}</Txt>
            <View style={styles.dates}>{AIDES.map((a) => <Chip key={a} label={t(`personnage.aides.${a}`)} selected={look.aide === a} onPress={() => regler({ aide: a })} testID={`personnage-aide-${a}`} />)}</View>
          </View>
        )}
      </Section>
    </View>
  );
}

const styles = feuille(() => ({
  tout: { gap: 14, marginBottom: 8 },
  deux: { flexDirection: "row", gap: 8 },
  dates: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  capes: { flexDirection: "row", gap: 8 },
  cape: { flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderRadius: radius.r2 },
  pastille: { width: 32, height: 32, borderRadius: 16 },
  dehors: { position: "absolute", left: -5000, top: 0 },
  image: { width: 288, height: 360, backgroundColor: colors.bg },
}));
