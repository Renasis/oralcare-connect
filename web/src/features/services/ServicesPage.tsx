import { useState, useCallback, useEffect } from "react"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { Select } from "@/shared/components/Select"
import { FormField } from "@/shared/components/FormField"
import { Dialog } from "@/shared/components/Dialog"
import { Card } from "@/shared/components/Card"
import { Loading } from "@/shared/components/Loading"
import { ErrorState } from "@/shared/components/ErrorState"
import { Table, type TableColumn } from "@/shared/components/Table"
import {
  listServices,
  createService,
  updateService,
  setServiceActive,
} from "./api"
import type { ServiceRecord, ServiceInput } from "./types"
import { SERVICE_DURATIONS } from "./types"
import { SPECIALTIES } from "@/shared/specialties"
import { formatPesos } from "@/shared/format"

interface ServiceForm {
  name: string
  durationMin: number
  price: string
  specialty: string
  active: boolean
}

const emptyForm: ServiceForm = {
  name: "",
  durationMin: 30,
  price: "",
  specialty: SPECIALTIES[0] ?? "General",
  active: false,
}

export default function ServicesPage() {
  const { showToast } = useToast()
  const [services, setServices] = useState<ServiceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<ServiceForm>(emptyForm)
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const loadServices = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await listServices()
    if (result.success) {
      setServices(result.data)
    } else {
      setError(result.error.message)
      showToast(result.error.message, "danger")
    }
    setLoading(false)
  }, [showToast])

  useEffect(() => {
    loadServices()
  }, [loadServices])

  const openAddDialog = () => {
    setForm(emptyForm)
    setEditingId(null)
    setFormOpen(true)
  }

  const openEditDialog = (service: ServiceRecord) => {
    setForm({
      name: service.name,
      durationMin: service.durationMin,
      price: String(Math.round(service.price / 100)),
      specialty: service.specialty,
      active: service.active,
    })
    setEditingId(service.id)
    setFormOpen(true)
  }

  const validateForm = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = "Service name is required."
    if (!SERVICE_DURATIONS.includes(form.durationMin as any)) next.durationMin = "Invalid duration."
    if (!/^\d+(\.\d{1,2})?$/.test(form.price.trim())) next.price = "Enter a valid peso amount (e.g. 150.00)."
    if (!SPECIALTIES.includes(form.specialty as any)) next.specialty = "Invalid specialty."
    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return
    const input: ServiceInput = {
      name: form.name.trim(),
      durationMin: form.durationMin,
      price: Math.round(parseFloat(form.price.trim()) * 100),
      specialty: form.specialty,
      active: form.active,
    }
    const result = editingId
      ? await updateService(editingId, input)
      : await createService(input)
    if (result.success) {
      showToast(editingId ? "Service updated." : "Service created.")
      setFormOpen(false)
      await loadServices()
    } else {
      showToast(result.error.message, "danger")
    }
  }

  const handleToggleActive = async (service: ServiceRecord) => {
    const result = await setServiceActive(service.id, !service.active)
    if (result.success) {
      showToast(`Service ${service.active ? "deactivated" : "activated"}.`)
      await loadServices()
    } else {
      showToast(result.error.message, "danger")
    }
  }

  const columns: TableColumn<ServiceRecord>[] = [
    { key: "name", header: "Name", render: (row) => row.name },
    { key: "duration", header: "Duration", render: (row) => `${row.durationMin} min` },
    { key: "price", header: "Price", render: (row) => formatPesos(row.price) },
    { key: "specialty", header: "Specialty", render: (row) => row.specialty },
    {
      key: "status",
      header: "Active",
      render: (row) => (row.active ? "Active" : "Inactive"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => openEditDialog(row)}>Edit</Button>
          <Button
            variant={row.active ? "danger" : "outline"}
            size="sm"
            onClick={() => handleToggleActive(row)}
          >
            {row.active ? "Deactivate" : "Activate"}
          </Button>
        </div>
      ),
    },
  ]

  if (loading) {
    return (
      <div className="max-w-4xl">
        <Loading label="Loading services…" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-4xl">
        <ErrorState title="Could not load services" message={error} onRetry={loadServices} />
      </div>
    )
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-text">Services</h2>
          <p className="mt-1 text-sm text-muted">
            Services with name, duration (30/60/90/120 min), price (stored in centavos, shown as pesos) and specialty.
          </p>
        </div>
        <Button variant="primary" onClick={openAddDialog}>Add service</Button>
      </div>

      <Card title="Services">
        <Table<ServiceRecord>
          columns={columns}
          rows={services}
          rowKey={(row) => row.id}
          loading={loading}
          error={error}
        />
      </Card>

      <Dialog open={formOpen} onClose={() => setFormOpen(false)} title={editingId ? "Edit service" : "Add service"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Name" htmlFor="service-name" required error={formErrors.name}>
            <Input
              id="service-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              invalid={!!formErrors.name}
              required
            />
          </FormField>

          <FormField label="Duration" htmlFor="service-duration" required error={formErrors.durationMin}>
            <Select
              id="service-duration"
              value={String(form.durationMin)}
              onChange={(e) => setForm((f) => ({ ...f, durationMin: parseInt(e.target.value, 10) }))}
              options={SERVICE_DURATIONS.map((d) => ({ value: String(d), label: `${d} minutes` }))}
            />
          </FormField>

          <FormField label="Price (pesos)" htmlFor="service-price" required error={formErrors.price} hint="Stored as whole centavos; displayed as pesos.">
            <Input
              id="service-price"
              type="number"
              step="0.01"
              min="0"
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              invalid={!!formErrors.price}
              required
            />
          </FormField>

          <FormField label="Specialty" htmlFor="service-specialty" required error={formErrors.specialty}>
            <Select
              id="service-specialty"
              value={form.specialty}
              onChange={(e) => setForm((f) => ({ ...f, specialty: e.target.value }))}
              options={SPECIALTIES.map((s) => ({ value: s, label: s }))}
            />
          </FormField>

          <div className="flex items-center gap-2">
            <input
              id="service-active"
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
            />
            <label htmlFor="service-active" className="text-sm text-text">Active</label>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
