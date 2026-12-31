/* The price of TITAN+, as the store gave it, for our own ad (components/HouseAd.tsx). It is what the page of the offer just read: nothing is asked
   to a store for an ad, and nothing is kept after the application closes, so the card can never say an older price. Unknown: no price is written. */
import { getLocale } from "../i18n";

let known: { label: string; locale: string } | null = null;
export const plusPrice = {
  /** What the store just answered: its own amount, currency and period, or nothing when it does not sell TITAN+ here. */
  read: (label: string | null | undefined) => { known = label ? { label, locale: getLocale() } : null; },
  /** The period is written in a language: after a change of language the price waits for the next reading. */
  get: (): string | null => (known?.locale === getLocale() ? known.label : null),
};
