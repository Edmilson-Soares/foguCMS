// Tema claro/escuro: o HeroUI lê a classe e o data-theme de <html>.
export type Theme = "light" | "dark";
const KEY = "fogucms.theme";

export function currentTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
  root.dataset.theme = theme;
  localStorage.setItem(KEY, theme);
}
