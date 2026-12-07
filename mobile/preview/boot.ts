/* Preview only: `&lang=en` or `&lang=de` in the URL hash opens the screen in that language (C2 captures). Imported first. */
import { setLocaleForTests, type Locale } from "../src/i18n";

const hash = typeof window !== "undefined" ? decodeURIComponent(window.location.hash) : "";
const lang = (hash.match(/[?&]lang=(fr|en|de)\b/) || [])[1] as Locale | undefined;
setLocaleForTests(lang ?? "fr");
