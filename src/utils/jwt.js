const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  // We'll throw lazily when used
}

function sign(payload, opts = {}) {
  if (!SECRET) throw new Error('JWT_SECRET not configured');
  return jwt.sign(payload, SECRET, { expiresIn: opts.expiresIn || '7d' });
}

function verify(token) {
  if (!SECRET) throw new Error('JWT_SECRET not configured');
  return jwt.verify(token, SECRET);
}

module.exports = { sign, verify };
