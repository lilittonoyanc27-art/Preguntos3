import { HOTEL_TOPIC } from './data-hotel.js';
import { PLAYA_TOPIC } from './data-playa.js';
import { PISO_TOPIC } from './data-piso.js';

const TOPICS = [HOTEL_TOPIC, PLAYA_TOPIC, PISO_TOPIC];
const TOPIC_MAP = Object.fromEntries(TOPICS.map((t) => [t.id, t]));

const STORAGE_KEYS = {
  completed: 'es_hy_completed_dialogues_v1',
  saved: 'es_hy_saved_items_v1',
  learnedCards: 'es_hy_learned_cards_v1',
  direction: 'es_hy_direction_v1',
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function padNum(n) {
  return String(n).padStart(2, '0');
}

// Application state
const state = {
  view: 'dialogue', // 'dialogue' | 'vocab' | 'saved' | 'flashcards'
  topicId: 'hotel',
  activeDialogueId: 'hotel-1',
  sectionFilter: 'all',
  sidebarSearch: '',
  vocabTopicFilter: 'all',
  vocabSearch: '',
  direction: loadJson(STORAGE_KEYS.direction, 'es-hy'), // 'es-hy' | 'hy-es'
  roleFocus: 'all', // 'all' | 'profesora' | 'alumno'
  revealedKeys: new Set(),
  completedDialogues: new Set(loadJson(STORAGE_KEYS.completed, [])),
  savedItems: loadJson(STORAGE_KEYS.saved, []), // [{ key, es, hy, source, speaker? }]
  learnedCards: new Set(loadJson(STORAGE_KEYS.learnedCards, [])),
  mobileDrawerOpen: false,
  // Audio state
  speechRate: 0.95,
  playingDialogueId: null,
  speakingKey: null,
  // Flashcard state
  flashcardSource: 'hotel', // 'hotel' | 'playa' | 'piso' | 'all' | 'saved'
  flashcardDeck: [],
  flashcardIndex: 0,
  flashcardRevealed: false,
};

// SVG icon helpers (functional affordances only)
const ICONS = {
  volume: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`,
  starOutline: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
  starFilled: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
  chevronDown: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`,
  check: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  search: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`,
  menu: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>`,
  close: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
  play: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`,
  stop: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12"></rect></svg>`,
  arrowLeft: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>`,
  arrowRight: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`,
  arrowUp: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>`,
  shuffle: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>`,
  eye: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`,
  eyeOff: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`,
};

// Web Speech API (Spanish pronunciation)
const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
let dialoguePlaybackToken = 0;

function stopSpeech() {
  dialoguePlaybackToken += 1;
  state.playingDialogueId = null;
  state.speakingKey = null;
  if (speechSupported) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancel issues
    }
  }
}

function getSpanishVoice() {
  if (!speechSupported) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return (
    voices.find((v) => v.lang && v.lang.toLowerCase() === 'es-es') ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('es')) ||
    null
  );
}

function speakSpanish(text, key = null, onEnd = null) {
  if (!speechSupported) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'es-ES';
    utter.rate = state.speechRate;
    const voice = getSpanishVoice();
    if (voice) utter.voice = voice;

    state.speakingKey = key;
    updateSpeakingHighlight();

    utter.onend = () => {
      if (state.speakingKey === key) {
        state.speakingKey = null;
        updateSpeakingHighlight();
      }
      if (onEnd) onEnd();
    };
    utter.onerror = () => {
      if (state.speakingKey === key) {
        state.speakingKey = null;
        updateSpeakingHighlight();
      }
      if (onEnd) onEnd();
    };
    window.speechSynthesis.speak(utter);
  } catch {
    state.speakingKey = null;
    updateSpeakingHighlight();
  }
}

function playDialogueById(dialogueId) {
  if (!speechSupported) return;
  if (state.playingDialogueId === dialogueId) {
    stopSpeech();
    render();
    return;
  }

  const topic = getCurrentTopic();
  const dialogue = topic.dialogues.find((d) => d.id === dialogueId);
  if (!dialogue) return;

  stopSpeech();
  const token = ++dialoguePlaybackToken;
  state.playingDialogueId = dialogueId;
  render();

  const lines = dialogue.lines;
  let index = 0;

  const playNext = () => {
    if (token !== dialoguePlaybackToken || state.playingDialogueId !== dialogueId) return;
    if (index >= lines.length) {
      state.playingDialogueId = null;
      state.speakingKey = null;
      render();
      return;
    }
    const lineKey = `${dialogue.id}-line-${index}`;
    const text = lines[index].es;
    index += 1;
    speakSpanish(text, lineKey, () => {
      if (token === dialoguePlaybackToken && state.playingDialogueId === dialogueId) {
        window.setTimeout(playNext, 320);
      }
    });
  };

  playNext();
}

function updateSpeakingHighlight() {
  document.querySelectorAll('[data-line-key]').forEach((el) => {
    const key = el.getAttribute('data-line-key');
    const isSpeaking = state.speakingKey === key;
    el.classList.toggle('bg-orange-100/70', isSpeaking);
  });
}

// Helpers to access current data
function getCurrentTopic() {
  return TOPIC_MAP[state.topicId] || TOPICS[0];
}

function getTopicVocabCount(topic) {
  return topic.vocabGroups.reduce((sum, g) => sum + g.items.length, 0);
}

function isSaved(key) {
  return state.savedItems.some((item) => item.key === key);
}

function toggleSavedItem(item) {
  const exists = state.savedItems.findIndex((i) => i.key === item.key);
  if (exists >= 0) {
    state.savedItems.splice(exists, 1);
  } else {
    state.savedItems.unshift(item);
  }
  saveJson(STORAGE_KEYS.saved, state.savedItems);
}

function toggleCompletedDialogue(dialogueId) {
  if (state.completedDialogues.has(dialogueId)) {
    state.completedDialogues.delete(dialogueId);
  } else {
    state.completedDialogues.add(dialogueId);
  }
  saveJson(STORAGE_KEYS.completed, Array.from(state.completedDialogues));
}

function buildFlashcardDeck(source, shuffle = false) {
  let cards = [];
  if (source === 'saved') {
    cards = state.savedItems.map((item) => ({
      key: item.key,
      es: item.es,
      hy: item.hy,
      label: item.source,
    }));
  } else {
    const targetTopics = source === 'all' ? TOPICS : [TOPIC_MAP[source] || TOPICS[0]];
    for (const topic of targetTopics) {
      for (const group of topic.vocabGroups) {
        group.items.forEach((item, idx) => {
          cards.push({
            key: `vocab-${group.id}-${idx}`,
            es: item.es,
            hy: item.hy,
            label: `${topic.hyTitle} · ${group.hyTitle}`,
          });
        });
      }
    }
  }

  if (shuffle) {
    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
  }

  state.flashcardDeck = cards;
  state.flashcardIndex = 0;
  state.flashcardRevealed = false;
}

