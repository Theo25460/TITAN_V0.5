// The HTML contains all sport URLs. A query always searches every family locally.
(() => {
  const search = document.getElementById("catalog-search");
  if (!search) return;
  const input = search.querySelector("input");
  const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const families = Array.from(document.querySelectorAll(".catalog-family"), section => ({
    section,
    toggle: section.querySelector("[data-family-toggle]"),
    name: section.querySelector("h2").textContent,
    expanded: false,
    entries: Array.from(section.querySelectorAll(".pub-prose a"), link => ({
      link, terms: normalize(link.textContent)
    }))
  }));
  function filter() {
    const query = normalize(input.value);
    let count = 0;
    document.getElementById("contenu").classList.toggle("catalog-filtered", !!query);
    for (const {section, entries, toggle, name, expanded} of families) {
      const before = count;
      entries.forEach(({link, terms}, i) => {
        link.hidden = query ? !terms.includes(query) : !expanded && i >= 4;
        if (!link.hidden) count++;
      });
      section.hidden = count === before;
      if (toggle) {
        toggle.hidden = !!query || entries.length <= 4;
        toggle.setAttribute("aria-expanded", String(expanded));
        toggle.textContent = expanded ? "Réduire la liste" : "Voir les " + entries.length + " sports";
        toggle.setAttribute("aria-label", toggle.textContent + " · " + name);
      }
    }
    search.querySelector("[role=status]").textContent = query ? (count ? count + (count > 1 ? " sports" : " sport") : "Aucun sport trouvé. Essaie un autre nom.") : "";
  }
  families.forEach(family => family.toggle?.addEventListener("click", () => {
    family.expanded = !family.expanded;
    filter();
  }));
  input.addEventListener("input", filter);
  document.querySelectorAll('a[href^="#fam-"]').forEach(link => link.addEventListener("click", () => {
    input.value = "";
    filter();
  }));
  window.addEventListener("pageshow", filter);
  search.hidden = false;
  filter();
})();
