/* Our own ad, for TITAN+, in the place of an ad of Google (owner decision of 31 December 2026). It asks nothing to Google and to nobody: no
   request, no identifier, no count of who saw it. When it may show: policy.ts. This file only keeps what was closed, in memory. */
import { localDay } from "./policy";

/** The price of TITAN+ in France, the same as on the website (js/app/titan-plus.js). The page of the offer shows the one of the store. */
export const PRIX_FRANCE = 4.99;

const closed = new Map<string, string>();
/** Closed by the person: this place stays empty until tomorrow, or until the application starts again. */
export const houseClosed = {
  close: (owner: string, place: string, now = Date.now()) => { closed.set(`${owner} ${place}`, localDay(now)); },
  has: (owner: string, place: string, now = Date.now()) => closed.get(`${owner} ${place}`) === localDay(now),
  _resetForTests: () => closed.clear(),
};

type Listener = (owner: string | null) => void;
let host: Listener | null = null;
/** The full screen after a session. It lives outside the screens (components/HouseAd.tsx, HouseScreen): the one that asks for it leaves at once. */
export const houseScreen = {
  mount(l: Listener) { host = l; return () => { if (host === l) host = null; }; },
  /** True when it is on screen. */
  show(owner: string): boolean { host?.(owner); return host !== null; },
};
