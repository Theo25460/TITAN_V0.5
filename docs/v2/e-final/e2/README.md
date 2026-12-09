# TITAN Android · Dossier E2 pour E4

La [transmission E2 → E4](TRANSMISSION_E2_E4.md) identifie les commits GitHub, les corrections et les vérifications. Le commit de code `694453e9f2e8c7e9b1ad29162a9a3eb6bff2f91e` donne directement l’arbre validé. Les indications de reconstitution ci-dessous servent à vérifier le patch d’archive.

Le verdict et les priorités sont dans FINAL_VERDICT.md. TESTS.md contient les commandes de reprise. MOBILE_JEST.json donne le résultat de chaque suite. CHANGES.txt recense les 19 fichiers modifiés dans l’intégration. Les dossiers par thème conservent les observations datées et les propositions individuelles. Le bilan d’intégration prévaut pour leur statut actuel.

La base Web est le commit 63cb8e4bbf3719f16cb65d3d4d0c2e3a8e5c0dd6. Le code public Android est au 25679766bafffc596f1696905aa83772dec75fd3 et le bilan public au 388689f30ae70ca89c475c38c610b6e8104b319c. Le candidat historique de test avait pour commit local 2e01d77d530c3b6e554095cbfc041c094e63c05a et pour arbre f5f9438b20a40b53e7cd42178fdc0f2eb2a6d891.

## Reconstituer le code testé

Dans un clone du dépôt où la base E1 est disponible, créer un répertoire de travail neuf. Y extraire l’archive en conservant les chemins. Exécuter les commandes suivantes depuis le clone, puis depuis le répertoire indiqué.

```sh
git worktree add --detach ../titan-e2-local 63cb8e4bbf3719f16cb65d3d4d0c2e3a8e5c0dd6
cd ../titan-e2-local
# Extraire ici le ZIP qui contient docs/v2/e-final/e2/.
git apply --index docs/v2/e-final/e2/INTEGRATION.diff
git write-tree
```

Le dernier résultat attendu est l’arbre indiqué ci-dessus. Les sept patches individuels sont déjà inclus dans INTEGRATION.diff. Pour retrouver la base dans une autre copie, créer un deuxième worktree détaché au SHA E1. Si le propriétaire décide de retirer les raccourcis sur la branche publique, le commit de code isolé à inverser par un commit de revert est 2567976. La production ne requiert aucune opération de retour arrière.

## Registres

FILES et couverture sont détaillés dans FILE_REVIEW.csv et COVERAGE.json. LOTS.csv, ux/FUNCTIONS.csv et ux/SCENARIOS.csv indexent les parcours. ANOMALIES.csv conserve les constats d’origine. RESIDUAL_CLOSURE_E2.csv situe les 110 obligations Android reprises du registre E1. OWNER_ACTIONS_E2.md décrit la recette qui demande un appareil ou un accès de test. SHARED_REVIEW_E2.csv décrit les changements de périmètre commun.

Le dernier bilan public, daté du 9 décembre, est au c1ea58811eccfd8b27f444e9107f7850ce24dbef. Le candidat de code privé reste 2e01d77.
