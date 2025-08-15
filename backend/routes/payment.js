const express = require('express');
const Razorpay = require('razorpay');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// Create Razorpay order
router.post('/create-order', auth, [
  body('orderId').isInt({ min: 1 }).withMessage('Valid order ID is required'),
  body('amount').isFloat({ min: 1 }).withMessage('Valid amount is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { orderId, amount } = req.body;
    const userId = req.user.id;

    // Verify order exists and belongs to user
    const [orders] = await pool.execute(
      'SELECT id, total_amount, status FROM orders WHERE id = ? AND user_id = ?',
      [orderId, userId]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    if (order.status !== 'pending') {
      return res.status(400).json({ message: 'Order cannot be paid at this stage' });
    }

    if (Math.abs(order.total_amount - amount) > 0.01) {
      return res.status(400).json({ message: 'Amount mismatch' });
    }

    // Create Razorpay order
    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(amount * 100), // Convert to paise
      currency: 'INR',
      receipt: `order_${orderId}`,
      notes: {
        order_id: orderId.toString(),
        user_id: userId.toString()
      }
    });

    // Update order with Razorpay order ID
    await pool.execute(
      'UPDATE orders SET razorpay_order_id = ? WHERE id = ?',
      [razorpayOrder.id, orderId]
    );

    res.json({
      message: 'Payment order created successfully',
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount / 100,
      currency: razorpayOrder.currency,
      key: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    console.error('Create payment order error:', error);
    res.status(500).json({ message: 'Server error while creating payment order' });
  }
});

// Verify payment
router.post('/verify', auth, [
  body('orderId').isInt({ min: 1 }).withMessage('Valid order ID is required'),
  body('razorpayOrderId').trim().notEmpty().withMessage('Razorpay order ID is required'),
  body('razorpayPaymentId').trim().notEmpty().withMessage('Razorpay payment ID is required'),
  body('razorpaySignature').trim().notEmpty().withMessage('Razorpay signature is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    } = req.body;
    const userId = req.user.id;

    // Verify order exists and belongs to user
    const [orders] = await pool.execute(
      'SELECT id, total_amount, razorpay_order_id FROM orders WHERE id = ? AND user_id = ?',
      [orderId, userId]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    if (order.razorpay_order_id !== razorpayOrderId) {
      return res.status(400).json({ message: 'Order ID mismatch' });
    }

    // Verify signature
    const text = `${razorpayOrderId}|${razorpayPaymentId}`;
    const crypto = require('crypto');
    const signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(text)
      .digest('hex');

    if (signature !== razorpaySignature) {
      return res.status(400).json({ message: 'Invalid payment signature' });
    }

    // Verify payment with Razorpay
    try {
      const payment = await razorpay.payments.fetch(razorpayPaymentId);
      
      if (payment.status !== 'captured') {
        return res.status(400).json({ message: 'Payment not captured' });
      }

      if (payment.amount !== Math.round(order.total_amount * 100)) {
        return res.status(400).json({ message: 'Payment amount mismatch' });
      }
    } catch (error) {
      console.error('Razorpay payment verification error:', error);
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    // Update order payment status
    await pool.execute(
      `UPDATE orders SET 
        payment_status = "completed",
        razorpay_payment_id = ?,
        status = "processing"
       WHERE id = ?`,
      [razorpayPaymentId, orderId]
    );

    res.json({
      message: 'Payment verified successfully',
      paymentId: razorpayPaymentId
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({ message: 'Server error while verifying payment' });
  }
});

// Get payment status
router.get('/status/:orderId', auth, async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    // Get order payment status
    const [orders] = await pool.execute(
      'SELECT payment_status, razorpay_order_id, razorpay_payment_id FROM orders WHERE id = ? AND user_id = ?',
      [orderId, userId]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    res.json({
      paymentStatus: order.payment_status,
      razorpayOrderId: order.razorpay_order_id,
      razorpayPaymentId: order.razorpay_payment_id
    });
  } catch (error) {
    console.error('Get payment status error:', error);
    res.status(500).json({ message: 'Server error while getting payment status' });
  }
});

// Refund payment (admin only)
router.post('/refund', auth, [
  body('orderId').isInt({ min: 1 }).withMessage('Valid order ID is required'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Refund amount must be positive'),
  body('reason').optional().trim().isLength({ min: 3 }).withMessage('Refund reason must be at least 3 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { orderId, amount, reason } = req.body;
    const userId = req.user.id;

    // Check if user is admin
    const [users] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0 || users[0].role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    // Get order details
    const [orders] = await pool.execute(
      'SELECT id, total_amount, payment_status, razorpay_payment_id FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    if (order.payment_status !== 'completed') {
      return res.status(400).json({ message: 'Order payment not completed' });
    }

    if (!order.razorpay_payment_id) {
      return res.status(400).json({ message: 'No payment found for this order' });
    }

    const refundAmount = amount || order.total_amount;

    // Process refund through Razorpay
    try {
      const refund = await razorpay.payments.refund(order.razorpay_payment_id, {
        amount: Math.round(refundAmount * 100),
        notes: {
          reason: reason || 'Admin refund',
          order_id: orderId.toString()
        }
      });

      // Update order status
      await pool.execute(
        `UPDATE orders SET 
          payment_status = "refunded",
          status = "cancelled"
         WHERE id = ?`,
        [orderId]
      );

      res.json({
        message: 'Refund processed successfully',
        refundId: refund.id,
        amount: refund.amount / 100
      });
    } catch (error) {
      console.error('Razorpay refund error:', error);
      res.status(400).json({ message: 'Refund processing failed' });
    }
  } catch (error) {
    console.error('Refund error:', error);
    res.status(500).json({ message: 'Server error while processing refund' });
  }
});

// Get payment methods
router.get('/methods', async (req, res) => {
  try {
    res.json({
      methods: [
        {
          id: 'razorpay',
          name: 'Credit/Debit Card & UPI',
          description: 'Secure payment via Razorpay',
          icon: '💳'
        },
        {
          id: 'cod',
          name: 'Cash on Delivery',
          description: 'Pay when you receive your order',
          icon: '💰'
        }
      ]
    });
  } catch (error) {
    console.error('Get payment methods error:', error);
    res.status(500).json({ message: 'Server error while getting payment methods' });
  }
});

module.exports = router;
