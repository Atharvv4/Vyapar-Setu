const mongoose = require('mongoose');


const productSchema = new mongoose.Schema({
name: { type: String, required: true, trim: true },
sku: { type: String, trim: true },
barcode: { type: String, trim: true },
category: { type: String, trim: true },
description: { type: String },
unit_price: { type: Number, required: true, default: 0 },
cost: { type: Number, default: 0 },
tax: { type: Number, default: 0 },
gst: { type: Number, default: 0 },
images: [String],
stock_left: { type: Number, default: 0 },


// Franchise-scoped fields (optional)
franchise_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise' },
franchise_code: { type: String }, // store as string for consistent queries
franchise_name: { type: String }


}, { timestamps: true });


module.exports = mongoose.model('Product', productSchema);