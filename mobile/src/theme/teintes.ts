import { colors } from "./tokens";

/** The pale ground of a sport family: a tile, a frame, a day already done. The mark on it stays in ink. Null for a sport without family. */
export const teinte = (family: string | null | undefined): string | null =>
  ({ endurance: colors.tintEndurance, force: colors.tintForce, technique: colors.tintTechnique, jeu: colors.tintJeu, mobilite: colors.tintMobilite })[family ?? ""] ?? null;
