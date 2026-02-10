const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

// Discover users by similarity (artist + genre overlap) and search filters
router.get('/', requireAuth, async (req, res) => {
  try {
    const me = await User.findById(req.user._id);
    if (!me) return res.status(404).json({ error: 'User not found' });

    const userArtistIds = (me.topArtists || []).map(a => a.id).filter(Boolean);
    const userGenres = me.genres || [];

    const { q, genre, artist, location, limit = 20 } = req.query;
    const pipeline = [];

    // exclude self
    pipeline.push({ $match: { _id: { $ne: me._id } } });

    // search filters
    const and = [];
    if (q) {
      const regex = new RegExp(q, 'i');
      and.push({ $or: [{ displayName: regex }, { 'profile.name': regex }, { 'profile.location': regex }] });
    }
    if (genre) {
      and.push({ genres: genre });
    }
    if (location) {
      and.push({ 'profile.location': new RegExp(location, 'i') });
    }
    if (artist) {
      const reg = new RegExp(artist, 'i');
      and.push({ 'topArtists.name': reg });
    }
    if (and.length) pipeline.push({ $match: { $and: and } });

    // Project artist ids for set operations
    pipeline.push({
      $addFields: {
        topArtistIds: { $map: { input: { $ifNull: ['$topArtists', []] }, as: 'a', in: '$$a.id' } }
      }
    });

    // Compute overlaps
    pipeline.push({
      $addFields: {
        artistOverlap: { $size: { $setIntersection: ['$topArtistIds', userArtistIds] } },
        genreOverlap: { $size: { $setIntersection: ['$genres', userGenres] } },
        followersCount: { $size: { $ifNull: ['$followers', []] } },
        followingCount: { $size: { $ifNull: ['$following', []] } }
      }
    });

    // Similarity score and sorting
    pipeline.push({
      $addFields: {
        similarityScore: { $add: [{ $multiply: ['$artistOverlap', 3] }, '$genreOverlap'] }
      }
    });

    pipeline.push({ $sort: { similarityScore: -1, followersCount: -1 } });
    pipeline.push({ $limit: Math.min(100, Number(limit) || 20) });

    pipeline.push({
      $project: {
        spotifyId: 1,
        displayName: 1,
        profile: 1,
        topArtists: 1,
        topTracks: 1,
        genres: 1,
        artistOverlap: 1,
        genreOverlap: 1,
        similarityScore: 1,
        followers: 1,
        following: 1,
        followersCount: 1,
        followingCount: 1
      }
    });

    const results = await User.aggregate(pipeline).allowDiskUse(true);

    // Post-process to add follow/mutual flags relative to requester
    const myFollowing = (me.following || []).map(String);

    const out = results.map(u => {
      const isFollowing = (u.followers || []).map(String).includes(String(me._id));
      const followsYou = (u.following || []).map(String).includes(String(me._id));
      const mutual = isFollowing && followsYou;
      return {
        id: u._id,
        spotifyId: u.spotifyId,
        displayName: u.displayName,
        profile: u.profile,
        topArtists: u.topArtists || [],
        topTracks: u.topTracks || [],
        genres: u.genres || [],
        artistOverlap: u.artistOverlap || 0,
        genreOverlap: u.genreOverlap || 0,
        similarityScore: u.similarityScore || 0,
        followersCount: u.followersCount || 0,
        followingCount: u.followingCount || 0,
        isFollowing: myFollowing.includes(String(u._id)),
        followsYou: followsYou,
        mutual
      };
    });

    return res.json({ results: out });
  } catch (err) {
    console.error('Discover error', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
