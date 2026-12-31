/* Le Profil (L7 : PRF-01, 02, 03, 05, AVE-16), le même que js/app/profil.js sur le site : la carte de mes sorties, le portrait,
   l'année en trois chiffres, mes séances en images (F39), le niveau, la vitrine, puis une rangée par endroit qui m'appartient. Le niveau, le titre porté et la vitrine s'ouvrent dans une feuille ; les réglages sont derrière la roue. */
import { useNavigation } from "@react-navigation/native";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { FeuilleBlessure, LigneConvalescence } from "../../components/Convalescence";
import { CoverageNote } from "../../components/CoverageNote";
import { Insigne, RankCrest, rankIdOf } from "../../components/Crest";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { useLargeur } from "../../components/Publication";
import { Screen } from "../../components/Screen";
import { Couverture, Tuiles, useDernieres } from "../../components/TuilesSeances";
import { TitanSwitch } from "../../components/Toggle";
import { EffortRules, Format, Progress as Regles, Sports } from "../../core";
import type { AdventureSnapshot } from "../../core/types";
import { useAuth } from "../../data/auth";
import { useCoachMemory } from "../../data/coachMemory";
import { useConvalescence } from "../../data/convalescence";
import { montant, usePieces } from "../../data/gains";
import { useAdventure, useLogs, useProfile } from "../../data/hooks";
import { useMontrer, usePionnier, usePorte, usePorter, useTitres, useVitrine } from "../../data/profil";
import { formatDate, t, useLocale } from "../../i18n";
import { rankName } from "../../lib/adventureAccess";
import { annee, reperes } from "../../lib/annee";
import { offreVisible } from "../../lib/offreVisible";
import { errorMessage } from "../../lib/errors";
import { dessiner, gagnes, type Gagne } from "../../lib/insignes";
import { useOnline } from "../../lib/network";
import { Coupure } from "../../ui/Coupure";
import { colors, layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { GhostRidge, Ridge } from "../../ui/Charts";
import { useMessage } from "../../ui/Message";
import { Empty, ListRow, Progress, Section, Sport, Table } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, LARGE, Txt } from "../../ui/Txt";
import { useCoachLearning } from "../community/coachPlaces";
import { PersonnageProfil } from "./PersonnageProfil";
import { Trio } from "./Vitrine";

const VITRINE = 3, COUVERTURE = 200;
type Feuille = "niveau" | "titre" | "vitrine" | "blessure" | null;
const grade = (level: number) => { const r = EffortRules.rank(level); return rankName(r.level, r.name); };
const nomNiveau = (level: number) => t("profil.niveau", { n: level, grade: grade(level) });

