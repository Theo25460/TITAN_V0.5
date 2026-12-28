/* The map of a region of the Atlas: the night, the pieces in colour, the paths, the places, the bearer. It is dragged and pinched; every
   place is a button laid over the picture, so it stays sharp and large at any distance. No rule here: core/web/atlas-partie.js says what shows.
   The camera is three animated values the phone moves by itself: a drag never draws the screen again. */
import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, PanResponder, StyleSheet, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Atlas, AtlasPartie, dit, type AtlasChemin, type AtlasEtatJeu, type AtlasPack, type AtlasPoint } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { useReducedMotion } from "../../lib/motion";
import { feuille } from "../../theme/mode";
import { colors, radius, spaces } from "../../theme/tokens";
import { Txt } from "../../ui/Txt";
import type { Signe } from "../commune/SurCarte";
import { Porteur } from "./Porteur";

type Pt = readonly [number, number];
/** What the title and the sheet cover of the map, in points. */
export type Cadre = { haut: number; bas: number; gauche: number };
export type CarteRef = {
  allerA(lieu: string, zoom?: number): Promise<void>; /** Two places together: where the person stands, and the one looked at; the second alone when they do not fit. */ montrer(a: string, b: string): Promise<void>;
  /** The bearer walks along the path; nothing to wait for when animations are reduced. */ marcher(chemin: string, vers: string): Promise<void>; eclairer(lieu: string): void;
};
const PRES = 2.2, OUVERTURE = 1.05, RONDE = 36, HALO = 200, MARGE = 48;
const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const AUCUN: readonly Signe[] = [];

/** The name of a place, and what a touch does there, for the ear. */
export function nommer(pack: AtlasPack, q: AtlasPoint) {
  const lieu = q.vu ? dit(`lieu.${q.lieu}`) : dit(`type.${pack.lieux[q.lieu]!.type}`);
  const mots = q.ici ? dit("carte.ici", { lieu }) : q.relais ? dit("carte.relais", { lieu }) : q.etat === "suite" ? dit("carte.vers", { lieu, cout: q.cout }) : q.etat === "ferme" ? dit("carte.versFerme", { lieu })
    : q.etat === "ouvert" ? dit("carte.versLibre", { lieu }) : q.etat === "boussole" ? dit("carte.boussole", { lieu: dit("carte.inconnu") }) : lieu;
  return { lieu, mots: q.histoire ? `${mots}. ${dit("carte.histoire")}` : mots };
}

