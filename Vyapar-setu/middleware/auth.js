// middleware/auth.js
require('dotenv').config();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'default_jwt_secret';

/**
 * verifyToken middleware
 * - Accepts token from Authorization header (Bearer ...) OR cookie named 'token'
 * - Attaches decoded payload to req.user
 */
function verifyToken(req, res, next) {
  try {
    // Support both header and cookie
    const authHeader = req.headers.authorization || '';
    let token = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) return res.status(401).json({ error: 'No token provided' });

    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // payload should contain at least id and role
    return next();
  } catch (err) {
    console.error('verifyToken error', err && err.message ? err.message : err);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * auth(...allowedRoles)
 * - Returns middleware that ensures req.user exists and has one of the allowed roles.
 * - If no allowedRoles passed, just ensures authenticated.
 */
function auth(...allowedRoles) {
  return (req, res, next) => {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      if (allowedRoles.length === 0) return next();
      // normalize roles to strings
      const has = allowedRoles.includes(req.user.role);
      if (!has) return res.status(403).json({ error: 'Forbidden: insufficient role' });
      return next();
    } catch (err) {
      console.error('auth middleware error', err);
      return res.status(500).json({ error: 'Auth middleware error' });
    }
  };
}

module.exports = { verifyToken, auth };
