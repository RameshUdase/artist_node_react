import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../services/api'
import toast from 'react-hot-toast'

const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      isLoading: false,

      // Add item to cart
      addToCart: async (artworkId, quantity = 1) => {
        set({ isLoading: true })
        try {
          await api.post('/cart/add', { artworkId, quantity })
          
          // Refresh cart
          await get().fetchCart()
          
          toast.success('Added to cart successfully!')
          return { success: true }
        } catch (error) {
          toast.error(error.response?.data?.message || 'Failed to add to cart')
          throw error
        } finally {
          set({ isLoading: false })
        }
      },

      // Update item quantity
      updateQuantity: async (cartItemId, quantity) => {
        try {
          await api.put(`/cart/${cartItemId}`, { quantity })
          
          // Refresh cart
          await get().fetchCart()
          
          toast.success('Cart updated successfully!')
          return { success: true }
        } catch (error) {
          toast.error(error.response?.data?.message || 'Failed to update cart')
          throw error
        }
      },

      // Remove item from cart
      removeFromCart: async (cartItemId) => {
        try {
          await api.delete(`/cart/${cartItemId}`)
          
          // Refresh cart
          await get().fetchCart()
          
          toast.success('Item removed from cart')
          return { success: true }
        } catch (error) {
          toast.error(error.response?.data?.message || 'Failed to remove item')
          throw error
        }
      },

      // Clear cart
      clearCart: async () => {
        try {
          await api.delete('/cart')
          set({ items: [] })
          toast.success('Cart cleared successfully!')
          return { success: true }
        } catch (error) {
          toast.error(error.response?.data?.message || 'Failed to clear cart')
          throw error
        }
      },

      // Fetch cart from server
      fetchCart: async () => {
        try {
          const response = await api.get('/cart')
          const { cartItems } = response.data
          set({ items: cartItems })
          return cartItems
        } catch (error) {
          console.error('Failed to fetch cart:', error)
          return []
        }
      },

      // Get cart summary
      getCartSummary: async () => {
        try {
          const response = await api.get('/cart/summary')
          return response.data
        } catch (error) {
          console.error('Failed to get cart summary:', error)
          return null
        }
      },

      // Get cart total
      getTotal: () => {
        const { items } = get()
        return items.reduce((total, item) => total + (item.price * item.quantity), 0)
      },

      // Get item count
      getItemCount: () => {
        const { items } = get()
        return items.reduce((count, item) => count + item.quantity, 0)
      },

      // Check if item is in cart
      isInCart: (artworkId) => {
        const { items } = get()
        return items.some(item => item.artwork_id === artworkId)
      },

      // Get item quantity in cart
      getItemQuantity: (artworkId) => {
        const { items } = get()
        const item = items.find(item => item.artwork_id === artworkId)
        return item ? item.quantity : 0
      },

      // Initialize cart
      initialize: async () => {
        const { isAuthenticated } = useAuthStore.getState()
        if (isAuthenticated) {
          await get().fetchCart()
        }
      }
    }),
    {
      name: 'cart-storage',
      partialize: (state) => ({ items: state.items }),
    }
  )
)

export default useCartStore
