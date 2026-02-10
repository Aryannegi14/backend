const express = require('express');
const router = express.Router();
const FriendRequest = require('../models/FriendRequest');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

// Send friend request
router.post('/request', requireAuth, async (req, res) => {
  try {
    const { toUserId, message } = req.body;
    if (!toUserId) return res.status(400).json({ error: 'toUserId required' });
    if (String(toUserId) === String(req.user._id)) return res.status(400).json({ error: 'Cannot request yourself' });

    const existing = await FriendRequest.findOne({ from: req.user._id, to: toUserId, status: 'pending' });
    if (existing) return res.status(400).json({ error: 'Request already pending' });

    const fr = await FriendRequest.create({ from: req.user._id, to: toUserId, message: message || '' });
    res.json({ ok: true, request: fr });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Respond to friend request
router.post('/respond', requireAuth, async (req, res) => {
  try {
    const { requestId, action } = req.body; // action: accept | reject
    if (!requestId || !action) return res.status(400).json({ error: 'requestId and action required' });
    const fr = await FriendRequest.findById(requestId);
    if (!fr) return res.status(404).json({ error: 'Request not found' });
    if (String(fr.to) !== String(req.user._id)) return res.status(403).json({ error: 'Not authorized' });
    if (fr.status !== 'pending') return res.status(400).json({ error: 'Request already handled' });

    if (action === 'accept') {
      fr.status = 'accepted';
      await fr.save();
      // Make users follow each other to enable mutual follow/chat
      const fromUser = await User.findById(fr.from);
      const toUser = await User.findById(fr.to);
      if (!fromUser.following.map(String).includes(String(toUser._id))) fromUser.following.push(toUser._id);
      if (!toUser.followers.map(String).includes(String(fromUser._id))) toUser.followers.push(fromUser._id);
      if (!toUser.following.map(String).includes(String(fromUser._id))) toUser.following.push(fromUser._id);
      if (!fromUser.followers.map(String).includes(String(toUser._id))) fromUser.followers.push(toUser._id);
      await fromUser.save();
      await toUser.save();

      return res.json({ ok: true, status: 'accepted' });
    }

    if (action === 'reject') {
      fr.status = 'rejected';
      await fr.save();
      return res.json({ ok: true, status: 'rejected' });
    }

    res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
