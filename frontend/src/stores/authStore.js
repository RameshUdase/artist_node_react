import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../services/api'

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      // Login
      login: async (email, password) => {
        set({ isLoading: true })
        try {
          const response = await api.post('/auth/login', { email, password })
          const { token, user } = response.data
          
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false
          })
          
          // Set token in API headers
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
          
          return { success: true, user }
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      // Register
      register: async (userData) => {
        set({ isLoading: true })
        try {
          const response = await api.post('/auth/register', userData)
          const { token, user } = response.data
          
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false
          })
          
          // Set token in API headers
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
          
          return { success: true, user }
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      // Logout
      logout: () => {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false
        })
        
        // Remove token from API headers
        delete api.defaults.headers.common['Authorization']
      },

      // Update profile
      updateProfile: async (profileData) => {
        try {
          const response = await api.put('/auth/profile', profileData)
          const { user } = response.data
          
          set({ user })
          return { success: true, user }
        } catch (error) {
          throw error
        }
      },

      // Change password
      changePassword: async (currentPassword, newPassword) => {
        try {
          await api.put('/auth/change-password', {
            currentPassword,
            newPassword
          })
          return { success: true }
        } catch (error) {
          throw error
        }
      },

      // Check if user is admin
      isAdmin: () => {
        const { user } = get()
        return user?.role === 'admin'
      },

      // Initialize auth state
      initialize: () => {
        const { token } = get()
        if (token) {
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
        }
      },

      // Refresh user data
      refreshUser: async () => {
        try {
          const response = await api.get('/auth/profile')
          const { user } = response.data
          set({ user })
          return user
        } catch (error) {
          // If token is invalid, logout
          if (error.response?.status === 401) {
            get().logout()
          }
          throw error
        }
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ 
        user: state.user, 
        token: state.token, 
        isAuthenticated: state.isAuthenticated 
      }),
    }
  )
)

export default useAuthStore
