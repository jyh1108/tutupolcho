import { ASSETS } from './assets-data.js';
import {
  CLASSES, DUNGEONS, INITIAL_EQUIPMENT, INITIAL_INVENTORY, INITIAL_STASH, PARTY_BOT_NAMES
} from './game-data.js';
import { sfx } from './audio.js';
import {
  renderSubTab, openDungeonModal, openSettingsModal, openMailModal, closeModal, escapeHtml
} from './ui-panels.js';

const STORAGE_KEY = 'dnd_arcade_lobby_v1';

const state = {
  nickname: '',
  classId: null,
  level: 12,
  gold: 2450,
  gem: 320,
  dungeonId: 'goblin',
  activeTab: 'lobby',
  rankFilter: 'score',
  mailClaimed: false,
  party: [false, false, false],
  equipment: structuredClone(INITIAL_EQUIPMENT),
  inventory: structuredClone(INITIAL_INVENTORY),
  stash: structuredClone(INITIAL_STASH),
  isSearching: false,
  searchSeconds: 0,
  searchTimerId: null,
  fromLobbySwitch: false,
  selectedCreateClass: 'fighter'
};

const TAB_TITLES = {
  lobby: '로비',
  class: '클래스',
  stash: '보관함',
  shop: '상점',
  ranking: '랭킹'
};

const SEARCH_HINTS = [
  '던전 탐색 중...',
  '모험가 매칭 중...',
  '던전 입장 대기 중...',
  '파티 인원 확인 중...'
];

// ===== INIT =====
function init() {
  // Apply base64 backgrounds from assets-data.js
  const bgUri = `url("${ASSETS.bg.tavern}")`;
  document.getElementById('login-bg').style.backgroundImage = bgUri;
  document.getElementById('loading-bg').style.backgroundImage = bgUri;
  document.getElementById('create-bg').style.backgroundImage = bgUri;
  document.getElementById('tavern-bg-img').src = ASSETS.bg.tavern;

  // Restore saved nickname convenience
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && saved.nickname) {
      document.getElementById('input-nick').value = saved.nickname;
    }
  } catch (_) {}

  bindEntryEvents();
  bindLobbyEvents();
  addChatLine('시스템', '선술집 로비에 입장했습니다. 가상 테스트 모드입니다.', true);
}

// ===== SCREEN TRANSITIONS =====
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(sc => sc.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showToast(msg) {
  const wrap = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

// ===== 1. VIRTUAL LOGIN =====
function bindEntryEvents() {
  document.getElementById('btn-ignore-portrait').addEventListener('click', () => {
    document.body.classList.add('ignore-portrait');
  });

  const pwInput = document.getElementById('input-pw');
  const pwToggle = document.getElementById('btn-toggle-pw');
  pwToggle.addEventListener('click', () => {
    const isText = pwInput.type === 'text';
    pwInput.type = isText ? 'password' : 'text';
    pwToggle.textContent = isText ? '보기' : '숨김';
  });

  document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nick = document.getElementById('input-nick').value.trim();
    const pw = pwInput.value.trim();
    const errEl = document.getElementById('login-error');

    if (nick.length < 2) {
      errEl.textContent = '닉네임은 2자 이상 입력해 주세요.';
      sfx.cancel();
      return;
    }
    if (pw.length < 4) {
      errEl.textContent = '비밀번호는 4자 이상 입력해 주세요.';
      sfx.cancel();
      return;
    }

    errEl.textContent = '';
    sfx.confirm();

    // Check if returning virtual user with saved class
    let savedClass = null;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && saved.nickname === nick && saved.classId) {
        savedClass = saved.classId;
      }
    } catch (_) {}

    state.nickname = nick;
    state.classId = savedClass;

    runArcadeLoading(() => {
      if (!state.classId) {
        openCharacterCreate(false);
      } else {
        enterLobby();
      }
    });
  });

  // Character creation buttons
  document.getElementById('btn-create-back').addEventListener('click', () => {
    sfx.click();
    showScreen('screen-lobby');
  });

  document.getElementById('btn-create-confirm').addEventListener('click', () => {
    sfx.confirm();
    state.classId = state.selectedCreateClass;
    persistProfile();
    const cls = CLASSES.find(c => c.id === state.classId);
    enterLobby();
    showToast(`${cls.name} 캐릭터가 적용되었습니다.`);
  });
}

