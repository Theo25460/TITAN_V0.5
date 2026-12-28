import { View } from "react-native";
import { useSpace } from "../theme/space";
import { feuille } from "../theme/mode";
import { colors, space, TOUCH } from "../theme/tokens";
import { Tap } from "./Pressable";
import { T } from "./Text";

/* A section opens like a line of a printed programme: a rule across the column, then its title set as a real heading. The rule
   carries the structure, so the blocks under it do not each need a box. */
export function Section({ title, action, onAction, children, rule = true }: { title: string; action?: string; onAction?: () => void; children: React.ReactNode; rule?: boolean }) {
  const theme = useSpace();
  return (
    <View style={{ gap: space.s3 }}>
      <View style={[styles.head, rule && styles.rule]}>
        <T variant="h3" style={{ flex: 1 }}>
          {title}
        </T>
        {action && onAction ? (
          <Tap onPress={onAction} accessibilityLabel={action} style={styles.action} haptics={false}>
            <T variant="label" color={theme.accent}>
              {action}
            </T>
          </Tap>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = feuille(() => ({
  head: { flexDirection: "row", alignItems: "center", minHeight: 36 },
  rule: { borderTopWidth: 2, borderTopColor: colors.tx, paddingTop: space.s2, marginTop: space.s3 },
  action: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 8 },
}));
