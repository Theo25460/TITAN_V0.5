/* Personnaliser (L7 : PRF-08, 09, 10, AVE-16), le même que js/app/atelier.js sur le site : l'aperçu reste en haut, quatre catégories, une grille
   d'objets, et en bas ce qu'on peut faire de l'objet essayé. Le serveur décide de ce qui est à la personne et de ce qu'elle porte. */
import { useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Image, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { Alert } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { RpgBonusCard } from "../../components/RpgBonusCard";
import { Screen, SHORT_WINDOW } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { CareerRules, Cime, Codex, Format, Sports } from "../../core";
import { CARD_STYLES, MAP_OVERLAYS } from "../../core/cosmetics";
import { worldImages } from "../../core/images";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { montant, useGains, usePieces } from "../../data/gains";
import { keys, useAdventure, useAdventureAction, useAtelier, useLogs, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { portraitName } from "../../lib/adventureAccess";
import { IOS_BILLING_BUILD } from "../../lib/appleBilling";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { recordLabel } from "../../lib/recordBook";
import { colors, layout, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Segmented } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { ListRow, Progress } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, LARGE, Txt } from "../../ui/Txt";

type Genre = "portrait" | "frame" | "map" | "card";
const GENRES: Genre[] = ["portrait", "frame", "map", "card"];
/** porte, acquis, prete (avec TITAN+), credits, niveau, plus, ou ferme (un iPhone qui ne vend rien n'annonce pas TITAN+). */
type Etat = "porte" | "acquis" | "prete" | "credits" | "niveau" | "plus" | "ferme";
type Objet = { id: string; nom: string; dessin: string; etat: Etat; prix: number; niveau: number; prete: boolean; vendu: boolean };

/** Where TITAN+ can be bought in the app: Android, and an iPhone build with App Store purchases. */
const plusOffered = () => Platform.OS !== "ios" || IOS_BILLING_BUILD;
// i18n-dynamic: "profil.objets.genres."
const nomGenre = (g: Genre) => t(`profil.objets.genres.${g}` as MessageKey);
/** Un ancien serveur n'a pas de champ « permanent » : un achat y est déjà définitif. */
const definitif = (i: api.AtelierItem) => (typeof i.permanent === "boolean" ? i.permanent : i.owned && i.unlock !== "plus" && !i.plus_access);

function mention(o: Objet, pieces: boolean) {
  if (o.etat === "porte") return t("profil.objets.porte");
  if (o.etat === "acquis") return t("profil.objets.aToi");
  if (o.etat === "credits") return montant(o.prix, pieces);
  if (o.etat === "niveau") return t("common.level", { level: o.niveau });
  return o.etat === "ferme" ? t("profil.objets.ferme") : "TITAN+";
}
/** Sous cette largeur, les noms des objets se touchent sur trois colonnes : la grille passe à deux, comme sur le site. */
const ETROIT = 340;

export function AtelierScreen() {
  useLocale();
  const navigation = useNavigation();
  const owner = useOwner();
  const qc = useQueryClient();
  const q = useAtelier();
  const adventure = useAdventure().data;
  const profile = useProfile().data;
  const { active } = useLogs();
  const portraitAction = useAdventureAction();
  const dire = useMessage();
  const online = useOnline();
  const { width, height, fontScale } = useWindowDimensions();
  const [genre, setGenre] = useState<Genre>("portrait");
  const [essai, setEssai] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [credits, setCredits] = useState(false);
  const a = q.data;
  // From the Monday of the village: the amounts come from the server, and the balance is called by its name in the village.
  const pieces = usePieces(), gains = useGains(), enCredits = (n: number) => montant(n, pieces);
  const qui = useRef(owner);
  qui.current = owner;
  useEffect(() => { setEssai(null); setEnvoi(false); setCredits(false); }, [owner]);

  const solde = a?.credits;
  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => (solde === undefined ? null : (
      <Tap onPress={() => setCredits(true)} accessibilityLabel={t(pieces ? "profil.objets.soldePieces" : "profil.objets.solde", { credits: enCredits(solde) })} style={styles.solde} testID="atelier-credits">
        <Icon name="sparkle" size={20} color={colors.tx2} /><Txt as="row">{Format.number(solde)}</Txt>
      </Tap>
    )) });
  }, [navigation, solde, pieces]);

  const avatar = adventure?.avatar ?? "scout", level = adventure?.level ?? a?.level ?? 1;
  const apparence = a?.appearance ?? (profile?.appearance as Record<string, string> | undefined) ?? {};
  const objetsDe = (g: Genre): Objet[] => {
    if (g === "portrait") return Cime.offerts(Codex, { ...adventure, avatar }).map((x) => ({ id: x.id, nom: portraitName(x), dessin: x.id, niveau: x.level, prix: 0, prete: false, vendu: false, etat: x.id === avatar ? "porte" : x.level <= level ? "acquis" : "niveau" }));
    return (a?.items ?? []).filter((i) => i.slot === g).map((i) => {
      const porte = apparence[i.slot] === i.cosmetic || (!apparence[i.slot] && i.unlock === "default"), prete = i.owned && !definitif(i);
      return { id: i.id, nom: g === "frame" ? i.name.replace(/^Cadre\s+/, "") : i.name, dessin: i.cosmetic, prix: Number(i.price) || 0, niveau: Number(i.min_level) || 0, prete, vendu: i.unlock === "credits",
        etat: porte ? "porte" : definitif(i) ? "acquis" : prete ? "prete" : i.unlock === "rank" ? "niveau" : i.unlock === "plus" ? (plusOffered() ? "plus" : "ferme") : "credits" };
    });
  };
  const liste = objetsDe(genre);
  const vu = liste.find((o) => o.id === essai) ?? liste.find((o) => o.etat === "porte") ?? null;
  const monde = (Codex.worlds.find((w) => w.id === adventure?.selected_world) ?? Codex.worlds[0])?.image ?? "valley";

  /** Un envoi à la fois ; la réponse d'un ancien compte ne touche à rien. */
  async function envoyer(action: () => Promise<string | null>) {
    if (envoi) return;
    const pour = owner;
    setEnvoi(true);
    try {
      const phrase = await action();
      if (qui.current !== pour) return;
      setEssai(null);
      if (phrase) dire({ text: phrase });
    } catch (e) {
      if (qui.current === pour) dire({ text: errorMessage(e) });
    } finally {
      if (qui.current === pour) setEnvoi(false);
    }
  }
  const relire = () => Promise.all([keys.atelier(owner), keys.profile(owner), keys.adventure(owner)].map((queryKey) => qc.invalidateQueries({ queryKey })));
  const choisir = (o: Objet) => {
    if (!online) return dire({ text: t("profil.reseau") });
    void envoyer(async () => {
      if (genre === "portrait") await portraitAction.mutateAsync({ action: "avatar", params: { avatar: o.id } });
      else { await api.setAppearance(owner, genre, o.id); await relire(); }
      return null;
    });
  };
  /** Débloquer : une question, puis le serveur décide. Sans réseau, rien ne s'ouvre et rien n'est débité. */
  const debloquer = (o: Objet) => {
    if (!online) return dire({ text: t(pieces ? "profil.objets.reseauPieces" : "profil.objets.reseauAchat") });
    const slot = genre, pour = owner, reste = (a?.credits ?? 0) - o.prix;
    Alert.alert(t("profil.objets.question", { nom: o.nom }), t("profil.objets.restera", { prix: enCredits(o.prix), reste: Format.number(reste) }), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("profil.objets.debloquerOui"), onPress: () => (qui.current !== pour ? undefined : envoyer(async () => {
        try {
          await api.purchaseItem(pour, o.id);
        } catch (e) { void relire(); throw e; }
        // L'objet est acquis dès que le serveur l'a dit. Le porter est une seconde demande : si elle échoue, la personne le sait.
        const porte = await api.setAppearance(pour, slot, o.id).then(() => true, () => false);
        await relire();
        return porte ? t("profil.objets.debloque", { nom: o.nom }) : t("profil.objets.pasPorte", { nom: o.nom });
      })) },
    ]);
  };

  const haute = height >= SHORT_WINDOW;
  const entete = (
    <View key="entete" style={styles.entete}>
      <Scene person={owner} genre={genre} vu={vu} avatar={genre === "portrait" && vu ? vu.dessin : avatar} cadre={genre === "frame" && vu ? vu.dessin : apparence.frame} ambiance={genre === "map" && vu ? vu.dessin : apparence.map} monde={monde} logs={active} nom={profile?.username ?? ""} />
      <View style={styles.categories}>
        <Segmented label={t("profil.objets.categories")} value={genre} onChange={(g) => { setGenre(g); setEssai(null); }} options={GENRES.map((g) => ({ value: g, label: nomGenre(g) }))} testID="atelier-genre" />
      </View>
    </View>
  );
  const geste = vu && essai === vu.id && !(vu.etat === "porte" && !vu.prete) ? <Geste o={vu} ancien={genre === "portrait" && Cime.PEINTS.includes(avatar)} pieces={pieces} estime={!gains} credits={a?.credits ?? 0} level={level} logs={active} envoi={envoi} onChoisir={() => choisir(vu)} onDebloquer={() => debloquer(vu)} onPlus={() => navigation.navigate("TitanPlus")} /> : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen padded={false} stickyHeaderIndices={haute ? [0] : undefined} refreshing={q.isRefetching} onRefresh={() => void q.refetch()} footer={geste}>
        {[
          entete,
          <View key="objets" style={styles.corps}>
            {/* E3: the optional rewarded ad on iPhone (server switch ads.ios.rewarded), or the same coins without an ad for TITAN+. Renders nothing anywhere else. */}
            <RpgBonusCard />
            {genre !== "portrait" && q.isLoading && !a ? <Skeleton rows={4} />
              : genre !== "portrait" && !a ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
                : liste.length ? (
                  <View style={styles.grille} accessibilityRole="radiogroup" accessibilityLabel={nomGenre(genre)} testID={`atelier-objets-${genre}`}>
                    {liste.map((o) => {
                      const choisi = o === vu;
                      return (
                        <Tap key={o.id} onPress={() => setEssai(o.id)} accessibilityRole="radio" accessibilityState={{ checked: choisi }} accessibilityLabel={`${o.nom}, ${mention(o, pieces)}`} testID={`atelier-preview-${o.id}`}
                          style={[styles.objet, { width: fontScale > LARGE || width < ETROIT ? "50%" : "33.33%" }, choisi && styles.choisi]}>
                          <View style={styles.vue} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden><Vignette person={owner} genre={genre} o={o} avatar={avatar} monde={monde} /></View>
                          <Txt as="row" center>{o.nom}</Txt>
                          <View style={styles.mention}>{o.etat === "porte" ? <Icon name="check" size={16} color={colors.tx} strokeWidth={2} /> : null}<Txt as="secondary" center>{mention(o, pieces)}</Txt></View>
                        </Tap>
                      );
                    })}
                  </View>
                ) : <Txt testID="atelier-aucun">{t("profil.objets.aucun")}</Txt>}
          </View>,
        ]}
      </Screen>
      <LocalSheet visible={credits && !!a} onClose={() => setCredits(false)} title={t(pieces ? "profil.objets.mesPieces" : "profil.objets.mesCredits")}>
        {a ? (
          <View style={{ gap: 12 }}>
            <Figure size="mid" value={Format.number(a.credits)} unit={t(pieces ? "profil.objets.unitePieces" : "profil.objets.unite")} />
            {gains ? null : <>
            <Progress value={a.week_credits} max={a.week_credit_cap} label={t("profil.objets.semaine")} />
            <Txt as="secondary">{a.week_credits >= a.week_credit_cap ? t("profil.objets.plafond", { total: Format.number(a.week_credit_cap) }) : t("profil.objets.gagnes", { n: Format.number(a.week_credits), total: Format.number(a.week_credit_cap) })}</Txt>
            </>}
            <View>
              <ListRow title={t(gains ? "profil.objets.jourActif" : "profil.objets.parSeance")} detail={t(gains ? "profil.objets.jourActifDetail" : "profil.objets.parSeanceDetail")} />
              <ListRow title={t("profil.objets.semaineTenue")} detail={gains?.week ? enCredits(gains.week) : t("profil.objets.semaineTenueDetail")} last />
            </View>
          </View>
        ) : null}
      </LocalSheet>
    </View>
  );
}

