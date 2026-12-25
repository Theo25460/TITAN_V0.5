/* Preview only: no network. Any write a screen attempts resolves without effect; the screens of the adventure read ../aventure.ts,
   those of the coaching ../coach.ts. */
import { aventure, reponse } from "../aventure";
import { coaching, reponseCoach } from "../coach";

const chain: Record<string, unknown> = {};
const ok = Promise.resolve({ data: null, error: null });
for (const k of ["select", "insert", "update", "upsert", "delete", "eq", "neq", "in", "is", "order", "range", "limit", "gte", "lte", "single", "maybeSingle"]) chain[k] = () => chain;
chain.then = (resolve: (v: unknown) => unknown) => ok.then(resolve);

export const supabase = {
  from: () => chain,
  rpc: (name: string, args: Record<string, unknown> = {}) => (aventure || coaching ? { setHeader: () => Promise.resolve({ data: coaching ? reponseCoach(name, args) : reponse(name, args), error: null }) } : ok),
  auth: {
    getSession: async () => ({ data: { session: aventure || coaching ? { user: { id: "owner-a" }, access_token: "apercu" } : null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    startAutoRefresh() {},
    stopAutoRefresh() {},
    signOut: async () => ({ error: null }),
  },
};
