import { useState, type FormEvent } from "react"
import { Button, Card, FormField, Input } from "../components"

interface ForgotPasswordFormProps {
  onSendReset: (email: string) => Promise<void>
  onBackToLogin: () => void
}

export function ForgotPasswordForm({ onSendReset, onBackToLogin }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle")
  const [error, setError] = useState("")

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    if (!email) {
      setError("Please enter your email address.")
      return
    }
    setStatus("loading")
    try {
      await onSendReset(email)
      setStatus("sent")
    } catch (err) {
      setStatus("error")
      setError(err instanceof Error ? err.message : "Failed to send reset email.")
    }
  }

  if (status === "sent") {
    return (
      <Card title="Reset email sent">
        <p className="mb-4 text-sm text-muted">
          If an account with that email exists, a password reset link has been sent.
        </p>
        <Button onClick={onBackToLogin} variant="outline" className="w-full">
          Back to sign in
        </Button>
      </Card>
    )
  }

  return (
    <Card title="Forgot password">
      <p className="mb-6 text-sm text-muted">
        Enter your email address and we will send you a link to set a new password.
      </p>
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Email" htmlFor="forgot-email" required>
          <Input
            id="forgot-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            invalid={error.length > 0}
          />
        </FormField>
        {error && <p className="mb-4 text-sm text-danger">{error}</p>}
        <Button type="submit" loading={status === "loading"} className="w-full">
          Send reset link
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        <button type="button" onClick={onBackToLogin} className="underline hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          Back to sign in
        </button>
      </p>
    </Card>
  )
}
