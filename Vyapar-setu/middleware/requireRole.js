module.exports = function requireRole(role) {
  return function (req, res, next) {
    const user = req.user || res.locals.user || null;
    if (!user) {
      if (req.headers.accept && req.headers.accept.includes('application/json')) {
        return res.status(401).json({ ok: false, error: 'Unauthorized' });
      }
      return res.status(401).render('errors/401', { message: 'Unauthorized' });
    }
    if (Array.isArray(role)) {
      if (!role.includes(user.role)) return res.status(403).json({ ok: false, error: 'Forbidden' });
    } else {
      if (user.role !== role) return res.status(403).json({ ok: false, error: 'Forbidden' });
    }
    return next();
  };
};
