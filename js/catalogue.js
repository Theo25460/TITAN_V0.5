// The complete list is server-rendered. Filtering never sends a query.
(() => {
  const search = document.getElementById("catalog-search");
  if (!search) return;
  const input = search.querySelector("input");
  const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const families = Array.from(document.querySelectorAll(".catalog-family"), section => ({
    section,
    entries: Array.from(section.querySelectorAll(".pub-prose a"), link => ({
      link, terms: normalize(link.textContent)
    }))
  }));
  function filter() {
    const query = normalize(input.value);
    let count = 0;
    document.getElementById("contenu").classList.toggle("catalog-filtered", !!query);
    for (const {section, entries} of families) {
      const before = count;
      for (const {link, terms} of entries) {
        link.hidden = !terms.includes(query);
        if (!link.hidden) count++;
      }
      section.hidden = count === before;
    }
    search.querySelector("[role=status]").textContent = query ? (count ? count + (count > 1 ? " sports" : " sport") : "Aucun sport trouvé. Essaie un autre nom.") : "";
  }
  input.addEventListener("input", filter);
  document.querySelectorAll('a[href^="#fam-"]').forEach(link => link.addEventListener("click", () => {
    input.value = "";
    filter();
  }));
  search.hidden = false;
  filter();
})();
