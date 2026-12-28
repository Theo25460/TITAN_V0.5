/* La crête du plan (F20) : une montagne par semaine de la préparation, en relief pour ce qui est fait, au trait pour ce qui est prévu. Le même
   calcul, le même dessin et les mêmes mots que le site (js/app/crete-vue.js), derrière « screens.crete_plan ».
   Ce que dit le coach reste en mémoire : la clé « coaching » n'est jamais gardée sur le téléphone (data/queryClient.ts). */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { Chaine, CretePlan as Calcul, type CoachLu, type Crete, type Dessin, type Phrase } from "../../core/crete";
import type { Goal } from "../../core/types";
import { ownerRpc } from "../../data/api";
import { useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { useOnline } from "../../lib/network";
import { jourMois } from "../../lib/prevoir";
import { colors, layout } from "../../theme/tokens";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { coachingKey } from "../community/coachReads";
import type { Planning } from "./donnees";

export const CRETE_FLAG = "screens.crete_plan";
/** La lecture du coach peut tarder : passé ce délai, la courbe prend la place en attendant. */
const PATIENCE = 4000;
const SANS_COACH: CoachLu = { rows: [], liens: {}, noms: {} };
export type CreteLue = { /** La lecture est en cours : la place est gardée. */ attend: boolean; vue: { c: Crete; noms: Record<string, string>; debut: string; fin: string } | null; relire: () => void };

/** Les semaines de cet objectif. Rien n'est lu tant que le drapeau est fermé ; une lecture ratée rend la page d'avant, jamais une crête à moitié. */
export function useCrete(plan: Planning, objectif: Goal | null): CreteLue {
  const owner = useOwner(), ouvert = useServerFlag(CRETE_FLAG), suivi = useServerFlag("screens.coach_followup"), enLigne = useOnline();
  const bornes = useMemo(() => (objectif && ouvert ? Calcul.periode(objectif) : null), [objectif, ouvert]), visiteur = !owner || owner.startsWith("guest_"), lit = !!bornes && !visiteur;
  const q = useQuery({
    queryKey: coachingKey(owner, "crete", suivi ? "suivi" : "portail"), enabled: lit && enLigne, retry: false, staleTime: 30_000, gcTime: 5 * 60_000,
    queryFn: () => Calcul.lireCoach((fonction, action, data) => ownerRpc(owner, fonction, { p_action: action, p_data: data }), { moi: owner, suivi }),
  });
  const attend = lit && q.isLoading, [tard, setTard] = useState(false);
  useEffect(() => {
    if (!attend) return;
    const fin = setTimeout(() => setTard(true), PATIENCE);
    return () => { clearTimeout(fin); setTard(false); };
  }, [attend]);
  const lu = visiteur ? SANS_COACH : q.data, { logs, schedule, today, zone, pauses } = plan, journalEntier = plan.coverage?.complete === true;
  const vue = useMemo(() => {
    if (!objectif || !bornes || !lu) return null;
    const c = Calcul.crete(objectif, { today, coach: Calcul.duCoach(lu.rows, logs, { today, liens: lu.liens, journalEntier }), plan: Calcul.duPlan(schedule, logs, { objectif, today, zone, pauses }) });
    return c && { c, noms: lu.noms, debut: bornes.debut, fin: bornes.fin };
  }, [objectif, bornes, lu, logs, schedule, today, zone, pauses, journalEntier]);
  return { attend: attend && !tard, vue, relire: () => { if (lit && enLigne) void q.refetch(); } };
}

/* i18n-dynamic: "crete." (les clés que rend « dire », core/web/crete-plan.js ; __tests__/crete.test.tsx les parcourt) */
const direPhrase = ([cle, v]: Phrase): string => t(`crete.${cle}` as "crete.faites", { ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Array.isArray(x) ? direPhrase(x) : x])), count: Number(v.n ?? 0) });

