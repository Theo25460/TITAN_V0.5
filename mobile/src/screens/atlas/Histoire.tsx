/* The story: what is under way, what is finished, the oaths kept, the chronicle, day by day, then what came before the Atlas (N6). It can be sent as a picture; that picture
   holds the days and the sentences of the Atlas, never a session nor a measure. */
import { useNavigation } from "@react-navigation/native";
import { useMemo, useRef, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Icon, type IconName } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { Insights, Sports, Training } from "../../core";
import { Atlas, AtlasPartie, aujourdhui, dit, type AtlasQuete } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import type { AtlasVue } from "../../data/atlas";
import { useGoals, useLogs } from "../../data/hooks";
import { formatDate } from "../../i18n";
import { localWorlds } from "../../lib/adventureAccess";
import { toAppError } from "../../lib/errors";
import { shareAtlasImage } from "../../lib/shareImage";
import { colors, layout, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { AdventureSheet, longDate } from "../adventure/sheets";
import { avancee, useRefus } from "./jeu";
import { Lecture } from "./Lecture";
import { Plein } from "./Plein";
import { AccordHistoire } from "./Versions";

const COURT = 12, jourMois = (day: string) => formatDate(`${day}T12:00:00`, { day: "numeric", month: "long" });
/** The year is said when it is not this one. */
const jourAn = (day: string) => (day.slice(0, 4) === aujourdhui().slice(0, 4) ? jourMois(day) : longDate(`${day}T12:00:00`));
export function HistoireScreen() { useRefus(); return <Lecture>{(vue) => <Histoire vue={vue} />}</Lecture>; }
function Histoire({ vue }: { vue: AtlasVue }) {
  const { pack, etat, journal } = vue, [tout, setTout] = useState(false), { active } = useLogs(), goals = useGoals().data, card = useRef<View>(null), say = useMessage(), [busy, setBusy] = useState(false);
  const quetes = Atlas.quetes(pack, etat), sports = useMemo(() => new Map([...active].reverse().map((l) => [Training.dayOf(l), l.sport])), [active]);
  const serments = Object.entries(Atlas.faits(pack, etat)).filter(([k]) => k.startsWith("serment.")).map(([k, v]) => ({ lieu: k.slice(8), goal: goals?.find((g) => String(g.id) === String(v)) })).filter((s) => s.goal && (Insights.goalProgress(s.goal, active)?.value ?? 0) >= Number(s.goal.target));
  const quete = (q: AtlasQuete, i: number, all: AtlasQuete[]) => { const next = q.etapes.find((e) => !e.fait), icon: IconName = q.faite ? "check" : q.genre === "principale" ? "compass" : "flag"; return <ListRow key={q.id} visual={<Marque name={icon} />} title={dit(`quete.${q.id}`)} detail={next ? dit(`etape.${q.id}-${next.id}`) : undefined} last={i === all.length - 1} testID={`quete-${q.id}`} />; };
  const encours = quetes.filter((q) => !q.faite), finies = quetes.filter((q) => q.faite), shown = tout ? journal : journal.slice(0, COURT);
  async function image() {
    setBusy(true);
    try { await shareAtlasImage(card, dit("histoire.titre")); } catch (e) { say({ text: toAppError(e).message }); } finally { setBusy(false); }
  }
  return (
    <Screen>
      <View style={{ gap: layout.section }} testID="atlas-histoire">
        {encours.length ? <Section first title={dit("histoire.quetes")}>{encours.map(quete)}</Section> : null}
        {finies.length ? <Section first title={dit("histoire.finies")}>{finies.map(quete)}</Section> : null}
        {serments.length ? <View>{serments.map((s, i) => <ListRow key={s.lieu} visual={<Marque name="medal" />} title={dit("serment.tenu", { nom: s.goal!.title })} detail={dit(`lieu.${s.lieu}`)} last={i === serments.length - 1} testID={`serment-${s.lieu}`} />)}</View> : null}
        <Section first title={dit("histoire.chronique")}>
          {shown.length ? (
            <View style={{ gap: 20 }}>
              <View style={styles.chronique} testID="atlas-chronique">
                {shown.map((x, i) => { const sport = x.t === "vu" ? undefined : sports.get(x.le); return <View key={`${x.le}-${journal.length - i}`} style={{ gap: 2 }}><Txt as="row" beside={18}>{AtlasPartie.dire(pack, x, dit)}</Txt><Txt as="secondary" beside={18}>{jourMois(x.le)}</Txt>{sport ? <Txt as="secondary" beside={18}>{dit("histoire.seance", { sport: Sports.label(sport) })}</Txt> : null}</View>; })}
              </View>
              {journal.length > COURT && !tout ? <Button kind="text" label={dit("histoire.plus")} onPress={() => setTout(true)} testID="chronique-plus" /> : null}
              <Button kind="secondary" icon="share" label={dit("histoire.image")} loading={busy} onPress={image} testID="chronique-image" />
            </View>
          ) : <Txt as="secondary">{dit("histoire.vide")}</Txt>}
        </Section>
        <AccordHistoire vue={vue} />
        <Avant vue={vue} />
      </View>
      {shown.length ? (
        <View style={styles.dehors} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View ref={card} collapsable={false} style={styles.carte}>
            <Txt as="screen" maxFontSizeMultiplier={1}>{dit(`feuille.${pack.id}`)}</Txt><Txt as="secondary" maxFontSizeMultiplier={1}>{avancee(pack, etat)}</Txt>
            <View style={{ gap: 14, marginTop: 20 }}>{journal.slice(0, COURT).reverse().map((x, i) => <View key={i} style={{ gap: 2 }}><Txt as="label" color={spaces.aventure.accent} maxFontSizeMultiplier={1}>{jourMois(x.le)}</Txt><Txt as="row" maxFontSizeMultiplier={1}>{AtlasPartie.dire(pack, x, dit)}</Txt></View>)}</View>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
/** Before the Atlas: the beacons kept, world by world, the ends of the old stories, and the scenes of a place already crossed, to read. */
function Avant({ vue }: { vue: AtlasVue }) {
  const { pack, etat, passage } = vue, avant = AtlasPartie.avant(pack, etat, passage), navigation = useNavigation(), [ouvert, setOuvert] = useState<string | null>(null), [lue, setLue] = useState<string | null>(null);
  if (!avant) return null;
  const monde = avant.mondes.find((m) => m.monde === ouvert), balises = localWorlds().find((w) => w.id === ouvert)?.chapters.slice(0, monde?.n ?? 0) ?? [];
  const rows = [
    ...avant.mondes.map((m) => ({ id: `avant-monde-${m.monde}`, visual: <Image source={ATLAS_IMAGES[`monde/${m.region}`]} style={styles.region} resizeMode="contain" accessible={false} />, visualWidth: 56, title: dit(`feuille.${m.region}`), detail: dit("monde.gardees", { count: m.n }), onPress: () => setOuvert(m.monde) })),
    ...avant.fins.map((x) => ({ id: `avant-fin-${x.issue}`, visual: <Marque name="medal" />, visualWidth: 44, title: dit(`avant.fin.${x.issue}`), detail: [x.region ? dit(`feuille.${x.region}`) : "", x.le ? jourAn(x.le) : ""].filter(Boolean).join(", "), onPress: () => navigation.navigate("Rencontres") })),
    ...avant.scenes.map((id) => ({ id: `avant-scene-${id}`, visual: <Marque name="journal" />, visualWidth: 44, title: dit(`scene.${id}.titre`), detail: dit(`lieu.${pack.scenes[id]!.lieu}`), onPress: () => setLue(id) })),
  ];
  return (
    <>
      <Section title={dit("avant.titre")}><View testID="atlas-avant">{rows.map(({ id, ...r }, i) => <ListRow key={id} {...r} last={i === rows.length - 1} testID={id} />)}</View></Section>
      <AdventureSheet visible={!!monde} title={monde ? dit(`feuille.${monde.region}`) : ""} onClose={() => setOuvert(null)}>
        <View testID="avant-balises">{balises.map((c, i) => <ListRow key={c.name} title={c.name} note={monde?.dates[i] ? jourAn(monde.dates[i]!) : undefined} last={i === balises.length - 1} />)}</View>
      </AdventureSheet>
      <Plein moment={lue ? { nom: "scene", id: lue, relire: true } : null} vue={vue} jouer={() => null} onFin={() => setLue(null)} />
    </>
  );
}
const Marque = ({ name }: { name: IconName }) => <View style={styles.marque}><Icon name={name} size={24} color={colors.tx2} /></View>;
const styles = StyleSheet.create({
  chronique: { gap: 14, paddingLeft: 16, borderLeftWidth: 2, borderLeftColor: colors.line4 },
  marque: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  region: { width: 56, height: 43 },
  dehors: { position: "absolute", left: -10000, top: 0 },
  carte: { width: 400, padding: 32, backgroundColor: colors.bg },
});
