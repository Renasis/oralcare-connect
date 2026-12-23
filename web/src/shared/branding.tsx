import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "./firebase"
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
  shortName: "Dental",
  tagline: "",
  logoData: `data:image/svg+xml;utf8,${placeholderSvg}`,
  primaryColor: "#0F766E",
  accentColor: "#0EA5E9",
}

const SETTINGS_DOC = "system/settings"

let layoutOwnsTitle = false
export function setLayoutOwnsTitle(value: boolean) {
  layoutOwnsTitle = value
}

function normalizeBranding(data: Record<string, unknown> | undefined): Branding {
  if (!data) return defaultBranding
  const getStr = (key: keyof Branding, fallback: string) =>
    typeof data[key] === "string" && (data[key] as string).length > 0 ? (data[key] as string) : fallback
  return {
    systemName: getStr("systemName", defaultBranding.systemName),
    shortName: getStr("shortName", defaultBranding.shortName),
    tagline: typeof data.tagline === "string" ? data.tagline : defaultBranding.tagline,
    logoData: getStr("logoData", defaultBranding.logoData),
    primaryColor: getStr("primaryColor", defaultBranding.primaryColor as string),
    accentColor: getStr("accentColor", defaultBranding.accentColor as string),
  }
}

const BrandingContext = createContext<Branding>(defaultBranding)

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<Branding>(defaultBranding)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, SETTINGS_DOC),
      (snap) => {
        setBranding(snap.exists() ? normalizeBranding(snap.data()) : defaultBranding)
      },
      () => {
        setBranding(defaultBranding)
      },
    )
    return () => unsubscribe()
  }, [])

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

  useEffect(() => {
    if (!layoutOwnsTitle) {
      document.title = branding.systemName
    }
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!link) {
      link = document.createElement("link")
      link.rel = "icon"
      document.head.appendChild(link)
    }
    const type =
      branding.logoData.startsWith("data:image/svg") ? "image/svg+xml" :
      branding.logoData.startsWith("data:image/jpeg") ? "image/jpeg" :
      branding.logoData.startsWith("data:image/webp") ? "image/webp" :
      "image/png"
    link.type = type
    link.href = branding.logoData
  }, [branding.systemName, branding.logoData])

  return (
    <BrandingContext.Provider value={branding}>
      {children}
    </BrandingContext.Provider>
  )
}

export function useBranding(): Branding {
  return useContext(BrandingContext)
}