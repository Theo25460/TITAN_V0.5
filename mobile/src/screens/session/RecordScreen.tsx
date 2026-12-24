/* The Séance tab as a full page: where a link (titan://seance, /training) or a button of another screen arrives. Same content as the
   sheet of the centre button (NewSession.tsx). */
import { useNavigation } from "@react-navigation/native";
import { Screen } from "../../components/Screen";
import { NewSession, type Go } from "./NewSession";

export function RecordScreen() {
  const navigation = useNavigation();
  const go = ((name, params) => navigation.navigate(...([name, params] as never as ["Pending"]))) as Go;
  return (
    <Screen tab>
      <NewSession go={go} />
    </Screen>
  );
}
