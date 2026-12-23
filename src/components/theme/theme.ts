export type Appearance = "light" | "dark" | "system";
export const appearanceKey = "evolvyn-appearance";
export function parseAppearance(value: unknown): Appearance {
  return value === "light" || value === "dark" ? value : "system";
}
// Static, trusted bootstrap only. The per-request CSP nonce authorizes this script.
export const appearanceBootstrap = `(()=>{let mode='system';try{const saved=localStorage.getItem('evolvyn-appearance');if(saved==='light'||saved==='dark')mode=saved;}catch{}const theme=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;document.documentElement.dataset.theme=theme;document.documentElement.dataset.appearance=mode;})();`;
