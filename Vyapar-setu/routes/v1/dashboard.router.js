// routes/v1/dashboard.router.js (robust: tries code -> objectId -> franchise_name fallback)
const express = require('express');
const router = express.Router();
const readCSV = require('../../utils/csvReader');
const path = require('path');
const verifyToken = require('../../middleware/verifyToken');
const mongoose = require('mongoose');

const csvFilePath = path.join(__dirname, '../../data/combined_franchise_electronics_dataset.csv');

let Franchise = null;
try { Franchise = require('../../model/franchise.model'); } catch (e) { Franchise = null; }

const normalize = v => (v === undefined || v === null) ? null : String(v).trim();

async function resolveManagerFranchiseHint(user) {
  if (!user) return { code: null, by: null };

  // 1) Common direct code fields
  const tryFields = [
    'franchise_code', 'franchise_code_str', 'franchise_code_string', 'franchise_code_number',
    'franchise_id', 'franchiseId', 'franchise', 'assignedFranchise', 'franchise_code_from_admin'
  ];
  for (const f of tryFields) {
    if (Object.prototype.hasOwnProperty.call(user, f) && user[f] != null) {
      const v = normalize(user[f]);
      if (v) return { code: v, by: f };
    }
  }

  // 2) If user stores an ObjectId reference, map via Franchise collection (if available)
  const objIdFields = ['franchise_ref', 'franchiseObjectId', 'franchise_id_obj', 'franchise_id'];
  for (const f of objIdFields) {
    if (user[f]) {
      try {
        const maybeId = mongoose.Types.ObjectId.isValid(user[f]) ? mongoose.Types.ObjectId(user[f]) : null;
        if (maybeId && Franchise) {
          const doc = await Franchise.findById(maybeId).lean();
          if (doc) {
            const code = doc.franchise_code || doc.code || doc.franchise_id || doc._id;
            if (code) return { code: normalize(code), by: `franchise-doc(${f})` };
          }
        }
      } catch (e) {
        console.warn('resolveManagerFranchiseHint: objId mapping failed for field', f, e.message || e);
      }
    }
  }

  // 3) No code found
  return { code: null, by: null };
}

router.get('/', verifyToken, async (req, res) => {
  try {
    const currentUser = req.user || res.locals.user || null;
    console.log('--- GET /dashboard called ---');
    console.log('req.user present?', !!req.user, 'res.locals.user present?', !!res.locals.user);
    console.log('req.user (raw):', req.user);
    console.log('res.locals.user (raw):', res.locals.user);

    // read CSV
    let transactions = [];
    try {
      transactions = await readCSV(csvFilePath);
      console.log('CSV loaded, transactions:', transactions.length);
    } catch (csvErr) {
      console.error('CSV read error:', csvErr && csvErr.message ? csvErr.message : csvErr);
      if (req.query.json === '1') return res.json({ ok: false, error: 'CSV read error', details: String(csvErr) });
      return res.render('dashboard', {
        user: currentUser,
        kpis: { totalSales: 0, totalOrders: 0, lowStock: 0, activeStores: 0 },
        recentOrders: [],
        infoMessage: 'CSV file could not be read. Check server logs.'
      });
    }

    // default dataset
    let dataset = transactions;
    let debugInfo = { resolvedBy: null, resolvedValue: null, matchedRows: null };

    if (currentUser && String(currentUser.role) === 'store-manager') {
      // try to resolve franchise code first
      const resolved = await resolveManagerFranchiseHint(currentUser);
      if (resolved.code) {
        debugInfo.resolvedBy = resolved.by;
        debugInfo.resolvedValue = resolved.code;
        // filter by CSV franchise_id (preferred)
        dataset = transactions.filter(t => normalize(t.franchise_id) === resolved.code);
        debugInfo.matchedRows = dataset.length;
        console.log(`Filtered by code (${resolved.by}=${resolved.code}):`, dataset.length);
      } else if (currentUser.franchise_name) {
        // fallback: match by franchise_name (CSV field franchise_name)
        const name = normalize(currentUser.franchise_name);
        debugInfo.resolvedBy = 'franchise_name_fallback';
        debugInfo.resolvedValue = name;
        dataset = transactions.filter(t => normalize(t.franchise_name) === name);
        debugInfo.matchedRows = dataset.length;
        console.log(`Filtered by franchise_name fallback (${name}):`, dataset.length);
      } else {
        // no franchise info
        debugInfo.resolvedBy = null;
        debugInfo.resolvedValue = null;
        debugInfo.matchedRows = 0;
        console.log('No franchise info on user; rendering empty dashboard for manager.');
        if (req.query.json === '1') {
          return res.json({ ok: true, message: 'no-franchise-assigned', transactionsCount: transactions.length, debugInfo, user: currentUser });
        }
        return res.render('dashboard', {
          user: currentUser,
          kpis: { totalSales: 0, totalOrders: 0, lowStock: 0, activeStores: 0 },
          recentOrders: [],
          infoMessage: 'No franchise assigned to your account. Please contact admin to assign one.'
        });
      }
    } else {
      console.log('User is admin/other — showing all transactions');
    }

    // compute KPIs from dataset
    const totalSales = dataset.reduce((sum, t) => sum + (parseFloat(t.total_amount) || 0), 0);
    const totalOrders = dataset.length;
    const lowStock = dataset.filter(t => {
      const s = parseInt(t.stock_left);
      return !Number.isNaN(s) && s < 10;
    }).length;
    const activeStores = new Set(dataset.map(t => t.franchise_name)).size;

    if (req.query.json === '1') {
      return res.json({
        ok: true,
        currentUser: currentUser ? { id: currentUser._id || currentUser.id, role: currentUser.role, franchise_name: currentUser.franchise_name } : null,
        debugInfo,
        counts: { transactions: transactions.length, dataset: dataset.length },
        sample: dataset.slice(-5).reverse()
      });
    }

    return res.render('dashboard', {
      user: currentUser,
      kpis: { totalSales, totalOrders, lowStock, activeStores },
      recentOrders: dataset.slice(-10).reverse(),
      infoMessage: null
    });
  } catch (err) {
    console.error('Dashboard error (outer):', err);
    return res.render('dashboard', {
      user: res.locals.user || null,
      kpis: { totalSales: 0, totalOrders: 0, lowStock: 0, activeStores: 0 },
      recentOrders: [],
      infoMessage: 'Failed to load dashboard data.'
    });
  }
});

module.exports = router;
