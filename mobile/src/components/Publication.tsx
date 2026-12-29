/* Une séance racontée (F39), comme sur le site (js/app/publication.js) : qui, quand, quoi, trois mesures, puis son image d'un bord à l'autre.
   Une sortie montre sa carte ; les autres séances, le dessin de leurs mesures. Un toucher ouvre la page de la séance. */
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Format, Sports, Training } from "../core";
import type { TrainingLog } from "../core/types";
import { useCarte } from "../data/carte";
import { envoiCourt } from "../data/history";
import { adventureQuery, profileQuery } from "../data/hooks";
import { t } from "../i18n";
import { jourSeance } from "../lib/ligneSeance";
import { resultMeasures, type Measure, type Sentence } from "../lib/result";
import { routeKey } from "../lib/routeKey";
import { sessionRoute } from "../lib/storyRoute";
import { kilometres } from "../lib/detailSeance";
import { nomSeance } from "../lib/structure";
import { colors, layout } from "../theme/tokens";
import { Icon } from "./Icon";
import { Sport } from "../ui/Rows";
import { Figure, LARGE, Txt } from "../ui/Txt";
import { Avatar } from "./Avatar";
import { CarteApercu, useSuite } from "./CarteApercu";
import { ImageSeance, useDessin } from "./ImageSeance";
import { Tap } from "./Pressable";

export const LARGEUR_MAX = 720;
/** D'un bord à l'autre de la colonne : l'image n'a pas de marge. */
export const useLargeur = () => Math.min(useWindowDimensions().width, LARGEUR_MAX);

/** Trois mesures. En montagne, le dénivelé dit plus que l'allure. */
export function troisMesures(log: TrainingLog): Measure[] {
  const l = resultMeasures(log, 4).filter((m) => m.id !== "rpe"), i = l.findIndex((m) => m.id === "elevation"), n = Number(String(l[i]?.value ?? "").replace(/\D/g, ""));
  return i > 1 && n >= 300 ? [l[0]!, l[i]!, l[1]!] : l.slice(0, 3);
}
/** Les mesures côte à côte ; un grand texte les met à la ligne, entières. `suite` : ce qui se pose à leur droite. */
export function Mesures({ liste, children }: { liste: { cle: string; valeur: string; unite: string; nom: string }[]; children?: ReactNode }) {
  return (
    <View style={styles.mesures}>
      {liste.map((m) => <View key={m.cle} accessible accessibilityLabel={`${m.nom}, ${m.valeur}${m.unite ? ` ${m.unite}` : ""}`}><Figure value={m.valeur} unit={m.unite || undefined} /><Txt as="secondary">{m.nom}</Txt></View>)}
      {children}
    </View>
  );
}
/** Le début d'une longue note, coupé entre deux mots ; elle se lit en entier dans la séance. */
export const debut = (note: string, max = 110) => (note.length > max ? `${note.slice(0, max).replace(/\s+\S*$/, "")}…` : note);

