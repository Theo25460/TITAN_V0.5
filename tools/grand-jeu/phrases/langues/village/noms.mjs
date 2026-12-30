/* Les prénoms ne se traduisent pas : ceux des habitants, tels qu'ils sont dans progression/. */
import { HABITANTS } from "../../../progression/habitants.mjs";
export const NOMS = Object.freeze(Object.fromEntries(Object.entries(HABITANTS).map(([id, h]) => [id, h.nom])));
