/* L'image d'une séance sans carte (F39) : un dessin fait de ses propres mesures, peint avec les couleurs de la charte. Les formes viennent de
   core/image.ts, les mêmes que sur le site. En musculation, les exercices sont du texte : ils grandissent avec les réglages du téléphone. */
import { useMemo } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Format, Progress } from "../core";
import { Images, type Dessin, type LigneSerie } from "../core/image";
import { exerciseLabel } from "../core/session";
import type { TrainingLog } from "../core/types";
import { t } from "../i18n";
import { kilometres } from "../lib/detailSeance";
import type { Track } from "../lib/gpsTrack";
import { feuille } from "../theme/mode";
import { colors, familyColors, layout, radius } from "../theme/tokens";
import { Txt } from "../ui/Txt";

/** Les noms de couleur du module, dits par la charte du mode en cours. */
const ton = (nom: string): string => ({ trace: colors.cy, fond: colors.bg, encre: colors.tx, eau: colors.water, bois: colors.wood, foret: colors.forest, terrain: colors.ground, roche: colors.rock })[nom] ?? familyColors[nom] ?? colors.tx;

/** Ce que vaut le dessin, en quelques mots. */
export function legende(r: Dessin): string {
  if (r.genre === "piste") return r.unite < 1 ? t("image.pisteCourte") : t("image.piste", { km: Format.number(r.unite) });
  if (r.genre === "distance") return t("image.distance", { km: Format.number(r.compte) });
  if (r.genre === "bassin") return t("image.bassin", { count: r.compte, m: r.unite });
  if (r.genre === "sommet") return t("image.sommet", { m: Format.number(r.unite) });
  if (r.genre === "voies") return t(r.compte ? "image.voies" : "image.essais", { count: r.compte });
  if (r.genre === "cadran") return t("image.cadran", { count: r.compte });
  if (r.genre === "trace") return t("image.trace");
  return t(r.genre === "colonnes" ? "image.colonnes" : r.genre === "profil" ? "image.profil" : "image.depart");
}
const poids = (e: LigneSerie) => (e.kg ? `${Format.number(e.kg, 2)} kg` : e.reps ? t("image.reps", { count: e.reps }) : `${e.secondes} s`);

const Series = ({ r }: { r: Dessin }) => (
  <View style={[styles.series, { backgroundColor: ton(r.fond) }]} testID="image-series">
    {(r.lignes ?? []).map((e, k) => (
      <View key={k} accessible accessibilityLabel={`${exerciseLabel(e.nom)}, ${poids(e)}, ${t("progres.series", { count: e.blocs.length })}`} style={{ gap: 6 }}>
        <View style={styles.nom}><Txt as="row" style={{ flexShrink: 1 }}>{exerciseLabel(e.nom)}</Txt><Txt as="row">{poids(e)}</Txt></View>
        <View style={[styles.barre, { width: `${Math.round(e.part * 100)}%` }]}>{e.blocs.map((b, i) => <View key={i} style={{ flex: Math.max(1, Math.round(b * 1000)), borderRadius: radius.r1, backgroundColor: colors.tx }} />)}</View>
      </View>
    ))}
    {r.reste ? <Txt as="secondary" color={colors.tx}>{t("image.reste", { count: r.reste })}</Txt> : null}
  </View>
);

/** `width` : d'un bord à l'autre de la colonne. */
export function Peint({ r, width, dit, montre }: { r: Dessin; width: number; dit: string; montre: boolean; }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={dit} style={{ width, height: Math.round((width * r.H) / r.L), backgroundColor: ton(r.fond), overflow: "hidden" }} testID={`image-${r.genre}`}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${r.L} ${r.H}`}>
        {r.formes.map((f, i) => (
          <Path key={i} d={f.d} fill={f.plein ? ton(f.plein) : "none"} stroke={f.trait ? ton(f.trait) : "none"} strokeWidth={f.large} strokeDasharray={f.tirets} strokeLinecap="round" strokeLinejoin="round"
            fillOpacity={f.plein ? f.opacite : undefined} opacity={f.plein ? undefined : f.opacite} />
        ))}
      </Svg>
      {(r.reperes ?? []).map((x, i) => <Txt key={i} as="legend" color={colors.tx} maxFontSizeMultiplier={1.4} style={[styles.km, { left: x.x * width - 40, top: (x.y * r.H * width) / r.L }]}>{`${Format.number(x.km)}${i ? "" : " km"}`}</Txt>)}
      {montre ? <View style={styles.dit}><Txt as="legend" color={colors.tx} maxFontSizeMultiplier={1.6}>{dit}</Txt></View> : null}
    </View>
  );
}
const BOITE = { petit: { L: 390, H: 200 }, fil: { L: 390, H: 160 }, /** Le premier écran : rien d'autre à montrer. */ depart: { L: 390, H: 280 }, large: { L: 720, H: 320 } };
const boiteDe = (width: number, fil: boolean) => (width >= 600 ? BOITE.large : fil ? BOITE.fil : BOITE.petit);

/** Le dessin d'une séance, ou rien quand elle n'a aucune mesure. */
export function useDessin(log: (Partial<TrainingLog> & { sport: string }) | null, width: number, { fil = false, track = null, moins = 0 }: { fil?: boolean; track?: Track | null; moins?: number } = {}): Dessin | null {
  return useMemo(() => {
    if (!log) return null;
    const entier = log as TrainingLog, minutes = Progress.minutesOf(entier)?.minutes || 0, km = log.date ? kilometres(entier, track).map((x) => ({ v: x.vitesse })) : [];
    const boite = boiteDe(width, fil);
    return Images.dessin(log, { ...boite, H: boite.H - Math.round((moins * boite.L) / width), minutes, km });
  }, [log, width, fil, track, moins]);
}
export function ImageSeance({ dessin: r, width }: { dessin: Dessin | null; width: number }) {
  if (!r) return null;
  if (r.genre === "series") return <Series r={r} />;
  return <Peint r={r} width={width} dit={legende(r)} montre={["piste", "bassin"].includes(r.genre)} />;
}
/** Le premier jour ; `amis` : personne encore dans le Fil. */
export function ImageDepart({ width, amis = false, bas = amis }: { width: number; amis?: boolean; /** Sous autre chose : moins haut. */ bas?: boolean }) {
  const r = useMemo(() => Images.depart({ ...(width >= 600 ? BOITE.large : bas ? BOITE.petit : BOITE.depart), amis }), [width, amis, bas]);
  return <Peint r={r} width={width} dit={t(amis ? "image.rencontre" : "image.depart")} montre={false} />;
}

const styles = feuille(() => ({
  series: { paddingHorizontal: layout.margin, paddingTop: 20, paddingBottom: 22, gap: 16 },
  nom: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12 },
  barre: { flexDirection: "row", gap: 3, height: 14 },
  km: { position: "absolute", width: 80, textAlign: "center" },
  dit: { position: "absolute", left: 10, bottom: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.r1, backgroundColor: colors.bg },
}));
