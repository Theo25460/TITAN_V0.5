// Purely local, no form submission, storage, network calls or analytics payload.
(() => {
  const editor = document.querySelector("[data-load-editor]");
  const list = editor.querySelector("[data-series]");
  const add = editor.querySelector("[data-add]");
  const output = editor.querySelector("output");
  const template = list.firstElementChild.cloneNode(true);
  const kg = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
  /* « 1 500 » : l'espace des milliers, simple ou insécable, se lit ; deux nombres séparés restent refusés. */
  const typed = field => {
    const text = field.value.trim();
    return (/^[1-9]\d{0,2}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?$/.test(text) ? text.replace(/[ \u00a0\u202f]/g, "") : text).replace(",", ".");
  };
  function calculate() {
    let count = 0, centiKg = 0, error = "";
    for (const row of list.children) {
      const [reps, load] = row.querySelectorAll("input");
      const r = typed(reps), w = typed(load);
      const blank = !r && !w;
      const validCount = /^[1-9]\d{0,3}$/.test(r);
      const validWeight = /^\d{1,4}(?:\.\d{1,2})?$/.test(w) && Number(w) > 0;
      reps.setAttribute("aria-invalid", String(!blank && !validCount));
      load.setAttribute("aria-invalid", String(!blank && !validWeight));
      if (blank) continue;
      if (!validCount || !validWeight) {
        error ||= "Série " + row.firstElementChild.textContent + (validCount
          ? " — indique une charge positive en kg, par exemple 42,5 (deux décimales au maximum)."
          : " — indique un nombre entier de répétitions entre 1 et 9 999.");
        continue;
      }
      count += Number(r);
      centiKg += Number(r) * Math.round(Number(w) * 100);
    }
    output.textContent = error || (count ? kg.format(centiKg / 100) + " kg, " + count +
      (count === 1 ? " répétition" : " répétitions") : "Renseigne au moins une série.");
  }
  function refresh() {
    Array.from(list.children).forEach((row, i) => {
      const number = i + 1;
      row.firstElementChild.textContent = number;
      const [reps, load] = row.querySelectorAll("input");
      reps.setAttribute("aria-label", "Répétitions, série " + number);
      load.setAttribute("aria-label", "Charge totale en kg, série " + number);
      const remove = row.querySelector("button");
      remove.setAttribute("aria-label", "Retirer la série " + number);
      remove.disabled = list.children.length === 1;
    });
    add.disabled = list.children.length >= 30;
    calculate();
  }
  function append() {
    const row = template.cloneNode(true);
    row.querySelectorAll("input").forEach(field => { field.value = ""; });
    list.append(row);
    refresh();
    row.querySelector("input").focus();
  }
  list.addEventListener("input", calculate);
  list.addEventListener("click", event => {
    const remove = event.target.closest("button");
    if (!remove || list.children.length === 1) return;
    const row = remove.parentElement;
    const next = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    refresh();
    next.querySelector("input").focus();
  });
  add.addEventListener("click", append);
  editor.querySelector("[data-clear]").addEventListener("click", () => { list.replaceChildren(); append(); });
  editor.hidden = false;
  refresh();
})();