/** Le dessin prend quelques dizaines de millisecondes : il se calcule après l'image en cours, une fois par largeur. */
function useDessin(c: Crete | undefined, largeur: number): Dessin | null {
  const cle = c && largeur ? `${largeur} ${c.semaines.map((s) => `${s.etat[0]}${s.fait}.${s.reste}${s.complete ? "c" : ""}`).join(" ")}` : "";
  const [vu, setVu] = useState<{ cle: string; dessin: Dessin } | null>(null);
  useEffect(() => {
    if (!cle || !c) return;
    const plusTard = setTimeout(() => setVu({ cle, dessin: Chaine.dessin(c.semaines, largeur) }), 0);
    return () => clearTimeout(plusTard);
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  // Pendant un nouveau calcul, l'ancien dessin reste, s'il a le même nombre de semaines.
  return cle && vu && vu.dessin.cimes.length === c?.semaines.length ? vu.dessin : null;
}

export function CretePlan({ crete: { vue } }: { crete: CreteLue }) {
  const [largeur, setLargeur] = useState(0), [lu, setLu] = useState<number | null>(null), dernier = useRef<number | null>(null);
  const echelle = Math.min(1.6, Math.max(1, useWindowDimensions().fontScale)), d = useDessin(vue?.c, largeur);
  if (!vue) return <View style={styles.place} testID="crete-attente"><Skeleton rows={2} /></View>;
  const { c, noms, debut, fin } = vue, mots = Calcul.dire(c, noms), n = c.semaines.length, depart = c.ici >= 0 ? c.ici : c.reste ? 0 : n - 1, k = Math.min(n - 1, lu ?? depart);
  const nom = (i: number) => t("crete.dates", { n: i + 1, debut: jourMois(c.semaines[i]!.lundi, true), fin: jourMois(c.semaines[i]!.dimanche, true) });
  const lire = (i: number) => { const suite = Math.min(n - 1, Math.max(0, i)); if (suite === dernier.current) return; dernier.current = suite; haptic("selection"); setLu(suite); };
  const toucher = (e: GestureResponderEvent) => {
    if (!d) return;
    const x = e.nativeEvent.locationX;
    lire(d.cimes.reduce((pres, p, i) => (Math.abs(p.x - x) < Math.abs(d.cimes[pres]!.x - x) ? i : pres), 0));
  };
  // Trois repères au plus. La semaine en cours se lit toujours ; une date trop près d'elle s'efface.
  const x = (i: number) => d?.cimes[i]?.x ?? 0, loin = (i: number) => c.ici < 0 || Math.abs(x(i) - x(c.ici)) > largeur * 0.28 * echelle, boite = 96 * echelle;
  const reperes = [...(loin(0) ? [{ i: 0, dit: jourMois(debut, true) }] : []), ...(c.ici >= 0 ? [{ i: c.ici, dit: t("crete.numero", { n: c.ici + 1 }) }] : []), ...(loin(n - 1) ? [{ i: n - 1, dit: jourMois(fin, true) }] : [])];
  const titre = direPhrase(mots.titre), bord = layout.margin;
  return (
    <View style={{ gap: 12 }} testID="crete">
      <View style={{ gap: 4 }}>
        <Txt as="section" accessibilityRole="header">{titre}</Txt>
        <Txt as="secondary" testID="crete-detail">{direPhrase(mots.detail)}</Txt>
      </View>
      {/* Deux lignes gardées d'avance : lire une semaine ne fait pas bouger le dessin. */}
      <View style={[styles.lecture, { minHeight: 40 * echelle }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{lu === null ? null : <><Txt as="label" center maxFontSizeMultiplier={1.6} testID="crete-lue">{direPhrase(mots.semaines[k]!)}</Txt><Txt as="secondary" center maxFontSizeMultiplier={1.6}>{nom(k)}</Txt></>}</View>
      <View>
        <View
          testID="crete-dessin" style={{ height: d?.hauteur ?? layout.chart }} onLayout={(e) => setLargeur(Math.round(e.nativeEvent.layout.width))}
          onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={toucher} onResponderMove={toucher}
          accessible accessibilityRole="adjustable" accessibilityLabel={titre} accessibilityValue={{ text: `${nom(k)}, ${direPhrase(mots.semaines[k]!)}` }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => lire(k + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
        >
          {d ? (
            // Sur un téléphone, la chaîne va jusqu'au bord de l'écran : la toile dépasse le texte des deux côtés.
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { left: -bord, right: -bord }]}>
              <Svg width={d.largeur + 2 * bord} height={d.hauteur} viewBox={`${-bord} 0 ${d.largeur + 2 * bord} ${d.hauteur}`}>
                {d.formes.map((f, i) => (f.trait
                  ? <Path key={i} d={f.d} fill="none" stroke={f.trait === "ici" ? colors.cy : colors.tx2} strokeWidth={f.epais} strokeLinejoin="round" strokeLinecap="round" opacity={f.pale ? 0.6 : 1} />
                  : <Path key={i} d={f.d} fill={f.plein === "fond" ? colors.bg : f.plein} />))}
                <Line x1={0} x2={d.largeur} y1={d.sol + 0.5} y2={d.sol + 0.5} stroke={colors.line2} strokeWidth={1} />
                {lu !== null ? <Line x1={x(k)} x2={x(k)} y1={0} y2={d.sol} stroke={colors.tx} strokeWidth={1} strokeDasharray="2 4" /> : null}
              </Svg>
            </View>
          ) : null}
        </View>
        <View style={{ height: 22 * echelle }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {d ? reperes.map(({ i, dit }) => {
            const gauche = Math.min(largeur - boite, Math.max(0, x(i) - boite / 2));
            return <Txt key={i} as="legend" maxFontSizeMultiplier={1.6} numberOfLines={1} testID="crete-repere" style={{ position: "absolute", top: 4, left: gauche, width: boite, textAlign: gauche <= 0 ? "left" : gauche >= largeur - boite ? "right" : "center" }}>{dit}</Txt>;
          }) : null}
        </View>
      </View>
      <View style={styles.legende}>{t("crete.legende").match(/[^.]+\./g)?.map((x) => <Txt key={x} as="legend">{x.trim()}</Txt>)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { minHeight: 240, justifyContent: "center" },
  lecture: { justifyContent: "flex-end", marginVertical: -8 },
  legende: { flexDirection: "row", flexWrap: "wrap", columnGap: 4 },
});
