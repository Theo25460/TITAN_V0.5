// The destinations and names are ordinary links, including when scripts are off.
(() => {
  const worlds = document.querySelector(".pub-realms");
  if (worlds) {
    const reveal = () => worlds.classList.add("is-near");
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          reveal();
          observer.disconnect();
        }
      }, { rootMargin: "0px" });
      observer.observe(worlds);
    } else reveal();
  }
})();
