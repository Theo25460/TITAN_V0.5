// Print one sheet at a time. Without scripts the buttons stay hidden and the browser prints the three sheets.
(() => {
  const root = document.querySelector(".papers");
  if (!root) return;
  const reset = () => {
    root.removeAttribute("data-print-only");
    root.querySelector("[data-printing]")?.removeAttribute("data-printing");
  };
  for (const button of root.querySelectorAll("[data-print]")) {
    button.hidden = false;
    button.addEventListener("click", () => {
      reset();
      root.setAttribute("data-print-only", "");
      button.closest(".paper").setAttribute("data-printing", "");
      window.print();
    });
  }
  window.addEventListener("afterprint", reset);

  // The reader's own programme on the strength sheet: one row per exercise, one column per set.
  const own = root.querySelector("[data-own]");
  if (!own) return;
  own.hidden = false;
  const names = own.querySelector("[data-own-names]"), sets = own.querySelector("[data-own-sets]"), table = own.closest(".paper").querySelector("table");
  const blank = table.innerHTML, foot = own.closest(".paper").querySelector(".paper-foot"), credit = foot.textContent;
  const row = (tag, cells) => {
    const tr = document.createElement("tr");
    for (const text of cells) {
      const cell = document.createElement(tag);
      if (tag === "th") cell.scope = "col";
      cell.textContent = text;
      tr.append(cell);
    }
    return tr;
  };
  own.addEventListener("input", () => {
    const list = names.value.split("\n").map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 16), n = Number(sets.value);
    if (!list.length && n === 4) { table.innerHTML = blank; foot.textContent = credit; return; }
    const series = Array.from({ length: n }, (_, i) => `Série ${i + 1}`), head = document.createElement("thead"), body = document.createElement("tbody");
    head.append(row("th", ["Exercice", ...series, "Repos", "Note"]));
    for (let i = 0; i < 16; i++) body.append(row("td", [list[i] || "", ...Array(n + 2).fill("")]));
    table.replaceChildren(head, body);
    foot.textContent = "Modèle gratuit, titan-app.fr";
  });
})();
