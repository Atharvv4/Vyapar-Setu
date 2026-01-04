// scripts/fix_indexes.js
const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/inventory_management';

(async () => {
  try {
    await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    const db = mongoose.connection.db;
    const coll = db.collection('products');

    const indexes = await coll.indexes();
    console.log('Existing indexes:', indexes.map(i => i.name));

    // Drop name_1 if present
    if (indexes.find(i => i.name === 'name_1')) {
      console.log('Dropping index name_1...');
      await coll.dropIndex('name_1');
      console.log('Dropped name_1');
    } else {
      console.log('name_1 not found — skipping drop');
    }

    // Create compound unique on sku + franchise_code
    // Note: if documents exist with duplicate (sku,franchise_code) this will fail.
    console.log('Creating compound unique index {sku:1, franchise_code:1} ...');
    await coll.createIndex({ sku: 1, franchise_code: 1 }, { unique: true });
    console.log('Created compound unique index.');

    await mongoose.disconnect();
    console.log('Done.');
  } catch (err) {
    console.error('Error:', err.message || err);
    process.exit(1);
  }
})();
