const { readData } = require('./data');

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map();

const moodSearch = {
  happy: { music: 'feel good happy pop', genres: '35,16,12' },
  sad: { music: 'sad acoustic comfort songs', genres: '18,10749' },
  bored: { music: 'trending popular hits', genres: '28,9648,878' },
  angry: { music: 'calm relaxing chill music', genres: '28,53,80' },
  romantic: { music: 'romantic love songs', genres: '10749,35,18' },
  energetic: { music: 'energetic dance workout hits', genres: '28,12,10402' }
};

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Recommendation provider returned ${response.status}`);
  return response.json();
}

function cached(key) {
  const entry = cache.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.value;
  cache.delete(key);
  return null;
}

function store(key, value) {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

function curatedForMood(filename, moodId) {
  return readData(filename).filter(item => Array.isArray(item.moods) && item.moods.includes(moodId));
}

async function getLiveMusic(moodId) {
  const key = `music:${moodId}`;
  const existing = cached(key);
  if (existing) return existing;
  const term = moodSearch[moodId].music;
  const url = new URL('https://itunes.apple.com/search');
  url.search = new URLSearchParams({ term, entity: 'song', limit: '12', country: 'IN' });
  const payload = await fetchJson(url);
  const tracks = (payload.results || []).filter(track => track.trackName && track.artistName).map(track => ({
    id: `itunes-${track.trackId}`,
    title: track.trackName,
    detail: `${track.artistName}${track.collectionName ? ` · ${track.collectionName}` : ''}`,
    url: track.trackViewUrl || `https://music.apple.com/in/search?term=${encodeURIComponent(track.trackName)}`,
    image: track.artworkUrl100 ? track.artworkUrl100.replace('100x100bb', '300x300bb') : null,
    previewUrl: track.previewUrl || null,
    source: 'iTunes'
  }));
  return store(key, tracks);
}

async function getLiveMovies(moodId) {
  const token = process.env.TMDB_API_READ_ACCESS_TOKEN;
  if (!token) return null;
  const key = `movies:${moodId}`;
  const existing = cached(key);
  if (existing) return existing;
  const url = new URL('https://api.themoviedb.org/3/discover/movie');
  url.search = new URLSearchParams({
    include_adult: 'false',
    language: 'en-US',
    sort_by: 'popularity.desc',
    with_genres: moodSearch[moodId].genres,
    page: '1'
  });
  const payload = await fetchJson(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  const movies = (payload.results || []).slice(0, 12).map(movie => ({
    id: `tmdb-${movie.id}`,
    title: movie.title,
    detail: `${movie.release_date ? movie.release_date.slice(0, 4) : 'Release date TBA'} · ★ ${Number(movie.vote_average || 0).toFixed(1)}`,
    url: `https://www.themoviedb.org/movie/${movie.id}`,
    image: movie.poster_path ? `https://image.tmdb.org/t/p/w342${movie.poster_path}` : null,
    rating: movie.vote_average,
    releaseDate: movie.release_date || null,
    source: 'TMDB'
  }));
  return store(key, movies);
}

async function getRecommendations(moodId) {
  const musicFallback = curatedForMood('music.json', moodId);
  const movieFallback = curatedForMood('movies.json', moodId);
  const [musicResult, movieResult] = await Promise.allSettled([
    getLiveMusic(moodId),
    getLiveMovies(moodId)
  ]);
  const music = musicResult.status === 'fulfilled' && musicResult.value.length
    ? musicResult.value : musicFallback;
  const liveMovies = movieResult.status === 'fulfilled' ? movieResult.value : null;
  const movies = liveMovies?.length ? liveMovies : movieFallback;
  return {
    music,
    movies,
    sources: {
      music: music === musicFallback ? 'curated-fallback' : 'iTunes Search API',
      movies: liveMovies?.length ? 'TMDB' : 'curated-fallback'
    }
  };
}

module.exports = { getRecommendations };
