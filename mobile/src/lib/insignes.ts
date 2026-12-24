/* Les insignes d'une personne (L7) : un par chapitre d'aventure terminé, un par expédition d'équipe. Le serveur dit lesquels sont gagnés ;
   ici, leur nom dans la langue de l'app, leur dessin et la couleur de leur monde. Mêmes clés que js/core/titles.js sur le site. */
import type { IconName } from "../components/Icon";
import type { AdventureSnapshot } from "../core/types";
import { localWorlds } from "./adventureAccess";

export type Insigne = { key: string; label?: string | null };
export type Gagne = Insigne & { nom: string; detail: string };
const CHAPITRES: IconName[] = ["compass", "route", "journal", "leaf", "layers", "target", "bolt", "shield", "crown"];
const lire = (key: string) => {
  const m = /^chapter:(aube|marees|forge|aurores):([1-9])$/.exec(key);
  const monde = m ? localWorlds().find((w) => w.id === m[1]) : undefined;
  return monde ? { monde, numero: Number(m![2]), chapitre: monde.chapters[Number(m![2]) - 1] } : null;
};

/** Le nom, vide quand rien ne le dit : un insigne sans nom ne s'affiche pas. Celui d'une expédition vient du serveur. */
export function dessiner(x: Insigne | null | undefined): { nom: string; icon: IconName; couleur?: string } {
  const c = x ? lire(x.key) : null;
  if (c) return { nom: c.chapitre?.title ?? "", icon: CHAPITRES[c.numero - 1]!, couleur: c.monde.color };
  return { nom: x?.key.startsWith("exp:") ? (x.label ?? "") : "", icon: "mountain" };
}

/** Tout ce que cette personne peut porter ou montrer, le plus récent d'abord. */
export function gagnes(rewards: AdventureSnapshot["rewards"] = [], titres: { id: string; title: string; expedition: string }[] = []): Gagne[] {
  const chapitres = rewards.slice().sort((a, b) => new Date(b.earned_at).getTime() - new Date(a.earned_at).getTime()).flatMap((r) => {
    const key = `chapter:${r.world}:${r.chapter}`, c = lire(key);
    return c?.chapitre ? [{ key, nom: c.chapitre.title, detail: c.monde.name }] : [];
  });
  return [...chapitres, ...titres.filter((x) => x?.id && x.title).map((x) => ({ key: `exp:${x.id}`, label: x.title, nom: x.title, detail: x.expedition || "" }))];
}
