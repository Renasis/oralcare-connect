import { useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { Button, Card, FormField, Input } from "../components"

interface LoginFormProps {
  onLogin: (email: string, password: string) => Promise<void>
  onForgotPassword: () => void
}

export function LoginForm({ onLogin, onForgotPassword }: LoginFormProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    if (!email || !password) {
      setError("Please enter your email and password.")
      return
    }
    setSubmitting(true)
    try {
      await onLogin(email, password)
      navigate("/")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card title="Sign in">
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Email" htmlFor="login-email" required>
          <Input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </FormField>
        <FormField label="Password" htmlFor="login-password" required>
          <Input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </FormField>
        {error && <p className="mb-4 text-sm text-danger">{error}</p>}
        <Button type="submit" loading={submitting} className="w-full">
          Sign in
        </Button>
        <p className="mt-4 text-center text-sm text-muted">
          Forgot password?{" "}
          <button type="button" onClick={onForgotPassword} className="underline hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            Reset via email link
          </button>
        </p>
      </form>
    </Card>
  )
}
