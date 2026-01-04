// model/lowStockRequest.model.js
const mongoose = require('mongoose');

const lowStockItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: String,
  quantity: Number
}, { _id: false });

const lowStockRequestSchema = new mongoose.Schema({
  franchise_id: String,
  franchise_name: String,
  store_manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  items: [lowStockItemSchema],
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('LowStockRequest', lowStockRequestSchema);
