// routes/v1/pos.router.js
const express = require('express');
const router = express.Router();
const posCtrl = require('../../controllers/pos.controller');

// middleware requires (use your existing verifyToken and requireRole paths)
let verifyToken;
try { verifyToken = require('../../middleware/verifyToken'); } catch (e) { verifyToken = (req,res,next)=>next(); }
let requireRole;
try { requireRole = require('../../middleware/requireRole'); } catch (e) { requireRole = () => (req,res,next)=>next(); }

// POS UI (GET /billing)
router.get('/', verifyToken, (req, res) => {
  // adjust view path if your pos.pug lives elsewhere (e.g. 'pos/pos')
  return res.render('billing/pos', { user: req.user || res.locals.user || null });
});

// product search
router.get('/search', verifyToken, posCtrl.searchProducts);

// get single product
router.get('/product/:sku', verifyToken, posCtrl.getProductBySku);

// checkout
router.post('/checkout', verifyToken, posCtrl.checkout);

// get invoice (printable)
router.get('/invoice/:id', verifyToken, posCtrl.getInvoice);

// recent orders for the UI
router.get('/recent', verifyToken, posCtrl.getRecentOrders);

module.exports = router;
