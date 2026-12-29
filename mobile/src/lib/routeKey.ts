/** La clé des itinéraires d'un compte dans le cache : la bibliothèque, la page d'une séance et l'Accueil lisent la même. */
export const routeKey = (o: string) => ["routes", o] as const;
