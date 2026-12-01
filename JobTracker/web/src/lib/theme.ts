import type { Theme } from "./types";

/** Theme is a per-device setting ("Remembered on this device."), so it lives in localStorage. */
export const THEME_KEY = "jt-theme";

export function readTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "dark" || v === "system" ? v : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme: Theme): void {
  if (theme === "light") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage blocked: theme still applies for this visit */
  }
}

/** Runs before first paint so the saved theme shows without a flash. */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="dark"||t==="system")document.documentElement.dataset.theme=t}catch(e){}`;
