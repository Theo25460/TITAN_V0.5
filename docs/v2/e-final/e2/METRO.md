# Bundle JavaScript Android de production

Metro a assemblé 1 861 modules et copié 50 ressources. Le fichier contient l’appel au RPC `titan_coach_feedback_v1` avec les paramètres `p_action` et `p_data`, comme dans `mobile/src/data/api.ts`. Cette vérification ferme V192-03, qui demandait précisément la construction du bundle avec cet appel. La suite mobile du retour sur séance passe sept tests. L’exécution sur appareil reste un contrôle distinct.

Taille du fichier généré en octets : 6176622. Empreinte SHA-256 : bf303c4afa75ecf6ddbb238e5301cc86c8642ca6759033337ac194ba1dafe6f4.

Rejeu depuis mobile, avec les dépendances du projet installées et un dossier de sortie neuf :

```sh
npx --no-install expo export:embed --platform android --dev false --entry-file index.ts --bundle-output /tmp/titan-index.android.bundle --assets-dest /tmp/titan-android-assets
rg -o 'titan_coach_feedback_v1' /tmp/titan-index.android.bundle
```
