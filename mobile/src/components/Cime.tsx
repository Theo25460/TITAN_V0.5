/* La montagne d'une personne qui n'a pas choisi de portrait (F5), calculée à partir de son identifiant par js/core/cime.js : le même dessin
   que sur le site. Un calcul prend quelques dizaines de millisecondes sur un téléphone : les montagnes se dessinent donc une par une, après
   l'image en cours, et chacune ne se calcule qu'une fois. En attendant, un disque uni à la même place. */
import { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { Cime as Dessins, type CimeDessin } from "../core";
import { colors } from "../theme/tokens";

const PRETES = 120, pretes = new Map<string, CimeDessin>();
const file: { cle: string; dire: (d: CimeDessin) => void }[] = [];
let enCours: ReturnType<typeof setTimeout> | null = null;

function suivante() {
  enCours = null;
  const vue = file.shift();
  if (!vue) return;
  let dessin = pretes.get(vue.cle);
  if (!dessin) {
    dessin = Dessins.dessin(vue.cle);
    if (pretes.size >= PRETES) pretes.delete(pretes.keys().next().value!);
    pretes.set(vue.cle, dessin);
  }
  vue.dire(dessin);
  if (file.length) enCours = setTimeout(suivante, 0);
}

/** Demande un dessin ; rend de quoi ne plus l'attendre. */
function demander(cle: string, dire: (d: CimeDessin) => void) {
  const vue = { cle, dire };
  file.push(vue);
  enCours ??= setTimeout(suivante, 0);
  return () => {
    const i = file.indexOf(vue);
    if (i >= 0) file.splice(i, 1);
    if (!file.length && enCours) { clearTimeout(enCours); enCours = null; }
  };
}

/** La clarté d'une couleur, en gris : la même mesure que le filtre « grayscale » du site. */
const enGris = (c: string) => {
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)) as [number, number, number];
  const v = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  return `rgb(${v}, ${v}, ${v})`;
};

/** `person` : l'identifiant de la personne. Sans lui (la découverte sans compte), la montagne de TITAN. `gris` : la place d'une personne à venir, dans un écran vide. */
export function Cime({ person, size, gris = false }: { person?: string | null; size: number; gris?: boolean }) {
  const encre = gris ? enGris : (c: string) => c;
  const cle = String(person ?? "").trim().toLowerCase() || "titan";
  const [vue, setVue] = useState<{ cle: string; dessin: CimeDessin } | null>(null);
  const dessin = pretes.get(cle) ?? (vue?.cle === cle ? vue.dessin : undefined);
  const attend = !dessin;
  useEffect(() => (attend ? demander(cle, (d) => setVue({ cle, dessin: d })) : undefined), [cle, attend]);
  return (
    <View testID="cime" accessible={false} style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: colors.bg3 }}>
      {dessin ? (
        <Svg width={size} height={size} viewBox={`0 0 ${Dessins.COTE} ${Dessins.COTE}`}>
          <Defs><LinearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={encre(dessin.ciel[0])} /><Stop offset="0.72" stopColor={encre(dessin.ciel[1])} /></LinearGradient></Defs>
          <Rect width={Dessins.COTE} height={Dessins.COTE} fill="url(#ciel)" />
          {dessin.formes.map((f, k) => <Path key={k} d={f.d} fill={encre(f.couleur)} />)}
        </Svg>
      ) : null}
    </View>
  );
}
