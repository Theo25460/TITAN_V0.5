/* La Carte publique (L7 : PRF-11), la même que js/app/carte-publique.js sur le site : ce que les autres verraient, puis les interrupteurs, sur le
   même écran. Éteinte par défaut ; chaque ligne se choisit ; le lien se remplace. */
import { useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Share, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { useNomAvant } from "../../components/ChoisirNom";
import { Alert } from "../../components/Dialog";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { TitanSwitch } from "../../components/Toggle";
import { EffortRules, Format, Progress as Regles, Sports, Training } from "../../core";
import { saveCard, type CardSettings } from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useAdventure, useCardSettings, useLogs, useProfile } from "../../data/hooks";
import { usePorte, useVitrine } from "../../data/profil";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { rankName } from "../../lib/adventureAccess";
import { SITE_URL } from "../../lib/config";
import { errorMessage } from "../../lib/errors";
import { dessiner } from "../../lib/insignes";
import { useOnline } from "../../lib/network";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { Lac } from "../../ui/Lac";
import { ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, Txt } from "../../ui/Txt";
import { Trio } from "./Vitrine";

/** The server's field ids (never translated). */
const BLOCS = ["name", "level", "totals", "sports", "titles"] as const;
// i18n-dynamic: "profil.publique.montrer."
const nomBloc = (k: string) => t(`profil.publique.montrer.${k}` as MessageKey);

export function PublicCardScreen() {
  useLocale();
  const navigation = useNavigation();
  const owner = useOwner();
  const qc = useQueryClient();
  const q = useCardSettings();
  const dire = useMessage();
  const online = useOnline();
  const [envoi, setEnvoi] = useState(false);
  const [partage, setPartage] = useState(false);
  const nommer = useNomAvant(owner);
  const qui = useRef(owner);
  qui.current = owner;
  useEffect(() => { setEnvoi(false); setPartage(false); }, [owner]);
  const c = q.data, lien = c?.enabled && c.slug ? `${SITE_URL}/u/${c.slug}` : null;

  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => (lien ? <IconButton icon="share" label={t("profil.publique.partager")} onPress={() => setPartage(true)} testID="card-share" /> : null) });
  }, [navigation, lien]);

  async function changer(enabled: boolean, show: Record<string, boolean>, nouveau = false) {
    if (envoi) return;
    if (!online) return dire({ text: t("profil.reseau") });
    const pour = owner;
    // A public profile shows my name: a name nobody chose is asked for first (ENT-02).
    if (enabled && !c?.enabled && (!(await nommer()) || qui.current !== pour)) return;
    setEnvoi(true);
    try {
      const suite = await saveCard(pour, enabled, show, nouveau);
      qc.setQueryData<CardSettings>(keys.card(pour), suite);
      if (qui.current !== pour) return;
      if (nouveau) dire({ text: t("profil.publique.nouveauFait") });
      else if (c && c.enabled !== enabled) dire({ text: t(enabled ? "profil.publique.activee" : "profil.publique.desactivee") });
    } catch (e) {
      if (qui.current === pour) dire({ text: errorMessage(e) });
    } finally {
      if (qui.current === pour) setEnvoi(false);
    }
  }
  const nouveauLien = () => {
    setPartage(false);
    Alert.alert(t("profil.publique.nouveauTitre"), t("profil.publique.nouveauPhrase"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("profil.publique.nouveauOui"), onPress: () => (c && qui.current === owner ? changer(true, c.show, true) : undefined) }]);
  };

  if (!c) return <Screen>{q.isLoading ? <Skeleton rows={5} /> : <ErrorState error={q.error} onRetry={() => void q.refetch()} />}</Screen>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <Apercu c={c} />
        <View>
          <ListRow title={t("profil.publique.activer")} detail={t("profil.publique.activerAide")} last={!c.enabled}
            control={<TitanSwitch value={c.enabled} label={t("profil.publique.activer")} hint={t("profil.publique.activerAide")} disabled={envoi} onValueChange={(v) => void changer(v, c.show)} testID="card-enabled" />} />
          {c.enabled ? BLOCS.map((k, i) => (
            <ListRow key={k} title={nomBloc(k)} last={i === BLOCS.length - 1}
              control={<TitanSwitch value={c.show[k] !== false} label={nomBloc(k)} disabled={envoi} onValueChange={(v) => void changer(true, { ...c.show, [k]: v })} testID={`card-show-${k}`} />} />
          )) : null}
        </View>
        <Txt as="secondary">{t("profil.publique.prive")}</Txt>
      </Screen>
      <LocalSheet visible={partage && !!lien} onClose={() => setPartage(false)} title={t("profil.publique.partager")}
        footer={<View style={{ gap: 8 }}>
          <Button icon="share" label={t("profil.publique.envoyer")} onPress={() => { Share.share({ message: t("profil.publique.message", { url: lien ?? "" }) }).catch(() => {}); }} testID="card-send" />
          <Button kind="text" label={t("profil.publique.nouveau")} onPress={nouveauLien} disabled={envoi} testID="card-new-link" />
        </View>}>
        <Txt selectable testID="card-link">{lien}</Txt>
      </LocalSheet>
    </View>
  );
}