export function ProfileScreen() {
  useLocale();
  const navigation = useNavigation();
  const { owner } = useAuth();
  const coaching = useCoachMemory(owner ?? "");
  const profile = useProfile();
  const pieces = usePieces(), soin = useConvalescence();
  // Sur un téléphone neuf, « Espace coach » attend de savoir si ce compte accompagne quelqu'un (F3).
  useCoachLearning(!!profile.data);
  const adventure = useAdventure();
  const logs = useLogs();
  const porte = usePorte(), vitrine = useVitrine(), pionnier = usePionnier();
  const [feuille, setFeuille] = useState<Feuille>(null);
  useEffect(() => setFeuille(null), [owner]);

  const large = useWindowDimensions().fontScale > LARGE;
  const p = profile.data, a = adventure.data, level = a?.level ?? p?.level;
  const recompenses = a?.rewards ?? [];
  const titres = useTitres(feuille === "titre" || feuille === "vitrine");
  const liste = useMemo(() => gagnes(recompenses, titres.data), [recompenses, titres.data]);
  const porteNom = dessiner(porte.data?.key ? { key: porte.data.key, label: porte.data.label } : null).nom;
  const an = useMemo(() => annee(logs.active), [logs.active]);
  const attend = logs.isLoading && !logs.data, lues = !attend && !(logs.error && !logs.data);
  const pleine = lues && an.seances > 0;
  // Les tracés et la carte viennent après l'écran.
  const width = useLargeur(), [apres, setApres] = useState(false);
  useEffect(() => { const a = setTimeout(() => setApres(true), 0); return () => clearTimeout(a); }, []);
  const images = useDernieres(owner ?? "", logs.active, apres);

  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => (
      <View style={styles.outils}>
        {pleine ? <IconButton icon="share" label={t("profil.partager")} onPress={() => navigation.navigate("Retro", { year: new Date().getFullYear() })} testID="profile-share" /> : null}
        <IconButton icon="settings" label={t("common.nav.settings")} onPress={() => navigation.navigate("Settings")} testID="profile-settings" />
      </View>
    ) });
  }, [navigation, pleine]);

  const lectures = [profile, adventure, logs, porte, vitrine, pionnier];
  // Un iPhone qui ne vend rien ne propose pas l'offre ; un accès déjà actif garde sa rangée (D6).
  const plus = a?.plus ?? p?.is_elite === true, offre = offreVisible(plus);
  const visuel = (name: IconName) => <Icon name={name} size={24} color={colors.tx2} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen padded={false} refreshing={lectures.some((q) => q.isRefetching)} onRefresh={() => lectures.forEach((q) => void q.refetch())}>
        <Couverture traces={images.traces} attend={images.attend || attend} width={width} height={COUVERTURE} />
        <View style={styles.corps}>
          <View style={[styles.moi, large && styles.dessous]} testID="profile-identity">
            <Avatar id={a?.avatar} person={owner} frame={String((p?.appearance as Record<string, unknown> | undefined)?.frame ?? "")} size={104} />
            <View style={large ? undefined : styles.nom}>
              <Txt as="screen">{p?.username || t("profil.nomVide")}</Txt>
              {porteNom || (porte.data && recompenses.length) ? (
                <Tap onPress={() => setFeuille("titre")} accessibilityLabel={porteNom ? t("profil.porte", { titre: porteNom }) : t("profil.porterTitre")} style={styles.porte} testID="profile-title">
                  <Txt as="secondary">{porteNom ? t("profil.titreCourt", { titre: porteNom }) : t("profil.porterTitre")}</Txt>
                  <Icon name="chevronDown" size={18} color={colors.tx2} />
                </Tap>
              ) : null}
              {pionnier.data ? <Txt as="secondary" testID="profile-pioneer">{t("profil.pionnier", { cohorte: pionnier.data })}</Txt> : null}
            </View>
          </View>
          {pleine ? <Chiffres an={an} /> : null}
          <CoverageNote coverage={logs.coverage} loading={logs.isFetching} />
          {lues && images.dernieres.length ? <View style={styles.bord}><Tuiles dernieres={images.dernieres} traces={images.traces} width={width} onOuvrir={(id) => navigation.navigate("SessionDetail", { id })} /></View> : null}
          <View style={styles.annee} testID="profile-year">
            {attend ? <Section first title={t("profil.annee")}><Skeleton rows={2} /></Section>
              : !lues ? <Section first title={t("profil.annee")}><Empty sentence={t("profil.anneeErreur")} action={t("common.retry")} onAction={() => void logs.refetch()} /></Section>
                : pleine ? (
                  <>
                    <Ridge sentence={t("profil.annee")} height={64} minutes={an.minutes} labels={an.debuts.map((d) => t("profil.semaineDu", { jour: formatDate(d, { day: "numeric", month: "long" }) }))}
                      marks={reperes(an.debuts, (d) => formatDate(d, { month: "short" }))}
                      action={<IconButton icon="chart" label={t("common.tab.stats")} color={colors.tx2} onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "stats" } })} testID="profile-stats" />} />
                  </>
                ) : (
                  <Section first title={t("profil.annee")}>
                    <Empty image={<View style={{ gap: 8 }}><Txt as="legend">{t("progres.exemple")}</Txt><GhostRidge height={64} /></View>} sentence={t("profil.anneeVide")} action={t("profil.noter")} onAction={() => navigation.navigate("NewSession")} />
                  </Section>
                )}
          </View>

          {lues ? <Coupure /> : null}
          <LigneConvalescence />
          <PersonnageProfil />
          {level !== undefined ? (
            <Tap onPress={() => setFeuille("niveau")} accessibilityLabel={nomNiveau(level)} style={styles.niveau} testID="profile-level">
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden><RankCrest rank={rankIdOf(level)} size={52} /></View>
              <View style={{ flex: 1, gap: 8 }}>
                <Txt as="row" beside={100}>{nomNiveau(level)}</Txt>
                {a ? <Progress value={a.xp} max={a.next_level_xp} label={t("profil.vers", { n: level + 1 })} /> : null}
              </View>
              <Icon name="chevron" size={20} color={colors.tx2} />
            </Tap>
          ) : null}

          {vitrine.data ? (
            <View style={styles.vitrine} testID="profile-showcase">
              <View style={styles.tete}>
                <Txt as="section" style={{ flex: 1 }}>{t("profil.vitrine")}</Txt>
                {vitrine.data.length || recompenses.length ? <Button kind="text" label={vitrine.data.length ? t("profil.vitrineModifier") : t("profil.vitrineChoisir")} onPress={() => setFeuille("vitrine")} testID="profile-showcase-edit" /> : null}
              </View>
              {vitrine.data.some((x) => dessiner(x).nom) ? <Trio insignes={vitrine.data} /> : <Txt as="secondary">{recompenses.length ? t("profil.vitrineVide") : t("profil.vitrineAucun")}</Txt>}
            </View>
          ) : vitrine.error ? (
            <View style={styles.vitrine}><Section first title={t("profil.vitrine")}><Empty sentence={t("profil.vitrinePanne")} action={t("common.retry")} onAction={() => void vitrine.refetch()} /></Section></View>
          ) : null}

          <View style={styles.rangees} testID="profile-rows">
            {/* This phone has read that there is no coach: the row invites one. Without that reading, it keeps its name (L8, COA-06). */}
            <ListRow dense visual={visuel("shield")} title={t(coaching?.coaches.length === 0 ? "coach.inviter.titre" : "coach.mien")} onPress={() => navigation.navigate("MyCoach")} testID="profile-coach" />
            {coaching?.space ? <ListRow dense visual={visuel("group")} title={t("coach.espace")} onPress={() => navigation.navigate("Coach")} testID="profile-coach-space" /> : null}
            <ListRow dense visual={visuel("sparkle")} title={t("common.nav.atelier")} note={a ? montant(a.credits ?? 0, pieces) : undefined} onPress={() => navigation.navigate("Atelier")} testID="profile-atelier" />
            <ListRow dense visual={visuel("eye")} title={t("common.nav.publicCard")} onPress={() => navigation.navigate("PublicCard")} testID="profile-card" last={!offre && !soin.propose} />
            {offre ? <ListRow dense visual={visuel("star")} title="TITAN+" note={plus ? t("profil.plusActif") : undefined} onPress={() => navigation.navigate("TitanPlus")} testID="profile-subscription" last={!soin.propose} /> : null}
            {soin.propose ? <ListRow dense visual={visuel("pansement")} title={t("convalescence.rangee")} note={soin.depuis ? t("convalescence.auRepos") : undefined} onPress={() => setFeuille("blessure")} testID="profile-blessure" last /> : null}
          </View>
        </View>
      </Screen>

      <LocalSheet visible={feuille === "niveau" && level !== undefined} onClose={() => setFeuille(null)} title={level !== undefined ? nomNiveau(level) : ""} tall>
        {level !== undefined ? <Niveau a={a} level={level} logs={logs.active} depuis={p?.created_at} /> : null}
      </LocalSheet>
      <FeuilleBlessure visible={feuille === "blessure"} onClose={() => setFeuille(null)} />
      <FeuilleTitre visible={feuille === "titre"} onClose={() => setFeuille(null)} liste={liste} porte={porte.data?.key ?? null} attente={titres.isLoading} />
      <FeuilleVitrine visible={feuille === "vitrine"} onClose={() => setFeuille(null)} liste={liste} montres={(vitrine.data ?? []).map((x) => x.key)} attente={titres.isLoading} />
    </View>
  );
}

