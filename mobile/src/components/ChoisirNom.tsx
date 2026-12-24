/* ENT-02 — « Choisir ton nom », before the first gesture that shows it to somebody else. A screen asks with useNomAvant(owner):
     const nommer = useNomAvant(owner);
     if (!(await nommer())) return;
   and puts <ChoisirNom /> inside its own LocalSheet when the gesture is made there (iOS). The root of the application already holds one. */
import { NavigationRouteContext } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { Profile } from "../core/types";
import { useAuth } from "../data/auth";
import { keys, useSavePrefs } from "../data/hooks";
import { t } from "../i18n";
import { isOnline } from "../lib/network";
import { type Demande, dejaDemande, demander, nomPropre, nomProvisoire, retenir, useDemande } from "../lib/nom";
import { SpaceProvider, spaceOfRoute } from "../theme/space";
import { Button } from "../ui/Button";
import { TextField } from "../ui/Controls";
import { sheetsClosed } from "../ui/modalTurn";
import { LocalSheet } from "../ui/Sheet";

/** The name leaves first so that the gesture carries it. A refusal or a slow network does not hold the gesture: the name is kept on the
    phone, in the copies of Réglages › Nom et e-mail. */
const ATTENTE = 6000;

/** true at once for a name already chosen: no sheet, no call. Offline the gesture cannot leave: it says so itself. */
export function useNomAvant(owner: string): () => true | Promise<boolean> {
  const qc = useQueryClient();
  const ici = useContext(NavigationRouteContext)?.name;
  return useCallback(() => {
    if (!nomProvisoire(qc.getQueryData<Profile | null>(keys.profile(owner))?.username) || !isOnline()) return true;
    return dejaDemande(owner).then(async (deja) => {
      if (deja) return true;
      const part = await demander(owner, spaceOfRoute(ici));
      await sheetsClosed();
      return part;
    });
  }, [qc, owner, ici]);
}

export function ChoisirNom() {
  const demande = useDemande(useRef({}).current);
  return demande ? <Compte demande={demande} /> : null;
}

/** Another account, or none, never answers for the one that was asked. */
function Compte({ demande }: { demande: Demande }) {
  const ici = useAuth().owner === demande.owner;
  useEffect(() => { if (!ici) demande.repondre(false); }, [ici, demande]);
  return ici ? <SpaceProvider space={demande.espace}><Feuille demande={demande} /></SpaceProvider> : null;
}

function Feuille({ demande }: { demande: Demande }) {
  const save = useSavePrefs();
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const fini = useRef(false);
  const finir = (part: boolean) => {
    if (fini.current) return;
    fini.current = true;
    if (part) void retenir(demande.owner);
    demande.repondre(part);
  };
  const garder = async () => {
    if (envoi || fini.current) return;
    const propre = nomPropre(nom);
    if (propre.length < 2) return setErreur(t("settings.account.min2"));
    setErreur("");
    setEnvoi(true);
    await Promise.race([save.mutateAsync({ prefs: { name: propre }, username: propre }).catch(() => null), new Promise((go) => { setTimeout(go, ATTENTE); })]);
    finir(true);
  };
  return (
    <LocalSheet visible onClose={() => { if (!envoi) finir(false); }} title={t("auth.nom.titre")} footer={
      <View style={{ gap: 8 }}>
        <Button label={t("common.save")} loading={envoi} onPress={() => void garder()} testID="nom-garder" />
        <Button kind="secondary" label={t("common.later")} disabled={envoi} onPress={() => finir(true)} testID="nom-plus-tard" />
      </View>
    }>
      <View style={{ paddingTop: 8, paddingBottom: 16 }}>
        <TextField testID="nom-champ" label={t("settings.save.name")} value={nom} onChangeText={setNom} error={erreur || undefined} editable={!envoi} maxLength={24} autoCapitalize="words" autoComplete="name" returnKeyType="done" onSubmitEditing={() => void garder()} />
      </View>
    </LocalSheet>
  );
}
