// model/franchise.model.js
const mongoose = require('mongoose');

const franchiseSchema = new mongoose.Schema({
  franchise_name: { type: String, required: true },
  city: { type: String },
  address: { type: String },
  contact: { type: String },
  franchise_code: { type: String }, // e.g. "101" that matches your CSV franchise_id
  status: { type: String, default: 'active', enum: ['active','inactive'] }
}, { timestamps: true });

module.exports = mongoose.model('Franchise', franchiseSchema);
