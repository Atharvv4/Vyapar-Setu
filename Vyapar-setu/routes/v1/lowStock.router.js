// routes/v1/lowStock.router.js
const express = require('express');
const router = express.Router();
const verifyToken = require('../../middleware/verifyToken');
const lowStockCtrl = require('../../controllers/lowStock.controller');

// helper middleware to require a specific role
const requireRole = (role) => (req, res, next) => {
  const u = req.user || res.locals.user;
  if (!u || u.role !== role) return res.status(403).send('Forbidden');
  next();
};

// Store manager UI: list low-stock products and submit request
router.get('/', verifyToken, requireRole('store-manager'), lowStockCtrl.storeManagerPage);
router.post('/request', verifyToken, requireRole('store-manager'), lowStockCtrl.createRequest);

// Admin UI and API
router.get('/admin/requests', verifyToken, requireRole('admin'), lowStockCtrl.adminRequestsPage);
router.get('/admin/requests/json', verifyToken, requireRole('admin'), lowStockCtrl.adminRequestsJson || (async (req,res)=>res.json({ok:false}))); // optional

// Approve / reject endpoints (admin)
router.post('/admin/requests/:id/approve', verifyToken, requireRole('admin'), lowStockCtrl.approveRequest);
router.post('/admin/requests/:id/reject', verifyToken, requireRole('admin'), lowStockCtrl.rejectRequest);

module.exports = router;
