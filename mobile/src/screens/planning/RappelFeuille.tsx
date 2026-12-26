/* « À quelle heure ? » (R8, point 2) : le rappel d'une séance prévue, proposé après le choix du jour. L'autorisation du téléphone ne se demande
   qu'ici, une fois l'heure choisie ; un refus se dit et la séance reste prévue. */
import { useQueryClient } from "@tanstack/react-query";
import { useOwner } from "../../data/auth";
import { ask } from "../../components/Dialog";
import type { Prevue } from "../../core/planning";
import { t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { PERMISSION_COPY } from "../../lib/permissionCopy";
import { mesureDite, nomPrevue } from "../../lib/prevoir";
import { HEURES, momentsDe, poserRappel, retirerRappel, useRappel, type Moment } from "../../lib/rappelSeance";
import { ensurePermission } from "../../lib/reminders";
import { useMessage } from "../../ui/Message";
import { Choisir } from "./Commun";

export type ARappeler = Pick<Prevue, "id" | "jour" | "sport" | "minutes" | "km" | "note">;

export function RappelFeuille({ seance, onClose }: { seance: ARappeler | null; onClose: () => void }) {
  const owner = useOwner(), garde = useQueryClient(), message = useMessage(), rappel = useRappel(owner);
  const deja = Boolean(seance && rappel?.id === seance.id);
  const poser = async (id: string) => {
    if (!seance) return;
    if (id === "non") { await retirerRappel(garde, owner).catch(() => {}); return message({ text: t("accueil.rappel.retire") }); }
    if (!(await ensurePermission(() => ask(PERMISSION_COPY.notifications.title, PERMISSION_COPY.notifications.message, { confirmLabel: PERMISSION_COPY.notifications.confirmLabel })).catch(() => false))) return message({ text: t("accueil.rappel.refuse") });
    const [heure, minute] = HEURES[id as Moment], titre = [nomPrevue(seance), mesureDite(seance)].filter(Boolean).join(", ");
    try { await poserRappel(garde, owner, { id: seance.id, jour: seance.jour, heure, minute, titre }); message({ text: t("accueil.rappel.pose") }); } catch { message({ text: t("accueil.rappel.refuse") }); }
  };
  // i18n-dynamic: "planning.calendrier."
  const options = [...(seance ? momentsDe(seance.jour) : []).map((m) => ({ id: m as string, libelle: t(`planning.calendrier.${m}` as MessageKey) })), ...(deja ? [{ id: "non", libelle: t("accueil.rappel.aucun") }] : [])];
  return <Choisir visible={Boolean(seance)} titre={t("planning.calendrier.titre")} options={options} onChoisir={(id) => { void poser(id); }} onClose={onClose} testID="rappel" />;
}