export const AtlasCarte = forwardRef<CarteRef, { pack: AtlasPack; etat: AtlasEtatJeu; choisi: string; cadre: Cadre; taille: { width: number; height: number }; /** Ce que les relations et la Cordée ont laissé (N8) : la feuille du lieu dit de qui. */ signes?: readonly Signe[]; onLieu: (lieu: string) => void }>(
  function AtlasCarte({ pack, etat, choisi, cadre, taille, signes = AUCUN, onLieu }, ref) {
    const reduced = useReducedMotion(), [L, H] = pack.carte.taille, ici = pack.carte.lieux[Atlas.ici(pack, etat).lieu]!;
    const x = useRef(new Animated.Value(0)).current, y = useRef(new Animated.Value(0)).current, z = useRef(new Animated.Value(OUVERTURE)).current;
    const px = useRef(new Animated.Value(ici[0])).current, py = useRef(new Animated.Value(ici[1])).current;
    const cam = useRef({ x: 0, y: 0, z: OUVERTURE }), vol = useRef<{ a: { x: number; y: number; z: number }; but: { x: number; y: number; z: number }; debut: number; ms: number; courbe: (k: number) => number; anim: Animated.CompositeAnimation } | null>(null);
    const now = useRef({ cadre, taille, reduced }), marche = useRef(false), pret = useRef(false);
    /** What the map looks at, until a finger moves it: a sheet that grows or shrinks then keeps it in sight. */
    const vise = useRef<{ p: Pt; zoom: number } | null>(null);
    now.current = { cadre, taille, reduced };
    /** The thickness of the paths follows the zoom, by steps, once the gesture is over. */
    const [pas, setPas] = useState(OUVERTURE), [halo, setHalo] = useState<Pt | null>(null);

    const cadrer = useCallback((c: { x: number; y: number; z: number }) => {
      const { taille: { width: w, height: h }, cadre: m } = now.current, mini = Math.max(w / L, h / H), zoom = borne(c.z, mini, Math.max(PRES, mini));
      // The sheet covers the bottom of the map: the valley can be lifted by as much to see what it hides.
      return { z: zoom, x: borne(c.x, w - L * zoom, 0), y: borne(c.y, h - m.bas - H * zoom, 0) };
    }, [L, H]);
    const poser = useCallback((c: { x: number; y: number; z: number }) => { cam.current = cadrer(c); x.setValue(cam.current.x); y.setValue(cam.current.y); z.setValue(cam.current.z); }, [cadrer, x, y, z]);
    const relire = useCallback(() => setPas(Math.max(0.5, Math.round(cam.current.z * 4) / 4)), []);
    /** A finger takes the map back in the middle of a flight: it stays where the eye sees it. */
    const arreter = useCallback(() => {
      const v = vol.current;
      if (!v) return;
      const e = v.courbe(borne((Date.now() - v.debut) / v.ms, 0, 1)), entre = (p: number, q: number) => p + (q - p) * e;
      vol.current = null;
      v.anim.stop();
      poser({ x: entre(v.a.x, v.but.x), y: entre(v.a.y, v.but.y), z: entre(v.a.z, v.but.z) });
    }, [poser]);
    const filer = useCallback((vers: { x: number; y: number; z: number }, ms: number, courbe = Easing.inOut(Easing.quad)) => {
      arreter();
      const but = cadrer(vers);
      if (now.current.reduced || !ms) { poser(but); relire(); return Promise.resolve(); }
      return new Promise<void>((ok) => {
        const go = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: ms, easing: courbe, useNativeDriver: true });
        const anim = Animated.parallel([go(x, but.x), go(y, but.y), go(z, but.z)]), moi = { a: cam.current, but, debut: Date.now(), ms, courbe, anim };
        vol.current = moi;
        anim.start(() => { if (vol.current === moi) { vol.current = null; cam.current = but; relire(); } ok(); });
      });
    }, [arreter, cadrer, poser, relire, x, y, z]);
    /** Brings a point of the map to the middle of what is left visible. */
    const voler = useCallback((p: Pt, zoom = cam.current.z, ms = 600) => {
      const [a, b] = p;
      vise.current = { p, zoom };
      const { taille: { width: w, height: h }, cadre: m } = now.current, k = cadrer({ x: 0, y: 0, z: zoom }).z;
      return filer({ z: k, x: m.gauche + (w - m.gauche) / 2 - a * k, y: m.haut + (h - m.haut - m.bas) / 2 - b * k }, ms);
    }, [cadrer, filer]);

    // The first drawing puts the bearer in the middle of what the title and the sheet leave; both give their size after it.
    const { width, height } = taille;
    useEffect(() => {
      if (!width || !height) return;
      if (!pret.current) { pret.current = !!cadre.haut && !!(cadre.bas || cadre.gauche); void voler(ici, OUVERTURE, 0); return; }
      if (marche.current) return;
      if (vise.current) void voler(vise.current.p, vise.current.zoom, 260); else if (!vol.current) poser(cam.current);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [width, height, cadre.haut, cadre.bas, cadre.gauche]);
    useEffect(() => { if (!marche.current) { px.setValue(ici[0]); py.setValue(ici[1]); } }, [ici, px, py]);

    useImperativeHandle(ref, () => ({
      allerA: (lieu, zoom) => voler(pack.carte.lieux[lieu]!, zoom),
      montrer: (a, b) => {
        const p = pack.carte.lieux[a]!, q = pack.carte.lieux[b]!, { taille: { width: w, height: h }, cadre: m } = now.current, k = cam.current.z;
        const fits = Math.abs(p[0] - q[0]) * k < w - m.gauche - 2 * MARGE && Math.abs(p[1] - q[1]) * k < h - m.haut - m.bas - 2 * MARGE;
        return voler(fits ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : q);
      },
      async marcher(chemin, vers) {
        const but = pack.carte.lieux[vers]!, trace = pack.carte.traces[chemin] ?? [], [a, b] = chemin.split("~");
        if (now.current.reduced) { px.setValue(but[0]); py.setValue(but[1]); await voler(but); return; }
        const suite: Pt[] = !trace.length ? [ici, but] : vers === b || vers !== a ? trace : [...trace].reverse();
        const longs = suite.slice(1).map((q, i) => Math.hypot(q[0] - suite[i]![0], q[1] - suite[i]![1])), total = longs.reduce((s, n) => s + n, 0) || 1, ms = borne(total * 4.5, 500, 1500);
        marche.current = true;
        const pas = (v: Animated.Value, toValue: number, duration: number) => Animated.timing(v, { toValue, duration, easing: Easing.linear, useNativeDriver: true });
        await Promise.all([voler(but, cam.current.z, ms), new Promise<void>((ok) => { Animated.sequence(longs.map((n, i) => Animated.parallel([pas(px, suite[i + 1]![0], (ms * n) / total), pas(py, suite[i + 1]![1], (ms * n) / total)]))).start(() => ok()); })]);
        marche.current = false;
      },
      eclairer: (lieu) => { if (!now.current.reduced) setHalo(pack.carte.lieux[lieu]!); },
    }), [ici, pack, px, py, voler]);

    /* ---------- The fingers ---------- */
    const gestes = useMemo(() => {
      let doigts = 0, milieu: Pt = [0, 0], ecart = 0;
      const lire = (e: GestureResponderEvent) => {
        const t = e.nativeEvent.touches ?? [], n = Math.min(2, t.length);
        const c: Pt = n > 1 ? [(t[0]!.pageX + t[1]!.pageX) / 2, (t[0]!.pageY + t[1]!.pageY) / 2] : n ? [t[0]!.pageX, t[0]!.pageY] : milieu;
        return { n, c, d: n > 1 ? Math.hypot(t[0]!.pageX - t[1]!.pageX, t[0]!.pageY - t[1]!.pageY) : 0 };
      };
      const prendre = (e: GestureResponderEvent) => { const p = lire(e); doigts = p.n; milieu = p.c; ecart = p.d; };
      const lacher = () => { doigts = 0; relire(); };
      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // A drag that begins on a place moves the map: the place is not opened.
        onMoveShouldSetPanResponderCapture: (e, g) => (e.nativeEvent.touches ?? []).length > 1 || Math.hypot(g.dx, g.dy) > 6,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => { arreter(); vise.current = null; prendre(e); },
        onPanResponderStart: prendre,
        onPanResponderEnd: prendre,
        onPanResponderMove: (e) => {
          const p = lire(e), c = cam.current;
          if (p.n !== doigts) { prendre(e); return; }
          const but = cadrer({ ...c, z: ecart && p.d ? (c.z * p.d) / ecart : c.z }).z, q = but / c.z;
          poser({ z: but, x: p.c[0] - (milieu[0] - c.x) * q, y: p.c[1] - (milieu[1] - c.y) * q });
          milieu = p.c; ecart = p.d;
        },
        onPanResponderRelease: (_e, g) => {
          const c = cam.current;
          lacher();
          if (Math.hypot(g.vx, g.vy) > 0.3 && !now.current.reduced) void filer({ z: c.z, x: c.x + g.vx * 160, y: c.y + g.vy * 160 }, 380, Easing.out(Easing.cubic));
        },
        onPanResponderTerminate: lacher,
      });
    }, [arreter, cadrer, filer, poser, relire]);

    /* ---------- The drawing ---------- */
    const pieces = useMemo(() => AtlasPartie.pieces(pack, etat), [pack, etat]), marques = useMemo(() => AtlasPartie.marques(pack, etat), [pack, etat]), chemins = useMemo(() => AtlasPartie.chemins(pack, etat), [pack, etat]), points = useMemo(() => AtlasPartie.points(pack, etat), [pack, etat]);
    const dabord = useRef(new Set(pieces)).current, tailleDuPion = useMemo(() => z.interpolate({ inputRange: [0.8, 1.4], outputRange: [0.8, 1.4], extrapolate: "clamp" }), [z]);
    const pion = useMemo(() => ({ transform: [{ translateX: Animated.add(x, Animated.multiply(z, px)) }, { translateY: Animated.add(y, Animated.multiply(z, py)) }] }), [x, y, z, px, py]);
    return (
      <View style={styles.carte} accessibilityLabel={dit("carte.a11y")} testID="atlas-carte" {...gestes.panHandlers}>
        <Animated.View style={[styles.plan, { width: L, height: H, transform: [{ translateX: x }, { translateY: y }, { scale: z }] }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={ATLAS_IMAGES["carte/nuit"]} style={{ width: L, height: H }} fadeDuration={0} />
          {pieces.map((nom) => <Piece key={nom} nom={nom} place={pack.carte.places[nom]!} neuve={!dabord.has(nom) && !reduced} />)}
          {marques.flatMap((m) => m.lueurs.map((l, i) => <Lueur key={`${m.id}-${i}`} id={m.id} place={l} />))}
          {(["fait", "ferme", "suite"] as const).flatMap((e) => chemins.filter((c) => c.etat === e).map((c) => <Fil key={c.id} chemin={c} zoom={pas} />))}
          {signes.filter((s) => s.quoi === "cairn").map((s) => <Cairn key={s.cle} x={s.x} y={s.y} nom={s.cle} />)}
          {halo ? <Halo key={halo.join()} xy={halo} onEnd={() => setHalo(null)} /> : null}
        </Animated.View>
        <Animated.View style={[styles.pion, pion]} pointerEvents="none"><Animated.View style={{ transformOrigin: "30px 76px", transform: [{ scale: tailleDuPion }] }}><Porteur perso={etat.perso} pack={pack} famille="pion" width={60} height={85} /></Animated.View></Animated.View>
        {signes.filter((s) => s.quoi === "ouvrage").map((s) => <Bati key={s.cle} signe={s} x={x} y={y} z={z} echelle={tailleDuPion} onPress={onLieu} />)}
        {points.map((q) => <Lieu key={q.lieu} pack={pack} q={q} choisi={choisi === q.lieu} haut={cadre.haut} x={x} y={y} z={z} onPress={onLieu} />)}
      </View>
    );
  });

