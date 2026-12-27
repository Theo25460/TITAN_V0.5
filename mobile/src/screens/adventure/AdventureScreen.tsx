import { type ReactNode, useMemo } from "react";
import { useAtlasOuvert } from "../../data/atlas";
import type { TabParams } from "../../navigation/types";
import { AtlasAventure } from "../atlas/AtlasAventure";
import { AdventureMap } from "./AdventureMap";

/** The Aventure tab: the map fills the screen under the title, so the bell and the portrait are given to it (navigation/Tabs.tsx).
    The Atlas takes its place when the server opens it for this account (N5). */
export function AdventureScreen({ tools, params, onParams }: { tools?: ReactNode; params?: TabParams["Adventure"]; /** The address was read: it is asked once. */ onParams?: () => void }) {
  const { defi, epreuve } = params ?? {}, demande = useMemo(() => (defi && epreuve ? { defi, epreuve } : null), [defi, epreuve]);
  return useAtlasOuvert() ? <AtlasAventure after={tools} defi={demande} onDefi={onParams} /> : <AdventureMap after={tools} />;
}
