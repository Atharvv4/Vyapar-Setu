const express = require('express');
const router = express.Router();
const verifyToken = require('../../middleware/verifyToken');
const Product = require('../../model/product.model');
const Order = require('../../model/order.model'); // we'll create this

// GET Low Stock Products (store manager view)
router.get('/low-stock', verifyToken, async (req, res) => {
  try {
    const user = req.user || res.locals.user;
    if (!user || user.role !== 'store-manager') return res.redirect('/api/v1/product');

    const franchise_code = user.franchise_code || user.franchise_name;

    // Get products with stock <= 5
    const lowStockProducts = await Product.find({
      franchise_code,
      stock_left: { $lte: 5 }
    }).lean();

    res.render('order/low-stock', { user, products: lowStockProducts });
  } catch (err) {
    console.error('Low Stock GET error:', err);
    res.redirect('/api/v1/product');
  }
});

// POST: Place Order to Admin
router.post('/low-stock/order', verifyToken, async (req, res) => {
  try {
    const user = req.user || res.locals.user;
    if (!user || user.role !== 'store-manager') return res.redirect('/api/v1/product');

    const { productIds, quantities } = req.body; // arrays

    if (!productIds || !quantities || productIds.length !== quantities.length) {
      return res.redirect('/api/v1/order/low-stock');
    }

    const orderItems = productIds.map((id, idx) => ({
      product: id,
      quantity: Number(quantities[idx])
    }));

    // Save order to DB
    const newOrder = await Order.create({
      store_manager: user._id,
      franchise_code: user.franchise_code || user.franchise_name,
      items: orderItems,
      status: 'pending',
      createdAt: new Date()
    });

    console.log('Low stock order placed:', newOrder._id);
    res.redirect('/api/v1/order/low-stock?success=1');
  } catch (err) {
    console.error('Low Stock POST error:', err);
    res.redirect('/api/v1/order/low-stock');
  }
});

module.exports = router;
