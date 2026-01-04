// routes/v1/store.router.js
const express = require('express');
const router = express.Router();
const verifyToken = require('../../middleware/verifyToken');
const Product = require('../../model/product.model');
const Order = require('../../model/order.model'); // contains order/ invoice sales

// GET /api/v1/store/admin-overview
router.get('/admin-overview', verifyToken, async (req, res) => {
  const currentUser = req.user || res.locals.user;

  if (!currentUser || currentUser.role !== 'admin') {
    return res.status(403).render('errors/403', { message: 'Forbidden' });
  }

  try {
    // 1️⃣ Franchise stock aggregation
    const pipeline = [
      { $match: { franchise_code: { $exists: true, $ne: null } } },
      {
        $group: {
          _id: '$franchise_code',
          franchise_name: { $first: '$franchise_name' },
          total_products: { $sum: 1 },
          low_stock_count: { $sum: { $cond: [ { $lt: ['$stock_left', 5] }, 1, 0 ] } },
          products: { $push: {
            sku: '$sku',
            name: '$name',
            category: '$category',
            unit_price: '$unit_price',
            stock_left: '$stock_left'
          } }
        }
      },
      { $sort: { franchise_name: 1 } }
    ];
    const franchises = await Product.aggregate(pipeline).allowDiskUse(true);

    // 2️⃣ Sales aggregation per franchise (use franchise_name as key)
    // NOTE: Order model must have franchise_name or franchise_id and total_amount
    let salesData = [];
    try {
      const salesPipeline = [
        {
          $group: {
            _id: '$franchise_name',
            totalSales: { $sum: { $ifNull: ['$total_amount', 0] } } // sum safely
          }
        },
        { $sort: { totalSales: -1 } }
      ];
      salesData = await Order.aggregate(salesPipeline).allowDiskUse(true);
    } catch (errSales) {
      // If Order aggregation fails, continue with salesData = []
      console.warn('sales aggregation failed:', errSales && errSales.message);
      salesData = [];
    }

    // 3️⃣ Attach sales to franchises (ensure totalSales is numeric default 0)
    const salesMap = new Map();
    for (const s of salesData) {
      if (s && s._id) salesMap.set(String(s._id), Number(s.totalSales || 0));
    }

    const franchisesWithSales = franchises.map(f => {
      const name = f.franchise_name || (f._id ? String(f._id) : 'Unknown');
      return {
        ...f,
        franchise_name: name,
        totalSales: salesMap.has(name) ? salesMap.get(name) : 0
      };
    });

    // optional: sort franchises by totalSales desc (helpful)
    franchisesWithSales.sort((a,b) => Number(b.totalSales || 0) - Number(a.totalSales || 0));

    // render
    return res.render('store/admin_overview', {
      user: currentUser,
      franchises: franchisesWithSales,
      totalFranchises: franchisesWithSales.length,
      pieLabels: [], // left empty — removed chart earlier
      pieValues: []
    });
  } catch (err) {
    console.error('Admin Store Overview Error:', err);
    return res.status(500).render('store/admin_overview', {
      user: currentUser,
      franchises: [],
      totalFranchises: 0,
      error: 'Failed to load franchises'
    });
  }
});

module.exports = router;