/** L'aperçu : le portrait dans son cadre devant le monde et son ambiance, ou la carte à partager. */
function Scene({ person, genre, vu, avatar, cadre, ambiance, monde, logs, nom }: { person: string; genre: Genre; vu: Objet | null; avatar: string; cadre?: string; ambiance?: string; monde: string; logs: Parameters<typeof CareerRules.build>[0]; nom: string }) {
  const voile = MAP_OVERLAYS[ambiance ?? "map-default"];
  return (
    <View style={styles.scene} accessible accessibilityRole="image" accessibilityLabel={t("profil.objets.apercu", { nom: vu?.nom ?? "" })} testID="atelier-scene">
      <Image source={worldImages[monde] ?? worldImages.valley} style={styles.fond} resizeMode="cover" accessibilityIgnoresInvertColors />
      {voile?.opacity ? <View style={[StyleSheet.absoluteFill, { backgroundColor: voile.color, opacity: voile.opacity }]} /> : null}
      {genre === "card" ? <Carte style={vu?.dessin ?? "card-default"} logs={logs} nom={nom} /> : <Avatar id={avatar} person={person} frame={cadre} size={160} trait={2} />}
    </View>
  );
}

/** Mon dernier record dans le style essayé, ou un exemple qui le dit. */
function Carte({ style, logs, nom }: { style: string; logs: Parameters<typeof CareerRules.build>[0]; nom: string }) {
  const c = CARD_STYLES[style] ?? CARD_STYLES["card-default"]!;
  const r = useMemo(() => {
    try { return logs.length ? CareerRules.build(logs, { range: "all" }).records.find((x) => x.kind !== "duration") ?? null : null; } catch { return null; }
  }, [logs]);
  const valeur = !r ? "47:12" : typeof r.value === "number" ? Format.recordValue(r.unit, r.value) : r.value;
  return (
    <View style={[styles.carte, { backgroundColor: c.bg, borderColor: c.line }]}>
      <Txt as="legend" color={c.ac}>{r ? Sports.label(r.sport) : t("profil.exemple")}</Txt>
      <View><Txt as="label" color={c.tx} numberOfLines={2}>{r ? recordLabel(r) : "10 km"}</Txt><Txt as="figureRow" color={c.tx} numberOfLines={1} adjustsFontSizeToFit>{valeur}</Txt></View>
      <Txt as="legend" color={c.tx} numberOfLines={1}>{nom || "TITAN"}</Txt>
    </View>
  );
}

