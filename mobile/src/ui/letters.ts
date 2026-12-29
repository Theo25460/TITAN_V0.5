/** The width of each letter in the fonts of the app, in hundredths of the size: what lets a text say, before it is drawn, whether its longest
    word fits. One row per family, its heaviest weight. texteAgrandi.test.tsx reads the font files and refuses a table that no longer agrees. */
export const SIGNS = "abcdefghijklmnopqrstuvwxyzßœæABCDEFGHIJKLMNOPQRSTUVWXYZŒ0123456789’'.,:;!?·/()«»“”„‘…%&+@\u00a0–—×−°";
export const WIDTHS = {
  figure: [53, 55, 51, 55, 53, 29, 54, 54, 24, 24, 51, 24, 81, 54, 56, 55, 55, 34, 50, 30, 54, 49, 71, 51, 49, 48, 59, 89, 84, 66, 66, 68, 68, 63, 57, 74, 69, 27, 54, 65, 53, 81, 69, 73, 63, 73, 67, 62, 58, 68, 62, 89, 64, 64, 60, 112, 54, 52, 54, 54, 54, 54, 54, 53, 54, 54, 26, 23, 28, 28, 31, 31, 28, 56, 31, 29, 36, 36, 54, 54, 44, 44, 44, 26, 87, 90, 68, 61, 93, 19, 46, 92, 61, 61, 40],
  bold: [56, 60, 55, 60, 57, 31, 60, 59, 26, 25, 55, 26, 87, 59, 60, 60, 60, 37, 55, 32, 59, 53, 76, 55, 53, 51, 63, 95, 90, 71, 71, 73, 73, 68, 61, 80, 74, 29, 59, 70, 57, 85, 74, 79, 67, 79, 72, 67, 62, 73, 68, 96, 69, 68, 64, 120, 58, 58, 58, 58, 58, 58, 58, 58, 58, 58, 28, 25, 30, 30, 34, 34, 30, 62, 34, 30, 36, 36, 58, 58, 49, 49, 49, 28, 97, 97, 73, 64, 100, 20, 50, 100, 64, 64, 40],
  plain: [55, 58, 54, 58, 56, 30, 58, 58, 24, 24, 53, 24, 86, 58, 59, 58, 58, 35, 53, 31, 58, 52, 74, 53, 52, 51, 63, 95, 90, 70, 71, 73, 74, 68, 62, 80, 74, 28, 58, 68, 56, 85, 74, 79, 67, 79, 73, 68, 62, 74, 66, 94, 69, 67, 64, 123, 58, 55, 58, 58, 57, 58, 58, 57, 58, 58, 26, 23, 29, 29, 32, 32, 29, 60, 34, 30, 36, 36, 56, 56, 44, 44, 44, 26, 91, 96, 71, 63, 101, 21, 50, 100, 63, 63, 40],
} as const;
export type Family = keyof typeof WIDTHS;

export const familyOf = (font: string): Family => (font.startsWith("TitanNumber") ? "figure" : /Regular|Medium/.test(font) ? "plain" : "bold");
/** A word, in times the size of its text. An accent takes the width of its letter; an unknown sign counts as a wide one. */
export const wordWidth = (word: string, family: Family) =>
  [...word.normalize("NFD").replace(/[\u0300-\u036f\u00ad\u200b]/g, "").replace(/\u202f/g, "\u00a0")].reduce((sum, c) => sum + (WIDTHS[family][SIGNS.indexOf(c)] ?? 90), 0) / 100;
