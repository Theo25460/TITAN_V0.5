// AID-04 : la page de secours se rouvre au retour du réseau, jamais sur un réseau qui clignote ni sous une personne qui s'en va
// (js/app/hors-ligne.js). Rechargée à ce moment-là, elle annulait le lien « Noter une séance » qui venait d'être touché.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function page() {
  const navigator = { onLine: false }, ecoutes = {}, vu = { rechargee: 0 };
  class Element { constructor(lien) { this.lien = lien; } closest() { return this.lien ? this : null; } }
  vm.runInNewContext(readFileSync(new URL("../js/app/hors-ligne.js", import.meta.url), "utf8"), {
    navigator, Element, window: {}, document: { querySelector: () => null }, location: { reload: () => { vu.rechargee++; } }, addEventListener: (nom, faire) => { ecoutes[nom] = faire; },
  });
  return { navigator, ecoutes, vu, toucher: (lien, touches = {}) => ecoutes.click({ defaultPrevented: false, target: new Element(lien), ...touches }) };
}

test("le retour du réseau rouvre l'adresse demandée, sauf s'il est déjà reparti", () => {
  const p = page();
  p.ecoutes.online();
  assert.equal(p.vu.rechargee, 0, "annoncé puis reparti : rien ne se recharge");
  p.navigator.onLine = true;
  p.ecoutes.online();
  assert.equal(p.vu.rechargee, 1);
});

test("un lien vient d'être touché : le retour du réseau n'annule pas ce choix ; revenue sur la page, elle se rouvre de nouveau", () => {
  const p = page();
  p.navigator.onLine = true;
  p.toucher(true);
  p.ecoutes.online();
  assert.equal(p.vu.rechargee, 0);
  p.ecoutes.pageshow();
  p.toucher(false);
  p.toucher(true, { ctrlKey: true });
  p.ecoutes.online();
  assert.equal(p.vu.rechargee, 1, "un texte touché ou un lien ouvert dans un autre onglet ne sont pas un départ");
});
