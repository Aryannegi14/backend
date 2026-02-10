const base64 = (s) => Buffer.from(s).toString('base64');

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

function getAuthHeader() {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Spotify client credentials not configured');
  return `Basic ${base64(`${id}:${secret}`)}`;
}

async function exchangeCodeForToken(code, redirectUri) {
  const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri });

  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: getAuthHeader(),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to exchange code: ${res.status} ${text}`);
  }
  return res.json();
}

async function refreshAccessToken(refreshToken) {
  const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken });

  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: getAuthHeader(),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to refresh token: ${res.status} ${text}`);
  }

  return res.json();
}

async function getCurrentUser(accessToken) {
  const res = await fetch(`${SPOTIFY_API_BASE}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) throw new Error('Failed fetching spotify user');
  return res.json();
}

async function getTop(accessToken, type = 'artists', limit = 20) {
  const res = await fetch(`${SPOTIFY_API_BASE}/me/top/${type}?limit=${limit}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) return { items: [] };
  return res.json();
}

async function getAudioFeatures(accessToken, trackIds = []) {
  if (!trackIds.length) return [];
  const ids = trackIds.join(',');
  const res = await fetch(`${SPOTIFY_API_BASE}/audio-features?ids=${ids}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) return [];
  const payload = await res.json();
  return payload.audio_features || [];
}

module.exports = {
  exchangeCodeForToken,
  refreshAccessToken,
  getCurrentUser,
  getTop,
  getAudioFeatures,
  // Get track recommendations from Spotify
  async getRecommendations(accessToken, { seed_artists = [], seed_genres = [], limit = 20 } = {}) {
    const params = new URLSearchParams();
    if (seed_artists.length) params.append('seed_artists', seed_artists.slice(0,5).join(','));
    if (seed_genres.length) params.append('seed_genres', seed_genres.slice(0,5).join(','));
    params.append('limit', String(limit));

    const res = await fetch(`https://api.spotify.com/v1/recommendations?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) {
      const text = await res.text();
      console.error('Spotify recommendations error', res.status, text);
      return { tracks: [] };
    }
    return res.json();
  }
};
