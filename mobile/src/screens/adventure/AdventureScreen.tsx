import type { ReactNode } from "react";
import { AdventureMap } from "./AdventureMap";

/** The Aventure tab: the map fills the screen under the title, so the bell and the portrait are given to it (navigation/Tabs.tsx). */
export function AdventureScreen({ tools }: { tools?: ReactNode }) {
  return <AdventureMap after={tools} />;
}
