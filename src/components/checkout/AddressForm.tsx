import Input from '../ui/Input'
import Button from '../ui/Button'

export interface ShippingAddress {
  shippingAddress: string
  city: string
  state: string
  postalCode: string
  country: string
}

export interface AddressFormProps {
  address: ShippingAddress
  onNewAddress: () => void
  // eslint-disable-next-line no-unused-vars
  onChange: (field: keyof ShippingAddress, value: string) => void
}

export default function AddressForm({ address, onChange, onNewAddress }: AddressFormProps) {
  const fields: Array<{
    key: keyof ShippingAddress
    label: string
    placeholder: string
  }> = [
    { key: 'shippingAddress', label: 'Shipping address', placeholder: '123 Example Street, Apartment 4' },
    { key: 'city', label: 'City', placeholder: 'Bengaluru' },
    { key: 'state', label: 'State', placeholder: 'Karnataka' },
    { key: 'postalCode', label: 'Postal code', placeholder: '560001' },
    { key: 'country', label: 'Country', placeholder: 'India' },
  ]

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-foreground">Shipping address</h2>
        <Button type="button" variant="secondary" size="sm" onClick={onNewAddress}>
          Enter a new address
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.key} className={field.key === 'shippingAddress' ? 'sm:col-span-2' : ''}>
            <Input
              id={`checkout-${field.key}`}
              label={field.label}
              type="text"
              value={address[field.key]}
              onChange={(event) => onChange(field.key, event.target.value)}
              placeholder={field.placeholder}
              required
            />
          </div>
        ))}
      </div>
    </section>
  )
}
