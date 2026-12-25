import assert from "node:assert/strict";
import test from "node:test";
import { fenetreEtrangere } from "./mobiles/releve.mjs";

const fenetre = (nom, attendre = "Wait") => `<hierarchy rotation="0"><node index="0" text="${nom} isn&apos;t responding" resource-id="android:id/alertTitle" package="android" bounds="[60,900][1020,980]" /><node index="0" text="Close app" resource-id="android:id/aerr_close" package="android" bounds="[60,1000][1020,1120]" /><node index="1" text="${attendre}" resource-id="android:id/aerr_wait" package="android" bounds="[60,1120][1020,1240]" /></hierarchy>`;

test("la fenêtre d'une autre application bloquée est reconnue, avec le point où toucher « Attendre »", () => {
  assert.deepEqual(fenetreEtrangere(fenetre("Pixel Launcher")), { nom: "Pixel Launcher", x: 540, y: 1180 });
});

test("Chrome bloqué n'est jamais écarté : c'est un défaut que l'essai doit voir", () => {
  assert.equal(fenetreEtrangere(fenetre("Chrome")), null);
});

test("la page de TITAN, un relevé vide ou une fenêtre sans « Attendre » ne sont pas touchés", () => {
  for (const releve of ["", '<node text="TITAN isn&apos;t responding" package="com.android.chrome" bounds="[0,0][10,10]" />', fenetre("Pixel Launcher").replace("android:id/aerr_wait", "autre")]) assert.equal(fenetreEtrangere(releve), null);
});
