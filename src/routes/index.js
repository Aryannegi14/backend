const express = require('express');
const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Auth routes
router.use('/auth', require('./auth'));
// Music routes
router.use('/music', require('./music'));
// Users & social
router.use('/users', require('./users'));
router.use('/friends', require('./friends'));
// Discover
router.use('/discover', require('./discover'));
// Chat
router.use('/chat', require('./chat'));
// AI
router.use('/ai', require('./ai'));

module.exports = router;
