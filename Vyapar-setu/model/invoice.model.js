const mongoose = require('mongoose');

const lineSchema = new mongoose.Schema({
  sku: String,
  name: String,
  unit_price: Number,
  quantity: Number,
  line_total: Number
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  invoice_number: { type: String, required: true, unique: true },
  items: [lineSchema],
  subtotal: Number,
  tax_rate: Number,
  tax_amount: Number,
  discount: Number,
  total_amount: Number,
  payment_method: String,
  customer_name: String,
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  franchise_code: String,
  franchise_name: String
}, { timestamps: true });

module.exports = mongoose.model('Invoice', invoiceSchema);
