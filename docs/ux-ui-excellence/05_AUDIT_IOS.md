# 05  /  iOS

**Avis provisoire.** Le dépôt partage la majorité des composants. Les planches M et G documentent leurs compositions communes. Elles ne montrent ni UIKit, ni un iPhone, ni le rendu de StoreKit. La partie propre à iOS est fondée sur le code et sur des tests simulés. Le binaire remis à Apple et son état de publication n’ont pas été établis.

| Zone | Ce que le code permet d’affirmer | Choix et vérification sur iPhone |
|---|---|---|
| Compte et tarifs | La branche iOS marchande utilise TitanPlusIos. Restauration après la liste des plans. Sans commerce, le parcours est différent. | IO01. Montrer d’abord le statut personnel et la restauration. Essayer droit accordé, achat ailleurs, affichage de prix local, indisponibilité, restauration et annulation. |
| Suppression | DeleteAccountScreen distingue la consigne de résiliation et le lien de gestion selon le build. | Garder l’avertissement avant le champ de confirmation. Vérifier le retour depuis la gestion sans aucune suppression réelle. |
| Texte et clavier | Screen applique padding pour iOS, une réserve de 84 en mode flottant et un repli sous 520 de hauteur. | IO05. Vérifier clavier, rotation et ligne d’erreur du dernier champ à 200 %. Mesurer avant de remplacer la constante. |
| Navigation | SessionResult désactive le geste de retour. Sheet représente une modale accessible avec fermeture explicite. | Maintenir Terminer atteignable sans balayage. Après une feuille, VoiceOver doit revenir au déclencheur. Tester le geste interdit et le geste de retour normal ailleurs. |
| GPS | Messages iOS dédiés pour l’autorisation, la localisation désactivée et une interruption. Le chemin de notification Android est exclu. | Tester précision réduite, refus, autorisation tardive, verrouillage, interruption puis reprise. Ne jamais indiquer un suivi continu sans mesure récente. |
| Sources | SourcesScreen retire Santé Connect sur iOS et prévoit une explication pour les pas indisponibles. | IO04. Garder le compteur s’il est supporté et séparer indisponibilité du téléphone et refus de l’utilisateur. |
| Mon Atelier | Une vidéo facultative peut précéder les catégories selon l’option serveur et l’éligibilité. | IO02. Placer l’essayage avant la vidéo. Un crédit n’est confirmé qu’au retour serveur. |
| Monétisation | Horloge commune des publicités non volontaires, 180–240 s actives configurables, 210 par défaut. La bannière temporaire a sa propre durée. | IO03. Tester l’expiration en pleine lecture, aucun rattrapage au retour, aucun déplacement du contenu pointé. |

## Première recette native

1. Petit iPhone et grand modèle avec zone sûre, français puis allemand. Vérifier le bouton centré Séance, les libellés complets et le portrait de profil dans les deux navigations.
2. Saisir une sortie de 5,2 km avec clavier décimal. Déplier un détail invalide, afficher l’erreur, corriger, enregistrer. L’indication de synchronisation reste visible, la feuille ne masque jamais Terminer.
3. Revenir après une interruption de localisation avec autorisation refusée. Retrouver la sortie ou le brouillon, une issue manuelle, aucun double enregistrement.
4. Activer VoiceOver et Réduire les animations. Refaire le bilan et la consultation d’une balise. La compréhension ne dépend ni du décompte ni d’une vibration.
5. Contrôler dans des builds de test séparés le mode gratuit, la boutique et les annonces. Les simulacres de SDK de l’aperçu ne suffisent pas à cette décision.

**Décision de sortie** — Les propositions de structure partagée peuvent être prototypées. Conserver la mention « à valider sur iPhone » pour tout comportement du système. [Critères](12_CRITERES_DE_VALIDATION.md).

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
