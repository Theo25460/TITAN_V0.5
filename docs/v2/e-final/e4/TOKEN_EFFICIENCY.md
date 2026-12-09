# Consommation — E4.1

**Mesure indisponible en cloud.** Il n'y a pas de journaux JSONL de session accessibles, donc pas de `ccusage`, et
`/usage` n'est pas exposé à l'agent. Aucun chiffre de tokens n'est inventé, aucune économie n'est revendiquée.

## Ce qui a réduit le gaspillage (constaté, non chiffré)

- Inventaires, manifeste, registre et matrice produits par scripts déterministes (`tools/`), écrits sur disque.
- Journaux de tests complets gardés hors dépôt (`~/.cache/titan-audit-logs/<sha>/`). Seuls les résumés et les échecs ont
  été lus dans le contexte.
- Le document de suivi (7,5 millions de caractères en JSON) a été découpé par onglet sur disque. Seules les lignes STATUT
  et les passages utiles ont été lus.
- Une suite navigateur lancée sur un arbre qui allait changer (avant l'arrivée du lot E3) a été arrêtée au lieu d'être
  menée à terme pour rien. Elle a été relancée une seule fois, sur le candidat intégré.

## Ce qui a coûté sans produire

Le premier passage Jest et le passage navigateur partiel sur l'arbre E1 + E2 + C3, avant l'arrivée du lot E3.

## Synthèse E1 → E4.1

E1, E2 et E3 ont chacun écrit un `TOKEN_EFFICIENCY.md` sans mesure comparable. On ne peut pas additionner des pourcentages
non mesurés. L'objectif de 30 % n'est ni démontré ni infirmé.
