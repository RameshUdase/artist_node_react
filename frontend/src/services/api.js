import axios from 'axios'

// Create axios instance
const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Get token from localStorage
    const token = localStorage.getItem('auth-storage')
    if (token) {
      try {
        const parsedToken = JSON.parse(token)
        if (parsedToken.state?.token) {
          config.headers.Authorization = `Bearer ${parsedToken.state.token}`
        }
      } catch (error) {
        console.error('Error parsing token:', error)
      }
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    // Handle authentication errors
    if (error.response?.status === 401) {
      // Clear invalid token
      localStorage.removeItem('auth-storage')
      window.location.href = '/login'
    }
    
    // Handle network errors
    if (!error.response) {
      console.error('Network error:', error.message)
      return Promise.reject(new Error('Network error. Please check your connection.'))
    }
    
    return Promise.reject(error)
  }
)

// API endpoints
export const endpoints = {
  // Auth
  auth: {
    login: '/auth/login',
    register: '/auth/register',
    profile: '/auth/profile',
    changePassword: '/auth/change-password',
  },
  
  // Artworks
  artworks: {
    list: '/art',
    detail: (id) => `/art/${id}`,
    review: (id) => `/art/${id}/review`,
    categories: '/art/categories/list',
  },
  
  // Cart
  cart: {
    list: '/cart',
    add: '/cart/add',
    update: (id) => `/cart/${id}`,
    remove: (id) => `/cart/${id}`,
    clear: '/cart',
    summary: '/cart/summary',
  },
  
  // Orders
  orders: {
    create: '/orders',
    list: '/orders',
    detail: (id) => `/orders/${id}`,
    updateStatus: (id) => `/orders/${id}/status`,
    cancel: (id) => `/orders/${id}/cancel`,
    adminList: '/orders/admin/all',
    adminStats: '/orders/admin/stats',
  },
  
  // Payment
  payment: {
    createOrder: '/payment/create-order',
    verify: '/payment/verify',
    status: (orderId) => `/payment/status/${orderId}`,
    refund: '/payment/refund',
    methods: '/payment/methods',
  },
  
  // Admin
  admin: {
    dashboard: '/admin/dashboard',
    artworks: '/admin/artworks',
    artworkDetail: (id) => `/admin/artworks/${id}`,
    updateArtwork: (id) => `/admin/artworks/${id}`,
    deleteArtwork: (id) => `/admin/artworks/${id}`,
    users: '/admin/users',
    updateUserRole: (id) => `/admin/users/${id}/role`,
    reviews: '/admin/reviews',
    deleteReview: (id) => `/admin/reviews/${id}`,
    categories: '/admin/categories',
  },
}

// Helper functions
export const handleApiError = (error) => {
  if (error.response?.data?.message) {
    return error.response.data.message
  }
  
  if (error.response?.data?.errors) {
    return error.response.data.errors.map(err => err.msg).join(', ')
  }
  
  return error.message || 'An unexpected error occurred'
}

export const formatPrice = (price) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price)
}

export const formatDate = (dateString) => {
  return new Date(dateString).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export const formatDateTime = (dateString) => {
  return new Date(dateString).toLocaleString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default api
