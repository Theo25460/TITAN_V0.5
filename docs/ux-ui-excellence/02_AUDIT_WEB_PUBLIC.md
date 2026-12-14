# 02  /  Site public

**Faire essayer une séance en moins d’un écran.** La page explique déjà une particularité forte de TITAN, le lien entre le journal sportif et un monde qui évolue. L’essai, aujourd’hui autonome et fonctionnel, doit prendre la place du faux tableau de bord au premier plan.

## Trajet contrôlé

1. Ouverture de [titan-app.fr](https://titan-app.fr/). La scène de vallée et le titre sont reconnaissables. La ligne des langues occupe son propre étage. Le panneau d’exemple fait lire quatre sujets. Le code de la page produite localement est identique au HTML en ligne après exclusion de la ligne injectée par Netlify.
2. En local, cliquer sur « Essayer un exemple », sélectionner Vélo, observer 32 km en 1 h 15 et la vitesse moyenne de 25,6 km/h. L’exemple porte bien la mention fictive.
3. Activer le lien de suite. La route /onboarding?sport=cycling affiche « Saisir ma séance · Vélo ». C’est le point à préserver. Le reste du catalogue ne doit jamais remplacer le sport déjà retenu.

[Vue ordinateur](captures/P1.jpg) · [Visite sur téléphone](captures/P2.jpg) · [Gabarits publics](captures/P3.jpg)

| Mesure locale | 1440 × 900 | 390 × 844 |
|---|---:|---:|
| Accueil, choix de mesure déjà fait | 10 210 px | 14 993 px |
| Accueil, première visite | 10 377 px | 15 179 px |
| Page TITAN+ | 8 365 px | 12 113 px |

Ces hauteurs incluent le pied de page. Elles décrivent le volume disponible. Elles ne prouvent aucun abandon.

## Nouvelle séquence

| Temps | Contenu visible | Sortie |
|---|---|---|
| Comprendre | « Tes séances, tes repères. » Un exemple chiffré fictif avec avant, après et unité. | Essayer avec mon sport |
| Manipuler | Sport, intensité, résultat. Chiffres recalculés sans déplacer le bloc. | Saisir une vraie séance |
| Découvrir | Un coureur améliore son temps. Le journal conserve la séance. Si une campagne était active et les conditions remplies, la balise peut s’allumer. | Comprendre l’aventure |
| Choisir | Deux différences concrètes entre Classique et TITAN+. Capacité Coach dans un accès distinct. | Comparer les offres |
| Lever un doute | Confidentialité, hors-ligne, XP, pause. Conserver les autres réponses dans une FAQ structurée. | Commencer ou se connecter |

**Écriture proposée** — « Tu as couru 10 km en 47:12. C’est 1 min 51 s de mieux que ton précédent record. » Dans l’essai, préciser « Exemple fictif » juste au-dessus. Le calcul du record utilise deux performances comparables et une source. Aucun gain d’XP garanti.

**Préserver le référencement** — Intervenir d’abord dans [le générateur](../../tools/build-public-site.mjs) et les gabarits de langues. Garder les liens HTML directs, URL canoniques, titres distincts, variantes de langue et réponses publiques. Sur une page sport, donner la mesure spécifique avant la présentation générale. Sur les textes longs, conserver l’intégralité, un sommaire et un retour de section. [Garde SEO de référence](annexes/seo.md).

![Composition cible de l’accueil](maquettes/public.svg)

Voir les fiches P01–P08. L’illustration de vallée existante reste une option de fond. La maquette montre la hiérarchie sans cette texture.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