export function Publication({ log, owner, lire, moins = 0, phrase = null, onOuvrir }: { /** Ce que dit la séance quand rien ne la dessine : la phrase de son détail. */ phrase?: Sentence | null; log: TrainingLog; owner: string; /** Après le premier affichage : la carte ne retarde pas l'écran. */ lire: boolean; /** Ce que l'image rend pour qu'aucune rangée ne soit coupée par la barre. */ moins?: number; onOuvrir: (id: string) => void }) {
  const width = useLargeur(), { fontScale } = useWindowDimensions(), carte = useCarte(), d = log.details ?? {};
  const aventure = useQuery({ ...adventureQuery(owner), enabled: false }).data, cadre = (useQuery({ ...profileQuery(owner), enabled: false }).data?.appearance as Record<string, unknown> | undefined)?.frame;
  const eventId = log.client_event_id ?? null, promis = carte && Boolean(d.gpxStats || (d as { gps?: unknown }).gps);
  const trace = useQuery({ queryKey: [...routeKey(owner), "event", eventId], queryFn: () => sessionRoute(owner, eventId), enabled: lire && promis && !!eventId, staleTime: 60_000 });
  const suite = useSuite(carte, trace.data), dessin = useDessin(log, width, { track: trace.data?.track ?? null, moins });
  const mesures = useMemo(() => troisMesures(log), [log]), note = debut(String(d.note ?? "").trim()), quand = Training.at(log), jour = jourSeance(quand);
  const dit = [jour, Format.startOfDay(quand).getTime() === Format.startOfDay(new Date()).getTime() ? Format.time(Training.shown(log)) : ""].filter(Boolean).join(", ");
  // Une séance qui annonce un tracé lui garde sa place pendant la lecture.
  const attend = promis && !suite && (!lire || trace.isLoading), haut = Math.round(width * (width >= 600 ? 0.5 : 0.72)) - moins;
  const ouvrir = () => onOuvrir(log.id), envoi = envoiCourt(log);
  // Au-dessus des colonnes : ce qu'elles montrent, et leur meilleur kilomètre.
  const vite = useMemo(() => (dessin?.genre === "colonnes" ? kilometres(log, trace.data?.track ?? null).find((k) => k.rapide) : undefined), [dessin, log, trace.data]);
  const colonnes = vite && !suite && !attend ? { nom: t("image.colonnes"), valeur: t("image.mieux", { v: `${vite.temps} /km` }) } : null, muette = !note && !suite && !attend && !dessin && phrase; // une note écrite suffit : jamais deux phrases
  const texte = (
    <View style={styles.texte}>
      <View style={styles.tete}>
        <Avatar id={aventure?.owner === owner ? aventure.avatar : null} person={owner} frame={typeof cadre === "string" ? cadre : null} size={36} />
        <View style={{ flex: 1, minWidth: 0 }}><Txt as="row" beside={100}>{t("image.moi")}</Txt><Txt as="secondary" beside={100}>{dit}</Txt></View>
        {fontScale > LARGE ? null : suite || attend || dessin ? <Icon name={Sports.iconOf(log.sport)} size={26} color={colors.tx} /> : <Sport icon={Sports.iconOf(log.sport)} family={Sports.familyOf(log.sport)} framed />}
      </View>
      <View><Txt as="section">{nomSeance(log)}</Txt>{note ? <Txt as="secondary">{note}</Txt> : null}{envoi ? <Txt as="secondary" tone="attention" testID="publication-envoi">{envoi}</Txt> : null}</View>
      <Mesures liste={mesures.map((m) => ({ cle: m.id, valeur: m.value, unite: m.unit, nom: m.name }))} />
      {muette ? <Txt testID="phrase-publiee"><Txt as="row">{muette.strong}</Txt>{muette.rest}</Txt> : null}
      {colonnes ? <View style={styles.colonnes} testID="titre-colonnes"><Txt as="secondary">{colonnes.nom}</Txt><Txt as="row">{colonnes.valeur}</Txt></View> : null}
    </View>
  );
  const label = [nomSeance(log), dit, ...mesures.map((m) => `${m.name} ${m.value}${m.unit ? ` ${m.unit}` : ""}`), ...(muette ? [`${muette.strong}${muette.rest}`] : []), ...(colonnes ? [`${colonnes.nom}, ${colonnes.valeur}`] : []), ...(envoi ? [envoi] : [])].join(", ");
  return (
    <View style={styles.pub} testID="publication">
      <Tap onPress={ouvrir} accessibilityLabel={label} testID={`publication-${log.id}`} style={{ alignItems: "stretch" }}>
        {texte}
        {suite ? null : attend ? <View style={{ height: haut, backgroundColor: colors.ground }} /> : <ImageSeance dessin={dessin} width={width} />}
      </Tap>
      {suite ? <CarteApercu suite={suite} height={haut} uni onOuvrir={ouvrir} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pub: { marginHorizontal: -layout.margin },
  texte: { paddingHorizontal: layout.margin, paddingBottom: 14, gap: 8 },
  tete: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  colonnes: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 16 },
  mesures: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", columnGap: 32, rowGap: 8 },
});
