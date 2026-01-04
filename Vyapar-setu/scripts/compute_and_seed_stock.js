// scripts/compute_and_seed_stock.js
// Usage: node scripts/compute_and_seed_stock.js <path/to/transactions.csv>
// Installs: npm i csv-parser mongoose
// Notes: if MONGO_URI not provided in env, defaults to mongodb://localhost:27017/yourdbname

const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const mongoose = require('mongoose');

const MONGO_URI = process.env.DATABASE || 'mongodb://127.0.0.1:27017/inventory_management';
let CSV_FILE = process.argv[2] || 'transactions.csv';
// configurable starting stock per franchise/product
const INITIAL_STOCK = 100;

function fileExists(p) {
  try { return fs.existsSync(p) && fs.statSync(p).isFile(); } catch (e) { return false; }
}

// Try to resolve CSV file intelligently if user passed a messy path
function resolveCsv(fileArg) {
  // if path is already absolute and exists, return it
  if (!fileArg) return null;
  // common candidate paths
  const candidates = [];

  // raw argument as passed
  candidates.push(fileArg);

  // resolved relative to current working dir
  candidates.push(path.resolve(fileArg));

  // try inside ./data folder
  candidates.push(path.resolve(process.cwd(), 'data', fileArg));
  candidates.push(path.resolve(process.cwd(), fileArg));

  // if user passed only basename (or a long collapsed path), use basename and search Downloads
  const base = path.basename(fileArg);
  // try ./data/base and ./base
  candidates.push(path.resolve(process.cwd(), 'data', base));
  candidates.push(path.resolve(process.cwd(), base));

  // try user's Downloads folder (Windows)
  const userProfile = process.env.USERPROFILE || process.env.HOME || '';
  if (userProfile) {
    candidates.push(path.join(userProfile, 'Downloads', fileArg));
    candidates.push(path.join(userProfile, 'Downloads', base));
  }

  // check candidates
  for (const c of candidates) {
    if (fileExists(c)) return c;
  }

  // As a last resort, try to find files in Downloads that contain the basename (case insensitive)
  if (userProfile) {
    const dl = path.join(userProfile, 'Downloads');
    try {
      const files = fs.readdirSync(dl);
      const match = files.find(f => f.toLowerCase().includes(base.toLowerCase()));
      if (match) return path.join(dl, match);
    } catch (e) {
      // ignore read errors
    }
  }

  // Not found
  return { tried: candidates, basename: base };
}

const resolved = resolveCsv(CSV_FILE);
if (!resolved || typeof resolved === 'object' && !fileExists(resolved)) {
  // show helpful output if not found
  const tried = (resolved && resolved.tried) ? resolved.tried : [
    CSV_FILE,
    path.resolve(CSV_FILE),
    path.resolve(process.cwd(), 'data', CSV_FILE),
    path.resolve(process.cwd(), CSV_FILE)
  ];

  console.error('\nCSV file not found. Tried the following paths:\n');
  tried.forEach(p => console.error('  -', p));
  if (resolved && resolved.basename) {
    console.error('\nAlso searched your Downloads folder for files containing:', resolved.basename);
  }
  console.error('\nHow to fix:');
  console.error('  • Pass the CSV path in quotes on Windows (example):');
  console.error('      node scripts/compute_and_seed_stock.js "C:\\Users\\dell\\Downloads\\...\\combined_franchise_electronics_dataset.csv"');
  console.error('  • Or move the CSV into your project root and run:');
  console.error('      node scripts/compute_and_seed_stock.js combined_franchise_electronics_dataset.csv\n');
  process.exit(1);
}

// if resolved is an object path, use it; if it's a string path, use it
const CSV_PATH = (typeof resolved === 'string') ? resolved : (resolved.path || CSV_FILE);

console.log('Using CSV file:', CSV_PATH);
console.log('Connecting to MongoDB at', MONGO_URI);

// product model (minimal inline to avoid require path issues)
const productSchema = new mongoose.Schema({
  sku: { type: String, index: true },            // product_id from CSV
  name: String,
  category: String,
  unit_price: Number,
  stock_left: Number,
  franchise_code: String,                        // e.g. franchise_id from CSV
  franchise_name: String,
  low_stock: { type: Boolean, default: false },
  last_seen: Date
}, { timestamps: true });