function openFlashcards(source) {
  stopSpeech();
  state.view = 'flashcards';
  state.flashcardSource = source;
  buildFlashcardDeck(source, false);
  state.mobileDrawerOpen = false;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function selectTopic(topicId) {
  stopSpeech();
  const topic = TOPIC_MAP[topicId];
  if (!topic) return;
  state.view = 'dialogue';
  state.topicId = topicId;
  state.activeDialogueId = topic.dialogues[0].id;
  state.sectionFilter = 'all';
  state.sidebarSearch = '';
  state.revealedKeys.clear();
  state.mobileDrawerOpen = false;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function scrollToDialogue(dialogueId) {
  state.activeDialogueId = dialogueId;
  state.mobileDrawerOpen = false;
  render();
  window.requestAnimationFrame(() => {
    const el = document.getElementById(`dialogue-${dialogueId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

function scrollToAnchor(anchorId) {
  state.mobileDrawerOpen = false;
  render();
  window.requestAnimationFrame(() => {
    const el = document.getElementById(anchorId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

function getFilteredTopicDialogues(topic) {
  const query = state.sidebarSearch.trim().toLowerCase();
  return topic.dialogues.filter((d) => {
    if (state.sectionFilter !== 'all' && d.sectionId !== state.sectionFilter) {
      return false;
    }
    if (!query) return true;
    if (String(d.number).includes(query)) return true;
    if (d.esTitle.toLowerCase().includes(query) || d.hyTitle.toLowerCase().includes(query)) {
      return true;
    }
    return d.lines.some(
      (l) => l.es.toLowerCase().includes(query) || l.hy.toLowerCase().includes(query)
    );
  });
}

// ---------- Rendering ----------

function renderTopBar() {
  const navItems = [
    { id: 'hotel', label: 'Հյուրանոցում', active: state.view === 'dialogue' && state.topicId === 'hotel' },
    { id: 'playa', label: 'Լողափում', active: state.view === 'dialogue' && state.topicId === 'playa' },
    { id: 'piso', label: 'Բնակարան', active: state.view === 'dialogue' && state.topicId === 'piso' },
    { id: 'vocab', label: 'Բառապաշար', active: state.view === 'vocab' },
    {
      id: 'saved',
      label: state.savedItems.length > 0 ? `Ընտրված (${state.savedItems.length})` : 'Ընտրված',
      active: state.view === 'saved',
    },
  ];

  return `
    <header class="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-orange-200/80">
      <div class="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <div class="flex items-center gap-3 shrink-0">
          ${
            state.view === 'dialogue'
              ? `<button
                  type="button"
                  data-action="toggle-drawer"
                  aria-label="Բացել երկխոսությունների ցանկը"
                  class="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-lg text-stone-700 hover:bg-orange-50 hover:text-orange-700 transition-colors"
                >${ICONS.menu}</button>`
              : ''
          }
          <button
            type="button"
            data-action="go-home"
            class="font-display text-xl sm:text-2xl font-semibold tracking-tight text-orange-700 whitespace-nowrap shrink-0 hover:text-orange-600 transition-colors cursor-pointer"
          >Español · Հայերեն</button>
        </div>

        <nav aria-label="Հիմնական բաժիններ" class="hidden md:flex items-center gap-7 text-[15px] font-medium">
          ${navItems
            .map(
              (item) => `
              <button
                type="button"
                data-action="nav"
                data-nav="${item.id}"
                class="relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  item.active
                    ? 'text-orange-700 font-semibold'
                    : 'text-stone-600 hover:text-orange-700'
                }"
              >
                ${escapeHtml(item.label)}
                ${
                  item.active
                    ? '<span class="absolute left-0 right-0 -bottom-[19px] h-[2.5px] bg-orange-600"></span>'
                    : ''
                }
              </button>
            `
            )
            .join('')}
        </nav>

        <div class="flex items-center shrink-0">
          <button
            type="button"
            data-action="open-flashcards"
            class="px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              state.view === 'flashcards'
                ? 'bg-orange-700 text-white'
                : 'bg-orange-600 text-white hover:bg-orange-700'
            }"
          >Քարտերով պարապել</button>
        </div>
      </div>

      <nav aria-label="Բջջային բաժիններ" class="md:hidden border-t border-orange-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
        ${navItems
          .map(
            (item) => `
            <button
              type="button"
              data-action="nav"
              data-nav="${item.id}"
              class="px-3 py-1.5 text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                item.active
                  ? 'bg-orange-50 text-orange-700 font-semibold'
                  : 'text-stone-600 hover:bg-orange-50/70 hover:text-orange-700'
              }"
            >${escapeHtml(item.label)}</button>
          `
          )
          .join('')}
      </nav>
    </header>
  `;
}

function renderSidebarContent(topic, filteredDialogues) {
  const completedInTopic = topic.dialogues.filter((d) =>
    state.completedDialogues.has(d.id)
  ).length;
  const vocabCount = getTopicVocabCount(topic);

  return `
    <div class="p-4 border-b border-orange-100 space-y-3">
      <div>
        <div class="font-display text-lg font-semibold text-stone-900">${escapeHtml(topic.esTitle)}</div>
        <div class="text-sm text-stone-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
          <span>${escapeHtml(topic.hyTitle)}</span>
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">${topic.dialogues.length} երկխոսություն</span>
        </div>
        <div class="text-xs text-orange-700 font-medium mt-1 tabular-nums">
          Ավարտված՝ ${completedInTopic} / ${topic.dialogues.length}
        </div>
      </div>

      <div class="relative">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none">${ICONS.search}</span>
        <input
          type="search"
          data-role="sidebar-search"
          value="${escapeHtml(state.sidebarSearch)}"
          placeholder="Փնտրել երկխոսություն…"
          class="w-full pl-9 pr-3 py-2 text-sm bg-orange-50/40 border border-orange-200/80 rounded-lg text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-orange-500 transition-colors"
        />
      </div>

      ${
        topic.sections.length > 1
          ? `
            <div class="flex items-center gap-1 p-1 bg-orange-50 rounded-lg">
              <button
                type="button"
                data-action="section-filter"
                data-section="all"
                class="flex-1 px-2 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  state.sectionFilter === 'all'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-orange-700'
                }"
              >Բոլորը</button>
              ${topic.sections
                .map(
                  (sec) => `
                  <button
                    type="button"
                    data-action="section-filter"
                    data-section="${sec.id}"
                    class="flex-1 px-2 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                      state.sectionFilter === sec.id
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'text-stone-600 hover:text-orange-700'
                    }"
                  >${escapeHtml(sec.rangeLabel)}</button>
                `
                )
                .join('')}
            </div>
          `
          : ''
      }
    </div>

    <div class="flex-1 overflow-y-auto sidebar-scroll divide-y divide-orange-100/70">
      ${
        filteredDialogues.length === 0
          ? `<div class="p-6 text-center text-sm text-stone-500">Որոնման արդյունք չի գտնվել։</div>`
          : filteredDialogues
              .map((d) => {
                const isActive = d.id === state.activeDialogueId;
                const isDone = state.completedDialogues.has(d.id);
                const primaryTitle = state.direction === 'es-hy' ? d.esTitle : d.hyTitle;
                return `
                  <button
                    type="button"
                    data-action="jump-dialogue"
                    data-dialogue-id="${d.id}"
                    class="w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      isActive ? 'bg-orange-50 text-orange-950' : 'hover:bg-orange-50/50 text-stone-800'
                    }"
                  >
                    <span class="tabular-nums text-sm font-semibold mt-0.5 shrink-0 ${
                      isActive ? 'text-orange-600' : 'text-stone-400'
                    }">${padNum(d.number)}</span>
                    <span class="min-w-0 flex-1">
                      <span class="block text-[15px] leading-snug ${
                        isActive ? 'font-semibold text-orange-950' : 'font-medium text-stone-800'
                      }">${escapeHtml(primaryTitle)}</span>
                      <span class="block text-xs text-stone-500 mt-0.5 tabular-nums">${d.lines.length} ռեպլիկ${
                  isDone ? ' · Ավարտված' : ''
                }</span>
                    </span>
                    ${
                      isDone
                        ? `<span class="text-orange-600 shrink-0 mt-1" title="Ավարտված է">${ICONS.check}</span>`
                        : ''
                    }
                  </button>
                `;
              })
              .join('')
      }
    </div>

    <div class="p-3 border-t border-orange-100 bg-orange-50/40">
      <button
        type="button"
        data-action="jump-anchor"
        data-anchor="topic-vocab-section"
        class="w-full px-3 py-2.5 text-sm font-semibold text-orange-800 bg-white border border-orange-200 rounded-lg hover:bg-orange-50 hover:border-orange-400 transition-colors flex items-center justify-between cursor-pointer"
      >
        <span>Թեմայի բառապաշար</span>
        <span class="tabular-nums text-orange-600">${vocabCount} բառ ↓</span>
      </button>
    </div>
  `;
}

function renderSingleDialogueCard(topic, dialogue) {
  const isDone = state.completedDialogues.has(dialogue.id);
  const isPlayingThis = state.playingDialogueId === dialogue.id;
  const titleKey = `${dialogue.id}-title`;
  const titleRevealed = state.revealedKeys.has(titleKey);
  const lineKeys = dialogue.lines.map((_, idx) => `${dialogue.id}-line-${idx}`);
  const allRevealed = lineKeys.every((k) => state.revealedKeys.has(k)) && titleRevealed;

  const primaryTitle = state.direction === 'es-hy' ? dialogue.esTitle : dialogue.hyTitle;
  const secondaryTitle = state.direction === 'es-hy' ? dialogue.hyTitle : dialogue.esTitle;

  return `
    <article
      id="dialogue-${dialogue.id}"
      class="dialogue-anchor bg-white border border-orange-200/80 rounded-2xl overflow-hidden"
    >
      <!-- Dialogue Header -->
      <div class="px-5 sm:px-8 pt-6 pb-5 border-b border-orange-100 bg-orange-50/30">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-sm text-stone-500 tabular-nums">
            Երկխոսություն ${dialogue.number} · ${dialogue.lines.length} ռեպլիկ
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-action="toggle-dialogue-all"
              data-dialogue-id="${dialogue.id}"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700 whitespace-nowrap transition-colors cursor-pointer"
            >
              ${allRevealed ? ICONS.eyeOff : ICONS.eye}
              <span>${allRevealed ? 'Թաքցնել' : 'Բացել բոլորը'}</span>
            </button>

            ${
              speechSupported
                ? `
                  <button
                    type="button"
                    data-action="play-dialogue"
                    data-dialogue-id="${dialogue.id}"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
                      isPlayingThis
                        ? 'border-orange-600 bg-orange-600 text-white hover:bg-orange-700'
                        : 'border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700'
                    }"
                  >
                    ${isPlayingThis ? ICONS.stop : ICONS.play}
                    <span>${isPlayingThis ? 'Կանգ' : 'Լսել'}</span>
                  </button>
                `
                : ''
            }

            <button
              type="button"
              data-action="toggle-complete"
              data-dialogue-id="${dialogue.id}"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
                isDone
                  ? 'border-orange-300 bg-orange-100 text-orange-900 hover:bg-orange-200/70'
                  : 'border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700'
              }"
            >
              ${ICONS.check}
              <span>${isDone ? 'Ավարտված է' : 'Ավարտել'}</span>
            </button>
          </div>
        </div>

        <!-- Clickable Dialogue Title -->
        <div
          role="button"
          tabindex="0"
          aria-expanded="${titleRevealed ? 'true' : 'false'}"
          data-action="toggle-reveal"
          data-key="${titleKey}"
          class="mt-3 group cursor-pointer rounded-xl -mx-2 px-2 py-1.5 hover:bg-orange-50/80 transition-colors"
        >
          <div class="flex items-start justify-between gap-3">
            <h2 class="font-display text-2xl sm:text-[30px] font-semibold text-stone-900 leading-snug">
              <span class="tabular-nums text-orange-600 mr-2">${dialogue.number}.</span>${escapeHtml(primaryTitle)}
            </h2>
            <span class="text-sm font-medium text-orange-700 shrink-0 mt-1.5 opacity-80 group-hover:opacity-100 whitespace-nowrap" data-title-hint>
              ${titleRevealed ? 'Թաքցնել' : 'Թարգմանել'}
            </span>
          </div>
          <div class="translation-panel ${titleRevealed ? 'is-open' : ''}">
            <div>
              <p class="pt-2 text-lg sm:text-xl text-orange-800 font-medium">${escapeHtml(secondaryTitle)}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Dialogue Lines -->
      <div class="divide-y divide-orange-100/80">
        ${dialogue.lines
          .map((line, idx) => {
            const lineKey = `${dialogue.id}-line-${idx}`;
            const isOpen = state.revealedKeys.has(lineKey);
            const saved = isSaved(lineKey);
            const isSpeaking = state.speakingKey === lineKey;
            const dimmed = state.roleFocus !== 'all' && line.role !== state.roleFocus;

            const primaryText = state.direction === 'es-hy' ? line.es : line.hy;
            const secondaryText = state.direction === 'es-hy' ? line.hy : line.es;
            const isProfesora = line.role === 'profesora';

            return `
              <div
                role="button"
                tabindex="0"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                data-action="toggle-reveal"
                data-key="${lineKey}"
                data-line-key="${lineKey}"
                class="dialogue-line group px-5 sm:px-8 py-5 cursor-pointer select-none ${
                  isSpeaking
                    ? 'bg-orange-100/70'
                    : isOpen
                      ? 'bg-orange-50/55'
                      : 'hover:bg-orange-50/45'
                } ${dimmed ? 'opacity-40 hover:opacity-100' : ''}"
              >
                <div class="flex items-start justify-between gap-4">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 text-sm">
                      <span class="tabular-nums text-stone-400 font-medium">${padNum(idx + 1)}</span>
                      <span aria-hidden="true" class="text-orange-200">·</span>
                      <span class="font-semibold ${
                        isProfesora ? 'text-orange-700' : 'text-stone-700'
                      }">${escapeHtml(line.speaker)}</span>
                    </div>

                    <p class="mt-2 text-xl sm:text-[23px] leading-relaxed font-medium text-stone-900">
                      ${escapeHtml(primaryText)}
                    </p>

                    <div class="translation-panel ${isOpen ? 'is-open' : ''}">
                      <div>
                        <div class="pt-3 mt-3 border-t border-orange-200/70">
                          <p class="text-lg sm:text-[21px] leading-relaxed text-orange-800 font-medium">
                            ${escapeHtml(secondaryText)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Line Controls -->
                  <div class="flex items-center gap-1 shrink-0 pt-5">
                    ${
                      speechSupported
                        ? `<button
                            type="button"
                            data-action="speak-line"
                            data-text="${escapeHtml(line.es)}"
                            data-key="${lineKey}"
                            aria-label="Լսել իսպաներեն արտասանությունը"
                            title="Լսել (ES)"
                            class="w-10 h-10 inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-orange-700 hover:bg-orange-100/70 transition-colors cursor-pointer"
                          >${ICONS.volume}</button>`
                        : ''
                    }
                    <button
                      type="button"
                      data-action="toggle-save"
                      data-key="${lineKey}"
                      data-es="${escapeHtml(line.es)}"
                      data-hy="${escapeHtml(line.hy)}"
                      data-speaker="${escapeHtml(line.speaker)}"
                      data-source="${escapeHtml(`${topic.hyTitle} · #${dialogue.number} ${dialogue.esTitle}`)}"
                      aria-label="${saved ? 'Հեռացնել ընտրվածներից' : 'Պահպանել ընտրվածներում'}"
                      title="${saved ? 'Հեռացնել ընտրվածներից' : 'Պահպանել'}"
                      class="w-10 h-10 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        saved
                          ? 'text-orange-600 hover:bg-orange-100/70'
                          : 'text-stone-400 hover:text-orange-600 hover:bg-orange-50'
                      }"
                    >${saved ? ICONS.starFilled : ICONS.starOutline}</button>

                    <span
                      class="w-8 h-10 inline-flex items-center justify-center text-stone-400 group-hover:text-orange-600 transition-transform ${
                        isOpen ? 'rotate-180 text-orange-600' : ''
                      }"
                      aria-hidden="true"
                    >${ICONS.chevronDown}</span>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </article>
  `;
}

function renderTopicVocabInline(topic) {
  return `
    <section id="topic-vocab-section" class="dialogue-anchor pt-6 space-y-8">
      <div class="pb-3 border-b border-orange-200 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-sm text-orange-700 font-medium">${escapeHtml(topic.esTitle)} · ${escapeHtml(topic.hyTitle)}</p>
          <h2 class="font-display text-2xl sm:text-3xl font-semibold text-stone-900 mt-1">
            Բառապաշար և արտահայտություններ
          </h2>
        </div>
        <button
          type="button"
          data-action="open-flashcards-source"
          data-source="${topic.id}"
          class="px-4 py-2 text-sm font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors whitespace-nowrap cursor-pointer"
        >Պարապել քարտերով</button>
      </div>

      ${topic.vocabGroups
        .map(
          (group) => `
          <div class="space-y-3">
            <div class="flex items-baseline justify-between gap-4">
              <div>
                <h3 class="font-display text-xl sm:text-2xl font-semibold text-stone-900">${escapeHtml(group.esTitle)}</h3>
                <p class="text-sm text-stone-500 mt-0.5">${escapeHtml(group.hyTitle)}</p>
              </div>
              <span class="text-sm text-stone-500 tabular-nums whitespace-nowrap">${group.items.length} միավոր</span>
            </div>

            <div class="bg-white border border-orange-200/80 rounded-2xl divide-y divide-orange-100/80 overflow-hidden">
              ${group.items
                .map((item, idx) => {
                  const key = `vocab-${group.id}-${idx}`;
                  const isOpen = state.revealedKeys.has(key);
                  const saved = isSaved(key);
                  const primary = state.direction === 'es-hy' ? item.es : item.hy;
                  const secondary = state.direction === 'es-hy' ? item.hy : item.es;

                  return `
                    <div
                      role="button"
                      tabindex="0"
                      aria-expanded="${isOpen ? 'true' : 'false'}"
                      data-action="toggle-reveal"
                      data-key="${key}"
                      class="dialogue-line group px-5 sm:px-7 py-4 cursor-pointer select-none ${
                        isOpen ? 'bg-orange-50/55' : 'hover:bg-orange-50/45'
                      }"
                    >
                      <div class="flex items-center justify-between gap-4">
                        <div class="min-w-0 flex-1">
                          <div class="text-lg sm:text-[21px] leading-snug font-medium text-stone-900">${escapeHtml(primary)}</div>
                          <div class="translation-panel ${isOpen ? 'is-open' : ''}">
                            <div>
                              <div class="pt-2 text-base sm:text-[19px] text-orange-800 font-medium">${escapeHtml(secondary)}</div>
                            </div>
                          </div>
                        </div>

                        <div class="flex items-center gap-1 shrink-0">
                          ${
                            speechSupported
                              ? `<button
                                  type="button"
                                  data-action="speak-line"
                                  data-text="${escapeHtml(item.es)}"
                                  data-key="${key}"
                                  aria-label="Լսել արտասանությունը"
                                  title="Լսել (ES)"
                                  class="w-10 h-10 inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-orange-700 hover:bg-orange-100/70 transition-colors cursor-pointer"
                                >${ICONS.volume}</button>`
                              : ''
                          }
                          <button
                            type="button"
                            data-action="toggle-save"
                            data-key="${key}"
                            data-es="${escapeHtml(item.es)}"
                            data-hy="${escapeHtml(item.hy)}"
                            data-source="${escapeHtml(`${topic.hyTitle} · ${group.hyTitle}`)}"
                            aria-label="${saved ? 'Հեռացնել ընտրվածներից' : 'Պահպանել'}"
                            title="${saved ? 'Հեռացնել ընտրվածներից' : 'Պահպանել'}"
                            class="w-10 h-10 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                              saved
                                ? 'text-orange-600 hover:bg-orange-100/70'
                                : 'text-stone-400 hover:text-orange-600 hover:bg-orange-50'
                            }"
                          >${saved ? ICONS.starFilled : ICONS.starOutline}</button>
                          <span
                            class="w-8 h-10 inline-flex items-center justify-center text-stone-400 group-hover:text-orange-600 transition-transform ${
                              isOpen ? 'rotate-180 text-orange-600' : ''
                            }"
                            aria-hidden="true"
                          >${ICONS.chevronDown}</span>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
        )
        .join('')}
    </section>
  `;
}

function renderDialogueView() {
  const topic = getCurrentTopic();
  const filteredDialogues = getFilteredTopicDialogues(topic);

  // Collect all visible dialogue keys for page-level Show/Hide All
  const pageKeys = [];
  for (const d of filteredDialogues) {
    pageKeys.push(`${d.id}-title`);
    d.lines.forEach((_, idx) => pageKeys.push(`${d.id}-line-${idx}`));
  }
  const allPageRevealed =
    pageKeys.length > 0 && pageKeys.every((k) => state.revealedKeys.has(k));

  const clickHint =
    state.direction === 'es-hy'
      ? 'Սեղմեք ցանկացած իսպաներեն տեքստի վրա՝ հայերեն թարգմանությունը բացելու համար։'
      : 'Սեղմեք ցանկացած հայերեն տեքստի վրա՝ իսպաներեն թարգմանությունը բացելու համար։';

  // Group filtered dialogues by section in order
  const sectionsWithDialogues = topic.sections
    .map((sec) => ({
      section: sec,
      dialogues: filteredDialogues.filter((d) => d.sectionId === sec.id),
    }))
    .filter((entry) => entry.dialogues.length > 0);

  return `
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 lg:grid lg:grid-cols-[310px_minmax(0,1fr)] lg:gap-8 items-start">
      <!-- Desktop Sticky Table of Contents Sidebar -->
      <aside class="hidden lg:flex flex-col bg-white border border-orange-200/80 rounded-2xl sticky top-22 h-[calc(100vh-7rem)] overflow-hidden">
        ${renderSidebarContent(topic, filteredDialogues)}
      </aside>

      <!-- Mobile Drawer -->
      ${
        state.mobileDrawerOpen
          ? `
            <div class="lg:hidden fixed inset-0 z-40 flex">
              <div data-action="close-drawer" class="drawer-backdrop fixed inset-0 bg-stone-900/40"></div>
              <aside class="drawer-panel relative z-50 w-[min(86vw,340px)] max-w-full bg-white h-full flex flex-col shadow-xl">
                <div class="px-4 py-3 border-b border-orange-100 flex items-center justify-between">
                  <span class="text-base font-semibold text-stone-900">Երկխոսություններ</span>
                  <button type="button" data-action="close-drawer" aria-label="Փակել" class="w-9 h-9 inline-flex items-center justify-center rounded-lg text-stone-600 hover:bg-orange-50 hover:text-orange-700">${ICONS.close}</button>
                </div>
                ${renderSidebarContent(topic, filteredDialogues)}
              </aside>
            </div>
          `
          : ''
      }

      <!-- Main Continuous All-Dialogues Stage -->
      <main class="min-w-0 space-y-8">
        <!-- Topic Hero & Global Study Controls -->
        <section class="bg-white border border-orange-200/80 rounded-2xl px-5 sm:px-8 py-6">
          <div class="flex flex-wrap items-baseline justify-between gap-2 text-sm text-stone-500">
            <span class="font-medium text-orange-700">${escapeHtml(topic.hyTitle)}</span>
            <span class="tabular-nums">${filteredDialogues.length} / ${topic.dialogues.length} երկխոսություն մեկ էջում</span>
          </div>

          <h1 class="font-display text-3xl sm:text-4xl font-semibold text-stone-900 mt-1">
            ${escapeHtml(topic.esTitle)} — ${escapeHtml(topic.hyTitle)}
          </h1>
          <p class="mt-2 text-base text-stone-600">${clickHint}</p>

          <!-- Toolbar -->
          <div class="mt-5 pt-4 border-t border-orange-100 flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2.5">
              <!-- Direction Control -->
              <div class="inline-flex items-center p-1 bg-orange-50 rounded-lg" role="group" aria-label="Թարգմանության ուղղություն">
                <button
                  type="button"
                  data-action="set-direction"
                  data-direction="es-hy"
                  class="px-3.5 py-1.5 text-sm font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    state.direction === 'es-hy'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'text-stone-600 hover:text-orange-700'
                  }"
                >ES → ՀՅ</button>
                <button
                  type="button"
                  data-action="set-direction"
                  data-direction="hy-es"
                  class="px-3.5 py-1.5 text-sm font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    state.direction === 'hy-es'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'text-stone-600 hover:text-orange-700'
                  }"
                >ՀՅ → ES</button>
              </div>

              <!-- Role Focus -->
              <div class="inline-flex items-center p-1 bg-orange-50 rounded-lg" role="group" aria-label="Դերի ֆիլտր">
                ${[
                  { id: 'all', label: 'Բոլորը' },
                  { id: 'profesora', label: 'Profesora' },
                  { id: 'alumno', label: 'Alumno' },
                ]
                  .map(
                    (r) => `
                    <button
                      type="button"
                      data-action="set-role-focus"
                      data-role-focus="${r.id}"
                      class="px-3 py-1.5 text-sm font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                        state.roleFocus === r.id
                          ? 'bg-white text-orange-800 shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-orange-700'
                      }"
                    >${r.label}</button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-action="toggle-all-page"
                class="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700 whitespace-nowrap transition-colors cursor-pointer"
              >
                ${allPageRevealed ? ICONS.eyeOff : ICONS.eye}
                <span>${allPageRevealed ? 'Թաքցնել բոլորը' : 'Բացել բոլորը'}</span>
              </button>

              ${
                speechSupported
                  ? `
                    <button
                      type="button"
                      data-action="toggle-speed"
                      title="Արտասանության արագություն"
                      class="px-3 py-2 text-sm font-semibold tabular-nums rounded-lg border border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700 whitespace-nowrap transition-colors cursor-pointer"
                    >${state.speechRate === 0.75 ? '0.75×' : '1.0×'}</button>
                  `
                  : ''
              }
            </div>
          </div>
        </section>

        <!-- All Dialogues Rendered Continuously on One Page -->
        ${
          sectionsWithDialogues.length === 0
            ? `<div class="bg-white border border-orange-200/80 rounded-2xl p-10 text-center text-base text-stone-500">Որոնման արդյունք չի գտնվել։</div>`
            : sectionsWithDialogues
                .map(
                  ({ section, dialogues }) => `
                  <div class="space-y-6">
                    <div class="flex flex-wrap items-baseline justify-between gap-2 px-1 pt-2 border-b border-orange-200 pb-2.5">
                      <div>
                        <h2 class="font-display text-xl sm:text-2xl font-semibold text-orange-900">
                          ${escapeHtml(section.esTitle)} — ${escapeHtml(section.hyTitle)}
                        </h2>
                      </div>
                      <span class="text-sm text-stone-500 tabular-nums">${escapeHtml(section.rangeLabel)}</span>
                    </div>

                    <div class="space-y-6">
                      ${dialogues.map((d) => renderSingleDialogueCard(topic, d)).join('')}
                    </div>
                  </div>
                `
                )
                .join('')
        }

        ${
          topic.notes && topic.notes.length > 0
            ? `
              <div class="bg-white border border-orange-200/80 rounded-2xl px-6 py-5 space-y-2.5">
                ${topic.notes
                  .map((note, idx) => {
                    const nKey = `${topic.id}-note-${idx}`;
                    const nOpen = state.revealedKeys.has(nKey);
                    const primary = state.direction === 'es-hy' ? note.es : note.hy;
                    const secondary = state.direction === 'es-hy' ? note.hy : note.es;
                    return `
                      <div
                        role="button"
                        tabindex="0"
                        aria-expanded="${nOpen ? 'true' : 'false'}"
                        data-action="toggle-reveal"
                        data-key="${nKey}"
                        class="cursor-pointer text-base text-stone-600 hover:text-stone-900"
                      >
                        <p>${escapeHtml(primary)}</p>
                        <div class="translation-panel ${nOpen ? 'is-open' : ''}">
                          <div>
                            <p class="pt-1 text-orange-800">${escapeHtml(secondary)}</p>
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
            : ''
        }

        <!-- Topic Vocabulary right below all dialogues on the same page -->
        ${renderTopicVocabInline(topic)}

        <!-- Back to top -->
        <div class="pt-2 flex justify-end">
          <button
            type="button"
            data-action="scroll-top"
            class="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white border border-orange-200 rounded-lg text-orange-800 hover:bg-orange-50 hover:border-orange-400 transition-colors cursor-pointer"
          >
            ${ICONS.arrowUp}
            <span>Վերև</span>
          </button>
        </div>
      </main>
    </div>
  `;
}

function renderVocabView() {
  const query = state.vocabSearch.trim().toLowerCase();
  const targetTopics =
    state.vocabTopicFilter === 'all'
      ? TOPICS
      : [TOPIC_MAP[state.vocabTopicFilter] || TOPICS[0]];

  const renderedGroups = [];
  const allVisibleKeys = [];

  for (const topic of targetTopics) {
    for (const group of topic.vocabGroups) {
      const items = group.items
        .map((item, idx) => ({
          ...item,
          key: `vocab-${group.id}-${idx}`,
          source: `${topic.hyTitle} · ${group.hyTitle}`,
        }))
        .filter((item) => {
          if (!query) return true;
          return (
            item.es.toLowerCase().includes(query) ||
            item.hy.toLowerCase().includes(query)
          );
        });

      if (items.length > 0) {
        items.forEach((i) => allVisibleKeys.push(i.key));
        renderedGroups.push({ topic, group, items });
      }
    }
  }

  const allRevealed =
    allVisibleKeys.length > 0 &&
    allVisibleKeys.every((k) => state.revealedKeys.has(k));

  const totalVocab = TOPICS.reduce((s, t) => s + getTopicVocabCount(t), 0);

  return `
    <main class="max-w-[1160px] mx-auto px-4 sm:px-6 py-8">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-orange-200">
        <div>
          <p class="text-sm text-orange-700 font-medium tabular-nums">Ընդամենը ${totalVocab} բառ և արտահայտություն · 3 թեմա</p>
          <h1 class="font-display text-3xl sm:text-4xl font-semibold text-stone-900 mt-1">
            Vocabulario y frases · Բառապաշար
          </h1>
          <p class="text-base text-stone-600 mt-1.5">
            ${
              state.direction === 'es-hy'
                ? 'Սեղմեք իսպաներեն բառի կամ արտահայտության վրա՝ հայերեն թարգմանությունը տեսնելու համար։'
                : 'Սեղմեք հայերեն բառի կամ արտահայտության վրա՝ իսպաներեն թարգմանությունը տեսնելու համար։'
            }
          </p>
        </div>

        <button
          type="button"
          data-action="open-flashcards-source"
          data-source="${state.vocabTopicFilter}"
          class="px-5 py-2.5 text-sm font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors whitespace-nowrap self-start md:self-auto cursor-pointer"
        >Պարապել քարտերով</button>
      </div>

      <!-- Filter & Controls Bar -->
      <div class="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5">
          <div class="inline-flex items-center p-1 bg-orange-50 rounded-lg border border-orange-100">
            ${[
              { id: 'all', label: `Բոլորը (${totalVocab})` },
              ...TOPICS.map((t) => ({
                id: t.id,
                label: `${t.shortHy} (${getTopicVocabCount(t)})`,
              })),
            ]
              .map(
                (tab) => `
                <button
                  type="button"
                  data-action="vocab-topic-filter"
                  data-topic="${tab.id}"
                  class="px-3 py-1.5 text-sm font-medium rounded-md whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                    state.vocabTopicFilter === tab.id
                      ? 'bg-orange-600 text-white shadow-xs font-semibold'
                      : 'text-stone-600 hover:text-orange-700'
                  }"
                >${escapeHtml(tab.label)}</button>
              `
              )
              .join('')}
          </div>

          <div class="inline-flex items-center p-1 bg-orange-50 rounded-lg border border-orange-100">
            <button
              type="button"
              data-action="set-direction"
              data-direction="es-hy"
              class="px-3 py-1.5 text-sm font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                state.direction === 'es-hy'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-orange-700'
              }"
            >ES → ՀՅ</button>
            <button
              type="button"
              data-action="set-direction"
              data-direction="hy-es"
              class="px-3 py-1.5 text-sm font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                state.direction === 'hy-es'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-orange-700'
              }"
            >ՀՅ → ES</button>
          </div>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <div class="relative flex-1 sm:w-72">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none">${ICONS.search}</span>
            <input
              type="search"
              data-role="vocab-search"
              value="${escapeHtml(state.vocabSearch)}"
              placeholder="Փնտրել բառ կամ արտահայտություն…"
              class="w-full pl-9 pr-3 py-2 text-sm bg-white border border-orange-200 rounded-lg text-stone-900 placeholder:text-stone-400 focus:border-orange-500 transition-colors"
            />
          </div>

          <button
            type="button"
            data-action="toggle-all-vocab"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700 whitespace-nowrap transition-colors cursor-pointer"
          >
            ${allRevealed ? ICONS.eyeOff : ICONS.eye}
            <span>${allRevealed ? 'Թաքցնել բոլորը' : 'Բացել բոլորը'}</span>
          </button>
        </div>
      </div>

      <!-- Vocab Groups -->
      <div class="mt-8 space-y-10">
        ${
          renderedGroups.length === 0
            ? `<div class="bg-white border border-orange-200/80 rounded-2xl p-10 text-center text-base text-stone-500">Որոնման արդյունք չի գտնվել։</div>`
            : renderedGroups
                .map(
                  ({ topic, group, items }) => `
                  <section>
                    <div class="flex items-baseline justify-between gap-4 pb-3 border-b border-orange-200">
                      <div>
                        <h2 class="font-display text-2xl font-semibold text-stone-900">${escapeHtml(group.esTitle)}</h2>
                        <p class="text-sm text-stone-500 mt-0.5">${escapeHtml(group.hyTitle)} · ${escapeHtml(topic.hyTitle)}</p>
                      </div>
                      <span class="text-sm text-stone-500 tabular-nums whitespace-nowrap">${items.length} միավոր</span>
                    </div>

                    <div class="mt-3 bg-white border border-orange-200/80 rounded-2xl divide-y divide-orange-100/80 overflow-hidden">
                      ${items
                        .map((item) => {
                          const isOpen = state.revealedKeys.has(item.key);
                          const saved = isSaved(item.key);
                          const primary = state.direction === 'es-hy' ? item.es : item.hy;
                          const secondary = state.direction === 'es-hy' ? item.hy : item.es;

                          return `
                            <div
                              role="button"
                              tabindex="0"
                              aria-expanded="${isOpen ? 'true' : 'false'}"
                              data-action="toggle-reveal"
                              data-key="${item.key}"
                              class="dialogue-line group px-5 sm:px-7 py-4 cursor-pointer select-none ${
                                isOpen ? 'bg-orange-50/55' : 'hover:bg-orange-50/45'
                              }"
                            >
                              <div class="flex items-center justify-between gap-4">
                                <div class="min-w-0 flex-1">
                                  <div class="text-lg sm:text-[21px] leading-snug font-medium text-stone-900">${escapeHtml(primary)}</div>
                                  <div class="translation-panel ${isOpen ? 'is-open' : ''}">
                                    <div>
                                      <div class="pt-2 text-base sm:text-[19px] text-orange-800 font-medium">${escapeHtml(secondary)}</div>
                                    </div>
                                  </div>
                                </div>

                                <div class="flex items-center gap-1 shrink-0">
                                  ${
                                    speechSupported
                                      ? `<button
                                          type="button"
                                          data-action="speak-line"
                                          data-text="${escapeHtml(item.es)}"
                                          data-key="${item.key}"
                                          aria-label="Լսել արտասանությունը"
                                          title="Լսել (ES)"
                                          class="w-10 h-10 inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-orange-700 hover:bg-orange-100/70 transition-colors cursor-pointer"
                                        >${ICONS.volume}</button>`
                                      : ''
                                  }
                                  <button
                                    type="button"
                                    data-action="toggle-save"
                                    data-key="${item.key}"
                                    data-es="${escapeHtml(item.es)}"
                                    data-hy="${escapeHtml(item.hy)}"
                                    data-source="${escapeHtml(item.source)}"
                                    aria-label="${saved ? 'Հեռացնել ընտրվածներից' : 'Պահպանել'}"
                                    title="${saved ? 'Հեռացնել ընտրվածներից' : 'Պահպանել'}"
                                    class="w-10 h-10 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                                      saved
                                        ? 'text-orange-600 hover:bg-orange-100/70'
                                        : 'text-stone-400 hover:text-orange-600 hover:bg-orange-50'
                                    }"
                                  >${saved ? ICONS.starFilled : ICONS.starOutline}</button>
                                  <span
                                    class="w-8 h-10 inline-flex items-center justify-center text-stone-400 group-hover:text-orange-600 transition-transform ${
                                      isOpen ? 'rotate-180 text-orange-600' : ''
                                    }"
                                    aria-hidden="true"
                                  >${ICONS.chevronDown}</span>
                                </div>
                              </div>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>
                  </section>
                `
                )
                .join('')
        }
      </div>
    </main>
  `;
}

function renderSavedView() {
  const items = state.savedItems;
  const allRevealed =
    items.length > 0 && items.every((i) => state.revealedKeys.has(`saved-${i.key}`));

  return `
    <main class="max-w-[980px] mx-auto px-4 sm:px-6 py-8">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-orange-200">
        <div>
          <p class="text-sm text-orange-700 font-medium tabular-nums">${items.length} պահպանված արտահայտություն</p>
          <h1 class="font-display text-3xl sm:text-4xl font-semibold text-stone-900 mt-1">
            Ընտրված արտահայտություններ
          </h1>
          <p class="text-base text-stone-600 mt-1.5">
            Աստղով նշված բոլոր նախադասություններն ու բառերը պահվում են այստեղ՝ կրկնության համար։
          </p>
        </div>

        ${
          items.length > 0
            ? `
              <div class="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-action="toggle-all-saved"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700 whitespace-nowrap transition-colors cursor-pointer"
                >
                  ${allRevealed ? ICONS.eyeOff : ICONS.eye}
                  <span>${allRevealed ? 'Թաքցնել բոլորը' : 'Բացել բոլորը'}</span>
                </button>
                <button
                  type="button"
                  data-action="open-flashcards-source"
                  data-source="saved"
                  class="px-4 py-2 text-sm font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700 whitespace-nowrap transition-colors cursor-pointer"
                >Քարտերով պարապել</button>
              </div>
            `
            : ''
        }
      </div>

      ${
        items.length === 0
          ? `
            <div class="mt-8 bg-white border border-orange-200/80 rounded-2xl p-10 text-center">
              <p class="text-lg font-medium text-stone-800">Դեռ պահպանված արտահայտություններ չկան։</p>
              <p class="text-base text-stone-500 mt-1.5">Սեղմեք աստղի նշանը ցանկացած երկխոսության տողի կամ բառի կողքին՝ այն այստեղ ավելացնելու համար։</p>
              <button
                type="button"
                data-action="go-home"
                class="mt-6 px-5 py-2.5 text-sm font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors cursor-pointer"
              >Վերադառնալ երկխոսություններին</button>
            </div>
          `
          : `
            <div class="mt-6 bg-white border border-orange-200/80 rounded-2xl divide-y divide-orange-100/80 overflow-hidden">
              ${items
                .map((item) => {
                  const rKey = `saved-${item.key}`;
                  const isOpen = state.revealedKeys.has(rKey);
                  const primary = state.direction === 'es-hy' ? item.es : item.hy;
                  const secondary = state.direction === 'es-hy' ? item.hy : item.es;

                  return `
                    <div
                      role="button"
                      tabindex="0"
                      aria-expanded="${isOpen ? 'true' : 'false'}"
                      data-action="toggle-reveal"
                      data-key="${rKey}"
                      class="dialogue-line group px-5 sm:px-7 py-5 cursor-pointer select-none ${
                        isOpen ? 'bg-orange-50/55' : 'hover:bg-orange-50/45'
                      }"
                    >
                      <div class="flex items-start justify-between gap-4">
                        <div class="min-w-0 flex-1">
                          <div class="text-sm text-stone-500">${escapeHtml(item.source)}${
                    item.speaker ? ` · ${escapeHtml(item.speaker)}` : ''
                  }</div>
                          <p class="mt-1.5 text-xl sm:text-[22px] font-medium text-stone-900">${escapeHtml(primary)}</p>
                          <div class="translation-panel ${isOpen ? 'is-open' : ''}">
                            <div>
                              <p class="pt-2.5 mt-2.5 border-t border-orange-200/70 text-lg sm:text-[20px] text-orange-800 font-medium">${escapeHtml(secondary)}</p>
                            </div>
                          </div>
                        </div>

                        <div class="flex items-center gap-1 shrink-0 pt-3">
                          ${
                            speechSupported
                              ? `<button
                                  type="button"
                                  data-action="speak-line"
                                  data-text="${escapeHtml(item.es)}"
                                  data-key="${rKey}"
                                  aria-label="Լսել"
                                  class="w-10 h-10 inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-orange-700 hover:bg-orange-100/70 transition-colors cursor-pointer"
                                >${ICONS.volume}</button>`
                              : ''
                          }
                          <button
                            type="button"
                            data-action="toggle-save"
                            data-key="${item.key}"
                            data-es="${escapeHtml(item.es)}"
                            data-hy="${escapeHtml(item.hy)}"
                            data-source="${escapeHtml(item.source)}"
                            aria-label="Հեռացնել"
                            title="Հեռացնել"
                            class="w-10 h-10 inline-flex items-center justify-center rounded-lg text-orange-600 hover:bg-orange-100/70 transition-colors cursor-pointer"
                          >${ICONS.starFilled}</button>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
      }
    </main>
  `;
}

function renderFlashcardsView() {
  const deck = state.flashcardDeck;
  const card = deck[state.flashcardIndex] || null;
  const learnedCount = deck.filter((c) => state.learnedCards.has(c.key)).length;
  const isLearned = card ? state.learnedCards.has(card.key) : false;

  const sources = [
    { id: 'hotel', label: 'Հյուրանոցում' },
    { id: 'playa', label: 'Լողափում' },
    { id: 'piso', label: 'Բնակարան' },
    { id: 'all', label: 'Բոլոր բառերը' },
    { id: 'saved', label: `Ընտրված (${state.savedItems.length})` },
  ];

  return `
    <main class="max-w-[860px] mx-auto px-4 sm:px-6 py-8">
      <div class="pb-6 border-b border-orange-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p class="text-sm text-orange-700 font-medium">Ինտերակտիվ քարտեր · սեղմեք քարտի վրա թարգմանությունը բացելու համար</p>
          <h1 class="font-display text-3xl sm:text-4xl font-semibold text-stone-900 mt-1">
            Քարտերով պարապմունք
          </h1>
        </div>

        <div class="inline-flex items-center p-1 bg-orange-50 rounded-lg border border-orange-100 self-start sm:self-auto">
          <button
            type="button"
            data-action="set-direction"
            data-direction="es-hy"
            class="px-3.5 py-1.5 text-sm font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              state.direction === 'es-hy'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-orange-700'
            }"
          >ES → ՀՅ</button>
          <button
            type="button"
            data-action="set-direction"
            data-direction="hy-es"
            class="px-3.5 py-1.5 text-sm font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              state.direction === 'hy-es'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-orange-700'
            }"
          >ՀՅ → ES</button>
        </div>
      </div>

      <!-- Deck Selector -->
      <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-1 p-1 bg-orange-50 rounded-lg border border-orange-100">
          ${sources
            .map(
              (src) => `
              <button
                type="button"
                data-action="flashcard-source"
                data-source="${src.id}"
                class="px-3 py-1.5 text-sm font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  state.flashcardSource === src.id
                    ? 'bg-orange-600 text-white shadow-xs font-semibold'
                    : 'text-stone-600 hover:text-orange-700'
                }"
              >${escapeHtml(src.label)}</button>
            `
            )
            .join('')}
        </div>

        <button
          type="button"
          data-action="flashcard-shuffle"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold bg-white border border-orange-200 rounded-lg text-stone-700 hover:border-orange-400 hover:text-orange-700 whitespace-nowrap transition-colors cursor-pointer"
        >
          ${ICONS.shuffle}
          <span>Խառնել</span>
        </button>
      </div>

      ${
        !card
          ? `
            <div class="mt-8 bg-white border border-orange-200/80 rounded-2xl p-10 text-center">
              <p class="text-lg font-medium text-stone-800">Այս բաժնում քարտեր չկան։</p>
              <p class="text-base text-stone-500 mt-1">Ընտրեք մեկ այլ թեմա կամ պահպանեք արտահայտություններ աստղի միջոցով։</p>
            </div>
          `
          : `
            <div class="mt-6 flex items-center justify-between text-sm text-stone-500 tabular-nums">
              <span>Քարտ ${state.flashcardIndex + 1} / ${deck.length}</span>
              <span class="text-orange-700 font-medium">Սովորած՝ ${learnedCount} / ${deck.length}</span>
            </div>

            <!-- Interactive Flashcard -->
            <div
              role="button"
              tabindex="0"
              aria-expanded="${state.flashcardRevealed ? 'true' : 'false'}"
              data-action="flashcard-flip"
              class="flashcard-surface mt-3 bg-white border ${
                state.flashcardRevealed ? 'border-orange-400' : 'border-orange-200 hover:border-orange-400'
              } rounded-2xl p-8 sm:p-12 min-h-[320px] flex flex-col justify-between cursor-pointer select-none"
            >
              <div class="flex items-center justify-between gap-3 text-sm text-stone-500">
                <span>${escapeHtml(card.label)}</span>
                <div class="flex items-center gap-2">
                  ${
                    speechSupported
                      ? `<button
                          type="button"
                          data-action="speak-line"
                          data-text="${escapeHtml(card.es)}"
                          data-key="fc-${card.key}"
                          aria-label="Լսել իսպաներեն արտասանությունը"
                          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-orange-700 hover:bg-orange-50 transition-colors cursor-pointer"
                        >${ICONS.volume}<span>Լսել</span></button>`
                      : ''
                  }
                </div>
              </div>

              <div class="my-8 text-center">
                <p class="font-display text-3xl sm:text-5xl font-semibold text-stone-900 leading-snug">
                  ${escapeHtml(state.direction === 'es-hy' ? card.es : card.hy)}
                </p>

                <div class="translation-panel ${state.flashcardRevealed ? 'is-open' : ''}">
                  <div>
                    <div class="mt-7 pt-7 border-t border-orange-200">
                      <p class="text-2xl sm:text-3xl font-medium text-orange-800 leading-snug">
                        ${escapeHtml(state.direction === 'es-hy' ? card.hy : card.es)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div class="text-center text-sm text-stone-400">
                ${
                  state.flashcardRevealed
                    ? 'Սեղմեք՝ թաքցնելու համար'
                    : 'Սեղմեք քարտի վրա (կամ Space)՝ թարգմանությունը բացելու համար'
                }
              </div>
            </div>

            <!-- Flashcard Navigation -->
            <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                data-action="flashcard-prev"
                class="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-white border border-orange-200 rounded-lg text-stone-700 hover:border-orange-400 hover:text-orange-700 transition-colors cursor-pointer"
              >
                ${ICONS.arrowLeft}
                <span>Նախորդը</span>
              </button>

              <button
                type="button"
                data-action="flashcard-learned"
                data-key="${card.key}"
                class="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                  isLearned
                    ? 'border-orange-300 bg-orange-100 text-orange-900 hover:bg-orange-200/70'
                    : 'border-orange-200 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700'
                }"
              >
                ${ICONS.check}
                <span>${isLearned ? 'Սովորած է' : 'Սովորել եմ'}</span>
              </button>

              <button
                type="button"
                data-action="flashcard-next"
                class="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors cursor-pointer"
              >
                <span>Հաջորդը</span>
                ${ICONS.arrowRight}
              </button>
            </div>
          `
      }
    </main>
  `;
}

function renderFooter() {
  const totalDialogues = TOPICS.reduce((s, t) => s + t.dialogues.length, 0);
  const totalVocab = TOPICS.reduce((s, t) => s + getTopicVocabCount(t), 0);

  return `
    <footer class="mt-16 border-t border-orange-200/80 bg-white">
      <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-stone-500">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="font-semibold text-orange-700">Español · Հայերեն</span>
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">${totalDialogues} երկխոսություն</span>
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">${totalVocab} բառ և արտահայտություն</span>
        </div>
        <div>Սեղմեք իսպաներեն տեքստի վրա՝ հայերեն թարգմանությունը բացելու համար</div>
      </div>
    </footer>
  `;
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;

  // Preserve active search input focus & cursor position when typing
  const activeEl = document.activeElement;
  const activeSearchRole =
    activeEl && activeEl.getAttribute ? activeEl.getAttribute('data-role') : null;
  const selectionStart =
    activeEl && typeof activeEl.selectionStart === 'number'
      ? activeEl.selectionStart
      : null;

  let bodyHtml = '';
  if (state.view === 'dialogue') {
    bodyHtml = renderDialogueView();
  } else if (state.view === 'vocab') {
    bodyHtml = renderVocabView();
  } else if (state.view === 'saved') {
    bodyHtml = renderSavedView();
  } else if (state.view === 'flashcards') {
    bodyHtml = renderFlashcardsView();
  }

  root.innerHTML = `
    <div class="min-h-screen flex flex-col">
      ${renderTopBar()}
      <div class="flex-1">
        ${bodyHtml}
      </div>
      ${renderFooter()}
    </div>
  `;

  if (activeSearchRole) {
    const nextInput = root.querySelector(`[data-role="${activeSearchRole}"]`);
    if (nextInput) {
      nextInput.focus();
      if (selectionStart !== null) {
        try {
          nextInput.setSelectionRange(selectionStart, selectionStart);
        } catch {
          // Ignore for input types that do not support selectionRange
        }
      }
    }
  }
}

// ---------- Event Delegation ----------

function toggleRevealKey(key, triggerEl) {
  const isNowOpen = !state.revealedKeys.has(key);
  if (isNowOpen) {
    state.revealedKeys.add(key);
  } else {
    state.revealedKeys.delete(key);
  }

  // Update DOM in place for zero-jank smooth reveal
  if (triggerEl) {
    triggerEl.setAttribute('aria-expanded', isNowOpen ? 'true' : 'false');
    const panel = triggerEl.querySelector('.translation-panel');
    if (panel) {
      panel.classList.toggle('is-open', isNowOpen);
    }
    const chevron = triggerEl.querySelector('polyline[points="6 9 12 15 18 9"]');
    if (chevron && chevron.parentElement && chevron.parentElement.parentElement) {
      const iconWrap = chevron.parentElement.parentElement;
      iconWrap.classList.toggle('rotate-180', isNowOpen);
      iconWrap.classList.toggle('text-orange-600', isNowOpen);
    }
    if (triggerEl.classList.contains('dialogue-line')) {
      triggerEl.classList.toggle('bg-orange-50/55', isNowOpen);
      triggerEl.classList.toggle('hover:bg-orange-50/45', !isNowOpen);
    }
    if (key.endsWith('-title')) {
      const hintSpan = triggerEl.querySelector('[data-title-hint]');
      if (hintSpan) {
        hintSpan.textContent = isNowOpen ? 'Թաքցնել' : 'Թարգմանել';
      }
    }
  } else {
    render();
  }
}

function handleAction(actionEl, event) {
  const action = actionEl.getAttribute('data-action');
  if (!action) return;

  switch (action) {
    case 'go-home':
      selectTopic(state.topicId);
      break;

    case 'nav': {
      const target = actionEl.getAttribute('data-nav');
      if (target === 'hotel' || target === 'playa' || target === 'piso') {
        selectTopic(target);
      } else if (target === 'vocab') {
        stopSpeech();
        state.view = 'vocab';
        state.mobileDrawerOpen = false;
        render();
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (target === 'saved') {
        stopSpeech();
        state.view = 'saved';
        state.mobileDrawerOpen = false;
        render();
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      break;
    }

    case 'open-flashcards':
      openFlashcards(
        state.view === 'saved' && state.savedItems.length > 0 ? 'saved' : state.topicId
      );
      break;

    case 'open-flashcards-source': {
      const src = actionEl.getAttribute('data-source') || 'all';
      openFlashcards(src);
      break;
    }

    case 'toggle-drawer':
      state.mobileDrawerOpen = !state.mobileDrawerOpen;
      render();
      break;

    case 'close-drawer':
      state.mobileDrawerOpen = false;
      render();
      break;

    case 'section-filter':
      state.sectionFilter = actionEl.getAttribute('data-section') || 'all';
      render();
      break;

    case 'jump-dialogue': {
      const id = actionEl.getAttribute('data-dialogue-id');
      if (id) scrollToDialogue(id);
      break;
    }

    case 'jump-anchor': {
      const anchor = actionEl.getAttribute('data-anchor');
      if (anchor) scrollToAnchor(anchor);
      break;
    }

    case 'scroll-top':
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;

    case 'toggle-reveal': {
      const key = actionEl.getAttribute('data-key');
      if (key) toggleRevealKey(key, actionEl);
      break;
    }

    case 'set-direction': {
      const dir = actionEl.getAttribute('data-direction');
      if (dir === 'es-hy' || dir === 'hy-es') {
        state.direction = dir;
        saveJson(STORAGE_KEYS.direction, dir);
        state.revealedKeys.clear();
        state.flashcardRevealed = false;
        render();
      }
      break;
    }

    case 'set-role-focus': {
      const focus = actionEl.getAttribute('data-role-focus') || 'all';
      state.roleFocus = focus;
      render();
      break;
    }

    case 'toggle-all-page': {
      const topic = getCurrentTopic();
      const dialogues = getFilteredTopicDialogues(topic);
      const keys = [];
      for (const d of dialogues) {
        keys.push(`${d.id}-title`);
        d.lines.forEach((_, idx) => keys.push(`${d.id}-line-${idx}`));
      }
      const allOpen = keys.length > 0 && keys.every((k) => state.revealedKeys.has(k));
      keys.forEach((k) => {
        if (allOpen) state.revealedKeys.delete(k);
        else state.revealedKeys.add(k);
      });
      render();
      break;
    }

    case 'toggle-dialogue-all': {
      const id = actionEl.getAttribute('data-dialogue-id');
      const topic = getCurrentTopic();
      const dialogue = topic.dialogues.find((d) => d.id === id);
      if (!dialogue) break;
      const keys = [
        `${dialogue.id}-title`,
        ...dialogue.lines.map((_, idx) => `${dialogue.id}-line-${idx}`),
      ];
      const allOpen = keys.every((k) => state.revealedKeys.has(k));
      keys.forEach((k) => {
        if (allOpen) state.revealedKeys.delete(k);
        else state.revealedKeys.add(k);
      });
      render();
      break;
    }

    case 'toggle-all-vocab': {
      const query = state.vocabSearch.trim().toLowerCase();
      const targetTopics =
        state.vocabTopicFilter === 'all'
          ? TOPICS
          : [TOPIC_MAP[state.vocabTopicFilter] || TOPICS[0]];
      const keys = [];
      for (const topic of targetTopics) {
        for (const group of topic.vocabGroups) {
          group.items.forEach((item, idx) => {
            if (
              !query ||
              item.es.toLowerCase().includes(query) ||
              item.hy.toLowerCase().includes(query)
            ) {
              keys.push(`vocab-${group.id}-${idx}`);
            }
          });
        }
      }
      const allOpen = keys.length > 0 && keys.every((k) => state.revealedKeys.has(k));
      keys.forEach((k) => {
        if (allOpen) state.revealedKeys.delete(k);
        else state.revealedKeys.add(k);
      });
      render();
      break;
    }

    case 'toggle-all-saved': {
      const keys = state.savedItems.map((i) => `saved-${i.key}`);
      const allOpen = keys.length > 0 && keys.every((k) => state.revealedKeys.has(k));
      keys.forEach((k) => {
        if (allOpen) state.revealedKeys.delete(k);
        else state.revealedKeys.add(k);
      });
      render();
      break;
    }

    case 'speak-line': {
      if (event) event.stopPropagation();
      const text = actionEl.getAttribute('data-text');
      const key = actionEl.getAttribute('data-key');
      if (text) {
        stopSpeech();
        speakSpanish(text, key);
      }
      break;
    }

    case 'play-dialogue': {
      const id = actionEl.getAttribute('data-dialogue-id');
      if (id) playDialogueById(id);
      break;
    }

    case 'toggle-speed':
      state.speechRate = state.speechRate === 0.75 ? 0.95 : 0.75;
      render();
      break;

    case 'toggle-complete': {
      const id = actionEl.getAttribute('data-dialogue-id');
      if (id) {
        toggleCompletedDialogue(id);
        render();
      }
      break;
    }

    case 'toggle-save': {
      if (event) event.stopPropagation();
      const key = actionEl.getAttribute('data-key');
      const es = actionEl.getAttribute('data-es');
      const hy = actionEl.getAttribute('data-hy');
      const source = actionEl.getAttribute('data-source') || '';
      const speaker = actionEl.getAttribute('data-speaker') || '';
      if (key && es && hy) {
        toggleSavedItem({ key, es, hy, source, speaker });
        render();
      }
      break;
    }

    case 'vocab-topic-filter':
      state.vocabTopicFilter = actionEl.getAttribute('data-topic') || 'all';
      render();
      break;

    case 'flashcard-source': {
      const src = actionEl.getAttribute('data-source') || 'hotel';
      state.flashcardSource = src;
      buildFlashcardDeck(src, false);
      render();
      break;
    }

    case 'flashcard-shuffle':
      buildFlashcardDeck(state.flashcardSource, true);
      render();
      break;

    case 'flashcard-flip':
      state.flashcardRevealed = !state.flashcardRevealed;
      render();
      break;

    case 'flashcard-prev':
      if (state.flashcardDeck.length > 0) {
        state.flashcardIndex =
          (state.flashcardIndex - 1 + state.flashcardDeck.length) %
          state.flashcardDeck.length;
        state.flashcardRevealed = false;
        render();
      }
      break;

    case 'flashcard-next':
      if (state.flashcardDeck.length > 0) {
        state.flashcardIndex =
          (state.flashcardIndex + 1) % state.flashcardDeck.length;
        state.flashcardRevealed = false;
        render();
      }
      break;

    case 'flashcard-learned': {
      const key = actionEl.getAttribute('data-key');
      if (key) {
        if (state.learnedCards.has(key)) {
          state.learnedCards.delete(key);
        } else {
          state.learnedCards.add(key);
        }
        saveJson(STORAGE_KEYS.learnedCards, Array.from(state.learnedCards));
        render();
      }
      break;
    }

    default:
      break;
  }
}

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target.closest('[data-action]') : null;
  if (!target) return;
  handleAction(target, event);
});

document.addEventListener('keydown', (event) => {
  const tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : '';
  const isInput = tag === 'input' || tag === 'textarea';

  if (
    !isInput &&
    (event.key === 'Enter' || event.key === ' ') &&
    event.target instanceof Element
  ) {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl && actionEl.tagName.toLowerCase() !== 'button') {
      event.preventDefault();
      handleAction(actionEl, event);
      return;
    }
  }

  if (!isInput && state.view === 'flashcards' && state.flashcardDeck.length > 0) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      state.flashcardRevealed = !state.flashcardRevealed;
      render();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      state.flashcardIndex = (state.flashcardIndex + 1) % state.flashcardDeck.length;
      state.flashcardRevealed = false;
      render();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      state.flashcardIndex =
        (state.flashcardIndex - 1 + state.flashcardDeck.length) % state.flashcardDeck.length;
      state.flashcardRevealed = false;
      render();
    }
  }

  if (event.key === 'Escape' && state.mobileDrawerOpen) {
    state.mobileDrawerOpen = false;
    render();
  }
});

document.addEventListener('input', (event) => {
  if (!(event.target instanceof HTMLInputElement)) return;
  const role = event.target.getAttribute('data-role');
  if (role === 'sidebar-search') {
    state.sidebarSearch = event.target.value;
    render();
  } else if (role === 'vocab-search') {
    state.vocabSearch = event.target.value;
    render();
  }
});

if (speechSupported && typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
  window.speechSynthesis.onvoiceschanged = () => {
    getSpanishVoice();
  };
}

render();
