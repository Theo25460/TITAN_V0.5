import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Codex, Format } from '../core';
import { worldImages } from '../core/images';
import { useJourney } from '../data/journey';
import { formatDate, t } from '../i18n';
import { journeyModel, sourceLabel } from '../lib/journey';
import { colors, radius, space } from '../theme/tokens';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { ProgressBar } from './Progress';
import { RewardReveal, type RevealContent } from './RewardReveal';
import { Shade } from './Shade';
import { T } from './Text';
const n = (v: number) => Format.number(v);
const date = (v: string) => formatDate(v, { day: 'numeric', month: 'long', year: 'numeric' });

/** Four familiar landscapes revealed exclusively by confirmed server acquisitions. */
export function JourneyCard({ owner }: { owner: string }) {
  const q = useJourney(), navigation = useNavigation();
  const [album, setAlbum] = useState(false), [visible, setVisible] = useState(8);
  const [scene, setScene] = useState<{ owner: string; content: RevealContent } | null>(null);
  const m = journeyModel(q.snapshot, owner), s = m?.snapshot;
  const observed = s?.observedToday;
  const confirm = async () => {
    const before = new Set(m?.earned.map(d => d.id));
    const after = await q.sync(), v = journeyModel(after, owner);
    const d = v?.earned.find(d => !before.has(d.id));
    if (d) setScene({ owner, content: { color: Codex.worlds.find(w => w.id === d.world)?.color ?? colors.cy, eyebrow: t("home.journey.confirmedEyebrow"), title: d.name, insignia: t("home.journey.explored", { steps: n(d.steps) }), text: d.story, next: v?.next?.name } });
  };
  return <Card testID="journey-card" style={{ gap: space.s3 }}>
    <View style={styles.heading}><Icon name="compass" color={colors.cy} /><T variant="h3" style={{ flex: 1 }}>{t("home.journey.title")}</T></View>
    <T variant="small">{t("home.journey.intro")}</T>
    {!m || !s ? <>
      <T variant="small" accessibilityRole={q.error ? 'alert' : undefined}>{q.loading ? t("home.journey.preparing") : t("home.journey.notOpen")}</T>
      {!q.loading ? <Button label={t("common.retry")} kind="secondary" onPress={q.refresh} /> : null}
    </> : <>
      <View style={styles.map} accessible accessibilityRole="image" accessibilityLabel={Codex.worlds.map(w => t("home.journey.mapA11y", { world: w.name, n: m.earned.filter(d => d.world === w.id).length })).join(". ")}>
        {Codex.worlds.map(w => {
          const count = m.earned.filter(d => d.world === w.id).length;
          return <View key={w.id} style={styles.region}>
            <Image source={worldImages[w.image]} resizeMode="cover" style={[StyleSheet.absoluteFill, styles.landscape, { opacity: count ? 1 : .25 }]} />
            <Shade from={count ? .1 : .35} to={.96} />
            <View style={{ gap: 4 }}><Icon name={count ? 'compass' : 'lock'} size={18} color={count ? w.color : colors.tx3} /><T variant="caption" tone={count ? 'default' : 'muted'}>{w.name}</T><T variant="caption" color={colors.tx3}>{count ? t("home.journey.regionCount", { count }) : m.next?.world === w.id ? t("home.journey.trailForming") : t("home.journey.mist")}</T></View>
          </View>;
        })}
      </View>
      {m.hasStepData ? <><T variant="h2">{t("home.journey.explored", { steps: n(s.totalSteps) })}</T><T variant="caption" tone="muted">{s.today ? t("home.journey.todayLine", { steps: n(s.today.steps), sources: s.today.sources.map(sourceLabel).join(", "), date: date(s.today.updatedAt) }) : t("home.journey.noToday")}</T></> : <T variant="small">{t("home.journey.noStepData")}</T>}
      {observed || (s.observedSteps ?? 0) > 0 ? (
        <View style={{ gap: space.s2 }}>
          <T variant="eyebrow">{t("home.journey.observedEyebrow")}</T>
          <T variant="small">{t("home.journey.observedTotal", { steps: n(s.observedSteps ?? 0) })}</T>
          {observed ? <T variant="caption" tone="muted">{t("home.journey.observedToday", { steps: n(observed.steps), sources: observed.sources.map(sourceLabel).join(", ") })}</T> : null}
          <T variant="caption" tone="muted">{t("home.journey.observedPending")}</T>
        </View>
      ) : null}
      {m.next ? <View style={{ gap: space.s2 }}><T variant="eyebrow" tone="accent">{t("home.journey.nextEyebrow")}</T><T variant="bodyStrong">{m.next.name}</T><T variant="small">{t("home.journey.remaining", { steps: n(m.remaining) })}</T><ProgressBar value={m.segmentPercent / 100} accessibilityLabel={t("home.journey.nextA11y")} />{m.nextGrand && m.nextGrand.id !== m.next.id ? <T variant="caption">{t("home.journey.grand", { name: m.nextGrand.name, steps: n(m.grandRemaining) })}</T> : null}</View> : <T variant="bodyStrong" tone="accent">{t("home.journey.sagaDone")}</T>}
      <View style={{ gap: 6 }}><T variant="caption" tone="muted">{t("home.journey.saga", { steps: n(s.totalSteps), goal: n(s.goal) })}</T><ProgressBar value={m.sagaPercent / 100} height={4} accessibilityLabel={t("home.journey.sagaA11y")} /></View>
      {m.readyCount ? <><T variant="small" tone="accent">{t("home.journey.ready", { count: m.readyCount })}</T><Button label={t("home.journey.reveal")} loading={q.busy} onPress={confirm} /></> : null}
      {q.error ? <T variant="small" tone="err" accessibilityRole="alert">{q.error}</T> : null}
      <T variant="caption" tone="faint">{t("home.journey.rule")}</T>
      <Button label={t("home.journey.album", { n: m.earned.length })} kind="ghost" icon="journal" onPress={() => setAlbum(v => !v)} />
      {album ? <View style={{ gap: space.s3 }}>{!m.earned.length ? <T variant="small">{t("home.journey.firstMemory")}</T> : m.earned.slice().reverse().slice(0, visible).map(d => <View key={d.id} style={styles.entry}><Icon name="check" color={colors.cy} size={18} /><View style={{ flex: 1, gap: 4 }}><T variant="bodyStrong">{d.name}</T><T variant="small">{d.story}</T><T variant="caption" tone="faint">{t("home.journey.entry", { steps: n(d.steps), date: date(d.earnedAt!) })}</T></View></View>)}{visible < m.earned.length ? <Button label={t("home.journey.more")} kind="secondary" onPress={() => setVisible(v => v + 8)} /> : null}</View> : null}
    </>}
    <Button label={t("home.journey.sources")} kind="ghost" icon="cloud" onPress={() => navigation.navigate('Sources')} />
    <RewardReveal content={scene?.owner === owner ? scene.content : null} onClose={() => setScene(null)} />
  </Card>;
}

