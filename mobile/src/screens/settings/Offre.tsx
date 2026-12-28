/* TITAN+ (L7 : ABO-01, 02, 03), la même offre que js/app/titan-plus.js sur le site : deux périodes de la personne (N10), quatre avantages, le prix du
   magasin, un bouton, une phrase sur l'équité en bas. Cette vue ne vend rien elle-même : TitanPlusScreen (Google Play) et TitanPlusIos (App Store)
   lui donnent leurs prix et leurs gestes. Les offres pour les coachs tiennent dans une feuille. */
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SHOWS_ADS } from "../../ads/iosAdIds";
import { Icon, type IconName } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { Format, HistoryWindow, Sports } from "../../core";
import { Offres, type Cote } from "../../core/offres";
import { useServerFlag } from "../../data/flags";
import { useLogs } from "../../data/hooks";
import { formatDate, getLocale, t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { minuscule } from "../../lib/progresPhrases";
import type { PLANS } from "../../lib/playBilling";
import { useSpace } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ridge } from "../../ui/Charts";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { fits, Txt } from "../../ui/Txt";

export type Plan = {
  plan: (typeof PLANS)[number]["plan"]; name: string;
  /** Le prix du magasin, ou la phrase qui dit pourquoi il n'y en a pas. Rien quand le magasin n'a pas pu être lu : `panne` le dit. */
  prix?: string;
  /** L'offre que cette personne a déjà dans ce magasin. */
  detecte?: string;
  geste?: { libelle: string; id: string; occupe: boolean; onPress: () => void } | null;
  /** Le magasin a rendu les autres offres, pas celle-ci : on peut les relire. */
  relire?: { id: string; onPress: () => void } | null;
};
export type AvantageOuvert = "comparer" | "bilans" | "routines" | "laboratoire";
type Avantage = AvantageOuvert | "pub";
const AVANTAGES: [Avantage, IconName][] = [["comparer", "chart"], ["bilans", "journal"], ["routines", "weight"], ["laboratoire", "search"], ["pub", "close"]];
/** Ce que chaque offre pour les coachs ajoute : sa capacité, puis la même suite. */
const COACH: Record<string, MessageKey[]> = {
  coach: ["settings.plus.coachPerk1", "settings.plus.forYou", "settings.plus.coachPerk4"],
  coach_pro: ["settings.plus.proPerk1", "settings.plus.forYou", "settings.plus.proPerk4"],
};
const HAUT = 72;

