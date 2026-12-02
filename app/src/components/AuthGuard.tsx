import { Navigate, useLocation } from 'react-router-dom'
import { tokenStorage } from '@/services/api/client'
import { usePermission } from '@/contexts/PermissionContext'
import { LoadingScreen, ContextErrorState } from '@/components/AuthState'

interface AuthGuardProps {
  children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const location = useLocation()
  const { loading, error, user, refresh } = usePermission()

  if (!tokenStorage.get()) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (loading) return <LoadingScreen />
  if (error || !user) return <ContextErrorState message={error} onRetry={refresh} />

  return <>{children}</>
}
