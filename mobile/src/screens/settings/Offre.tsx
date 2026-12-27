/* TITAN+ (L7 : ABO-01, 02, 03), la même offre que js/app/titan-plus.js sur le site : deux périodes au-dessus de l'année, quatre avantages, le prix du
   magasin, un bouton, une phrase sur l'équité en bas. Cette vue ne vend rien elle-même : TitanPlusScreen (Google Play) et TitanPlusIos (App Store)
   lui donnent leurs prix et leurs gestes. Les offres pour les coachs tiennent dans une feuille. */
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SHOWS_ADS } from "../../ads/iosAdIds";
import { Icon, type IconName } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { useLogs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { annee, deuxPeriodes } from "../../lib/annee";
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
export type AvantageOuvert = "comparer" | "bilans" | "routines";
type Avantage = AvantageOuvert | "pub";
const AVANTAGES: [Avantage, IconName][] = [["comparer", "chart"], ["bilans", "journal"], ["routines", "weight"], ["pub", "close"]];
/** Ce que chaque offre pour les coachs ajoute : sa capacité, puis la même suite. */
const COACH: Record<string, MessageKey[]> = {
  coach: ["settings.plus.coachPerk1", "settings.plus.forYou", "settings.plus.coachPerk4"],
  coach_pro: ["settings.plus.proPerk1", "settings.plus.forYou", "settings.plus.proPerk4"],
};
const HAUT = 104;
/** Trop peu de séances : un dessin d'exemple, et il le dit. */
const EXEMPLE = [40, 65, 30, 80, 95, 60, 110, 70, 0, 45, 90, 120, 75, 55, 100, 85, 40, 115, 95, 130, 60, 105, 120, 80, 140, 110];

export function Offre({ surCoachs = false, titre, phrase, phraseId, plans, attente, bloque, note, noteSous, panne, haut, pied, legal, onStats, onAvantage }: {
  /** Venu de l'espace coach : la feuille des offres coach s'ouvre dès que l'une d'elles peut s'acheter. */
  surCoachs?: boolean;
  titre: string; phrase?: string; phraseId?: string;
  plans: Plan[]; attente: boolean; bloque: boolean; note: string | null; haut?: ReactNode;
  /** L'offre dont la note parle : celle de TITAN+ s'écrit sous son bouton. */
  noteSous?: Plan["plan"];
  /** Une lecture a échoué : la note, ou cette phrase, puis « Réessayer ». */
  panne?: { phrase: string; onPress: () => void } | null;
  pied?: ReactNode; legal?: ReactNode; onStats?: () => void;
  /** Avec TITAN+ : chaque avantage s'ouvre d'ici, dans l'application. Sans lui, la liste se lit. */
  onAvantage?: (id: AvantageOuvert) => void;
}) {
  useLocale();
  const [ferme, setFerme] = useState(!surCoachs), [ouvert, setOuvert] = useState(false), setCoachs = (oui: boolean) => { setFerme(true); setOuvert(oui); };
  const plus = plans.find((p) => p.plan === "titan_plus"), pourCoachs = plans.filter((p) => p.plan !== "titan_plus");
  const coachs = ouvert || (!ferme && !attente && pourCoachs.some((p) => p.geste));
  const dit = note ? <Txt as="secondary" accessibilityRole="alert" testID="plus-note">{note}</Txt> : null;
  const prix = !attente && !onStats ? plus : undefined, sousLePrix = prix && noteSous === "titan_plus" ? dit : null;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={{ gap: 4 }}>
          <Txt as="opening">{titre}</Txt>
          {phrase ? <Txt as="secondary" testID={phraseId}>{phrase}</Txt> : null}
        </View>
        {haut}
        <DeuxPeriodes />
        <View>
          {/* Une version sans publicité ne vend pas « aucune publicité ». */}
          {AVANTAGES.filter(([id]) => id !== "pub" || SHOWS_ADS).map(([id, dessin], i, l) => <ListRow key={id} dense last={i === l.length - 1} visual={<Icon name={dessin} size={24} color={colors.tx2} />} title={nom(id)} detail={detail(id)} onPress={onAvantage && id !== "pub" ? () => onAvantage(id) : undefined} testID={`plus-avantage-${id}`} />)}
        </View>
        <Txt as="secondary">{t("profil.offre.aussi")}</Txt>
        <View style={{ gap: 4 }}>
          {attente ? <Skeleton rows={1} /> : prix ? <Prix p={prix} bloque={bloque} dit={sousLePrix} /> : null}
          {panne ? (
            <View style={{ gap: 8 }}>
              {dit ? sousLePrix ? null : dit : <Txt as="secondary" accessibilityRole="alert">{panne.phrase}</Txt>}
              <Button kind="secondary" label={t("common.retry")} disabled={bloque} onPress={panne.onPress} testID="retry-store" />
            </View>
          ) : null}
          {onStats ? <Button label={t("profil.offre.ouvrirStats")} onPress={onStats} testID="plus-stats" /> : null}
          {pied}
          {pourCoachs.length && !attente ? <Button kind="text" label={t("profil.offre.coachs")} onPress={() => setCoachs(true)} testID="plus-coachs" /> : null}
          {panne || sousLePrix ? null : dit}
        </View>
        <Txt as="secondary" testID="plus-fairplay">{t("profil.offre.equite")}</Txt>
        {legal}
      </Screen>
      <LocalSheet visible={coachs} onClose={() => setCoachs(false)} title={t("profil.offre.coachs")}>
        <View style={{ gap: layout.section, paddingBottom: 8 }}>
          {pourCoachs.map((p) => (
            <View key={p.plan} style={{ gap: 6 }} testID={`plan-${p.plan}`}>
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
const nom = (id: Avantage) => t(`profil.offre.avantages.${id}` as MessageKey);
const detail = (id: Avantage) => (id === "pub" ? undefined : t(`profil.offre.avantages.${id}Detail` as MessageKey));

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

/** Une image : deux périodes de même longueur, que l'historique remplit, l'une à côté de l'autre. Les valeurs se lisent dans le Profil et les Statistiques. */
function DeuxPeriodes() {
  const { active } = useLogs(), espace = useSpace(), { width } = useWindowDimensions();
  // Deux noms côte à côte : le texte grandit tant que le mot le plus long tient dans sa moitié.
  const borne = (texte: string) => Math.max(1, fits("legend", texte, (Math.min(width, 720) - 2 * layout.margin - 6) / 2)), { minutes } = useMemo(() => annee(active), [active]);
  const [large, setLarge] = useState(0);
  const n = deuxPeriodes(minutes), vraie = n > 0, de = vraie ? n : EXEMPLE.length, avant = t("profil.offre.avant", { n: de }), recentes = t("profil.offre.recentes", { n: de });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={vraie ? t("profil.offre.dessin") : t("profil.exemple")} testID="plus-dessin">
      <View style={styles.periodes}>
        <View style={styles.periode}><Txt as="legend" center maxFontSizeMultiplier={borne(avant)}>{avant}</Txt></View>
        <View style={[styles.periode, { borderBottomColor: espace.accent }]}><Txt as="legend" center color={colors.tx} maxFontSizeMultiplier={borne(recentes)}>{recentes}</Txt></View>
      </View>
      <View style={{ height: HAUT }} onLayout={(e) => setLarge(e.nativeEvent.layout.width)}>
        <Svg width={large} height={HAUT}>
          {ridge(vraie ? minutes.slice(-2 * n) : [...EXEMPLE.map((m) => Math.round(m * 0.7)), ...EXEMPLE], large, HAUT).map((m, k) => <Path key={k} d={m.d} fill={m.now ? espace.accent : colors.massif} stroke={colors.bg} strokeWidth={2} strokeLinejoin="round" />)}
        </Svg>
      </View>
      {vraie ? null : <Txt as="legend" center>{t("profil.exemple")}</Txt>}
    </View>
  );
}

const styles = StyleSheet.create({
  periodes: { flexDirection: "row", gap: 6, marginBottom: 10 },
  periode: { flex: 1, paddingBottom: 6, borderBottomWidth: 2, borderBottomColor: colors.line4 },
});