export function Offre({ surCoachs = false, changer: coachActif = false, titre, phrase, phraseId, plans, attente, bloque, note, noteSous, panne, haut, pied, legal, onStats, onAvantage }: {
  /** Venu de l'espace coach : la feuille des offres coach s'ouvre dès que l'une d'elles peut s'acheter. */
  surCoachs?: boolean;
  /** Une offre Coach est active : TITAN+ n'est plus à vendre, il est une des offres de « Changer d'offre ». */
  changer?: boolean;
  titre: string; phrase?: string; phraseId?: string;
  plans: Plan[]; attente: boolean; bloque: boolean; note: string | null; haut?: ReactNode;
  /** L'offre dont la note parle : celle de TITAN+ s'écrit sous son bouton. */
  noteSous?: Plan["plan"];
  /** Une lecture a échoué : la note, ou cette phrase, puis « Réessayer ». */
  panne?: { phrase: string; onPress: () => void } | null;
  pied?: ReactNode; legal?: ReactNode; onStats?: (exemple: ExempleMontre | null) => void;
  /** Avec TITAN+ : chaque avantage s'ouvre d'ici, dans l'application. Sans lui, la liste se lit. */
  onAvantage?: (id: AvantageOuvert) => void;
}) {
  useLocale();
  const [ferme, setFerme] = useState(!surCoachs), [ouvert, setOuvert] = useState(false), setCoachs = (oui: boolean) => { setFerme(true); setOuvert(oui); };
  // Le laboratoire ne se promet que s'il est ouvert.
  const labo = useServerFlag("screens.laboratoire"), exemple = useExemple();
  // Rien à changer d'ici (offre prise ailleurs) : la feuille montre les offres coach, comme avant.
  const changer = coachActif && plans.some((p) => p.geste);
  const nomFeuille = changer ? t("settings.plus.changeOffer") : t("profil.offre.coachs");
  const plus = plans.find((p) => p.plan === "titan_plus"), feuille = plans.filter((p) => changer ? p.geste || p.relire || p.plan !== "titan_plus" : p.plan !== "titan_plus");
  const autres = feuille.length && !attente ? <Button kind={changer ? "secondary" : "text"} label={nomFeuille} disabled={changer && bloque} onPress={() => setCoachs(true)} testID="plus-coachs" /> : null;
  const coachs = ouvert || (!ferme && !attente && feuille.some((p) => p.geste));
  const dit = note ? <Txt as="secondary" accessibilityRole="alert" testID="plus-note">{note}</Txt> : null;
  const prix = !attente && !onStats && !coachActif ? plus : undefined, sousLePrix = prix && noteSous === "titan_plus" ? dit : null;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={{ gap: 4 }}>
          <Txt as="opening">{titre}</Txt>
          {phrase ? <Txt as="secondary" testID={phraseId}>{phrase}</Txt> : null}
        </View>
        {haut}
        <DeuxPeriodes e={exemple} />
        <View>
          {/* Une version sans publicité ne vend pas « aucune publicité ». */}
          {AVANTAGES.filter(([id]) => (id !== "pub" || SHOWS_ADS) && (id !== "laboratoire" || labo)).map(([id, dessin], i, l) => <ListRow key={id} dense last={i === l.length - 1} visual={<Icon name={dessin} size={24} color={colors.tx2} />} title={nom(id)} detail={detail(id)} onPress={onAvantage && id !== "pub" ? () => onAvantage(id) : undefined} testID={`plus-avantage-${id}`} />)}
        </View>
        <View style={{ gap: 4 }}>
          {attente ? <Skeleton rows={1} /> : prix ? <Prix p={prix} bloque={bloque} dit={sousLePrix} /> : null}
          {panne ? (
            <View style={{ gap: 8 }}>
              {dit ? sousLePrix ? null : dit : <Txt as="secondary" accessibilityRole="alert">{panne.phrase}</Txt>}
              <Button kind="secondary" label={t("common.retry")} disabled={bloque} onPress={panne.onPress} testID="retry-store" />
            </View>
          ) : null}
          {onStats ? <Button label={t("profil.offre.ouvrirStats")} onPress={() => onStats(exemple || null)} testID="plus-stats" /> : null}
          {changer ? autres : null}
          {pied}
          {changer ? null : autres}
          {panne || sousLePrix ? null : dit}
        </View>
        <Txt as="secondary" testID="plus-fairplay">{t("profil.offre.equite")}</Txt>
        {legal}
      </Screen>
      <LocalSheet visible={coachs} onClose={() => setCoachs(false)} title={nomFeuille}>
        <View style={{ gap: layout.section, paddingBottom: 8 }}>
          {feuille.map((p) => (
            <View key={p.plan} style={{ gap: 6 }} testID={p.plan === "titan_plus" ? undefined : `plan-${p.plan}`}>
              <Txt as="section">{p.name}</Txt>
              {(COACH[p.plan] ?? []).map((k) => <Txt key={k} as="secondary">{t(k)}</Txt>)}
              {/* La feuille se ferme avant que le magasin ouvre la sienne. */}
              <Prix p={p.geste ? { ...p, geste: { ...p.geste, onPress: () => { setCoachs(false); p.geste!.onPress(); } } } : p} bloque={bloque} />
            </View>
          ))}
        </View>
      </LocalSheet>
    </View>
  );
}

// i18n-dynamic: "profil.offre.avantages."
/** Ce qui se compare : 4 semaines en gratuit, 12 ou 26 avec TITAN+ (F38). */
const LIBRE = Offres.nombre("semaines", "gratuit"), [COURT, LONG] = Offres.SEMAINES.filter((n) => n > LIBRE);
const DITS = { libre: LIBRE, court: COURT!, long: LONG!, n: Offres.nombre("routines", "titan_plus"), vues: Offres.nombre("vues", "titan_plus"), gratuit: Offres.nombre("routines", "gratuit") };
const nom = (id: Avantage) => t(`profil.offre.avantages.${id}` as MessageKey, DITS);
const detail = (id: Avantage) => (id === "pub" || id === "bilans" ? undefined : t(`profil.offre.avantages.${id}Detail` as MessageKey, DITS));

function Prix({ p, bloque, dit }: { p: Plan; bloque: boolean; dit?: ReactNode }) {
  return (
    <View style={{ gap: 8 }} testID={p.plan === "titan_plus" ? "plan-titan_plus" : undefined}>
      {/* Un prix se lit comme un chiffre ; la phrase qui le remplace reste une phrase. */}
      {p.prix ? <Txt as={/\d/.test(p.prix) ? "figureMid" : "secondary"} testID={`price-${p.plan}`}>{p.prix}</Txt> : null}
      {p.detecte ? <Txt as="secondary">{p.detecte}</Txt> : null}
      {p.geste ? <Button label={p.geste.libelle} loading={p.geste.occupe} disabled={bloque && !p.geste.occupe} onPress={p.geste.onPress} testID={p.geste.id} /> : null}
      {p.relire ? <Button kind="secondary" label={t("common.retry")} disabled={bloque} onPress={p.relire.onPress} testID={p.relire.id} /> : null}
      {dit}
    </View>
  );
}

