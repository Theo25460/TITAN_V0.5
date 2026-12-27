/* F11 — la semaine des amis : les règles du site (src/core/web/semaine-amis.js), typées. Qui a bougé, par ordre alphabétique ; jamais combien. */
/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/semaine-amis.js");
/* eslint-enable @typescript-eslint/no-require-imports */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SemaineAmis = (globalThis as any).TitanSemaineAmis as {
  PETIT_GROUPE: number;
  bouge<A extends { id: string; name: string; week_days?: number | null }>(amis: readonly A[]): A[];
  courts(amis: readonly { id: string; name: string }[]): Map<string, string>;
  recus(gens: readonly { id: string; name: string }[] | undefined): { noms: string[]; autres: number };
  communs<K extends { membres: number; dedans: boolean; ouvert: boolean }>(liste: K[]): K[];
};