/** A piece revealed during the visit arrives like a light; those already known are there at once. */
const Piece = memo(function Piece({ nom, place: [left, top, width, height], neuve }: { nom: string; place: readonly [number, number, number, number]; neuve: boolean }) {
  const jour = useRef(new Animated.Value(neuve ? 0 : 1)).current;
  useEffect(() => { if (neuve) Animated.timing(jour, { toValue: 1, duration: 1200, useNativeDriver: true }).start(); }, [neuve, jour]);
  return <Animated.Image source={ATLAS_IMAGES[`carte/${nom}`]} fadeDuration={0} style={{ position: "absolute", left, top, width, height, opacity: jour }} testID={`piece-${nom}`} />;
});

/** One path, in its own small drawing: the whole valley in one would hold tens of megabytes on Android. */
const Fil = memo(function Fil({ chemin: { id, etat, points, traits }, zoom }: { chemin: AtlasChemin; zoom: number }) {
  const bord = 10, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), left = Math.min(...xs) - bord, top = Math.min(...ys) - bord, width = Math.max(...xs) + bord - left, height = Math.max(...ys) + bord - top;
  const trait = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const, pointille = [1 / zoom, 10 / zoom], barque = [7 / zoom, 8 / zoom];
  return (
    <Svg width={width} height={height} viewBox={`${left} ${top} ${width} ${height}`} style={{ position: "absolute", left, top }} testID={`chemin-${id}`}>
      {etat === "fait" ? <>
        {traits.filter((t) => !t.eau).map((t) => <Path key={`bord-${t.d}`} {...trait} d={t.d} stroke={colors.bg} strokeOpacity={0.55} strokeWidth={6.5 / zoom} />)}
        {traits.map((t) => <Path key={t.d} {...trait} d={t.d} stroke={colors.tx} strokeWidth={3 / zoom} strokeDasharray={t.eau ? barque : undefined} />)}
      </> : traits.map((t) => <Path key={t.d} {...trait} d={t.d} stroke={etat === "suite" ? spaces.aventure.accent : colors.tx2} strokeOpacity={etat === "suite" ? 1 : 0.7} strokeWidth={(etat === "suite" ? 4 : 3) / zoom} strokeDasharray={pointille} />)}
    </Svg>
  );
});

