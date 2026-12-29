/* A page of TITAN written by the administration in an announcement (« /adventure »): the screen of the app that shows the same thing, or the
   website when the app has none. The rule that reads announcements only lets such paths through (core/web/annonces.js). */
import { Linking } from "react-native";
import { SITE_URL } from "./config";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };
const ONGLETS: Record<string, string> = { aujourdhui: "QG", training: "Record", stats: "Progress", adventure: "Adventure", social: "Community" };
const ECRANS: Record<string, string> = { profile: "Profile", journal: "Journal", notifications: "Inbox", objectifs: "Goals", planning: "Plan", "titan-plus": "TitanPlus" };

export function ouvrirPageDeTitan(navigation: Nav, href: string) {
  const page = /^\/([a-z-]+)(?:\.html)?\/?$/.exec(href)?.[1] ?? "";
  if (Object.hasOwn(ONGLETS, page)) return navigation.navigate("Tabs", { screen: ONGLETS[page] });
  if (Object.hasOwn(ECRANS, page)) return navigation.navigate(ECRANS[page]!);
  void Linking.openURL(`${SITE_URL}${href}`).catch(() => undefined);
}
