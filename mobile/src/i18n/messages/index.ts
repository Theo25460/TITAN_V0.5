/* Registry of the message domains. Adding a domain: create its file with defineMessages and list it here. */
import accords from "./accords";
import accueil from "./accueil";
import adventure from "./adventure";
import analyses from "./analyses";
import atlas from "./atlas";
import auth from "./auth";
import carte from "./carte";
import coach from "./coach";
import common from "./common";
import cairn from "./cairn";
import commune from "./commune";
import comparer from "./comparer";
import convalescence from "./convalescence";
import entry from "./entry";
import community from "./community";
import hameau from "./hameau";
import image from "./image";
import home from "./home";
import laboratoire from "./laboratoire";
import live from "./live";
import modeles from "./modeles";
import objectifs from "./objectifs";
import personnage from "./personnage";
import crete from "./crete";
import planning from "./planning";
import programme from "./programme";
import profil from "./profil";
import progres from "./progres";
import progress from "./progress";
import routines from "./routines";
import session from "./session";
import settings from "./settings";
import trouvailles from "./trouvailles";
import ui from "./ui";
import village from "./village";
import vuesGardees from "./vuesGardees";
import type { Catalog, Plural } from "../define";

export const DOMAINS = { common, convalescence, carte, modeles, auth, home, session, progress, settings, adventure, community, live, ui, entry, progres, accueil, objectifs, planning, programme, comparer, profil, coach, analyses, vuesGardees, routines, accords, atlas, laboratoire, commune, personnage, hameau, image, cairn, crete, trouvailles, village };

type FR = typeof common.fr & typeof convalescence.fr & typeof carte.fr & typeof modeles.fr & typeof auth.fr & typeof home.fr & typeof session.fr & typeof progress.fr & typeof settings.fr & typeof adventure.fr & typeof community.fr & typeof live.fr & typeof ui.fr & typeof entry.fr & typeof progres.fr & typeof accueil.fr & typeof objectifs.fr & typeof planning.fr & typeof programme.fr & typeof comparer.fr & typeof profil.fr & typeof coach.fr & typeof analyses.fr & typeof vuesGardees.fr & typeof routines.fr & typeof accords.fr & typeof atlas.fr & typeof laboratoire.fr & typeof commune.fr & typeof personnage.fr & typeof hameau.fr & typeof image.fr & typeof cairn.fr & typeof crete.fr & typeof trouvailles.fr & typeof village.fr;
export type MessageKey = keyof FR & string;
/** Keys whose message has plural forms: they need a {count}. */
export type PluralKey = { [K in MessageKey]: FR[K] extends Plural ? K : never }[MessageKey];

function merge(lang: "fr" | "en" | "de"): Catalog {
  const out: Catalog = {};
  for (const d of Object.values(DOMAINS)) Object.assign(out, d[lang] as Catalog);
  return out;
}
export const CATALOGS: Record<"fr" | "en" | "de", Catalog> = { fr: merge("fr"), en: merge("en"), de: merge("de") };
