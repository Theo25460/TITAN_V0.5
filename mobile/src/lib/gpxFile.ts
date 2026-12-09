import { t } from "../i18n";

/* E4.1 (E2 R-27, R-29): one check of the file name for both GPX imports (session form and route library), as on the website
   (js/app/seance.js, onGpx). Only .gpx is read. A name without an extension (some Android document providers give the display
   name only) is read and judged on its content: the parser still has to recognise a GPX. The path is never shown. */
const extensionOf = (name: string | null | undefined) => /\.([a-z0-9]{1,8})$/i.exec(String(name ?? "").trim())?.[1]?.toLowerCase() ?? null;

/** A name that ends with another extension (.fit, .tcx, .kml, .xml…). */
export const refusedFormat = (name: string | null | undefined) => {
  const ext = extensionOf(name);
  return !!ext && ext !== "gpx";
};

/** French reference text of the generic message (tests and website wording). */
export const GPX_FORMAT = "Choisis un fichier GPX (.gpx). Les formats FIT et TCX ne sont pas pris en charge.";

/** What the screen says, in the app language: with the refused extension when there is one, as the website does. */
export function gpxRefusal(name?: string | null): string {
  const ext = extensionOf(name);
  return ext && ext !== "gpx" ? t("session.form.gpxFormatExt", { ext: `.${ext}` }) : t("session.form.gpxFormat");
}