/** Ce que les autres verraient, avec les mêmes règles que le serveur : six sports au plus, du plus pratiqué au moins pratiqué. */
function Apercu({ c }: { c: CardSettings }) {
  const owner = useOwner(), profile = useProfile().data, adventure = useAdventure().data, { active } = useLogs();
  const porte = usePorte().data, vitrine = useVitrine().data;
  const montre = (k: (typeof BLOCS)[number]) => c.show[k] !== false;
  const sports = useMemo(() => Regles.mastery(active).slice().sort((x, y) => y.minutes - x.minutes), [active]);
  const semaines = useMemo(() => new Set(Regles.activeLogs(active).map((l) => Format.dateKey(Format.weekStart(Training.at(l))))).size, [active]);
  const level = adventure?.level ?? profile?.level, rang = level === undefined ? null : EffortRules.rank(level);
  const titre = montre("titles") && porte?.key ? dessiner({ key: porte.key, label: porte.label }).nom : "";
  const minutes = sports.reduce((n, s) => n + s.minutes, 0), [heures = "0", unite = ""] = Format.hours(minutes).split(/\s/);
  const totaux = [
    { id: "seances", valeur: Format.number(active.length), nom: t("profil.seances", { count: active.length }) },
    { id: "temps", valeur: heures, nom: t("profil.heures", { unite }) },
    { id: "semaines", valeur: Format.number(semaines), nom: t("profil.actives", { count: semaines }) },
  ];
  return (
    <View style={[styles.carte, !c.enabled && { opacity: 0.5 }]} accessibilityLabel={t("profil.publique.apercu")} testID="card-preview">
      <View style={styles.couverture}><Lac height={150} rounded={false} /></View>
      <View style={styles.moi}>
        <Avatar id={adventure?.avatar} person={c.slug ?? owner} frame={String((profile?.appearance as Record<string, unknown> | undefined)?.frame ?? "")} size={72} />
        <View style={{ flex: 1 }}>
          <Txt as="section" testID="card-name">{(montre("name") && profile?.username) || t("profil.publique.anonyme")}</Txt>
          {titre ? <Txt as="secondary" testID="card-title">{titre}</Txt> : null}
          {montre("level") && rang && level !== undefined ? <Txt as="label" testID="card-level">{t("profil.niveau", { n: level, grade: rankName(rang.level, rang.name) })}</Txt> : null}
        </View>
      </View>
      {montre("totals") ? (
        <View style={styles.totaux} testID="card-totals">
          {totaux.map((x) => <View key={x.id} style={{ flexShrink: 1 }} accessible accessibilityLabel={`${x.valeur} ${x.nom}`}><Figure value={x.valeur} /><Txt as="secondary">{x.nom}</Txt></View>)}
        </View>
      ) : null}
      {montre("sports") && sports.length ? (
        <View style={styles.sports} accessible accessibilityLabel={sports.slice(0, 6).map((s) => `${Sports.label(s.sport)}, ${t("common.level", { level: s.level })}`).join(". ")} testID="card-sports">
          {sports.slice(0, 6).map((s) => <Sport key={s.sport} icon={Sports.iconOf(s.sport)} family={s.family} />)}
        </View>
      ) : null}
      {montre("titles") && vitrine?.length ? <Trio insignes={vitrine} /> : null}
    </View>
  );
}

const styles = feuille(() => ({
  carte: { gap: 16, padding: 16, borderRadius: radius.r3, backgroundColor: colors.bg2, overflow: "hidden" },
  couverture: { margin: -16, marginBottom: 0 },
  moi: { flexDirection: "row", alignItems: "center", gap: 16 },
  totaux: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  sports: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
}));
