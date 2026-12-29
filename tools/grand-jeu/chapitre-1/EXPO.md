# Faire entrer le chapitre 1 dans l'application mobile

État au 29/12/2026. **[doc]** : lu dans une documentation. **[code]** : lu dans le code du paquet ou du dépôt. **[mesuré]** : mesuré ici, sur
ordinateur (Chromium, sans carte graphique). **[à mesurer]** : seul un téléphone peut répondre. Un seul essai sur téléphone : Théo a joué au chapitre le 29/12/2026 (commit `3bdebf15d`) et l'a trouvé fluide. C'est un ressenti, sur un modèle inconnu, sans mesure. Les budgets restent : 77 appels de dessin et 150 000 triangles au plus, pour les téléphones moins puissants.

## Le point de départ
- L'app : Expo 57, React Native 0.86.3, Android 8 au minimum. Ni `expo-gl`, ni `three`, ni `react-native-webview` ; `@expo/dom-webview` y est déjà, livré avec Expo [code].
- **Règle à lever d'abord** : `mobile/AGENTS.md` dit qu'aucune vue web n'affiche un écran de TITAN. La voie 1 demande donc l'accord du propriétaire.
- Le jeu entier, personnages et sons compris : 11,2 Mo, 9,9 Mo en zip [mesuré]. Isaure 1,57 Mo, le héron 0,66 Mo, le joueur 0,60 Mo, les sons 1,5 Mo.
- Jusqu'à l'écran titre : 7,2 Mo, ou 5,97 Mo si le serveur compresse. Avec tout le reste, sons compris : 9,2 Mo reçus compressés. Le héron, le joueur, les montagnes du matin et les sons arrivent ensuite, pendant l'ouverture. Dans l'application, rien ne se télécharge [mesuré].
- Au plus fort du chapitre, qualité haute : 72 appels de dessin, 149 500 triangles [mesuré].

## Voie 1 : une vue web dans l'application

Le jeu reste tel quel. La vraie question est : comment lui donner ses fichiers sans réseau ?

**Le piège.** Ouvert en `file://`, le jeu ne démarre pas : les modules ES sont refusés. Avec l'accès aux fichiers voisins, tout marche dans
Chromium, wasm et Worker compris [mesuré]. Mais Android déconseille ce réglage depuis Android 11 [1], sa vue web est dite refuser `fetch` en
`file://` même avec lui [2], et notre jeu charge tout par `fetch`. WebKit (iPhone) le ferme par défaut [3].

| Livraison | Ce qui va | Ce qui bloque |
|---|---|---|
| Composant DOM d'Expo (`"use dom"`) [4] | Rien à installer | Dossier `public` encore en « alpha » [doc]. Sur iPhone, sa vue n'ouvre pas l'accès aux fichiers voisins [code] |
| `react-native-webview` 13.16.1 | Règle cet accès sur les deux systèmes [code] | Sa doc dit que les fichiers HTML locaux « ne marchent pas actuellement » [5] |
| Serveur local dans l'app [6] | Vraie adresse `http://` | Expo non pris en charge officiellement ; HTTP en clair à autoriser sur Android, fermé chez nous |
| **Petit module maison** | Vraie adresse, fichiers du jeu inchangés | Un peu de Kotlin et de Swift à écrire et à tenir |

Le module maison s'appuie sur l'outil recommandé par Android, `WebViewAssetLoader` [7], et sur `WKURLSchemeHandler` côté iPhone [8]. Capacitor fait
de même : `https` sur Android, adresse à lui sur iPhone [9]. Le dépôt a déjà un module de ce type : `mobile/modules/titan-pedometer`.

