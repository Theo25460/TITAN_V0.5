/* The friends of Communauté, before the bell. It says how many requests wait, from what this phone already holds: showing a tab never
   costs a call (the same reading as the bell). */
import { useQuery } from "@tanstack/react-query";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys } from "../../data/hooks";
import { t } from "../../i18n";
import { SpaceProvider } from "../../theme/space";
import { IconButton } from "../../ui/Button";

type Nav = { navigate: (name: never, params?: never) => void };

export function FriendsButton({ navigation }: { navigation: Nav }) {
  const owner = useOwner();
  const waiting = useQuery({ queryKey: keys.social(owner), queryFn: () => api.fetchSocial(owner), enabled: false }).data?.requests_in.length ?? 0;
  return (
    <SpaceProvider space="cercle">
      <IconButton icon="userPlus" label={waiting ? t("community.friends.waitingName", { count: waiting }) : t("community.friends.title")} dot={waiting > 0} dotTestID="tab-friends-dot"
        onPress={() => navigation.navigate("Friends" as never)} testID="tab-friends-button" />
    </SpaceProvider>
  );
}