// ===== 2. ARCADE LOADING =====
function runArcadeLoading(onDone) {
  showScreen('screen-loading');
  const bar = document.getElementById('loading-bar-fill');
  const pctEl = document.getElementById('loading-pct');
  const statusEl = document.getElementById('loading-status');
  const steps = [
    { pct: 18, text: '가상 계정 세션 연결 중...' },
    { pct: 46, text: '던전 선술집 리소스 불러오는 중...' },
    { pct: 78, text: '캐릭터 및 UI 레이아웃 동기화 중...' },
    { pct: 100, text: '입장 준비 완료!' }
  ];

  bar.style.width = '0%';
  pctEl.textContent = '0%';
  statusEl.textContent = '접속 준비 중...';

  let idx = 0;
  const tick = setInterval(() => {
    const step = steps[idx];
    bar.style.width = `${step.pct}%`;
    pctEl.textContent = `${step.pct}%`;
    statusEl.textContent = step.text;
    idx++;
    if (idx >= steps.length) {
      clearInterval(tick);
      setTimeout(onDone, 260);
    }
  }, 260);
}

// ===== 3. CHARACTER CREATION / SWITCH =====
function openCharacterCreate(fromLobby) {
  state.fromLobbySwitch = fromLobby;
  state.selectedCreateClass = state.classId || 'fighter';

  document.getElementById('create-heading').textContent = fromLobby ? '캐릭터 교체' : '캐릭터 생성';
  document.getElementById('btn-create-confirm').textContent = fromLobby ? '이 캐릭터로 교체' : '이 캐릭터로 시작';
  document.getElementById('btn-create-back').classList.toggle('hidden', !fromLobby);

  renderCreateScreen();
  showScreen('screen-create');
}

function renderCreateScreen() {
  const listEl = document.getElementById('create-class-list');
  listEl.innerHTML = CLASSES.map(c => `
    <button type="button" class="class-option ${c.id === state.selectedCreateClass ? 'selected' : ''}" data-cid="${c.id}">
      <div class="class-opt-thumb">
        <img src="${ASSETS.classes[c.id]}" alt="${c.name}">
      </div>
      <div class="class-opt-meta">
        <strong>${c.name}</strong>
        <span>${c.role}</span>
      </div>
    </button>
  `).join('');

  listEl.querySelectorAll('.class-option').forEach(btn => {
    btn.addEventListener('click', () => {
      sfx.click();
      state.selectedCreateClass = btn.dataset.cid;
      renderCreateScreen();
    });
  });

  const active = CLASSES.find(c => c.id === state.selectedCreateClass) || CLASSES[0];
  document.getElementById('create-char-img').src = ASSETS.classes[active.id];
  document.getElementById('create-role-chip').textContent = active.role;
  document.getElementById('create-class-name').textContent = active.name;
  document.getElementById('create-class-desc').textContent = active.desc;

  const statList = document.getElementById('create-stat-list');
  const rows = [
    ['체력', active.stats.hp],
    ['공격', active.stats.atk],
    ['민첩', active.stats.agi],
    ['마법', active.stats.mag]
  ];
  statList.innerHTML = rows.map(([lbl, v]) => `
    <div class="stat-row">
      <span class="stat-label">${lbl}</span>
      <div class="stat-track"><div class="stat-fill" style="width:${v}%;background:${active.accent};"></div></div>
      <span class="stat-val">${v}</span>
    </div>
  `).join('');
}

// ===== 4. MAIN LOBBY =====
function enterLobby() {
  state.activeTab = 'lobby';
  updateLobbyUI();
  updateNavTabs();
  renderSubTab('lobby', state, panelActions);
  showScreen('screen-lobby');
}

function updateLobbyUI() {
  const cls = CLASSES.find(c => c.id === state.classId) || CLASSES[0];
  const dungeon = DUNGEONS.find(d => d.id === state.dungeonId) || DUNGEONS[0];

  // Top-left profile & center character
  document.getElementById('hud-profile-img').src = ASSETS.classes[cls.id];
  document.getElementById('hud-lvl-class').textContent = `LV.${state.level} ${cls.name}`;
  document.getElementById('hud-nick').textContent = state.nickname;
  document.getElementById('lobby-char-sprite').src = ASSETS.classes[cls.id];
  document.getElementById('stage-cls-name').textContent = cls.name;
  document.getElementById('stage-nick').textContent = state.nickname;
  document.getElementById('stage-cls-dot').style.background = cls.accent;

  // Currencies & mail dot
  document.getElementById('hud-gold').textContent = state.gold.toLocaleString();
  document.getElementById('hud-gem').textContent = state.gem.toLocaleString();
  document.getElementById('mail-dot').classList.toggle('hidden', state.mailClaimed);

  // Right matchmaking card
  document.getElementById('match-dungeon-thumb').src = ASSETS.dungeons[dungeon.id];
  document.getElementById('match-dungeon-name').textContent = dungeon.name;
  document.getElementById('match-dungeon-mode').textContent = dungeon.mode;
  const diffTag = document.getElementById('match-diff-tag');
  diffTag.textContent = dungeon.difficulty;
  diffTag.style.color = dungeon.diffColor;
  diffTag.style.borderColor = dungeon.diffColor;

  updateMatchmakingUI();
  updatePartyUI();
}

