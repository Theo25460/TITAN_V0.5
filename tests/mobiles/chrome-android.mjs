// PLT-01, sur Chrome Android (émulateur) : le VRAI bouton retour du système ferme d'abord la feuille, puis rend la page.
// Usage : node tests/mobiles/chrome-android.mjs <dossier des captures>, un émulateur branché.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { _android } from "playwright";
import { attendre, DEMONSTRATION, DEPART, ETAT, pause, PORT, servir } from "./serveur.mjs";

const dossier = process.argv[2] || "test-results/chrome-android";
mkdirSync(dossier, { recursive: true });
const serveur = await servir();
let telephone, contexteOuvert;
try {
  execFileSync("adb", ["reverse", `tcp:${PORT}`, `tcp:${PORT}`]);
  [telephone] = await _android.devices();
  if (!telephone) throw new Error("aucun émulateur");
  console.log(`${telephone.model()}, Android ${String(await telephone.shell("getprop ro.build.version.release")).trim()}, ${/versionName=(\S+)/.exec(String(await telephone.shell("dumpsys package com.android.chrome")))?.[1]}`);
  // Chrome propose ses propres notifications au premier lancement : cette fenêtre du navigateur prendrait le premier retour.
  await telephone.shell("pm grant com.android.chrome android.permission.POST_NOTIFICATIONS");
  const contexte = await telephone.launchBrowser({ viewport: null, locale: "fr-FR" });
  contexteOuvert = contexte;
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = contexte.pages()[0] ?? await contexte.newPage();
  page.setDefaultTimeout(15000);
  const etat = () => page.evaluate(ETAT).catch(() => ({}));
  const retour = () => telephone.shell("input keyevent KEYCODE_BACK");
  const photo = (nom) => telephone.screenshot({ path: `${dossier}/${nom}.png` });

  await contexte.addInitScript(() => { window.retours = []; for (const t of ["popstate", "cancel", "close", "keydown", "resize"]) addEventListener(t, (e) => window.retours.push(`${t} ${e.target?.localName ?? ""}`.trim()), true); });
  await page.goto(DEPART);
  await page.goto(DEMONSTRATION);
  await attendre("la démonstration est prête", etat, (e) => e.pret);
  for (let essai = 0; essai < 3 && /No thanks|notifications make things/.test(String(await telephone.shell("uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml"))); essai++) { console.log("fenêtre de Chrome écartée"); await retour(); await pause(800); }
  await photo("1-page");
  // Le premier appui sur « retour » après le démarrage de Chrome peut se perdre dans l'émulateur. On le mesure sur une page sans rien
  // d'ouvert, avant d'essayer TITAN : ensuite, chaque appui compte et un seul doit suffire.
  let appuis = 0;
  for (; appuis < 3 && (await etat()).adresse !== DEPART; appuis++) { await retour(); await pause(3000); }
  console.log(`sans aucune feuille, le bouton retour du téléphone a demandé ${appuis} appui(s)`);
  assert.equal((await etat()).adresse, DEPART, "le bouton retour du téléphone fonctionne");
  await page.goto(DEMONSTRATION);
  await attendre("la démonstration est de nouveau prête", etat, (e) => e.pret);

  await page.getByRole("button", { name: "Une feuille" }).click();
  const ouverte = await attendre("la feuille s'ouvre", etat, (e) => e.feuilles === 1);
  await pause(400); await photo("2-feuille");
  await retour();
  await attendre("le retour ferme la feuille et rend la même page, à la même place", etat, (e) => e.feuilles === 0 && e.adresse === DEMONSTRATION && Math.abs(e.y - ouverte.y) <= 2);
  await photo("3-apres-retour");

  await page.getByRole("button", { name: "Une feuille" }).click();
  await attendre("la feuille s'ouvre une seconde fois", etat, (e) => e.feuilles === 1);
  await page.getByRole("dialog").getByRole("button", { name: "Fermer" }).click();
  await attendre("la croix ferme la feuille", etat, (e) => e.feuilles === 0);
  await pause(500);

  await page.getByRole("button", { name: "Un écran complet" }).click();
  await attendre("l'écran complet s'ouvre", etat, (e) => e.ecran);
  await photo("4-ecran-complet");
  await retour();
  await attendre("le retour rend la page à la même place", etat, (e) => !e.ecran && Math.abs(e.y - ouverte.y) <= 2);

  await retour();
  await attendre("le retour suivant quitte vraiment la page", etat, (e) => e.adresse === DEPART);
  await contexte.close();
  console.log("PLT-01, Chrome Android : réussi");
} catch (erreur) {
  await telephone?.screenshot({ path: `${dossier}/echec.png` }).catch(() => {});
  // Ce que la page et le téléphone ont reçu : un échec doit dire d'où il vient, sans rejouer dix fois l'émulateur.
  const page = telephone && contexteOuvert?.pages().at(-1);
  const dire = async (quand) => console.log(quand, await page?.evaluate(() => JSON.stringify({ feuilles: document.querySelectorAll("dialog[open]").length, etat: history.state, etapes: history.length, retours: window.retours, focus: document.hasFocus(), active: document.activeElement?.className })).catch((e) => e.message));
  await dire("dans la page :");
  for (const commande of ["dumpsys window | grep -E 'mCurrentFocus|mFocusedApp|InputMethod.*visible'", "dumpsys input | grep -iE 'KEYCODE|keyCode=|FocusedWindow' | tail -12", "uiautomator dump /sdcard/u.xml >/dev/null; grep -oE '(text|content-desc)=\"[^\"]+\"' /sdcard/u.xml | head -30"]) console.log(`$ ${commande}\n${await telephone?.shell(commande).catch((e) => e.message)}`);
  await telephone?.shell("input keyevent KEYCODE_BACK").catch(() => {});
  await pause(2500);
  await dire("après un second appui sur retour :");
  throw erreur;
} finally {
  await telephone?.close().catch(() => {});
  serveur.kill();
}
