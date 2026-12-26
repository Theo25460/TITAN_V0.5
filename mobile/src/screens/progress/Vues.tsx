/* Mes vues : un réglage de Comparer ou de Bilan, gardé sous un nom, jamais un résultat. Dix au plus, avec TITAN+ ; sans TITAN+, elles se lisent
   et se suppriment encore. Une seule feuille : la liste, puis ce qui se fait d'une vue. */
import { randomUUID } from "expo-crypto";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Nommer } from "../../components/Nommer";
import { VuesGardees, type Demande, type Vue, type Vues } from "../../core/analyses";
import { useEcrireVue, type SuiteVue } from "../../data/analyses";
import { t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { minuscule, nomSport } from "../../lib/progresPhrases";
import { Button, IconButton } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

// i18n-dynamic: "analyses.bilans."
export const nomBilan = (o: { period: string; offset: number }) => t(`analyses.bilans.${o.period}:${o.offset}` as MessageKey);
/** « 4 semaines, course », « Le mois dernier » : le nom d'un réglage. */
export const decrire = (d: Demande) => (d.kind === "report" ? nomBilan(d.options) : t("vuesGardees.decrire", { n: d.options.weeks, sport: minuscule(nomSport(d.options.sport)) }));
const PHRASES: Record<Exclude<SuiteVue, "fait">, MessageKey> = {
  pris: "vuesGardees.pris", limite: "vuesGardees.limite", ailleurs: "vuesGardees.ailleurs", plus: "vuesGardees.plus", horsLigne: "vuesGardees.horsLigne", erreur: "vuesGardees.erreur", perdu: "vuesGardees.perdu",
};
const phraseDe = (suite: Exclude<SuiteVue, "fait">) => t(PHRASES[suite]);

/** Garder le réglage ouvert. La même demande repart après une réponse perdue : la vue n'est jamais écrite deux fois. */
export function GarderVue({ demande, onClose }: { demande: Demande | null; onClose: () => void }) {
  const ecrire = useEcrireVue(), dire = useMessage(), cle = useRef({ demande, id: "" });
  if (cle.current.demande !== demande || !cle.current.id) cle.current = { demande, id: randomUUID() };
  const envoyer = async (saisi: string) => {
    const nom = VuesGardees.name(saisi);
    if (!nom) return t("vuesGardees.nomErreur");
    const suite = await ecrire.mutateAsync({ p_action: "save", p_id: cle.current.id, p_expected_revision: 0, p_name: nom, p_kind: demande!.kind, p_options: demande!.options });
    if (suite !== "fait") return phraseDe(suite);
    onClose();
    dire({ text: t("vuesGardees.gardee") });
  };
  return (
    <LocalSheet visible={!!demande} onClose={onClose} title={t("vuesGardees.garder")}>
      {demande ? <Nommer label={t("vuesGardees.nom")} bouton={t("vuesGardees.garderCourt")} depart={decrire(demande)} max={80} envoyer={envoyer} testID="vue-nom" /> : null}
    </LocalSheet>
  );
}

type Geste = { vue: Vue; quoi: "options" | "renommer" | "supprimer" };
export function MesVues({ vues, visible, onClose, onOuvrir }: { vues: Vues; visible: boolean; onClose: () => void; onOuvrir: (d: Demande) => void }) {
  const ecrire = useEcrireVue(), dire = useMessage();
  const [geste, setGeste] = useState<Geste | null>(null);
  const [refus, setRefus] = useState("");
  const liste = () => { setGeste(null); setRefus(""); };
  const fermer = () => { liste(); onClose(); };
  const g = geste && vues.views.some((v) => v.id === geste.vue.id) ? geste : null;
  const renommer = async (v: Vue, saisi: string) => {
    const nom = VuesGardees.name(saisi);
    if (!nom) return t("vuesGardees.nomErreur");
    const suite = await ecrire.mutateAsync({ p_action: "save", p_id: v.id, p_expected_revision: v.revision, p_name: nom, p_kind: v.kind, p_options: v.options });
    if (suite !== "fait" && suite !== "ailleurs") return phraseDe(suite);
    liste();
    dire({ text: t(suite === "fait" ? "vuesGardees.renommee" : "vuesGardees.ailleurs") });
  };
  const supprimer = async (v: Vue) => {
    const suite = await ecrire.mutateAsync({ p_action: "delete", p_id: v.id, p_expected_revision: v.revision });
    if (suite === "horsLigne" || suite === "erreur" || suite === "perdu") { setRefus(t(suite === "horsLigne" ? "vuesGardees.horsLigne" : "vuesGardees.erreur")); return; }
    liste();
    dire({ text: t(suite === "fait" ? "vuesGardees.supprimee" : "vuesGardees.ailleurs") });
  };
  const titre = !g ? t("vuesGardees.titre") : g.quoi === "supprimer" ? t("vuesGardees.supprimerTitre", { nom: g.vue.name }) : g.quoi === "renommer" ? t("vuesGardees.renommer") : g.vue.name;
  return (
    <LocalSheet visible={visible} onClose={fermer} title={titre} tall={!g && vues.views.length > 6}>
      {!g ? (
        <View testID="vues-liste">
          {vues.available || !vues.views.length ? null : <Txt as="secondary" testID="vues-conservees">{t("vuesGardees.conservees")}</Txt>}
          {vues.views.length ? null : <Txt>{t("vuesGardees.vide")}</Txt>}
          {vues.views.map((v, k) => {
            const detail = decrire(v);
            return (
              <View key={v.id} style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1 }}><ListRow title={v.name} detail={detail === v.name ? undefined : detail} chevron={false} onPress={vues.available ? () => { fermer(); onOuvrir({ kind: v.kind, options: v.options } as Demande); } : undefined} last={k === vues.views.length - 1} testID={`vue-${v.id}`} /></View>
                <IconButton icon="more" label={t("vuesGardees.options", { nom: v.name })} onPress={() => setGeste({ vue: v, quoi: "options" })} testID={`vue-options-${v.id}`} />
              </View>
            );
          })}
        </View>
      ) : g.quoi === "options" ? (
        <View>
          {vues.available ? <ListRow title={t("vuesGardees.renommer")} onPress={() => setGeste({ ...g, quoi: "renommer" })} testID="vue-renommer" /> : null}
          <ListRow title={t("vuesGardees.supprimer")} danger chevron={false} onPress={() => setGeste({ ...g, quoi: "supprimer" })} last testID="vue-supprimer" />
        </View>
      ) : g.quoi === "renommer" ? (
        <Nommer label={t("vuesGardees.nom")} bouton={t("vuesGardees.enregistrer")} depart={g.vue.name} max={80} envoyer={(nom) => renommer(g.vue, nom)} testID="vue-nom" />
      ) : (
        <View style={{ gap: 12 }}>
          {refus ? <Txt as="secondary" tone="error" accessibilityRole="alert">{refus}</Txt> : null}
          <Button kind="danger" label={t("vuesGardees.supprimerOui")} loading={ecrire.isPending} onPress={() => supprimer(g.vue)} testID="vue-supprimer-oui" />
          <Button kind="text" label={t("common.cancel")} onPress={liste} />
        </View>
      )}
    </LocalSheet>
  );
}
