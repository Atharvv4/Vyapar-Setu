// model/order.model.js
const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: String,
  unit_price: Number,
  quantity: Number,
  line_total: Number
}, { _id: false });

const orderSchema = new mongoose.Schema({
  type: { type: String, enum: ['billing', 'low-stock'], default: 'billing' },
  franchise_id: { type: String },
  franchise_name: { type: String },
  cashier: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  items: [orderItemSchema],
  subtotal: Number,
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total_amount: Number,
  payment_method: String,
  customer_type: String,
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });


module.exports = mongoose.model('Order', orderSchema);
