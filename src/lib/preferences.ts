// Pilihan tampilan disimpan di cookie supaya server langsung merender versi yang benar.

export const THEME_COOKIE = "theme";
export const SIDEBAR_COOKIE = "sidebar";
export const PROJECT_PANEL_COOKIE = "project_panel";

export type Theme = "light" | "dark";

export function savePreference(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  savePreference(THEME_COOKIE, theme);
}
