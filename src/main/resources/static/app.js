const state = {
  titles: [], watched: [], libraryQuery: '', libraryCategory: '', releaseYearFrom: '', releaseYearTo: '',
  libraryDirector: '', libraryGenre: '', playlists: [], activePlaylistId: '',
  yearDescending: true, watchedQuery: '', watchedYearFrom: '', watchedYearTo: '', detailTitle: null, posterTargetId: null
};
const titleModal = new bootstrap.Modal(document.getElementById('title-modal'));
const watchedModal = new bootstrap.Modal(document.getElementById('watched-modal'));
const idModal = new bootstrap.Modal(document.getElementById('id-modal'));
const detailsModal = new bootstrap.Modal(document.getElementById('title-details-modal'));
const playlistModal = new bootstrap.Modal(document.getElementById('playlist-modal'));

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const yearOf = (value) => value ? String(value).slice(0, 4) : '—';
const categoryKey = (category) => {
  const value = String(category || '').trim().toUpperCase();
  if (value.includes('SER')) return 'SERIES';
  if (value.includes('DOC')) return 'DOCUMENTARY';
  return 'MOVIE';
};
const typeLabel = (category) => ({ MOVIE: 'Filme', SERIES: 'Série', DOCUMENTARY: 'Documentário' })[categoryKey(category)] || 'Título';
const iconFor = (category) => categoryKey(category) === 'SERIES' ? 'bi-tv' : categoryKey(category) === 'DOCUMENTARY' ? 'bi-camera-reels' : 'bi-film';
const formatDate = (date) => date ? new Date(`${date}T00:00:00`).toLocaleDateString('pt-BR') : '—';

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || body.error || `Erro ${response.status}`);
  }
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

function notify(message, type = 'success') {
  const toast = document.getElementById('app-toast');
  toast.classList.remove('success', 'error');
  toast.classList.add(type);
  document.getElementById('toast-message').textContent = message;
  bootstrap.Toast.getOrCreateInstance(toast, { delay: 3500 }).show();
}

function showEmpty(element, icon, title, description) {
  element.innerHTML = `<div class="empty-state"><i class="bi ${icon}"></i><strong>${escapeHtml(title)}</strong><span>${escapeHtml(description)}</span></div>`;
}

function titleCard(title, online = false, watchedCount = 0, playlistActions = false) {
  const name = title.displayName || title.title || title.name || 'Sem título';
  const category = online ? title.mediaType : categoryKey(title.category);
  const year = yearOf(online ? title.releaseDate : title.releaseDate);
  const poster = title.posterPath;
  const overview = online ? (title.overview || 'Sem sinopse disponível.') : '';
  const rating = online && Number(title.voteAverage) ? `<span class="rating-pill"><i class="bi bi-star-fill me-1"></i>${Number(title.voteAverage).toFixed(1)}</span>` : '';
  const watchedBadge = !online && watchedCount
    ? `<span class="watch-count-pill"><i class="bi bi-eye-fill me-1"></i>${watchedCount} ${watchedCount === 1 ? 'vez' : 'vezes'}</span>`
    : '';
  const image = poster
    ? `<img src="${escapeHtml(poster)}" alt="Pôster de ${escapeHtml(name)}" loading="lazy" onerror="this.remove()">`
    : `<div class="poster-placeholder"><i class="bi ${iconFor(category)}"></i></div>`;
  const actions = online
    ? state.posterTargetId !== null
      ? `<button class="btn btn-accent btn-sm w-100 choose-poster" data-result="${escapeHtml(JSON.stringify(title))}" ${poster ? '' : 'disabled'}><i class="bi bi-check2 me-1"></i> Usar este pôster</button>`
      : `<button class="btn btn-accent btn-sm w-100 import-title" data-result="${escapeHtml(JSON.stringify(title))}"><i class="bi bi-plus-lg me-1"></i> Adicionar à coleção</button>`
    : `<button class="card-action edit-title" data-id="${title.id}"><i class="bi bi-pencil me-1"></i>Editar</button><button class="card-action delete-title" data-id="${title.id}"><i class="bi bi-trash me-1"></i>Excluir</button>${playlistActions ? `<button class="card-action remove-playlist-title" data-id="${title.id}" title="Remover da playlist" aria-label="Remover ${escapeHtml(name)} da playlist"><i class="bi bi-bookmark-dash"></i></button>` : ''}`;
  const heading = online
    ? `<h3 class="card-title" title="${escapeHtml(name)}">${escapeHtml(name)}</h3>`
    : `<button class="card-title details-title" data-id="${title.id}" title="Ver detalhes">${escapeHtml(name)}</button>`;
  return `<article class="title-card ${online ? 'online-card' : 'collection-card'}">
    <div class="poster-wrap">${image}<span class="media-pill">${escapeHtml(typeLabel(category))}</span>${watchedBadge}${rating}</div>
    <div class="card-body">${heading}
      <div class="card-meta"><span>${escapeHtml(year)}</span><span>${escapeHtml(online ? (title.genres || title.country || typeLabel(category)) : (title.genre || 'Sem gênero'))}</span></div>
      ${online ? `<p class="overview">${escapeHtml(overview.length > 100 ? `${overview.slice(0, 100)}…` : overview)}</p>` : ''}
      <div class="card-actions">${actions}</div>
    </div>
  </article>`;
}

