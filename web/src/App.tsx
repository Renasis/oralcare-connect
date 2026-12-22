import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { BrandingProvider } from './shared/branding'
import { ToastProvider } from './shared/components/Toast'
import { Layout } from './shared/Layout'
import { UiPreview } from './pages/UiPreview'

export default function App() {
  return (
    <BrandingProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="/ui-preview" element={<UiPreview />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </BrandingProvider>
  )
}

function Home() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-semibold text-text">Home</h2>
      <p className="mt-2 text-sm text-muted">
        UI foundation is in place. Use the navigation to open the UI Preview page.
      </p>
    </div>
  )
}
