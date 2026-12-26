/** The width of each letter in the fonts of the app, in hundredths of the size: what lets a text say, before it is drawn, whether its longest
    word fits. One row per family, its heaviest weight. texteAgrandi.test.tsx reads the font files and refuses a table that no longer agrees. */
export const SIGNS = "abcdefghijklmnopqrstuvwxyzßœæABCDEFGHIJKLMNOPQRSTUVWXYZŒ0123456789’'.,:;!?·/()«»“”„‘…%&+@\u00a0–—×−°";
export const WIDTHS = {
  title: [54, 55, 53, 55, 54, 32, 54, 54, 26, 26, 54, 26, 81, 55, 55, 55, 55, 36, 50, 34, 54, 50, 75, 53, 50, 47, 57, 85, 82, 65, 64, 65, 65, 60, 54, 70, 67, 30, 55, 66, 54, 82, 67, 70, 61, 70, 65, 60, 59, 67, 63, 87, 64, 63, 59, 102, 55, 52, 54, 55, 54, 55, 55, 53, 54, 55, 25, 24, 28, 28, 29, 29, 30, 53, 29, 29, 38, 38, 53, 53, 44, 44, 44, 25, 84, 87, 70, 59, 87, 17, 42, 84, 59, 59, 40],
  figure: [42, 41, 39, 41, 41, 25, 39, 41, 21, 20, 41, 20, 62, 41, 41, 41, 41, 26, 36, 25, 41, 36, 57, 40, 36, 36, 45, 64, 63, 48, 48, 50, 50, 45, 39, 53, 50, 23, 41, 50, 40, 66, 51, 54, 47, 54, 49, 45, 45, 49, 46, 69, 48, 48, 46, 78, 42, 36, 42, 42, 40, 42, 42, 37, 41, 42, 20, 19, 21, 21, 22, 22, 26, 40, 21, 27, 35, 35, 44, 44, 34, 34, 34, 20, 62, 68, 52, 50, 68, 14, 31, 62, 50, 50, 40],
  bold: [62, 64, 62, 64, 62, 36, 64, 63, 29, 29, 61, 29, 94, 63, 64, 64, 64, 41, 58, 39, 63, 58, 86, 62, 58, 54, 65, 99, 96, 75, 75, 76, 76, 70, 65, 82, 79, 33, 63, 77, 63, 92, 79, 81, 70, 81, 75, 70, 68, 79, 73, 98, 74, 74, 69, 121, 63, 63, 63, 63, 63, 63, 63, 63, 63, 63, 28, 27, 32, 32, 34, 34, 32, 62, 34, 31, 38, 38, 59, 59, 50, 50, 50, 28, 99, 99, 82, 65, 101, 20, 50, 100, 65, 65, 40],
  plain: [55, 58, 54, 58, 56, 30, 58, 58, 24, 24, 53, 24, 86, 58, 59, 58, 58, 35, 53, 31, 58, 52, 74, 53, 52, 51, 63, 95, 90, 70, 71, 73, 74, 68, 62, 80, 74, 28, 58, 68, 56, 85, 74, 79, 67, 79, 73, 68, 62, 74, 66, 94, 69, 67, 64, 123, 58, 55, 58, 58, 57, 58, 58, 57, 58, 58, 26, 23, 29, 29, 32, 32, 29, 60, 34, 30, 36, 36, 56, 56, 44, 44, 44, 26, 91, 96, 71, 63, 101, 21, 50, 100, 63, 63, 40],
} as const;
export type Family = keyof typeof WIDTHS;

export const familyOf = (font: string): Family => (font.startsWith("TitanDisplay") ? "title" : font.startsWith("TitanFigure") ? "figure" : /Regular|Medium/.test(font) ? "plain" : "bold");
/** A word, in times the size of its text. An accent takes the width of its letter; an unknown sign counts as a wide one. */
export const wordWidth = (word: string, family: Family) =>
  [...word.normalize("NFD").replace(/[\u0300-\u036f\u00ad\u200b]/g, "").replace(/\u202f/g, "\u00a0")].reduce((sum, c) => sum + (WIDTHS[family][SIGNS.indexOf(c)] ?? 90), 0) / 100;
