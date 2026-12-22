import { createContext, useContext, useEffect, type ReactNode } from "react"
import { applyTheme, resetTheme } from "./theme"

export interface Branding {
  systemName: string
  shortName: string
  tagline: string
  logoData: string
  primaryColor?: string
  accentColor?: string
}

const placeholderSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="%230F766E"/><path d="M22 12h4v8h8v4h-8v8h-4v-8h-8v-4h8v-8z" fill="%23FFFFFF"/></svg>'

export const defaultBranding: Branding = {
  systemName: "Dental Clinic",
  shortName: "DC",
  tagline: "Care for every smile",
  logoData: `data:image/svg+xml;utf8,${placeholderSvg}`,
}

const BrandingContext = createContext<Branding>(defaultBranding)

export function BrandingProvider({ children }: { children: ReactNode }) {
  const branding = defaultBranding

  useEffect(() => {
    if (branding.primaryColor || branding.accentColor) {
      applyTheme({
        ...(branding.primaryColor && { primary: branding.primaryColor }),
        ...(branding.accentColor && { accent: branding.accentColor }),
      })
    } else {
      resetTheme()
    }
  }, [branding.primaryColor, branding.accentColor])

  return (
    <BrandingContext.Provider value={branding}>
      {children}
    </BrandingContext.Provider>
  )
}

export function useBranding(): Branding {
  return useContext(BrandingContext)
}
