/* La barre du bas ne coupe pas une rangée en deux (F39) : l'image au-dessus rend les quelques points qu'il faut. Mesuré avant le premier
   affichage, puis plus une seconde après : rien ne bouge sous les yeux. Au-delà d'un léger resserrement, la rangée continue sous la barre. */
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { useContext, useLayoutEffect, useRef, useState } from "react";
import { useWindowDimensions, type View } from "react-native";
import { layout } from "../theme/tokens";

const LEGER = 58, OUVERTURE = 1000;
/** De combien raccourcir l'image (ou l'allonger, en négatif), quand la première rangée commence à `haut`. @param barre le haut de la barre du bas */
export function resserrement(haut: number, barre: number, rangee: number = layout.row): number {
  if (haut >= barre) return 0;
  const coupe = (barre - haut) % rangee;
  // Une rangée entière tient, ou seul son filet dépasse : rien à rendre. Presque cachée, elle finit de passer sous la barre.
  if (coupe < 6) return 0;
  return rangee - coupe <= LEGER ? Math.ceil(rangee - coupe) + 6 : -Math.ceil(coupe);
}
/** `cle` : ce qui change la hauteur au-dessus des rangées. `rangee` : la hauteur de la première. */
export function useCadrer(cle: string, rangee?: number) {
  const ref = useRef<View>(null), fait = useRef({ tout: "", a: 0 }), [moins, setMoins] = useState(0);
  const { height, width, fontScale } = useWindowDimensions(), barre = useContext(BottomTabBarHeightContext) ?? 0, tout = `${cle}|${height}|${width}|${fontScale}`;
  useLayoutEffect(() => {
    const vue = ref.current as (View & { getBoundingClientRect?: () => { top: number; height: number } }) | null;
    if ((fait.current.tout === tout && Date.now() - fait.current.a > OUVERTURE) || !barre || !cle || !vue?.getBoundingClientRect) return;
    const r = vue.getBoundingClientRect();
    if (!r.height) return;
    // Ce qui est au-dessus finit de se poser juste après l'ouverture.
    if (fait.current.tout !== tout) fait.current = { tout, a: Date.now() };
    setMoins((avant) => (fontScale > 1.15 ? 0 : resserrement(r.top + avant, height - barre, rangee)));
  });
  return { ref, moins };
}