function updateMatchmakingUI() {
  const card = document.getElementById('match-card');
  const ribbon = document.getElementById('match-ribbon-text');
  const statusText = document.getElementById('search-status-text');
  const timerBig = document.getElementById('search-timer-big');
  const actionBtn = document.getElementById('btn-match-action');
  const btnMain = document.getElementById('match-btn-main');
  const btnSub = document.getElementById('match-btn-sub');
  const dungeon = DUNGEONS.find(d => d.id === state.dungeonId) || DUNGEONS[0];

  const timeStr = formatElapsed(state.searchSeconds);

  if (state.isSearching) {
    card.classList.add('searching');
    ribbon.textContent = '던전 탐색 중';
    const hint = SEARCH_HINTS[Math.floor(state.searchSeconds / 4) % SEARCH_HINTS.length];
    statusText.textContent = `${dungeon.name} · ${hint}`;
    timerBig.textContent = timeStr;
    actionBtn.classList.remove('btn-gold');
    actionBtn.classList.add('btn-danger');
    btnMain.textContent = '탐색 취소';
    btnSub.textContent = '클릭하여 매칭 중단';
  } else {
    card.classList.remove('searching');
    ribbon.textContent = '던전 선택';
    actionBtn.classList.remove('btn-danger');
    actionBtn.classList.add('btn-gold');
    btnMain.textContent = '매치 메이킹';
    btnSub.textContent = '+00:00';
  }
}

function startSearch() {
  if (state.isSearching) return;
  state.isSearching = true;
  state.searchSeconds = 0;
  sfx.searchStart();

  const dungeon = DUNGEONS.find(d => d.id === state.dungeonId) || DUNGEONS[0];
  showToast(`[${dungeon.name}] 탐색을 시작합니다.`);
  addChatLine('매칭', `${dungeon.name} 탐색을 시작했습니다.`, true);
  updateMatchmakingUI();

  state.searchTimerId = setInterval(() => {
    state.searchSeconds += 1;
    updateMatchmakingUI();
  }, 1000);
}

function cancelSearch(silent = false) {
  if (!state.isSearching) return;
  clearInterval(state.searchTimerId);
  state.searchTimerId = null;
  state.isSearching = false;
  state.searchSeconds = 0;
  updateMatchmakingUI();
  if (!silent) {
    sfx.cancel();
    showToast('던전 탐색이 취소되었습니다.');
    addChatLine('매칭', '던전 탐색을 취소했습니다.', true);
  }
}

function updatePartyUI() {
  const joinedCount = state.party.filter(Boolean).length;
  document.getElementById('party-count-text').textContent = `${1 + joinedCount} / 4`;

  document.querySelectorAll('.party-slot-btn').forEach(btn => {
    const idx = Number(btn.dataset.slot);
    if (state.party[idx]) {
      btn.classList.add('joined');
      btn.innerHTML = `<span class="member-dot"></span><span>${PARTY_BOT_NAMES[idx]}</span>`;
    } else {
      btn.classList.remove('joined');
      btn.textContent = '+';
    }
  });

  // Sync right tavern chair visual with slot 0
  const chair = document.getElementById('party-chair-slot');
  const chairLabel = document.getElementById('chair-slot-label');
  const plusPath = document.getElementById('chair-plus-icon');
  if (state.party[0]) {
    chair.classList.add('filled');
    chairLabel.textContent = `${PARTY_BOT_NAMES[0]} 합류됨`;
    plusPath.setAttribute('stroke', '#22c55e');
  } else {
    chair.classList.remove('filled');
    chairLabel.textContent = '파티 초대 +';
    plusPath.setAttribute('stroke', '#f5b82e');
  }
}

function togglePartySlot(idx) {
  state.party[idx] = !state.party[idx];
  if (state.party[idx]) {
    sfx.confirm();
    showToast(`가상 파티원 '${PARTY_BOT_NAMES[idx]}' 합류`);
  } else {
    sfx.click();
    showToast(`파티원 '${PARTY_BOT_NAMES[idx]}' 해제`);
  }
  updatePartyUI();
}

function updateNavTabs() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === state.activeTab);
  });
  document.getElementById('top-center-title').textContent = TAB_TITLES[state.activeTab] || '로비';
  document.getElementById('lobby-main-controls').classList.toggle('hidden', state.activeTab !== 'lobby');
}

