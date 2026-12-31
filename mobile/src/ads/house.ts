/* Our own ad, for TITAN+, in the place of an ad of Google (owner decision of 31 December 2026). It asks nothing to Google and to nobody: no
   request, no identifier, no count of who saw it. When it may show: policy.ts. What it looks like: components/HouseAd.tsx. */
type Listener = (owner: string | null) => void;
let host: Listener | null = null;
/** The full screen after a session. It lives outside the screens (components/HouseAd.tsx, HouseScreen): the one that asks for it leaves at once. */
export const houseScreen = {
  mount(l: Listener) { host = l; return () => { if (host === l) host = null; }; },
  /** True when it is on screen. */
  show(owner: string): boolean { host?.(owner); return host !== null; },
};
