/* R7: the age at sign-up. A band, never a date of birth, and nothing chosen beforehand (js/core/accords.js). */
import { View } from "react-native";
import { Accords, type AgeBand } from "../core";
import { t } from "../i18n";
import { feuille } from "../theme/mode";
import { colors, radius, TOUCH } from "../theme/tokens";
import { Tap } from "./Pressable";
import { T } from "./Text";

/* i18n-dynamic: "accords.age.band." (15+, 13-14) */
export const ageName = (band: AgeBand) => t(`accords.age.band.${band}`);

export function AgeChoice({ value, onChange, error, titled = true }: { value: AgeBand | null; onChange: (band: AgeBand) => void; error?: string; titled?: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      {titled ? <T variant="small" tone="default">{t("accords.age.title")}</T> : null}
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t("accords.age.title")}>
        {Accords.TRANCHES.map((band) => (
          <Tap key={band} onPress={() => onChange(band)} accessibilityRole="radio" accessibilityState={{ checked: value === band }} accessibilityLabel={ageName(band)} testID={`age-${band}`}
            style={[styles.choice, error ? { borderColor: colors.err } : null, value === band && styles.on]}>
            <T variant="bodyStrong" color={value === band ? colors.tx : colors.tx2}>{ageName(band)}</T>
          </Tap>
        ))}
      </View>
      <T variant="small">{t("accords.age.help")}</T>
      {error ? <T variant="small" tone="err" accessibilityRole="alert">{error}</T> : null}
    </View>
  );
}

const styles = feuille(() => ({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { flexGrow: 1, flexBasis: 136, minHeight: TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line4, alignItems: "center", justifyContent: "center" },
  on: { borderColor: colors.tx, backgroundColor: colors.bg3 },
}));
