/* Donner un nom : un champ, un bouton, et la phrase qui dit pourquoi un nom est refusé. Le même pour une vue gardée et pour une routine. */
import { useRef, useState } from "react";
import { View } from "react-native";
import { Button } from "../ui/Button";
import { TextField } from "../ui/Controls";

/** `envoyer` rend la phrase du refus, ou rien quand c'est fait. Le nom tapé reste dans le champ tant que ce n'est pas fait. */
export function Nommer({ label, bouton, depart = "", max, envoyer, testID }: { label: string; bouton: string; depart?: string; max: number; envoyer: (nom: string) => Promise<string | undefined>; testID: string }) {
  const [nom, setNom] = useState(depart), [refus, setRefus] = useState<string>(), [occupe, setOccupe] = useState(false);
  const enCours = useRef(false);
  const partir = async () => {
    if (enCours.current) return;
    enCours.current = true; setOccupe(true); setRefus(undefined);
    try { setRefus(await envoyer(nom)); } finally { enCours.current = false; setOccupe(false); }
  };
  return (
    <View style={{ gap: 16, paddingTop: 8 }}>
      <TextField label={label} value={nom} onChangeText={(v) => { setNom(v); setRefus(undefined); }} error={refus} maxLength={max} autoFocus selectTextOnFocus returnKeyType="done" onSubmitEditing={() => void partir()} testID={testID} />
      <Button label={bouton} loading={occupe} onPress={partir} testID={`${testID}-envoyer`} />
    </View>
  );
}
