/* N7 : les dessins du laboratoire, avec la même géométrie que le site (js/ui/graphiques-labo.js), vérifiée par __tests__/chartsLabo.test.tsx.
   Même contrat que Charts.tsx : une phrase, trois repères d'axe au plus, la valeur sous le doigt, et chaque séance lue une par une. Une seule
   teinte par dessin ; la période d'avant se reconnaît à sa forme, jamais à sa seule couleur. */
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import Svg, { Circle, Line as SvgLine, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { Laboratoire, type Annee, type Charge, type Courbes, type Croise, type Groupes, type Modele, type Nuage } from "../core/laboratoire";
import { t } from "../i18n";
import { useSpace } from "../theme/space";
import { feuille } from "../theme/mode";
import { colors, layout, radius } from "../theme/tokens";
import { Bars, chartHeight, Frame, Heading, LineChart, Parts, type Mark, type Title } from "./Charts";
import { Txt } from "./Txt";

const { gradins, echelle, etiquette, sommet } = Laboratoire.calculs;
const r1 = (n: number) => Math.round(n * 10) / 10;
type Point = { x: number; y: number };
const trait = (points: Point[]) => points.map((p) => `${p.x},${p.y}`).join(" ");
/** Une place en pour cent, 0 à 1 pour le cadre. */
const part = (pourCent: number) => pourCent / 100;

/* ---------- Les places, en pour cent, comme sur le site ---------- */
export function placesNuage(m: Pick<Nuage, "points" | "mediane" | "bande" | "de" | "a" | "mieux">) {
  const x = (quand: number) => r1(m.a > m.de ? Math.min(100, Math.max(0, ((quand - m.de) / (m.a - m.de)) * 100)) : 50);
  const e = echelle([...m.points.map((p) => p.v), ...(m.bande ? m.mediane.flatMap((p) => [p.v - m.bande!, p.v + m.bande!]) : [])], { inverse: m.mieux === "bas" });
  const ligne = (ecart: number) => m.mediane.map((p) => ({ x: x(p.t), y: e.y(p.v + ecart) }));
  return { x, e, points: m.points.map((p) => ({ x: x(p.t), y: e.y(p.v) })), mediane: ligne(0), bande: m.bande && m.mediane.length > 1 ? [...ligne(m.bande), ...ligne(-m.bande).reverse()] : [] };
}
/** La bande de l'habitude, en morceaux : elle s'arrête là où il n'y a pas assez de semaines pour la connaître. */
export function placesCharge({ barres, bande }: Pick<Charge, "barres" | "bande">) {
  const n = Math.max(1, barres.length), haut = sommet(Math.max(0, ...barres.map((b) => b.valeur), ...bande.map((b) => b?.haut ?? 0)));
  const y = (v: number) => r1(100 - (v / haut) * 100), centre = (k: number) => r1(((k + 0.5) / n) * 100), demi = r1(50 / n), morceaux: number[][] = [];
  bande.forEach((b, k) => { if (!b) return; if (bande[k - 1]) morceaux[morceaux.length - 1]!.push(k); else morceaux.push([k]); });
  const polygones = morceaux.map((m) => {
    // Une semaine seule a sa propre largeur ; plusieurs se suivent de centre en centre.
    const xs = m.length > 1 ? m.map((k) => [centre(k), k] as const) : [[r1(centre(m[0]!) - demi), m[0]!] as const, [r1(centre(m[0]!) + demi), m[0]!] as const];
    return [...xs.map(([x, k]) => ({ x, y: y(bande[k]!.haut) })), ...[...xs].reverse().map(([x, k]) => ({ x, y: y(bande[k]!.bas) }))];
  });
  return { haut, y, centre, polygones };
}
/** 0 : aucune séance. 1 à 4 : moins de 30, de 60, de 90 minutes, et au-delà. null : un jour à venir n'a pas de case. */
export const forceDuJour = (j: Annee["semaines"][number]["jours"][number]) => (!j ? null : !j.ids.length ? 0 : j.minutes < 30 ? 1 : j.minutes < 60 ? 2 : j.minutes < 90 ? 3 : 4);
export function placesCourbes(m: Pick<Courbes, "xs" | "series" | "mieux">) {
  const n = m.xs.length, x = (k: number) => r1(n > 1 ? (k / (n - 1)) * 100 : 50), e = echelle(m.series.flatMap((s) => s.valeurs.filter((v): v is number => v !== null)), { inverse: m.mieux === "bas" });
  return { x, e, series: m.series.map((s) => s.valeurs.flatMap((v, k) => (v === null ? [] : [{ x: x(k), y: e.y(v) }]))) };
}
export const echelleGroupes = (m: Pick<Groupes, "groupes" | "mieux">) => echelle(m.groupes.flatMap((g) => g.valeurs), { inverse: m.mieux !== "bas", air: 0.06 }).y;
export function placesCroise(m: Pick<Croise, "points">) {
  const tries = [...m.points].sort((p, q) => p.x - q.x || p.y - q.y), ex = echelle(tries.map((p) => p.x), { inverse: true, air: 0.06 }), ey = echelle(tries.map((p) => p.y));
  return { tries, ex, ey, points: tries.map((p) => ({ x: ex.y(p.x), y: ey.y(p.y) })) };
}

/* ---------- Le cadre commun ---------- */
/** Un point posé au bord garde son rond entier. */
const BORD = 6;
type Plan = { width: number; height: number; X: (pc: number) => number; Y: (pc: number) => number; picked: number | null };
/** Un cadre avec ses graduations à droite. `gradues` : ce qui est écrit, et sa place en pour cent. */
function Toile({ gradues, height, children, ...cadre }: Omit<React.ComponentProps<typeof Frame>, "right" | "height" | "children"> & { height?: number; gradues: { y: number; texte: string }[]; children: (t: Plan) => { dessin: ReactNode; textes?: ReactNode } }) {
  const { width: fenetre, fontScale } = useWindowDimensions(), agrandi = Math.min(1.6, fontScale), haut = height ?? chartHeight(fenetre);
  const right = Math.round(Math.max(30, 8 + 6.6 * Math.max(0, ...gradues.map((g) => g.texte.length))) * agrandi);
  return (
    <Frame {...cadre} height={haut} right={right}>
      {(width, picked) => {
        const toile = { width, height: haut, picked, X: (pc: number) => r1(BORD + part(pc) * (width - 2 * BORD)), Y: (pc: number) => r1(BORD + part(pc) * (haut - 2 * BORD)) }, { dessin, textes } = children(toile);
        return (
          <>
            <Svg width={width} height={haut}>
              {gradues.map((g) => <SvgLine key={g.texte + g.y} x1={0} x2={width} y1={toile.Y(g.y)} y2={toile.Y(g.y)} stroke={colors.line2} strokeWidth={1} />)}
              {dessin}
            </Svg>
            {gradues.map((g) => <Txt key={g.texte + g.y} as="legend" maxFontSizeMultiplier={1.6} style={[styles.gradue, { top: toile.Y(g.y) - 8 * agrandi, width: right }]}>{g.texte}</Txt>)}
            {textes}
          </>
        );
      }}
    </Frame>
  );
}
const marques = (reperes: { index: number; texte: string }[]): Mark[] => reperes.map((r) => ({ index: r.index, text: r.texte }));

/** Chaque séance à sa date ; le niveau du moment, et la bande où tombent quatre séances sur cinq. Trop peu de séances : des points seulement. */
function DessinNuage({ m, titre }: { m: Nuage; titre: Title }) {
  const space = useSpace(), { fontScale } = useWindowDimensions(), ligne = 17 * Math.min(1.6, fontScale);
  const p = placesNuage(m), vus = m.jalons.filter((j) => j.t > m.de && j.t < m.a), n = p.mediane.length;
  return (
    <Toile {...titre} labels={m.libelles} values={m.points.map((x) => m.format(x.v))} marks={m.reperes.map((r, k) => ({ index: -1 - k, text: r.texte }))} at={(k) => part(p.x(k < 0 ? m.reperes[-1 - k]!.t : m.points[k]!.t))}
      gradues={gradins(p.e.min, p.e.max, m.unite).map((v) => ({ y: p.e.y(v), texte: m.court(v) }))}>
      {({ X, Y, picked, width, height }) => {
        const place = (q: Point) => ({ x: X(q.x), y: Y(q.y) });
        const note = (q: Point, v: number, fin: boolean) => { const o = etiquette(p.mediane, fin); return (
          <View key={fin ? "fin" : "debut"} style={[styles.note, { top: o.dessous ? Y(o.y) + 6 : Math.max(0, Y(o.y) - ligne - 6) }, fin ? { left: 0, width: X(q.x) + BORD, alignItems: "flex-end" } : { left: Math.max(0, X(q.x) - BORD) }]}>
            <Txt as="label" maxFontSizeMultiplier={1.6} style={styles.niveau}>{m.court(v)}</Txt>
          </View>
        ); };
        // Deux niveaux trop proches se liraient l'un sur l'autre : le dernier reste. En très gros texte, ils cacheraient la courbe : « Toutes les valeurs » les donne.
        const ecrits = fontScale <= 1.6, deux = ecrits && n > 1 && X(p.mediane[n - 1]!.x) - X(p.mediane[0]!.x) > 96 * Math.min(1.6, fontScale);
        return {
          dessin: (
            <>
              {p.bande.length ? <Polygon points={trait(p.bande.map(place))} fill={space.accent} fillOpacity={0.16} /> : null}
              {vus.map((j) => <SvgLine key={j.t} x1={X(p.x(j.t))} x2={X(p.x(j.t))} y1={0} y2={height} stroke={colors.tx2} strokeWidth={1.5} strokeDasharray="1.5 4" strokeLinecap="round" />)}
              {p.points.map((q, k) => <Circle key={k} cx={X(q.x)} cy={Y(q.y)} r={k === picked ? 6 : 3.5} fill={space.accent} fillOpacity={k === picked ? 1 : 0.75} />)}
              {n > 1 ? <Polyline points={trait(p.mediane.map(place))} fill="none" stroke={colors.tx} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
            </>
          ),
          textes: (
            <>
              {vus.map((j) => { const x = X(p.x(j.t)), gauche = x > width * 0.6; return <Txt key={j.t} as="legend" maxFontSizeMultiplier={1.6} style={[styles.jalon, gauche ? { left: 0, width: x - 5, textAlign: "right" } : { left: x + 5, width: width - x - 5 }]}>{j.texte}</Txt>; })}
              {deux ? note(p.mediane[0]!, m.mediane[0]!.v, false) : null}
              {ecrits && n > 1 ? note(p.mediane[n - 1]!, m.mediane[n - 1]!.v, true) : null}
            </>
          ),
        };
      }}
    </Toile>
  );
}

/** Une barre par semaine et, derrière, la bande de l'habitude. La semaine en cours est pleine. */
function DessinCharge({ m, titre }: { m: Charge; titre: Title }) {
  const space = useSpace(), p = placesCharge(m), n = Math.max(1, m.barres.length);
  return (
    <Toile {...titre} labels={m.libelles} values={m.dits} marks={marques(m.reperes)} at={(k) => part(p.centre(k))} gradues={[p.haut, p.haut / 2, 0].map((v) => ({ y: p.y(v), texte: m.format(v) }))}>
      {({ X, Y, picked, width }) => {
        const large = Math.min(20, ((width - 2 * BORD) / n) * 0.7);
        return {
          dessin: (
            <>
              {p.polygones.map((q, k) => <Polygon key={k} points={trait(q.map((c) => ({ x: X(c.x), y: Y(c.y) })))} fill={space.accent} fillOpacity={0.16} />)}
              {m.barres.map((b, k) => {
                const h = Y(100) - Y(p.y(b.valeur)), r = Math.min(3, large / 2, h);
                return h > 0 ? <Path key={k} d={`M${r1(X(p.centre(k)) - large / 2)} ${Y(100)}v${-r1(h - r)}q0 ${-r} ${r} ${-r}h${r1(large - 2 * r)}q${r} 0 ${r} ${r}v${r1(h - r)}z`} fill={space.accent} fillOpacity={b.encours || k === picked ? 1 : 0.55} /> : null;
              })}
            </>
          ),
        };
      }}
    </Toile>
  );
}

const FORCES = [0, 0.4, 0.6, 0.8, 1], TROU = 2;
/** Un an : une colonne par semaine, un jour par case, plus claire quand le temps est plus long. */
function DessinAnnee({ m, titre }: { m: Annee; titre: Title }) {
  const space = useSpace(), n = Math.max(1, m.semaines.length), cote = (width: number) => Math.max(1, (width - TROU * (n - 1)) / n);
  return (
    <Frame {...titre} labels={m.libelles} values={m.valeurs} marks={marques(m.reperes)} at={(k) => (k + 0.5) / n} height={(width) => (width ? 7 * cote(width) + 6 * TROU : 40)}>
      {(width, picked) => {
        const c = cote(width), coin = c > 8 ? radius.r1 : 1;
        return (
          <Svg width={width} height={7 * c + 6 * TROU}>
            {m.semaines.flatMap((s, i) => s.jours.map((j, k) => { const f = forceDuJour(j); return f === null ? null : <Rect key={`${i}-${k}`} x={r1(i * (c + TROU))} y={r1(k * (c + TROU))} width={r1(c)} height={r1(c)} rx={coin} fill={f ? space.accent : i === picked ? colors.massif : colors.bg4} fillOpacity={f ? FORCES[f] : 1} />; }))}
          </Svg>
        );
      }}
    </Frame>
  );
}

/** Une valeur par durée ou par pente. La période d'avant est en pointillé, ses points sont creux. */
function DessinCourbes({ m, titre }: { m: Courbes; titre: Title }) {
  const space = useSpace(), p = placesCourbes(m), [ici, avant] = p.series, [a, b] = m.series;
  const dire = (k: number) => [a!.valeurs[k] != null ? m.format(a!.valeurs[k]!) : "", b && b.valeurs[k] != null ? t("laboratoire.graphiques.avant", { valeur: m.format(b.valeurs[k]!) }) : ""].filter(Boolean).join(", ") || t("laboratoire.aucuneMesure");
  return (
    <View style={{ gap: 8 }}>
      <Toile {...titre} labels={m.libelles} values={m.xs.map((_, k) => dire(k))} marks={marques(m.reperes)} at={(k) => part(p.x(k))} gradues={gradins(p.e.min, p.e.max, m.unite).map((v) => ({ y: p.e.y(v), texte: m.court(v) }))}>
        {({ X, Y, picked }) => {
          const la = (q: Point) => ({ x: X(q.x), y: Y(q.y) }), vise = picked === null ? null : p.x(picked);
          return {
            dessin: (
              <>
                {avant ? <Polyline points={trait(avant.map(la))} fill="none" stroke={colors.tx2} strokeWidth={1.5} strokeDasharray="4 4" /> : null}
                <Polyline points={trait(ici!.map(la))} fill="none" stroke={space.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                {avant?.map((q) => <Circle key={`a${q.x}`} cx={X(q.x)} cy={Y(q.y)} r={4} fill={colors.bg} stroke={colors.tx2} strokeWidth={1.5} />)}
                {ici!.map((q) => <Circle key={`i${q.x}`} cx={X(q.x)} cy={Y(q.y)} r={q.x === vise ? 6 : 4} fill={space.accent} stroke={colors.bg} strokeWidth={2} />)}
              </>
            ),
          };
        }}
      </Toile>
      {b ? (
        <View style={styles.legende} testID="labo-legende" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.cle}><View style={[styles.trait, { backgroundColor: space.accent }]} /><Txt as="legend">{a!.nom}</Txt></View>
          <View style={styles.cle}><Svg width={16} height={2}><SvgLine x1={0} x2={16} y1={1} y2={1} stroke={colors.tx2} strokeWidth={1.5} strokeDasharray="4 2" /></Svg><Txt as="legend">{b.nom}</Txt></View>
        </View>
      ) : null}
    </View>
  );
}

/** Avant et après, ou un groupe par jour : tous les points, la moitié du milieu, et la médiane écrite. Plus à droite, c'est mieux. */
function DessinGroupes({ m, titre }: { m: Groupes; titre: Title }) {
  const space = useSpace(), x = echelleGroupes(m);
  return (
    <View style={{ gap: layout.titleGap }}>
      <Heading {...titre} />
      {m.groupes.map((g) => {
        const [a, b] = [x(g.q1), x(g.q3)].sort((p, q) => p - q) as [number, number], combien = t("common.sessions", { count: g.valeurs.length }), mediane = m.format(g.mediane);
        return (
          <View key={g.nom} accessible accessibilityLabel={`${g.nom}, ${mediane}, ${combien}`} style={{ gap: 2 }} testID="labo-groupe">
            <View style={styles.groupe}><Txt as="label" style={{ flexShrink: 1 }}>{g.nom}</Txt><Txt as="label">{mediane}</Txt></View>
            <Txt as="legend">{combien}</Txt>
            <View style={styles.piste}>
              <View style={[styles.milieu, { left: `${a}%`, width: `${Math.max(1, r1(b - a))}%`, backgroundColor: space.soft }]} />
              {g.valeurs.map((v, k) => <View key={k} style={[styles.point, { left: `${x(v)}%`, backgroundColor: space.accent }]} />)}
              <View style={[styles.mediane, { left: `${x(g.mediane)}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Deux mesures d'une même séance, ou d'une même semaine. */
function DessinCroise({ m, titre }: { m: Croise; titre: Title }) {
  const space = useSpace(), p = placesCroise(m), gx = gradins(p.ex.min, p.ex.max, m.uniteX);
  return (
    <View style={{ gap: 4 }}>
      <Toile {...titre} labels={p.tries.map((q) => m.formatX(q.x))} values={p.tries.map((q) => m.formatY(q.y))} marks={gx.map((v, k) => ({ index: -1 - k, text: m.courtX(v) }))} at={(k) => part(k < 0 ? p.ex.y(gx[-1 - k]!) : p.points[k]!.x)}
        gradues={gradins(p.ey.min, p.ey.max, m.unite).map((v) => ({ y: p.ey.y(v), texte: m.courtY(v) }))}>
        {({ X, Y, picked }) => ({ dessin: p.points.map((q, k) => <Circle key={k} cx={X(q.x)} cy={Y(q.y)} r={k === picked ? 6 : 4} fill={space.accent} fillOpacity={k === picked ? 1 : 0.75} />) })}
      </Toile>
      <Txt as="legend">{m.axes}</Txt>
    </View>
  );
}

/** Le dessin d'une réponse, quelle que soit sa forme. La phrase au-dessus est la question. */
export function DessinLabo({ m, ...titre }: Title & { m: Modele }) {
  const { accent } = useSpace();
  if (m.forme === "nuage") return <DessinNuage m={m} titre={titre} />;
  if (m.forme === "charge") return <DessinCharge m={m} titre={titre} />;
  if (m.forme === "annee") return <DessinAnnee m={m} titre={titre} />;
  if (m.forme === "courbes") return <DessinCourbes m={m} titre={titre} />;
  if (m.forme === "groupes") return <DessinGroupes m={m} titre={titre} />;
  if (m.forme === "croise") return <DessinCroise m={m} titre={titre} />;
  if (m.forme === "parts") return <Parts {...titre} ink={accent} rows={m.lignes.map((l) => ({ name: l.nom, value: l.valeur, text: l.texte, said: l.dit }))} />;
  if (m.forme === "barres") return <Bars {...titre} ink={accent} values={m.valeurs} labels={m.libelles} marks={marques(m.reperes)} current={m.ici} format={m.format} said={m.dits} />;
  return <LineChart {...titre} ink={accent} values={m.valeurs} labels={m.libelles} marks={marques(m.reperes)} inverse={m.inverse} format={m.format} short={m.court} />;
}

/** Une séance, sur la ligne de son groupe. */
const GRAIN = 6;
const styles = feuille(() => ({
  gradue: { position: "absolute", right: 0, textAlign: "right" },
  note: { position: "absolute" },
  niveau: { paddingHorizontal: 3, borderRadius: radius.r1, backgroundColor: colors.bg },
  jalon: { position: "absolute", bottom: 2 },
  legende: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 },
  cle: { flexDirection: "row", alignItems: "center", gap: 6 },
  trait: { width: 16, height: 2.5 },
  groupe: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  piste: { height: 24, borderBottomWidth: 1, borderBottomColor: colors.line2 },
  milieu: { position: "absolute", top: 4, bottom: 4, borderRadius: radius.r1 },
  point: { position: "absolute", top: (24 - GRAIN) / 2, width: GRAIN, height: GRAIN, marginLeft: -GRAIN / 2, borderRadius: GRAIN / 2, opacity: 0.6 },
  mediane: { position: "absolute", top: 2, bottom: 2, width: 3, marginLeft: -1.5, borderRadius: radius.r1, backgroundColor: colors.tx },
}));
