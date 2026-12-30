import { type ReactNode, useMemo } from "react";
import { useAtlasOuvert } from "../../data/atlas";
import type { TabParams } from "../../navigation/types";
import { useVillageOuvert } from "../../data/village";
import { AtlasAventure } from "../atlas/AtlasAventure";
import { VillageAventure } from "../village/VillageAventure";
import { AdventureMap } from "./AdventureMap";

/** The Aventure tab: the map fills the screen under the title, so the bell and the portrait are given to it (navigation/Tabs.tsx).
    The village takes its place when the server opens it for this account, before the Atlas (N5). */
export function AdventureScreen({ bell, portrait, params, onParams }: { bell?: ReactNode; portrait?: ReactNode; params?: TabParams["Adventure"]; /** The address was read: it is asked once. */ onParams?: () => void }) {
  const { defi, epreuve } = params ?? {}, demande = useMemo(() => (defi && epreuve ? { defi, epreuve } : null), [defi, epreuve]);
  const village = useVillageOuvert(), atlas = useAtlasOuvert();
  if (village) return <VillageAventure after={<>{bell}{portrait}</>} />;
  return atlas ? <AtlasAventure after={<>{bell}{portrait}</>} defi={demande} onDefi={onParams} /> : <AdventureMap before={portrait} after={bell} />;
}
