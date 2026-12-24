import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { Select } from "@/shared/components/Select"
import { FormField } from "@/shared/components/FormField"
import { Card } from "@/shared/components/Card"
import { createPatientWalkIn, createPatientWithAccount } from "./api"
import type { NewPatientInput } from "./types"
import { isValidBirthDate } from "@/shared/date"

export default function NewPatientPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [accountMode, setAccountMode] = useState<"account" | "walkin">("account")
  const [loading, setLoading] = useState(false)

  const [form, setForm] = useState<NewPatientInput>({
    fullName: "",
    birthDate: "",
    sex: "M",
    contactNo: "",
    email: "",
    address: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validateForm = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.fullName.trim()) next.fullName = "Full name is required."
    if (!isValidBirthDate(form.birthDate)) next.birthDate = "Birth date cannot be in the future."
    if (!form.sex) next.sex = "Sex is required."
    if (!form.contactNo.trim()) next.contactNo = "Contact number is required."
    if (accountMode === "account") {
      if (!form.email?.trim()) next.email = "Email is required to create an account."
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = "Enter a valid email address."
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return
    setLoading(true)
    try {
      if (accountMode === "account") {
        const result = await createPatientWithAccount(form)
        if (result.success) {
          showToast("Patient account created. A setup email was sent.", "success")
          navigate("/patients/pending")
        } else {
          showToast(result.error.message, "danger")
        }
      } else {
        const result = await createPatientWalkIn(form)
        if (result.success) {
          showToast("Walk-in patient created.", "success")
          navigate("/patients")
        } else {
          showToast(result.error.message, "danger")
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create patient."
      showToast(message, "danger")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card title="New patient">
        <div className="flex items-center justify-between mb-4">
          <label className="text-sm font-medium text-text">Create as</label>
          <div className="flex gap-2 rounded-lg border border-slate-200 bg-surface p-1">
            <Button
              variant={accountMode === "account" ? "outline" : "ghost"}
              size="sm"
              onClick={() => setAccountMode("account")}
            >
              With account (email)
            </Button>
            <Button
              variant={accountMode === "walkin" ? "outline" : "ghost"}
              size="sm"
              onClick={() => setAccountMode("walkin")}
            >
              Walk-in (no email)
            </Button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Full name" htmlFor="new-full-name" required error={errors.fullName}>
            <Input
              id="new-full-name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              invalid={!!errors.fullName}
              required
            />
          </FormField>
          <FormField label="Birth date" htmlFor="new-birth-date" required error={errors.birthDate}>
            <Input
              id="new-birth-date"
              type="date"
              value={form.birthDate}
              onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
              invalid={!!errors.birthDate}
              required
            />
          </FormField>
          <FormField label="Sex" htmlFor="new-sex" required error={errors.sex}>
            <Select
              id="new-sex"
              value={form.sex}
              options={[
                { value: "M", label: "Male" },
                { value: "F", label: "Female" },
                { value: "O", label: "Other" },
              ]}
              defaultValue="M"
              onChange={(e) => setForm({ ...form, sex: e.target.value })}
              required
            />
          </FormField>
          <FormField label="Contact no." htmlFor="new-contact-no" required error={errors.contactNo}>
            <Input
              id="new-contact-no"
              value={form.contactNo}
              onChange={(e) => setForm({ ...form, contactNo: e.target.value })}
              invalid={!!errors.contactNo}
              required
            />
          </FormField>
          {accountMode === "account" && (
            <FormField label="Email" htmlFor="new-email" required error={errors.email}>
              <Input
                id="new-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                invalid={!!errors.email}
                required
              />
            </FormField>
          )}
          <FormField label="Address" htmlFor="new-address">
            <Input
              id="new-address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => navigate("/patients")}>Cancel</Button>
            <Button variant="primary" type="submit" loading={loading}>
              {accountMode === "account" ? "Create account" : "Create walk-in"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
