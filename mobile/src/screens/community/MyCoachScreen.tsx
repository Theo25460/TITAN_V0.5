/* Profil › Mon coach (NAV-14): who follows me, the invitation I received, what my coach suggests. The same panel as before, on a screen of
   its own; an account that follows athletes finds the way to its coach space at the top. */
import { Screen } from "../../components/Screen";
import { useOwner } from "../../data/auth";
import { useOnline } from "../../lib/network";
import { CoachFollows } from "./CoachFollows";

export function MyCoachScreen({ navigation }: { navigation: { navigate: (name: "Coach") => void } }) {
  const owner = useOwner();
  const online = useOnline();
  return <Screen keyboard><CoachFollows key={owner} owner={owner} online={online} onCoach={() => navigation.navigate("Coach")} /></Screen>;
}
