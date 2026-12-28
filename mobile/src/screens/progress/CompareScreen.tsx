/* Comparer : les 4 dernières semaines et les 4 d'avant, les 30 derniers jours et l'an dernier, chaque discipline sur 12 semaines. Des
   nombres côte à côte, jamais un jugement sur une baisse (PRO-18, PRO-31). */
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { View } from "react-native";
import { Screen } from "../../components/Screen";
import { Format, Progression, Sports } from "../../core";
import { Analyses } from "../../core/analyses";
import type { TrainingLog } from "../../core/types";
import { useLogs, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { selfVsLastYear } from "../../lib/memories";
import { offreVisible } from "../../lib/offreVisible";
import { ecrireValeur } from "../../lib/progresPhrases";
import { formatProgressionValue, progressionLabel, sensDit } from "../../lib/progressionText";
import { layout } from "../../theme/tokens";
import { ListRow, Section, Sport } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

const duree = (minutes: number) => ecrireValeur("min", minutes);
const avant = (valeur: string) => t("progres.contre", { valeur });
const visuel = (sport: string) => <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} />;

export function Periodes({ logs, now = new Date() }: { logs: TrainingLog[]; now?: Date }) {
  const p = useMemo(() => Progression.periods(logs, { now, days: 28 }), [logs]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p.current.sessions) return null;
  type Tranche = NonNullable<(typeof p.sports)[number]["current"]>;
  const sorties = (x: Tranche) => [t("common.sessions", { count: x.sessions }), x.distanceKm ? Format.distance(x.distanceKm) : ""].filter(Boolean).join(", ");
  const face = (de: string) => (p.delta ? avant(de) : undefined);
  return (
    <Section title={t("progres.quatreSemaines")} first>
      <View testID="progression-periods">
        <ListRow title={t("progres.mesure.seances")} value={Format.number(p.current.sessions)} under={face(Format.number(p.previous.sessions))} />
        <ListRow title={t("progres.nomJours")} value={Format.number(p.current.activeDays)} under={face(Format.number(p.previous.activeDays))} />
        <ListRow title={t("progres.mesure.temps")} detail={p.current.unmeasuredSessions ? t("progres.sansDuree", { count: p.current.unmeasuredSessions, duree: duree(p.current.estimatedMinutes) }) : undefined} value={duree(p.current.minutes)} under={face(duree(p.previous.minutes))} last={!p.sports.length} />
        {p.sports.map((x, k) => <ListRow key={x.sport} visual={visuel(x.sport)} title={Sports.label(x.sport)} detail={x.current ? sorties(x.current) : t("progres.rien")} value={duree(x.current?.minutes ?? 0)} under={face(x.previous ? duree(x.previous.minutes) : t("progres.zeroMinute"))} last={k === p.sports.length - 1} testID={`periode-${x.sport}`} />)}
      </View>
      {p.delta ? null : <Txt as="secondary">{t("progres.tropRecent")}</Txt>}
    </Section>
  );
}

export function AnDernier({ logs }: { logs: TrainingLog[] }) {
  const c = useMemo(() => selfVsLastYear(logs), [logs]);
  if (!c) return null;
  const rangee = (titre: string, [ici, alors]: [number, number], ecrit: (v: number) => string, last = false) => <ListRow title={titre} value={ecrit(ici)} under={t("progres.anDernier", { valeur: ecrit(alors) })} last={last} />;
  return (
    <Section title={t("progres.unAn")}>
      <View testID="self-vs-last-year">
        {rangee(t("progres.mesure.seances"), c.sessions, Format.number)}
        {rangee(t("progres.nomJours"), c.activeDays, Format.number)}
        {rangee(t("progres.mesure.temps"), c.minutes, duree, true)}
      </View>
    </Section>
  );
}

export function Disciplines({ logs, now = new Date() }: { logs: TrainingLog[]; now?: Date }) {
  const rangs = useMemo(() => Progression.disciplines(logs, { now, weeks: 12 }).flatMap((r) => (r.trend ? [{ ...r, trend: r.trend }] : [])), [logs]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rangs.length) return null;
  const ecrit = (tr: (typeof rangs)[number]["trend"], quand: "before" | "after") => formatProgressionValue({ unit: tr.unit, current: tr[quand], currentDisplay: tr[`${quand}Display`] });
  // « Tractions, répétitions » occupe déjà sa ligne : le sens passe dessous.
  const detail = (tr: (typeof rangs)[number]["trend"]) => { const nom = progressionLabel(tr.label); return [nom, sensDit(tr.direction)].filter(Boolean).join(nom.includes(", ") ? "\n" : ", "); };
  return (
    <Section title={t("progres.douzeSemaines")}>
      <View testID="progression-disciplines">
        {rangs.map(({ sport, trend }, k) => (
          <ListRow key={sport} visual={visuel(sport)} title={Sports.label(sport)} detail={trend.enough ? detail(trend) : t("progres.peuDeMesures")}
            value={trend.enough ? ecrit(trend, "after") : undefined} under={trend.enough ? avant(ecrit(trend, "before")) : undefined} last={k === rangs.length - 1} testID={`discipline-${sport}`} />
        ))}
      </View>
    </Section>
  );
}

/** Par semaines entières : 4 semaines pour chaque compte, 12 et 26 avec TITAN+ (F38). */
function ParSemaines() {
  const navigation = useNavigation(), abonne = useProfile().data?.is_elite === true, vend = offreVisible(abonne);
  const detail = abonne ? t("analyses.ouvrirToutes") : vend ? t("analyses.ouvrirLibre") : t("analyses.semaines", { n: Analyses.FREE_WEEKS });
  return <ListRow title={t("analyses.ouvrirComparer")} detail={detail} onPress={() => navigation.navigate("Analyse", { kind: "comparison" })} last testID="comparer-periodes" />;
}

/** Ce que TITAN+ ouvre ici même. Le serveur décide de l'accès ; un iPhone qui ne vend rien ne le montre qu'à qui l'a déjà. */
function AvecPlus() {
  const navigation = useNavigation(), profile = useProfile().data;
  if (!offreVisible(profile?.is_elite === true)) return null;
  return (
    <Section title="TITAN+">
      <View>
        <ListRow title={t("analyses.ouvrirBilan")} onPress={() => navigation.navigate("Analyse", { kind: "report" })} last testID="comparer-bilan" />
      </View>
    </Section>
  );
}

export function CompareScreen() {
  useLocale();
  const { active } = useLogs();
  // Chaque bloc se tait quand il n'a rien ; tous muets, l'écran le dit.
  const rien = useMemo(() => !Progression.periods(active, { now: new Date(), days: 28 }).current.sessions && !Progression.disciplines(active, { now: new Date(), weeks: 12 }).some((r) => r.trend) && !selfVsLastYear(active), [active]);
  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: layout.margin, paddingTop: 8 }}>
        {rien ? <Txt>{t(active.length ? "progres.tropRecent" : "progres.momentsVide")}</Txt> : null}
        <Periodes logs={active} />
        <ParSemaines />
        <Disciplines logs={active} />
        <AnDernier logs={active} />
        <AvecPlus />
      </View>
    </Screen>
  );
}
