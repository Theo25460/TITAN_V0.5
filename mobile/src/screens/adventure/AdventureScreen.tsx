import type { ReactNode } from "react";
import { useAtlasOuvert } from "../../data/atlas";
import { AtlasAventure } from "../atlas/AtlasAventure";
import { AdventureMap } from "./AdventureMap";

/** The Aventure tab: the map fills the screen under the title, so the bell and the portrait are given to it (navigation/Tabs.tsx).
    The Atlas takes its place when the server opens it for this account (N5). */
export function AdventureScreen({ tools }: { tools?: ReactNode }) {
  return useAtlasOuvert() ? <AtlasAventure after={tools} /> : <AdventureMap after={tools} />;
}
