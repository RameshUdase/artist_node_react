import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Search, ShoppingCart, User, Menu, X, Heart, Palette } from 'lucide-react'
import useAuthStore from '../stores/authStore'
import useCartStore from '../stores/cartStore'
import SearchModal from './SearchModal'

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isAuthenticated, logout } = useAuthStore()
  const { getItemCount } = useCartStore()

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/')
    setIsMenuOpen(false)
  }

  const isActive = (path) => location.pathname === path

  return (
    <>
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled 
          ? 'bg-white/95 backdrop-blur-md shadow-medium border-b border-secondary-100' 
          : 'bg-transparent'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <Link to="/" className="flex items-center space-x-2">
              <Palette className="h-8 w-8 text-primary-600" />
              <span className="text-xl lg:text-2xl font-bold text-secondary-900">
                Art Gallery
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-8">
              <Link
                to="/"
                className={`text-sm font-medium transition-colors ${
                  isActive('/') 
                    ? 'text-primary-600' 
                    : 'text-secondary-700 hover:text-primary-600'
                }`}
              >
                Home
              </Link>
              <Link
                to="/gallery"
                className={`text-sm font-medium transition-colors ${
                  isActive('/gallery') 
                    ? 'text-primary-600' 
                    : 'text-secondary-700 hover:text-primary-600'
                }`}
              >
                Gallery
              </Link>
              {isAuthenticated && (
                <>
                  <Link
                    to="/orders"
                    className={`text-sm font-medium transition-colors ${
                      isActive('/orders') 
                        ? 'text-primary-600' 
                        : 'text-secondary-700 hover:text-primary-600'
                    }`}
                  >
                    Orders
                  </Link>
                  {user?.role === 'admin' && (
                    <Link
                      to="/admin"
                      className={`text-sm font-medium transition-colors ${
                        isActive('/admin') 
                          ? 'text-primary-600' 
                          : 'text-secondary-700 hover:text-primary-600'
                      }`}
                    >
                      Admin
                    </Link>
                  )}
                </>
              )}
            </nav>

            {/* Right side actions */}
            <div className="flex items-center space-x-4">
              {/* Search Button */}
              <button
                onClick={() => setIsSearchOpen(true)}
                className="p-2 text-secondary-600 hover:text-primary-600 transition-colors"
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>

              {/* Cart */}
              {isAuthenticated && (
                <Link
                  to="/cart"
                  className="relative p-2 text-secondary-600 hover:text-primary-600 transition-colors"
                  aria-label="Shopping cart"
                >
                  <ShoppingCart className="h-5 w-5" />
                  {getItemCount() > 0 && (
                    <span className="absolute -top-1 -right-1 bg-primary-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                      {getItemCount()}
                    </span>
                  )}
                </Link>
              )}

              {/* User Menu */}
              {isAuthenticated ? (
                <div className="relative">
                  <button
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    className="flex items-center space-x-2 p-2 text-secondary-600 hover:text-primary-600 transition-colors"
                    aria-label="User menu"
                  >
                    <User className="h-5 w-5" />
                    <span className="hidden sm:block text-sm font-medium">
                      {user?.name}
                    </span>
                  </button>

                  {/* Dropdown Menu */}
                  {isMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-large border border-secondary-100 py-2 z-50">
                      <Link
                        to="/profile"
                        className="block px-4 py-2 text-sm text-secondary-700 hover:bg-secondary-50 transition-colors"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        Profile
                      </Link>
                      <Link
                        to="/orders"
                        className="block px-4 py-2 text-sm text-secondary-700 hover:bg-secondary-50 transition-colors"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        My Orders
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center space-x-3">
                  <Link
                    to="/login"
                    className="text-sm font-medium text-secondary-700 hover:text-primary-600 transition-colors"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="btn-primary text-sm"
                  >
                    Sign Up
                  </Link>
                </div>
              )}

              {/* Mobile menu button */}
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="lg:hidden p-2 text-secondary-600 hover:text-primary-600 transition-colors"
                aria-label="Toggle menu"
              >
                {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation */}
          {isMenuOpen && (
            <div className="lg:hidden border-t border-secondary-200 py-4">
              <nav className="flex flex-col space-y-3">
                <Link
                  to="/"
                  className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                    isActive('/') 
                      ? 'bg-primary-50 text-primary-600' 
                      : 'text-secondary-700 hover:bg-secondary-50'
                  }`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  Home
                </Link>
                <Link
                  to="/gallery"
                  className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                    isActive('/gallery') 
                      ? 'bg-primary-50 text-primary-600' 
                      : 'text-secondary-700 hover:bg-secondary-50'
                  }`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  Gallery
                </Link>
                {isAuthenticated && (
                  <>
                    <Link
                      to="/cart"
                      className="px-3 py-2 text-sm font-medium text-secondary-700 hover:bg-secondary-50 rounded-lg transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      Cart ({getItemCount()})
                    </Link>
                    <Link
                      to="/orders"
                      className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                        isActive('/orders') 
                          ? 'bg-primary-50 text-primary-600' 
                          : 'text-secondary-700 hover:bg-secondary-50'
                      }`}
                      onClick={() => setIsMenuOpen(false)}
                    >
                      Orders
                    </Link>
                    <Link
                      to="/profile"
                      className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                        isActive('/profile') 
                          ? 'bg-primary-50 text-primary-600' 
                          : 'text-secondary-700 hover:bg-secondary-50'
                      }`}
                      onClick={() => setIsMenuOpen(false)}
                    >
                      Profile
                    </Link>
                    {user?.role === 'admin' && (
                      <Link
                        to="/admin"
                        className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                          isActive('/admin') 
                            ? 'bg-primary-50 text-primary-600' 
                            : 'text-secondary-700 hover:bg-secondary-50'
                        }`}
                        onClick={() => setIsMenuOpen(false)}
                      >
                        Admin Dashboard
                      </Link>
                    )}
                  </>
                )}
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Spacer for fixed header */}
      <div className="h-16 lg:h-20" />

      {/* Search Modal */}
      <SearchModal 
        isOpen={isSearchOpen} 
        onClose={() => setIsSearchOpen(false)} 
      />
    </>
  )
}

export default Header
