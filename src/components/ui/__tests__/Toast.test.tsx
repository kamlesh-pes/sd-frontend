import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import ToastViewport, { showToast } from '../Toast'

describe('ToastViewport', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows success and failure notifications with distinct accessible styles', () => {
    render(<ToastViewport />)

    act(() => {
      showToast('success', 'Product saved.')
      showToast('error', 'Unable to save product.')
    })

    expect(screen.getByRole('status')).toHaveTextContent('Product saved.')
    expect(screen.getByRole('status')).toHaveClass('bg-green-50')
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to save product.')
    expect(screen.getByRole('alert')).toHaveClass('bg-red-50')
  })

  it('allows a notification to be dismissed', async () => {
    const user = userEvent.setup()
    render(<ToastViewport />)

    act(() => showToast('success', 'Saved.'))
    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
