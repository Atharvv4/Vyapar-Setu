require("dotenv").config();
const path = require('path');
const express = require("express");
const app = express();
const cors = require("cors");
const mongoose  = require("mongoose");
const colors = require("colors");
const cookieParser = require("cookie-parser");

// Environment variables
const port = process.env.PORT || 8080;
const DATABASE_URL = process.env.DATABASE;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // for form submissions
app.use(cors());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public'))); // for CSS, JS, images

// View engine
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug');

// Database connection
if (DATABASE_URL) {
  mongoose.connect(DATABASE_URL, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('Connected To Database'.green.bold))
    .catch(err => console.error('Database connection error:'.red, err));
} else {
  console.warn('DATABASE env var not set — skipping mongoose.connect()'.yellow);
}
mongoose.set('strictQuery', true);

// attach user BEFORE mounting routes so req.user / res.locals.user are available
const attachUser = require('./middleware/attachUser');
app.use(attachUser);

// Routes (require after attachUser)
const productRouter = require("./routes/v1/product.router");
const brandRouter = require("./routes/v1/brand.router");
const categoryRouter = require("./routes/v1/category.router");
const storeRouter = require("./routes/v1/store.router");
const stockRouter = require("./routes/v1/stock.router");
const orderRouter = require("./routes/v1/order.router");
const userRouter = require("./routes/v1/user.router");
const authRouter = require("./routes/v1/auth.router");
const dashboardRouter = require('./routes/v1/dashboard.router');

// POS router (used for UI and API)
let posRouter;
try {
  posRouter = require('./routes/v1/pos.router');
  console.log('[ROUTER] pos.router loaded');
} catch (err) {
  console.warn('[ROUTER] pos.router failed to load:', err && err.message);
  // fallback: create an empty router so app won't crash — you'll still need to fix the file
  const expressFallback = require('express');
  posRouter = expressFallback.Router();
}
const lowStockRouter = require('./routes/v1/lowStock.router');
app.use('/order/low-stock', lowStockRouter);



// Mount routes
app.use("/auth", authRouter);
app.use("/dashboard", dashboardRouter);
app.use("/product", productRouter);
app.use("/api/v1/brand", brandRouter);
app.use("/api/v1/category", categoryRouter);
app.use("/api/v1/store", storeRouter);
app.use("/api/v1/stock", stockRouter);

app.use("/api/v1/user", userRouter);
app.use("/api/v1/product", productRouter);

// POS - UI and API mounts
app.use('/billing', posRouter);        // UI: GET /billing (renders POS view)
app.use('/api/v1/pos', posRouter);     // API: /api/v1/pos/search, /api/v1/pos/checkout, etc.

// Home route
app.get("/", (req, res) => {
  res.render('index', { user: res.locals.user || null });
});

// small debug route to inspect attached user (handy)
app.get('/__debug_user', (req, res) => {
  const token = req.cookies && req.cookies.token;
  let payload = null;
  try { payload = token ? require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'devsecret') : null; } catch(e) { payload = 'invalid'; }
  res.json({ cookieToken: !!token, tokenPayload: payload, localsUser: res.locals.user || null, reqUser: req.user || null });
});

// 404 fallback
app.all('*', (req, res) => {
  res.status(404).send('No route found');
});

// Start server
app.listen(port, () => {
  console.log(`App is running on port ${port}...`.yellow.bold);
});