// Use explicit model name to avoid collisions; collection 'products' is reused
const Product = mongoose.model('ProductForSeeding', productSchema, 'products');

function parseDate(text) {
  if (!text) return null;
  const parts = text.trim().split('-');
  if (parts.length === 3 && parts[2].length === 4) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    return new Date(y, m, d);
  }
  const dt = new Date(text);
  return isNaN(dt.getTime()) ? null : dt;
}

(async function main() {
  try {
    await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });

    // Map key -> { sku, name, category, franchise_code, franchise_name, unit_price, stock }
    // key = `${franchise_code}::${product_id}`
    const map = new Map();

    fs.createReadStream(CSV_PATH)
      .pipe(csv())
      .on('data', (row) => {
        try {
          // Normalise CSV header names — adapt if your headers differ
          const franchise_code = (row.franchise_id || row.franchise_code || row['franchise id'] || row.franchise || '').toString().trim();
          const franchise_name = (row.franchise_name || row['franchise name'] || '').toString().trim();
          const pid = (row.product_id || row['product id'] || row.product || '').toString().trim();
          const pname = (row.product_name || row['product name'] || row.product_name || '').toString().trim();
          const category = (row.category || '').toString().trim();
          const qtyRaw = (row.quantity || row.qty || '0').toString().trim();
          const quantity = Number(qtyRaw) || 0;
          const price = Number(row.unit_price || row['unit price'] || row.price) || 0;
          const date = parseDate(row.date || row.transaction_date || '') || new Date();

          if (!pid) return; // skip malformed

          // Determine if this is a sale (subtract) or a return (add)
          let isReturn = false;
          const ttype = (row.type || row.transaction_type || row.action || '').toString().toLowerCase();
          if (ttype.includes('return') || ttype.includes('refund')) isReturn = true;
          if (String(quantity).startsWith('-')) isReturn = true;

          const key = `${franchise_code || 'NOFR'}::${pid}`;

          const existing = map.get(key);
          if (!existing) {
            // start with initial stock
            const initial = INITIAL_STOCK;
            // apply this transaction
            const stockAfter = initial + (isReturn ? quantity : -quantity);
            map.set(key, {
              sku: pid,
              name: pname || `Product-${pid}`,
              category: category || 'General',
              franchise_code: franchise_code || '',
              franchise_name: franchise_name || '',
              unit_price: price,
              stock: stockAfter,
              last_seen: date
            });
          } else {
            // update unit_price if this date is newer
            if (date > (existing.last_seen || new Date(0))) {
              existing.unit_price = price || existing.unit_price;
              existing.last_seen = date;
              existing.name = existing.name || pname;
              existing.category = existing.category || category;
            }
            existing.stock = existing.stock + (isReturn ? quantity : -quantity);
            map.set(key, existing);
          }
        } catch (err) {
          console.warn('row parse error', err.message);
        }
      })
      .on('end', async () => {
        console.log('CSV processed — unique franchise+products:', map.size);

        // Upsert each franchise+product into products collection
        let upserted = 0;
        for (const [key, rec] of map.entries()) {
          const filter = { sku: rec.sku, franchise_code: rec.franchise_code || null };
          const stock_left = Math.max(0, Math.round(rec.stock)); // avoid negative stock, round
          const low_stock = stock_left < 5;

          const update = {
            sku: rec.sku,
            name: rec.name,
            category: rec.category,
            unit_price: rec.unit_price || 0,
            stock_left,
            franchise_code: rec.franchise_code || undefined,
            franchise_name: rec.franchise_name || undefined,
            low_stock,
            last_seen: rec.last_seen || new Date()
          };

          try {
            await Product.findOneAndUpdate(filter, update, { upsert: true, new: true, setDefaultsOnInsert: true });
            upserted++;
          } catch (err) {
            console.error('Upsert failed for', key, err.message);
          }
        }

        console.log('Upsert complete. Records upserted:', upserted);
        await mongoose.disconnect();
        process.exit(0);
      });

  } catch (err) {
    console.error('Fatal error', err);
    process.exit(2);
  }
})();
