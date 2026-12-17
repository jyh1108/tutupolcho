window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.App = (function () {
  const STORAGE_KEY = 'dnd_arcade_lobby_v1';
  const MATCH_TARGET_SECONDS = 2; // 2초 탐색(취소 가능) 후 polcho 던전 진입

  let state = null;
  let storageGoldSnapshot = 0;

  const TAB_TITLES = {
    lobby: '로비',
    class: '클래스',
    stash: '보관함',
    shop: '상점',
    ranking: '랭킹'
  };

  function getDeps() {
    return {
      ASSETS: window.Abyss.Lobby.Assets,
      DATA: window.Abyss.Lobby.Data,
      sfx: window.Abyss.Lobby.Sfx,
      Panels: window.Abyss.Lobby.Panels
    };
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function init() {
    const { ASSETS, DATA } = getDeps();

    state = {
      nickname: '',
      classId: null,
      level: 1,
      gold: 2450,
      gem: 320,
      totalKills: 0,
      totalEscapes: 0,
      dungeonId: 'goblin',
      activeTab: 'lobby',
      rankFilter: 'score',
      mailClaimed: false,
      party: [false, false, false],
      equipment: cloneData(DATA.INITIAL_EQUIPMENT),
      inventory: cloneData(DATA.INITIAL_INVENTORY),
      stash: cloneData(DATA.INITIAL_STASH),
      isSearching: false,
      searchSeconds: 0,
      searchTimerId: null,
      matchEnterTimeoutId: null,
      fromLobbySwitch: false,
      selectedCreateClass: 'fighter'
    };

    // Sync initial level from polcho storage if present
    const polchoSave = window.Abyss.Systems.Storage.get();
    if (polchoSave) {
      state.level = polchoSave.level || 1;
    }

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

    document.body.classList.add('in-lobby');
    document.body.classList.remove('in-dungeon');

    bindEntryEvents();
    bindLobbyEvents();
    addChatLine('시스템', '선술집에 입장했습니다. 던전을 선택하고 매치 메이킹을 누르면 6×6 던전이 시작됩니다.', true);
  }

  function showScreen(id) {
    document.querySelectorAll('#dnd-lobby-app .screen').forEach(sc => sc.classList.remove('active'));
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
    const { DATA, sfx } = getDeps();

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
          syncClassToPolcho(state.classId);
          enterLobby();
        }
      });
    });

    document.getElementById('btn-create-back').addEventListener('click', () => {
      sfx.click();
      showScreen('screen-lobby');
    });

    document.getElementById('btn-create-confirm').addEventListener('click', () => {
      sfx.confirm();
      state.classId = state.selectedCreateClass;
      syncClassToPolcho(state.classId);
      persistProfile();
      const cls = DATA.CLASSES.find(c => c.id === state.classId);
      enterLobby();
      showToast(`${cls.name} 캐릭터가 적용되었습니다.`);
    });
  }

  function syncClassToPolcho(lobbyClassId) {
    const { DATA } = getDeps();
    const cls = DATA.CLASSES.find(c => c.id === lobbyClassId) || DATA.CLASSES[0];
    if (window.Abyss && window.Abyss.Systems && window.Abyss.Systems.Storage) {
      window.Abyss.Systems.Storage.selectClass(cls.polchoClassId);
    }
  }

  // ===== 2. ARCADE LOADING =====
  function runArcadeLoading(onDone, customSteps) {
    showScreen('screen-loading');
    const bar = document.getElementById('loading-bar-fill');
    const pctEl = document.getElementById('loading-pct');
    const statusEl = document.getElementById('loading-status');
    const steps = customSteps || [
      { pct: 22, text: '가상 계정 세션 연결 중...' },
      { pct: 54, text: '던전 선술집 리소스 불러오는 중...' },
      { pct: 84, text: '캐릭터 및 UI 레이아웃 동기화 중...' },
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
        setTimeout(onDone, 220);
      }
    }, 220);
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
    const { ASSETS, DATA, sfx } = getDeps();
    const listEl = document.getElementById('create-class-list');
    listEl.innerHTML = DATA.CLASSES.map(c => `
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

    const active = DATA.CLASSES.find(c => c.id === state.selectedCreateClass) || DATA.CLASSES[0];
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
    const { Panels } = getDeps();
    state.activeTab = 'lobby';
    document.body.classList.add('in-lobby');
    document.body.classList.remove('in-dungeon');
    updateLobbyUI();
    updateNavTabs();
    Panels.renderSubTab('lobby', state, panelActions);
    showScreen('screen-lobby');
  }

  function updateLobbyUI() {
    const { ASSETS, DATA } = getDeps();
    const cls = DATA.CLASSES.find(c => c.id === state.classId) || DATA.CLASSES[0];
    const dungeon = DATA.DUNGEONS.find(d => d.id === state.dungeonId) || DATA.DUNGEONS[0];

    document.getElementById('hud-profile-img').src = ASSETS.classes[cls.id];
    document.getElementById('hud-lvl-class').textContent = `LV.${state.level} ${cls.name}`;
    document.getElementById('hud-nick').textContent = state.nickname || '모험가';
    document.getElementById('lobby-char-sprite').src = ASSETS.classes[cls.id];
    document.getElementById('stage-cls-name').textContent = cls.name;
    document.getElementById('stage-nick').textContent = state.nickname || '모험가';
    document.getElementById('stage-cls-dot').style.background = cls.accent;

    document.getElementById('hud-gold').textContent = state.gold.toLocaleString();
    document.getElementById('hud-gem').textContent = state.gem.toLocaleString();
    document.getElementById('mail-dot').classList.toggle('hidden', state.mailClaimed);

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

  function updateMatchmakingUI(matchFound = false) {
    const { DATA } = getDeps();
    const card = document.getElementById('match-card');
    const ribbon = document.getElementById('match-ribbon-text');
    const statusText = document.getElementById('search-status-text');
    const timerBig = document.getElementById('search-timer-big');
    const actionBtn = document.getElementById('btn-match-action');
    const btnMain = document.getElementById('match-btn-main');
    const btnSub = document.getElementById('match-btn-sub');
    const dungeon = DATA.DUNGEONS.find(d => d.id === state.dungeonId) || DATA.DUNGEONS[0];

    const timeStr = formatElapsed(state.searchSeconds);

    if (state.isSearching) {
      card.classList.add('searching');
      ribbon.textContent = matchFound ? '매칭 완료!' : '던전 탐색 중';
      statusText.textContent = matchFound
        ? `${dungeon.name} 입장 중...`
        : `${dungeon.name} · 모험가 탐색 중...`;
      timerBig.textContent = timeStr;
      actionBtn.classList.remove('btn-gold');
      actionBtn.classList.add('btn-danger');
      btnMain.textContent = matchFound ? '입장 준비 중' : '탐색 취소';
      btnSub.textContent = matchFound ? '잠시 후 던전 시작' : '클릭하여 매칭 중단';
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
    const { DATA, sfx } = getDeps();
    if (state.isSearching) return;
    state.isSearching = true;
    state.searchSeconds = 0;
    sfx.searchStart();

    const dungeon = DATA.DUNGEONS.find(d => d.id === state.dungeonId) || DATA.DUNGEONS[0];
    showToast(`[${dungeon.name}] 던전 매칭을 시작합니다.`);
    addChatLine('매칭', `${dungeon.name} 탐색을 시작했습니다.`, true);
    updateMatchmakingUI(false);

    state.searchTimerId = setInterval(() => {
      state.searchSeconds += 1;
      if (state.searchSeconds >= MATCH_TARGET_SECONDS) {
        clearInterval(state.searchTimerId);
        state.searchTimerId = null;
        sfx.matchFound();
        updateMatchmakingUI(true);
        state.matchEnterTimeoutId = setTimeout(() => {
          state.matchEnterTimeoutId = null;
          launchPolchoDungeon(dungeon);
        }, 550);
      } else {
        updateMatchmakingUI(false);
      }
    }, 1000);
  }

  function cancelSearch(silent = false) {
    const { sfx } = getDeps();
    if (!state.isSearching) return;
    if (state.searchTimerId) {
      clearInterval(state.searchTimerId);
      state.searchTimerId = null;
    }
    if (state.matchEnterTimeoutId) {
      clearTimeout(state.matchEnterTimeoutId);
      state.matchEnterTimeoutId = null;
    }
    state.isSearching = false;
    state.searchSeconds = 0;
    updateMatchmakingUI(false);
    if (!silent) {
      sfx.cancel();
      showToast('던전 탐색이 취소되었습니다.');
      addChatLine('매칭', '던전 탐색을 취소했습니다.', true);
    }
  }

  // ===== LAUNCH POLCHO DUNGEON =====
  function launchPolchoDungeon(dungeon) {
    cancelSearch(true);
    document.getElementById('chat-drawer').classList.add('hidden');
    getDeps().Panels.closeModal();

    // Ensure class & audio settings are synced into polcho before entering
    syncClassToPolcho(state.classId || 'fighter');
    const polchoSave = window.Abyss.Systems.Storage.get();
    if (polchoSave) {
      storageGoldSnapshot = polchoSave.gold || 0;
      polchoSave.selectedStageIndex = dungeon.stageIndex || 0;
      window.Abyss.Systems.Storage.save();
    }
    if (window.Abyss.Systems.Audio) {
      window.Abyss.Systems.Audio.init();
      window.Abyss.Systems.Audio.setEnabled(getDeps().sfx.enabled);
    }

    document.body.classList.remove('in-lobby');
    document.body.classList.add('in-dungeon');

    // Recalculate polcho viewport dimensions now that #app-shell is visible
    window.Abyss.Engine.updateViewportLayout();
    window.Abyss.Engine.startStage(dungeon.stageIndex || 0);
  }

  // ===== RETURN FROM POLCHO DUNGEON =====
  function returnFromDungeon(summary) {
    const polchoSave = window.Abyss.Systems.Storage.get();
    let goldDelta = 0;
    if (polchoSave) {
      state.level = polchoSave.level || state.level;
      goldDelta = Math.max(0, (polchoSave.gold || 0) - storageGoldSnapshot);
    }

    const earnedGold = Math.max(goldDelta, (summary && summary.goldEarned) || 0);
    if (earnedGold > 0) {
      state.gold += earnedGold;
    }

    const lootList = (summary && Array.isArray(summary.loot)) ? summary.loot : [];
    lootList.forEach(item => {
      if (!item || item.isSkillBook) return;
      const gradeMap = {
        common: 'common', rare: 'rare', epic: 'epic', legendary: 'legendary', mythic: 'mythic'
      };
      const glyphMap = {
        weapon: 'WPN', armor: 'ARM', ring: 'RNG', relic: 'RLC'
      };
      const colorMap = {
        common: '#cbd5e1', rare: '#38bdf8', epic: '#a855f7', legendary: '#f5b82e', mythic: '#ff4769'
      };
      const entry = {
        id: 'loot_' + (item.uid || Date.now() + Math.random()),
        name: item.name,
        qty: 1,
        grade: gradeMap[item.rarity] || 'common',
        stat: `공+${item.atk || 0} · 체+${item.hp || 0} · 방+${item.def || 0}`,
        glyph: glyphMap[item.slot] || 'ITM',
        color: colorMap[item.rarity] || '#f1f5f9'
      };
      if (state.inventory.length < 12) {
        state.inventory.unshift(entry);
      } else {
        state.stash.unshift(entry);
      }
    });

    if (summary) {
      state.totalKills += (summary.kills || 0);
      if (summary.reason === 'escape' || summary.reason === 'victory') {
        state.totalEscapes += 1;
      }
    }

    enterLobby();

    if (summary) {
      const reason = summary.reason;
      if (reason === 'victory') {
        showToast(`던전 클리어 & 탈출 성공! (+${earnedGold.toLocaleString()}G, 전리품 ${lootList.length}개)`);
        addChatLine('귀환', `보스를 처치하고 탈출했습니다! (+${earnedGold}G · 처치 ${summary.kills || 0})`, true);
      } else if (reason === 'escape') {
        showToast(`던전 탈출 완료! (+${earnedGold.toLocaleString()}G, 전리품 ${lootList.length}개)`);
        addChatLine('귀환', `던전에서 무사히 탈출했습니다. (+${earnedGold}G · 처치 ${summary.kills || 0})`, true);
      } else if (reason === 'defeat') {
        showToast(`전투 불능으로 선술집에 복귀했습니다. (획득 골드 +${earnedGold.toLocaleString()}G)`);
        addChatLine('귀환', `던전에서 쓰러져 선술집으로 복귀했습니다.`, true);
      } else {
        showToast('선술집 로비로 돌아왔습니다.');
      }
    }
  }

  function syncFromPolcho() {
    if (!state) return;
    const polchoSave = window.Abyss.Systems.Storage.get();
    if (polchoSave) {
      state.level = polchoSave.level || state.level;
    }
    if (document.body.classList.contains('in-lobby')) {
      updateLobbyUI();
    }
  }

  function updatePartyUI() {
    const { DATA } = getDeps();
    const joinedCount = state.party.filter(Boolean).length;
    document.getElementById('party-count-text').textContent = `${1 + joinedCount} / 4`;

    document.querySelectorAll('.party-slot-btn').forEach(btn => {
      const idx = Number(btn.dataset.slot);
      if (state.party[idx]) {
        btn.classList.add('joined');
        btn.innerHTML = `<span class="member-dot"></span><span>${DATA.PARTY_BOT_NAMES[idx]}</span>`;
      } else {
        btn.classList.remove('joined');
        btn.textContent = '+';
      }
    });

    const chair = document.getElementById('party-chair-slot');
    const chairLabel = document.getElementById('chair-slot-label');
    const plusPath = document.getElementById('chair-plus-icon');
    if (state.party[0]) {
      chair.classList.add('filled');
      chairLabel.textContent = `${DATA.PARTY_BOT_NAMES[0]} 합류됨`;
      plusPath.setAttribute('stroke', '#22c55e');
    } else {
      chair.classList.remove('filled');
      chairLabel.textContent = '파티 초대 +';
      plusPath.setAttribute('stroke', '#f5b82e');
    }
  }

  function togglePartySlot(idx) {
    const { DATA, sfx } = getDeps();
    state.party[idx] = !state.party[idx];
    if (state.party[idx]) {
      sfx.confirm();
      showToast(`가상 파티원 '${DATA.PARTY_BOT_NAMES[idx]}' 합류`);
    } else {
      sfx.click();
      showToast(`파티원 '${DATA.PARTY_BOT_NAMES[idx]}' 해제`);
    }
    updatePartyUI();
  }

  function updateNavTabs() {
    document.querySelectorAll('#dnd-lobby-app .nav-tab').forEach(tab => {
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
      const { DATA, Panels } = getDeps();
      if (state.isSearching && state.dungeonId !== dungeonId) {
        cancelSearch(true);
      }
      state.dungeonId = dungeonId;
      if (state.activeTab !== 'lobby') {
        state.activeTab = 'lobby';
        updateNavTabs();
        Panels.renderSubTab('lobby', state, panelActions);
      }
      updateLobbyUI();
      if (startImmediately) {
        startSearch();
      } else {
        const d = DATA.DUNGEONS.find(x => x.id === dungeonId);
        showToast(`던전이 '${d.name}'(으)로 변경되었습니다.`);
      }
    },
    buyShopItem(item) {
      const { sfx, Panels } = getDeps();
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
      Panels.renderSubTab('shop', state, panelActions);
      showToast(`'${item.name}' 구매 완료 (보관함 지급)`);
    },
    claimMail() {
      const { sfx } = getDeps();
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
    const { sfx, Panels } = getDeps();

    document.getElementById('btn-switch-char').addEventListener('click', () => {
      sfx.click();
      panelActions.openCharSwitch();
    });

    document.getElementById('btn-dungeon-enter').addEventListener('click', () => {
      sfx.click();
      Panels.openDungeonModal(state, panelActions);
    });

    document.getElementById('match-dungeon-preview').addEventListener('click', () => {
      sfx.click();
      Panels.openDungeonModal(state, panelActions);
    });

    document.getElementById('btn-match-action').addEventListener('click', () => {
      if (state.isSearching) {
        cancelSearch(false);
      } else {
        startSearch();
      }
    });

    document.querySelectorAll('.party-slot-btn').forEach(btn => {
      btn.addEventListener('click', () => togglePartySlot(Number(btn.dataset.slot)));
    });
    document.getElementById('party-chair-slot').addEventListener('click', () => togglePartySlot(0));

    document.querySelectorAll('#dnd-lobby-app .nav-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const next = tab.dataset.tab;
        if (next === state.activeTab) return;
        sfx.tab();
        state.activeTab = next;
        updateNavTabs();
        Panels.renderSubTab(next, state, panelActions);
      });
    });

    document.getElementById('btn-mail').addEventListener('click', () => {
      sfx.click();
      Panels.openMailModal(state, panelActions);
    });
    document.getElementById('btn-settings').addEventListener('click', () => {
      sfx.click();
      Panels.openSettingsModal(state, panelActions);
    });
    document.getElementById('btn-menu-toggle').addEventListener('click', () => {
      sfx.click();
      Panels.openSettingsModal(state, panelActions);
    });

    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') {
        sfx.click();
        Panels.closeModal();
      }
    });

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
    const { Panels } = getDeps();
    const box = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = `chat-line ${isSystem ? 'sys' : ''}`;
    div.innerHTML = isSystem
      ? `[${Panels.escapeHtml(sender)}] ${Panels.escapeHtml(text)}`
      : `<span class="nick">${Panels.escapeHtml(sender)}</span>${Panels.escapeHtml(text)}`;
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

  function getProfile() {
    if (!state) return { nickname: '', classId: 'fighter' };
    return { nickname: state.nickname, classId: state.classId };
  }

  return {
    init,
    enterLobby,
    returnFromDungeon,
    syncFromPolcho,
    getProfile
  };
})();
