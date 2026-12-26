/* R7: what the account of a test has declared. Advertising needs a declared age of 15 or more; health values need an agreement. */
import { Accords } from "../src/core";
import { holdAccount } from "../src/data/accords";

const hold = (id: string, user_metadata: Record<string, unknown>) => holdAccount({ id, created_at: "2026-01-02T00:00:00Z", user_metadata });
export const declaredAdult = (id: string) => hold(id, Accords.declarerAge("15+"));
export const healthAgreed = (id: string) => hold(id, { ...Accords.declarerAge("15+"), ...Accords.repondreSante(true) });
export const undeclared = (id: string) => hold(id, {});
