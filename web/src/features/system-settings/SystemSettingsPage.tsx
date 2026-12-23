import { useCallback, useEffect, useRef, useState } from "react"
import type { ChangeEvent, FormEvent } from "react"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { FormField } from "@/shared/components/FormField"
import { Card } from "@/shared/components/Card"
import { Loading } from "@/shared/components/Loading"
import { ErrorState } from "@/shared/components/ErrorState"
import { Dialog } from "@/shared/components/Dialog"
import { getSettings, resetSettings, updateSettings } from "./api"
import { defaultSettings, type SystemSettings } from "./types"

const LOGO_MAX_BYTES = 200 * 1024
const LOGO_MAX_DIMENSION = 256
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"]
const MIN_CONTRAST = 3

function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  const value = match[1]
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]
}

function channelLuminance(channel: number): number {
  const value = channel / 255
  return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)
}

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex)
  if (!rgb) return 1
  const [r, g, b] = rgb.map(channelLuminance)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(hex: string): number {
  const first = relativeLuminance(hex)
  const second = relativeLuminance("#FFFFFF")
  const lighter = Math.max(first, second)
  const darker = Math.min(first, second)
  return (lighter + 0.05) / (darker + 0.05)
}

function base64Bytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",")
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  return Math.ceil((payload.length * 3) / 4)
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error("Could not read the selected file."))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("The selected file is not a valid image."))
    image.src = src
  })
}

async function processLogoFile(file: File): Promise<string> {
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) {
    throw new Error("SVG logos are not allowed. Please upload a PNG, JPEG or WebP image.")
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Unsupported file type. Please upload a PNG, JPEG or WebP image.")
  }
  const dataUrl = await readFileAsDataUrl(file)
  const image = await loadImage(dataUrl)
  const scale = Math.min(1, LOGO_MAX_DIMENSION / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Could not process the image. Please try a different file.")
  ctx.drawImage(image, 0, 0, width, height)
  let result = canvas.toDataURL("image/png")
  if (base64Bytes(result) > LOGO_MAX_BYTES) {
    const jpegCanvas = document.createElement("canvas")
    jpegCanvas.width = width
    jpegCanvas.height = height
    const jpegCtx = jpegCanvas.getContext("2d")
    if (!jpegCtx) throw new Error("Could not process the image. Please try a different file.")
    jpegCtx.fillStyle = "#FFFFFF"
    jpegCtx.fillRect(0, 0, width, height)
    jpegCtx.drawImage(image, 0, 0, width, height)
    result = jpegCanvas.toDataURL("image/jpeg", 0.85)
  }
  if (base64Bytes(result) > LOGO_MAX_BYTES) {
    throw new Error("This logo is larger than 200 KB after resizing. Please choose a smaller or simpler image.")
  }
  return result
}

