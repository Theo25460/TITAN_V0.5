/* Une lecture qui n'a rien donné : refusée par le serveur, ou en attente du réseau sans copie sur ce téléphone (TanStack Query la met alors
   en pause, sans erreur). Ce n'est ni une attente, le squelette n'aurait pas de fin, ni une liste vide, l'écran parlerait à un débutant. */
import { ErrorState } from "../components/States";
import { Skeleton } from "./Skeleton";

type Lecture = { data: unknown; error: unknown; fetchStatus: string; refetch: () => unknown };
export const enPanne = (q: Lecture): boolean => q.data === undefined && (Boolean(q.error) || q.fetchStatus === "paused");

const SANS_RESEAU = new Error("Network request failed");
export const Panne = ({ q, phrase }: { q: Lecture; phrase: string }) => <ErrorState title={phrase} error={q.error ?? SANS_RESEAU} onRetry={() => void q.refetch()} />;
/** Tant que rien n'est lu : des rangées grises, puis, si la lecture s'arrête là, sa phrase et « Réessayer ». */
export const Attente = ({ q, phrase, rows }: { q: Lecture; phrase: string; rows: number }) => (enPanne(q) ? <Panne q={q} phrase={phrase} /> : <Skeleton rows={rows} />);
