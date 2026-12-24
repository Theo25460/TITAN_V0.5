import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Format } from '../core';
import { useJourney } from '../data/journey';
import { formatDate, t } from '../i18n';
import { journeyModel } from '../lib/journey';
import { colors, space } from '../theme/tokens';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { RewardReveal, type RevealContent } from './RewardReveal';
import { T } from './Text';
const n = (v: number) => Format.number(v);
const date = (v: string) => formatDate(v, { day: 'numeric', month: 'long', year: 'numeric' });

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
const styles = StyleSheet.create({ heading: { flexDirection: 'row', alignItems: 'center', gap: space.s2 }, entry: { flexDirection: 'row', gap: space.s3, alignItems: 'flex-start', paddingVertical: space.s2 } });
