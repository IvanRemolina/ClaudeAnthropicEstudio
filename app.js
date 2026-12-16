const app = document.querySelector('#app');
const state = {
  data: null,
  subject: null,
  subjectId: null,
  language: localStorage.getItem('study-language') === 'en' ? 'en' : 'es',
  selectedSubmodules: new Set(),
  known: new Set(),
  deck: [],
  currentIndex: 0,
  flipped: false,
  query: ''
};

const text = (value) => value?.[state.language] || value?.en || '';
const escapeHtml = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const warnedHighlights = new Set();

function renderHighlightedText(value, highlights = []) {
  const terms = [...new Set(highlights.filter(term => typeof term === 'string' && term.length))]
    .sort((a, b) => b.length - a.length);
  for (const term of terms) {
    if (!value.includes(term) && !warnedHighlights.has(term)) {
      warnedHighlights.add(term);
      console.warn(`Highlight not found in card text: ${term}`);
    }
  }
  if (!terms.length) return escapeHtml(value);

  const alternatives = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_])(${alternatives})(?=$|[^\\p{L}\\p{N}_])`, 'giu');
  let result = '';
  let offset = 0;
  const emphasized = new Set();
  for (const match of value.matchAll(pattern)) {
    const termStart = match.index + match[1].length;
    const term = match[2].toLocaleLowerCase();
    result += escapeHtml(value.slice(offset, termStart));
    result += emphasized.has(term)
      ? escapeHtml(match[2])
      : `<strong class="key-term">${escapeHtml(match[2])}</strong>`;
    emphasized.add(term);
    offset = termStart + match[2].length;
  }
  return result + escapeHtml(value.slice(offset));
}

const labels = {
  es: {
    title: 'Tarjetas de estudio',
    subtitle: 'Elige una asignatura y practica a tu ritmo.',
    subject: 'Asignatura',
    modules: 'Temas y subtemas',
    allModules: 'Seleccionar todos los temas',
    selected: 'subtemas seleccionados',
    search: 'Buscar tarjetas…',
    shuffle: 'Mezclar',
    previous: 'Anterior',
    next: 'Siguiente',
    reveal: 'Mostrar explicación',
    hide: 'Ocultar explicación',
    learned: 'La he aprendido',
    learnedDone: 'Aprendida',
    emptyTitle: 'No hay tarjetas en esta selección',
    emptyBody: 'Selecciona uno o más temas o subtemas para empezar.',
    noResults: 'No se encontraron tarjetas para esa búsqueda.',
    card: 'Tarjeta',
    of: 'de',
    progress: 'Aprendidas en esta selección',
    allProgress: 'Progreso total',
    source: 'Fuente',
    loading: 'Cargando material…',
    error: 'No se pudo cargar el material de estudio.',
    language: 'Idioma',
    spanish: 'Español',
    english: 'Inglés',
    cardFront: 'Pulsa la tarjeta para ver la explicación',
    modulesCount: 'temas'
  },
  en: {
    title: 'Study cards',
    subtitle: 'Choose a subject and study at your own pace.',
    subject: 'Subject',
    modules: 'Modules and submodules',
    allModules: 'Select all modules',
    selected: 'submodules selected',
    search: 'Search cards…',
    shuffle: 'Shuffle',
    previous: 'Previous',
    next: 'Next',
    reveal: 'Show explanation',
    hide: 'Hide explanation',
    learned: 'I learned this',
    learnedDone: 'Learned',
    emptyTitle: 'No cards in this selection',
    emptyBody: 'Select one or more modules or submodules to begin.',
    noResults: 'No cards found for that search.',
    card: 'Card',
    of: 'of',
    progress: 'Learned in this selection',
    allProgress: 'Overall progress',
    source: 'Source',
    loading: 'Loading study material…',
    error: 'Could not load the study material.',
    language: 'Language',
    spanish: 'Spanish',
    english: 'English',
    cardFront: 'Select the card to reveal its explanation',
    modulesCount: 'modules'
  }
};

function currentLabels() {
  return labels[state.language];
}

function allSubmodules(subject) {
  return subject.modules.flatMap(module => module.submodules);
}

function preferenceKey(kind, subjectId = state.subjectId) {
  return `study-${kind}:${subjectId}`;
}

function savePreferences() {
  localStorage.setItem(preferenceKey('selection'), JSON.stringify([...state.selectedSubmodules]));
  localStorage.setItem(preferenceKey('known'), JSON.stringify([...state.known]));
}

function loadSubjectPreferences(subject) {
  state.subjectId = subject.id;
  state.subject = subject;
  const submodules = allSubmodules(subject);
  const savedSelection = localStorage.getItem(preferenceKey('selection'));
  const validIds = new Set(submodules.map(item => item.id));
  state.selectedSubmodules = new Set(savedSelection === null
    ? validIds
    : JSON.parse(savedSelection).filter(id => validIds.has(id)));
  state.known = new Set(JSON.parse(localStorage.getItem(preferenceKey('known')) || '[]'));
  state.currentIndex = 0;
  state.flipped = false;
  state.query = '';
  buildDeck();
}

const normalizeSearch = (value = '') => String(value)
  .replace(/[«»“”„‹›"'‘’‚`´]/g, '')
  .trim()
  .toLocaleLowerCase();

