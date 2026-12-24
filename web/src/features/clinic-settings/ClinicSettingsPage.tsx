import { useState, useCallback, useEffect } from "react"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { FormField } from "@/shared/components/FormField"
import { Card } from "@/shared/components/Card"
import { Loading } from "@/shared/components/Loading"
import { ErrorState } from "@/shared/components/ErrorState"
import { getClinicSettings, updateClinicSettings } from "./api"
import type { ClinicSettings } from "./types"
import { defaultClinicSettings } from "./types"

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

export default function ClinicSettingsPage() {
  const { showToast } = useToast()
  const [form, setForm] = useState<ClinicSettings>(defaultClinicSettings)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await getClinicSettings()
    if (result.success) {
      setForm(result.data)
    } else {
      setError(result.error.message)
      showToast(result.error.message, "danger")
    }
    setLoading(false)
  }, [showToast])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const toggleDay = (day: number) => {
    setForm((prev) => {
      if (prev.openDays.includes(day)) {
        return { ...prev, openDays: prev.openDays.filter((d) => d !== day) }
      }
      return { ...prev, openDays: [...prev.openDays, day].sort() }
    })
  }

  const validateForm = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = "Clinic name is required."
    if (!/^\d{2}:\d{2}$/.test(form.openTime) || !/^\d{2}:\d{2}$/.test(form.closeTime)) {
      next.openTime = "Open time must be HH:mm."
      next.closeTime = "Close time must be HH:mm."
    } else if (form.openTime >= form.closeTime) {
      next.openTime = "Open time must be before close time."
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return
    if (form.openDays.length === 0) {
      setErrors({ openDays: "Select at least one open day." })
      return
    }
    setSaving(true)
    const result = await updateClinicSettings(form)
    if (result.success) {
      showToast("Clinic settings saved.")
    } else {
      showToast(result.error.message, "danger")
    }
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="max-w-4xl">
        <Loading label="Loading clinic settings…" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-4xl">
        <ErrorState title="Could not load clinic settings" message={error} onRetry={loadSettings} />
      </div>
    )
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-text">Clinic Settings</h2>
        <p className="mt-1 text-sm text-muted">
          Clinic information, open days and open hours. If the clinic/settings document does not exist,
          defaults (Mon–Sat, 08:00–17:00) are used.
        </p>
      </div>

      <Card title="Form">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Clinic name" htmlFor="clinic-name" required error={errors.name}>
            <Input
              id="clinic-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              invalid={!!errors.name}
              required
            />
          </FormField>

          <FormField label="Address" htmlFor="clinic-address">
            <Input
              id="clinic-address"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />
          </FormField>

          <FormField label="Phone" htmlFor="clinic-phone">
            <Input
              id="clinic-phone"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </FormField>

          <FormField label="Email" htmlFor="clinic-email">
            <Input
              id="clinic-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </FormField>

          <FormField label="Open days" required error={errors.openDays} hint="Clinic is closed on unselected days.">
            <div className="flex flex-wrap gap-4">
              {DAY_LABELS.map((label, i) => (
                <label key={label} className="flex items-center gap-2 text-sm text-text">
                  <input
                    type="checkbox"
                    checked={form.openDays.includes(i)}
                    onChange={() => toggleDay(i)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Open time" htmlFor="clinic-open-time" required error={errors.openTime}>
              <Input
                id="clinic-open-time"
                type="time"
                value={form.openTime}
                onChange={(e) => setForm((f) => ({ ...f, openTime: e.target.value }))}
                invalid={!!errors.openTime}
              />
            </FormField>
            <FormField label="Close time" htmlFor="clinic-close-time" required error={errors.closeTime}>
              <Input
                id="clinic-close-time"
                type="time"
                value={form.closeTime}
                onChange={(e) => setForm((f) => ({ ...f, closeTime: e.target.value }))}
                invalid={!!errors.closeTime}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="submit" loading={saving}>Save changes</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
