const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

// List conversations (mutual follows)
router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const me = await User.findById(req.user._id).populate('followers following', 'displayName spotifyId profile');
    const myFollowers = (me.followers || []).map(u => String(u._id));
    const myFollowing = (me.following || []).map(u => String(u._id));
    const mutual = myFollowing.filter(id => myFollowers.includes(id));
    const users = await User.find({ _id: { $in: mutual } }).select('displayName spotifyId profile');
    res.json({ conversations: users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Get messages between current user and another
router.get('/:userId/messages', requireAuth, async (req, res) => {
  try {
    const otherId = req.params.userId;
    const me = await User.findById(req.user._id);
    const other = await User.findById(otherId);
    if (!me || !other) return res.status(404).json({ error: 'User not found' });

    const meFollows = (me.following || []).map(String).includes(String(other._id));
    const otherFollows = (other.following || []).map(String).includes(String(me._id));
    if (!(meFollows && otherFollows)) return res.status(403).json({ error: 'Mutual follow required' });

    const msgs = await Message.find({
      $or: [ { from: me._id, to: other._id }, { from: other._id, to: me._id } ]
    }).sort('createdAt');

    res.json({ messages: msgs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
