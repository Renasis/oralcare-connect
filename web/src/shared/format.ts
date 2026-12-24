export function formatPesos(centavos: number): string {
  if (!Number.isInteger(centavos)) centavos = Math.round(centavos)
  const pesos = centavos / 100
  return `₱${pesos.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function parsePesos(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  return Math.round(Number(trimmed) * 100)
}
