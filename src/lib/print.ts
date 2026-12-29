/** Opens the browser's print window, where "Save as PDF" lives. Prints on white whatever theme is on. */
export function printPage() {
  const root = document.documentElement, theme = root.dataset.theme;
  root.dataset.theme = "light";
  addEventListener("afterprint", () => { if (theme) root.dataset.theme = theme; else delete root.dataset.theme; }, { once: true });
  print();
}
