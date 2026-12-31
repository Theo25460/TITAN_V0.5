/* R7: what the account of a test has declared. Advertising needs a declared age of 15 or more; health values need an agreement. */
import { Accords } from "../src/core";
import { holdAccount } from "../src/data/accords";

const hold = (id: string, user_metadata: Record<string, unknown>) => holdAccount({ id, created_at: "2026-01-02T00:00:00Z", user_metadata });
export const declaredAdult = (id: string) => hold(id, Accords.declarerAge("15+"));
export const healthAgreed = (id: string, band = "15+") => hold(id, { ...Accords.declarerAge(band as never), ...Accords.repondreSante(true) });
export const declaredTeen = (id: string) => hold(id, Accords.declarerAge("13-14"));
/** « Essayer sans compte »: an account of the server, without an e-mail nor an age. */
export const visitor = (id: string) => holdAccount({ id, created_at: "2026-01-02T00:00:00Z", is_anonymous: true, user_metadata: {} });
export const undeclared = (id: string) => hold(id, {});