const panelActions = {
  openCharSwitch() {
    if (state.isSearching) {
      cancelSearch(true);
      showToast('캐릭터 교체를 위해 탐색을 중단했습니다.');
    }
    openCharacterCreate(true);
  },
  selectDungeon(dungeonId, startImmediately) {
    if (state.isSearching && state.dungeonId !== dungeonId) {
      cancelSearch(true);
    }
    state.dungeonId = dungeonId;
    // Switch back to lobby tab so user sees matchmaking card
    if (state.activeTab !== 'lobby') {
      state.activeTab = 'lobby';
      updateNavTabs();
      renderSubTab('lobby', state, panelActions);
    }
    updateLobbyUI();
    if (startImmediately) {
      startSearch();
    } else {
      const d = DUNGEONS.find(x => x.id === dungeonId);
      showToast(`던전이 '${d.name}'(으)로 변경되었습니다.`);
    }
  },
  buyShopItem(item) {
    if (state.gold < item.price) {
      sfx.cancel();
      showToast('골드가 부족합니다.');
      return;
    }
    sfx.coin();
    state.gold -= item.price;
    const existing = state.stash.find(s => s.name === item.name);
    if (existing) {
      existing.qty += 1;
    } else {
      state.stash.push({
        id: 'buy_' + Date.now(),
        name: item.name,
        qty: 1,
        grade: item.grade,
        stat: item.stat,
        glyph: item.glyph,
        color: item.color
      });
    }
    updateLobbyUI();
    renderSubTab('shop', state, panelActions);
    showToast(`'${item.name}' 구매 완료 (보관함 지급)`);
  },
  claimMail() {
    sfx.coin();
    state.mailClaimed = true;
    state.gold += 500;
    updateLobbyUI();
    showToast('우편 보상 +500 골드를 수령했습니다.');
  },
  logout() {
    cancelSearch(true);
    document.getElementById('chat-drawer').classList.add('hidden');
    showScreen('screen-login');
    showToast('가상 로그아웃되었습니다.');
  }
};

function bindLobbyEvents() {
  // Prominent Character Switch button
  document.getElementById('btn-switch-char').addEventListener('click', () => {
    sfx.click();
    panelActions.openCharSwitch();
  });

  // Left "던전 입장" button -> opens Dungeon Selection Modal
  document.getElementById('btn-dungeon-enter').addEventListener('click', () => {
    sfx.click();
    openDungeonModal(state, panelActions);
  });

  // Right dungeon preview click -> also opens Dungeon Selection Modal
  document.getElementById('match-dungeon-preview').addEventListener('click', () => {
    sfx.click();
    openDungeonModal(state, panelActions);
  });

  // Right Matchmaking Start / Cancel button
  document.getElementById('btn-match-action').addEventListener('click', () => {
    if (state.isSearching) {
      cancelSearch(false);
    } else {
      startSearch();
    }
  });

  // Party slots & chair silhouette
  document.querySelectorAll('.party-slot-btn').forEach(btn => {
    btn.addEventListener('click', () => togglePartySlot(Number(btn.dataset.slot)));
  });
  document.getElementById('party-chair-slot').addEventListener('click', () => togglePartySlot(0));

  // Bottom Navigation Tabs
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const next = tab.dataset.tab;
      if (next === state.activeTab) return;
      sfx.tab();
      state.activeTab = next;
      updateNavTabs();
      renderSubTab(next, state, panelActions);
    });
  });

  // Top-right Mail & Settings & Bottom-right Menu
  document.getElementById('btn-mail').addEventListener('click', () => {
    sfx.click();
    openMailModal(state, panelActions);
  });
  document.getElementById('btn-settings').addEventListener('click', () => {
    sfx.click();
    openSettingsModal(state, panelActions);
  });
  document.getElementById('btn-menu-toggle').addEventListener('click', () => {
    sfx.click();
    openSettingsModal(state, panelActions);
  });

  // Modal backdrop click outside closes modal
  document.getElementById('modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') {
      sfx.click();
      closeModal();
    }
  });

  // Mini Chat Drawer
  const chatDrawer = document.getElementById('chat-drawer');
  document.getElementById('btn-chat-toggle').addEventListener('click', () => {
    sfx.click();
    chatDrawer.classList.toggle('hidden');
  });
  document.getElementById('btn-chat-close').addEventListener('click', () => {
    sfx.click();
    chatDrawer.classList.add('hidden');
  });
  document.getElementById('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const txt = input.value.trim();
    if (!txt) return;
    sfx.click();
    addChatLine(state.nickname || '모험가', txt, false);
    input.value = '';
  });
}

function addChatLine(sender, text, isSystem) {
  const box = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = `chat-line ${isSystem ? 'sys' : ''}`;
  div.innerHTML = isSystem
    ? `[${escapeHtml(sender)}] ${escapeHtml(text)}`
    : `<span class="nick">${escapeHtml(sender)}</span>${escapeHtml(text)}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function persistProfile() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      nickname: state.nickname,
      classId: state.classId
    }));
  } catch (_) {}
}

function formatElapsed(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `+${m}:${s}`;
}

init();