export type ExempleMontre = { semaines: 4 | 12 | 26; sport: string | null };
/** Les deux périodes de cette personne (N10), avec la règle de « Comparer ». null : trop peu de séances. undefined : le journal n'est pas encore lu, ou
    pas assez loin pour le dire. */
function useExemple() {
  const { active, coverage, isLoading } = useLogs();
  return useMemo(() => {
    if (isLoading) return undefined;
    const now = new Date(), couvre = (d: Date) => HistoryWindow.covers(coverage, d.getTime());
    return Offres.exemple(active, now, { couvre }) ?? (couvre(Format.addDays(Format.weekStart(now), -14 * Math.min(...Offres.SEMAINES))) ? null : undefined);
  }, [active, coverage, isLoading]);
}
/** Le temps et les séances de chaque période, puis leurs semaines. Rien n'est inventé : sans assez de séances, une phrase le dit. */
function DeuxPeriodes({ e }: { e: ReturnType<typeof useExemple> }) {
  const espace = useSpace(), { width } = useWindowDimensions(), [large, setLarge] = useState(0);
  if (e === undefined) return null;
  if (!e) return <Txt as="secondary" testID="plus-exemple-rien">{t("profil.offre.exemple.pasAssez", { n: Offres.minimum.semaines, min: Offres.minimum.actives })}</Txt>;
  // Deux noms côte à côte : le texte grandit tant que le mot le plus long tient dans sa moitié.
  const moitie = (Math.min(width, 720) - 2 * layout.margin - 6) / 2, borne = (role: "legend" | "figureRow", texte: string) => Math.max(1, fits(role, texte, moitie));
  const jour = (cle: string, recul = 0) => formatDate(Format.addDays(new Date(`${cle}T12:00:00`), -recul), { day: "numeric", month: "long" });
  const sport = e.sport ? Sports.label(e.sport) : "", estimees = e.avant.estimees + e.recent.estimees;
  const cote = (p: Cote, cle: "avant" | "recentes") => {
    const recent = cle === "recentes", nom = recent ? t("profil.offre.recentes", { n: e.semaines }) : t("profil.offre.avant", { n: e.semaines }), temps = Format.duration(p.minutes);
    return (
      <View style={[styles.periode, recent && { borderTopColor: espace.accent }]} testID={`plus-${cle}`}>
        <Txt as="legend" color={recent ? colors.tx : undefined} maxFontSizeMultiplier={borne("legend", nom)}>{nom}</Txt>
        <Txt as="figureRow" maxFontSizeMultiplier={borne("figureRow", temps)}>{temps}</Txt>
        <Txt as="secondary">{t("common.sessions", { count: p.seances })}</Txt>
      </View>
    );
  };
  return (
    <View style={{ gap: 8 }} testID="plus-dessin">
      <Txt as="row">{sport ? t("profil.offre.exemple.sport", { sport: getLocale() === "de" ? sport : minuscule(sport) }) : t("profil.offre.exemple.tous")}</Txt>
      <View style={styles.periodes}>{cote(e.avant, "avant")}{cote(e.recent, "recentes")}</View>
      <View accessible accessibilityRole="image" accessibilityLabel={t("profil.offre.exemple.nom")} style={{ height: HAUT }} onLayout={(x) => setLarge(x.nativeEvent.layout.width)}>
        <Svg width={large} height={HAUT}>
          {ridge([...e.avant.semaines, ...e.recent.semaines], large, HAUT, e.semaines).map((m, k) => <Path key={k} d={m.d} fill={m.now ? espace.accent : colors.massif} stroke={colors.bg} strokeWidth={2} strokeLinejoin="round" />)}
        </Svg>
      </View>
      {e.semaines <= LIBRE ? <Txt as="secondary">{t("profil.offre.exemple.libre", { n: e.semaines })}</Txt> : null}
      <Txt as="legend">{`${t("profil.offre.exemple.bornes", { du: jour(e.avant.du), au: jour(e.recent.au, 1) })}${estimees ? `. ${t("profil.offre.exemple.estimees")}` : ""}`}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  periodes: { flexDirection: "row", gap: 6 },
  periode: { flex: 1, gap: 2, paddingTop: 6, borderTopWidth: 2, borderTopColor: colors.line4 },
});