export default function SystemSettingsPage() {
  const { showToast } = useToast()
  const [form, setForm] = useState<SystemSettings>(defaultSettings)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [logoBusy, setLogoBusy] = useState(false)
  const [logoError, setLogoError] = useState("")
  const [resetOpen, setResetOpen] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    const result = await getSettings()
    if (result.success) {
      setForm(result.data)
    } else {
      setLoadError(result.error.message)
      showToast(result.error.message, "danger")
    }
    setLoading(false)
  }, [showToast])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const updateTextField = (field: "systemName" | "shortName" | "tagline") => (event: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }))
    clearFieldError(field)
  }

  const updateColorField = (field: "primaryColor" | "accentColor") => (event: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }))
    clearFieldError(field)
  }

  const validateForm = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.systemName.trim()) next.systemName = "System name is required."
    if (!form.shortName.trim()) next.shortName = "Short name is required."
    if (!hexToRgb(form.primaryColor)) next.primaryColor = "Choose a valid primary color."
    if (!hexToRgb(form.accentColor)) next.accentColor = "Choose a valid accent color."
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return
    setSaving(true)
    const payload: SystemSettings = {
      systemName: form.systemName.trim(),
      shortName: form.shortName.trim(),
      tagline: form.tagline.trim(),
      logoData: form.logoData,
      primaryColor: form.primaryColor,
      accentColor: form.accentColor,
    }
    const result = await updateSettings(payload)
    if (result.success) {
      setForm(payload)
      showToast("System settings saved.", "success")
    } else {
      showToast(result.error.message, "danger")
    }
    setSaving(false)
  }

  const handleLogoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    setLogoError("")
    setLogoBusy(true)
    try {
      const logoData = await processLogoFile(file)
      setForm((prev) => ({ ...prev, logoData }))
      showToast("Logo updated. Save to apply.", "success")
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not process the logo image."
      setLogoError(message)
      showToast(message, "danger")
    } finally {
      setLogoBusy(false)
    }
  }

  const handleResetConfirm = async () => {
    setResetBusy(true)
    const result = await resetSettings()
    if (result.success) {
      setForm({ ...defaultSettings })
      setErrors({})
      setLogoError("")
      setResetOpen(false)
      showToast("System settings reset to defaults.", "success")
    } else {
      showToast(result.error.message, "danger")
    }
    setResetBusy(false)
  }

  if (loading) {
    return (
      <div className="max-w-2xl">
        <Loading label="Loading system settings…" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="max-w-2xl">
        <ErrorState title="Could not load system settings" message={loadError} onRetry={loadSettings} />
      </div>
    )
  }

  const primaryContrast = contrastRatio(form.primaryColor)
  const accentContrast = contrastRatio(form.accentColor)
  const primaryContrastLow = !!hexToRgb(form.primaryColor) && primaryContrast < MIN_CONTRAST
  const accentContrastLow = !!hexToRgb(form.accentColor) && accentContrast < MIN_CONTRAST

  return (
    <div className="max-w-4xl space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-text">System Settings</h2>
        <p className="mt-1 text-sm text-muted">
          Change the clinic name, logo and colors. Branding (sidebar, top bar, tab title and favicon) updates live.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Form">
          <form onSubmit={handleSubmit} className="space-y-2">
            <FormField label="System name" htmlFor="system-name" required error={errors.systemName}>
              <Input
                id="system-name"
                value={form.systemName}
                onChange={updateTextField("systemName")}
                invalid={!!errors.systemName}
                required
              />
            </FormField>

            <FormField label="Short name" htmlFor="short-name" required error={errors.shortName}>
              <Input
                id="short-name"
                value={form.shortName}
                onChange={updateTextField("shortName")}
                invalid={!!errors.shortName}
                required
              />
            </FormField>

            <FormField label="Tagline" htmlFor="tagline">
              <Input
                id="tagline"
                value={form.tagline}
                onChange={updateTextField("tagline")}
              />
            </FormField>

            <FormField label="Primary color" htmlFor="primary-color" hint="Used for buttons and main text.">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  id="primary-color"
                  value={form.primaryColor}
                  onChange={updateColorField("primaryColor")}
                  className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 bg-surface p-1"
                />
                <span className="text-sm text-muted">{form.primaryColor}</span>
              </div>
            </FormField>
            {primaryContrastLow && (
              <p className="mb-4 text-sm text-warning">
                White text on the primary color may be hard to read (contrast {primaryContrast.toFixed(2)}:1).
              </p>
            )}

            <FormField label="Accent color" htmlFor="accent-color" hint="Used for links, focus rings and small highlights.">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  id="accent-color"
                  value={form.accentColor}
                  onChange={updateColorField("accentColor")}
                  className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 bg-surface p-1"
                />
                <span className="text-sm text-muted">{form.accentColor}</span>
              </div>
            </FormField>
            {accentContrastLow && (
              <p className="mb-4 text-sm text-warning">
                This color may be hard to read as text on light backgrounds (contrast {accentContrast.toFixed(2)}:1).
              </p>
            )}

            <FormField label="Logo" htmlFor="logo-upload" hint="PNG, JPEG or WebP only. Resized to max 256px; base64 must be at most 200 KB.">
              <input
                ref={fileInputRef}
                id="logo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
                disabled={logoBusy}
                className="block w-full text-sm text-muted file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-white file:cursor-pointer"
              />
            </FormField>
            {logoError && <p className="mb-4 text-sm text-danger">{logoError}</p>}
            {form.logoData && (
              <img src={form.logoData} alt="Current logo" className="h-16 w-16 rounded-xl bg-surface" />
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetOpen(true)} disabled={saving}>
                Reset to defaults
              </Button>
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Live preview">
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-4">
              <img src={form.logoData} alt="Logo preview" className="h-10 w-10 rounded-lg bg-surface" />
              <div>
                <p className="text-sm font-semibold text-text">{form.systemName || "Clinic name"}</p>
                <p className="text-xs text-muted">{form.shortName || "Short name"}</p>
              </div>
            </div>
            {form.tagline && <p className="text-sm text-text">{form.tagline}</p>}
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium" style={{ backgroundColor: form.primaryColor }}>
                Primary
              </span>
              <span className="inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-medium" style={{ borderColor: form.accentColor, color: form.accentColor }}>
                Accent
              </span>
            </div>
          </div>
        </Card>
      </div>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset system settings"
      >
        <p className="mb-4 text-sm text-text">
          Reset all system settings to the defaults? This saves the default values to Firestore.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setResetOpen(false)} disabled={resetBusy}>
            Cancel
          </Button>
          <Button variant="primary" loading={resetBusy} onClick={handleResetConfirm}>
            Reset
          </Button>
        </div>
      </Dialog>
    </div>
  )
}