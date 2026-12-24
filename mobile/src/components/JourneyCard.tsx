import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { Format } from '../core';
import { useJourney } from '../data/journey';
import { t } from '../i18n';
import { journeyModel } from '../lib/journey';
import { colors, space } from '../theme/tokens';
import { Card } from './Card';
import { Icon } from './Icon';
import { T } from './Text';
const n = (v: number) => Format.number(v);

export function JourneyPreview({ owner }: { owner: string }) {
  const q = useJourney(), navigation = useNavigation(), m = journeyModel(q.snapshot, owner);
  return <Card tone="flat" onPress={() => navigation.navigate('Sentiers')} accessibilityLabel={t("home.journey.previewA11y")} style={{ gap: 6 }}><View style={styles.heading}><Icon name="compass" size={20} color={colors.cy} /><T variant="bodyStrong" style={{ flex: 1 }}>{t("home.journey.title")}</T><Icon name="chevron" size={18} color={colors.tx4} /></View><T variant="small">{m?.hasStepData && m.next ? t("home.journey.previewNext", { steps: n(m.remaining), name: m.next.name }) : t("home.journey.previewEmpty")}</T></Card>;
}
const styles = StyleSheet.create({ heading: { flexDirection: 'row', alignItems: 'center', gap: space.s2 }, entry: { flexDirection: 'row', gap: space.s3, alignItems: 'flex-start', paddingVertical: space.s2 } });
