/* La mission de l'aventure en une rangée (ACC-07) : le même monde, la même balise et la même phrase que l'écran Aventure
   (core/web/aventure-carte.js et screens/adventure/Mission.tsx). */
import { Carte, Codex, type Mission, type World } from "../core";
import type { AdventureSnapshot } from "../core/types";
import { t } from "../i18n";
import { missionSentence } from "../screens/adventure/Mission";
import { localWorld } from "./adventureAccess";

export function aventureEnCours(snapshot: AdventureSnapshot | null): { monde: World; mission: Mission } | null {
  if (!snapshot) return null;
  const campagnes = snapshot.campaigns ?? [], c = campagnes.find((x) => x.id === snapshot.selected_world && x.chapter > 0) ?? campagnes.find((x) => x.chapter > 0 && x.chapter <= 9);
  const trouve = Codex.worlds.find((w) => w.id === (c?.id || snapshot.selected_world)) ?? Codex.worlds[0];
  if (!trouve) return null;
  const monde = localWorld(trouve);
  return { monde, mission: Carte.mission({ monde, p: c ?? campagnes.find((x) => x.id === monde.id), acces: "open", lancee: campagnes.some((x) => x.chapter > 0) }) };
}

/** Le titre et la phrase de la rangée ; null quand ce monde est fermé. */
export function missionDite({ mission: m }: { mission: Mission }): { titre: string; phrase: string } | null {
  if (m.etat === "ferme") return null;
  const titre = t("common.tab.adventure"); // le nom d'une étape ne dit rien à qui ne la connaît pas
  if ("phrase" in m) return { titre, phrase: missionSentence(m) };
  return { titre, phrase: t(m.etat === "preparation" ? "adventure.mission.depart" : m.etat === "fini" ? "adventure.next.done" : "adventure.next.question") };
}