/** A small light a paid choice left on the map, drawn without a picture. */
const Lueur = memo(function Lueur({ id, place: [x, y, r] }: { id: string; place: readonly [number, number, number] }) {
  return (
    <Svg width={2 * r} height={2 * r} style={{ position: "absolute", left: x - r, top: y - r }} testID={`marque-${id}`}>
      <Defs><RadialGradient id="lueur"><Stop offset="0" stopColor={colors.am} stopOpacity={1} /><Stop offset="0.7" stopColor={colors.am} stopOpacity={0} /></RadialGradient></Defs><Circle cx={r} cy={r} r={r} fill="url(#lueur)" />
    </Svg>
  );
});

/** Three stones laid by a friend, or by the bearer, lit from the left. No name on the map: the sheet of the place says it. */
const Cairn = memo(function Cairn({ x, y, nom }: { x: number; y: number; nom: string }) {
  return (
    <Svg width={28} height={30} viewBox="0 0 28 30" style={{ position: "absolute", left: x - 14, top: y - 15 }} testID={nom}>
      <Ellipse cx={14} cy={27.5} rx={13} ry={2.5} fill="#000" fillOpacity={0.45} />
      <Path d="M2.6 25.4c-.6-3.4 2.6-6.6 7.6-7 6-.5 13.4.6 14.9 4.2.9 2.3-.4 4.3-2.6 4.7-5.6 1-12.3.9-17 .2-1.6-.3-2.7-.9-2.9-2.1z" fill="#8d8678" />
      <Path d="M6.4 16.8c.2-3 3.6-5 8-4.9 4 .1 7.3 1.8 7.2 4.4-.1 2.3-3.3 3.2-7.5 3.2-4.3 0-7.8-.6-7.7-2.7z" fill="#a9a08d" />
      <Path d="M9.6 9.9c0-2.7 2.2-4.9 5-4.8 2.5.1 4.3 1.9 4.2 4.2-.1 2.2-2 3.3-4.7 3.3-2.7 0-4.5-.9-4.5-2.7z" fill="#cdbf9f" />
    </Svg>
  );
});

