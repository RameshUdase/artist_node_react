import { useState, useEffect, useRef } from 'react'
import { Search, X, Filter, Star } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from 'react-query'
import api, { endpoints, formatPrice } from '../services/api'

const SearchModal = ({ isOpen, onClose }) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [priceRange, setPriceRange] = useState({ min: '', max: '' })
  const [showFilters, setShowFilters] = useState(false)
  const modalRef = useRef()
  const inputRef = useRef()
  const navigate = useNavigate()

  // Fetch categories
  const { data: categoriesData } = useQuery(
    ['categories'],
    () => api.get(endpoints.artworks.categories),
    { enabled: isOpen }
  )

  // Fetch search results
  const { data: searchResults, isLoading } = useQuery(
    ['search', searchTerm, selectedCategory, priceRange],
    () => {
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (selectedCategory) params.append('category', selectedCategory)
      if (priceRange.min) params.append('minPrice', priceRange.min)
      if (priceRange.max) params.append('maxPrice', priceRange.max)
      params.append('limit', '20')
      
      return api.get(`${endpoints.artworks.list}?${params.toString()}`)
    },
    { 
      enabled: isOpen && (searchTerm || selectedCategory || priceRange.min || priceRange.max),
      debounceTime: 300
    }
  )

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus()
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }

    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose()
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen, onClose])

  const handleSearch = (e) => {
    e.preventDefault()
    if (searchTerm.trim()) {
      navigate(`/gallery?search=${encodeURIComponent(searchTerm.trim())}`)
      onClose()
    }
  }

  const handleArtworkClick = (artworkId) => {
    navigate(`/artwork/${artworkId}`)
    onClose()
  }

  const clearFilters = () => {
    setSearchTerm('')
    setSelectedCategory('')
    setPriceRange({ min: '', max: '' })
  }

  const hasActiveFilters = searchTerm || selectedCategory || priceRange.min || priceRange.max

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-start justify-center p-4">
      <div 
        ref={modalRef}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden animate-slide-up"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-secondary-200">
          <h2 className="text-xl font-semibold text-secondary-900">Search Artworks</h2>
          <button
            onClick={onClose}
            className="p-2 text-secondary-400 hover:text-secondary-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Form */}
        <div className="p-6 border-b border-secondary-200">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-secondary-400" />
              <input
                ref={inputRef}
                type="text"
                placeholder="Search artworks, artists, or categories..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>

            {/* Filters Toggle */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center space-x-2 text-sm text-secondary-600 hover:text-primary-600 transition-colors"
              >
                <Filter className="h-4 w-4" />
                <span>Filters</span>
              </button>
              
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-sm text-red-600 hover:text-red-700 transition-colors"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Filters */}
            {showFilters && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-secondary-200">
                {/* Category Filter */}
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Category
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="">All Categories</option>
                    {categoriesData?.data?.categories?.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Price Range */}
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Price Range (₹)
                  </label>
                  <div className="flex space-x-2">
                    <input
                      type="number"
                      placeholder="Min"
                      value={priceRange.min}
                      onChange={(e) => setPriceRange(prev => ({ ...prev, min: e.target.value }))}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                    <input
                      type="number"
                      placeholder="Max"
                      value={priceRange.max}
                      onChange={(e) => setPriceRange(prev => ({ ...prev, max: e.target.value }))}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Search Results */}
        <div className="flex-1 overflow-y-auto max-h-96">
          {isLoading ? (
            <div className="p-6 text-center">
              <div className="spinner h-8 w-8 mx-auto mb-4"></div>
              <p className="text-secondary-600">Searching...</p>
            </div>
          ) : searchResults?.data?.artworks?.length > 0 ? (
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-semibold text-secondary-900">
                Search Results ({searchResults.data.artworks.length})
              </h3>
              <div className="space-y-3">
                {searchResults.data.artworks.map((artwork) => (
                  <div
                    key={artwork.id}
                    onClick={() => handleArtworkClick(artwork.id)}
                    className="flex items-center space-x-4 p-3 rounded-lg hover:bg-secondary-50 cursor-pointer transition-colors"
                  >
                    <img
                      src={artwork.image_url || '/placeholder-artwork.jpg'}
                      alt={artwork.title}
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-secondary-900 truncate">
                        {artwork.title}
                      </h4>
                      <p className="text-sm text-secondary-600 truncate">
                        by {artwork.artist_name}
                      </p>
                      <div className="flex items-center space-x-2 mt-1">
                        <div className="flex items-center space-x-1">
                          <Star className="h-4 w-4 text-yellow-400 fill-current" />
                          <span className="text-sm text-secondary-600">
                            {artwork.average_rating?.toFixed(1) || '0.0'}
                          </span>
                        </div>
                        <span className="text-sm text-secondary-500">
                          ({artwork.review_count || 0} reviews)
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-primary-600">
                        {formatPrice(artwork.price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : hasActiveFilters ? (
            <div className="p-6 text-center">
              <p className="text-secondary-600">No artworks found matching your criteria.</p>
              <button
                onClick={clearFilters}
                className="mt-2 text-primary-600 hover:text-primary-700 text-sm"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="p-6 text-center">
              <Search className="h-12 w-12 text-secondary-300 mx-auto mb-4" />
              <p className="text-secondary-600">
                Start typing to search for artworks, artists, or categories
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default SearchModal
