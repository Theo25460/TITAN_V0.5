/* F39 — two parts of a screen are told apart by one quiet strip, from edge to edge, as on the web site. No title, no frame. */
import { StyleSheet, View } from "react-native";
import { colors, layout } from "../theme/tokens";

export const Coupure = () => <View style={styles.strip} />;

const styles = StyleSheet.create({ strip: { height: 8, marginHorizontal: -layout.margin, marginVertical: 20, backgroundColor: colors.bg2 } });
