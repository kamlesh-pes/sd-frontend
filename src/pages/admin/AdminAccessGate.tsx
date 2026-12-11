import { useEffect, useState, type ReactNode } from 'react'
import { verifyAdminAccess } from '../../lib/api/auth'
import { authRequiredEvent } from '../../lib/auth/session'
import { AdminAccessDenied } from './index'

interface AdminAccessGateProps {
  children: ReactNode
}

export function AdminAccessGate({ children }: AdminAccessGateProps) {
  const [status, setStatus] = useState<'checking' | 'allowed' | 'denied' | 'redirecting'>('checking')

  useEffect(() => {
    let isCurrentAttempt = true
    setStatus('checking')

    verifyAdminAccess()
      .then((isAdmin) => {
        if (isCurrentAttempt) {
          setStatus(isAdmin ? 'allowed' : 'denied')
        }
      })
      .catch(() => {
        if (isCurrentAttempt) {
          if (window.location.pathname !== '/login') {
            const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`
            window.dispatchEvent(new CustomEvent(authRequiredEvent, { detail: { returnTo } }))
          }
          setStatus('redirecting')
        }
      })

    return () => {
      isCurrentAttempt = false
    }
  }, [])

  if (status === 'checking') {
    return (
      <main className="mx-auto max-w-xl p-6 text-sm text-muted-foreground" role="status">
        Verifying admin access...
      </main>
    )
  }

  if (status === 'denied') {
    return (
      <main className="p-6">
        <AdminAccessDenied />
      </main>
    )
  }

  if (status === 'redirecting') {
    return (
      <main className="mx-auto max-w-xl p-6 text-sm text-muted-foreground" role="status">
        Redirecting to sign in...
      </main>
    )
  }

  return <>{children}</>
}

export default AdminAccessGate