function renderLibrary() {
  const grid = document.getElementById('library-grid');
  const activePlaylist = state.playlists.find((playlist) => String(playlist.id) === state.activePlaylistId);
  let visible = [...state.titles];
  if (state.libraryQuery) visible = visible.filter((title) =>
    title.name.toLocaleLowerCase('pt-BR').includes(state.libraryQuery)
    || (title.director || '').toLocaleLowerCase('pt-BR').includes(state.libraryQuery));
  if (state.libraryCategory) visible = visible.filter((title) => categoryKey(title.category) === state.libraryCategory);
  if (state.libraryDirector) visible = visible.filter((title) =>
    categoryKey(title.category) === 'MOVIE' && title.director === state.libraryDirector);
  if (state.libraryGenre) visible = visible.filter((title) => title.genre === state.libraryGenre);
  if (activePlaylist?.type === 'MANUAL') {
    const titleIds = new Set(activePlaylist.titleIds);
    visible = visible.filter((title) => titleIds.has(title.id));
  } else if (activePlaylist?.type === 'RULE') {
    const expected = activePlaylist.filterValue.toLocaleLowerCase('pt-BR');
    visible = visible.filter((title) => {
      let actual = '';
      if (activePlaylist.filterField === 'DIRECTOR') {
        actual = categoryKey(title.category) === 'MOVIE' ? title.director : '';
      } else if (activePlaylist.filterField === 'GENRE') {
        actual = title.genre;
      } else if (activePlaylist.filterField === 'YEAR') {
        actual = String(title.releaseDate);
      }
      return (actual || '').trim().toLocaleLowerCase('pt-BR') === expected;
    });
  }
  if (state.releaseYearFrom) visible = visible.filter((title) => Number(yearOf(title.releaseDate)) >= Number(state.releaseYearFrom));
  if (state.releaseYearTo) visible = visible.filter((title) => Number(yearOf(title.releaseDate)) <= Number(state.releaseYearTo));
  visible.sort((a, b) => {
    const yearDifference = Number(b.releaseDate) - Number(a.releaseDate);
    return (state.yearDescending ? yearDifference : -yearDifference) || a.name.localeCompare(b.name);
  });
  const categoryLabel = { MOVIE: 'Filmes', SERIES: 'Séries', DOCUMENTARY: 'Documentários' }[state.libraryCategory];
  document.getElementById('library-heading-label').textContent = activePlaylist?.name || (categoryLabel ? `${categoryLabel} na coleção` : 'Minha coleção');
  document.getElementById('library-count').textContent = visible.length;
  document.getElementById('stat-total').textContent = state.titles.length;
  document.getElementById('stat-movies').textContent = state.titles.filter((title) => categoryKey(title.category) === 'MOVIE').length;
  document.getElementById('stat-series').textContent = state.titles.filter((title) => categoryKey(title.category) === 'SERIES').length;
  document.getElementById('stat-watched').textContent = state.watched.length;
  renderMostWatched();
  if (state.releaseYearFrom && state.releaseYearTo && Number(state.releaseYearFrom) > Number(state.releaseYearTo)) {
    showEmpty(grid, 'bi-calendar-x', 'Intervalo de anos inválido', 'O ano inicial deve ser menor ou igual ao ano final.');
    return;
  }
  if (!visible.length) {
    const hasFilter = state.libraryQuery || state.libraryCategory || state.libraryDirector || state.libraryGenre || activePlaylist || state.releaseYearFrom || state.releaseYearTo;
    showEmpty(grid, 'bi-collection-play', hasFilter ? 'Nenhum título encontrado' : 'Sua coleção começa aqui', hasFilter ? 'Ajuste os filtros aplicados.' : 'Adicione um título ou descubra algo novo no catálogo.');
    return;
  }
  grid.innerHTML = visible.map((title) => titleCard(title, false, 0, activePlaylist?.type === 'MANUAL')).join('');
}

