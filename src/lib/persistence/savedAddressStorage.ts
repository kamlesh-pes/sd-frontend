import type { ShippingAddress } from '../../components/checkout/AddressForm'

export const savedAddressStorageKey = (userId: string): string =>
  `sd-saved-addresses:${encodeURIComponent(userId)}`

export interface SavedAddress extends ShippingAddress {
  id: string
  label: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeSavedAddress(value: unknown): SavedAddress | null {
  if (!isRecord(value)) {
    return null
  }

  const { id, label, shippingAddress, city, state, postalCode, country } = value
  if (
    typeof id !== 'string' || !id.trim()
    || typeof label !== 'string' || !label.trim()
    || typeof shippingAddress !== 'string' || !shippingAddress.trim()
    || typeof city !== 'string' || !city.trim()
    || typeof state !== 'string' || !state.trim()
    || typeof postalCode !== 'string' || !postalCode.trim()
    || typeof country !== 'string' || !country.trim()
  ) {
    return null
  }

  return {
    id: id.trim(),
    label: label.trim(),
    shippingAddress: shippingAddress.trim(),
    city: city.trim(),
    state: state.trim(),
    postalCode: postalCode.trim(),
    country: country.trim(),
  }
}

export function loadSavedAddresses(userId: string): SavedAddress[] {
  const raw = window.localStorage.getItem(savedAddressStorageKey(userId))
  if (!raw) {
    return []
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('Saved addresses could not be read from this browser.')
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Saved addresses could not be read from this browser.')
  }

  return parsed
    .map(normalizeSavedAddress)
    .filter((address): address is SavedAddress => address !== null)
}

export function saveSavedAddresses(userId: string, addresses: SavedAddress[]): void {
  window.localStorage.setItem(savedAddressStorageKey(userId), JSON.stringify(addresses))
}
