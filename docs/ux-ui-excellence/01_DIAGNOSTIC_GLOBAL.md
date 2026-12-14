# 01  /  Diagnostic global et notation

## Ce qui crée l’impression de répétition

1. **Chaque fonction réclame sa propre introduction.** Les pages par sport consacrent leur premier grand aplat à un titre. Le lecteur voit le même rythme sur les pages de confiance et d’aide. La promesse de personnalisation arrive avant l’exemple propre à la discipline.
2. **Les informations accessoires sont visibles trop tôt.** La comparaison de périodes existe sur la semaine vide. Trois répétitions précèdent le départ GPS. La longueur devient un problème quand elle repousse l’action suivante.
3. **La couleur perd son rôle de signal.** Du cyan sur l’accueil, du vert très clair sur la saisie, du bleu sur les analyses et un blanc presque plein sur le passeport. La différence entre espaces est reconnaissable. La surface occupée par ces couleurs rend aussi un titre statique plus saillant qu’un bouton.
4. **Certaines pages sont déjà sobres.** La liste mobile du Journal utilise bien les séparations, les unités et les dates. Le compteur affiche des chiffres réellement lisibles. Ces deux écrans donnent une meilleure base que la suppression uniforme des cartes.

## Barème avant refonte

Dix axes équipondérés. Sur chaque axe, 0 signifie tâche impraticable, 3 friction majeure, 5 utilisable avec arbitrages répétés, 7 tâche lisible avec limites identifiées, 9 référence interne à réutiliser, 10 maîtrise dans tous les états contrôlés. Les valeurs intermédiaires expriment une appréciation argumentée. La colonne native évalue l’adaptation au support, dont clavier, URL et largeur sur le web. La motivation évalue les signaux visibles, sans prédire les retours.

| Axe sur 10 | Public | Web connecté | Android | iOS | Justification principale |
|---|---:|---:|---:|---:|---|
| Qualité visuelle | 7 | 6 | 7 | 7 | Paysage et chiffres forts. Aplats trop présents dans les écrans utilitaires. |
| Identité | 8 | 7 | 8 | 8 | Typographie, blasons et mondes ont une signature. Les pages internes reviennent souvent au gabarit. |
| Simplicité | 4 | 4 | 5 | 5 | Accueil long, filtres à vide, départ GPS repoussé. |
| Navigation | 6 | 5 | 6 | 6 | Un essai contextualisé, deux architectures selon le compte et des accès par fonctions. |
| Cohérence | 6 | 6 | 7 | 7 | Socle commun, vocabulaire et priorités de navigation encore variables. |
| Accessibilité | 6 | 6 | 6 | 6 | Recomposition allemande et noms accessibles à corriger. Aides natives présentes dans le code, lecteur d’écran non évalué. |
| Interactions | 6 | 7 | 7 | 7 | Sélection de sport conservée, reprise et focus testés. Retour système à éprouver. |
| Adaptation au support | 7 | 6 | 7 | 7 | Formulaires responsifs et commandes fixes. Vue liste et détail à développer sur bureau. |
| Motivation et rétention | 6 | 7 | 7 | 7 | Les records sont reliés à l’effort. Le prochain geste se perd parfois parmi les récompenses. |
| Finition professionnelle | 6 | 7 | 7 | 7 | Vocabulaire dense et titres redondants malgré une bonne exécution des parcours de base. |
| **Total** | **62** | **61** | **67** | **67** | Somme simple, sans bonus. |

**Confiance** — Forte pour l’accueil et la structure initiale web. Moyenne pour les parcours en données fictives. Faible pour toute différence entre matériels. Le 67 commun est un point de départ conditionnel. La note finale native nécessitera une autre revue sur deux builds identifiés.

## Ce qui a été vérifié

- 63 documents d’interface HTML, chacun ouvert à quatre largeurs, plus 20 variantes web. Les redirections Netlify sont inventoriées séparément.
- 61 noms de route dans la pile et les onglets mobiles, dont 58 appelés directement dans l’aperçu et 65 scénarios à deux tailles. Un appel de route peut afficher une garde ou une erreur. [Périmètre précis](annexes/README.md).
- 106 passages axe à deux largeurs sur les routes racines. Deux motifs sont ressortis. Les tests de balayage vertical et diagonal ne reproduisent pas une dérive latérale généralisée.
- 61 tests web ciblés réussis après reprise de deux cas dont la dépendance manquait. 143 tests mobiles ciblés réussis. Une assertion verte garantit uniquement ce que ce test mesure.

Les comportements des utilisateurs, la perception de monotonie et les effets sur l’abandon sont des hypothèses. Le score n’exprime ni le pourcentage de conformité ni la satisfaction des sportifs.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
