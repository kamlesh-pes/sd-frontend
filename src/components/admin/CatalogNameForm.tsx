import { useState, type FormEvent } from 'react'
import Button from '../ui/Button'
import Input from '../ui/Input'
import type { CatalogNameRequest } from '../../lib/api/admin/catalog'

interface CatalogNameFormProps {
  title: string
  nameLabel: string
  error?: string | null
  // The callback's request parameter is part of this component's public TypeScript API.
  // eslint-disable-next-line no-unused-vars
  onSubmit: (request: CatalogNameRequest) => boolean | Promise<boolean>
  onCancel: () => void
}

export function CatalogNameForm({ title, nameLabel, error, onSubmit, onCancel }: CatalogNameFormProps) {
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      const created = await onSubmit({ name: name.trim(), slug: slug.trim() })
      if (created) {
        setName('')
        setSlug('')
        onCancel()
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <Input
        id={`new-${title.toLowerCase()}-name`}
        label={nameLabel}
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={120}
        required
      />
      <Input
        id={`new-${title.toLowerCase()}-slug`}
        label="Slug"
        value={slug}
        onChange={(event) => setSlug(event.target.value)}
        maxLength={140}
        required
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          Create {title.toLowerCase()}
        </Button>
      </div>
    </form>
  )
}

export default CatalogNameForm
