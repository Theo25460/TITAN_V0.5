/* TITAN — l'arrivée depuis un lien de défi. Le lien ne porte qu'un long jeton au hasard, jamais une donnée personnelle, et le serveur ne
   rend aucun prénom (supabase/migrations/20261029160000_duel_links.sql). La page montre les règles, puis demande un compte s'il en faut
   un ; on rejoint seulement en touchant le bouton. Un lien faux, servi, expiré ou retiré donne la même phrase. Ni XP ni crédit. */
(function () {
  "use strict";
  const root = /** @type {any} */ (window), UI = root.TitanUI, { ecrire, esc } = UI, T = (cle, vars) => UI.texte(`communaute.lienDefi.${cle}`, vars);
  const F = () => root.TitanFormat;
  const zone = () => document.getElementById("defi");
  const REFUS = ["LINK_INVALID", "LINK_OWN_CHALLENGE", "CHALLENGE_FULL", "ACCOUNT_SUSPENDED", "SOCIAL_RATE_LIMIT"];
  /** Chaque route de la cordée traverse un monde de l'Aventure : son paysage accueille l'invité. */
  const VUES = { aube: "valley", marees: "archipelago", forge: "forge", aurores: "aurora" };
  const jeton = new URLSearchParams(location.search).get("t") || "";
  const valide = /^[0-9a-f]{64}$/.test(jeton);
  let envoi = false, passage = 0;

  const montrer = (html) => { const el = zone(); if (!el) return; el.innerHTML = html; el.setAttribute("aria-busy", "false"); };
  const titre = (texte) => { const h = document.querySelector("#contenu > header h1"); if (h) h.textContent = texte; };
  const compte = () => { const id = root.state?.user?.id; return Boolean(id) && !String(id).startsWith("guest_"); };
  const jour = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); };
  const suite = encodeURIComponent(`/defi?t=${jeton}`);
  const lignes = (textes) => `<ul class="cm-lignes">${textes.filter(Boolean).map((x) => `<li class="t-secondaire">${ecrire(x)}</li>`).join("")}</ul>`;

  /** « Ce défi est terminé. » : le serveur donne la même réponse à tous les liens qui ne servent plus. */
  function fini() {
    titre(T("titre"));
    montrer(`<div class="cm-defi" data-defi-invalid><p class="t-titre">${ecrire(T("termine"))}</p><p class="t-texte">${ecrire(T("dejaServi"))}</p>${UI.bouton({ libelle: T("decouvrir"), href: "/" })}</div>`);
  }
  function enPanne() {
    titre(T("titre"));
    montrer(`<div data-defi-panne>${UI.bandeau({ texte: T("panne"), action: UI.texte("commun.reessayer"), ton: "erreur" })}</div>`);
  }

  /** Avec un compte, un seul bouton rejoint. Sans compte, on en crée un et l'on revient ici. */
  const boutons = (libelle) => `<div class="cm-defi-pied"><p class="t-secondaire" role="status" data-defi-notice></p>${compte()
    ? UI.bouton({ libelle, attrs: { "data-defi-join": "" } })
    : `${UI.bouton({ libelle: T("creer"), href: `/login?mode=signup&next=${suite}`, attrs: { "data-defi-signup": "" } })}${UI.bouton({ libelle: T("connexion"), genre: "second", href: `/login?next=${suite}`, attrs: { "data-defi-login": "" } })}`}</div>`;

  function defi(p) {
    const valeur = p.metric === "effort_minutes" ? F().duration(p.target) : p.metric === "distance_km" ? F().distance(p.target) : UI.texte(`communaute.${p.metric === "active_days" ? "jours" : "seances"}`, { n: Number(p.target) });
    const sport = p.sport ? root.TitanSports?.label?.(p.sport) || p.sport : "";
    titre(T("titre"));
    montrer(`<article class="cm-defi" data-defi-card>
      <div class="cm-defi-tete"><h2 class="t-titre">${esc(p.title)}</h2><p class="t-texte">${ecrire(T(sport ? "objectifSport" : "objectif", { valeur, sport: String(sport).toLowerCase(), jour: jour(p.endsAt) }))}</p><p class="t-secondaire">${ecrire(T("participants", { n: Math.max(1, Number(p.participants) || 1) }))}</p></div>
      ${lignes([p.metric === "effort_minutes" ? UI.texte("communaute.nouveau.limite") : "", T("apres"), T("voient")])}
      ${boutons(T("relever"))}</article>`);
  }

  function cordee(p) {
    const C = root.TitanCordee, route = C?.ROUTES?.[p.route], allure = C?.PACES?.[p.pace], vue = VUES[p.route];
    titre(T("titreCordee"));
    montrer(`<article class="cm-defi" data-defi-card data-defi-cordee>
      ${vue ? `<img class="cm-paysage" src="/assets/renaissance/${vue}-small.webp" srcset="/assets/renaissance/${vue}-xs.webp 480w, /assets/renaissance/${vue}-small.webp 800w" sizes="(min-width: 1100px) 640px, 100vw" alt="" width="800" height="450" decoding="async">` : ""}
      <div class="cm-defi-tete"><h2 class="t-titre">${esc(p.title)}</h2>${route ? `<p class="t-texte">${esc(route.intro)}</p>` : ""}<p class="t-texte">${ecrire(T("longueurs", { n: F().number(p.target), jour: jour(p.endsAt) }))}</p><p class="t-secondaire">${ecrire([T("membres", { n: Math.max(1, Number(p.participants) || 1) }), allure ? T("allure", { nom: allure.label.toLowerCase() }) : ""].filter(Boolean).join(", "))}</p></div>
      ${lignes([UI.texte("communaute.cordee.compterJour"), UI.texte("communaute.cordee.compterDeux"), UI.texte("communaute.cordee.compterSports"), T("voientCordee"), UI.texte("communaute.cordee.compterAutres")])}
      ${boutons(T("rejoindre"))}</article>`);
  }

  async function rejoindre() {
    if (envoi) return;
    if (!(await root.TitanNom.avant()) || envoi) return;
    envoi = true;
    const note = document.querySelector("[data-defi-notice]"), bouton = /** @type {HTMLButtonElement | null} */ (document.querySelector("[data-defi-join]")), libelle = bouton?.textContent || "";
    const dire = (cle) => { if (note) note.textContent = cle ? T(cle) : ""; if (bouton) { bouton.disabled = false; bouton.removeAttribute("aria-busy"); bouton.textContent = libelle; } };
    if (bouton) { bouton.disabled = true; bouton.setAttribute("aria-busy", "true"); bouton.textContent = T("instant"); }
    if (note) note.textContent = "";
    try {
      const client = root.titanClient || (await root.waitForTitanSupabase?.(8000));
      const { error } = await client.rpc("titan_challenge_link_accept_v1", { p_token: jeton });
      if (error) {
        const code = REFUS.find((k) => String(error.message || "").includes(k));
        if (code === "LINK_INVALID") return fini();
        return dire(code || "refus");
      }
      UI.message({ texte: T(document.querySelector("[data-defi-cordee]") ? "encorde" : "releve") });
      location.assign("/social?vue=defis");
    } catch {
      dire("refus");
    } finally { envoi = false; }
  }

  async function demarrer() {
    if (!zone()) return;
    if (!valide) return fini();
    const tour = ++passage;
    if (!zone().childElementCount) zone().innerHTML = UI.squelette({ nombre: 3 });
    let reponse = null;
    try {
      const client = root.titanClient || (await root.waitForTitanSupabase?.(8000));
      reponse = client ? await client.rpc("titan_challenge_link_preview_v1", { p_token: jeton }) : null;
    } catch { reponse = null; }
    if (tour !== passage) return;
    // Une lecture ratée n'est pas un défi terminé : on le dit et l'on peut réessayer.
    if (!reponse || reponse.error) return enPanne();
    if (reponse.data?.valid !== true) return fini();
    if (reponse.data.kind === "cordee") cordee(reponse.data); else defi(reponse.data);
  }
  document.addEventListener("click", (e) => {
    const cible = e.target instanceof Element ? e.target : null;
    if (cible?.closest("[data-defi-join]")) void rejoindre();
    if (cible?.closest("[data-bandeau-action]")) { montrer(UI.squelette({ nombre: 3 })); void demarrer(); }
  });
  window.addEventListener("titan:account-changed", () => { if (valide && document.querySelector("[data-defi-card]")) void demarrer(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer, { once: true }); else void demarrer();
})();
