import { useState, useCallback, useEffect } from "react"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { Select } from "@/shared/components/Select"
import { FormField } from "@/shared/components/FormField"
import { Dialog } from "@/shared/components/Dialog"
import { Table, type TableColumn } from "@/shared/components/Table"
import { StatusBadge } from "@/shared/components/StatusBadge"
import { Card } from "@/shared/components/Card"
import {
  listPatients,
  createPatientWalkIn,
} from "./api"
import type { PatientRecord } from "./types"
import { isValidBirthDate } from "@/shared/date"
import { doc, getDoc, updateDoc } from "firebase/firestore"
import { sendPasswordResetEmail } from "firebase/auth"
import { auth, db } from "@/shared/firebase"

export default function PatientsPage() {
  const { showToast } = useToast()

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [editOpen, setEditOpen] = useState(false)
  const [editLoading, setEditLoading] = useState(false)
  const [editPatientId, setEditPatientId] = useState<string | null>(null)
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [walkInLoading, setWalkInLoading] = useState(false)

  const [editForm, setEditForm] = useState({
    fullName: "",
    birthDate: "",
    sex: "",
    contactNo: "",
    email: "",
    address: "",
  })
  const [walkInForm, setWalkInForm] = useState({
    fullName: "",
    birthDate: "",
    sex: "",
    contactNo: "",
    email: "",
    address: "",
  })
  const [editErrors, setEditErrors] = useState<Record<string, string>>({})
  const [walkInErrors, setWalkInErrors] = useState<Record<string, string>>({})

  const RESEND_COOLDOWN_MS = 60_000
  const [resendAt, setResendAt] = useState<Record<string, number>>({})

  const handleResend = async (patient: PatientRecord) => {
    const now = Date.now()
    if (resendAt[patient.id] && now - resendAt[patient.id] < RESEND_COOLDOWN_MS) {
      return
    }
    if (!patient.uid) {
      showToast("This patient has no account.", "warning")
      return
    }
    if (!patient.email) {
      showToast("This patient has no email on file.", "warning")
      return
    }
    setResendAt((prev) => ({ ...prev, [patient.id]: now }))
    try {
      await sendPasswordResetEmail(auth, patient.email)
      showToast(`Setup email re-sent to ${patient.email}.`, "success")
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to send setup email."
      showToast(message, "danger")
    }
  }

  const resendDisabled = (patient: PatientRecord): boolean => {
    if (!patient.uid) return true
    const at = resendAt[patient.id]
    return !!at && Date.now() - at < RESEND_COOLDOWN_MS
  }

  const filteredPatients = patients.filter((p) =>
    p.fullName.toLowerCase().includes(search.toLowerCase()),
  )

  const loadPatients = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listPatients()
      if (result.success) {
        setPatients(result.data)
      } else {
        setError(result.error.message)
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load patients."
      setError(message)
      showToast(message, "danger")
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  const handleRowClick = (id: string) => {
    setEditPatientId(id)
    const patient = patients.find((p) => p.id === id)
    if (!patient) return
    setEditForm({
      fullName: patient.fullName,
      birthDate: patient.birthDate,
      sex: patient.sex,
      contactNo: patient.contactNo,
      email: patient.email,
      address: patient.address,
    })
    setEditErrors({})
    setEditOpen(true)
  }

  const validateEditForm = (): boolean => {
    const errors: Record<string, string> = {}
    if (!editForm.fullName.trim()) errors.fullName = "Full name is required."
    if (!isValidBirthDate(editForm.birthDate)) errors.birthDate = "Birth date cannot be in the future."
    if (!editForm.sex) errors.sex = "Sex is required."
    if (!editForm.contactNo.trim()) errors.contactNo = "Contact number is required."
    setEditErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleEditSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateEditForm()) return
    setEditLoading(true)
    try {
      const patientId = editPatientId
      if (!patientId) {
        showToast("Patient record not found.", "danger")
        return
      }
      const patientRef = doc(db, "patients", patientId)
      const snap = await getDoc(patientRef)
      if (!snap.exists()) {
        showToast("Patient record not found.", "danger")
        return
      }
      await updateDoc(patientRef, {
        fullName: editForm.fullName.trim(),
        sex: editForm.sex,
        contactNo: editForm.contactNo.trim(),
        email: editForm.email.trim(),
        address: editForm.address.trim(),
        updatedAt: new Date(),
      })
      showToast("Patient updated.", "success")
      setEditOpen(false)
      await loadPatients()
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update patient."
      showToast(message, "danger")
    } finally {
      setEditLoading(false)
    }
  }

  const validateWalkInForm = (): boolean => {
    const errors: Record<string, string> = {}
    if (!walkInForm.fullName.trim()) errors.fullName = "Full name is required."
    if (!isValidBirthDate(walkInForm.birthDate)) errors.birthDate = "Birth date cannot be in the future."
    if (!walkInForm.sex) errors.sex = "Sex is required."
    if (!walkInForm.contactNo.trim()) errors.contactNo = "Contact number is required."
    setWalkInErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleWalkInSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateWalkInForm()) return
    setWalkInLoading(true)
    try {
      const result = await createPatientWalkIn(walkInForm)
      if (result.success) {
        showToast("Walk-in patient created.", "success")
        setWalkInOpen(false)
        setWalkInForm({ fullName: "", birthDate: "", sex: "", contactNo: "", email: "", address: "" })
        setWalkInErrors({})
        await loadPatients()
      } else {
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create walk-in patient."
      showToast(message, "danger")
    } finally {
      setWalkInLoading(false)
    }
  }

  const statusLabel = (status: string) =>
    status.charAt(0).toUpperCase() + status.slice(1)

  const columns: TableColumn<PatientRecord>[] = [
    { key: "fullName", header: "Full name", render: (row) => row.fullName },
    { key: "birthDate", header: "Birth date", render: (row) => row.birthDate },
    { key: "sex", header: "Sex", render: (row) => row.sex },
    { key: "contactNo", header: "Contact no.", render: (row) => row.contactNo },
    { key: "email", header: "Email", render: (row) => row.email },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status}>{statusLabel(row.status)}</StatusBadge> },
    { key: "actions", header: "Actions", render: (row) => (
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => handleRowClick(row.id)}>Edit</Button>
      </div>
    ) },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Card title="Patients">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-text">Search by name</label>
              <Input
                id="patient-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter patients…"
              />
            </div>
            <Button variant="primary" onClick={() => setWalkInOpen(true)}>
              Add walk-in patient
            </Button>
          </div>
          <Table<PatientRecord>
            columns={columns}
            rows={filteredPatients}
            rowKey={(row) => row.id}
            loading={loading}
            error={error}
          />
        </Card>
      </div>

      <Dialog open={walkInOpen} onClose={() => setWalkInOpen(false)} title="Add walk-in patient">
        <form onSubmit={handleWalkInSubmit} className="space-y-4">
          <FormField label="Full name" htmlFor="walkin-full-name" required error={walkInErrors.fullName}>
            <Input
              id="walkin-full-name"
              value={walkInForm.fullName}
              onChange={(e) => setWalkInForm({ ...walkInForm, fullName: e.target.value })}
              invalid={!!walkInErrors.fullName}
              required
            />
          </FormField>
          <FormField label="Birth date" htmlFor="walkin-birth-date" required error={walkInErrors.birthDate}>
            <Input
              id="walkin-birth-date"
              type="date"
              value={walkInForm.birthDate}
              onChange={(e) => setWalkInForm({ ...walkInForm, birthDate: e.target.value })}
              invalid={!!walkInErrors.birthDate}
              required
            />
          </FormField>
          <FormField label="Sex" htmlFor="walkin-sex" required error={walkInErrors.sex}>
            <Select
              id="walkin-sex"
              value={walkInForm.sex}
              options={[
                { value: "M", label: "Male" },
                { value: "F", label: "Female" },
                { value: "O", label: "Other" },
              ]}
              defaultValue="M"
              onChange={(e) => setWalkInForm({ ...walkInForm, sex: e.target.value })}
              required
            />
          </FormField>
          <FormField label="Contact no." htmlFor="walkin-contact-no" required error={walkInErrors.contactNo}>
            <Input
              id="walkin-contact-no"
              value={walkInForm.contactNo}
              onChange={(e) => setWalkInForm({ ...walkInForm, contactNo: e.target.value })}
              invalid={!!walkInErrors.contactNo}
              required
            />
          </FormField>
          <FormField label="Email (optional)" htmlFor="walkin-email">
            <Input
              id="walkin-email"
              type="email"
              value={walkInForm.email}
              onChange={(e) => setWalkInForm({ ...walkInForm, email: e.target.value })}
            />
          </FormField>
          <FormField label="Address" htmlFor="walkin-address">
            <Input
              id="walkin-address"
              value={walkInForm.address}
              onChange={(e) => setWalkInForm({ ...walkInForm, address: e.target.value })}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setWalkInOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={walkInLoading}>
              Create walk-in
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title={`Edit patient`}>
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <FormField label="Full name" htmlFor="edit-full-name" required error={editErrors.fullName}>
            <Input
              id="edit-full-name"
              value={editForm.fullName}
              onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              invalid={!!editErrors.fullName}
              required
            />
          </FormField>
          <FormField label="Birth date" htmlFor="edit-birth-date" required error={editErrors.birthDate}>
            <Input
              id="edit-birth-date"
              type="date"
              value={editForm.birthDate}
              onChange={(e) => setEditForm({ ...editForm, birthDate: e.target.value })}
              invalid={!!editErrors.birthDate}
              required
            />
          </FormField>
          <FormField label="Sex" htmlFor="edit-sex" required error={editErrors.sex}>
            <Select
              id="edit-sex"
              value={editForm.sex}
              options={[
                { value: "M", label: "Male" },
                { value: "F", label: "Female" },
                { value: "O", label: "Other" },
              ]}
              defaultValue="M"
              onChange={(e) => setEditForm({ ...editForm, sex: e.target.value })}
              required
            />
          </FormField>
          <FormField label="Contact no." htmlFor="edit-contact-no" required error={editErrors.contactNo}>
            <Input
              id="edit-contact-no"
              value={editForm.contactNo}
              onChange={(e) => setEditForm({ ...editForm, contactNo: e.target.value })}
              invalid={!!editErrors.contactNo}
              required
            />
          </FormField>
          <FormField label="Email" htmlFor="edit-email">
            <Input
              id="edit-email"
              type="email"
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
            />
          </FormField>
          <FormField label="Address" htmlFor="edit-address">
            <Input
              id="edit-address"
              value={editForm.address}
              onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
            />
          </FormField>
          {editPatientId && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const p = patients.find((x) => x.id === editPatientId)
                if (p) handleResend(p)
              }}
              disabled={editPatientId ? resendDisabled(patients.find((x) => x.id === editPatientId)!) : true}
            >
              Resend setup email
            </Button>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={editLoading}>
              Save
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
