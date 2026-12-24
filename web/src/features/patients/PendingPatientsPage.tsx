import { useState, useCallback, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/shared/AuthProvider"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { FormField } from "@/shared/components/FormField"
import { Dialog } from "@/shared/components/Dialog"
import { Table, type TableColumn } from "@/shared/components/Table"
import { Card } from "@/shared/components/Card"
import { sendPasswordResetEmail } from "firebase/auth"
import { auth } from "@/shared/firebase"
import { listPendingPatients, acceptPatient, rejectPatient } from "./api"
import type { PendingPatient } from "./types"

const RESEND_COOLDOWN_MS = 60_000

export default function PendingPatientsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [pending, setPending] = useState<PendingPatient[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [acceptTarget, setAcceptTarget] = useState<PendingPatient | null>(null)
  const [rejectTarget, setRejectTarget] = useState<PendingPatient | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejectError, setRejectError] = useState<string>()
  const [actionLoading, setActionLoading] = useState(false)
  const [resendAt, setResendAt] = useState<Record<string, number>>({})

  const loadPending = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listPendingPatients()
      if (result.success) {
        setPending(result.data)
      } else {
        setError(result.error.message)
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load pending patients."
      setError(message)
      showToast(message, "danger")
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadPending()
  }, [loadPending])

  const handleAccept = async (patient: PendingPatient) => {
    setAcceptTarget(patient)
  }

  const confirmAccept = async () => {
    if (!acceptTarget || !user?.uid) return
    setActionLoading(true)
    try {
      const result = await acceptPatient(acceptTarget.uid, user.uid)
      if (result.success) {
        showToast(`${acceptTarget.fullName} accepted.`, "success")
        setAcceptTarget(null)
        await loadPending()
      } else {
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to accept patient."
      showToast(message, "danger")
    } finally {
      setActionLoading(false)
    }
  }

  const openReject = (patient: PendingPatient) => {
    setRejectTarget(patient)
    setRejectReason("")
    setRejectError(undefined)
  }

  const confirmReject = async () => {
    if (!rejectTarget || !user?.uid) return
    if (!rejectReason.trim()) {
      setRejectError("A reason is required to reject a patient.")
      return
    }
    setActionLoading(true)
    try {
      const result = await rejectPatient(rejectTarget.uid, user.uid, rejectReason)
      if (result.success) {
        showToast(`${rejectTarget.fullName} rejected.`, "success")
        setRejectTarget(null)
        await loadPending()
      } else {
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to reject patient."
      showToast(message, "danger")
    } finally {
      setActionLoading(false)
    }
  }

  const handleResend = async (patient: PendingPatient) => {
    const now = Date.now()
    if (resendAt[patient.uid] && now - resendAt[patient.uid] < RESEND_COOLDOWN_MS) {
      return
    }
    if (!patient.email) {
      showToast("This patient has no email on file.", "warning")
      return
    }
    setResendAt((prev) => ({ ...prev, [patient.uid]: now }))
    try {
      await sendPasswordResetEmail(auth, patient.email)
      showToast(`Setup email re-sent to ${patient.email}.`, "success")
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to send setup email."
      showToast(message, "danger")
    }
  }

  const resendDisabled = (patient: PendingPatient): boolean => {
    const at = resendAt[patient.uid]
    return !!at && Date.now() - at < RESEND_COOLDOWN_MS
  }

  const columns: TableColumn<PendingPatient>[] = [
    { key: "fullName", header: "Full name", render: (row) => row.fullName },
    { key: "email", header: "Email", render: (row) => row.email },
    { key: "birthDate", header: "Birth date", render: (row) => row.birthDate },
    { key: "sex", header: "Sex", render: (row) => row.sex },
    { key: "contactNo", header: "Contact no.", render: (row) => row.contactNo },
    { key: "actions", header: "Actions", render: (row) => (
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => handleResend(row)} disabled={resendDisabled(row)}>
          Resend setup email
        </Button>
        <Button variant="primary" size="sm" onClick={() => handleAccept(row)}>
          Accept
        </Button>
        <Button variant="danger" size="sm" onClick={() => openReject(row)}>
          Reject
        </Button>
      </div>
    ) },
  ]

  return (
    <div className="space-y-4">
      <Card title="Pending patients">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-muted">
            Patient accounts waiting for approval. Accept activates the account; reject requires a reason.
          </p>
          <Button variant="outline" onClick={() => navigate("/patients/new")}>
            New patient
          </Button>
        </div>
        <Table<PendingPatient>
          columns={columns}
          rows={pending}
          rowKey={(row) => row.uid}
          loading={loading}
          error={error}
        />
      </Card>

      <Dialog
        open={!!acceptTarget}
        onClose={() => setAcceptTarget(null)}
        title="Accept patient"
        footer={
          <>
            <Button variant="outline" onClick={() => setAcceptTarget(null)}>Cancel</Button>
            <Button variant="primary" onClick={confirmAccept} loading={actionLoading}>
              Accept
            </Button>
          </>
        }
      >
        <p>
          Accept <strong>{acceptTarget?.fullName}</strong>? Their account will be activated and they
          can sign in.
        </p>
      </Dialog>

      <Dialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject patient"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmReject} loading={actionLoading}>
              Reject
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p>
            Reject <strong>{rejectTarget?.fullName ?? ""}</strong>? Their account will be marked as
            rejected and they will not be able to sign in.
          </p>
          <FormField label="Reason" htmlFor="reject-reason" required error={rejectError}>
            <Input
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value)
                setRejectError(undefined)
              }}
              invalid={!!rejectError}
              placeholder="e.g. duplicate record"
              required
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
