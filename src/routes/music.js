const express = require('express');
const router = express.Router();
const spotifyService = require('../services/spotify');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

// Re-ingest user's Spotify data: top artists, top tracks, genres, audio features
router.post('/ingest', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // refresh token if expired
    const now = new Date();
    if (!user.spotifyTokens || !user.spotifyTokens.accessToken) {
      return res.status(400).json({ error: 'No Spotify tokens available' });
    }

    if (user.spotifyTokens.expiresAt && new Date(user.spotifyTokens.expiresAt) <= now) {
      const data = await spotifyService.refreshAccessToken(user.spotifyTokens.refreshToken);
      user.spotifyTokens.accessToken = data.access_token;
      if (data.refresh_token) user.spotifyTokens.refreshToken = data.refresh_token;
      user.spotifyTokens.expiresAt = new Date(Date.now() + (data.expires_in || 3600) * 1000);
      await user.save();
    }

    const accessToken = user.spotifyTokens.accessToken;

    const topArtistsResp = await spotifyService.getTop(accessToken, 'artists', 50);
    const topTracksResp = await spotifyService.getTop(accessToken, 'tracks', 50);
    const topArtists = (topArtistsResp.items || []).map(a => ({ id: a.id, name: a.name, genres: a.genres || [] }));
    const topTracks = (topTracksResp.items || []).map(t => ({ id: t.id, name: t.name, artists: t.artists.map(ar => ar.name) }));
    const trackIds = topTracksResp.items ? topTracksResp.items.map(t => t.id).filter(Boolean) : [];
    const audioFeatures = await spotifyService.getAudioFeatures(accessToken, trackIds);

    const genresSet = new Set();
    topArtists.forEach(a => (a.genres || []).forEach(g => genresSet.add(g)));

    user.topArtists = topArtists;
    user.topTracks = topTracks;
    user.genres = Array.from(genresSet);
    user.audioFeatures = audioFeatures;
    await user.save();

    return res.json({ ok: true, topArtists: user.topArtists.length, topTracks: user.topTracks.length, genres: user.genres.length });
  } catch (err) {
    console.error('Ingest error', err);
    return res.status(500).json({ error: err.message });
  }
});

// Get one personalized recommendation (single track) excluding user's existing artists
router.get('/recommendation', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.spotifyTokens || !user.spotifyTokens.accessToken) return res.status(400).json({ error: 'No Spotify access' });

    // prefer genres as seeds, fallback to top artist ids
    const seedGenres = (user.genres || []).slice(0, 2);
    const seedArtists = (user.topArtists || []).slice(0, 2).map(a => a.id).filter(Boolean);

    const recs = await spotifyService.getRecommendations(user.spotifyTokens.accessToken, { seed_artists: seedArtists, seed_genres: seedGenres, limit: 30 });
    const existingArtistNames = new Set((user.topArtists || []).map(a => a.name.toLowerCase()));

    const tracks = (recs.tracks || []);
    let chosen = null;
    for (const t of tracks) {
      const artistNames = t.artists.map(a => a.name.toLowerCase());
      const overlap = artistNames.some(n => existingArtistNames.has(n));
      if (!overlap) {
        chosen = t; break;
      }
    }

    if (!chosen) {
      // fallback: return first track (best-effort)
      chosen = tracks[0] || null;
    }

    if (!chosen) return res.status(404).json({ error: 'No recommendation available' });

    const out = {
      id: chosen.id,
      name: chosen.name,
      artists: chosen.artists.map(a => ({ id: a.id, name: a.name })),
      album: { id: chosen.album.id, name: chosen.album.name, images: chosen.album.images },
      preview_url: chosen.preview_url,
      external_urls: chosen.external_urls
    };

    return res.json({ recommendation: out });
  } catch (err) {
    console.error('Recommendation error', err);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
