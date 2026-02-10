const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { sign } = require('../utils/jwt');
const User = require('../models/User');
const spotifyService = require('../services/spotify');
const { requireAuth } = require('../middleware/auth');

function generateState() {
  return crypto.randomBytes(16).toString('hex');
}

// Backend endpoint to start Spotify OAuth flow. Redirects to Spotify.
router.get('/spotify/login', (req, res) => {
  const state = generateState();
  const redirectBase = process.env.PUBLIC_REDIRECT_URI;
  if (!redirectBase) return res.status(500).json({ error: 'PUBLIC_REDIRECT_URI not configured' });
  const redirectUri = `${redirectBase}/auth/spotify/callback`;
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const scope = [
    'user-read-email',
    'user-top-read',
    'user-read-private'
  ].join(' ');

  // store state in cookie to validate on callback
  res.cookie('spotify_auth_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000
  });

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope,
    redirect_uri: redirectUri,
    state
  });

  res.redirect(`https://accounts.spotify.com/authorize?${params.toString()}`);
});

// Refresh Spotify access token using stored refresh token for current user
router.post('/spotify/refresh', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user?.spotifyTokens?.refreshToken) return res.status(400).json({ error: 'No refresh token' });
    const data = await spotifyService.refreshAccessToken(user.spotifyTokens.refreshToken);
    const expiresAt = new Date(Date.now() + (data.expires_in || 3600) * 1000);
    user.spotifyTokens.accessToken = data.access_token;
    if (data.refresh_token) user.spotifyTokens.refreshToken = data.refresh_token;
    user.spotifyTokens.expiresAt = expiresAt;
    await user.save();
    res.json({ ok: true, expiresAt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Get current authenticated user profile (without tokens)
router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user._id).select('-spotifyTokens');
  res.json({ user });
});

// Refresh JWT token: re-issue cookie when current token is valid
router.post('/refresh-jwt', async (req, res) => {
  try {
    const token = req.cookies?.token || req.get('Authorization')?.replace(/^Bearer\s+/, '');
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    const payload = verify(token);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    const newToken = sign({ sub: user._id.toString() });
    const { cookieOptions } = require('../utils/cookies');
    res.cookie('token', newToken, cookieOptions());
    return res.json({ ok: true });
  } catch (err) {
    console.error('refresh-jwt error', err && err.message);
    return res.status(401).json({ error: 'Invalid token' });
  }
});

// Logout - clear JWT cookie
router.post('/logout', (req, res) => {
  const { cookieOptions } = require('../utils/cookies');
  // Clear cookie by setting expired
  res.clearCookie('token', cookieOptions());
  res.json({ ok: true });
});

module.exports = router;
