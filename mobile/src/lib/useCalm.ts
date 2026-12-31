/* A moment where a question may come: the tabs are on screen, and no outing is under way. */
import { NavigationContainerRefContext } from "@react-navigation/native";
import { useContext, useEffect, useState } from "react";
import { useGpsRecording } from "./useGpsRecording";

export function useCalm(): boolean {
  const container = useContext(NavigationContainerRefContext), outing = useGpsRecording();
  const [tabs, setTabs] = useState(false);
  useEffect(() => {
    const look = () => { const routes = container?.getRootState()?.routes; setTabs(!routes || routes[routes.length - 1]?.name === "Tabs"); };
    look();
    return container?.addListener("state", look);
  }, [container]);
  return tabs && !!outing && !outing.rec;
}
