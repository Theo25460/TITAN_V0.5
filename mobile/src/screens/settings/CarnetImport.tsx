/* F21 — Reprendre un carnet. L'écran dit trois choses : l'état du sceau, ce qui va revenir, et la question quand le carnet vient d'un autre
   compte. Un seul bouton. Séances, lot et comptes tiennent derrière « Voir le détail », fermé. Les règles sont celles du site (Migration.bilan). */
import { useNavigation } from "@react-navigation/native";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ProgressBar } from "../../components/Progress";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { Format, Migration, type ImportBatch, type MigrationPlan, type MigrationPreview } from "../../core";
import { useAccords } from "../../data/accords";
import type { CarnetLu } from "../../data/carnet";
import { getLocaleTag, hasMessage, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { space } from "../../theme/tokens";

const raison = (k: string) => { const cle = `settings.history.reason.${k}`; return hasMessage(cle) ? t(cle as MessageKey) : Migration.REASONS[k] ?? k; };
const DAY = 864e5, n = (v: number) => Format.number(v);
const jour = (v: string | number, year = false) => new Date(v).toLocaleDateString(getLocaleTag(), { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) });
type Source = { counts: MigrationPreview["counts"] | ImportBatch["counts"]; reasons: Record<string, number>; created_at?: string };
/** Le jour où tout ce qui attend peut revenir. Un lot relu plus tard ne le sait plus : au plus tard, trente jours après lui. */
const attente = (source: Source, revient?: number | null) => (revient || Date.parse(source.created_at ?? "") + 30 * DAY) + DAY;

// i18n-dynamic: "settings.carnet.avant."
// i18n-dynamic: "settings.carnet.apres."
/** « 10 séances vont revenir. 30 sont déjà dans ton journal. 6 attendent le 20 janvier. » : avant (l'aperçu) ou après (le lot). */
export function phrases(quand: "avant" | "apres", source: Source, revient?: number | null): string {
  const b = Migration.bilan(source), le = attente(source, revient);
  return [
    b.reviennent ? t(`settings.carnet.${quand}.reviennent`, { count: b.reviennent }) : t(`settings.carnet.${quand}.aucune`),
    b.la ? t(`settings.carnet.${quand}.la`, { count: b.la }) : "",
    b.attendent ? (le > Date.now() ? t("settings.carnet.attend", { count: b.attendent, le: jour(le) }) : t("settings.carnet.attendEncore", { count: b.attendent })) : "",
    b.reste ? t("settings.carnet.reste", { count: b.reste }) : "",
  ].filter(Boolean).join(" ");
}

function Detail({ children }: { children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <View style={{ gap: space.s2 }}>
      <Button kind="ghost" small label={t(ouvert ? "settings.carnet.masquer" : "settings.carnet.detail")} onPress={() => setOuvert((v) => !v)} style={{ alignSelf: "flex-start", marginLeft: -space.s3 }} testID="history-carnet-detail" />
      {ouvert ? <View style={{ gap: space.s2 }}>{children}</View> : null}
    </View>
  );
}

// i18n-dynamic: "settings.history.reason."
/** Ce qui reste de côté : la raison d'abord, puis les séances (avant) ou leur nombre (après). */
function Reste({ source, rows }: { source: Source; rows?: MigrationPlan[] }) {
  const reste = Migration.bilan(source).reste, raisons = Object.entries(source.reasons ?? {}).filter(([k, v]) => k !== "recent" && v);
  if (!reste) return null;
  const lesquelles = (k: string, v: number) => {
    const r = rows?.filter((x) => x.reason === k).map((x) => x.row);
    return r ? t("settings.carnet.rangs", { count: r.length, liste: r.slice(0, 20).join(", ") + (r.length > 20 ? "…" : "") }) : raisons.length > 1 ? t("common.sessions", { count: v }) : "";
  };
  return (
    <View style={{ gap: 2 }} testID="history-carnet-groupe-reste">
      <T variant="bodyStrong">{t("settings.history.labelCount", { label: t("settings.carnet.groupe.reste"), count: n(reste) })}</T>
      {raisons.map(([k, v]) => <T key={k} variant="small">{[raison(k), lesquelles(k, v)].filter(Boolean).join("\n")}</T>)}
    </View>
  );
}

function VersJournal() {
  const navigation = useNavigation<{ navigate: (name: "Journal") => void }>();
  return <Button label={t("settings.carnet.journal")} onPress={() => navigation.navigate("Journal")} testID="history-carnet-journal" />;
}

