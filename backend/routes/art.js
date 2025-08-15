const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');
const { adminAuth } = require('../middleware/auth');

const router = express.Router();

// Get all artworks with pagination and filters
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('category').optional().trim(),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('Min price must be a positive number'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('Max price must be a positive number'),
  query('search').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      page = 1,
      limit = 12,
      category,
      minPrice,
      maxPrice,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    let whereClause = 'WHERE status = "available"';
    const queryParams = [];

    if (category) {
      whereClause += ' AND category = ?';
      queryParams.push(category);
    }

    if (minPrice) {
      whereClause += ' AND price >= ?';
      queryParams.push(minPrice);
    }

    if (maxPrice) {
      whereClause += ' AND price <= ?';
      queryParams.push(maxPrice);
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

    // Get artworks with average rating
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
    console.error('Fetch artworks error:', error);
    res.status(500).json({ message: 'Server error while fetching artworks' });
  }
});

// Get single artwork by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Get artwork details
    const [artworks] = await pool.execute(
      `SELECT 
        a.*,
        COALESCE(AVG(r.rating), 0) as average_rating,
        COUNT(r.id) as review_count
      FROM artworks a
      LEFT JOIN reviews r ON a.id = r.artwork_id
      WHERE a.id = ? AND a.status = "available"
      GROUP BY a.id`,
      [id]
    );

    if (artworks.length === 0) {
      return res.status(404).json({ message: 'Artwork not found' });
    }

    // Get reviews for this artwork
    const [reviews] = await pool.execute(
      `SELECT 
        r.*,
        u.name as user_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.artwork_id = ?
      ORDER BY r.created_at DESC`,
      [id]
    );

    const artwork = artworks[0];
    artwork.reviews = reviews;

    res.json({ artwork });
  } catch (error) {
    console.error('Fetch artwork error:', error);
    res.status(500).json({ message: 'Server error while fetching artwork' });
  }
});

// Add review and rating
router.post('/:id/review', auth, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim().isLength({ max: 500 }).withMessage('Comment must be less than 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.id;

    // Check if artwork exists and is available
    const [artworks] = await pool.execute(
      'SELECT id FROM artworks WHERE id = ? AND status = "available"',
      [id]
    );

    if (artworks.length === 0) {
      return res.status(404).json({ message: 'Artwork not found' });
    }

    // Check if user has already reviewed this artwork
    const [existingReviews] = await pool.execute(
      'SELECT id FROM reviews WHERE user_id = ? AND artwork_id = ?',
      [userId, id]
    );

    if (existingReviews.length > 0) {
      // Update existing review
      await pool.execute(
        'UPDATE reviews SET rating = ?, comment = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND artwork_id = ?',
        [rating, comment, userId, id]
      );
      res.json({ message: 'Review updated successfully' });
    } else {
      // Create new review
      await pool.execute(
        'INSERT INTO reviews (user_id, artwork_id, rating, comment) VALUES (?, ?, ?, ?)',
        [userId, id, rating, comment]
      );
      res.status(201).json({ message: 'Review added successfully' });
    }
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({ message: 'Server error while adding review' });
  }
});

// Get categories
router.get('/categories/list', async (req, res) => {
  try {
    const [categories] = await pool.execute(
      'SELECT DISTINCT category FROM artworks WHERE status = "available" AND category IS NOT NULL ORDER BY category'
    );

    res.json({ categories: categories.map(c => c.category) });
  } catch (error) {
    console.error('Fetch categories error:', error);
    res.status(500).json({ message: 'Server error while fetching categories' });
  }
});

// Admin: Add new artwork
router.post('/', adminAuth, [
  body('title').trim().isLength({ min: 1 }).withMessage('Title is required'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category').trim().isLength({ min: 1 }).withMessage('Category is required'),
  body('artist_name').trim().isLength({ min: 1 }).withMessage('Artist name is required'),
  body('medium').optional().trim(),
  body('dimensions').optional().trim(),
  body('stock_quantity').optional().isInt({ min: 1 }).withMessage('Stock quantity must be a positive integer')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      description,
      price,
      category,
      artist_name,
      medium,
      dimensions,
      stock_quantity = 1,
      image_url,
      cloudinary_id
    } = req.body;

    const [result] = await pool.execute(
      `INSERT INTO artworks (
        title, description, price, category, artist_name, medium, 
        dimensions, stock_quantity, image_url, cloudinary_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, description, price, category, artist_name, medium, dimensions, stock_quantity, image_url, cloudinary_id]
    );

    res.status(201).json({
      message: 'Artwork added successfully',
      artworkId: result.insertId
    });
  } catch (error) {
    console.error('Add artwork error:', error);
    res.status(500).json({ message: 'Server error while adding artwork' });
  }
});

// Admin: Update artwork
router.put('/:id', adminAuth, [
  body('title').optional().trim().isLength({ min: 1 }).withMessage('Title must not be empty'),
  body('description').optional().trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('stock_quantity').optional().isInt({ min: 0 }).withMessage('Stock quantity must be a non-negative integer')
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
    console.error('Update artwork error:', error);
    res.status(500).json({ message: 'Server error while updating artwork' });
  }
});

// Admin: Delete artwork
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // Soft delete by setting status to hidden
    await pool.execute(
      'UPDATE artworks SET status = "hidden" WHERE id = ?',
      [id]
    );

    res.json({ message: 'Artwork deleted successfully' });
  } catch (error) {
    console.error('Delete artwork error:', error);
    res.status(500).json({ message: 'Server error while deleting artwork' });
  }
});

module.exports = router;
