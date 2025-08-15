const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');
const { adminAuth } = require('../middleware/auth');

const router = express.Router();

// Create new order
router.post('/', auth, [
  body('shippingAddress').trim().isLength({ min: 10 }).withMessage('Shipping address must be at least 10 characters'),
  body('paymentMethod').isIn(['razorpay', 'cod']).withMessage('Invalid payment method')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { shippingAddress, paymentMethod } = req.body;
    const userId = req.user.id;

    // Get cart summary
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

    if (cartItems.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }

    // Validate stock and calculate total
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

    if (!isValid) {
      return res.status(400).json({ message: 'Some items are out of stock', errors });
    }

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Create order
      const [orderResult] = await connection.execute(
        `INSERT INTO orders (
          user_id, total_amount, shipping_address, payment_method, status
        ) VALUES (?, ?, ?, ?, ?)`,
        [userId, total, shippingAddress, paymentMethod, 'pending']
      );

      const orderId = orderResult.insertId;

      // Create order items
      for (const item of cartItems) {
        await connection.execute(
          'INSERT INTO order_items (order_id, artwork_id, quantity, price) VALUES (?, ?, ?, ?)',
          [orderId, item.artwork_id, item.quantity, item.price]
        );

        // Update stock
        await connection.execute(
          'UPDATE artworks SET stock_quantity = stock_quantity - ? WHERE id = ?',
          [item.quantity, item.artwork_id]
        );
      }

      // Clear cart
      await connection.execute(
        'DELETE FROM cart WHERE user_id = ?',
        [userId]
      );

      await connection.commit();

      res.status(201).json({
        message: 'Order created successfully',
        orderId,
        total: parseFloat(total.toFixed(2))
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ message: 'Server error while creating order' });
  }
});

// Get user's orders
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const [orders] = await pool.execute(
      `SELECT 
        o.*,
        COUNT(oi.id) as item_count
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.user_id = ?
      GROUP BY o.id
      ORDER BY o.created_at DESC`,
      [userId]
    );

    res.json({ orders });
  } catch (error) {
    console.error('Fetch orders error:', error);
    res.status(500).json({ message: 'Server error while fetching orders' });
  }
});

// Get single order by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get order details
    const [orders] = await pool.execute(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Get order items
    const [orderItems] = await pool.execute(
      `SELECT 
        oi.*,
        a.title,
        a.image_url,
        a.artist_name
      FROM order_items oi
      JOIN artworks a ON oi.artwork_id = a.id
      WHERE oi.order_id = ?`,
      [id]
    );

    const order = orders[0];
    order.items = orderItems;

    res.json({ order });
  } catch (error) {
    console.error('Fetch order error:', error);
    res.status(500).json({ message: 'Server error while fetching order' });
  }
});

// Update order status (admin only)
router.put('/:id/status', adminAuth, [
  body('status').isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { status } = req.body;

    // Check if order exists
    const [orders] = await pool.execute(
      'SELECT id FROM orders WHERE id = ?',
      [id]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Update status
    await pool.execute(
      'UPDATE orders SET status = ? WHERE id = ?',
      [status, id]
    );

    res.json({ message: 'Order status updated successfully' });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ message: 'Server error while updating order status' });
  }
});

// Cancel order (user only)
router.put('/:id/cancel', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if order exists and belongs to user
    const [orders] = await pool.execute(
      'SELECT id, status FROM orders WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    // Check if order can be cancelled
    if (order.status !== 'pending' && order.status !== 'processing') {
      return res.status(400).json({ message: 'Order cannot be cancelled at this stage' });
    }

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Update order status
      await connection.execute(
        'UPDATE orders SET status = "cancelled" WHERE id = ?',
        [id]
      );

      // Restore stock
      const [orderItems] = await connection.execute(
        'SELECT artwork_id, quantity FROM order_items WHERE order_id = ?',
        [id]
      );

      for (const item of orderItems) {
        await connection.execute(
          'UPDATE artworks SET stock_quantity = stock_quantity + ? WHERE id = ?',
          [item.quantity, item.artwork_id]
        );
      }

      await connection.commit();

      res.json({ message: 'Order cancelled successfully' });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({ message: 'Server error while cancelling order' });
  }
});

// Admin: Get all orders
router.get('/admin/all', adminAuth, async (req, res) => {
  try {
    const [orders] = await pool.execute(
      `SELECT 
        o.*,
        u.name as customer_name,
        u.email as customer_email,
        COUNT(oi.id) as item_count
      FROM orders o
      JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      GROUP BY o.id
      ORDER BY o.created_at DESC`
    );

    res.json({ orders });
  } catch (error) {
    console.error('Admin fetch orders error:', error);
    res.status(500).json({ message: 'Server error while fetching orders' });
  }
});

// Admin: Get order statistics
router.get('/admin/stats', adminAuth, async (req, res) => {
  try {
    // Total orders
    const [totalOrders] = await pool.execute('SELECT COUNT(*) as count FROM orders');
    
    // Total revenue
    const [totalRevenue] = await pool.execute(
      'SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE payment_status = "completed"'
    );
    
    // Orders by status
    const [ordersByStatus] = await pool.execute(
      'SELECT status, COUNT(*) as count FROM orders GROUP BY status'
    );
    
    // Recent orders
    const [recentOrders] = await pool.execute(
      `SELECT o.*, u.name as customer_name 
       FROM orders o 
       JOIN users u ON o.user_id = u.id 
       ORDER BY o.created_at DESC 
       LIMIT 5`
    );

    res.json({
      totalOrders: totalOrders[0].count,
      totalRevenue: parseFloat(totalRevenue[0].total || 0),
      ordersByStatus,
      recentOrders
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ message: 'Server error while fetching statistics' });
  }
});

module.exports = router;
