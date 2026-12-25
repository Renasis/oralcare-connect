import { useState, useCallback, useEffect } from "react"
import { useAuth } from "@/shared/AuthProvider"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { Select } from "@/shared/components/Select"
import { FormField } from "@/shared/components/FormField"
import { Dialog } from "@/shared/components/Dialog"
import { Card } from "@/shared/components/Card"
import { Loading } from "@/shared/components/Loading"
import { ErrorState } from "@/shared/components/ErrorState"
import { Table } from "@/shared/components/Table"
import { StatusBadge } from "@/shared/components/StatusBadge"
import {
  listDentistSchedules,
  saveDentistSchedule,
  listDentists,
  listBlocks,
  createBlock,
  deleteBlock,
  validateBlockAgainstClinicHours,
} from "./api"
import { listScheduleRequests, approveScheduleRequest, declineScheduleRequest } from "@/features/schedule-requests/api"
import type { Block, DentistSchedule, DentistOption } from "./types"
import type { ScheduleRequest } from "@/features/schedule-requests/types"
import { DAY_KEYS } from "./types"

const DAY_MAP: Record<string, string> = { "0": "Sun", "1": "Mon", "2": "Tue", "3": "Wed", "4": "Thu", "5": "Fri", "6": "Sat" }

export default function SchedulesPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [schedules, setSchedules] = useState<Record<string, DentistSchedule>>({})
  const [blocks, setBlocks] = useState<Block[]>([])
  const [requests, setRequests] = useState<ScheduleRequest[]>([])
  const [blockDialog, setBlockDialog] = useState(false)
  const [blockForm, setBlockForm] = useState({ date: "", start: "", end: "", dentistUid: "", reason: "" })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [reviewId, setReviewId] = useState<string | null>(null)
  const [reviewNote, setReviewNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [dentists, setDentists] = useState<DentistOption[]>([])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [scheduleResult, blocksResult, requestsResult, dentistsResult] = await Promise.all([
        listDentistSchedules(),
        listBlocks(),
        listScheduleRequests(),
        listDentists(),
      ])
      setSchedules(scheduleResult)
      setBlocks(blocksResult)
      setRequests(requestsResult)
      setDentists(dentistsResult)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load schedules."
      setError(message)
      showToast(message, "danger")
    }
    setLoading(false)
  }, [showToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleBlockSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!blockForm.date) next.date = "Date is required."
    if (!blockForm.start) next.start = "Start time is required."
    if (!blockForm.end) next.end = "End time is required."
    if (!blockForm.reason.trim()) next.reason = "Reason is required."
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const clinicCheck = await validateBlockAgainstClinicHours(blockForm.date, blockForm.start, blockForm.end)
    if (!clinicCheck.ok) {
      showToast(clinicCheck.message ?? "Block is outside clinic hours.", "danger")
      return
    }

    setSaving(true)
    const result = await createBlock(blockForm.date, blockForm.start, blockForm.end, blockForm.dentistUid, blockForm.reason)
    setSaving(false)
    if (result.success) {
      showToast("Block created.")
      setBlockDialog(false)
      setBlockForm({ date: "", start: "", end: "", dentistUid: "", reason: "" })
      await loadData()
    } else {
      showToast(result.error?.message ?? "Failed to create block.", "danger")
    }
  }

  const handleRemoveBlock = async (id: string) => {
    const result = await deleteBlock(id)
    if (result.success) {
      showToast("Block removed.")
      await loadData()
    } else {
      showToast(result.error?.message ?? "Failed to remove block.", "danger")
    }
  }

  const handleApprove = async (requestId: string) => {
    const result = await approveScheduleRequest(requestId, user?.uid ?? "", reviewNote)
    if (result.success) {
      showToast("Request approved.")
      setReviewId(null)
      setReviewNote("")
      await loadData()
    } else {
      showToast(result.error?.message ?? "Failed to approve request.", "danger")
    }
  }

  const handleDecline = async (requestId: string) => {
    const result = await declineScheduleRequest(requestId, user?.uid ?? "", reviewNote)
    if (result.success) {
      showToast("Request declined.")
      setReviewId(null)
      setReviewNote("")
      await loadData()
    } else {
      showToast(result.error?.message ?? "Failed to decline request.", "danger")
    }
  }

  const handleSaveSchedule = async (uid: string) => {
    const schedule = schedules[uid]
    if (!schedule) return
    try {
      await saveDentistSchedule(uid, schedule.days ?? {})
      showToast("Schedule saved.")
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save schedule.", "danger")
    }
  }

  if (loading) {
    return (
      <div className="max-w-6xl">
        <Loading label="Loading schedules…" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-6xl">
        <ErrorState title="Could not load schedules" message={error} onRetry={loadData} />
      </div>
    )
  }

  return (
    <div className="max-w-6xl space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-text">Schedules & Blocks</h2>
        <p className="mt-1 text-sm text-muted">Weekly hours per dentist, clinic or per-dentist blocks, and pending schedule requests.</p>
      </div>

      <Card title="Weekly hours per dentist">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {dentists.map((dentist) => {
            const uid = dentist.uid
            const schedule = schedules[uid]
            return (
              <div key={uid} className="border rounded-lg p-3 bg-surface">
                <p className="text-sm font-medium text-text">{dentist.displayName}</p>
                {DAY_KEYS.map((day) => {
                  const dh = schedule?.days[day]
                  return (
                    <div key={day} className="flex items-center gap-2 text-xs mb-1">
                      <span className="w-9">{DAY_MAP[day]}</span>
                      <Input
                        aria-label={`${dentist.displayName} ${day} start`}
                        value={dh?.start ?? ""}
                        placeholder="08:00"
                        onChange={(e) => {
                          setSchedules((prev) => ({
                            ...prev,
                            [uid]: {
                              dentistUid: uid,
                              days: {
                                ...(prev[uid]?.days ?? {}),
                                [day]: { start: e.target.value, end: prev[uid]?.days?.[day]?.end ?? "" },
                              },
                            },
                          }))
                        }}
                      />
                      <Input
                        aria-label={`${dentist.displayName} ${day} end`}
                        value={dh?.end ?? ""}
                        placeholder="17:00"
                        onChange={(e) => {
                          setSchedules((prev) => ({
                            ...prev,
                            [uid]: {
                              dentistUid: uid,
                              days: {
                                ...(prev[uid]?.days ?? {}),
                                [day]: { start: prev[uid]?.days?.[day]?.start ?? "", end: e.target.value },
                              },
                            },
                          }))
                        }}
                      />
                    </div>
                  )
                })}
                <Button variant="outline" size="sm" onClick={() => handleSaveSchedule(uid)}>Save</Button>
              </div>
            )
          })}
        </div>
      </Card>

      <Card title="Blocks">
        <Table<Block>
          columns={[
            { key: "date", header: "Date", render: (row) => row.date },
            { key: "start", header: "Start", render: (row) => row.start },
            { key: "end", header: "End", render: (row) => row.end },
            { key: "dentist", header: "Dentist", render: (row) => row.dentistUid || "Whole clinic" },
            { key: "reason", header: "Reason", render: (row) => row.reason },
            {
              key: "actions",
              header: "",
              render: (row) => (
                <Button variant="danger" size="sm" onClick={() => handleRemoveBlock(row.id)}>
                  Remove
                </Button>
              ),
            },
          ]}
          rows={blocks}
          rowKey={(row) => row.id}
          loading={false}
        />
        <div className="mt-2">
          <Button variant="primary" onClick={() => setBlockDialog(true)}>Add block</Button>
        </div>

        <Dialog open={blockDialog} onClose={() => setBlockDialog(false)} title="Add block">
          <form onSubmit={handleBlockSubmit} className="space-y-4">
            <FormField label="Date" htmlFor="block-date" required error={errors.date}>
              <Input
                id="block-date"
                type="date"
                value={blockForm.date}
                onChange={(e) => setBlockForm((f) => ({ ...f, date: e.target.value }))}
                invalid={!!errors.date}
                required
              />
            </FormField>
            <FormField label="Start time" htmlFor="block-start" required error={errors.start}>
              <Input
                id="block-start"
                type="time"
                value={blockForm.start}
                onChange={(e) => setBlockForm((f) => ({ ...f, start: e.target.value }))}
                invalid={!!errors.start}
                required
              />
            </FormField>
            <FormField label="End time" htmlFor="block-end" required error={errors.end}>
              <Input
                id="block-end"
                type="time"
                value={blockForm.end}
                onChange={(e) => setBlockForm((f) => ({ ...f, end: e.target.value }))}
                invalid={!!errors.end}
                required
              />
            </FormField>
            <FormField label="Dentist (blank = whole clinic)">
              <Select id="block-dentist" value={blockForm.dentistUid} onChange={(e) => setBlockForm((f) => ({ ...f, dentistUid: e.target.value }))} options={[
                { value: "", label: "Whole clinic" },
                ...dentists.map((d) => ({ value: d.uid, label: d.displayName })),
              ]} />
            </FormField>
            <FormField label="Reason" htmlFor="block-reason" required error={errors.reason}>
              <Input
                id="block-reason"
                value={blockForm.reason}
                onChange={(e) => setBlockForm((f) => ({ ...f, reason: e.target.value }))}
                invalid={!!errors.reason}
                required
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setBlockDialog(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Create block</Button>
            </div>
          </form>
        </Dialog>
      </Card>

      <Card title="Schedule requests">
        {requests.length === 0 ? (
          <p className="text-sm text-muted">No schedule requests.</p>
        ) : (
          <div className="space-y-2">
            {requests.map((req) => (
              <div key={req.id} className="border rounded-lg p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-text">{req.dentistUid}</div>
                  <div className="text-xs text-muted">{req.date} {req.start}–{req.end} — {req.reason}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={req.status}>{req.status}</StatusBadge>
                  {req.status === "pending" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setReviewId(req.id)
                        setReviewNote("")
                      }}
                    >
                      Review
                    </Button>
                  )}
                  {reviewId === req.id && (
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label="Review note"
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        placeholder="Note (required to decline)"
                      />
                      <Button variant="primary" size="sm" onClick={() => handleApprove(req.id)}>Approve</Button>
                      <Button variant="danger" size="sm" onClick={() => handleDecline(req.id)}>Decline</Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
