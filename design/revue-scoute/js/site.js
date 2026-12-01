/* La Revue Scoute — maquette : en-tête, pied de page, données de tournée et interactions.
   Toutes les dates, salles, coordonnées et chiffres de tournée sont des exemples. */
{
  const TEL = "03 88 00 00 00";
  const TEL_HREF = "tel:+33388000000";
  const MAIL = "billetterie@revuescoute.fr";

  const SALLES = {
    "Schiltigheim": { salle: "Salle des fêtes", acces: "Tram B, arrêt Mairie · parking gratuit après 19 h", lon: 7.75, lat: 48.61 },
    "Haguenau": { salle: "Théâtre municipal", acces: "Gare à 8 min à pied · parking Vieille-Île", lon: 7.79, lat: 48.82 },
    "Saverne": { salle: "Espace Rohan", acces: "Gare à 5 min à pied · parking du Château", lon: 7.36, lat: 48.74 },
    "Sélestat": { salle: "Les Tanzmatten", acces: "Gare à 12 min à pied · grand parking gratuit", lon: 7.45, lat: 48.26 },
    "Village-Neuf": { salle: "Le RiveRhin", acces: "Bus depuis Saint-Louis · parking gratuit sur place", lon: 7.57, lat: 47.61 }
  };

  // [date ISO, heure, ville, places restantes]
  const DATES = [
    ["2026-12-04", "20 h 30", "Schiltigheim", 20],
    ["2026-12-05", "20 h 30", "Schiltigheim", 64],
    ["2026-12-06", "15 h", "Schiltigheim", 0],
    ["2026-12-11", "20 h 30", "Schiltigheim", 8],
    ["2026-12-12", "20 h 30", "Schiltigheim", 140],
    ["2026-12-13", "15 h", "Schiltigheim", 96],
    ["2026-12-18", "20 h 30", "Schiltigheim", 180],
    ["2026-12-19", "20 h 30", "Schiltigheim", 35],
    ["2027-01-08", "20 h 30", "Schiltigheim", 210],
    ["2027-01-09", "20 h 30", "Schiltigheim", 150],
    ["2027-01-15", "20 h 30", "Schiltigheim", 18, "Soirée 25-35 ans"],
    ["2027-01-16", "20 h 30", "Schiltigheim", 120],
    ["2027-01-22", "20 h 30", "Sélestat", 260],
    ["2027-01-23", "20 h 30", "Sélestat", 44],
    ["2027-01-29", "20 h 30", "Haguenau", 190],
    ["2027-01-30", "20 h 30", "Haguenau", 75],
    ["2027-02-05", "20 h 30", "Village-Neuf", 230],
    ["2027-02-06", "20 h 30", "Village-Neuf", 20],
    ["2027-02-12", "20 h 30", "Sélestat", 300],
    ["2027-02-13", "20 h 30", "Sélestat", 160],
    ["2027-02-19", "20 h 30", "Saverne", 210],
    ["2027-02-20", "20 h 30", "Saverne", 12]
  ].map(([iso, heure, ville, places, special], i) => {
    const d = new Date(iso + "T12:00:00");
    return {
      id: "d" + i, iso, heure, ville, places, special, d,
      jour: d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""),
      jourLong: d.toLocaleDateString("fr-FR", { weekday: "long" }),
      num: String(d.getDate()).padStart(2, "0"),
      mois: d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", ""),
      moisLong: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
      ...SALLES[ville]
    };
  });

  const dispo = (p) =>
    p === 0 ? { txt: "Complet", cls: "badge-gris" } :
    p <= 20 ? { txt: `Plus que ${p} places`, cls: "" } :
    p <= 60 ? { txt: "Dernières places", cls: "badge-rouge" } :
    { txt: "Places disponibles", cls: "badge-ligne" };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icTel = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>';

  const page = document.body.dataset.page;
  const NAV = [
    ["dates-billets.html", "Dates & billets", "dates"],
    ["index.html#spectacle", "Le spectacle", "spectacle"],
    ["index.html#troupe", "La troupe", "troupe"],
    ["index.html#anciennes", "Les anciennes Revues", "anciennes"],
    ["bretzelwiller.html", "Bretzelwiller", "bretzelwiller"],
    ["index.html#journal", "Le Journal", "journal"]
  ];
  const liens = NAV.map(([href, label, key]) => `<a href="${href}"${key === page ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  const prochaine = DATES.find((x) => x.places > 0);

  /* ---------- En-tête ---------- */
  document.getElementById("entete").innerHTML = `
    <div class="utilitaire"><div class="wrap">
      <span>Billetterie : <a href="${TEL_HREF}"><strong>${TEL}</strong></a> · du mardi au vendredi, 14 h – 18 h</span>
      <nav aria-label="Réseaux sociaux"><a href="#">TikTok</a><a href="#">Instagram</a><a href="#">Facebook</a><a href="#">YouTube</a></nav>
    </div></div>
    <header class="entete"><div class="wrap">
      <a class="logo" href="index.html" aria-label="La Revue Scoute, accueil"><small>La Revue</small><span>Scoute</span></a>
      <nav class="nav" aria-label="Navigation principale">${liens}</nav>
      <div class="entete-actions">
        <a class="btn btn-reserver" href="dates-billets.html#dates">Réserver</a>
        <button class="burger" type="button" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="menu-mobile"><span></span></button>
      </div>
    </div></header>
    <div class="menu-mobile" id="menu-mobile" role="dialog" aria-modal="true" aria-label="Menu" hidden>
      <div class="menu-haut">
        <a class="logo" href="index.html"><small>La Revue</small><span>Scoute</span></a>
        <button class="fermer" type="button" aria-label="Fermer le menu">×</button>
      </div>
      <nav aria-label="Navigation principale">${liens}</nav>
      <a class="btn btn-grand" href="dates-billets.html#dates">Réserver ma place</a>
      <div class="menu-tel">Réserver par téléphone<a href="${TEL_HREF}">${TEL}</a>du mardi au vendredi, 14 h – 18 h</div>
    </div>
    <div class="barre-reserver" role="region" aria-label="Réservation rapide">
      <div class="info"><strong>Dès 17 €</strong>Prochaine : ${prochaine.jour} ${Number(prochaine.num)} ${prochaine.mois} · ${prochaine.ville}</div>
      <a class="tel" href="${TEL_HREF}" aria-label="Appeler la billetterie au ${TEL}">${icTel}</a>
      <a class="btn" href="dates-billets.html#dates">Réserver</a>
    </div>`;

  const menu = document.getElementById("menu-mobile");
  const burger = document.querySelector(".burger");
  const ouvrir = (o) => { menu.hidden = !o; burger.setAttribute("aria-expanded", o); document.body.style.overflow = o ? "hidden" : ""; if (o) menu.querySelector(".fermer").focus(); else burger.focus(); };
  burger.addEventListener("click", () => ouvrir(true));
  menu.querySelector(".fermer").addEventListener("click", () => ouvrir(false));
  menu.querySelectorAll("nav a, .btn").forEach((a) => a.addEventListener("click", () => ouvrir(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) ouvrir(false); });

  /* ---------- Pied de page ---------- */
  document.getElementById("pied").innerHTML = `
    <footer class="pied band"><div class="wrap">
      <div>
        <a class="logo" href="index.html"><small>La Revue</small><span>Scoute</span></a>
        <p style="margin-top:18px">Billetterie et renseignements</p>
        <a class="pied-tel" href="${TEL_HREF}">${TEL}</a>
        <p>Du mardi au vendredi, 14 h – 18 h<br><a href="mailto:${MAIL}">${MAIL}</a></p>
        <div class="reseaux" aria-label="Réseaux sociaux"><a href="#">TikTok</a><a href="#">Instagram</a><a href="#">Facebook</a><a href="#">YouTube</a></div>
      </div>
      <div><h3>Le spectacle</h3><ul>
        <li><a href="dates-billets.html">Dates & billets</a></li><li><a href="index.html#troupe">La troupe</a></li>
        <li><a href="index.html#anciennes">Les anciennes Revues</a></li><li><a href="bretzelwiller.html">Bretzelwiller</a></li><li><a href="index.html#journal">Le Journal</a></li></ul></div>
      <div><h3>Pratique</h3><ul>
        <li><a href="#">Espace presse</a></li><li><a href="#">Groupes et entreprises</a></li><li><a href="index.html#cadeau">Offrir la Revue</a></li>
        <li><a href="#">Accessibilité des salles</a></li><li><a href="#">Mentions légales</a></li></ul></div>
      <div class="mentions"><span>© 2026 La Revue Scoute · Revue satirique alsacienne</span><span>Maquette : dates, salles et coordonnées données à titre d'exemple.</span></div>
    </div></footer>`;

  /* ---------- Carrousels ---------- */
  document.querySelectorAll("[data-carrousel]").forEach((c) => {
    const piste = c.querySelector(".piste");
    const pas = () => (piste.firstElementChild?.getBoundingClientRect().width || 300) + 16;
    c.querySelector("[data-prec]")?.addEventListener("click", () => piste.scrollBy({ left: -pas(), behavior: "smooth" }));
    c.querySelector("[data-suiv]")?.addEventListener("click", () => piste.scrollBy({ left: pas(), behavior: "smooth" }));
    piste.tabIndex = 0;
    piste.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); piste.scrollBy({ left: pas(), behavior: "smooth" }); }
      if (e.key === "ArrowLeft") { e.preventDefault(); piste.scrollBy({ left: -pas(), behavior: "smooth" }); }
    });
  });

  /* ---------- Boutons à bascule (montant cadeau…) ---------- */
  document.querySelectorAll("[data-bascule]").forEach((g) => g.addEventListener("click", (e) => {
    const b = e.target.closest(".puce"); if (!b) return;
    g.querySelectorAll(".puce").forEach((x) => x.setAttribute("aria-pressed", x === b));
  }));

  /* ---------- Formulaires de démonstration ---------- */
  document.querySelectorAll("form[data-demo]").forEach((f) => f.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = f.querySelector(".confirmation");
    if (out) { out.hidden = false; out.textContent = f.dataset.demo; }
  }));

  /* ---------- Accueil : 3 prochaines dates ---------- */
  const billets = document.getElementById("prochaines");
  if (billets) {
    billets.innerHTML = DATES.filter((x) => x.places > 0).slice(0, 3).map((x) => {
      const b = dispo(x.places);
      return `<article class="billet">
        <div class="talon"><span class="jour">${esc(x.jour)}</span><span class="num">${x.num}</span><span class="mois">${esc(x.mois)}</span></div>
        <div class="billet-corps">
          <h3>${esc(x.ville)}</h3>
          <p class="salle">${esc(x.salle)} · ${esc(x.heure)}</p>
          <div><span class="badge ${b.cls}">${esc(b.txt)}</span></div>
          <div class="ligne"><span class="nowrap">dès 17 €</span><a class="btn" href="dates-billets.html?date=${x.id}#dates">Réserver</a></div>
        </div></article>`;
    }).join("");
  }

  /* ---------- Page Dates & billets ---------- */
  const liste = document.getElementById("liste-dates");
  if (liste) {
    const villes = Object.keys(SALLES);
    const moisListe = [...new Map(DATES.map((x) => [x.iso.slice(0, 7), x.moisLong])).entries()];
    const etat = { ville: "Toutes", mois: "Tous", choisie: null };

    const fv = document.getElementById("filtre-ville");
    fv.innerHTML = ["Toutes", ...villes].map((v) => `<button type="button" class="puce" aria-pressed="${v === "Toutes"}" data-v="${esc(v)}">${esc(v)}</button>`).join("");
    const fm = document.getElementById("filtre-mois");
    fm.innerHTML = `<option value="Tous">Tous les mois</option>` + moisListe.map(([k, l]) => `<option value="${k}">${esc(l.charAt(0).toUpperCase() + l.slice(1))}</option>`).join("");

    // Carte schématique de l'Alsace
    const px = (lon) => ((lon - 6.78) * 0.665 * 100 / 1.0).toFixed(1);
    const py = (lat) => ((49.12 - lat) * 100).toFixed(1);
    const contour = [[7.95,49.05],[8.22,48.97],[8.08,48.78],[7.96,48.6],[7.8,48.47],[7.7,48.28],[7.6,48.1],[7.55,47.9],[7.52,47.7],[7.59,47.58],[7.45,47.46],[7.2,47.47],[7.0,47.58],[6.86,47.76],[6.95,47.97],[7.06,48.15],[7.1,48.35],[7.05,48.52],[7.1,48.66],[7.0,48.82],[7.3,48.96],[7.62,49.06]];
    const rhin = [[8.22,48.97],[8.08,48.78],[7.96,48.6],[7.8,48.47],[7.7,48.28],[7.6,48.1],[7.55,47.9],[7.52,47.7],[7.59,47.58]];
    const pts = (a) => a.map(([lo, la]) => `${px(lo)},${py(la)}`).join(" ");
    document.getElementById("carte").innerHTML = `
      <svg viewBox="-6 -4 112 176" role="img" aria-label="Carte schématique de l'Alsace avec les villes de la tournée">
        <polygon points="${pts(contour)}" fill="#EFE6D6" stroke="#1A1A1A" stroke-width="1" stroke-linejoin="round"/>
        <polyline points="${pts(rhin)}" fill="none" stroke="#5B7F9A" stroke-width="2.2" stroke-linecap="round"/>
        <text x="${+px(8.02) + 3}" y="${py(48.2)}" font-size="5.5" fill="#3D5C73" font-style="italic" font-family="Source Sans 3, sans-serif">Rhin</text>
        <text x="${px(7.35)}" y="${py(48.05)}" font-size="5" fill="#574F47" font-family="Source Sans 3, sans-serif">Vosges</text>
        ${villes.map((v) => {
          const s = SALLES[v]; const droite = v !== "Village-Neuf" && v !== "Haguenau" && v !== "Schiltigheim";
          return `<g class="ville-pt" data-v="${esc(v)}" tabindex="0" role="button" aria-label="Filtrer : ${esc(v)}">
            <circle cx="${px(s.lon)}" cy="${py(s.lat)}" r="3.6"/>
            <text x="${+px(s.lon) + (droite ? 5 : -5)}" y="${+py(s.lat) + 2}" text-anchor="${droite ? "start" : "end"}">${esc(v)}</text></g>`;
        }).join("")}
      </svg>`;

    const tarifSel = document.getElementById("tarif");
    const qte = document.getElementById("qte");
    const totalEl = document.getElementById("total");
    const recap = document.getElementById("recap");
    const majTotal = () => {
      const opt = tarifSel.selectedOptions[0];
      const prix = +opt.dataset.prix, parDeux = opt.dataset.duo === "1";
      const n = +qte.value;
      const remise = document.getElementById("promo-msg").classList.contains("ok") ? 0.9 : 1;
      const brut = parDeux ? Math.ceil(n / 2) * prix : n * prix;
      totalEl.textContent = (brut * remise).toFixed(remise === 1 ? 0 : 2).replace(".", ",") + " €";
    };

    const rendre = () => {
      const res = DATES.filter((x) => (etat.ville === "Toutes" || x.ville === etat.ville) && (etat.mois === "Tous" || x.iso.startsWith(etat.mois)));
      document.getElementById("compte").textContent = `${res.length} représentation${res.length > 1 ? "s" : ""}${etat.ville !== "Toutes" ? " à " + etat.ville : ""}`;
      liste.innerHTML = res.length ? res.map((x) => {
        const b = dispo(x.places);
        const complet = x.places === 0;
        return `<li class="date-ligne${etat.choisie === x.id ? " selection" : ""}" id="${x.id}">
          <div class="cal"><span>${esc(x.jour)}</span><b>${x.num}</b><span>${esc(x.mois)} ${x.iso.slice(0, 4)}</span></div>
          <h3>${esc(x.ville)} <small class="nowrap">${esc(x.heure)}</small></h3>
          <p><strong>${esc(x.salle)}</strong>${x.special ? ` · <span class="badge badge-rouge">${esc(x.special)}</span>` : ""}</p>
          <p class="acces">${esc(x.acces)}</p>
          <div class="actions"><span class="badge ${b.cls}">${esc(b.txt)}</span>
            ${complet ? `<button class="btn btn-ligne" type="button" data-attente>Liste d'attente</button>` : `<button class="btn" type="button" data-choisir="${x.id}">Réserver</button>`}</div>
        </li>`;
      }).join("") : `<li class="vide">Pas de représentation pour ce choix. Essayez un autre mois, ou laissez-nous votre e-mail en bas de page : on vous prévient.</li>`;
      fv.querySelectorAll(".puce").forEach((p) => p.setAttribute("aria-pressed", p.dataset.v === etat.ville));
      document.querySelectorAll(".ville-pt").forEach((g) => g.classList.toggle("actif", g.dataset.v === etat.ville));
    };

    const choisir = (id, defiler) => {
      const x = DATES.find((d) => d.id === id); if (!x || !x.places) return;
      etat.choisie = id;
      recap.innerHTML = `<b>${esc(x.jourLong)} ${Number(x.num)} ${esc(x.moisLong)}</b>${esc(x.ville)} · ${esc(x.salle)} · <span class="nowrap">${esc(x.heure)}</span>`;
      document.getElementById("continuer").disabled = false;
      rendre();
      if (defiler) document.getElementById("reservation").scrollIntoView({ behavior: "smooth", block: "start" });
    };

    fv.addEventListener("click", (e) => { const p = e.target.closest(".puce"); if (p) { etat.ville = p.dataset.v; rendre(); } });
    fm.addEventListener("change", () => { etat.mois = fm.value; rendre(); });
    document.getElementById("carte").addEventListener("click", (e) => { const g = e.target.closest(".ville-pt"); if (g) { etat.ville = etat.ville === g.dataset.v ? "Toutes" : g.dataset.v; rendre(); } });
    document.getElementById("carte").addEventListener("keydown", (e) => { const g = e.target.closest(".ville-pt"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); g.dispatchEvent(new Event("click", { bubbles: true })); } });
    liste.addEventListener("click", (e) => {
      const b = e.target.closest("[data-choisir]"); if (b) choisir(b.dataset.choisir, true);
      const a = e.target.closest("[data-attente]"); if (a) { a.textContent = "Vous êtes sur la liste"; a.disabled = true; }
    });
    document.querySelectorAll(".stepper button").forEach((b) => b.addEventListener("click", () => {
      qte.value = Math.min(10, Math.max(1, +qte.value + +b.dataset.pas)); majTotal();
    }));
    tarifSel.addEventListener("change", majTotal);
    document.getElementById("form-promo").addEventListener("submit", (e) => {
      e.preventDefault();
      const code = document.getElementById("code-promo").value.trim().toUpperCase();
      const msg = document.getElementById("promo-msg");
      msg.hidden = false;
      if (code === "BRETZEL") { msg.className = "message-promo ok"; msg.textContent = "Code BRETZEL appliqué : 10 % de remise. Le maire est furieux."; }
      else { msg.className = "message-promo ko"; msg.textContent = code ? "Ce code n'existe pas (ou plus). Essayez BRETZEL pour la démonstration." : "Saisissez un code."; }
      majTotal();
    });
    document.getElementById("continuer").addEventListener("click", () => {
      const c = document.getElementById("confirmation-resa"); c.hidden = false;
      c.textContent = "Étape suivante : paiement sécurisé (non inclus dans la maquette).";
    });

    if (window.innerWidth >= 1080) document.querySelector(".carte-alsace").open = true;
    const q = new URLSearchParams(location.search).get("date");
    rendre(); majTotal();
    choisir(q || DATES.find((x) => x.places > 0).id, false);
  }
}
