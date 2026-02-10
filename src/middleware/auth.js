const { verify } = require('../utils/jwt');
const User = require('../models/User');

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token || req.get('Authorization')?.replace(/^Bearer\s+/, '');
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    const payload = verify(token);
    // Load full user including spotifyTokens for backend operations; routes should avoid returning tokens to clients
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    req.user = user;
    next();
  } catch (err) {
    console.error('Auth error', err && err.message);
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = { requireAuth };
