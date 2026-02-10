# Deploying MusicMatch Backend to Railway

This backend is intended to run on Railway. Steps:

1. Copy `backend/.env.example` → `backend/.env` locally for testing and fill values.
2. Create a new Railway project and add a new Service (Deploy from GitHub repo).
3. For the service, set the environment variables listed below. Crucially set:
	- `PUBLIC_REDIRECT_URI` to your Railway backend URL (e.g. `https://my-backend.up.railway.app`). Spotify Redirect URI must be `https://<your-railway-backend>/auth/spotify/callback` in your Spotify app settings.

Common Railway env vars to set (from `.env.example`):
- `MONGODB_URI`
- `JWT_SECRET`
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `PUBLIC_REDIRECT_URI` (see above)
- `FRONTEND_URL` (your frontend URL on Railway)
- `GROQ_API_KEY`
- `CORS_ORIGINS` (comma-separated list, e.g. `https://your-frontend.up.railway.app`)
- `COOKIE_DOMAIN` (optional)

Railway will build the project using the repository. Ensure the `start` script in `backend/package.json` remains `node src/server.js`.

Local Docker run (for quick testing):

```bash
cd backend
docker build -t musicmatch-backend .
docker run -e MONGODB_URI="your-mongo-uri" -e JWT_SECRET="your-jwt-secret" -e SPOTIFY_CLIENT_ID="..." -e SPOTIFY_CLIENT_SECRET="..." -e PUBLIC_REDIRECT_URI="https://your-railway-backend.example.com" -p 4000:4000 musicmatch-backend
```

Notes:
- `PUBLIC_REDIRECT_URI` must be the Railway-assigned public base URL and must be registered as the Redirect URI in your Spotify app settings (`/auth/spotify/callback`).
- Set `CORS_ORIGINS` to include your frontend domain on Railway.

Local Docker run (for testing):

```bash
cd backend
docker build -t musicmatch-backend .
docker run -e MONGODB_URI="your-mongo-uri" -e JWT_SECRET="your-jwt-secret" -e SPOTIFY_CLIENT_ID="..." -e SPOTIFY_CLIENT_SECRET="..." -e PUBLIC_REDIRECT_URI="https://your-tunnel.example.com" -p 4000:4000 musicmatch-backend
```

Notes:
- Set `PUBLIC_REDIRECT_URI` to the publicly reachable URL + `/auth/spotify/callback` (e.g., `https://<your-domain>`).
- Set `CORS_ORIGINS` to a comma-separated list (e.g., `https://your-frontend.com,http://localhost:3000`).
- For secure cookies in production, set `COOKIE_DOMAIN` when needed.
