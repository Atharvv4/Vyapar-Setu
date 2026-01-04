// middleware/attachUser.js
const jwt = require('jsonwebtoken');
const User = require('../model/user.model'); // adjust if needed
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';

module.exports = function attachUser(req, res, next) {
  try {
    const token = req.cookies && req.cookies.token;
    if (!token) {
      res.locals.user = null;
      return next();
    }
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'devsecret');
    // payload should contain user info (id, role, franchise_code, franchise_name, etc)
    res.locals.user = payload;
    req.user = payload;
    return next();
  } catch (err) {
    res.locals.user = null;
    return next();
  }
};