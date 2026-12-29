/* Une réponse de Statistiques : sa phrase, sa courbe, et le bouton qui ouvre ses valeurs en tableau (PRO-13, PRO-14, ACS-02). */
import { View } from "react-native";
import type { Faits, Reponse as Donnees } from "../../core/reponses";
import { Sports } from "../../core";
import { t } from "../../i18n";
import { ecrireValeur, libelles, moyenneDite, nomsCourts, phrase, reperes, reperesSemaines, sansUnite, tableau, traits, type LigneDeTableau } from "../../lib/progresPhrases";
import { IconButton } from "../../ui/Button";
import { shortSport } from "../../lib/repeat";
import { R } from "../../lib/repereNoms";
import { Bars, Heading, LineChart, Outcomes, Parts, Programme, Ridge } from "../../ui/Charts";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";

export function Reponse({ r, f, onValeurs }: { r: Donnees; f: Faits; onValeurs: () => void }) {
  const { titre, detail } = phrase(r, f);
  // Ce qui manque pour comparer (F6) : une phrase, sans valeurs à ouvrir.
  if (r.forme === "mot") return <Heading sentence={titre} detail={detail || undefined} />;
  const commun = { sentence: titre, detail: detail || undefined, action: <IconButton icon="chevron" label={t("progres.valeurs", { phrase: titre })} onPress={onValeurs} testID={`valeurs-${r.id}`} /> };
  const famille = f.famille ?? undefined;
  if (r.forme === "barres") return <Bars {...commun} values={r.valeurs} labels={libelles(f)} marks={reperes(f)} average={r.moyenne ?? undefined} family={famille} format={(v) => ecrireValeur(r.mesure, v)} />;
  if (r.forme === "crete") {
    // La moyenne des périodes finies : celle qui commence ne la tire pas vers le bas.
    const finies = r.valeurs.slice(0, -1).slice(r.valeurs.findIndex((v) => v > 0)), moyenne = finies.length > 1 ? Math.round(finies.reduce((a, b) => a + b, 0) / finies.length) : 0;
    return <Ridge {...commun} detail={moyenne ? moyenneDite(moyenne) : commun.detail} minutes={r.valeurs} labels={libelles(f)} marks={reperes(f)} average={moyenne} />;
  }
  // Les mêmes noms que dans la phrase ; le tableau de la feuille garde les noms entiers.
  const courts = nomsCourts((r.forme === "parts" ? r.parts : r.forme === "programme" ? r.lignes : []).map((x) => x.sport));
  if (r.forme === "parts") return <Parts {...commun} rows={r.parts.slice(0, 4).map((p, k) => ({ name: courts[k]!, family: p.famille, icon: Sports.iconOf(p.sport), value: p.minutes, text: ecrireValeur("min", p.minutes) }))} />;
  if (r.forme === "programme") {
    // Deux sports voisins (la musculation en salle et à la maison) ont presque le même signe : leurs noms restent.
    const signes = r.lignes.map((l) => Sports.iconOf(l.sport)), distincts = [signes, r.lignes.map((l) => shortSport(l.sport))].every((x) => new Set(x).size === x.length);
    const debuts = r.debuts.map((k) => new Date(`${k}T12:00:00`));
    return <Programme {...commun} rows={r.lignes.map((l, k) => ({ name: courts[k]!, family: l.famille, icon: distincts ? signes[k] : undefined, strengths: l.forces }))} labels={tableau(r, f).map((l) => l.nom)} marks={reperesSemaines(debuts)} />;
  }
  if (r.forme === "bilan") {
    const n = r.resultats.length;
    return <Outcomes {...commun} sense={n > 1 ? R("dernierMatch") : undefined} family={famille} rows={tableau(r, f).map((l, k) => { const dit = `${l.nom}, ${l.valeur}`; return { kind: r.resultats[k]!, letter: R(`lettres.${r.resultats[k]}`), said: n > 1 && k === n - 1 ? R("dernier", { dit }) : dit }; })} />;
  }
  const { marks, labels, texts } = traits(r);
  const ecrire = (v: number) => texts[r.valeurs.indexOf(v)] ?? ecrireValeur(r.mesure, v);
  return <LineChart {...commun} values={r.valeurs} labels={labels} marks={marks} family={famille} inverse={r.inverse} sense={r.inverse && r.id === "repere" ? R("plusHaut") : undefined} format={ecrire} short={(v) => sansUnite(ecrire(v))} />;
}

/** Le tableau d'une courbe, la valeur la plus récente en tête. */
export function Valeurs({ titre, lignes }: { titre?: string; lignes: LigneDeTableau[] }) {
  return (
    <View accessibilityRole="list" accessibilityLabel={titre} testID="valeurs">
      {lignes.map((l, k) => <ListRow key={`${l.nom}-${k}`} title={l.nom} note={l.valeur} last={k === lignes.length - 1} />)}
    </View>
  );
}
export function FeuilleValeurs({ r, f, onClose }: { r: Donnees | null; f: Faits; onClose: () => void }) {
  const titre = r ? phrase(r, f).titre : "";
  return <LocalSheet visible={!!r} onClose={onClose} tall title={titre}>{r ? <Valeurs titre={titre} lignes={r.forme === "parts" ? tableau(r, f) : tableau(r, f).reverse()} /> : null}</LocalSheet>;
}