function renderMostWatched() {
  const section = document.getElementById('most-watched-section');
  const grid = document.getElementById('most-watched-grid');
  const counts = new Map();
  state.watched.forEach((entry) => counts.set(entry.titleId, (counts.get(entry.titleId) || 0) + 1));
  const ranked = state.titles
    .map((title) => ({ title, count: counts.get(title.id) || 0 }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count || a.title.name.localeCompare(b.title.name))
    .slice(0, 5);
  section.hidden = ranked.length === 0;
  grid.innerHTML = ranked.map(({ title, count }) => titleCard(title, false, count)).join('');
}

function renderWatched() {
  const list = document.getElementById('watched-list');
  let visible = [...state.watched];
  if (state.watchedQuery) {
    visible = visible.filter((entry) => (entry.titleName || '').toLocaleLowerCase('pt-BR').includes(state.watchedQuery));
  }
  if (state.watchedYearFrom) visible = visible.filter((entry) => Number(yearOf(entry.watchedDate)) >= Number(state.watchedYearFrom));
  if (state.watchedYearTo) visible = visible.filter((entry) => Number(yearOf(entry.watchedDate)) <= Number(state.watchedYearTo));
  visible.sort((a, b) => String(b.watchedDate).localeCompare(String(a.watchedDate)) || b.id - a.id);
  document.getElementById('watched-count').textContent = visible.length;
  if (state.watchedYearFrom && state.watchedYearTo && Number(state.watchedYearFrom) > Number(state.watchedYearTo)) {
    showEmpty(list, 'bi-calendar-x', 'Intervalo de anos inválido', 'O ano inicial deve ser menor ou igual ao ano final.');
    return;
  }
  if (!visible.length) {
    const hasFilters = state.watchedQuery || state.watchedYearFrom || state.watchedYearTo;
    showEmpty(list, 'bi-bookmark-check', hasFilters ? 'Nenhum registro encontrado' : 'Seu diário está vazio', hasFilters ? 'Ajuste os filtros de título ou ano assistido.' : 'Registre sua primeira sessão para guardar a memória.');
    return;
  }
  list.innerHTML = visible.map((entry) => `<article class="watched-row">
    <div class="watched-title-cell">
      ${entry.posterPath ? `<img class="watched-poster" src="${escapeHtml(entry.posterPath)}" alt="Pôster de ${escapeHtml(entry.titleName || 'título')}" loading="lazy" onerror="this.remove()">` : '<span class="watched-poster-placeholder"><i class="bi bi-film"></i></span>'}
      <span class="watched-name">${escapeHtml(entry.titleName || `Título #${entry.titleId}`)}</span>
    </div>
    <div class="watched-info watched-date"><i class="bi bi-calendar3 me-1"></i>${formatDate(entry.watchedDate)}</div>
    <div class="watched-rating"><i class="bi bi-star-fill me-1"></i>${Number(entry.rating).toFixed(1)}</div>
    <div class="watched-comment">${escapeHtml(entry.comment || 'Sem comentário')}</div>
    <button class="delete-button delete-watched" data-id="${entry.id}" aria-label="Excluir registro"><i class="bi bi-trash"></i></button>
  </article>`).join('');
}

function showTitleDetails(title) {
  state.detailTitle = title;
  document.getElementById('detail-name').textContent = title.name || 'Título';
  document.getElementById('detail-category').textContent = typeLabel(title.category);
  document.getElementById('detail-year-genre').textContent = `${yearOf(title.releaseDate)} · ${title.genre || 'Gênero não informado'}`;
  document.getElementById('detail-description').textContent = 'Informações salvas na sua coleção.';
  const poster = document.getElementById('detail-poster');
  poster.innerHTML = title.posterPath
    ? `<img src="${escapeHtml(title.posterPath)}" alt="Pôster de ${escapeHtml(title.name || 'título')}">`
    : `<span class="poster-placeholder"><i class="bi ${iconFor(title.category)}"></i></span>`;
  const facts = [];
  if (title.director) facts.push(['Direção', title.director]);
  if (title.creator) facts.push(['Criador', title.creator]);
  if (title.duration) facts.push(['Duração', `${title.duration} min`]);
  if (categoryKey(title.category) === 'SERIES') facts.push(['Novas temporadas', title.newSeasons ? 'Sim' : 'Não']);
  document.getElementById('detail-facts').innerHTML = facts
    .map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('');
  detailsModal.show();
}

async function refreshTitles() {
  state.titles = await api('/api/titles');
  populateLibraryYears();
  populateCollectionFilters();
  mergeWatchedPosters();
  await refreshPlaylists();
  renderLibrary();
  populateWatchedTitles();
}

function populateCollectionFilters() {
  const director = document.getElementById('library-director');
  const genre = document.getElementById('library-genre');
  const directors = [...new Set(state.titles
    .filter((title) => categoryKey(title.category) === 'MOVIE' && title.director?.trim())
    .map((title) => title.director.trim()))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const genres = [...new Set(state.titles
    .filter((title) => title.genre?.trim())
    .map((title) => title.genre.trim()))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  director.innerHTML = '<option value="">Todos os diretores</option>' +
    directors.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
  genre.innerHTML = '<option value="">Todos os gêneros</option>' +
    genres.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
  director.value = directors.includes(state.libraryDirector) ? state.libraryDirector : '';
  genre.value = genres.includes(state.libraryGenre) ? state.libraryGenre : '';
  state.libraryDirector = director.value;
  state.libraryGenre = genre.value;
}

async function refreshPlaylists(selectedId = state.activePlaylistId) {
  state.playlists = await api('/api/playlists');
  state.activePlaylistId = state.playlists.some((playlist) => String(playlist.id) === String(selectedId))
    ? String(selectedId) : '';
  const select = document.getElementById('playlist-select');
  select.innerHTML = '<option value="">Toda a coleção</option>' +
    state.playlists.map((playlist) => `<option value="${playlist.id}">${escapeHtml(playlist.name)}</option>`).join('');
  select.value = state.activePlaylistId;
  const activePlaylist = state.playlists.find((playlist) => String(playlist.id) === state.activePlaylistId);
  document.getElementById('delete-playlist').hidden = !activePlaylist;
  document.getElementById('manual-playlist-tools').hidden = activePlaylist?.type !== 'MANUAL';
  if (activePlaylist?.type === 'MANUAL') {
    const selectTitle = document.getElementById('playlist-title-select');
    const existing = new Set(activePlaylist.titleIds);
    const available = state.titles.filter((title) => !existing.has(title.id));
    selectTitle.innerHTML = available.length
      ? available.map((title) => `<option value="${title.id}">${escapeHtml(title.name)} (${escapeHtml(yearOf(title.releaseDate))})</option>`).join('')
      : '<option value="">Todos os títulos já estão na playlist</option>';
    document.getElementById('add-playlist-title').disabled = available.length === 0;
  }
  renderLibrary();
}

function updateYearSelect(selectId, placeholder, counts, selectedYear) {
  const select = document.getElementById(selectId);
  const years = [...counts.entries()].sort(([yearA], [yearB]) => Number(yearB) - Number(yearA));
  select.innerHTML = `<option value="">${placeholder}</option>` +
    years.map(([year, count]) => `<option value="${year}">${year} (${count})</option>`).join('');
  select.value = counts.has(selectedYear) ? selectedYear : '';
  return select.value;
}

function populateLibraryYears() {
  const counts = new Map();
  state.titles.forEach((title) => {
    const year = yearOf(title.releaseDate);
    if (year !== '—') counts.set(year, (counts.get(year) || 0) + 1);
  });
  state.releaseYearFrom = updateYearSelect('library-year-from', 'De qualquer ano', counts, state.releaseYearFrom);
  state.releaseYearTo = updateYearSelect('library-year-to', 'Até qualquer ano', counts, state.releaseYearTo);
}

function populateWatchedYears() {
  const counts = new Map();
  state.watched.forEach((entry) => {
    const year = yearOf(entry.watchedDate);
    if (year !== '—') counts.set(year, (counts.get(year) || 0) + 1);
  });
  state.watchedYearFrom = updateYearSelect('watched-year-from', 'De qualquer ano', counts, state.watchedYearFrom);
  state.watchedYearTo = updateYearSelect('watched-year-to', 'Até qualquer ano', counts, state.watchedYearTo);
}

async function refreshWatched() {
  state.watched = await api('/api/watched');
  populateWatchedYears();
  mergeWatchedPosters();
  renderWatched();
  renderLibrary();
}

function mergeWatchedPosters() {
  const posters = new Map(state.watched
    .filter((entry) => entry.posterPath)
    .map((entry) => [entry.titleId, entry.posterPath]));
  state.titles.forEach((title) => {
    if (!title.posterPath && posters.has(title.id)) title.posterPath = posters.get(title.id);
  });
}

function populateWatchedTitles(selected = '') {
  const select = document.getElementById('watched-title');
  const query = document.getElementById('watched-title-search').value.trim().toLocaleLowerCase('pt-BR');
  const matches = state.titles.filter((title) => title.name.toLocaleLowerCase('pt-BR').includes(query));
  select.innerHTML = matches.length
    ? matches.map((title) => `<option value="${title.id}" ${String(title.id) === String(selected) ? 'selected' : ''}>${escapeHtml(title.name)} (${escapeHtml(yearOf(title.releaseDate))})</option>`).join('')
    : `<option value="" disabled selected>${state.titles.length ? 'Nenhum título encontrado' : 'Adicione um título à coleção primeiro'}</option>`;
}

function updateExtraFields() {
  const category = document.getElementById('title-category').value;
  const fields = document.getElementById('title-extra-fields');
  if (category === 'MOVIE') {
    fields.innerHTML = `<div class="col-7"><label class="form-label" for="title-director">Direção</label><input id="title-director" class="form-control" maxlength="120"></div><div class="col-5"><label class="form-label" for="title-duration">Duração (min)</label><input id="title-duration" class="form-control" type="number" min="1"></div>`;
  } else if (category === 'SERIES') {
    fields.innerHTML = `<div class="col-8"><label class="form-label" for="title-creator">Criador</label><input id="title-creator" class="form-control" maxlength="120"></div><div class="col-4 d-flex align-items-end pb-2"><div class="form-check"><input id="title-new-seasons" class="form-check-input" type="checkbox"><label class="form-check-label small" for="title-new-seasons">Novas temporadas</label></div></div>`;
  } else {
    fields.innerHTML = `<div class="col-7"><label class="form-label" for="title-creator">Criador</label><input id="title-creator" class="form-control" maxlength="120"></div><div class="col-5"><label class="form-label" for="title-duration">Duração (min)</label><input id="title-duration" class="form-control" type="number" min="1"></div>`;
  }
}

function openTitleForm(title = null) {
  document.getElementById('title-form').reset();
  document.getElementById('title-id').value = title?.id || '';
  document.getElementById('title-modal-heading').textContent = title ? 'Editar título' : 'Adicionar título';
  document.getElementById('title-name').value = title?.name || '';
  document.getElementById('title-year').value = title?.releaseDate || '';
  document.getElementById('title-category').value = categoryKey(title?.category);
  document.getElementById('title-genre').value = title?.genre || '';
  document.getElementById('find-poster-tmdb').hidden = !title;
  document.getElementById('clear-title-poster').hidden = !title;
  updateExtraFields();
  updatePosterPreview(title?.posterPath || '');
  if (title?.director) document.getElementById('title-director').value = title.director;
  if (title?.creator) document.getElementById('title-creator').value = title.creator;
  if (title?.duration && document.getElementById('title-duration')) document.getElementById('title-duration').value = title.duration;
  if (title?.newSeasons && document.getElementById('title-new-seasons')) document.getElementById('title-new-seasons').checked = true;
  titleModal.show();
}

function titleFormPayload() {
  const category = document.getElementById('title-category').value;
  return {
    name: document.getElementById('title-name').value.trim(),
    releaseDate: Number(document.getElementById('title-year').value),
    category,
    genre: document.getElementById('title-genre').value.trim(),
    director: document.getElementById('title-director')?.value.trim() || '',
    creator: document.getElementById('title-creator')?.value.trim() || '',
    duration: Number(document.getElementById('title-duration')?.value) || null,
    newSeasons: Boolean(document.getElementById('title-new-seasons')?.checked)
  };
}

function updatePosterPreview(url) {
  const preview = document.getElementById('title-poster-preview');
  if (!url) {
    preview.innerHTML = '<i class="bi bi-image"></i>';
    return;
  }
  const image = new Image();
  image.alt = 'Prévia do pôster';
  image.src = url;
  image.addEventListener('error', () => { preview.innerHTML = '<i class="bi bi-image"></i>'; }, { once: true });
  preview.replaceChildren(image);
}

function clearPosterSearchMode() {
  state.posterTargetId = null;
  document.getElementById('poster-mode-banner').hidden = true;
  document.getElementById('online-grid').innerHTML = '';
  document.getElementById('online-status').innerHTML = 'Em alta para você <span>BUSCA ONLINE</span>';
}

function switchSection(section) {
  if (section !== 'online' && state.posterTargetId !== null) {
    clearPosterSearchMode();
  }
  document.querySelectorAll('.page-section').forEach((page) => page.classList.toggle('active', page.id === `section-${section}`));
  document.querySelectorAll('.side-nav [data-section]').forEach((link) => link.classList.toggle('active', link.dataset.section === section));
}

function setTheme(theme) {
  document.documentElement.dataset.bsTheme = theme;
  localStorage.setItem('maxxxinema-theme', theme);
  const icon = theme === 'dark' ? 'bi-sun' : 'bi-moon-stars';
  const label = theme === 'dark' ? 'Tema claro' : 'Tema escuro';
  document.querySelectorAll('#theme-toggle i, #mobile-theme-toggle i').forEach((element) => { element.className = `bi ${icon}`; });
  document.querySelector('#theme-toggle span').textContent = label;
}

async function searchOnline(query, type) {
  const grid = document.getElementById('online-grid');
  const status = document.getElementById('online-status');
  status.innerHTML = `Buscando “${escapeHtml(query)}”… <span>TMDB</span>`;
  grid.innerHTML = '<div class="empty-state"><i class="bi bi-arrow-repeat"></i><strong>Buscando no catálogo</strong><span>Um instante, estamos procurando.</span></div>';
  try {
    const results = await api(`/api/tmdb/search?query=${encodeURIComponent(query)}&type=${encodeURIComponent(type)}`);
    status.innerHTML = `${results.length} ${results.length === 1 ? 'resultado encontrado' : 'resultados encontrados'} <span>TMDB</span>`;
    if (!results.length) {
      showEmpty(grid, 'bi-search', 'Nenhum resultado encontrado', 'Tente outro nome ou confira se TMDB_KEY está configurada no servidor.');
      return;
    }
    grid.innerHTML = results.map((result) => titleCard(result, true)).join('');
  } catch (error) {
    status.innerHTML = 'Não foi possível buscar <span>TMDB</span>';
    showEmpty(grid, 'bi-cloud-slash', 'Busca indisponível', error.message || 'Verifique sua conexão e a configuração TMDB_KEY.');
  }
}

document.querySelectorAll('[data-section]').forEach((button) => button.addEventListener('click', () => switchSection(button.dataset.section)));
document.querySelectorAll('[data-action="add-title"]').forEach((button) => button.addEventListener('click', () => openTitleForm()));
document.querySelectorAll('[data-action="add-watched"]').forEach((button) => button.addEventListener('click', () => {
  if (!state.titles.length) { notify('Adicione um título à coleção antes de registrar uma sessão.', 'error'); return; }
  document.getElementById('watched-form').reset();
  document.getElementById('watched-title-search').value = '';
  populateWatchedTitles();
  document.getElementById('watched-date').value = new Date().toISOString().slice(0, 10);
  watchedModal.show();
}));

document.getElementById('theme-toggle').addEventListener('click', () => setTheme(document.documentElement.dataset.bsTheme === 'dark' ? 'light' : 'dark'));
document.getElementById('mobile-theme-toggle').addEventListener('click', () => setTheme(document.documentElement.dataset.bsTheme === 'dark' ? 'light' : 'dark'));
document.getElementById('title-category').addEventListener('change', updateExtraFields);
document.getElementById('playlist-type').addEventListener('change', (event) => {
  const isRule = event.target.value === 'RULE';
  document.getElementById('playlist-rule-fields').hidden = !isRule;
  document.getElementById('playlist-filter-value').required = isRule;
});
document.getElementById('playlist-filter-field').addEventListener('change', (event) => {
  const input = document.getElementById('playlist-filter-value');
  const isYear = event.target.value === 'YEAR';
  input.type = isYear ? 'number' : 'text';
  input.inputMode = isYear ? 'numeric' : 'text';
  input.placeholder = isYear ? 'Ano de lançamento (ex.: 1999)' : 'Insira o critério (diretor ou gênero)';
  if (isYear) {
    input.min = '1000';
    input.max = '9999';
    input.step = '1';
  } else {
    input.removeAttribute('min');
    input.removeAttribute('max');
    input.removeAttribute('step');
  }
});
document.getElementById('create-playlist').addEventListener('click', () => {
  document.getElementById('playlist-form').reset();
  document.getElementById('playlist-rule-fields').hidden = true;
  document.getElementById('playlist-filter-value').required = false;
  document.getElementById('playlist-filter-field').dispatchEvent(new Event('change'));
  playlistModal.show();
});
document.getElementById('playlist-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const type = document.getElementById('playlist-type').value;
  const payload = {
    name: document.getElementById('playlist-name').value.trim(),
    type,
    filterField: type === 'RULE' ? document.getElementById('playlist-filter-field').value : null,
    filterValue: type === 'RULE' ? document.getElementById('playlist-filter-value').value.trim() : null
  };
  try {
    const playlist = await api('/api/playlists', { method: 'POST', body: JSON.stringify(payload) });
    playlistModal.hide();
    await refreshPlaylists(String(playlist.id));
    notify('Playlist criada.');
  } catch (error) { notify(error.message, 'error'); }
});
document.getElementById('playlist-select').addEventListener('change', async (event) => {
  state.activePlaylistId = event.target.value;
  try { await refreshPlaylists(state.activePlaylistId); }
  catch (error) { notify(error.message, 'error'); }
});
document.getElementById('delete-playlist').addEventListener('click', async () => {
  const playlist = state.playlists.find((item) => String(item.id) === state.activePlaylistId);
  if (!playlist || !confirm(`Excluir a playlist “${playlist.name}”?`)) return;
  try {
    await api(`/api/playlists/${playlist.id}`, { method: 'DELETE' });
    await refreshPlaylists('');
    notify('Playlist excluída.');
  } catch (error) { notify(error.message, 'error'); }
});
document.getElementById('add-playlist-title').addEventListener('click', async () => {
  const playlist = state.playlists.find((item) => String(item.id) === state.activePlaylistId);
  const titleId = document.getElementById('playlist-title-select').value;
  if (!playlist || !titleId) return;
  try {
    await api(`/api/playlists/${playlist.id}/titles`, {
      method: 'POST',
      body: JSON.stringify({ titleId: Number(titleId) })
    });
    await refreshPlaylists(state.activePlaylistId);
    notify('Título adicionado à playlist.');
  } catch (error) { notify(error.message, 'error'); }
});
document.getElementById('library-director').addEventListener('change', (event) => {
  state.libraryDirector = event.target.value;
  renderLibrary();
});
document.getElementById('library-genre').addEventListener('change', (event) => {
  state.libraryGenre = event.target.value;
  renderLibrary();
});
document.getElementById('find-poster-tmdb').addEventListener('click', () => {
  const titleId = Number(document.getElementById('title-id').value);
  const title = state.titles.find((item) => item.id === titleId);
  if (!title) { notify('Salve o título antes de buscar um pôster.', 'error'); return; }
  state.posterTargetId = titleId;
  document.getElementById('poster-target-name').textContent = title.name;
  document.getElementById('poster-mode-banner').hidden = false;
  titleModal.hide();
  switchSection('online');
  document.getElementById('online-query').value = title.name;
  document.getElementById('online-type').value = 'all';
  searchOnline(title.name, 'all');
});
document.getElementById('clear-title-poster').addEventListener('click', async () => {
  const id = document.getElementById('title-id').value;
  if (!id) return;
  try {
    await api(`/api/titles/${id}`, { method: 'PATCH', body: JSON.stringify({ posterPath: '' }) });
    titleModal.hide();
    await Promise.all([refreshTitles(), refreshWatched()]);
    notify('Pôster removido.');
  } catch (error) { notify(error.message, 'error'); }
});
document.getElementById('cancel-poster-mode').addEventListener('click', () => switchSection('library'));
document.getElementById('watched-title-search').addEventListener('input', () => {
  populateWatchedTitles(document.getElementById('watched-title').value);
});
document.getElementById('library-search').addEventListener('submit', (event) => {
  event.preventDefault();
  state.libraryQuery = document.getElementById('library-query').value.trim().toLocaleLowerCase('pt-BR');
  renderLibrary();
});
document.getElementById('library-query').addEventListener('input', (event) => {
  state.libraryQuery = event.target.value.trim().toLocaleLowerCase('pt-BR');
  renderLibrary();
});
['library-year-from', 'library-year-to'].forEach((id) => {
  document.getElementById(id).addEventListener('change', (event) => {
    if (id.endsWith('-from')) state.releaseYearFrom = event.target.value;
    else state.releaseYearTo = event.target.value;
    renderLibrary();
  });
});
document.getElementById('sort-year').addEventListener('click', (event) => {
  state.yearDescending = !state.yearDescending;
  document.getElementById('year-order-label').textContent = state.yearDescending ? 'Mais recentes' : 'Mais antigos';
  event.currentTarget.setAttribute('aria-label', state.yearDescending ? 'Ordenar por lançamentos mais recentes' : 'Ordenar por lançamentos mais antigos');
  event.currentTarget.querySelector('i').className = `bi ${state.yearDescending ? 'bi-sort-down' : 'bi-sort-up'} me-1`;
  renderLibrary();
});
document.getElementById('watched-query').addEventListener('input', (event) => {
  state.watchedQuery = event.target.value.trim().toLocaleLowerCase('pt-BR');
  renderWatched();
});
['watched-year-from', 'watched-year-to'].forEach((id) => {
  document.getElementById(id).addEventListener('change', (event) => {
    if (id.endsWith('-from')) state.watchedYearFrom = event.target.value;
    else state.watchedYearTo = event.target.value;
    renderWatched();
  });
});
document.querySelectorAll('[data-stat-filter]').forEach((button) => button.addEventListener('click', (event) => {
  const filter = event.currentTarget.dataset.statFilter;
  if (filter === 'watched') {
    state.watchedQuery = '';
    state.watchedYearFrom = '';
    state.watchedYearTo = '';
    document.getElementById('watched-query').value = '';
    document.getElementById('watched-year-from').value = '';
    document.getElementById('watched-year-to').value = '';
    switchSection('watched');
    renderWatched();
    return;
  }
  state.libraryCategory = filter === 'all' ? '' : filter;
  state.libraryQuery = '';
  state.libraryDirector = '';
  state.libraryGenre = '';
  state.activePlaylistId = '';
  state.releaseYearFrom = '';
  state.releaseYearTo = '';
  document.getElementById('library-query').value = '';
  document.getElementById('library-director').value = '';
  document.getElementById('library-genre').value = '';
  document.getElementById('playlist-select').value = '';
  document.getElementById('library-year-from').value = '';
  document.getElementById('library-year-to').value = '';
  refreshPlaylists('');
  switchSection('library');
  renderLibrary();
  document.getElementById('library-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
}));
document.getElementById('online-search').addEventListener('submit', (event) => {
  event.preventDefault();
  searchOnline(document.getElementById('online-query').value.trim(), document.getElementById('online-type').value);
});

document.getElementById('title-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = document.getElementById('title-id').value;
  try {
    await api(id ? `/api/titles/${id}` : '/api/titles', { method: id ? 'PUT' : 'POST', body: JSON.stringify(titleFormPayload()) });
    titleModal.hide();
    await refreshTitles();
    notify(id ? 'Título atualizado.' : 'Título adicionado à coleção.');
  } catch (error) { notify(error.message, 'error'); }
});

document.getElementById('watched-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    titleId: Number(document.getElementById('watched-title').value),
    watchedDate: document.getElementById('watched-date').value,
    rating: Number(document.getElementById('watched-rating').value),
    comment: document.getElementById('watched-comment').value.trim()
  };
  try {
    await api('/api/watched', { method: 'POST', body: JSON.stringify(payload) });
    watchedModal.hide();
    await refreshWatched();
    notify('Sessão registrada.');
  } catch (error) { notify(error.message, 'error'); }
});

document.getElementById('id-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = document.getElementById('lookup-id').value;
  try {
    const title = await api(`/api/titles/${id}`);
    idModal.hide();
    document.getElementById('id-modal').addEventListener('hidden.bs.modal', () => showTitleDetails(title), { once: true });
  } catch (error) { notify(error.message, 'error'); }
});

document.addEventListener('click', async (event) => {
  const details = event.target.closest('.details-title');
  if (details) {
    const title = state.titles.find((item) => String(item.id) === details.dataset.id);
    if (title) showTitleDetails(title);
  }
  if (event.target.closest('#detail-edit-button') && state.detailTitle) {
    document.getElementById('title-details-modal').addEventListener('hidden.bs.modal', () => openTitleForm(state.detailTitle), { once: true });
    detailsModal.hide();
  }
  const edit = event.target.closest('.edit-title');
  if (edit) {
    const title = state.titles.find((item) => String(item.id) === edit.dataset.id);
    if (title) openTitleForm(title);
  }
  const remove = event.target.closest('.delete-title');
  if (remove && confirm('Excluir este título da coleção?')) {
    try { await api(`/api/titles/${remove.dataset.id}`, { method: 'DELETE' }); await refreshTitles(); notify('Título excluído.'); }
    catch (error) { notify(error.message, 'error'); }
  }
  const removePlaylistTitle = event.target.closest('.remove-playlist-title');
  if (removePlaylistTitle) {
    const playlist = state.playlists.find((item) => String(item.id) === state.activePlaylistId);
    if (!playlist) return;
    try {
      await api(`/api/playlists/${playlist.id}/titles/${removePlaylistTitle.dataset.id}`, { method: 'DELETE' });
      await refreshPlaylists(state.activePlaylistId);
      notify('Título removido da playlist.');
    } catch (error) { notify(error.message, 'error'); }
  }
  const removeWatched = event.target.closest('.delete-watched');
  if (removeWatched && confirm('Excluir este registro de sessão?')) {
    try { await api(`/api/watched/${removeWatched.dataset.id}`, { method: 'DELETE' }); await refreshWatched(); notify('Registro excluído.'); }
    catch (error) { notify(error.message, 'error'); }
  }
  const importButton = event.target.closest('.import-title');
  if (importButton) {
    try {
      const result = JSON.parse(importButton.dataset.result);
      await api('/api/tmdb/import', { method: 'POST', body: JSON.stringify(result) });
      await refreshTitles();
      notify(`${result.displayName || result.title || result.name} adicionado à coleção.`);
    } catch (error) { notify(error.message, 'error'); }
  }
  const choosePosterButton = event.target.closest('.choose-poster');
  if (choosePosterButton && state.posterTargetId !== null) {
    try {
      const result = JSON.parse(choosePosterButton.dataset.result);
      if (!result.posterPath) throw new Error('Este resultado não tem pôster.');
      await api(`/api/titles/${state.posterTargetId}`, {
        method: 'PATCH',
        body: JSON.stringify({ posterPath: result.posterPath })
      });
      clearPosterSearchMode();
      await Promise.all([refreshTitles(), refreshWatched()]);
      switchSection('library');
      notify(`Pôster de ${result.displayName || result.title || result.name} atualizado.`);
    } catch (error) { notify(error.message, 'error'); }
  }
});

document.querySelector('.brand').addEventListener('click', (event) => { event.preventDefault(); switchSection('library'); });
document.querySelectorAll('[data-action="lookup-title"]').forEach((button) => button.addEventListener('click', () => idModal.show()));
document.querySelector('.side-nav').insertAdjacentHTML('beforeend', '<button class="nav-link" data-action="lookup-title"><i class="bi bi-hash"></i> Buscar por ID</button>');
document.querySelector('[data-action="lookup-title"]').addEventListener('click', () => idModal.show());

setTheme(localStorage.getItem('maxxxinema-theme') || 'dark');
Promise.all([refreshTitles(), refreshWatched()]).catch((error) => {
  notify(`Não foi possível carregar sua coleção: ${error.message}`, 'error');
  showEmpty(document.getElementById('library-grid'), 'bi-database-exclamation', 'Banco de dados indisponível', 'Confira DB_URL, DB_USER e DB_PASSWORD no servidor.');
  showEmpty(document.getElementById('watched-list'), 'bi-database-exclamation', 'Histórico indisponível', 'Confira a conexão com o banco de dados.');
});
