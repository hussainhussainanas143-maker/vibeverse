# VibeVerse — Your Mood, Your Universe

VibeVerse is a responsive mood-based discovery app for music, movies, quotes, and activities. Version 2.1 adds live music search through the iTunes Search API and optional live movie discovery through TMDB, while retaining curated JSON recommendations as a fallback if a provider is unavailable.

## Technology
- Frontend: HTML5, CSS3, vanilla JavaScript
- Backend: Node.js 20+, Express 4
- Data: live iTunes Search API music catalog, optional TMDB movie discovery, curated JSON fallback, and SQLite favorites database
- Live-data caching: in-memory 10-minute cache to reduce provider requests
- Security/reliability: Helmet, request-size limits, Zod validation, API rate limiting, compression
- Tests: Node's built-in test runner + Supertest

## Run locally
1. Install Node.js 20 or newer.
2. Open this folder in VS Code.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Copy `.env.example` to `.env` (the defaults work locally).
5. (Optional) Add your TMDB API Read Access Token to `.env` as `TMDB_API_READ_ACCESS_TOKEN`. Live music search works without an API key; live movie discovery requires this TMDB token.
6. Start the development server:
   ```bash
   npm run dev
   ```
7. Visit http://localhost:3000.

For a normal start, use `npm start`.


## Live entertainment data
- **Songs:** The server searches the iTunes Search API by mood (for example, feel-good pop for Happy or romantic songs for Romantic). It returns track names, artists, album artwork, and Apple Music links when available. This is a live searchable catalogue, not a guarantee of chart-ranked trending songs.
- **Movies:** Add a TMDB API Read Access Token to `.env` to fetch popular movies filtered by mood-related genres, including release dates, ratings, posters, and TMDB links. Without the token, the app uses its curated movie JSON data.
- **Fallbacks:** If a provider is temporarily unavailable or returns no results, VibeVerse automatically displays its local curated recommendations.
- **Caching:** Successful live results are cached in memory for 10 minutes.

### Get a TMDB token
1. Create or sign in to a TMDB account at https://www.themoviedb.org/.
2. Open Settings → API and request an API key for developer use.
3. Copy the **API Read Access Token** (not your password).
4. Put it in your local `.env` file: `TMDB_API_READ_ACCESS_TOKEN=your_token_here`.
5. Restart the server. Never commit `.env` or expose the token in frontend JavaScript.

TMDB data and images are subject to [TMDB's terms](https://www.themoviedb.org/terms-of-use). This product uses the TMDB API but is not endorsed or certified by TMDB. iTunes Search API results and artwork are provided by Apple. Provider availability, data, and usage rules can change.

## Tests and checks
```bash
npm test
npm run check
```

## API overview
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Service health check |
| GET | `/api/moods` | List available moods |
| GET | `/api/recommendations/:mood` | Get live music/movie recommendations with curated fallbacks |
| GET | `/api/favorites` | List this browser's favorites |
| POST | `/api/favorites` | Save a music/movie favorite |
| DELETE | `/api/favorites/:id` | Remove a favorite |

Favorites use an anonymous browser ID stored in localStorage and sent in the `X-VibeVerse-User` header. This is convenient for a public demo, but it is **not account authentication**: users can clear or change browser storage. Do not store private or sensitive information this way. For a public product with personal accounts, add verified sign-in and authorization before launch.

## Deploy to Render
1. Push this project to a GitHub repository.
2. In Render, choose **New → Blueprint** and connect the repository.
3. Render reads `render.yaml`, builds with `npm ci`, starts with `npm start`, and checks `/api/health`.
4. The blueprint mounts a persistent disk at `/var/data`, so SQLite data survives service restarts and deploys.

The included blueprint uses Render's paid Starter web service and a 1 GB persistent disk. Review current provider pricing and limits before deploying. If deploying elsewhere, set `DATA_DIR` to a writable persistent volume and `TRUST_PROXY=true` only when the app is behind a trusted proxy.

## Before a real commercial launch
- Add proper user accounts (OAuth/passkeys or a trusted identity provider) and server-side authorization.
- Add privacy policy, terms, consent, and a process for account/data deletion.
- Set up uptime monitoring, error tracking, backups, and restore drills for the SQLite database.
- Review recommendation links/content rights and accessibility with real users.
- Use HTTPS through your hosting provider and keep dependencies patched.

## Project structure
```text
VibeVerse/
├── data/                 # Curated JSON content
├── public/               # Frontend assets
├── routes/               # Express API routes
├── services/             # Database and data access
├── tests/                # API tests
├── storage/              # Auto-created SQLite database (git-ignored)
├── server.js
├── render.yaml
└── package.json
```
