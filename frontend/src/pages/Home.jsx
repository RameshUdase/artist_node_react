import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Star, Heart, ShoppingCart, Palette, Users, Award, Truck } from 'lucide-react'
import { useQuery } from 'react-query'
import api, { endpoints, formatPrice } from '../services/api'
import useAuthStore from '../stores/authStore'
import useCartStore from '../stores/cartStore'
import toast from 'react-hot-toast'

const Home = () => {
  const { isAuthenticated } = useAuthStore()
  const { addToCart } = useCartStore()
  const [currentSlide, setCurrentSlide] = useState(0)

  // Fetch featured artworks
  const { data: featuredData, isLoading: featuredLoading } = useQuery(
    ['featured-artworks'],
    () => api.get(`${endpoints.artworks.list}?limit=6`),
    { staleTime: 5 * 60 * 1000 } // 5 minutes
  )

  // Fetch categories
  const { data: categoriesData } = useQuery(
    ['categories'],
    () => api.get(endpoints.artworks.categories),
    { staleTime: 10 * 60 * 1000 } // 10 minutes
  )

  // Auto-advance hero slides
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % 3)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  const heroSlides = [
    {
      title: "Discover Unique Artworks",
      subtitle: "Explore our curated collection of paintings, sculptures, and digital art from talented artists worldwide.",
      image: "/hero-1.jpg",
      cta: "Browse Gallery"
    },
    {
      title: "Support Local Artists",
      subtitle: "Connect with emerging and established artists, bringing their creative vision to your space.",
      image: "/hero-2.jpg",
      cta: "Meet Artists"
    },
    {
      title: "Art for Every Style",
      subtitle: "From contemporary abstracts to classical masterpieces, find the perfect piece for your home.",
      image: "/hero-3.jpg",
      cta: "Shop Now"
    }
  ]

  const features = [
    {
      icon: Palette,
      title: "Curated Collection",
      description: "Handpicked artworks from verified artists and galleries"
    },
    {
      icon: Users,
      title: "Artist Community",
      description: "Direct connection with talented creators worldwide"
    },
    {
      icon: Award,
      title: "Quality Assured",
      description: "Every piece is authenticated and quality-checked"
    },
    {
      icon: Truck,
      title: "Safe Delivery",
      description: "Professional packaging and secure shipping"
    }
  ]

  const handleAddToCart = async (artworkId) => {
    if (!isAuthenticated) {
      toast.error('Please login to add items to cart')
      return
    }

    try {
      await addToCart(artworkId, 1)
    } catch (error) {
      console.error('Failed to add to cart:', error)
    }
  }

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative h-screen overflow-hidden">
        {/* Background Slides */}
        {heroSlides.map((slide, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              index === currentSlide ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-black/30" />
            <img
              src={slide.image}
              alt={slide.title}
              className="w-full h-full object-cover"
            />
          </div>
        ))}

        {/* Hero Content */}
        <div className="relative z-10 flex items-center justify-center h-full text-center text-white px-4">
          <div className="max-w-4xl">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
              {heroSlides[currentSlide].title}
            </h1>
            <p className="text-xl md:text-2xl mb-8 text-gray-200 animate-fade-in">
              {heroSlides[currentSlide].subtitle}
            </p>
            <Link
              to="/gallery"
              className="inline-flex items-center space-x-2 bg-primary-600 hover:bg-primary-700 text-white px-8 py-4 rounded-lg text-lg font-semibold transition-colors duration-200 animate-fade-in"
            >
              <span>{heroSlides[currentSlide].cta}</span>
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>

        {/* Slide Indicators */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex space-x-3">
          {heroSlides.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentSlide(index)}
              className={`w-3 h-3 rounded-full transition-colors ${
                index === currentSlide ? 'bg-white' : 'bg-white/50'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="section-title">Why Choose Art Gallery?</h2>
            <p className="section-subtitle">
              We're committed to bringing you the finest artworks and the best shopping experience
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="text-center p-6 rounded-xl hover:shadow-medium transition-shadow duration-300"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 bg-primary-100 text-primary-600 rounded-full mb-4">
                  <feature.icon className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-semibold text-secondary-900 mb-3">
                  {feature.title}
                </h3>
                <p className="text-secondary-600 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Artworks */}
      <section className="py-20 bg-secondary-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="section-title">Featured Artworks</h2>
            <p className="section-subtitle">
              Discover our handpicked selection of exceptional pieces
            </p>
          </div>

          {featuredLoading ? (
            <div className="text-center">
              <div className="spinner h-12 w-12 mx-auto mb-4"></div>
              <p className="text-secondary-600">Loading featured artworks...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {featuredData?.data?.artworks?.map((artwork) => (
                <div key={artwork.id} className="card group">
                  <div className="relative overflow-hidden">
                    <img
                      src={artwork.image_url || '/placeholder-artwork.jpg'}
                      alt={artwork.title}
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300" />
                    
                    {/* Quick Actions */}
                    <div className="absolute top-4 right-4 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <button className="p-2 bg-white/90 hover:bg-white rounded-full transition-colors">
                        <Heart className="h-4 w-4 text-red-500" />
                      </button>
                      <button 
                        onClick={() => handleAddToCart(artwork.id)}
                        className="p-2 bg-white/90 hover:bg-white rounded-full transition-colors"
                      >
                        <ShoppingCart className="h-4 w-4 text-primary-600" />
                      </button>
                    </div>
                  </div>

                  <div className="p-6">
                    <h3 className="text-xl font-semibold text-secondary-900 mb-2 group-hover:text-primary-600 transition-colors">
                      {artwork.title}
                    </h3>
                    <p className="text-secondary-600 mb-3">by {artwork.artist_name}</p>
                    
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-1">
                        <Star className="h-4 w-4 text-yellow-400 fill-current" />
                        <span className="text-sm text-secondary-600">
                          {artwork.average_rating?.toFixed(1) || '0.0'}
                        </span>
                        <span className="text-sm text-secondary-500">
                          ({artwork.review_count || 0})
                        </span>
                      </div>
                      <span className="text-lg font-bold text-primary-600">
                        {formatPrice(artwork.price)}
                      </span>
                    </div>

                    <Link
                      to={`/artwork/${artwork.id}`}
                      className="block w-full text-center py-2 border border-primary-600 text-primary-600 hover:bg-primary-600 hover:text-white rounded-lg transition-colors duration-200"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="text-center mt-12">
            <Link
              to="/gallery"
              className="inline-flex items-center space-x-2 btn-primary text-lg px-8 py-3"
            >
              <span>View All Artworks</span>
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="section-title">Explore by Category</h2>
            <p className="section-subtitle">
              Find the perfect artwork that matches your style and preferences
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {categoriesData?.data?.categories?.map((category) => (
              <Link
                key={category}
                to={`/gallery?category=${encodeURIComponent(category)}`}
                className="group block p-6 bg-secondary-50 hover:bg-primary-50 rounded-xl text-center transition-colors duration-200"
              >
                <div className="w-16 h-16 bg-primary-100 group-hover:bg-primary-200 rounded-full flex items-center justify-center mx-auto mb-4 transition-colors duration-200">
                  <Palette className="h-8 w-8 text-primary-600" />
                </div>
                <h3 className="text-lg font-semibold text-secondary-900 group-hover:text-primary-700 transition-colors">
                  {category}
                </h3>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-primary-600 to-accent-600 text-white">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Start Your Art Collection?
          </h2>
          <p className="text-xl text-primary-100 mb-8">
            Join thousands of art lovers who have discovered their perfect pieces with us
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/gallery"
              className="inline-flex items-center justify-center px-8 py-3 bg-white text-primary-600 hover:bg-secondary-50 rounded-lg font-semibold transition-colors duration-200"
            >
              Browse Gallery
            </Link>
            {!isAuthenticated && (
              <Link
                to="/register"
                className="inline-flex items-center justify-center px-8 py-3 border-2 border-white text-white hover:bg-white hover:text-primary-600 rounded-lg font-semibold transition-colors duration-200"
              >
                Create Account
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

export default Home