function Vignette({ person, genre, o, avatar, monde }: { person: string; genre: Genre; o: Objet; avatar: string; monde: string }) {
  if (genre === "portrait") return <Avatar id={o.dessin} person={person} size={72} />;
  if (genre === "frame") return <Avatar id={avatar} person={person} frame={o.dessin} size={64} />;
  if (genre === "map") {
    const voile = MAP_OVERLAYS[o.dessin];
    return (
      <View style={styles.tuile}>
        <Image source={worldImages[monde] ?? worldImages.valley} style={styles.fond} resizeMode="cover" accessibilityIgnoresInvertColors />
        {voile?.opacity ? <View style={[StyleSheet.absoluteFill, { backgroundColor: voile.color, opacity: voile.opacity }]} /> : null}
      </View>
    );
  }
  const c = CARD_STYLES[o.dessin] ?? CARD_STYLES["card-default"]!;
  return <View style={[styles.tuile, { backgroundColor: c.bg, borderWidth: 1, borderColor: c.line }]}><Txt as="label" color={c.ac}>TITAN</Txt></View>;
}

/** Ce qu'une séance comme les dernières rapporte, pour dire à peu près combien il en faut. */
const parSeance = (logs: { xp?: number | null }[]) => {
  const l = logs.filter((x) => Number(x.xp) > 0).slice(0, 12);
  return l.length ? Math.max(5, Math.round(l.reduce((n, x) => n + Number(x.xp) * 0.1, 0) / l.length)) : 45;
};

