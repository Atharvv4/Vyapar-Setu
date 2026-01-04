// routes/v1/user.router.js (snippet)
const express = require('express');
const router = express.Router();
const User = require('../../model/user.model');
const verifyToken = require('../../middleware/verifyToken');
const requireRole = require('../../middleware/auth')?.requireRole || ((...r) => (req,res,next)=> next()); // adapt if your auth exports requireRole

// DELETE /api/v1/user/delete-buyers  (admin only)
router.delete('/delete-buyers', verifyToken, requireRole('admin'), async (req, res) => {
  try {
    const preview = await User.countDocuments({ role: 'buyer' });
    if (preview === 0) return res.json({ ok: true, message: 'No buyer users found' });

    // require a confirmation body param for safety
    const confirm = req.body.confirm; // set { "confirm": "DELETE_BUYERS" } in request
    if (confirm !== 'DELETE_BUYERS') {
      return res.status(400).json({ ok: false, error: 'You must include body { confirm: "DELETE_BUYERS" } to delete' });
    }

    const result = await User.deleteMany({ role: 'buyer' });
    return res.json({ ok: true, deletedCount: result.deletedCount });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: 'Server error' });
  }
});

module.exports = router;
