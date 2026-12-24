/* Les sept jours d'une semaine de programme ou de version (L4) : une rangée par jour, la feuille « Prévoir » pour changer le jour touché. */
import { useState } from "react";
import { View } from "react-native";
import type { PlanDay } from "../../core";
import { Prevision } from "../../core/planning";
import { majuscule } from "../../lib/prevoir";
import { jourDit, nomJour } from "../../lib/programmePhrases";
import { ListRow } from "../../ui/Rows";
import { Signe, VisuelSport } from "./Commun";
import type { Planning } from "./donnees";
import { Prevoir, type DemandePrevoir } from "./Prevoir";

export function SemaineJours({ jours, sport, plan, last = false, onChange }: { jours: PlanDay[]; /** Le sport proposé un jour libre. */ sport: string; plan: Planning; last?: boolean; onChange: (i: number, jour: PlanDay) => void }) {
  const [demande, setDemande] = useState<DemandePrevoir | null>(null);
  const ouvrir = (i: number) => {
    const avant = jours[i] ?? null;
    setDemande({ jour: plan.today, jourDe: {
      titre: majuscule(nomJour(i)), sport, seance: avant ? { sport: avant.sport, ...Prevision.lireMesure(avant), minutes: avant.minutes } : null,
      garder: (s) => onChange(i, s ? { sport: s.sport, ...Prevision.ecrireMesure(s) } : null),
    } });
  };
  return (
    <View>
      {jours.map((d, i) => <ListRow key={i} visual={d ? <VisuelSport sport={d.sport} /> : <Signe icone="plus" />} title={majuscule(nomJour(i))} detail={jourDit(d)} last={last && i === jours.length - 1} onPress={() => ouvrir(i)} testID={`jour-${i}`} />)}
      <Prevoir demande={demande} plan={plan} onClose={() => setDemande(null)} />
    </View>
  );
}
