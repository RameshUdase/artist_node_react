const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { pool } = require('../config/database');
const { adminAuth } = require('../middleware/auth');

const router = express.Router();

// Admin dashboard statistics
router.get('/dashboard', adminAuth, async (req, res) => {
  try {
    // Total artworks
    const [totalArtworks] = await pool.execute(
      'SELECT COUNT(*) as count FROM artworks WHERE status = "available"'
    );

    // Total users
    const [totalUsers] = await pool.execute(
      'SELECT COUNT(*) as count FROM users WHERE role = "user"'
    );

    // Total orders
    const [totalOrders] = await pool.execute(
      'SELECT COUNT(*) as count FROM orders'
    );

    // Total revenue
    const [totalRevenue] = await pool.execute(
      'SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE payment_status = "completed"'
    );

    // Recent orders
    const [recentOrders] = await pool.execute(
      `SELECT o.*, u.name as customer_name 
       FROM orders o 
       JOIN users u ON o.user_id = u.id 
       ORDER BY o.created_at DESC 
       LIMIT 5`
    );

    // Low stock artworks
    const [lowStockArtworks] = await pool.execute(
      'SELECT id, title, stock_quantity FROM artworks WHERE stock_quantity <= 5 AND status = "available" ORDER BY stock_quantity ASC LIMIT 5'
    );

    // Orders by status
    const [ordersByStatus] = await pool.execute(
      'SELECT status, COUNT(*) as count FROM orders GROUP BY status'
    );

    // Monthly revenue (last 6 months)
    const [monthlyRevenue] = await pool.execute(
      `SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COALESCE(SUM(total_amount), 0) as revenue
       FROM orders 
       WHERE payment_status = "completed" 
         AND created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month DESC`
    );

    res.json({
      stats: {
        totalArtworks: totalArtworks[0].count,
        totalUsers: totalUsers[0].count,
        totalOrders: totalOrders[0].count,
        totalRevenue: parseFloat(totalRevenue[0].total || 0)
      },
      recentOrders,
      lowStockArtworks,
      ordersByStatus,
      monthlyRevenue
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({ message: 'Server error while fetching dashboard data' });
  }
});

// Get all artworks (admin view)
router.get('/artworks', adminAuth, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('status').optional().isIn(['available', 'sold', 'hidden']).withMessage('Invalid status'),
  query('category').optional().trim(),
  query('search').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      page = 1,
      limit = 20,
      status,
      category,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const queryParams = [];

    if (status) {
      whereClause += ' AND status = ?';
      queryParams.push(status);
    }

    if (category) {
      whereClause += ' AND category = ?';
      queryParams.push(category);
    }

    if (search) {
      whereClause += ' AND (title LIKE ? OR description LIKE ? OR artist_name LIKE ?)';
      const searchTerm = `%${search}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm);
    }

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM artworks ${whereClause}`,
      queryParams
    );
    const total = countResult[0].total;

    // Get artworks
    const [artworks] = await pool.execute(
      `SELECT 
        a.*,
        COALESCE(AVG(r.rating), 0) as average_rating,
        COUNT(r.id) as review_count
      FROM artworks a
      LEFT JOIN reviews r ON a.id = r.artwork_id
      ${whereClause}
      GROUP BY a.id
      ORDER BY a.created_at DESC
      LIMIT ? OFFSET ?`,
      [...queryParams, parseInt(limit), offset]
    );

    res.json({
      artworks,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Admin fetch artworks error:', error);
    res.status(500).json({ message: 'Server error while fetching artworks' });
  }
});

// Get artwork details for editing
router.get('/artworks/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;

    const [artworks] = await pool.execute(
      'SELECT * FROM artworks WHERE id = ?',
      [id]
    );

    if (artworks.length === 0) {
      return res.status(404).json({ message: 'Artwork not found' });
    }

    res.json({ artwork: artworks[0] });
  } catch (error) {
    console.error('Admin fetch artwork error:', error);
    res.status(500).json({ message: 'Server error while fetching artwork' });
  }
});