function buildDeck() {
  const query = normalizeSearch(state.query);
  state.deck = state.subject.modules.flatMap(module =>
    module.submodules
      .filter(submodule => state.selectedSubmodules.has(submodule.id))
      .flatMap(submodule => submodule.cards.map(card => ({
        ...card,
        moduleTitle: module.title,
        submoduleTitle: submodule.title
      })))
  ).filter(card => {
    if (!query) return true;
    return [
      text(card.concept),
      card.concept.en,
      card.concept.es,
      text(card.explanation),
      card.explanation.en,
      card.explanation.es
    ].map(normalizeSearch).join(' ').includes(query);
  });
  state.currentIndex = Math.min(state.currentIndex, Math.max(0, state.deck.length - 1));
  state.flipped = false;
}

function render() {
  const t = currentLabels();
  document.documentElement.lang = state.language;
  document.title = `${t.title} · ${text(state.subject.title)}`;
  app.className = '';
  app.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">S</span>
        <span>Study<span class="brand-light">Cards</span></span>
      </div>
      <label class="subject-picker">
        <span>${t.subject}</span>
        <select id="subject-select" aria-label="${t.subject}">
          ${state.data.subjects.map(subject => `<option value="${escapeHtml(subject.id)}" ${subject.id === state.subjectId ? 'selected' : ''}>${escapeHtml(text(subject.title))}</option>`).join('')}
        </select>
      </label>
      <div class="language-switch" role="group" aria-label="${t.language}">
        <button type="button" data-language="es" class="${state.language === 'es' ? 'active' : ''}" aria-label="${t.spanish}" aria-pressed="${state.language === 'es'}"><span>ES</span><span>${t.spanish}</span></button>
        <button type="button" data-language="en" class="${state.language === 'en' ? 'active' : ''}" aria-label="${t.english}" aria-pressed="${state.language === 'en'}"><span>EN</span><span>${t.english}</span></button>
      </div>
    </header>
    <main>
      <section class="welcome">
        <div>
          <p class="eyebrow">${escapeHtml(state.data.title || 'STUDY CARDS')}</p>
          <h1>${escapeHtml(text(state.subject.title))}</h1>
          <p class="welcome-copy">${escapeHtml(t.subtitle)}</p>
        </div>
        <div class="overall-progress">
          <span>${t.allProgress}</span>
          <strong id="overall-known-count">${allKnownCount()} <small>/ ${allCardCount()}</small></strong>
          <div class="progress-track"><i id="overall-progress-bar" style="width:${allCardCount() ? Math.round(allKnownCount() / allCardCount() * 100) : 0}%"></i></div>
        </div>
      </section>
      <div class="workspace">
        <details class="selection-panel">
          <summary class="panel-heading">
            <div><p class="eyebrow">${t.modules}</p><h2>${state.subject.modules.length} ${t.modulesCount}</h2></div>
            <span class="selection-count" id="selection-count"></span>
            <span class="selection-toggle" aria-hidden="true"></span>
          </summary>
          <div class="selection-content">
            <label class="select-all">
              <input id="select-all" type="checkbox">
              <span>${t.allModules}</span>
            </label>
            <div id="module-list" class="module-list"></div>
            <div class="selection-footer">
              <div class="progress-label"><span>${t.progress}</span><strong id="known-count"></strong></div>
              <div class="progress-track"><i id="selection-progress"></i></div>
            </div>
          </div>
        </details>
        <section class="study-area" aria-live="polite">
          <div class="study-toolbar">
            <label class="search-box">
              <span aria-hidden="true">⌕</span>
              <input id="card-search" type="search" placeholder="${t.search}" value="${escapeHtml(state.query)}" aria-label="${t.search}">
            </label>
            <button type="button" class="quiet-button" id="shuffle-button">⤨ <span>${t.shuffle}</span></button>
          </div>
          <div id="card-stage" class="card-stage"></div>
        </section>
      </div>
    </main>
    <footer><span>${escapeHtml(text(state.subject.title))}</span><span>${allCardCount()} cards · ${state.subject.modules.length} ${t.modulesCount}</span></footer>
  `;
  renderModuleSelection();
  renderCard();
  bindShellEvents();
}

function allCards() {
  return state.subject.modules.flatMap(module =>
    module.submodules.flatMap(submodule => submodule.cards)
  );
}

function allCardCount() {
  return allCards().length;
}

function allKnownCount() {
  return allCards().filter(card => state.known.has(card.id)).length;
}

function updateOverallProgress() {
  const known = allKnownCount();
  const total = allCardCount();
  const count = document.querySelector('#overall-known-count');
  const bar = document.querySelector('#overall-progress-bar');
  if (count) count.innerHTML = `${known} <small>/ ${total}</small>`;
  if (bar) bar.style.width = `${total ? Math.round(known / total * 100) : 0}%`;
}

function renderModuleSelection() {
  const t = currentLabels();
  const submodules = allSubmodules(state.subject);
  const allSelected = submodules.length > 0 && state.selectedSubmodules.size === submodules.length;
  const allCheckbox = document.querySelector('#select-all');
  allCheckbox.checked = allSelected;
  allCheckbox.indeterminate = state.selectedSubmodules.size > 0 && !allSelected;
  document.querySelector('#selection-count').textContent = `${state.selectedSubmodules.size} ${t.selected}`;

  document.querySelector('#module-list').innerHTML = state.subject.modules.map((module, index) => {
    const ids = module.submodules.map(item => item.id);
    const selectedCount = ids.filter(id => state.selectedSubmodules.has(id)).length;
    return `
      <section class="module-group">
        <label class="module-label">
          <input type="checkbox" data-module-index="${index}" ${selectedCount === ids.length ? 'checked' : ''}>
          <span class="module-title">${escapeHtml(text(module.title))}</span>
          <span class="module-count">${selectedCount}/${ids.length}</span>
        </label>
        <div class="submodule-list">
          ${module.submodules.map(submodule => `
            <label class="submodule-label">
              <input type="checkbox" data-submodule-id="${escapeHtml(submodule.id)}" ${state.selectedSubmodules.has(submodule.id) ? 'checked' : ''}>
              <span>${escapeHtml(text(submodule.title))}</span>
              <small>${submodule.cards.length}</small>
            </label>`).join('')}
        </div>
      </section>`;
  }).join('');

  document.querySelectorAll('[data-module-index]').forEach(input => {
    const module = state.subject.modules[Number(input.dataset.moduleIndex)];
    const selectedCount = module.submodules.filter(item => state.selectedSubmodules.has(item.id)).length;
    input.indeterminate = selectedCount > 0 && selectedCount < module.submodules.length;
    input.addEventListener('change', () => {
      const currentModule = state.subject.modules[Number(input.dataset.moduleIndex)];
      const ids = currentModule.submodules.map(item => item.id);
      ids.forEach(id => input.checked ? state.selectedSubmodules.add(id) : state.selectedSubmodules.delete(id));
      selectionChanged();
    });
  });
  document.querySelectorAll('[data-submodule-id]').forEach(input => {
    input.addEventListener('change', () => {
      if (input.checked) state.selectedSubmodules.add(input.dataset.submoduleId);
      else state.selectedSubmodules.delete(input.dataset.submoduleId);
      selectionChanged();
    });
  });
}

function selectionChanged() {
  state.currentIndex = 0;
  savePreferences();
  buildDeck();
  renderModuleSelection();
  renderCard();
}

function renderCard() {
  const t = currentLabels();
  const stage = document.querySelector('#card-stage');
  if (!stage) return;
  const deckSize = state.deck.length;
  const knownInDeck = state.deck.filter(card => state.known.has(card.id)).length;
  const knownCount = document.querySelector('#known-count');
  const progress = document.querySelector('#selection-progress');
  if (knownCount) knownCount.textContent = `${knownInDeck}/${deckSize}`;
  if (progress) progress.style.width = `${deckSize ? Math.round(knownInDeck / deckSize * 100) : 0}%`;
  updateOverallProgress();

  if (!deckSize) {
    const title = state.query ? t.noResults : t.emptyTitle;
    stage.innerHTML = `<div class="empty-state"><div class="empty-icon">✳</div><h2>${title}</h2><p>${state.query ? '' : t.emptyBody}</p></div>`;
    return;
  }

  const card = state.deck[state.currentIndex];
  const learned = state.known.has(card.id);
  const highlights = card.highlights?.[state.language] || [];
  stage.innerHTML = `
    <div class="card-meta">
      <span>${t.card} ${state.currentIndex + 1} ${t.of} ${deckSize}</span>
      ${state.flipped ? '' : `<span class="meta-dot">·</span><span>${escapeHtml(text(card.moduleTitle))}</span>`}
    </div>
    <button type="button" id="flashcard" class="flashcard ${state.flipped ? 'is-flipped' : ''}" aria-label="${state.flipped ? t.hide : t.reveal}">
      <span class="card-corner">${String(state.currentIndex + 1).padStart(2, '0')}</span>
      ${state.flipped
        ? `<span class="card-back-content"><span class="card-explanation">${renderHighlightedText(text(card.explanation), highlights)}</span></span>${card.source ? `<span class="source-link">${t.source} ↗</span>` : ''}`
        : `<span class="card-submodule">${escapeHtml(text(card.submoduleTitle))}</span><span class="card-concept">${escapeHtml(text(card.concept))}</span><span class="card-hint">${t.cardFront}</span>`}
    </button>
    <div class="card-actions">
      <button type="button" class="outline-button" id="previous-button" ${state.currentIndex === 0 ? 'disabled' : ''}>← <span>${t.previous}</span></button>
      <button type="button" class="learn-button ${learned ? 'is-learned' : ''}" id="learn-button" aria-pressed="${learned}">${learned ? '✓ ' + t.learnedDone : t.learned}</button>
      <button type="button" class="outline-button" id="next-button" ${state.currentIndex === deckSize - 1 ? 'disabled' : ''}><span>${t.next}</span> →</button>
    </div>
    ${card.source && state.flipped ? `<a class="source-footnote" href="${escapeHtml(card.source)}" target="_blank" rel="noopener noreferrer">${t.source} ↗</a>` : ''}
  `;

  document.querySelector('#flashcard').addEventListener('click', () => {
    state.flipped = !state.flipped;
    renderCard();
  });
  document.querySelector('#previous-button').addEventListener('click', () => moveCard(-1));
  document.querySelector('#next-button').addEventListener('click', () => moveCard(1));
  document.querySelector('#learn-button').addEventListener('click', () => {
    if (learned) state.known.delete(card.id);
    else state.known.add(card.id);
    savePreferences();
    renderCard();
  });
}

function moveCard(direction) {
  const next = state.currentIndex + direction;
  if (next < 0 || next >= state.deck.length) return;
  state.currentIndex = next;
  state.flipped = false;
  renderCard();
}

function shuffleDeck() {
  for (let i = state.deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [state.deck[i], state.deck[j]] = [state.deck[j], state.deck[i]];
  }
  state.currentIndex = 0;
  state.flipped = false;
  renderCard();
}

function bindShellEvents() {
  document.querySelector('#subject-select').addEventListener('change', event => {
    const subject = state.data.subjects.find(item => item.id === event.target.value);
    if (!subject) return;
    loadSubjectPreferences(subject);
    localStorage.setItem('study-subject', subject.id);
    render();
  });
  document.querySelectorAll('[data-language]').forEach(button => {
    button.addEventListener('click', () => {
      state.language = button.dataset.language;
      localStorage.setItem('study-language', state.language);
      // Keep deck order, current card, flip state, search and filters:
      // cards carry both languages, so only the shell needs re-rendering.
      render();
    });
  });
  document.querySelector('#card-search').addEventListener('input', event => {
    state.query = event.target.value;
    state.currentIndex = 0;
    buildDeck();
    renderCard();
  });
  document.querySelector('#select-all').addEventListener('change', event => {
    const submodules = allSubmodules(state.subject);
    state.selectedSubmodules = new Set(event.target.checked ? submodules.map(item => item.id) : []);
    selectionChanged();
  });
  document.querySelector('#shuffle-button').addEventListener('click', shuffleDeck);
}

async function init() {
  try {
    state.data = window.STUDY_DATA;
    if (!Array.isArray(state.data.subjects) || !state.data.subjects.length) {
      throw new Error('The study file does not contain any subjects.');
    }
    const savedSubjectId = localStorage.getItem('study-subject');
    const subject = state.data.subjects.find(item => item.id === savedSubjectId) || state.data.subjects[0];
    loadSubjectPreferences(subject);
    localStorage.setItem('study-subject', subject.id);
    render();
  } catch (error) {
    console.error(error);
    app.className = 'load-error';
    app.innerHTML = `<h1>Study Cards</h1><p>${escapeHtml(currentLabels().error)}</p><code>${escapeHtml(error.message)}</code><p>Keep index.html, styles.css, app.js and data.js together, then reload this page.</p>`;
  }
}

document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
  if (event.code === 'Space') {
    event.preventDefault();
    const card = document.querySelector('#flashcard');
    card?.click();
  } else if (event.key === 'ArrowRight') {
    moveCard(1);
  } else if (event.key === 'ArrowLeft') {
    moveCard(-1);
  }
});

init();
