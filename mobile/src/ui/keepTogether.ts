import { Children, type ReactNode } from "react";

/** A number and its unit, a word and its « : » never part at the end of a line. Same rule as insecables() in js/ui/base.js; both are
    checked against tests/fixtures/formats.json. */
export const keepTogether = (text: string) => text
  .replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0")
  .replace(/(\d) (?=(?:km|m|kg|t|h|min|s|XP|bpm|W|%|\/km|\/h)(?![\p{L}\d]))/gu, "$1\u00a0").replace(/(\d\u00a0h) (?=\d)/g, "$1\u00a0")
  .replace(/ (?=[:;?!»](?:\s|$|[.,)]))/g, "\u00a0").replace(/« /g, "«\u00a0")
  .replace(/(\d|\b1er) (?=(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)(?!\p{L}))/gu, "$1\u00a0");

/** The same for what a text component receives: « {distance} km » arrives in two pieces, joined here before the rule applies. */
export function textChildren(children: ReactNode): ReactNode {
  const pieces: ReactNode[] = [];
  for (const piece of Children.toArray(children)) {
    const last = pieces.length - 1;
    if (typeof piece !== "string" && typeof piece !== "number") pieces.push(piece);
    else if (typeof pieces[last] === "string") pieces[last] += String(piece);
    else pieces.push(String(piece));
  }
  const kept = pieces.map((piece) => (typeof piece === "string" ? keepTogether(piece) : piece));
  return kept.length === 1 ? kept[0] : kept;
}