// Update artwork
router.put('/artworks/:id', adminAuth, [
  body('title').optional().trim().isLength({ min: 1 }).withMessage('Title must not be empty'),
  body('description').optional().trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category').optional().trim().isLength({ min: 1 }).withMessage('Category must not be empty'),
  body('artist_name').optional().trim().isLength({ min: 1 }).withMessage('Artist name must not be empty'),
  body('medium').optional().trim(),
  body('dimensions').optional().trim(),
  body('stock_quantity').optional().isInt({ min: 0 }).withMessage('Stock quantity must be non-negative'),
  body('status').optional().isIn(['available', 'sold', 'hidden']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const updateFields = [];
    const updateValues = [];

    Object.keys(req.body).forEach(key => {
      if (req.body[key] !== undefined) {
        updateFields.push(`${key} = ?`);
        updateValues.push(req.body[key]);
      }
    });

    if (updateFields.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updateValues.push(id);

    await pool.execute(
      `UPDATE artworks SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    res.json({ message: 'Artwork updated successfully' });
  } catch (error) {
    console.error('Admin update artwork error:', error);
    res.status(500).json({ message: 'Server error while updating artwork' });
  }
});

// Delete artwork (soft delete)
router.delete('/artworks/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.execute(
      'UPDATE artworks SET status = "hidden" WHERE id = ?',
      [id]
    );

    res.json({ message: 'Artwork deleted successfully' });
  } catch (error) {
    console.error('Admin delete artwork error:', error);
    res.status(500).json({ message: 'Server error while deleting artwork' });
  }
});

// Get all users (admin view)
router.get('/users', adminAuth, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('role').optional().isIn(['user', 'admin']).withMessage('Invalid role'),
  query('search').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      page = 1,
      limit = 20,
      role,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const queryParams = [];

    if (role) {
      whereClause += ' AND role = ?';
      queryParams.push(role);
    }

    if (search) {
      whereClause += ' AND (name LIKE ? OR email LIKE ?)';
      const searchTerm = `%${search}%`;
      queryParams.push(searchTerm, searchTerm);
    }

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      queryParams
    );
    const total = countResult[0].count;

    // Get users
    const [users] = await pool.execute(
      `SELECT 
        id, name, email, role, phone, address, created_at
       FROM users 
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, parseInt(limit), offset]
    );

    res.json({
      users,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Admin fetch users error:', error);
    res.status(500).json({ message: 'Server error while fetching users' });
  }
});

// Update user role
router.put('/users/:id/role', adminAuth, [
  body('role').isIn(['user', 'admin']).withMessage('Invalid role')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { role } = req.body;

    // Check if user exists
    const [users] = await pool.execute(
      'SELECT id FROM users WHERE id = ?',
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Update role
    await pool.execute(
      'UPDATE users SET role = ? WHERE id = ?',
      [role, id]
    );

    res.json({ message: 'User role updated successfully' });
  } catch (error) {
    console.error('Admin update user role error:', error);
    res.status(500).json({ message: 'Server error while updating user role' });
  }
});

// Get all reviews (admin view)
router.get('/reviews', adminAuth, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      page = 1,
      limit = 20,
      rating
    } = req.query;

    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const queryParams = [];

    if (rating) {
      whereClause += ' AND r.rating = ?';
      queryParams.push(rating);
    }

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM reviews r ${whereClause}`,
      queryParams
    );
    const total = countResult[0].count;

    // Get reviews
    const [reviews] = await pool.execute(
      `SELECT 
        r.*,
        u.name as user_name,
        u.email as user_email,
        a.title as artwork_title
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       JOIN artworks a ON r.artwork_id = a.id
       ${whereClause}
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, parseInt(limit), offset]
    );

    res.json({
      reviews,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Admin fetch reviews error:', error);
    res.status(500).json({ message: 'Server error while fetching reviews' });
  }
});

// Delete review (admin only)
router.delete('/reviews/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if review exists
    const [reviews] = await pool.execute(
      'SELECT id FROM reviews WHERE id = ?',
      [id]
    );

    if (reviews.length === 0) {
      return res.status(404).json({ message: 'Review not found' });
    }

    // Delete review
    await pool.execute(
      'DELETE FROM reviews WHERE id = ?',
      [id]
    );

    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Admin delete review error:', error);
    res.status(500).json({ message: 'Server error while deleting review' });
  }
});

// Get categories for admin
router.get('/categories', adminAuth, async (req, res) => {
  try {
    const [categories] = await pool.execute(
      'SELECT DISTINCT category FROM artworks WHERE category IS NOT NULL ORDER BY category'
    );

    res.json({ categories: categories.map(c => c.category) });
  } catch (error) {
    console.error('Admin fetch categories error:', error);
    res.status(500).json({ message: 'Server error while fetching categories' });
  }
});

module.exports = router;