/** Avant d'écrire, et pendant : le lot remplace alors la question. */
export function CarnetApercu({ nom, carnet, preview, sante, sports, fuseau, ligne, mienne, onMienne, batch, paused, busy, online, onRun, onChange }: {
  nom: string; carnet: CarnetLu; preview: MigrationPreview; sante: boolean; sports: ReactNode; fuseau: ReactNode; ligne: (r: MigrationPlan) => string;
  mienne: boolean; onMienne: (v: boolean) => void; batch: ImportBatch | null; paused: "" | "limited" | "busy"; busy: boolean; online: boolean; onRun: () => void; onChange: () => void;
}) {
  const { healthRight } = useAccords();
  const b = Migration.bilan(preview), { rows } = preview;
  const groupes = [
    ["reviennent", rows.filter((r) => r.plan === "add")],
    ["la", rows.filter((r) => r.plan === "link" || r.plan === "review")],
    ["attendent", rows.filter((r) => r.plan === "skip" && r.reason === "recent")],
  ] as const;
  // i18n-dynamic: "settings.carnet.groupe."
  return (
    <Card style={{ gap: space.s3 }} testID="history-summary">
      <View style={{ gap: space.s2 }} testID={`history-carnet-${carnet.etat}`}>
        <T variant="bodyStrong">{t(`settings.carnet.etat.${carnet.etat}` as MessageKey, { le: carnet.le ? jour(carnet.le, true) : "" })}</T>
        <T accessibilityLiveRegion="polite" testID="history-carnet-bilan">{phrases("avant", preview, preview.revient)}</T>
        {b.reviennent ? <T variant="small" tone="muted">{t("settings.carnet.gain")}</T> : null}
        {b.attendent ? <T variant="small" tone="muted" testID="history-carnet-wait">{t("settings.carnet.attendPourquoi")}</T> : null}
        {b.attendent && carnet.sansMarque ? <T variant="small" tone="muted" testID="history-carnet-nomark">{t("settings.carnet.sansMarque")}</T> : null}
        {b.reviennent && carnet.sante && !sante ? <T variant="small" tone="muted" testID="history-carnet-health">{t(healthRight === "no" ? "settings.carnet.santeQuinze" : "settings.carnet.santeReste")}</T> : null}
      </View>
      {batch ? null : sports}
      <Detail>
        <Reste source={preview} rows={rows} />
        <T variant="small" tone="muted">{nom}</T>
        {fuseau}
        {groupes.map(([k, list]) => (list.length ? (
          <View key={k} style={{ gap: 2 }} testID={`history-carnet-groupe-${k}`}>
            <T variant="bodyStrong">{t("settings.history.labelCount", { label: t(`settings.carnet.groupe.${k}`), count: n(list.length) })}</T>
            {list.slice(0, 20).map((r) => <T key={r.row} variant="small" tone="muted">{ligne(r)}</T>)}
            {list.length > 20 ? <T variant="small" tone="muted">{t("settings.history.more", { count: list.length - 20 })}</T> : null}
          </View>
        ) : null))}
        <T variant="small" tone="muted" testID="history-carnet-kept">{`${t(carnet.rendre ? "settings.carnet.repris" : "settings.carnet.reprisSimple")}\n${t(carnet.rendre ? "settings.carnet.laisse" : "settings.carnet.laisseSimple")}`}</T>
      </Detail>
      {batch ? (
        <View style={{ gap: space.s2 }}>
          <ProgressBar value={batch.done_rows / Math.max(1, batch.total_rows)} accessibilityLabel={t("settings.history.progressLabel")} />
          <T variant="small" testID="history-progress">{t("settings.carnet.avance", { count: batch.done_rows, total: n(batch.total_rows) })}</T>
          {paused === "limited" ? <T variant="small" tone="warn" testID="history-paused">{t("settings.carnet.limite", { max: n(carnet.rendre ? 5000 : 300) })}</T> : null}
          {paused === "busy" ? <T variant="small" tone="warn">{t("settings.history.pausedBusy")}</T> : null}
        </View>
      ) : b.reviennent && carnet.ailleurs ? (
        <View>
          <T variant="small">{t("settings.carnet.ailleurs")}</T>
          <View style={{ marginHorizontal: -space.s4 }}><ToggleRow label={t("settings.carnet.confirmer")} value={mienne} onChange={onMienne} disabled={busy} last testID="history-carnet-mine" /></View>
        </View>
      ) : null}
      {batch || b.reviennent ? <Button label={batch?.done_rows ? t("settings.history.resume") : t("settings.carnet.reprendre", { count: b.reviennent })} loading={busy} disabled={!online || (carnet.ailleurs && !mienne)} onPress={onRun} testID="history-run" /> : <VersJournal />}
      <Button kind="secondary" label={t("settings.carnet.changer")} onPress={onChange} disabled={busy} testID="history-carnet-change" />
    </Card>
  );
}

/** Une fois les séances entrées. Le lot, ses filtres et son retrait restent dans le détail. */
export function CarnetRapport({ report, revient, children, retour }: { report: ImportBatch; revient?: number | null; children: ReactNode; retour: ReactNode }) {
  const pret = attente(report, revient) <= Date.now();
  return (
    <Card style={{ gap: space.s3 }} testID="history-report">
      <T accessibilityLiveRegion="polite" testID="history-carnet-final">{report.status === "withdrawn" ? t("settings.carnet.retire") : phrases("apres", report, revient)}</T>
      {report.status === "open" ? <T variant="small" tone="muted">{t("settings.carnet.reouvrir")}</T> : report.status === "done" && report.reasons?.recent ? <T variant="small" tone="muted">{t(pret ? "settings.carnet.attendPret" : "settings.carnet.attendPourquoi")}</T> : null}
      <Detail>
        {report.status === "withdrawn" ? null : <Reste source={report} />}
        {children}
      </Detail>
      <VersJournal />
      {retour}
    </Card>
  );
}
