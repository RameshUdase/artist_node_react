const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get user's cart
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const [cartItems] = await pool.execute(
      `SELECT 
        c.id,
        c.quantity,
        c.created_at,
        a.id as artwork_id,
        a.title,
        a.description,
        a.price,
        a.image_url,
        a.artist_name,
        a.stock_quantity
      FROM cart c
      JOIN artworks a ON c.artwork_id = a.id
      WHERE c.user_id = ? AND a.status = "available"
      ORDER BY c.created_at DESC`,
      [userId]
    );

    // Calculate total
    const total = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    res.json({
      cartItems,
      total: parseFloat(total.toFixed(2)),
      itemCount: cartItems.length
    });
  } catch (error) {
    console.error('Fetch cart error:', error);
    res.status(500).json({ message: 'Server error while fetching cart' });
  }
});

// Add item to cart
router.post('/add', auth, [
  body('artworkId').isInt({ min: 1 }).withMessage('Valid artwork ID is required'),
  body('quantity').isInt({ min: 1, max: 10 }).withMessage('Quantity must be between 1 and 10')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { artworkId, quantity } = req.body;
    const userId = req.user.id;

    // Check if artwork exists and is available
    const [artworks] = await pool.execute(
      'SELECT id, stock_quantity, price FROM artworks WHERE id = ? AND status = "available"',
      [artworkId]
    );

    if (artworks.length === 0) {
      return res.status(404).json({ message: 'Artwork not found or not available' });
    }

    const artwork = artworks[0];

    // Check stock availability
    if (artwork.stock_quantity < quantity) {
      return res.status(400).json({ 
        message: `Only ${artwork.stock_quantity} items available in stock` 
      });
    }

    // Check if item already exists in cart
    const [existingItems] = await pool.execute(
      'SELECT id, quantity FROM cart WHERE user_id = ? AND artwork_id = ?',
      [userId, artworkId]
    );

    if (existingItems.length > 0) {
      // Update quantity
      const newQuantity = existingItems[0].quantity + quantity;
      
      if (newQuantity > artwork.stock_quantity) {
        return res.status(400).json({ 
          message: `Cannot add ${quantity} more items. Total would exceed available stock.` 
        });
      }

      await pool.execute(
        'UPDATE cart SET quantity = ? WHERE id = ?',
        [newQuantity, existingItems[0].id]
      );

      res.json({ message: 'Cart updated successfully' });
    } else {
      // Add new item
      await pool.execute(
        'INSERT INTO cart (user_id, artwork_id, quantity) VALUES (?, ?, ?)',
        [userId, artworkId, quantity]
      );

      res.status(201).json({ message: 'Item added to cart successfully' });
    }
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ message: 'Server error while adding to cart' });
  }
});

// Update cart item quantity
router.put('/:id', auth, [
  body('quantity').isInt({ min: 1, max: 10 }).withMessage('Quantity must be between 1 and 10')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { quantity } = req.body;
    const userId = req.user.id;

    // Check if cart item exists and belongs to user
    const [cartItems] = await pool.execute(
      `SELECT c.*, a.stock_quantity 
       FROM cart c 
       JOIN artworks a ON c.artwork_id = a.id 
       WHERE c.id = ? AND c.user_id = ?`,
      [id, userId]
    );

    if (cartItems.length === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    const cartItem = cartItems[0];

    // Check stock availability
    if (quantity > cartItem.stock_quantity) {
      return res.status(400).json({ 
        message: `Only ${cartItem.stock_quantity} items available in stock` 
      });
    }

    // Update quantity
    await pool.execute(
      'UPDATE cart SET quantity = ? WHERE id = ?',
      [quantity, id]
    );

    res.json({ message: 'Cart updated successfully' });
  } catch (error) {
    console.error('Update cart error:', error);
    res.status(500).json({ message: 'Server error while updating cart' });
  }
});

// Remove item from cart
router.delete('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if cart item exists and belongs to user
    const [cartItems] = await pool.execute(
      'SELECT id FROM cart WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (cartItems.length === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    // Remove item
    await pool.execute(
      'DELETE FROM cart WHERE id = ?',
      [id]
    );

    res.json({ message: 'Item removed from cart successfully' });
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({ message: 'Server error while removing from cart' });
  }
});

// Clear entire cart
router.delete('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    await pool.execute(
      'DELETE FROM cart WHERE user_id = ?',
      [userId]
    );

    res.json({ message: 'Cart cleared successfully' });
  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({ message: 'Server error while clearing cart' });
  }
});

// Get cart summary (for checkout)
router.get('/summary', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const [cartItems] = await pool.execute(
      `SELECT 
        c.quantity,
        a.id as artwork_id,
        a.title,
        a.price,
        a.stock_quantity
      FROM cart c
      JOIN artworks a ON c.artwork_id = a.id
      WHERE c.user_id = ? AND a.status = "available"`,
      [userId]
    );

    // Validate stock and calculate totals
    let total = 0;
    let isValid = true;
    const errors = [];

    cartItems.forEach(item => {
      if (item.quantity > item.stock_quantity) {
        isValid = false;
        errors.push(`${item.title}: Only ${item.stock_quantity} available, but ${item.quantity} requested`);
      }
      total += item.price * item.quantity;
    });

    res.json({
      cartItems,
      total: parseFloat(total.toFixed(2)),
      itemCount: cartItems.length,
      isValid,
      errors
    });
  } catch (error) {
    console.error('Cart summary error:', error);
    res.status(500).json({ message: 'Server error while getting cart summary' });
  }
});

module.exports = router;
