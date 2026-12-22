import { useState } from 'react'
import {
  Button,
  Card,
  Dialog,
  Empty,
  ErrorState,
  FormField,
  Input,
  Loading,
  Select,
  StatusBadge,
  Table,
  useToast,
} from '../shared/components'
import { applyTheme, resetTheme } from '../shared/theme'
import { useBranding } from '../shared/branding'

interface PatientRow {
  id: string
  name: string
  service: string
  dentist: string
  date: string
  status: string
}

const patients: PatientRow[] = [
  { id: 'p1', name: 'Juan Dela Cruz', service: 'Check-up', dentist: 'Dr. Reyes', date: '2026-12-22', status: 'pending' },
  { id: 'p2', name: 'Maria Santos', service: 'Cleaning', dentist: 'Dr. Reyes', date: '2026-12-23', status: 'confirmed' },
  { id: 'p3', name: 'Pedro Lim', service: 'Filling', dentist: 'Dr. Cruz', date: '2026-12-24', status: 'completed' },
]

const columns = [
  { key: 'name', header: 'Name', render: (row: PatientRow) => row.name },
  { key: 'service', header: 'Service', render: (row: PatientRow) => row.service },
  { key: 'dentist', header: 'Dentist', render: (row: PatientRow) => row.dentist },
  { key: 'date', header: 'Date', render: (row: PatientRow) => row.date },
  { key: 'status', header: 'Status', render: (row: PatientRow) => <StatusBadge status={row.status}>{row.status}</StatusBadge> },
]

export function UiPreview() {
  const { systemName } = useBranding()
  const { showToast } = useToast()

  const [tableMode, setTableMode] = useState<'data' | 'loading' | 'empty' | 'error'>('data')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [formText, setFormText] = useState('')
  const [themePrimary, setThemePrimary] = useState('#0F766E')
  const [themeAccent, setThemeAccent] = useState('#0EA5E9')

  const applyPreviewTheme = (primary: string, accent: string) => {
    applyTheme({ primary, accent })
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-text">UI Preview</h2>
        <p className="mt-1 text-sm text-muted">
          Branding: {systemName} (temporary preview, read from the branding provider).
        </p>
      </div>

      {/* Buttons */}
      <Card title="Button">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Card>

      {/* Form controls */}
      <Card title="Form controls">
        <FormField label="Text input" htmlFor="preview-text" hint="A text field.">
          <Input id="preview-text" value={formText} onChange={(e) => setFormText(e.target.value)} placeholder="Type something…" />
        </FormField>
        <FormField label="Select" htmlFor="preview-select">
          <Select
            id="preview-select"
            defaultValue="a"
            options={[
              { value: 'a', label: 'Option A' },
              { value: 'b', label: 'Option B' },
              { value: 'c', label: 'Option C (disabled)', disabled: true },
            ]}
          />
        </FormField>
        <FormField label="Text input (error)" htmlFor="preview-text2" error="This value is invalid.">
          <Input id="preview-text2" defaultValue="bad value" invalid />
        </FormField>
      </Card>

      {/* Table with modes */}
      <Card title="Table">
        <div className="mb-4 flex items-center gap-2">
          {(['data', 'loading', 'empty', 'error'] as const).map((mode) => (
            <Button key={mode} size="sm" variant={tableMode === mode ? 'primary' : 'outline'} onClick={() => setTableMode(mode)}>
              {mode}
            </Button>
          ))}
        </div>
        <Table
          columns={columns}
          rows={tableMode === 'data' ? patients : []}
          rowKey={(row) => row.id}
          loading={tableMode === 'loading'}
          error={tableMode === 'error' ? 'Failed to load data.' : null}
        />
      </Card>

      {/* Status badges */}
      <Card title="Status badges">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="pending">pending</StatusBadge>
          <StatusBadge status="confirmed">confirmed</StatusBadge>
          <StatusBadge status="checked-in">checked-in</StatusBadge>
          <StatusBadge status="in-treatment">in-treatment</StatusBadge>
          <StatusBadge status="completed">completed</StatusBadge>
          <StatusBadge status="cancelled">cancelled</StatusBadge>
          <StatusBadge status="no-show">no-show</StatusBadge>
          <StatusBadge variant="neutral">unknown status</StatusBadge>
        </div>
      </Card>

      {/* Dialog */}
      <Card title="Dialog">
        <Button variant="outline" onClick={() => setDialogOpen(true)}>
          Open dialog
        </Button>
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="Confirm action"
        >
          <p className="mb-4">This is a temporary dialog for the UI preview.</p>
          <Button variant="primary" onClick={() => setDialogOpen(false)}>OK</Button>
        </Dialog>
      </Card>

      {/* Loading / Empty / Error states */}
      <div className="grid gap-4 md:grid-cols-3">
        <Loading label="Loading example" />
        <Empty title="Nothing here" description="There is nothing to display." />
        <ErrorState message="This content failed to load." />
      </div>

      {/* Theme override demo */}
      <Card title="Theme override (primary & accent)">
        <p className="mb-2 text-sm text-muted">
          Changing these values updates the theme at runtime (as system settings will).
        </p>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={themePrimary}
            onChange={(e) => { setThemePrimary(e.target.value); applyPreviewTheme(e.target.value, themeAccent) }}
            aria-label="Primary color"
            className="h-10 w-16 cursor-pointer rounded border border-slate-200"
          />
          <input
            type="color"
            value={themeAccent}
            onChange={(e) => { setThemeAccent(e.target.value); applyPreviewTheme(themePrimary, e.target.value) }}
            aria-label="Accent color"
            className="h-10 w-16 cursor-pointer rounded border border-slate-200"
          />
          <Button size="sm" variant="outline" onClick={() => { resetTheme(); setThemePrimary('#0F766E'); setThemeAccent('#0EA5E9'); }}>
            Reset
          </Button>
        </div>
      </Card>

      {/* Toasts */}
      <Card title="Toasts">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => showToast('Action completed.', 'success')}>Success toast</Button>
          <Button variant="outline" size="sm" onClick={() => showToast('Reminder set.', 'warning')}>Warning toast</Button>
          <Button variant="outline" size="sm" onClick={() => showToast('Something failed.', 'danger')}>Danger toast</Button>
          <Button variant="outline" size="sm" onClick={() => showToast('Heads up!', 'info')}>Info toast</Button>
        </div>
      </Card>
    </div>
  )
}
