export function parseMoneyToCents(value: string): number | null {
  const normalized = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null
  }

  const [whole, fraction = ''] = normalized.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
}

export function isFreeShipping(value: string | number | undefined): boolean {
  if (value === undefined) {
    return false
  }

  return parseMoneyToCents(String(value)) === 0
}

export function formatCentsAsMoney(cents: number): string {
  return (cents / 100).toFixed(2)
}

export function formatIndianCurrency(value: string | number): string {
  const numericValue = typeof value === 'number'
    ? value
    : Number.parseFloat(String(value).replace(/,/g, ''))

  if (!Number.isFinite(numericValue)) {
    return '₹0.00'
  }

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numericValue)

  return `₹${formatted}`
}