/** What the Cordée built, in a round picture beside its place. It leads there like the name of the place, which is what a screen reader hears. */
const Bati = memo(function Bati({ signe: s, x, y, z, echelle, onPress }: { signe: Signe; x: Animated.Value; y: Animated.Value; z: Animated.Value; echelle: Animated.AnimatedInterpolation<number>; onPress: (lieu: string) => void }) {
  const ou = useMemo(() => ({ transform: [{ translateX: Animated.add(x, Animated.multiply(z, s.x)) }, { translateY: Animated.add(y, Animated.multiply(z, s.y)) }] }), [x, y, z, s.x, s.y]);
  return (
    <Animated.View style={[styles.bati, ou]} pointerEvents="box-none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ transform: [{ scale: echelle }] }}><Tap onPress={() => onPress(s.lieu)} accessible={false} style={styles.vignette} testID={`carte-${s.cle}`}><Image source={s.image} style={styles.vue} resizeMode="cover" fadeDuration={0} /></Tap></Animated.View>
    </Animated.View>
  );
});

/** A beacon has just been lit: a halo opens once. */
function Halo({ xy, onEnd }: { xy: Pt; onEnd: () => void }) {
  const k = useRef(new Animated.Value(0)).current, end = useRef(onEnd);
  useEffect(() => { Animated.timing(k, { toValue: 1, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => end.current()); }, [k]);
  return (
    <Animated.View style={{ position: "absolute", left: xy[0] - HALO / 2, top: xy[1] - HALO / 2, opacity: k.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }), transform: [{ scale: k.interpolate({ inputRange: [0, 1], outputRange: [0.3, 3] }) }] }}>
      <Svg width={HALO} height={HALO}><Defs><RadialGradient id="halo"><Stop offset="0" stopColor={colors.am} stopOpacity={1} /><Stop offset="0.7" stopColor={colors.am} stopOpacity={0} /></RadialGradient></Defs><Circle cx={HALO / 2} cy={HALO / 2} r={HALO / 2} fill="url(#halo)" /></Svg>
    </Animated.View>
  );
}

