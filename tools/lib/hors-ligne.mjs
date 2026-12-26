// D1 : la production est la seule base. Un navigateur d'essai ou de capture lancé avec ces options ne joint que cette machine, même si
// le script oublie de couper une requête. « direct:// » plutôt que --no-proxy-server : la variante sans fenêtre de Chromium ignore ce dernier. Preuve : tests/e2e/reseau-coupe.e2e.mjs.
export const HORS_LIGNE = ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost", "--proxy-server=direct://"];
