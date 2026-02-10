const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const groq = require('../services/groq');
const User = require('../models/User');

function escapeForPrompt(s){
  if (!s) return '';
  return s.replace(/\n/g, ' ').replace(/"/g, '\\"');
}

// Summarize user's music taste (exactly 2 lines) and recommend 1 new artist/song/album excluding user's favorites
router.get('/taste', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const topArtists = (user.topArtists || []).slice(0,10).map(a => a.name).join(', ');
    const topTracks = (user.topTracks || []).slice(0,10).map(t => t.name).join(', ');
    const genres = (user.genres || []).slice(0,10).join(', ');

    const excludeList = new Set([
      ...(user.topArtists || []).map(a=>a.name.toLowerCase()),
      ...(user.topTracks || []).map(t=>t.name.toLowerCase()),
      ...(user.genres || []).map(g=>g.toLowerCase())
    ]);

    const prompt = `You are a helpful music assistant. Summarize the music taste of a user in exactly two lines (each line should be a concise sentence). Then recommend exactly ONE new artist or one new song or one new album (choose the most suitable single recommendation) that the user has NOT already in their favorite artists, tracks, or genres. Output JSON only with keys: \n{
  "summary": "<two-line summary separated by a newline>",
  "recommendation": { "type": "artist|song|album", "name": "<name>", "why": "<one-line rationale>" }
}

User data:\nTop artists: ${escapeForPrompt(topArtists)}\nTop tracks: ${escapeForPrompt(topTracks)}\nGenres: ${escapeForPrompt(genres)}\n
Exclude these exact names when recommending: ${Array.from(excludeList).slice(0,200).join(', ')}\n
Ensure the JSON is valid and the summary contains exactly two lines (use \n between lines). Do not include extra commentary.`;

    const out = await groq.generate(prompt, { max_tokens: 300 });

    // out may be object or string; try to extract JSON
    let text = '';
    if (typeof out === 'string') text = out;
    else if (Array.isArray(out) && out.length) text = out[0].text || JSON.stringify(out[0]);
    else if (out?.[0]?.text) text = out[0].text;
    else text = JSON.stringify(out);

    // Find first JSON block
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(500).json({ error: 'AI did not return valid JSON', raw: text });
    const parsed = JSON.parse(jsonMatch[0]);

    // Validate parsed fields
    if (!parsed.summary || !parsed.recommendation) return res.status(500).json({ error: 'Incomplete AI response', parsed });

    // Ensure recommendation not in exclude list (safety)
    const recName = (parsed.recommendation.name || '').toLowerCase();
    if (excludeList.has(recName)) {
      // Try a fallback minimal recommendation
      parsed.recommendation = { type: 'artist', name: 'TBD', why: 'Could not generate non-overlapping recommendation' };
    }

    return res.json({ summary: parsed.summary, recommendation: parsed.recommendation });
  } catch (err) {
    console.error('AI taste error', err);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