export function CareerMilestones({ owner }: { owner: string }) {
  const q = useJourney(), [open, setOpen] = useState(false), m = journeyModel(q.snapshot, owner);
  const [scene, setScene] = useState<{ owner: string; content: RevealContent } | null>(null);
  if (!m) return null;
  const confirm = async () => {
    const before = new Set(m.careerEarned.map(d => d.id)), s = await q.sync(), after = journeyModel(s, owner);
    const d = after?.careerEarned.find(d => !before.has(d.id));
    if (d) setScene({ owner, content: { color: colors.am, eyebrow: t("home.journey.careerConfirmedEyebrow"), title: d.title, insignia: t("common.level", { level: d.level }), text: d.description } });
  };
  return <Card testID="career-milestones" style={{ gap: space.s3 }}><T variant="eyebrow" tone="amber">{t("home.journey.careerEyebrow")}</T>
    {m.nextCareer ? <><T variant="bodyStrong">{t("common.levelRank", { level: m.nextCareer.level, rank: m.nextCareer.title })}</T><T variant="small">{m.nextCareer.description}</T></> : <T variant="bodyStrong">{t("home.journey.careerAllEarned")}</T>}
    <T variant="caption">{t("home.journey.careerEarned", { count: m.careerEarned.length })}</T>
    {m.careerReadyCount ? <Button label={t("home.journey.careerConfirm")} kind="secondary" loading={q.busy} onPress={confirm} /> : null}
    {q.error ? <T variant="small" tone="err" accessibilityRole="alert">{q.error}</T> : null}
    <Button label={t("home.journey.careerMine")} kind="ghost" onPress={() => setOpen(v => !v)} />
    {open ? m.snapshot.career.milestones.map(d => <View key={d.id} style={styles.entry}><Icon name={d.earnedAt ? 'medal' : 'lock'} size={20} color={d.earnedAt ? colors.am : colors.tx4} /><View style={{ flex: 1, gap: 4 }}><T variant="bodyStrong" tone={d.earnedAt ? 'default' : 'muted'}>{d.title}</T><T variant="caption">{d.earnedAt ? t("home.journey.careerConfirmed", { level: d.level, date: date(d.earnedAt) }) : t("home.journey.careerLocked", { level: d.level })}</T><T variant="small">{d.description}</T></View></View>) : null}
    <RewardReveal content={scene?.owner === owner ? scene.content : null} onClose={() => setScene(null)} />
  </Card>;
}

export function JourneyPreview({ owner }: { owner: string }) {
  const q = useJourney(), navigation = useNavigation(), m = journeyModel(q.snapshot, owner);
  return <Card tone="flat" onPress={() => navigation.navigate('Sentiers')} accessibilityLabel={t("home.journey.previewA11y")} style={{ gap: 6 }}><View style={styles.heading}><Icon name="compass" size={20} color={colors.cy} /><T variant="bodyStrong" style={{ flex: 1 }}>{t("home.journey.title")}</T><Icon name="chevron" size={18} color={colors.tx4} /></View><T variant="small">{m?.hasStepData && m.next ? t("home.journey.previewNext", { steps: n(m.remaining), name: m.next.name }) : t("home.journey.previewEmpty")}</T></Card>;
}
const styles = StyleSheet.create({ heading: { flexDirection: 'row', alignItems: 'center', gap: space.s2 }, map: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: radius.r2, overflow: 'hidden', borderWidth: 1, borderColor: colors.line2 }, region: { width: '50%', minHeight: 160, padding: space.s3, justifyContent: 'flex-end', overflow: 'hidden', backgroundColor: colors.bg }, landscape: { width: '100%', height: '100%' }, entry: { flexDirection: 'row', gap: space.s3, alignItems: 'flex-start', paddingVertical: space.s2 } });
