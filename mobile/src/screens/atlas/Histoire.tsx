/* The story: what is under way, what is finished, the oaths kept, then the chronicle, day by day. It can be sent as a picture; that picture
   holds the days and the sentences of the Atlas, never a session nor a measure. */
import { useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Icon, type IconName } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { Insights, Sports, Training } from "../../core";
import { Atlas, AtlasPartie, dit, type AtlasQuete } from "../../core/atlas";
import type { AtlasVue } from "../../data/atlas";
import { useGoals, useLogs } from "../../data/hooks";
import { formatDate } from "../../i18n";
import { toAppError } from "../../lib/errors";
import { shareAtlasImage } from "../../lib/shareImage";
import { colors, layout, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { avancee, useRefus } from "./jeu";
import { Lecture } from "./Lecture";

const COURT = 12, jourMois = (day: string) => formatDate(`${day}T12:00:00`, { day: "numeric", month: "long" });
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
const Marque = ({ name }: { name: IconName }) => <View style={styles.marque}><Icon name={name} size={24} color={colors.tx2} /></View>;
const styles = StyleSheet.create({
  chronique: { gap: 14, paddingLeft: 16, borderLeftWidth: 2, borderLeftColor: colors.line4 },
  marque: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  dehors: { position: "absolute", left: -10000, top: 0 },
  carte: { width: 400, padding: 32, backgroundColor: colors.bg },
});
