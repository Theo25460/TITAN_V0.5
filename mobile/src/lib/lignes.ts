/* Deux informations au plus par ligne (DES-10) : au-delà, le texte passe à la ligne suivante, par deux. */
export function deuxParLigne(infos: (string | null | undefined | false)[]): string {
  const dites = infos.filter(Boolean) as string[];
  return dites.reduce((texte, info, k) => (k === 0 ? info : `${texte}${k % 2 ? ", " : "\n"}${info}`), "");
}
