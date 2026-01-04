const express = require('express');
const router = express.Router();
const productCtrl = require('../../controllers/product.controller');
const verifyToken = require('../../middleware/verifyToken');
const Product = require('../../model/product.model'); // <-- add this

router.get('/admin/stock', verifyToken, productCtrl.adminStockOverview);
// GET product list (web page or JSON ?json=1)
router.get('/', verifyToken, productCtrl.getProducts);


// API endpoints for CRUD (JSON)
router.post('/', verifyToken, async (req, res, next) => {
const user = req.user || res.locals.user;
if (!user || !['admin', 'store-manager'].includes(user.role)) return res.status(403).json({ ok: false, error: 'Forbidden' });
return productCtrl.addProduct ? productCtrl.addProduct(req, res, next) : res.status(501).json({ ok: false, error: 'Not implemented' });
});


router.patch('/:id', verifyToken, async (req, res, next) => {
const user = req.user || res.locals.user;
if (!user || !['admin', 'store-manager'].includes(user.role)) return res.status(403).json({ ok: false, error: 'Forbidden' });
return productCtrl.updateProduct ? productCtrl.updateProduct(req, res, next) : res.status(501).json({ ok: false, error: 'Not implemented' });
});

// GET Add Product form
router.get('/add', verifyToken, (req, res) => {
  if (!['admin', 'store-manager'].includes(req.user.role)) return res.redirect('/api/v1/product');
  res.render('product/add', { user: req.user });
});

// POST Add Product
router.post('/add', verifyToken, async (req, res) => {
  if (!['admin', 'store-manager'].includes(req.user.role)) return res.redirect('/api/v1/product');

  try {
    const { name, category, unit_price, stock_left, sku } = req.body;

    // Determine franchise code for store-manager
    const franchise_code =
      req.user.role === 'store-manager'
        ? req.user.franchise_code || req.user.franchise_name
        : req.body.franchise_code || null;

    if (!sku || !sku.trim()) {
      return res.render('product/add', { user: req.user, infoMessage: 'SKU is required.' });
    }

    // Check for duplicate SKU for the same franchise
    const exists = await Product.findOne({ sku: sku.trim(), franchise_code: franchise_code?.trim() || null });
    if (exists) {
      return res.render('product/add', { user: req.user, infoMessage: 'Product with this SKU already exists for your store.' });
    }

    const newProduct = await Product.create({
      name,
      category,
      unit_price: Number(unit_price),
      stock_left: Number(stock_left),
      sku: sku.trim(),
      franchise_code: franchise_code ? franchise_code.trim() : null
    });

    console.log('Added product:', newProduct);
    res.redirect('/api/v1/product');
  } catch (err) {
    console.error('Add Product error:', err);
    res.render('product/add', { user: req.user, infoMessage: 'Failed to add product.' });
  }
});

// GET Edit Product form
router.get('/edit/:id', verifyToken, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) return res.redirect('/api/v1/product');
    res.render('product/edit', { user: req.user, product });
  } catch (err) {
    console.error('Edit GET error:', err);
    res.redirect('/api/v1/product');
  }
});

// POST Edit Product
router.post('/edit/:id', verifyToken, async (req, res) => {
  if (!['admin', 'store-manager'].includes(req.user.role)) return res.redirect('/api/v1/product');

  try {
    const { name, category, unit_price, stock_left } = req.body;
    await Product.findByIdAndUpdate(req.params.id, {
      name,
      category,
      unit_price: Number(unit_price),
      stock_left: Number(stock_left)
    });
    res.redirect('/api/v1/product');
  } catch (err) {
    console.error('Edit POST error:', err);
    res.redirect('/api/v1/product');
  }
});

// ====================
// Delete Product
router.get('/delete/:id', verifyToken, async (req, res) => {
  if (!['admin', 'store-manager'].includes(req.user.role)) return res.redirect('/api/v1/product');

  try {
    await Product.findByIdAndDelete(req.params.id);
    res.redirect('/api/v1/product');
  } catch (err) {
    console.error('Delete error:', err);
    res.redirect('/api/v1/product');
  }
});

module.exports = router;