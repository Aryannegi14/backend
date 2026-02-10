# Deploying MusicMatch Backend to Render

This backend is deployed on Render as a free Web Service. Render provides a public HTTPS URL automatically.

## Steps:

1. Copy `backend/.env.example` → `backend/.env` locally for testing and fill values.
2. Create a new Render Web Service and connect your GitHub repo.
3. Set build command: `npm install` (Render infers this from package.json).
4. Set start command: `node src/server.js` (or leave blank; Render will use Procfile if present).
5. Set these environment variables in Render dashboard:
   - `MONGODB_URI` — MongoDB Atlas connection string
   - `JWT_SECRET` — strong random string
   - `SPOTIFY_CLIENT_ID` — from Spotify app
   - `SPOTIFY_CLIENT_SECRET` — from Spotify app
   - `PUBLIC_REDIRECT_URI` — set to your Render backend URL, e.g. `https://my-backend.onrender.com`
   - `FRONTEND_URL` — your Netlify frontend URL, e.g. `https://my-frontend.netlify.app`
   - `GROQ_API_KEY` — Groq API key
   - `CORS_ORIGINS` — comma-separated allowed origins, e.g. `https://my-frontend.netlify.app`
   - `COOKIE_DOMAIN` — optional; leave blank for default
6. Deploy; Render will build and run the server.

## Critical Spotify OAuth Setup:

In your Spotify Developer Dashboard, register the Redirect URI **exactly**:
```
https://<your-render-backend-name>.onrender.com/auth/spotify/callback
```

Replace `<your-render-backend-name>` with your actual Render service name.

## Socket.io on Render Free Tier:

Socket.io works on Render free tier. CORS is configured in `src/app.js` using the `CORS_ORIGINS` environment variable.

## Local Docker test:

```bash
cd backend
docker build -t musicmatch-backend .
docker run -e MONGODB_URI="your-mongo-uri" -e JWT_SECRET="secret" -e SPOTIFY_CLIENT_ID="..." -e SPOTIFY_CLIENT_SECRET="..." -e PUBLIC_REDIRECT_URI="https://your-backend.onrender.com" -e CORS_ORIGINS="https://your-frontend.netlify.app" -p 10000:10000 musicmatch-backend
```

Then navigate to `http://localhost:10000/api/health` to verify.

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
