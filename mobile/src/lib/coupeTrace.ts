/* Coupe des tracés renforcée : la règle du site et du serveur, dans la copie de js/core/coupe-trace.js. Chargée quand un tracé va partir. */
type Module = {
  /** Avec les chiffres de cette part : `m` mètres, `s` secondes sans les pauses, null sans heure. `pauses` : dans l'unité des heures des points. */
  partie<P extends { lat: number; lon: number; t?: number | null }>(segs: P[][], cle: string | null, pauses?: number[][]): { segs: P[][]; m: number; s: number | null } | null;
  /** Les mêmes points, en une ou plusieurs lignes ; null quand il ne reste pas assez, ou sans clé. */
  coupe<P extends { lat: number; lon: number; t?: number | null }>(segs: P[][], cle: string | null): P[][] | null;
  decalage(cle: string, lat: number, lon: number): { est: number; nord: number };
  /** La clé d'un compte, lue dans l'utilisateur de sa session ; null sans identité de connexion. */
  cleDe(user: unknown): string | null;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const coupeTrace = (): Module => require("../core/web/coupe-trace.js");
