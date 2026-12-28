import { forwardRef, useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { feuille } from "../theme/mode";
import { colors, fonts, radius, TOUCH } from "../theme/tokens";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";
import { t } from "../i18n";

type Props = TextInputProps & { label?: string; hint?: string; error?: string | null; suffix?: string; secure?: boolean; compact?: boolean };

export const Field = forwardRef<TextInput, Props>(function Field({ label, hint, error, suffix, secure, compact, style, ...rest }, ref) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={{ gap: 6, flex: compact ? 1 : undefined }}>
      {label ? (
        <T variant="label">
          {label}
        </T>
      ) : null}
      <View style={[styles.box, focused && styles.focused, !!error && styles.error]}>
        <TextInput
          ref={ref}
          placeholderTextColor={colors.tx3}
          selectionColor={colors.tx}
          cursorColor={colors.tx}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          accessibilityHint={error ?? hint}
          secureTextEntry={secure ? hidden : undefined}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, compact && styles.inputCompact, style]}
          {...rest}
        />
        {suffix ? (
          <T variant="small" tone="faint" style={{ paddingRight: compact ? 10 : 14 }}>
            {suffix}
          </T>
        ) : null}
        {secure ? (
          <Tap onPress={() => setHidden((h) => !h)} accessibilityLabel={hidden ? t("common.field.showPassword") : t("common.field.hidePassword")} style={styles.eye} haptics={false}>
            <Icon name="eye" size={20} color={colors.tx3} />
          </Tap>
        ) : null}
      </View>
      {error ? (
        <T variant="small" tone="err" accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : hint ? (
        <T variant="small" tone="faint">
          {hint}
        </T>
      ) : null}
    </View>
  );
});

const styles = feuille(() => ({
  box: { flexDirection: "row", alignItems: "center", minHeight: TOUCH + 4, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.bg1 },
  focused: { borderColor: colors.tx },
  error: { borderColor: colors.err },
  input: { flex: 1, minWidth: 0, color: colors.tx, fontFamily: fonts.textSemi, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12 },
  inputCompact: { paddingHorizontal: 10 },
  eye: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", borderRadius: TOUCH },
}));
