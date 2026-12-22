import { Component, type ErrorInfo, type ReactNode } from "react"

export interface ErrorBoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

export interface ErrorBoundaryState {
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, errorInfo: null }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ error, errorInfo })
    console.error("ErrorBoundary caught an error:", error, errorInfo)
  }

  render() {
    if (this.state.error) return this.props.fallback
    return this.props.children
  }
}