export function ErrorFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 text-center">
      <div>
        <h2 className="mb-4 text-xl font-semibold text-danger">Something went wrong</h2>
        <p className="text-muted">
          An unexpected error occurred. Please try refreshing the page.
        </p>
      </div>
    </div>
  )
}