/** A place that slides under the title leaves whole, before its name is cut. */
const SOUS = 24;
const Lieu = memo(function Lieu({ pack, q, choisi, haut, x, y, z, onPress }: { pack: AtlasPack; q: AtlasPoint; choisi: boolean; haut: number; x: Animated.Value; y: Animated.Value; z: Animated.Value; onPress: (lieu: string) => void }) {
  const [a, b] = q.xy, ou = useMemo(() => {
    const translateY = Animated.add(y, Animated.multiply(z, b));
    return { opacity: translateY.interpolate({ inputRange: [haut, haut + SOUS], outputRange: [0, 1], extrapolate: "clamp" }), transform: [{ translateX: Animated.add(x, Animated.multiply(z, a)) }, { translateY }] };
  }, [x, y, z, a, b, haut]);
  const { lieu, mots } = nommer(pack, q), grand = q.etat === "suite" || q.etat === "ferme" || q.etat === "boussole", loin = q.etat === "loin";
  const dedans = (
    <>
      <View style={styles.place}>
        {q.ici ? null : grand ? (
          <View style={[styles.rond, { borderColor: q.etat === "suite" ? spaces.aventure.accent : q.etat === "ferme" ? colors.tx2 : colors.am }, q.etat === "boussole" && styles.tirets, choisi && styles.choisi]}>
            {q.etat === "suite" ? <Txt as="section" accessibilityRole="none" color={spaces.aventure.accent} maxFontSizeMultiplier={1.2}>{String(q.cout)}</Txt> : q.etat === "ferme" ? <Icon name="lock" size={16} color={colors.tx2} /> : null}
          </View>
        ) : q.histoire ? <View style={[styles.histoire, choisi && styles.choisi]}><Txt as="button" color={colors.amInk} maxFontSizeMultiplier={1.2}>!</Txt></View>
          : <View style={[styles.point, q.balise && { backgroundColor: colors.am }, choisi && styles.choisi]} />}
      </View>
      <View style={[styles.nom, q.ici && styles.nomIci]}><Txt as="label" center>{lieu}</Txt></View>
    </>
  );
  return (
    <Animated.View style={[styles.lieu, { zIndex: q.ici || choisi ? 2 : 1 }, ou]} pointerEvents="box-none" testID={`pose-${q.lieu}`}>
      {loin ? <View style={[styles.touche, { opacity: 0.75 }]} accessible accessibilityLabel={mots} testID={`lieu-${q.lieu}`}>{dedans}</View>
        : <Tap onPress={() => onPress(q.lieu)} accessibilityLabel={mots} accessibilityState={{ selected: q.ici || choisi }} style={styles.touche} testID={`lieu-${q.lieu}`}>{dedans}</Tap>}
    </Animated.View>
  );
});

const LARGE = 168;
const styles = feuille(() => ({
  carte: { ...StyleSheet.absoluteFill, overflow: "hidden", backgroundColor: colors.bg },
  plan: { position: "absolute", left: 0, top: 0, transformOrigin: "0px 0px" },
  pion: { position: "absolute", left: -30, top: -76, zIndex: 1 },
  bati: { position: "absolute", left: -30, top: -30 },
  vignette: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: colors.am, overflow: "hidden", backgroundColor: colors.bg },
  vue: { width: "100%", height: "100%" },
  lieu: { position: "absolute", left: -LARGE / 2, top: -24, width: LARGE, alignItems: "center" },
  touche: { alignItems: "center", minWidth: 48 },
  place: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  rond: { width: RONDE, height: RONDE, borderRadius: RONDE / 2, borderWidth: 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  tirets: { borderStyle: "dashed" },
  point: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.tx, backgroundColor: colors.bg },
  histoire: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.am },
  choisi: { borderColor: colors.tx, borderWidth: 3 },
  // A name is read on any part of the valley: it carries its own ground.
  nom: { marginTop: -6, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.r1, backgroundColor: colors.scrim },
  nomIci: { marginTop: 0, backgroundColor: colors.bg },
}));