/** Les trois chiffres de l'année : leur valeur, puis leur nom. */
function Chiffres({ an }: { an: ReturnType<typeof annee> }) {
  const large = useWindowDimensions().fontScale > LARGE;
  const chiffres = [
    { id: "seances", valeur: Format.number(an.seances), nom: t("profil.seances", { count: an.seances }) },
    { id: "temps", valeur: an.total ? Format.duration(an.total) : "0 min", nom: t("profil.heures") },
    { id: "semaines", valeur: Format.number(an.actives), nom: t("profil.actives", { count: an.actives }) },
  ];
  return (
    <View style={[styles.chiffres, large && { flexDirection: "column", gap: 8 }]}>
      {chiffres.map((c) => (
        <View key={c.id} style={large ? undefined : { flexShrink: 1 }} accessible accessibilityLabel={`${c.valeur} ${c.nom}`} testID={`year-${c.id}`}>
          <Figure value={c.valeur} />
          <Txt as="secondary">{c.nom}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Le niveau : où j'en suis, le grade qui vient, puis un niveau pour chaque sport. */
function Niveau({ a, level, logs, depuis }: { a?: AdventureSnapshot | null; level: number; logs: Parameters<typeof Regles.mastery>[0]; depuis?: string | null }) {
  const sports = useMemo(() => Regles.mastery(logs), [logs]);
  const suivant = EffortRules.RANKS.find((r) => r.level > level), membre = depuis ? new Date(depuis) : null;
  return (
    <View style={{ gap: layout.section, paddingBottom: 8 }}>
      <View style={{ gap: 8 }}>
        {a ? (
          <>
            <Txt as="row">{t("profil.encoreXp", { xp: Format.number(Math.max(0, a.next_level_xp - a.xp)), n: level + 1 })}</Txt>
            <Progress value={a.xp} max={a.next_level_xp} label={t("profil.vers", { n: level + 1 })} />
            <Txt as="secondary">{t("profil.surXp", { xp: Format.number(a.xp), total: Format.number(a.next_level_xp) })}</Txt>
          </>
        ) : <Txt as="secondary">{t("profil.niveauAttente")}</Txt>}
        <Txt>{suivant ? t("profil.gradeSuivant", { grade: rankName(suivant.level, suivant.name), n: suivant.level }) : t("profil.gradeDernier")}</Txt>
        {membre && Number.isFinite(membre.getTime()) ? <Txt as="secondary">{t("profil.membre", { mois: formatDate(membre, { month: "long", year: "numeric" }) })}</Txt> : null}
      </View>
      <Section first title={t("profil.parSport")}>
        {sports.length ? (
          <View testID="level-sports">
            {sports.map((m, i) => (
              <View key={m.sport} style={[styles.sport, i < sports.length - 1 && styles.trait]} testID={`level-sport-${m.sport}`}>
                <Sport icon={Sports.iconOf(m.sport)} family={m.family} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Txt as="row">{Sports.label(m.sport)}</Txt>
                  <Txt as="secondary">{t("profil.pratique", { duree: Format.duration(m.minutes), semaines: t("common.weeks", { count: m.weeks }) })}</Txt>
                  <Progress value={m.progress} max={1} label={m.next ? t("profil.sportVers", { sport: Sports.label(m.sport), n: m.level + 1 }) : t("profil.sportMax", { sport: Sports.label(m.sport) })} />
                </View>
                <Txt as="row">{t("common.level", { level: m.level })}</Txt>
              </View>
            ))}
          </View>
        ) : <Txt as="secondary">{t("profil.parSportVide")}</Txt>}
      </Section>
      {sports.length ? (
        <Section first title={t("profil.paliers")}>
          <Txt as="secondary">{t("profil.paliersAide")}</Txt>
          <Table head={[t("profil.colonnes.niveau"), t("profil.colonnes.heures"), t("profil.colonnes.semaines")]} rows={Regles.MASTERY.slice(1).map((m) => [String(m.level), `${m.hours} h`, String(m.weeks)])} testID="level-steps" />
        </Section>
      ) : null}
    </View>
  );
}

const refus = (e: unknown) => {
  const m = String((e as { message?: unknown })?.message ?? "");
  return m.includes("RATE_LIMITED") ? t("profil.trop") : m.includes("NOT_EARNED") ? t("profil.pasGagne") : errorMessage(e);
};

/** Porter un titre gagné, ou n'en porter aucun. Le serveur vérifie qu'il est gagné. */
function FeuilleTitre({ visible, onClose, liste, porte, attente }: { visible: boolean; onClose: () => void; liste: Gagne[]; porte: string | null; attente: boolean }) {
  const online = useOnline(), dire = useMessage(), porter = usePorter();
  const choisir = (key: string | null) => {
    onClose();
    if (key === porte || porter.isPending) return;
    if (!online) return dire({ text: t("profil.reseau") });
    porter.mutate(key, { onSuccess: (d) => dire({ text: d?.key ? t("profil.titreMis", { titre: dessiner({ key: d.key, label: d.label }).nom }) : t("profil.titreRetire") }), onError: (e) => dire({ text: refus(e) }) });
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("profil.titres")}>
      <ListRow title={t("profil.sansTitre")} selected={!porte} onPress={() => choisir(null)} testID="title-none" />
      {liste.map((x, i) => { return <ListRow key={x.key} visual={<Insigne cle={dessiner(x).dessin} />} title={x.nom} detail={x.detail || undefined} selected={x.key === porte} onPress={() => choisir(x.key)} last={i === liste.length - 1} testID={`title-${x.key}`} />; })}
      {attente ? <Skeleton rows={1} /> : null}
    </LocalSheet>
  );
}

function FeuilleVitrine({ visible, onClose, liste, montres, attente }: { visible: boolean; onClose: () => void; liste: Gagne[]; montres: string[]; attente: boolean }) {
  const online = useOnline(), dire = useMessage(), montrer = useMontrer();
  const changer = (key: string) => {
    if (!online) return dire({ text: t("profil.reseau") });
    montrer.mutate(montres.includes(key) ? montres.filter((k) => k !== key) : [...montres, key], { onError: (e) => dire({ text: refus(e) }) });
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("profil.vitrine")}>
      <Txt as="secondary">{t("profil.vitrineAide")}</Txt>
      {liste.map((x, i) => {
        const on = montres.includes(x.key);
        return <ListRow key={x.key} visual={<Insigne cle={dessiner(x).dessin} />} title={x.nom} detail={x.detail || undefined} last={i === liste.length - 1} testID={`showcase-row-${x.key}`}
          control={<TitanSwitch value={on} label={x.nom} disabled={montrer.isPending || (!on && montres.length >= VITRINE)} onValueChange={() => changer(x.key)} testID={`showcase-${x.key}`} />} />;
      })}
      {attente ? <Skeleton rows={1} /> : null}
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  outils: { flexDirection: "row" },
  corps: { paddingHorizontal: layout.margin },
  // Le portrait mord sur la carte ; le nom commence sous elle.
  moi: { flexDirection: "row", alignItems: "flex-start", gap: 16, marginTop: -52 },
  nom: { flex: 1, minHeight: 60, paddingTop: 60 },
  bord: { marginHorizontal: -layout.margin, marginTop: 16 },
  // Un grand texte : le nom passe sous le portrait, sur toute la largeur. Il n'est jamais coupé.
  dessous: { flexDirection: "column", alignItems: "flex-start" },
  porte: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 48, alignSelf: "flex-start" },
  niveau: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row },
  annee: { marginTop: 16, gap: 4 },
  chiffres: { flexDirection: "row", flexWrap: "wrap", columnGap: 32, rowGap: 8, marginTop: 12 },
  vitrine: { marginTop: 16, gap: 8 },
  tete: { flexDirection: "row", alignItems: "center" },
  rangees: { marginTop: 12, borderTopWidth: 1, borderTopColor: colors.line2 },
  sport: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 10 },
  trait: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
});
