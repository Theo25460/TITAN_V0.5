/* F25 — what a session brings back, for the result screen: one line always, and its big scene, which the screen shows or not (core/web/grande-scene.js:
   one at most). The same choice as js/app/trouvailles.js. A session imported from the past brings its finds to the notebook, never a scene. */
import { useMemo, type ComponentType } from "react";
import { Icon } from "../../components/Icon";
import { Compagnon, Trouvailles } from "../../core/trouvailles";
import type { TrainingLog } from "../../core/types";
import { useTrouvailles } from "../../data/trouvailles";
import { t } from "../../i18n";
import { ditTrouvaille as dit } from "../../i18n/trouvailles";
import { colors } from "../../theme/tokens";
import { ListRow } from "../../ui/Rows";
import { nomDe, phraseDe, rangement, suiteDe } from "./dire";
import { Vignette } from "./Images";
import { SceneTrouvaille, type Rapporte } from "./SceneTrouvaille";

export type MomentTrouvaille = { m: Rapporte; Scene: ComponentType<{ onContinue: () => void; onClose: () => void }>; /** Called once, when the scene opens. */ vu: () => void };
/** `log`: null until the server has confirmed the session. The caller keeps the first answer: what is noted as seen no longer changes it. */
export function useMomentTrouvaille(log: TrainingLog | null, logs: TrainingLog[]): MomentTrouvaille | null {
  const vue = useTrouvailles();
  return useMemo(() => {
    if (!vue || !log) return null;
    const { options: o, montrer } = vue, s = Trouvailles.scene(log, logs, o.carnet), n = Compagnon.nouveau(log, logs, o.compagnon);
    if (!s && !n) return null;
    const carnet = s?.etat ?? Trouvailles.etat(logs, o.carnet), compagnon = n?.etat ?? Compagnon.etat(logs, o.compagnon), etat = { carnet, compagnon, decor: vue.decorDe(carnet) };
    const venu = n?.venus[0], c = !n ? null : venu ? { ...compagnon, qui: venu, geste: "assis" as const } : { ...compagnon, qui: "renard" as const, geste: n.age ? "assis" as const : n.gestes.at(-1)! };
    const premier = n?.age === Compagnon.AGES[0]!.id, titre = venu ? dit("compagnon.venu", { qui: dit(`une.${venu}`) }) : premier ? dit("compagnon.premier") : n?.age ? dit("compagnon.grandi", { qui: dit("qui.renard") }) : dit("compagnon.appris");
    const m: Rapporte = { trouvailles: s?.trouvailles ?? [], complete: !!s?.page, etat, gagne: c && n ? { titre, detail: n.age && !venu && !premier ? dit(`age.${n.age}`) : phraseDe(c), c, grand: !!n.age || !!venu } : null };
    return { m, vu: () => montrer(etat), Scene: (props) => <SceneTrouvaille m={m} {...props} /> };
  }, [vue, log, logs]);
}

export function LigneTrouvaille({ moment: { m } }: { moment: MomentTrouvaille }) {
  const [id] = m.trouvailles;
  return id ? <ListRow visual={<Vignette id={id} />} visualWidth={56} title={nomDe(id)} detail={m.complete ? t("trouvailles.complete") : rangement(m.etat.carnet, id)} last testID="result-trouvaille" />
    : <ListRow visual={<Icon name="heart" size={24} color={colors.tx} />} title={m.gagne!.titre} detail={suiteDe(m.etat.compagnon) || undefined} last testID="result-compagnon" />;
}
