// routes/v1/auth.router.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const Franchise = require('../../model/franchise.model');
const User = require('../../model/user.model');

const JWT_SECRET = process.env.JWT_SECRET || 'default_jwt_secret';
const TOKEN_EXPIRES = '8h';

// GET /auth/register
router.get('/register', async (req, res) => {
  try {
    let franchises = [];
    try {
      franchises = await Franchise.find().select('_id franchise_name city franchise_code').lean();
    } catch (e) {
      console.warn('Could not load franchises for register form', e.message);
      franchises = [];
    }
    res.render('auth/register', { title: 'Register', franchises });
  } catch (err) {
    console.error('GET /auth/register error', err);
    res.render('auth/register', { title: 'Register', franchises: [] });
  }
});

// POST /auth/register
router.post('/register', async (req, res) => {
  try {
    // build payload from form
    const payload = {
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      email: req.body.email,
      password: req.body.password,
      confirmPassword: req.body.confirmPassword,
      contactNumber: req.body.contactNumber,
      role: req.body.role || 'buyer'
    };

    // If registering as store-manager, require franchise selection or name
    if (payload.role === 'store-manager') {
      const franchiseId = req.body.franchise_id;    // selected franchise._id from dropdown
      const franchiseNameFallback = req.body.franchise_name;

      if (!franchiseId && !franchiseNameFallback) {
        const franchises = await Franchise.find().select('_id franchise_name city franchise_code').lean();
        return res.status(400).render('auth/register', { error: 'Please select a franchise for the store manager', franchises });
      }

      if (franchiseId) {
        // attach reference and try to copy franchise_code & name
        payload.franchise_ref = franchiseId;
        try {
          const fr = await Franchise.findById(franchiseId).lean();
          if (fr) {
            // franchise_code should match CSV's franchise_id if available
            if (fr.franchise_code !== undefined && fr.franchise_code !== null) {
              payload.franchise_code = String(fr.franchise_code);
            } else if (fr.franchise_id !== undefined && fr.franchise_id !== null) {
              payload.franchise_code = String(fr.franchise_id);
            } else {
              // fallback to storing the franchise _id as code if no explicit code exists
              payload.franchise_code = String(fr._id);
            }
            payload.franchise_name = fr.franchise_name || fr.name || null;
          }
        } catch (e) {
          console.warn('Could not resolve franchise document for payload:', e.message);
        }
      } else {
        // free-text fallback - admin should later map this to a franchise doc
        payload.franchise_name = franchiseNameFallback;
      }
    }

    // create user (pre-save hooks e.g. password hashing will run)
    const user = await User.create(payload);

    // redirect to login with success flag
    return res.redirect('/auth/login?registered=1');
  } catch (err) {
    console.error('Register error:', err);
    // load franchises for the form again so user can retry
    let franchises = [];
    try {
      franchises = await Franchise.find().select('_id franchise_name city franchise_code').lean();
    } catch (e) {
      franchises = [];
    }
    const message = (err && err.message) ? err.message : 'Registration failed';
    return res.status(400).render('auth/register', { error: message, franchises });
  }
});

// GET /auth/login
router.get('/login', (req, res) => {
  const registered = req.query.registered;
  res.render('auth/login', { title: 'Login', registered });
});

// POST /auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).render('auth/login', { error: 'Email and password required' });

    const user = await User.findOne({ email }).select('+password');
    if (!user) return res.status(400).render('auth/login', { error: 'Invalid credentials' });

    if (!bcrypt.compareSync(password, user.password)) return res.status(400).render('auth/login', { error: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: TOKEN_EXPIRES });
    res.cookie('token', token, { httpOnly: true, maxAge: 1000 * 60 * 60 * 8 });

    return res.redirect('/dashboard');
  } catch (err) {
    console.error('Login error', err);
    return res.status(500).render('auth/login', { error: 'Server error' });
  }
});

// GET /auth/logout
router.get('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/auth/login');
});

// GET /auth/me (JSON)
router.get('/me', async (req, res) => {
  try {
    const token = req.cookies && req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Not authenticated' });
    const data = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(data.id).select('-password -confirmPassword');
    if (!user) return res.status(401).json({ error: 'User not found' });
    return res.json({ user });
  } catch (err) {
    console.error('GET /auth/me error', err.message || err);
    return res.status(401).json({ error: 'Invalid token' });
  }
});

module.exports = router;
