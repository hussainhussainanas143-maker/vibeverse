const moodGrid = document.getElementById('mood-grid');
const resultsSection = document.getElementById('discover');
const favoritesList = document.getElementById('favorites-list');
const favoriteCount = document.getElementById('favorite-count');
const toast = document.getElementById('toast');

let moods = [];
let currentRecommendations = null;
let currentQuoteIndex = 0;
let toastTimer;

// Anonymous browser identity keeps favorites separate between visitors.
function getUserId() {
  const key = 'vibeverse-user-id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}
const userId = getUserId();

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', 'X-VibeVerse-User': userId, ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2300);
}

async function loadMoods() {
  try {
    moods = await api('/api/moods');
    moodGrid.innerHTML = moods.map(mood => `
      <button class="mood-card" data-mood="${mood.id}" style="--mood-color:${mood.color}">
        <span class="mood-emoji">${mood.emoji}</span>
        <span class="mood-name">${mood.name}</span>
        <span class="mood-tag">${mood.tagline}</span>
      </button>
    `).join('');
  } catch (error) {
    moodGrid.innerHTML = '<p class="empty-state">Could not load moods. Please refresh the page.</p>';
  }
}

async function selectMood(moodId) {
  try {
    currentRecommendations = await api(`/api/recommendations/${encodeURIComponent(moodId)}`);
    document.querySelectorAll('.mood-card').forEach(card => {
      card.classList.toggle('selected', card.dataset.mood === moodId);
    });
    const { mood, movies, music, quotes, activities } = currentRecommendations;
    document.getElementById('results-title').textContent = `${mood.emoji} ${mood.name} vibes, coming up`;
    document.getElementById('results-subtitle').textContent = mood.tagline;
    renderItems('music-list', music, 'music');
    renderItems('movie-list', movies, 'movie');
    const sourceNote = document.getElementById('data-source-note');
    if (sourceNote && currentRecommendations.sources) {
      const labels = [];
      if (currentRecommendations.sources.music === 'iTunes Search API') labels.push('Live song catalog');
      if (currentRecommendations.sources.movies === 'TMDB') labels.push('Live movie catalog');
      sourceNote.textContent = labels.length ? `Powered by ${labels.join(' + ')}` : 'Showing curated recommendations while live catalogs are unavailable';
    }
    currentQuoteIndex = 0;
    renderQuote(quotes);
    renderActivity(activities);
    resultsSection.classList.remove('hidden');
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    saveMoodHistory(moodId);
  } catch (error) {
    showToast(error.message);
  }
}

function renderItems(containerId, items, type) {
  const container = document.getElementById(containerId);
  if (!items.length) {
    container.innerHTML = '<p class="empty-state">More recommendations coming soon.</p>';
    return;
  }
  container.innerHTML = items.map(item => `
    <div class="item-row">
      ${item.image ? `<img class="item-artwork" src="${safeURL(item.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
      <div class="item-info"><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail || '')}</small></div>
      <div class="item-actions">
        <a class="open-link" href="${safeURL(item.url)}" target="_blank" rel="noopener noreferrer">Explore ↗</a>
        <button class="icon-button save-button" data-title="${escapeAttr(item.title)}" data-type="${type}" data-detail="${escapeAttr(item.detail || '')}" data-url="${safeURL(item.url)}" aria-label="Save ${escapeAttr(item.title)}">♡</button>
      </div>
    </div>
  `).join('');
}

function renderQuote(quotes) {
  const quote = quotes.length ? quotes[currentQuoteIndex % quotes.length] : null;
  document.getElementById('quote-content').innerHTML = quote
    ? `<blockquote>“${escapeHTML(quote.text)}”</blockquote><small>— ${escapeHTML(quote.author)}</small>`
    : '<p class="empty-state">A fresh thought is on its way.</p>';
}

function renderActivity(activities) {
  const activity = activities[Math.floor(Math.random() * activities.length)];
  document.getElementById('activity-content').innerHTML = activity
    ? `<strong>${escapeHTML(activity.title)}</strong><p>${escapeHTML(activity.detail)}</p>`
    : '<p class="empty-state">Try something new today!</p>';
}

async function loadFavorites() {
  try {
    const favorites = await api('/api/favorites');
    favoriteCount.textContent = favorites.length;
    favoritesList.innerHTML = favorites.length ? favorites.map(item => `
      <article class="favorite-card">
        <div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.type)}${item.detail ? ' · ' + escapeHTML(item.detail) : ''}</small></div>
        <button class="icon-button remove-favorite" data-id="${item.id}" aria-label="Remove favorite">×</button>
      </article>
    `).join('') : '<p class="empty-state">Your favorites will appear here. Save a song or movie you love.</p>';
  } catch (error) {
    showToast('Could not load favorites');
  }
}

function saveMoodHistory(moodId) {
  try {
    const history = JSON.parse(localStorage.getItem('vibeverse-history') || '[]');
    history.unshift({ moodId, date: new Date().toISOString() });
    localStorage.setItem('vibeverse-history', JSON.stringify(history.slice(0, 30)));
  } catch (error) { console.warn('Mood history could not be saved:', error); }
}

function safeURL(value) {
  try {
    const url = new URL(value, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? escapeAttr(url.href) : '#';
  } catch { return '#'; }
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function escapeAttr(value) { return escapeHTML(value); }

moodGrid.addEventListener('click', event => {
  const card = event.target.closest('[data-mood]');
  if (card) selectMood(card.dataset.mood);
});

document.addEventListener('click', async event => {
  const saveButton = event.target.closest('.save-button');
  if (saveButton) {
    try {
      await api('/api/favorites', {
        method: 'POST',
        body: JSON.stringify({
          title: saveButton.dataset.title,
          type: saveButton.dataset.type,
          detail: saveButton.dataset.detail,
          url: saveButton.dataset.url
        })
      });
      showToast('Saved to your favorites ♡');
      loadFavorites();
    } catch (error) {
      showToast(error.message);
    }
  }

  const removeButton = event.target.closest('.remove-favorite');
  if (removeButton) {
    try {
      await api(`/api/favorites/${removeButton.dataset.id}`, { method: 'DELETE' });
      showToast('Removed from favorites');
      loadFavorites();
    } catch (error) {
      showToast(error.message);
    }
  }
});

document.getElementById('change-mood').addEventListener('click', () => {
  document.getElementById('mood-picker').scrollIntoView({ behavior: 'smooth' });
});
document.getElementById('new-quote').addEventListener('click', () => {
  if (currentRecommendations?.quotes?.length) {
    currentQuoteIndex++;
    renderQuote(currentRecommendations.quotes);
  }
});
function surpriseMe() {
  if (!moods.length) return;
  const mood = moods[Math.floor(Math.random() * moods.length)];
  selectMood(mood.id);
  showToast(`The universe picked ${mood.name} ${mood.emoji}`);
}
document.getElementById('surprise-button').addEventListener('click', surpriseMe);
document.getElementById('surprise-top').addEventListener('click', surpriseMe);
document.getElementById('menu-toggle').addEventListener('click', () => {
  document.querySelector('.nav-links').classList.toggle('open');
});
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', () => document.querySelector('.nav-links').classList.remove('open'));
});

loadMoods();
loadFavorites();
