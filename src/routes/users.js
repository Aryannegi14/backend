const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { verify } = require('../utils/jwt');

async function getRequesterId(req) {
  try {
    const token = req.cookies?.token || req.get('Authorization')?.replace(/^Bearer\s+/, '');
    if (!token) return null;
    const payload = verify(token);
    return payload.sub;
  } catch (e) {
    return null;
  }
}

// Get current user's public profile (private fields omitted)
router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user._id).select('-spotifyTokens');
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json({ user });
});

// Update current user's profile
router.put('/me', requireAuth, async (req, res) => {
  const allowed = ['profile'];
  const updates = {};
  if (req.body.profile) updates.profile = req.body.profile;
  if (!Object.keys(updates).length) return res.status(400).json({ error: 'Nothing to update' });
  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-spotifyTokens');
  res.json({ user });
});

// Persist theme preference to user profile
router.put('/me/theme', requireAuth, async (req, res) => {
  try {
    const { theme } = req.body; // 'light' | 'dark'
    if (!['light', 'dark'].includes(theme)) return res.status(400).json({ error: 'Invalid theme' });
    const user = await User.findByIdAndUpdate(req.user._id, { 'profile.theme': theme }, { new: true }).select('-spotifyTokens');
    res.json({ ok: true, theme: user.profile?.theme });
  } catch (err) {
    console.error('theme save error', err);
    res.status(500).json({ error: err.message });
  }
});

// Public profile view (optional auth)
router.get('/:id', async (req, res) => {
  const id = req.params.id;
  const requesterId = await getRequesterId(req);
  const user = await User.findById(id).select('-spotifyTokens');
  if (!user) return res.status(404).json({ error: 'User not found' });

  let isFollowing = false;
  let isFollowedBy = false;
  if (requesterId) {
    isFollowing = user.followers.map(String).includes(String(requesterId));
    isFollowedBy = user.following.map(String).includes(String(requesterId));
  }

  const followersCount = (user.followers || []).length;
  const followingCount = (user.following || []).length;

  const out = {
    id: user._id,
    spotifyId: user.spotifyId,
    displayName: user.displayName,
    profile: user.profile,
    topArtists: user.topArtists || [],
    topTracks: user.topTracks || [],
    genres: user.genres || [],
    followersCount,
    followingCount,
    isFollowing: !!isFollowing,
    isMutual: !!(isFollowing && isFollowedBy)
  };

  res.json({ user: out });
});

// Follow a user
router.post('/:id/follow', requireAuth, async (req, res) => {
  const targetId = req.params.id;
  if (String(targetId) === String(req.user._id)) return res.status(400).json({ error: 'Cannot follow yourself' });
  const target = await User.findById(targetId);
  if (!target) return res.status(404).json({ error: 'Target not found' });

  // add to following/followers if not present
  const me = await User.findById(req.user._id);
  if (!me.following.map(String).includes(String(target._id))) {
    me.following.push(target._id);
  }
  if (!target.followers.map(String).includes(String(me._id))) {
    target.followers.push(me._id);
  }
  await me.save();
  await target.save();

  const mutual = target.following.map(String).includes(String(me._id));
  res.json({ ok: true, followers: target.followers.length, following: me.following.length, mutual });
});

// Unfollow a user
router.post('/:id/unfollow', requireAuth, async (req, res) => {
  const targetId = req.params.id;
  if (String(targetId) === String(req.user._id)) return res.status(400).json({ error: 'Cannot unfollow yourself' });
  const target = await User.findById(targetId);
  if (!target) return res.status(404).json({ error: 'Target not found' });

  const me = await User.findById(req.user._id);
  me.following = me.following.filter(f => String(f) !== String(target._id));
  target.followers = target.followers.filter(f => String(f) !== String(me._id));
  await me.save();
  await target.save();

  res.json({ ok: true, followers: target.followers.length, following: me.following.length, mutual: false });
});

module.exports = router;
