import { Navigate, Outlet } from 'react-router-dom'
import useAuthStore from '../stores/authStore'

const AdminRoute = () => {
  const { isAuthenticated, isAdmin } = useAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!isAdmin()) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

export default AdminRoute