/** Ce qu'on peut faire de l'objet essayé, en une phrase et un bouton. Un objet hors de portée dit ce qu'il manque. */
function Geste({ o, ancien, pieces, estime, credits, level, logs, envoi, onChoisir, onDebloquer, onPlus }: { o: Objet; ancien: boolean; pieces: boolean; estime: boolean; credits: number; level: number; logs: { xp?: number | null }[]; envoi: boolean; onChoisir: () => void; onDebloquer: () => void; onPlus: () => void }) {
  const reste = credits - o.prix, garder = o.prete && o.vendu && reste >= 0;
  const enCredits = (n: number) => montant(n, pieces);
  const phrase = o.prete ? (garder ? t("profil.objets.garderPour", { prix: enCredits(o.prix) }) : t("profil.objets.prete"))
    : o.etat === "credits" ? (reste >= 0 ? t("profil.objets.restera", { prix: enCredits(o.prix), reste: Format.number(reste) }) : !estime ? t("profil.objets.manquePieces", { prix: enCredits(-reste) }) : t("profil.objets.manque", { prix: enCredits(-reste), seances: t("common.sessions", { count: Math.ceil(-reste / parSeance(logs)) }) }))
      : o.etat === "niveau" ? t("profil.objets.encoreNiveaux", { count: Math.max(1, o.niveau - level) })
        : o.etat === "plus" ? t("profil.objets.avecPlus") : ancien && o.etat === "acquis" ? t("profil.objets.ancienPortrait") : "";
  const choisir = o.etat === "acquis" || o.etat === "prete" ? <Button label={t("profil.objets.choisir")} loading={envoi} onPress={onChoisir} testID="atelier-choisir" /> : null;
  return (
    <View style={styles.geste} accessibilityLiveRegion="polite" testID="atelier-geste">
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 140 }}><Txt as="row">{o.nom}</Txt>{phrase ? <Txt as="secondary">{phrase}</Txt> : null}</View>
      {choisir}
      {garder ? <Button kind={choisir ? "secondary" : "primary"} label={t("profil.objets.garder")} disabled={envoi} onPress={onDebloquer} testID="atelier-garder" /> : null}
      {o.etat === "credits" && reste >= 0 ? <Button label={t("profil.objets.debloquer")} loading={envoi} onPress={onDebloquer} testID="atelier-debloquer" /> : null}
      {o.etat === "plus" ? <Button kind="secondary" label={t("profil.objets.voirPlus")} onPress={onPlus} testID="atelier-see-plus" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  solde: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 8 },
  entete: { backgroundColor: colors.bg },
  scene: { height: 212, alignItems: "center", justifyContent: "center", overflow: "hidden", backgroundColor: colors.bg2 },
  // A bundled image carries its own pixel size in its style: without an explicit size the painting is not scaled to its box.
  fond: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  carte: { width: 150, height: 188, justifyContent: "space-between", padding: 14, borderWidth: 1, borderRadius: radius.r1 },
  categories: { paddingHorizontal: layout.margin, paddingVertical: 12 },
  corps: { paddingHorizontal: layout.margin, gap: 16 },
  grille: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  objet: { alignItems: "center", gap: 2, paddingVertical: 10, paddingHorizontal: 2, borderWidth: 2, borderColor: "transparent", borderRadius: radius.r3 },
  choisi: { borderColor: colors.tx, backgroundColor: colors.bg2 },
  vue: { minHeight: 84, alignItems: "center", justifyContent: "center" },
  tuile: { width: 92, height: 72, alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: radius.r2 },
  mention: { flexDirection: "row", alignItems: "center", gap: 4 },
  geste: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, paddingBottom: 12 },
});
