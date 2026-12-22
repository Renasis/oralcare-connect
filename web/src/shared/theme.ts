/**
 * Runtime theme override helpers.
 *
 * The default theme values live in `web/src/index.css` (the one file with
 * the theme variables). These helpers let system settings change the
 * primary and accent colors at runtime by updating the CSS custom
 * properties on the document root.
 */

export interface ThemeOverride {
  primary?: string
  accent?: string
}

export function applyTheme(overrides: ThemeOverride): void {
  if (overrides.primary !== undefined) {
    document.documentElement.style.setProperty('--brand-primary', overrides.primary)
  }
  if (overrides.accent !== undefined) {
    document.documentElement.style.setProperty('--brand-accent', overrides.accent)
  }
}

export function resetTheme(): void {
  document.documentElement.style.removeProperty('--brand-primary')
  document.documentElement.style.removeProperty('--brand-accent')
}
