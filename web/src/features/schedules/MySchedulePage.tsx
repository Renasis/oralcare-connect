import { useState, useCallback, useEffect } from "react"
import { useAuth } from "@/shared/AuthProvider"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { FormField } from "@/shared/components/FormField"
import { Dialog } from "@/shared/components/Dialog"
import { Card } from "@/shared/components/Card"
import { Loading } from "@/shared/components/Loading"
import { ErrorState } from "@/shared/components/ErrorState"
import { StatusBadge } from "@/shared/components/StatusBadge"
import { getDentistSchedule, saveDentistSchedule } from "./api"
import { createScheduleRequest, listMyScheduleRequests } from "@/features/schedule-requests/api"
import type { DentistSchedule } from "./types"
import { DAY_KEYS } from "./types"

const DAY_MAP: Record<string, string> = { "0": "Sun", "1": "Mon", "2": "Tue", "3": "Wed", "4": "Thu", "5": "Fri", "6": "Sat" }

export default function MySchedulePage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [schedule, setSchedule] = useState<DentistSchedule | null>(null)
  const [requests, setRequests] = useState<{ id: string; date: string; start: string; end: string; reason: string; status: string; reviewNote: string }[]>([])
  const [requestDialog, setRequestDialog] = useState(false)
  const [requestForm, setRequestForm] = useState({ date: "", start: "", end: "", reason: "" })

  const loadSchedule = useCallback(async () => {
    const uid = user?.uid
    if (!uid) return
    setLoading(true)
    setError(null)
    try {
      const scheduleResult = await getDentistSchedule(uid)
      setSchedule(scheduleResult ?? { dentistUid: uid, days: {} })
      const requestsResult = await listMyScheduleRequests(uid)
      setRequests(requestsResult.map((r) => ({ id: r.id, date: r.date, start: r.start, end: r.end, reason: r.reason, status: r.status, reviewNote: r.reviewNote })))
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load your schedule."
      setError(message)
      showToast(message, "danger")
    }
    setLoading(false)
  }, [user?.uid, showToast])

  useEffect(() => {
    loadSchedule()
  }, [loadSchedule])

  const handleRequestSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!requestForm.date || !requestForm.start || !requestForm.end || !requestForm.reason.trim()) {
      showToast("Date, times and reason are required.", "danger")
      return
    }
    const uid = user?.uid
    if (!uid) return
    const result = await createScheduleRequest({ dentistUid: uid, date: requestForm.date, start: requestForm.start, end: requestForm.end, reason: requestForm.reason.trim() })
    if (result.success) {
      showToast("Request sent.")
      setRequestDialog(false)
      setRequestForm({ date: "", start: "", end: "", reason: "" })
      await loadSchedule()
    } else {
      showToast(result.error?.message ?? "Failed to send request.", "danger")
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl">
        <Loading label="Loading your schedule…" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-4xl">
        <ErrorState title="Could not load schedule" message={error} onRetry={loadSchedule} />
      </div>
    )
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-text">My Schedule</h2>
        <p className="mt-1 text-sm text-muted">Your weekly hours and time-off requests.</p>
      </div>

      <Card title="My weekly hours">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DAY_KEYS.map((day) => {
            const dh = schedule?.days[day]
            return (
              <div key={day} className="border rounded-lg p-3 bg-surface flex flex-col">
                <div className="flex items-center gap-2 text-xs mb-2">
                  <span className="w-9">{DAY_MAP[day]}</span>
                </div>
                <div className="flex items-center gap-2 mb-1">
                    <Input
                      aria-label={`${day} start`}
                      value={dh?.start ?? ""}
                      placeholder="08:00"
                      onChange={(e) => {
                        setSchedule((prev) => {
                          const base = prev ?? { dentistUid: user?.uid ?? "", days: {} }
                          return {
                            dentistUid: base.dentistUid,
                            days: { ...base.days, [day]: { start: e.target.value, end: base.days[day]?.end ?? "" } },
                          }
                        })
                      }}
                    />
                    <Input
                      aria-label={`${day} end`}
                      value={dh?.end ?? ""}
                      placeholder="17:00"
                      onChange={(e) => {
                        setSchedule((prev) => {
                          const base = prev ?? { dentistUid: user?.uid ?? "", days: {} }
                          return {
                            dentistUid: base.dentistUid,
                            days: { ...base.days, [day]: { start: base.days[day]?.start ?? "", end: e.target.value } },
                          }
                        })
                      }}
                    />
                </div>
                <Button variant="outline" size="sm" onClick={() => saveSchedule()} disabled={!schedule}>Save</Button>
              </div>
            )
          })}
        </div>
      </Card>

      <Card title="My time-off requests">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-medium text-text">Request time off</p>
          </div>
          <Button variant="primary" onClick={() => setRequestDialog(true)}>New request</Button>
        </div>
        {requests.length === 0 ? (
          <p className="text-sm text-muted">No requests yet.</p>
        ) : (
          <div className="space-y-2">
            {requests.map((req) => (
              <div key={req.id} className="border rounded-lg p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm text-text">{req.date} {req.start}–{req.end}</div>
                  <div className="text-xs text-muted">{req.reason}</div>
                </div>
                <StatusBadge status={req.status}>{req.status}</StatusBadge>
              </div>
            ))}
          </div>
        )}

        <Dialog open={requestDialog} onClose={() => setRequestDialog(false)} title="Request time off">
          <form onSubmit={handleRequestSubmit} className="space-y-4">
            <FormField label="Date" htmlFor="req-date" required>
              <Input id="req-date" type="date" value={requestForm.date} onChange={(e) => setRequestForm((f) => ({ ...f, date: e.target.value }))} required />
            </FormField>
            <FormField label="Start time" htmlFor="req-start" required>
              <Input id="req-start" type="time" value={requestForm.start} onChange={(e) => setRequestForm((f) => ({ ...f, start: e.target.value }))} required />
            </FormField>
            <FormField label="End time" htmlFor="req-end" required>
              <Input id="req-end" type="time" value={requestForm.end} onChange={(e) => setRequestForm((f) => ({ ...f, end: e.target.value }))} required />
            </FormField>
            <FormField label="Reason" htmlFor="req-reason" required>
              <Input id="req-reason" value={requestForm.reason} onChange={(e) => setRequestForm((f) => ({ ...f, reason: e.target.value }))} required />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRequestDialog(false)}>Cancel</Button>
              <Button type="submit">Send request</Button>
            </div>
          </form>
        </Dialog>
      </Card>

      <Card title="Your specialties">
        <p className="text-sm text-muted">Your profile specialties are managed by an admin in Staff Accounts.</p>
      </Card>
    </div>
  )

  async function saveSchedule() {
    if (!schedule || !user?.uid) return
    try {
      await saveDentistSchedule(user.uid, schedule.days ?? {})
      showToast("Schedule saved.")
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save schedule.", "danger")
    }
  }
}
