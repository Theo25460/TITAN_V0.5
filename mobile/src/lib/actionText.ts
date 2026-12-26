/* Le nom d'un sport au milieu d'une phrase. L'allemand garde sa majuscule. */
import { Sports } from "../core";
import { getLocale } from "../i18n";

export const sportLower = (id: string) => {
  const label = Sports.label(id);
  return getLocale() === "de" ? label : label.toLowerCase();
};
