/* R7: what the account of a test has declared. Advertising needs a declared age (13 and 14: « ads.teens » and the yes of a parent too); health values need an agreement. */
import { Accords } from "../src/core";
import { holdAccount } from "../src/data/accords";

const hold = (id: string, user_metadata: Record<string, unknown>) => holdAccount({ id, created_at: "2026-01-02T00:00:00Z", user_metadata });
export const declaredAdult = (id: string) => hold(id, Accords.declarerAge("15+"));
export const healthAgreed = (id: string, band = "15+") => hold(id, { ...Accords.declarerAge(band as never), ...Accords.repondreSante(true) });
/** 13 or 14. parent: what a parent answered about the ads, nothing by default. */
export const declaredTeen = (id: string, parent?: boolean) => hold(id, { ...Accords.declarerAge("13-14", Date.parse("2026-01-02T00:00:00Z")), ...(parent === undefined ? {} : Accords.repondreParent(parent)) });
export const undeclared = (id: string) => hold(id, {});
