/* C2 (V2.1) — typed message catalogues. French is the reference language: every key exists in `fr`, and the compiler
   refuses an English or German catalogue that misses a key, adds one, or gives a plural where French has a sentence.
   A message is a sentence with {placeholders}, or plural forms chosen by {count} (CLDR categories used by fr/en/de). */
export type Plural = { one: string; other: string; zero?: string };
export type Message = string | Plural;
export type Catalog = Record<string, Message>;

/** The same keys as the French catalogue, with the same kind of message (sentence or plural). */
export type Translation<F extends Catalog> = { [K in keyof F]: F[K] extends string ? string : Plural };

export type Domain<F extends Catalog> = { fr: F; en: Translation<F>; de: Translation<F> };

/** One file per domain keeps the three languages of a sentence side by side for the translator and the reviewer. */
export function defineMessages<F extends Catalog>(domain: Domain<F>): Domain<F> {
  return domain;
}
