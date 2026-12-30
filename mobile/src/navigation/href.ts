import { communityPlace } from "../lib/communityPlace";

/* The website insight engine returns web paths ("/training?sport=running", "/journal"...): map them to native screens. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };

/** The anchors of the website's Réglages that are screens of their own here. */
const SETTINGS: Record<string, string> = { sports: "Sports", sources: "Sources", confidentialite: "Privacy", "zones-privees": "PrivateZones", compte: "Account" };

export function navigateHref(navigation: Nav, href: string) {
  const [pathname, fragment] = href.split("#", 2);
  const [path, query = ""] = pathname!.split("?", 2);
  const params = Object.fromEntries(new URLSearchParams(query));
  const clean = path?.replace(/\/+$/, "") || "/";
  switch (clean) {
    case "/training":
      if (params.sport) return navigation.navigate("SessionForm", { sport: params.sport });
      if (params.vue === "modeles") return navigation.navigate("Modeles");
      return navigation.navigate("Tabs", { screen: "Record" });
    case "/journal":
      if (fragment === "attente") return navigation.navigate("Pending");
      return navigation.navigate("Tabs", { screen: "Progress", params: { tab: "sessions", ...(params.sport ? { sport: params.sport } : {}) } });
    case "/records":
      return navigation.navigate("Tabs", { screen: "Progress", params: { tab: "records" } });
    case "/objectifs":
      if ("nouveau" in params) return navigation.navigate("Goals", { nouveau: true });
      if ("archives" in params) return navigation.navigate("Goals", { archives: true });
      return navigation.navigate("Goals", params.objectif ? { objectif: params.objectif } : undefined);
    case "/prevoir":
      // One address on the website, five screens here: the planning, the programmes, the comparison of two versions.
      if ("programmes" in params) return navigation.navigate("Programmes");
      if (params.programme === "nouveau") return navigation.navigate("ProgrammeNouveau", params.modele ? { modele: params.modele } : undefined);
      if (params.programme) return navigation.navigate("Programme", { id: params.programme });
      if (params.comparer) return navigation.navigate("Comparaison", params.comparer === "nouveau" ? (params.de ? { de: params.de } : undefined) : { id: params.comparer });
      return navigation.navigate("Plan");
    case "/stats":
      return navigation.navigate("Tabs", { screen: "Progress", params: { tab: "stats", ...(params.sport ? { sport: params.sport } : {}), ...(params.periode ? { periode: params.periode } : {}) } });
    case "/carriere":
      return navigation.navigate("Tabs", { screen: "Progress", params: { tab: "stats", periode: "tout" } });
    case "/adventure":
      // The same anchors as the website: the notebook and the encounters are screens of their own.
      if (fragment === "sentiers") return navigation.navigate("Sentiers");
      if (fragment === "carnet" || fragment === "distinctions" || fragment === "faction") return navigation.navigate("Carnet");
      if (fragment === "insignes") return navigation.navigate("Carnet", { sheet: "badges" });
      if (fragment === "saison") return navigation.navigate("Carnet", { sheet: "season" });
      if (fragment === "personnage") return navigation.navigate("AtlasPersonnage");
      if (fragment === "sac") return navigation.navigate("AtlasSac");
      if (fragment === "histoire") return navigation.navigate("AtlasHistoire");
      if (fragment === "monde") return navigation.navigate("AtlasMonde");
      if (fragment === "hameau") return navigation.navigate("Hameau");
      if (fragment === "trouvailles") return navigation.navigate("Trouvailles");
      if (fragment === "rencontres") return navigation.navigate("Rencontres", params.world ? { id: params.world } : undefined);
      if (fragment === "retour" || fragment === "indices" || fragment === "chroniques") return navigation.navigate("Rencontres", { ...(params.world ? { id: params.world } : {}), focus: fragment });
      if (params.world) return navigation.navigate("World", { id: params.world });
      return navigation.navigate("Tabs", { screen: "Adventure" });
    case "/profile":
      return navigation.navigate("Profile");
    case "/reglages":
      return navigation.navigate(SETTINGS[fragment ?? ""] ?? "Settings");
    case "/notifications":
      return navigation.navigate("Inbox");
    case "/social":
      return navigation.navigate("Tabs", { screen: "Community", params: communityPlace(params, fragment) });
    case "/boutique":
      return navigation.navigate("Atelier");
    case "/sortie":
      // A GPS outing to resume or to save (Accueil, B2 SIM-04): the recording screen opens the stored outing whatever the sport asked.
      if (params.sport) return navigation.navigate("GpsRecord", { sport: params.sport });
      return navigation.navigate("Tabs", { screen: "Record" });
    case "/aujourdhui":
      return navigation.navigate("Tabs", { screen: "QG" });
    default:
      return navigation.navigate("Tabs", { screen: "QG" });
  }
}