- **Poids ajouté** : le jeu (9,9 Mo aujourd'hui). Le moteur web est celui du téléphone. Le reste : [à mesurer].
- **Mémoire** : textures, 49 Mo, dont 35 qui restent compressés (calculé à partir du jeu lancé). Le reste : non mesuré.
- **Processus web tué** : le système peut l'arrêter pour reprendre de la mémoire, sur iPhone [5] comme sur Android [10]. Il faut recréer la vue. Le jeu se souvient de l'étape atteinte et propose « Reprendre » [mesuré].
- **Images par seconde** : iPhone, environ 60, et 30 en économie d'énergie [3]. Le jeu reconnaît ces 30 images régulières et garde sa qualité ; il se limite à environ 60 sur les écrans plus rapides [code, à mesurer].
- **Sons** : ils s'ouvrent dans l'appui sur « Commencer », comme il faut. Ils se suspendent quand la page est cachée [code]. Bouton silence de l'iPhone, appel reçu : [à mesurer].
- **Veille et retour Android** : garder l'écran allumé (`expo-keep-awake`, livré avec Expo) ; retour = pause et question, pas une sortie sèche.
- **Magasins** : Apple veut une app complète dans son paquet (2.5.2) et plus qu'un site emballé (4.2) [11]. Le jeu doit donc être dans l'app, pas téléchargé. Google Play : règles non vérifiées.
- **À refaire** : le module, un écran, la pause, la vibration (`expo-haptics` sur iPhone), la reprise si l'image est perdue.

## Voie 2 : un rendu natif

| | `expo-gl` + three (ou react-three-fiber) | `react-native-webgpu` 0.30.0 |
|---|---|---|
| Nos matières GLSL (`ShaderMaterial`) | Devraient passer : contexte WebGL2 [à mesurer] | **Refusées par three : tout réécrire en TSL** [12] |
| Textures KTX2 | **Cassées** : `expo-gl` annonce les formats compressés mais l'envoi n'est pas écrit, en 57.0.5 comme en 58.0.4 [code] | Décodage à refaire |
| Poids Android (arm64) | 0,8 Mo + le jeu [mesuré] | Archive Dawn de 5,3 Mo + le jeu [code] |
| Avenir | OpenGL ES, abandonné par Apple depuis iOS 12 [13] | Rendu WebGPU de three encore « expérimental » [12] |

- **Cassé dans les deux cas** : React Native n'a pas de Worker. Je n'ai trouvé aucune prise en charge documentée de wasm dans Hermes. Or le décodeur KTX2 et celui des modèles (meshopt) en ont besoin [code].
- **Mémoire** : sans textures compressées, environ quatre fois plus (calculé). Le reste : non mesuré.
- **Sons** : WebAudio absent ; `react-native-audio-api` à ajouter, mais il n'a pas le compresseur que le jeu utilise [code].
- **À refaire** : chargement, textures, sons, et tout l'habillage HTML (titre, sous-titres, manette, boutons). Le jeu du site et celui de l'app deviendraient deux jeux.
- **Ce qu'on y gagne** : pas de processus web tué à part. Vitesse : rien ne prouve ici qu'elle serait meilleure.

## Recommandation : la voie 1, avec le petit module maison

Un seul jeu pour le site et l'app, fichiers inchangés, hors ligne. On ne regarde la voie 2 que si les mesures ci-dessous sont mauvaises.

**Premier essai : Android seulement, sur une branche jetable.** Avant tout code, ouvrir `mesure.html` dans Chrome sur le téléphone. Si c'est
déjà lent, corriger le jeu d'abord. Ensuite, `mobile/modules/titan-jeu` (une vue, `WebViewAssetLoader`, les fichiers copiés à la construction) et un
écran caché derrière `EXPO_PUBLIC_TITAN_JEU=1`, éteint par défaut. Pour annuler : supprimer le module et l'écran.

À mesurer sur un téléphone modeste et un récent, réseau coupé : temps jusqu'au titre ; images par seconde au feu, puis après 10 minutes ; mémoire de
l'app et du processus web (`adb shell dumpsys meminfo`) ; chaleur et batterie ; poids de l'app avant et après ; son, appel, verrouillage, retour
arrière ; reprise après l'arrêt forcé de la vue (`chrome://crash` [10]). Seuils proposés, à valider : jamais sous 30 images par seconde, aucun arrêt
en 10 minutes. L'iPhone vient après, avec les mêmes mesures : modules, wasm et Worker sous une adresse maison y restent à prouver.

## Liens lus
[1] [WebSettings](https://developer.android.com/reference/android/webkit/WebSettings) · [2] [Chromium, CORS et WebView](https://github.com/chromium/chromium/blob/main/android_webview/docs/cors-and-webview-api.md) · [3] WebKit, [réglages](https://github.com/WebKit/WebKit/blob/main/Source/WTF/Scripts/Preferences/UnifiedWebPreferences.yaml) et [cadence](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/graphics/AnimationFrameRate.cpp) · [4] [Expo, composants DOM](https://github.com/expo/expo/blob/sdk-57/docs/pages/guides/dom-components.mdx) · [5] react-native-webview, [guide](https://github.com/react-native-webview/react-native-webview/blob/master/docs/Guide.md) et [référence](https://github.com/react-native-webview/react-native-webview/blob/master/docs/Reference.md) · [6] [react-native-static-server](https://github.com/birdofpreyru/react-native-static-server) · [7] [WebViewAssetLoader](https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader) · [8] [WKURLSchemeHandler](https://developer.apple.com/documentation/webkit/wkurlschemehandler) · [9] [Capacitor, réglages](https://github.com/ionic-team/capacitor/blob/main/cli/src/declarations.ts) · [10] [Android, gérer la vue web](https://developer.android.com/develop/ui/views/layout/webapps/managing-webview) · [11] [Règles de l'App Store](https://developer.apple.com/app-store/review/guidelines/) · [12] [three.js, WebGPURenderer](https://github.com/mrdoob/three.js/blob/dev/manual/pages/webgpurenderer.html) · [13] [OpenGL ES](https://developer.apple.com/documentation/opengles) · [expo-gl](https://github.com/expo/expo/blob/main/docs/pages/versions/v57.0.0/sdk/gl-view.mdx) · [react-three-fiber](https://github.com/pmndrs/react-three-fiber/blob/master/docs/getting-started/installation.mdx)
