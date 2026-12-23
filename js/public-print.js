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
})();
