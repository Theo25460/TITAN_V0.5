/* Changer d'offre (N10), sur une feuille avant celle du magasin : ce qui change pour les sportifs suivis, quand, et à quel prix. Rien n'est
   changé ici ; fermer la feuille suffit pour rester. Les nombres viennent de la matrice (js/core/offres.js), le prix du magasin. */
import { View } from "react-native";
import { Offres, type OffreId } from "../../core/offres";
import { useServerFlags } from "../../data/flags";
import { t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

export type AChanger = { de: OffreId; vers: OffreId; nom: string; prix: string; suivis: number | null; onPress: () => void };

// i18n-dynamic: "settings.plus.change."
const T = (cle: string, v?: Record<string, string | number>) => t(`settings.plus.change.${cle}` as MessageKey, v);

/** Ce que deviennent les suivis. Le serveur garde les plus anciens : private.titan_coach_link_active. */
function suivi(c: NonNullable<ReturnType<typeof Offres.changement>>) {
  if (c.sens === "monte") return null;
  if (c.enPause === null) return c.avant ? T(c.apres ? "pauseAuDela" : "pauseTous", { n: c.apres }) : null;
  if (!c.suivis) return null;
  if (!c.enPause) return T("aucunePause");
  return c.apres ? t("settings.plus.change.pause", { count: c.enPause }) : T("pauseTous");
}

export function Changement({ a, magasin, onClose }: { a: AChanger | null; magasin: "play" | "apple"; onClose: () => void }) {
  return <LocalSheet visible={!!a} onClose={onClose} title={a ? t("settings.plus.switchTo", { plan: a.nom }) : ""}>{a ? <Contenu a={a} magasin={magasin} onClose={onClose} /> : null}</LocalSheet>;
}
function Contenu({ a, magasin, onClose }: { a: AChanger; magasin: "play" | "apple"; onClose: () => void }) {
  const ouvert = useServerFlags(), c = Offres.changement(a.de, a.vers, a.suivis);
  if (!c) return null;
  const devient = suivi(c), ajoute = Offres.lignes("ajoute", ouvert).filter((l) => l.drapeau && Boolean(l.acces[a.de]) !== Boolean(l.acces[a.vers]));
  return (
    <View style={{ gap: layout.section - 8, paddingBottom: 8 }} testID="plus-changement">
      <View style={{ gap: 6 }}>
        <Txt as="row">{T("sportifs")}</Txt>
        <View accessible accessibilityLabel={T("lu", { avant: c.avant, apres: c.apres })} style={{ flexDirection: "row", alignItems: "flex-end", gap: 24 }}>
          {([["avant", c.avant], ["apres", c.apres]] as const).map(([cle, n]) => (
            <View key={cle} style={{ gap: 2 }}>
              <Txt as="figureMid" color={cle === "avant" ? colors.tx2 : colors.tx} testID={`change-${cle}`}>{String(n)}</Txt>
              <Txt as="legend">{T(cle)}</Txt>
            </View>
          ))}
        </View>
        {devient ? <Txt as="secondary" testID="change-suivis">{devient}</Txt> : null}
      </View>
      {ajoute.length ? <View style={{ gap: 6 }}>{ajoute.map((l) => <Txt key={l.id} as="secondary" testID={`change-${l.id}`}>{T(l.acces[a.vers] ? `plus_${l.id}` : `moins_${l.id}`)}</Txt>)}</View> : null}
      <View style={{ gap: 6 }}>
        <Txt as="row" testID="change-prix">{a.prix}</Txt>
        <Txt as="secondary" testID="change-quand">{T(`${magasin}_${c.sens}`)}</Txt>
      </View>
      {/* La feuille se ferme avant que le magasin ouvre la sienne. */}
      <Button label={T(magasin)} onPress={() => { onClose(); void sheetsClosed().then(a.onPress); }} testID="change-continuer" />
    </View>
  );
}
