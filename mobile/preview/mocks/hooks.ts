/* Preview only: the real hooks module, with every server read answered from fixtures and every write a no-op. */
import * as actual from "../../src/data/hooks";
import { Progress } from "../../src/core";
import { adventure, archived, atelier, goals, logs, profile, social } from "../fixtures";
import { etape } from "../aventure";
import { COMMUNE } from "../commune";
import { CRETE, journalCrete, objectifCrete } from "../crete";
import { seancesLabo } from "../labo";
import { LABO } from "../laboServeur";
import { planning } from "../planning";
import { JOURNAL, previewState } from "../state";

export * from "../../src/data/hooks";

const { empty, loading, fresh } = previewState;
const noop = () => {};
const q = <T,>(data: T) => ({ data: loading ? undefined : data, isLoading: loading, isRefetching: false, isError: false, error: null, refetch: noop, isSuccess: !loading, isFetchedAfterMount: !loading, isFetching: false });
const mutation = () => ({ mutate: noop, mutateAsync: async () => ({}), isPending: false, reset: noop });

const list = empty || loading ? [] : CRETE ? journalCrete() : LABO ? seancesLabo : logs;
const emptyProfile = { ...profile, level: 1, xp: 0, credits: 0, game_state: { user: { onboardedAt: fresh ? undefined : (profile.game_state?.user as { onboardedAt?: string } | undefined)?.onboardedAt, weeklyGoalSessions: 3, favoriteSports: [] }, meta: {} } };

export const useProfile = () => q(empty ? emptyProfile : profile);
/** #QG?prevu=1 : un footing prévu aujourd'hui et une sortie longue dans deux jours, par-dessus les préférences des fixtures. */
const jourDans = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][d.getDay()]!; };
const prevu = { schedule: { [jourDans(0)]: { sport: "running", minutes: 45, note: "Footing" }, [jourDans(2)]: { sport: "trail", minutes: 120, note: "Sortie longue" } } };
/** Les écrans du planning lisent un planning complet : un programme en cours, deux versions à comparer. */
const PLANNING = ["Plan", "Programmes", "ProgrammeNouveau", "Programme", "Comparaison"];
const suivi = !empty && PLANNING.includes(previewState.route) ? { schedule: planning() } : null;
export const usePrefs = () => ({ ...actual.prefsOf(empty ? emptyProfile : profile), ...(previewState.params.prevu ? prevu : null), ...suivi });
export const useLogs = () => ({ ...q(list), logs: list, active: Progress.activeLogs(list), archived: empty || list.length === 1 ? [] : archived, pending: [], confirmed: list, coverage: JOURNAL ? { complete: JOURNAL === "entier" } : previewState.route === "SessionResult" ? { complete: true } : undefined, ...(JOURNAL === "panne" ? { isError: true } : null) });
export const useGoals = () => q(empty ? [] : CRETE ? [objectifCrete()] : goals);
export const useAdventure = () =>
  q(empty ? { ...adventure, level: 1, xp: 0, next_level_xp: 500, credits: 0, campaigns: adventure.campaigns.map((c) => ({ ...c, chapter: 0 })), rewards: [] } : etape(adventure));
export const useAtelier = () => q(atelier);
/** #Community?cordee=quatre : les relations viennent du serveur simulé de la Cordée. */
export const useSocial = COMMUNE ? actual.useSocial : () => q(empty ? { ...social, friends: [], requests_in: [], requests_out: [], moments: [], challenges: [], expedition: null, guild: null } : social);
export const useCardSettings = () => q({ enabled: true, slug: "camille-7k2", show: { name: true, level: true, totals: false, sports: true, titles: true } });
export const useSavePrefs = mutation;
export const useSaveGoal = mutation;
/** A session « saved » in the preview opens the result of the fixtures. */
export const useRecordSession = () => ({ ...mutation(), mutateAsync: async () => ({ details: { client_event_id: "record" } }) });
export const useUpdateSession = mutation;
export const useAdventureAction = mutation;
