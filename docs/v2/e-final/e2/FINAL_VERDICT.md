# Verdict Android E2 des 8 et 9 décembre 2026

**PARTIEL. La version Android ne remplit pas les conditions de diffusion.** Les correctifs peuvent être repris à partir de l’arbre dont l’identité est donnée dans README.md.

## Ce qui a changé

Le correctif public de raccourcis traduit les trois actions du lanceur en français, anglais et allemand. Il est publié au commit 2567976. Le bilan public initial était au 388689f. La mise à jour après compilation est au c1ea588. Les sept autres propositions ont été appliquées ensemble dans la copie privée au 2e01d77, avec les modules Web synchronisés vers le mobile. Aucun déploiement, publication Play ou changement de configuration de production effectué pendant cette recette.

| Référence | Portée du résultat | Preuve restante |
|---|---|---|
| SHORTCUTS | 18 valeurs conformes dans les ressources Android générées. Correctif sur la branche E2. | Affichage sur un lanceur réel. |
| AUTH-02 et AUTH-03 | Une demande simultanée par le clavier et le bouton est bloquée. La confirmation garde l’adresse soumise. Cinq tests de composant réussis. | AUTH-01 et AUTH-04 à AUTH-06, réception réelle, texte de confirmation, nouvel envoi et changement de mot de passe. |
| DATA-01 et DATA-02 | Les tests du brouillon illisible et du cache incomplet passent sur les modules corrigés. | Interruption, reprise hors ligne et disponibilité des anciennes données sur téléphone. |
| DATA-03 | À 10 000 séances synthétiques, le journal dépasse le plafond SQLite de 6 Mio. Porter le plafond à 32 Mio fonctionne dans la simulation. | Le plafond de l’application reste à 6 Mio. Protéger la file des séances et vérifier le comportement au manque d’espace. |
| Journal, GPX et CSV | Correction locale de l’identité après édition de distance, du message prématuré, des dates impossibles et de l’échappement CSV. | Export volumineux et partage natif, suivi dans data/ et ux/. |
| GPS-01 et R-19 | Correction locale de la permission de localisation approximative en premier plan. La localisation permanente reste interdite par le manifeste. | Sortie écran verrouillé, retour à la bonne séance depuis la notification et test d’endurance. |
| COM-01 et COM-02 | Correction locale de l’éligibilité en cas d’erreur temporaire du fournisseur et de la reprise d’une publicité après erreur. | Droits d’achat et consentement avec services de test officiels sur Android. |

## Compilation et portée de la vérification

Gradle :app:bundleRelease a réussi le 9 décembre au 2e01d77 pour les quatre architectures, puis une seconde fois avec le cache local. bundletool 1.18.1 a validé le paquet local fr.titanapp.app, 1.0.0 (1000), minimum API 26, cible 36. La signature Android de développement et les permissions compilées sont vérifiées dans AAB.json. Le paquet mesure 68 095 523 octets. La recette de mise à jour Play et une compilation indépendante sur un environnement neuf restent à réaliser.

1 655 tests mobiles, 1 371 tests unitaires Web et huit contrôles ciblés en navigateur réussis sur le candidat privé. Les 54 contrôles serveur et données et les sondes mobiles sont détaillés dans TESTS.md. Les compteurs de groupes peuvent se recouper. Le dossier ne revendique aucune mesure physique, recette humaine, validation iOS ou livraison Play. E1 conserve son propre verdict partiel, avec récupération de compte vérifiée sur le Web avec Gmail.

Le manifeste D1 recense 4 051 fichiers suivis, 58 lus intégralement et 28 partiellement. La couverture exhaustive demeure ouverte. Les 31 lots, 269 fonctions et 66 scénarios sont inventoriés. Sur 110 obligations E2 héritées, 14 ont reçu une observation ciblée et 96 attendent encore une preuve individuelle. V192-03 est clôturée pour son exigence de bundle (METRO.md). Aucune des 110 n’est déclarée clôturée sur appareil par cette passe.

## Ordre de reprise

1. Reconstituer le candidat privé avec README.md. Reprendre DATA-03 et les résidus réalisables sur poste de développement à partir de RESIDUAL_CLOSURE_E2.csv. Poursuivre la lecture avec FILE_REVIEW.csv et documenter les lignes et blobs relus.
2. Obtenir un AAB reproductible sur le candidat qui sera installé, avec les valeurs de recette. Vérifier la signature et la mise à jour depuis la version distribuée dans une piste de test autorisée.
3. Sur S23 puis sur un Android plus modeste, exécuter OWNER_ACTIONS_E2.md. Priorités au brouillon GPS, au journal après coupure, au courriel de récupération, à Play Billing et au consentement. Reporter les résultats sur le SHA installé.
4. Rejouer les suites sur toute nouvelle intégration et vérifier les portes restantes avant de changer le statut. La branche locale privée contient les changements partagés soumis à la revue interplateforme.

## Complément du 9 décembre

Les contrôles navigateur supplémentaires donnent 377 réussites sur 379 au premier passage. Une vérification de l’export du profil reste en échec lors de la relance sur E1 seul et sur E1 + E2. L’autre a réussi à la relance. Voir TESTS.md. La qualification de la version Android reste partielle.
