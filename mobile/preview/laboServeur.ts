/* Aperçu seulement : ce que le faux serveur répond au laboratoire. À part de labo.ts, qui charge le compte : le compte charge ce serveur. */
import { previewState } from "./state";

export const LABO = previewState.route === "Laboratoire" || previewState.params.labo === "1";
/** Une nuit notée par semaine, d'autant meilleure que la semaine a été légère : de quoi voir « Sommeil et ressenti ». Rien d'autre n'est servi. */
export function reponseLabo(nom: string) {
  if (nom !== "titan_lab_state_v1") return null;
  const points = Array.from({ length: 20 }, (_, k) => {
    const lundi = new Date(); lundi.setHours(12, 0, 0, 0); lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7) - 7 * (k + 1));
    return { week: lundi.toISOString().slice(0, 10), sleep: 2 + ((k * 7) % 4) };
  });
  return { layout: null, revision: 0, points };
}
