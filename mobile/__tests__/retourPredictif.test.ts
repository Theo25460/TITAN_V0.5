import { readFileSync } from "node:fs";
import { join } from "node:path";
import config from "../app.config";

/* PLT-03 : le retour prédictif d'Android attend une version de React Native qui sait l'écouter. Cet essai lit la version installée : le jour
   où elle change, il échoue et la décision est à reprendre (docs/human-design-iii/lots/L10.md). */
const installe = (chemin: string) => readFileSync(join(__dirname, "../node_modules", chemin), "utf8");

test("PLT-03: the predictive back gesture is off, and the installed React Native is the reason", () => {
  expect(config.android?.predictiveBackGestureEnabled).toBe(false);
  const activite = installe("react-native/ReactAndroid/src/main/java/com/facebook/react/ReactActivity.java");
  // Before Android 16 nothing listens to the new gesture: it would close the app instead of going back.
  expect(activite).toMatch(/if \(AndroidVersion\.isAtLeastTargetSdk36\(this\)\) \{\s*getOnBackPressedDispatcher\(\)\.addCallback/);
  // On Android 16 the callback is always enabled and never follows the finger: no preview of the previous screen.
  expect(activite).toMatch(/new OnBackPressedCallback\(true\)/);
  expect(activite).not.toMatch(/handleOnBackProgressed/);
});
