/* « Démarrer » et « Déjà fait » d'une séance prévue (L4 : ACC-04, PLA-02). Le toucher a déjà eu lieu : la séance part tout de suite, avec
   sa durée pour but. Une séance ou une sortie qui attend sur ce téléphone passe avant : la fonction l'ouvre au lieu d'en lancer une autre. */
import { useNavigation } from "@react-navigation/native";
import { GpsEngine } from "../core";
import { useLiveFlag, useSavedLive } from "../data/live";
import { DEFAULT_DIRECT, type DirectSettings } from "./direct";
import { useGpsRecording } from "./useGpsRecording";

type Seance = { sport: string; minutes: number | null; km?: number | null };
export function useDemarrer() {
  const navigation = useNavigation();
  const avecDirect = useLiveFlag(), direct = useSavedLive(), sortie = useGpsRecording()?.rec ?? null;
  return {
    demarrer({ sport, minutes }: Seance) {
      if (sortie) return navigation.navigate("GpsRecord", { sport: sortie.sport });
      if (avecDirect && direct) return navigation.navigate("LiveSession", { sport: direct.sport });
      const start: DirectSettings = { ...DEFAULT_DIRECT, goal: minutes ? { kind: "time", value: minutes } : null };
      if (avecDirect) return navigation.navigate("LiveSession", { sport, start });
      if (GpsEngine.isGpsSport(sport)) return navigation.navigate("GpsRecord", { sport, start });
      navigation.navigate("SessionForm", { sport, chrono: true });
    },
    dejaFait: ({ sport, minutes, km = null }: Seance) => navigation.navigate("SessionForm", { sport, mode: "done", prevue: { minutes, km } }),
  };
}
