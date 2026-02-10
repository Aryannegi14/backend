const spotifyService = require('../services/spotify');
const User = require('../models/User');
const { sign } = require('../utils/jwt');

module.exports = async function callbackHandler(req, res) {
  try {
    const { code, state, error } = req.query;
    if (error) return res.status(400).send('Spotify authorization error');

    const cookieState = req.cookies?.spotify_auth_state;
    if (!state || !cookieState || state !== cookieState) {
      return res.status(400).send('Invalid state');
    }

    const redirectBase = process.env.PUBLIC_REDIRECT_URI;
    if (!redirectBase) return res.status(500).send('Server not configured');
    const redirectUri = `${redirectBase}/auth/spotify/callback`;

    // Exchange code for tokens
    const tokenData = await spotifyService.exchangeCodeForToken(code, redirectUri);

    const accessToken = tokenData.access_token;
    const refreshToken = tokenData.refresh_token;
    const expiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000);

    // Fetch Spotify profile and top artists/tracks
    const me = await spotifyService.getCurrentUser(accessToken);
    const topArtists = (await spotifyService.getTop(accessToken, 'artists', 20)).items || [];
    const topTracks = (await spotifyService.getTop(accessToken, 'tracks', 20)).items || [];
    const trackIds = topTracks.map(t => t.id).filter(Boolean);
    const audioFeatures = await spotifyService.getAudioFeatures(accessToken, trackIds);

    // aggregate genres
    const genres = new Set();
    topArtists.forEach(a => (a.genres || []).forEach(g => genres.add(g)));

    // upsert user
    const data = {
      spotifyId: me.id,
      displayName: me.display_name || me.id,
      email: me.email,
      spotifyTokens: {
        accessToken,
        refreshToken,
        expiresAt
      },
      topArtists: topArtists.map(a => ({ id: a.id, name: a.name, genres: a.genres || [] })),
      topTracks: topTracks.map(t => ({ id: t.id, name: t.name, artists: t.artists.map(ar => ar.name) })),
      genres: Array.from(genres),
      audioFeatures: audioFeatures
    };

    let user = await User.findOne({ spotifyId: me.id });
    if (user) {
      Object.assign(user, data);
      await user.save();
    } else {
      user = await User.create(data);
    }

    // Issue JWT and set cookie
    const token = sign({ sub: user._id.toString() });
    const { cookieOptions } = require('../utils/cookies');
    res.cookie('token', token, cookieOptions());

    // Clear state cookie
    res.clearCookie('spotify_auth_state', { httpOnly: true, sameSite: 'lax' });

    // Redirect to frontend
    const frontend = process.env.FRONTEND_URL || '/';
    return res.redirect(frontend);
  } catch (err) {
    console.error('Callback handler error', err);
    return res.status(500).send('Internal server error');
  }
};
