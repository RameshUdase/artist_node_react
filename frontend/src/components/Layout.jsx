import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import useAuthStore from '../stores/authStore'
import useCartStore from '../stores/cartStore'

const Layout = ({ children }) => {
  const location = useLocation()
  const { initialize: initializeAuth } = useAuthStore()
  const { initialize: initializeCart } = useCartStore()

  useEffect(() => {
    // Initialize auth and cart on app load
    initializeAuth()
    initializeCart()
  }, [initializeAuth, initializeCart])

  useEffect(() => {
    // Scroll to top on route change
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="min-h-screen flex flex-col bg-secondary-50">
      <Header />
      <main className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  )
}

export default Layout
