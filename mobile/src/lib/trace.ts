/* N3: the version 2 trace, read, written and judged by the website's own module (js/core/trace.js). Loaded when a trace needs it. */
import type { GpsStretch } from "../core";
import type { EncodedTrack, Seg } from "./gpsTrack";

type Module = {
  MAX_POINTS: number;
  /** Why the server would refuse this document, in its own word; empty when it accepts it. */
  defaut(doc: unknown): "" | "BAD_TRACK" | "TRACK_TOO_LARGE";
  encoder(source: { segs: Seg[]; pauses?: [number, number][] }, options?: { t0?: number; max?: number }): EncodedTrack | null;
  /** What the document says, point by point (js/core/carte-sortie.js reads it); null when it is not a trace. */
  lire(doc: unknown): unknown;
  /** The same positions, for a server without the migration of N3. */
  enV1(doc: EncodedTrack): EncodedTrack;
  porteSante(doc: EncodedTrack): boolean;
  sansSante(doc: EncodedTrack): EncodedTrack;
  pausesDe(stretches: readonly Pick<GpsStretch, "s" | "e">[]): [number, number][];
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const trace = (): Module => require("../core/web/trace.js");
