// middleware/verifyToken.js
const jwt = require('jsonwebtoken');
const User = require('../model/user.model');
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';

module.exports = async function verifyToken(req, res, next) {
  try {
    const token = req.cookies && req.cookies.token;
    if (!token) return res.redirect('/auth/login');
    const payload = jwt.verify(token, JWT_SECRET);
    if (!payload || !payload.id) return res.redirect('/auth/login');

    const user = await User.findById(payload.id).select('-password -confirmPassword').lean();
    if (!user) return res.redirect('/auth/login');

    req.user = user;
    res.locals.user = user;
    return next();
  } catch (err) {
    console.error('verifyToken error:', err.message);
    return res.redirect('/auth/login');
  }
};
