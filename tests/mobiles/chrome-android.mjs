// PLT-01, sur Chrome Android (émulateur) : le VRAI bouton retour du système ferme d'abord la feuille, puis rend la page.
// Usage : node tests/mobiles/chrome-android.mjs <dossier des captures>, un émulateur branché.
// Chrome 113 (Android 14 d'origine, 2023) perd le premier appui devant toute boîte de dialogue ouverte, même sur une page sans une ligne de
// TITAN. Le nombre d'appuis nécessaires est donc mesuré d'abord sur une page nue : un seul est exigé sur un Chrome récent (CloseWatcher),
// et TITAN ne doit jamais en demander plus que le navigateur seul.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { _android } from "playwright";
import { borner, demarrer, fenetreEtrangere, sansBlocage } from "./releve.mjs";
import { aller, attendre, DEMONSTRATION, DEPART, ETAT, pause, PORT, servir } from "./serveur.mjs";

const NUE = `${DEPART}&nue`, PAGE_NUE = '<!doctype html><html lang="fr"><title>Page nue</title><button onclick="b.showModal()">Ouvrir</button><dialog id="b">Boîte</dialog></html>';
/** Les applications qu'Android a jugées bloquées. Rien d'autre n'est demandé : après un blocage, lire un journal entier fait planter `logcat` sur Android 14. */
const BLOCAGES = "logcat -d -b events -v time am_anr:I '*:S'";
/** Pourquoi un Chrome s'arrête : ses erreurs fatales, ce que le système a fermé, et ce qu'il a jugé bloqué. */
const JOURNAL_CHROME = `logcat -d -v time | grep -iE 'com.android.chrome|chromium|lowmemorykiller' | grep -iE 'fatal|died|kill|crash|has died|exit|force' | tail -25; ${BLOCAGES}`;
const dossier = process.argv[2] || "test-results/chrome-android";
mkdirSync(dossier, { recursive: true });
const serveur = await servir();
let telephone, contexteOuvert;
try {
  execFileSync("adb", ["reverse", `tcp:${PORT}`, `tcp:${PORT}`]);
  [telephone] = await borner("un téléphone est branché", () => _android.devices(), 60000);
  if (!telephone) throw new Error("aucun émulateur");
  // Aucune commande n'est attendue sans limite : un téléphone figé doit se dire, et non consommer les trente minutes du contrôle.
  for (const geste of ["shell", "screenshot"]) { const faire = telephone[geste].bind(telephone); telephone[geste] = (x) => borner(geste === "shell" ? `le téléphone exécute « ${x.slice(0, 60)} »` : "le téléphone rend une capture", () => faire(x), 60000); }
  console.log(`${telephone.model()}, Android ${String(await telephone.shell("getprop ro.build.version.release")).trim()}, ${/versionName=(\S+)/.exec(String(await telephone.shell("dumpsys package com.android.chrome")))?.[1]}`);
  // Chrome propose ses propres notifications au premier lancement : cette fenêtre du navigateur prendrait le premier retour.
  await telephone.shell("pm grant com.android.chrome android.permission.POST_NOTIFICATIONS");
  // Sans fenêtre « … ne répond plus » en cours d'essai : le système arrête l'application bloquée. Si c'est Chrome, l'essai perd sa page et échoue.
  await telephone.shell("settings put global hide_error_dialogs 1");
  // L'essai appuie brièvement sur retour. Sur un téléphone lent, la touche est relâchée trop tard : Chrome y voyait un appui long et ouvrait son
  // propre historique par-dessus la page, que l'appui suivant fermait à la place de TITAN.
  await telephone.shell("settings put secure long_press_timeout 5000");
  let contexte, page;
  const etapes = () => { window.retours = []; for (const t of ["popstate", "cancel", "close", "keydown", "resize"]) addEventListener(t, (e) => window.retours.push(`${t} ${e.target?.localName ?? ""}`.trim()), true); };
  const lancer = async () => {
    const c = await telephone.launchBrowser({ viewport: null, locale: "fr-FR" });
    await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
    const p = c.pages()[0] ?? await c.newPage();
    p.setDefaultTimeout(15000);
    await c.addInitScript(etapes);
    // Lancé ne veut pas dire prêt : Chrome a la main sur l'écran, puis ouvre une page vide. Son blocage éventuel est alors déjà au journal.
    await attendre("Chrome est à l'écran", async () => String(await telephone.shell("dumpsys window | grep mCurrentFocus")).trim(), (vu) => vu.includes("com.android.chrome/"), 45000);
    await p.goto("about:blank");
    return [c, p];
  };
  const muet = async (erreur) => console.log(`${erreur.message} : son journal, puis un seul nouveau départ\n${await telephone.shell(`ps -A | grep chrome; grep devtools /proc/net/unix; ${JOURNAL_CHROME}`).catch((e) => e.message)}`);
  const ouvrirChrome = async () => { [contexte, page] = await demarrer(() => sansBlocage(lancer, () => telephone.shell(BLOCAGES)), muet); contexteOuvert = contexte; };
  await ouvrirChrome();
  const etat = () => borner("la page répond", () => page.evaluate(ETAT), 5000).catch(() => ({}));
  const retour = () => telephone.shell("input keyevent KEYCODE_BACK");
  const photo = (nom) => telephone.screenshot({ path: `${dossier}/${nom}.png` });

  const demonstration = async (quoi) => { await aller(page, DEPART); await aller(page, DEMONSTRATION); await attendre(quoi, etat, (e) => e.pret); };
  const barre = "com.android.chrome:id/url_bar";
  const adresseMontree = (releve) => /text="([^"]*)"/.exec((releve.match(/<node[^>]*>/g) ?? []).find((n) => n.includes(barre)) ?? "")?.[1] ?? "";
  /** La démonstration est chargée, et son onglet est vraiment à l'écran. */
  const mettreEnPlace = async () => {
    await demonstration("la démonstration est prête");
    // Au premier lancement, Chrome montre parfois sa propre fenêtre ou sa grille d'onglets : le retour fermerait cela, et non la page.
    let vu = "", affichee = "";
    for (let essai = 0; essai < 8; essai++) {
      vu = String(await telephone.shell("uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml"));
      const autre = fenetreEtrangere(vu);
      if (autre) { console.log(`« ${autre.nom} » ne répond plus et couvre Chrome : fenêtre du système écartée`); await telephone.shell(`input tap ${autre.x} ${autre.y}`); await pause(1000); continue; }
      const fenetre = /No thanks|notifications make things/.test(vu);
      if (vu.includes(barre) && !fenetre && !/:id\/(tab_list_recycler_view|hub_toolbar|hub_pane)/.test(vu)) {
        affichee = adresseMontree(vu);
        if (affichee.includes(`127.0.0.1:${PORT}`)) break;
        // Un autre onglet est devant (celui du premier lancement) : il n'a pas d'historique, et le retour quitterait Chrome au lieu de la page.
        console.log(`Chrome montre « ${affichee} » : l'onglet de l'essai passe devant`);
        await page.bringToFront(); await pause(1000);
        continue;
      }
      // Un relevé vide ou pris trop tôt ne dit rien : on n'appuie que devant un écran de Chrome sans barre d'adresse.
      if (fenetre || vu.includes('package="com.android.chrome"')) { console.log(fenetre ? "fenêtre de Chrome écartée" : "grille d'onglets de Chrome fermée"); await retour(); }
      await pause(1000);
    }
    assert.ok(vu.includes(barre), "Chrome montre la page, avec sa barre d'adresse");
    assert.ok(affichee.includes(`127.0.0.1:${PORT}`), `Chrome montre l'onglet de l'essai (barre d'adresse : « ${affichee} »)`);
  };
  await mettreEnPlace();
  await demonstration("la démonstration est à l'écran");
  await photo("1-page");
  if (["tuer", "figer"].includes(process.env.MESURE)) {
    const vu = async (quoi, c) => console.log(`-- ${quoi}\n${await telephone.shell(c).catch((e) => e.message)}`);
    await vu("Chrome dépend de", "dumpsys activity p com.android.chrome | grep -iE -A8 'conProviders|Connected providers|app=ProcessRecord' | head -60");
    await vu("processus avant", "ps -A -o PID,NAME | grep -E 'chrome|gms|gapps|gservices'");
    if (process.env.MESURE === "tuer") await vu("services Google tués", "kill -9 $(pidof com.google.android.gms.persistent); echo fait");
    else await vu("services Google figés", "kill -STOP $(pidof com.google.android.gms.persistent); am broadcast -a android.intent.action.SIM_STATE_CHANGED --receiver-foreground -n com.google.android.gms/.chimera.GmsIntentOperationService\\$PersistentTrustedReceiver & sleep 1; echo fait");
    for (let i = 0; i < (process.env.MESURE === "tuer" ? 4 : 45); i++) { await pause(2000); const n = String(await telephone.shell("pidof com.android.chrome").catch((e) => e.message)).trim(); if (!n) { console.log(`Chrome a disparu après ${(i + 1) * 2} s, sans aucun appui`); break; } }
    await vu("processus après", "ps -A -o PID,NAME | grep -E 'chrome|gms|gapps|gservices'");
    await vu("journal", "logcat -d -b events -v time am_kill:I am_proc_died:I am_anr:I '*:S' | tail -40");
  }
  /** Appuie sur le retour du téléphone jusqu'à l'effet attendu, et dit combien d'appuis il a fallu. */
  const appuyer = async (max, fini) => { let n = 0; do { await retour(); n++; await pause(2500); } while (n < max && !fini(await etat())); return n; };
  await retour();
  await attendre("sans aucune feuille, un appui sur retour quitte la page", etat, (e) => e.adresse === DEPART);
  /** Combien d'appuis ce Chrome demande devant une boîte ouverte, sur une page nue ; `null` s'il s'est arrêté : ce n'est pas une mesure. */
  const mesurer = async () => {
    await contexte.route(NUE, (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE_NUE }));
    await aller(page, NUE);
    await page.getByRole("button", { name: "Ouvrir" }).click();
    await pause(700);
    const recent = await borner("la page nue répond", () => page.evaluate(() => "CloseWatcher" in window), 15000);
    const appuis = await appuyer(3, (e) => e.feuilles === 0 || e.adresse !== NUE);
    return page.isClosed() ? null : { recent, appuis };
  };
  let mesure = await mesurer();
  if (!mesure) {
    // La page à l'écran ne contient pas une ligne de TITAN. Une seule reprise, dans un Chrome neuf ; plus loin, un Chrome qui s'arrête est un échec.
    console.log("Chrome s'est arrêté devant la page nue : son journal, puis une seule reprise");
    console.log(String(await telephone.shell(JOURNAL_CHROME)));
    await borner("Chrome se ferme", () => contexte.close(), 15000).catch(() => {});
    await ouvrirChrome();
    await mettreEnPlace();
    mesure = await mesurer();
  }
  assert.ok(mesure, "Chrome s'est arrêté deux fois devant une page nue");
  const { recent, appuis } = mesure;
  console.log(`devant une boîte ouverte, sans TITAN, ce Chrome demande ${appuis} appui(s) ; CloseWatcher ${recent}`);
  assert.ok(recent ? appuis === 1 : appuis <= 2, "le bouton retour du téléphone fonctionne sur une page nue");
  await demonstration("la démonstration est de nouveau prête");

  await page.getByRole("button", { name: "Une feuille" }).click();
  const ouverte = await attendre("la feuille s'ouvre", etat, (e) => e.feuilles === 1);
  await pause(400); await photo("2-feuille");
  console.log(`la feuille a demandé ${await appuyer(appuis, (e) => e.feuilles === 0)} appui(s)`);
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
  await borner("Chrome se ferme", () => contexte.close(), 15000);
  console.log("PLT-01, Chrome Android : réussi");
} catch (erreur) {
  await telephone?.screenshot({ path: `${dossier}/echec.png` }).catch(() => {});
  // Ce que la page et le téléphone ont reçu : un échec doit dire d'où il vient, sans rejouer dix fois l'émulateur.
  const page = telephone && contexteOuvert?.pages().at(-1);
  const dire = async (quand) => console.log(quand, page && await borner("la page répond", () => page.evaluate(() => JSON.stringify({ adresse: location.href, feuilles: document.querySelectorAll("dialog[open]").length, etat: history.state, etapes: history.length, retours: window.retours, focus: document.hasFocus(), active: document.activeElement?.className })), 15000).catch((e) => e.message));
  await dire("dans la page :");
  console.log("onglets :", JSON.stringify(contexteOuvert?.pages().map((p) => p.url()) ?? []));
  for (const commande of [JOURNAL_CHROME, "dumpsys window | grep -E 'mCurrentFocus|mFocusedApp|InputMethod.*visible'", "dumpsys input | grep -iE 'KEYCODE|keyCode=|FocusedWindow' | tail -12", "uiautomator dump /sdcard/u.xml >/dev/null; grep -oE '(text|content-desc)=\"[^\"]+\"' /sdcard/u.xml | head -30"]) console.log(`$ ${commande}\n${await telephone?.shell(commande).catch((e) => e.message)}`);
  await telephone?.shell("input keyevent KEYCODE_BACK").catch(() => {});
  await pause(2500);
  await dire("après un second appui sur retour :");
  throw erreur;
} finally {
  if (telephone) await borner("le téléphone est rendu", () => telephone.close(), 15000).catch(() => {});
  serveur.kill();
}
// Un démarrage muet de Chrome est encore attendu par Playwright, sans fin : l'essai réussi s'arrête ici.
process.exit();
