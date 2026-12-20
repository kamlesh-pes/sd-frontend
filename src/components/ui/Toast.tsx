import { useCallback, useEffect, useRef, useState } from 'react'

export type ToastType = 'success' | 'error'

interface ToastMessage {
  id: number
  type: ToastType
  message: string
}

interface ToastEventDetail {
  type: ToastType
  message: string
}

const toastEventName = 'sahastra-toast'
const toastDurationMs = 5000
let nextToastId = 0

export function showToast(type: ToastType, message: string) {
  const normalizedMessage = message.trim()
  if (!normalizedMessage || typeof window === 'undefined') {
    return
  }

  window.dispatchEvent(
    new CustomEvent<ToastEventDetail>(toastEventName, {
      detail: { type, message: normalizedMessage },
    }),
  )
}

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const timers = useRef(new Map<number, number>())

  const dismissToast = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timers.current.delete(id)
    }
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  useEffect(() => {
    const handleToast = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail
      if (!detail || typeof detail !== 'object') {
        return
      }

      const { type, message } = detail as Partial<ToastEventDetail>
      if ((type !== 'success' && type !== 'error') || typeof message !== 'string') {
        return
      }

      const id = ++nextToastId
      setToasts((current) => [...current, { id, type, message }])
      timers.current.set(id, window.setTimeout(() => dismissToast(id), toastDurationMs))
    }

    window.addEventListener(toastEventName, handleToast)
    return () => {
      window.removeEventListener(toastEventName, handleToast)
      timers.current.forEach((timer) => window.clearTimeout(timer))
      timers.current.clear()
    }
  }, [dismissToast])

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 top-20 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex items-start justify-between gap-3 rounded-md border p-4 text-sm shadow-lg ${
            toast.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-950'
              : 'border-red-200 bg-red-50 text-red-950'
          }`}
        >
          <p>{toast.message}</p>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(toast.id)}
            className="shrink-0 rounded px-1 text-lg leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}

export default ToastViewport
