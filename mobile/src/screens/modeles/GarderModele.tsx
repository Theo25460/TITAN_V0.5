/* N2 : « Garder comme modèle », dans la saisie et sur la page d'une séance. Un nom, et c'est gardé. Le modèle d'où vient la séance se met à jour
   s'il garde son nom ; un autre nom en fait un autre. */
import { randomUUID } from "expo-crypto";
import { useState } from "react";
import { Nommer } from "../../components/Nommer";
import { Modeles, Structure } from "../../core";
import type { Structuree } from "../../core/structureTypes";
import { garderModele, useChangerModeles, useModeles } from "../../data/modeles";
import { t } from "../../i18n";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { LocalSheet } from "../../ui/Sheet";

export function GarderModele({ structure, titre = "", origine, onGarde }: { /** Lue au moment de garder. */ structure: () => Structuree | null; titre?: string; origine?: string; onGarde?: (m: { id: string; titre: string }) => void }) {
  const lib = useModeles(), changer = useChangerModeles(), say = useMessage();
  const [ouvert, setOuvert] = useState(false), [neuf, setNeuf] = useState("");
  const garder = async (tape: string) => {
    const nom = tape.replace(/\s+/g, " ").trim(), s = structure(), avant = lib?.templates.find((m) => m.id === origine);
    if (!nom) return t("modeles.refus.sansNom");
    if (!s) return t("modeles.refus.vide");
    const id = avant && Structure.cle(avant.title) === Structure.cle(nom) ? avant.id : neuf, non = await changer(garderModele(nom, s, id));
    if (non) return non;
    setOuvert(false);
    say({ text: t("modeles.garde") });
    onGarde?.({ id, titre: nom });
  };
  return (
    <>
      <Button kind="text" icon="layers" label={t("modeles.garder")} onPress={() => { setNeuf(randomUUID()); setOuvert(true); }} testID="garder-modele" />
      <LocalSheet visible={ouvert} onClose={() => setOuvert(false)} title={t("modeles.garder")}>
        {ouvert ? <Nommer label={t("modeles.nom")} bouton={t("modeles.enregistrer")} depart={titre} max={Modeles.TITRE} envoyer={garder} testID="modele-nom" /> : null}
      </LocalSheet>
    </>
  );
}
