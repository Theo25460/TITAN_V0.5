/* Les grades et les insignes à l'écran, les mêmes que sur le site (js/app/crest.js). En relief à partir de 44 points, à plat en dessous ;
   tout est dans l'application, donc visible hors ligne. Les dessins et leurs sources : design/insignes/LISEZ-MOI.md. Rien n'est gagné ici. */
import { Image } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { EffortRules, Insignes } from "../core";
import { GRANDES, PETITES } from "../core/insigneImages.generated";
import { PLATS, type Trait } from "../core/insignes.generated";
import { t } from "../i18n";
import { rankName } from "../lib/adventureAccess";
import { colors } from "../theme/tokens";

export const RANK_IDS = ["eclaireur", "explorateur", "sentinelle", "gardien", "champion", "titan", "legende"] as const;
export type RankId = (typeof RANK_IDS)[number];

export const rankIdOf = (level: number): RankId => {
  const id = EffortRules.rank(level).id as RankId;
  return (RANK_IDS as readonly string[]).includes(id) ? id : "eclaireur";
};

/** Au-delà, la grande image : 86 points font 258 pixels sur un écran à trois pixels par point, la limite de la petite. */
const GRANDE_DES = 86;
const image = (nom: string, size: number) => (size > GRANDE_DES && GRANDES[nom]) || PETITES[nom];
const boite = (size: number) => ({ width: size, height: size, flexShrink: 0 });

/** Le grade, en relief, et son nom pour un lecteur d'écran. */
export function RankCrest({ rank, size = 96 }: { rank: RankId; size?: number }) {
  const def = EffortRules.RANKS.find((r: { id: string }) => r.id === rank) as { level: number; name: string } | undefined;
  return (
    <Image source={image(`grade-${rank}`, size)} style={boite(size)} resizeMode="contain" fadeDuration={0} accessible accessibilityRole="image"
      accessibilityLabel={t("adventure.crest.label", { rank: def ? rankName(def.level, def.name) : "" })} accessibilityIgnoresInvertColors testID={`rank-badge-${rank}`} />
  );
}

/** Un insigne, en relief. `cle` : core/web/insignes.js. Son nom est toujours écrit à côté : l'image ne se lit pas. */
export function Insigne({ cle, size = 44 }: { cle: string; size?: number }) {
  const source = image(cle, size);
  return source ? <Image source={source} style={boite(size)} resizeMode="contain" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors testID={`dessin-${cle}`} /> : null;
}

const TAGS = { g: G, path: Path, circle: Circle } as const;
type Encres = Record<string, string>;
const traits = (liste: readonly Trait[], encres: Encres) => liste.map(([tag, props, enfants], k) => {
  const C = TAGS[tag] as React.ComponentType<Record<string, unknown>>;
  return <C key={k} {...props} {...(props.fill ? { fill: encres[props.fill] ?? props.fill } : null)} {...(props.stroke ? { stroke: encres[props.stroke] ?? props.stroke } : null)}>{enfants ? traits(enfants, encres) : null}</C>;
});
/** Le dessin à plat, pour 24 points ou un peu plus. `lit` : gagné ; sinon il reste éteint. */
export function Signe({ cle, size = 24, lit = true, label }: { cle: string; size?: number | `${number}%`; lit?: boolean; label?: string }) {
  const { commun, mondes } = Insignes.COULEURS;
  const encres: Encres = lit ? { ...commun, i: mondes[cle.split("-")[0]!] ?? commun.i } : { i: colors.bg4, a: colors.bg4, e: colors.bg };
  return <Svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }} accessible={!!label} accessibilityLabel={label} testID={`signe-${cle}`}>{traits(PLATS[cle] ?? [], encres)}</Svg>;
}

/** La balise d'un chapitre : l'insigne qu'elle donne, allumé ou éteint. */
export const BeaconEmblem = ({ world, number, size, lit = true }: { world: string; number: number; size?: number | `${number}%`; lit?: boolean }) =>
  <Signe cle={`${world}-${number}`} size={size} lit={lit} label={t(lit ? "adventure.crest.beaconLit" : "adventure.crest.beaconOff")} />;
