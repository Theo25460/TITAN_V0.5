/* « Une blessure ? » (lot K): the website's rules, untouched (js/core/convalescence.js), typed for the application. */
import "./index";
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
require("./web/convalescence.js");
export const ConvalescenceRegles = (globalThis as unknown as Record<string, unknown>).TitanConvalescenceRegles as {
  SANS_PIECES: number; lisible(jour: unknown): string | null; pauses(deja: string[], depuis: string, aujourdhui: string): string[] | null;
  piecesLe(depuis: string, aujourdhui: string): string | null; nouvelles(depuis: string, aujourdhui: string, combien?: number): string[];
};
