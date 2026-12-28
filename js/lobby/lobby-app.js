window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.App = (function () {
  const STORAGE_KEY = 'dnd_arcade_lobby_v1';
  const MATCH_TARGET_SECONDS = 3;

  let state = null;
  let storageGoldSnapshot = 0;
  let currentScreenId = 'screen-login';
  let allowBrowserExit = false;
  let lastFsAttemptAt = 0;

  // Ambient Canvas (window snow + subtle hearth embers + fairy light twinkle)
  let ambientRaf = null;
  let snowFlakes = [];
  let embers = [];
  let dustMotes = [];
  let mountedLobbyClass = null;
  let idleBlinkTimer = null;
  let idleHeadTimer = null;
  let idleGearTimer = null;
  let partyIdleTimers = [];
  let gearAltToggle = false;
  const CHAT_COLLAPSE_DELAY = 6000;
  let lobbyChatCollapseTimer = null;
  let chatBlurResetTimer = null;
  let lastChatActionAt = 0;
  let stableViewportH = window.innerHeight || 0;

  const TAB_TITLES = {
    lobby: '로비',
    class: '클래스',
    stash: '보관함',
    shop: '상점',
    guild: '길드',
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

  function decodeSvgDataUri(uri) {
    if (!uri || uri.indexOf('base64,') === -1) return '';
    try {
      const b64 = uri.split('base64,')[1];
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder('utf-8').decode(bytes);
    } catch (_) {
      return '';
    }
  }

  function buildHeroMarkup(classId, seatIdx) {
    const { ASSETS } = getDeps();
    const rig = ASSETS && ASSETS.heroRigs ? ASSETS.heroRigs[classId] : null;
    const idx = typeof seatIdx === 'number' ? seatIdx : 0;
    const delay = (-idx * 1.15).toFixed(2);
    const dur = (3.9 + (idx % 3) * 0.45).toFixed(2);
    const armDur = (4.8 + (idx % 3) * 0.62).toFixed(2);
    const headDur = (6.1 + (idx % 2) * 0.85).toFixed(2);

    if (rig && rig.parts && rig.parts.torso && rig.parts.head && rig.parts.arm_r) {
      const pStyle = (p) => {
        const orig = (typeof p.ox === 'number') ? `transform-origin:${p.ox}% ${p.oy}%;` : '';
        return `left:${p.l}%;top:${p.t}%;width:${p.w}%;height:${p.h}%;${orig}`;
      };
      const pImg = (cls, p) => p
        ? `<img class="l2d-part ${cls}" src="${p.src}" alt="" style="${pStyle(p)}" />`
        : '';

      const head = rig.parts.head;
      const eyesHtml = (rig.eyes || []).map((e) =>
        `<span class="l2d-eye l2d-eye-${e.mode || 'lid'}" style="left:${e.l}%;top:${e.t}%;width:${e.w}%;height:${e.h}%;--eye-rot:${e.rot || 0}deg;--eye-col:${e.rgb || '#9e755e'};" aria-hidden="true"></span>`
      ).join('');

      const headBlock = `<div class="l2d-head-wrap" style="${pStyle(head)}"><img class="l2d-part l2d-head-img" src="${head.src}" alt="${classId}" />${eyesHtml}</div>`;
      const armR = rig.parts.arm_r;
      const armRBlock = `<div class="l2d-arm-r-wrap" style="${pStyle(armR)}"><img class="l2d-part l2d-arm-r-img" src="${armR.src}" alt="" /></div>`;
      const orbBlock = rig.parts.orb
        ? `<div class="l2d-orb-wrap" style="${pStyle(rig.parts.orb)}"><img class="l2d-part l2d-orb-img" src="${rig.parts.orb.src}" alt="" /><span class="l2d-orb-glow" aria-hidden="true"></span></div>`
        : '';

      return `<div class="hero-rig hero-painted hero-live2d hero-${classId}" data-cls="${classId}" style="aspect-ratio:${rig.w}/${rig.h};--breath-delay:${delay}s;--breath-dur:${dur}s;--arm-dur:${armDur}s;--head-dur:${headDur}s;"><div class="l2d-body">${pImg('l2d-back', rig.parts.back)}${pImg('l2d-torso', rig.parts.torso)}${pImg('l2d-arm-l', rig.parts.arm_l)}${headBlock}${armRBlock}${orbBlock}</div><span class="hero-rim-sheen" aria-hidden="true"></span></div>`;
    }

    const uri = ASSETS && ASSETS.classes ? ASSETS.classes[classId] : '';
    if (!uri) return '';
    if (uri.indexOf('image/svg+xml') !== -1) {
      return decodeSvgDataUri(uri);
    }
    return `<div class="hero-rig hero-painted hero-${classId}" data-cls="${classId}" style="--breath-delay:${delay}s;--breath-dur:${dur}s;"><img class="hero-painted-img" src="${uri}" alt="${classId}" /><span class="hero-rim-sheen" aria-hidden="true"></span></div>`;
  }

  function mountRigSvg(containerId, classId) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return false;
    const html = buildHeroMarkup(classId, 0);
    wrap.innerHTML = html || '';
    return !!html;
  }

  function clearRigContainer(containerId) {
    const wrap = document.getElementById(containerId);
    if (wrap) wrap.innerHTML = '';
  }


  // ===== FULLSCREEN + LANDSCAPE LOCK HELPER =====
  let wasFullscreenActive = false;
  let userDisabledFullscreen = false;
  let intentionalFsExitUntil = 0;

  function isFullscreenNow() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement);
  }

  function isFullscreenSupported() {
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled || document.mozFullScreenEnabled);
  }

  function isStandaloneMode() {
    return !!(window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  }

  function isTouchMobileDevice() {
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    return coarse || mobileUa;
  }

  function markIntentionalFsExit() {
    intentionalFsExitUntil = performance.now() + 1200;
  }

  function requestFullscreenAndLandscape() {
    userDisabledFullscreen = false;
    const docEl = document.documentElement;
    const reqFs = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen;
    if (reqFs && !isFullscreenNow()) {
      try {
        const p = reqFs.call(docEl);
        if (p && typeof p.then === 'function') {
          p.then(() => tryLockLandscape()).catch(() => tryLockLandscape());
        } else {
          tryLockLandscape();
        }
      } catch (_) {
        tryLockLandscape();
      }
    } else {
      tryLockLandscape();
    }
  }

  function tryLockLandscape() {
    try {
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === 'function') {
        window.screen.orientation.lock('landscape').catch(() => {});
      }
    } catch (_) {}
  }

  function exitFullscreenSafe() {
    markIntentionalFsExit();
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch (_) {}
  }

  // Handle unexpected Fullscreen exit on mobile (show Exit/Return prompt) + click auto-restore fallback
  function bindFullscreenAutoRestore() {
    if (!isFullscreenSupported()) return;

    const onFullscreenChange = () => {
      resetViewportScroll();
      const nowFs = isFullscreenNow();
      if (nowFs) {
        wasFullscreenActive = true;
        userDisabledFullscreen = false;
        return;
      }
      if (!wasFullscreenActive) return;
      wasFullscreenActive = false;

      // Desktop PC users should be free to exit fullscreen into windowed mode without nagging
      if (!isTouchMobileDevice()) return;
      // Skip prompt on intentional exit, login screen, keyboard typing, or dungeon entry loading
      if (allowBrowserExit || userDisabledFullscreen) return;
      if (performance.now() < intentionalFsExitUntil) return;
      if (currentScreenId === 'screen-login') return;
      if (isExitConfirmOpen()) return;
      if (document.body.classList.contains('chat-typing')) return;
      if (performance.now() - lastChatActionAt < 900) return;
      if (state && state.isEnteringDungeon) return;

      openExitConfirmModal();
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    const tryRestore = (e) => {
      if (!isTouchMobileDevice()) return;
      if (allowBrowserExit || userDisabledFullscreen) return;
      if (currentScreenId === 'screen-login') return;
      if (isExitConfirmOpen()) return;
      if (document.body.classList.contains('chat-typing')) return;

      const t = e && e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (isFullscreenNow()) return;

      const now = Date.now();
      if (now - lastFsAttemptAt < 800) return;
      lastFsAttemptAt = now;
      requestFullscreenAndLandscape();
    };

    document.addEventListener('click', tryRestore, { capture: false, passive: true });
  }

  // Global ghost-click shield: prevents a mobile browser's trailing synthetic click
  // from closing a just-opened modal or clicking a button revealed after screen switch
  let ghostClickUntil = 0;
  let ghostClickX = 0;
  let ghostClickY = 0;

  function armGhostClickShield(x, y) {
    ghostClickUntil = performance.now() + 500;
    ghostClickX = x;
    ghostClickY = y;
  }

  // Reliable mobile tap helper: instant press feedback, cancels cleanly if finger slides off button
  function bindReliableTap(el, handler, opts) {
    if (!el || typeof handler !== 'function') return;
    const scrollSafe = !!(opts && opts.scrollSafe);
    const pad = scrollSafe ? 4 : 6;
    const maxTravel = scrollSafe ? 14 : 24;

    let activePid = null;
    let startX = 0;
    let startY = 0;
    let cancelled = false;
    let lastTapAt = 0;
    let dragCancelUntil = 0;

    const isInsideRect = (x, y) => {
      const rect = el.getBoundingClientRect();
      return (
        x >= rect.left - pad &&
        x <= rect.right + pad &&
        y >= rect.top - pad &&
        y <= rect.bottom + pad
      );
    };

    const cleanup = () => {
      activePid = null;
      el.classList.remove('is-pressed');
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowCancel);
      window.removeEventListener('blur', onWindowBlur);
    };

    const onWindowMove = (ev) => {
      if (activePid === null || ev.pointerId !== activePid || cancelled) return;
      const travel = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (travel >= maxTravel || !isInsideRect(ev.clientX, ev.clientY)) {
        cancelled = true;
        dragCancelUntil = performance.now() + 450;
        el.classList.remove('is-pressed');
      }
    };

    const onWindowUp = (ev) => {
      if (activePid === null || ev.pointerId !== activePid) return;
      const wasCancelled = cancelled;
      cleanup();
      if (wasCancelled || el.disabled) {
        dragCancelUntil = performance.now() + 450;
        return;
      }
      const travel = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (isInsideRect(ev.clientX, ev.clientY) && travel < maxTravel) {
        if (!scrollSafe && document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
          document.activeElement.blur();
        }
        lastTapAt = performance.now();
        armGhostClickShield(ev.clientX, ev.clientY);
        handler(ev);
      } else {
        dragCancelUntil = performance.now() + 450;
      }
    };

    const onWindowCancel = (ev) => {
      if (activePid === null || ev.pointerId !== activePid) return;
      dragCancelUntil = performance.now() + 450;
      cleanup();
    };

    const onWindowBlur = () => {
      if (activePid === null) return;
      dragCancelUntil = performance.now() + 450;
      cleanup();
    };

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (el.disabled) return;
      activePid = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      cancelled = false;
      el.classList.add('is-pressed');
      window.addEventListener('pointermove', onWindowMove, { passive: true });
      window.addEventListener('pointerup', onWindowUp);
      window.addEventListener('pointercancel', onWindowCancel);
      window.addEventListener('blur', onWindowBlur);
    });

    el.addEventListener('click', (e) => {
      if (el.disabled) return;
      const now = performance.now();
      if (now - lastTapAt < 500 || now < dragCancelUntil) return;
      handler(e);
    });
  }

  window.Abyss.Lobby.bindTap = bindReliableTap;

  function bindGlobalTouchPolish() {
    // Absorb trailing synthetic click at the exact spot a pointerup tap just fired
    document.addEventListener('click', (e) => {
      if (performance.now() >= ghostClickUntil) return;
      if (e.detail === 0 && e.clientX === 0 && e.clientY === 0) return; // keep keyboard/programmatic clicks intact
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (Math.hypot(e.clientX - ghostClickX, e.clientY - ghostClickY) < 64) {
        ghostClickUntil = 0; // consume the single trailing synthetic click
        e.preventDefault();
        e.stopImmediatePropagation();
        e.stopPropagation();
      }
    }, { capture: true });

    document.addEventListener('contextmenu', (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      if (!document.body.classList.contains('in-lobby')) return;
      const { sfx, Panels } = getDeps();
      if (isExitConfirmOpen()) {
        closeExitConfirmModal();
      } else if (Panels && Panels.isModalOpen && Panels.isModalOpen()) {
        sfx.click();
        Panels.closeModal();
      } else if (isTopMenuOpen()) {
        sfx.click();
        closeTopMenu();
      } else if (isLobbyChatExpanded()) {
        collapseLobbyChat();
      }
    });
  }

  function isTopMenuOpen() {
    const drawer = document.getElementById('top-menu-drawer');
    return !!(drawer && !drawer.classList.contains('hidden'));
  }

  function closeTopMenu() {
    const drawer = document.getElementById('top-menu-drawer');
    const btn = document.getElementById('btn-top-menu');
    if (drawer) drawer.classList.add('hidden');
    if (btn) {
      btn.classList.remove('menu-open');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  function toggleTopMenu(forceOpen) {
    const drawer = document.getElementById('top-menu-drawer');
    const btn = document.getElementById('btn-top-menu');
    if (!drawer) return;
    const willOpen = typeof forceOpen === 'boolean' ? forceOpen : drawer.classList.contains('hidden');
    drawer.classList.toggle('hidden', !willOpen);
    if (btn) {
      btn.classList.toggle('menu-open', willOpen);
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    }
  }

  // ===== INIT =====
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
      guildRaidId: 'guild_lich',
      queueMode: 'solo',
      party: [],
      guild: cloneData(DATA.INITIAL_GUILD),
      friends: cloneData(DATA.INITIAL_FRIENDS || []),
      friendRequests: cloneData(DATA.INITIAL_FRIEND_REQUESTS || []),
      activeTab: 'lobby',
      rankFilter: 'score',
      mailClaimed: false,
      equipment: cloneData(DATA.INITIAL_EQUIPMENT),
      inventory: cloneData(DATA.INITIAL_INVENTORY),
      stash: cloneData(DATA.INITIAL_STASH),
      isSearching: false,
      searchSeconds: 0,
      searchTimerId: null,
      matchEnterTimeoutId: null,
      isEnteringDungeon: false,
      fromLobbySwitch: false,
      selectedCreateClass: 'fighter'
    };

    const polchoSave = window.Abyss.Systems.Storage.get();
    if (polchoSave) {
      state.level = polchoSave.level || 1;
      if (typeof polchoSave.soundEnabled === 'boolean' && getDeps().sfx) {
        getDeps().sfx.enabled = polchoSave.soundEnabled;
      }
    }

    const bgUri = `url("${ASSETS.bg.tavern}")`;
    document.getElementById('login-bg').style.backgroundImage = bgUri;
    document.getElementById('loading-bg').style.backgroundImage = bgUri;
    document.getElementById('create-bg').style.backgroundImage = bgUri;
    document.getElementById('tavern-bg-img').src = ASSETS.bg.tavern;

    // Mount hand-painted gothic metallic RPG icons
    if (ASSETS.icons) {
      const goldIcon = document.getElementById('hud-icon-gold');
      if (goldIcon && ASSETS.icons.gold) goldIcon.src = ASSETS.icons.gold;
      const gemIcon = document.getElementById('hud-icon-gem');
      if (gemIcon && ASSETS.icons.gem) gemIcon.src = ASSETS.icons.gem;
      document.querySelectorAll('.nav-painted-icon[data-icon]').forEach(img => {
        const key = img.dataset.icon;
        if (ASSETS.icons[key]) img.src = ASSETS.icons[key];
      });
    }

    // Mount hand-painted AAA Gothic stone/forged-iron UI frame sprites onto CSS variables
    const appRoot = document.getElementById('dnd-lobby-app');
    if (appRoot && ASSETS.ui) {
      const uiMap = {
        '--ui-monolith': ASSETS.ui.monolith,
        '--ui-banner-party': ASSETS.ui.bannerParty,
        '--ui-banner-idle': ASSETS.ui.bannerIdle,
        '--ui-obsidian-tex': ASSETS.ui.obsidianTex,
        '--ui-frame-9slice': ASSETS.ui.frame9,
        '--ui-btn-crimson': ASSETS.ui.btnCrimson,
        '--ui-arch': ASSETS.ui.arch,
        '--ui-arch-active': ASSETS.ui.archActive,
        '--ui-plaque-profile': ASSETS.ui.plaqueProfile,
        '--ui-hud-pill': ASSETS.ui.hudPill,
        '--ui-hud-bar-wide': ASSETS.ui.hudBarWide,
        '--ui-menu-tray': ASSETS.ui.menuTray,
        '--ui-scroll-roller': ASSETS.ui.scrollRoller,
        '--ui-scroll-parchment': ASSETS.ui.scrollParchment
      };
      Object.entries(uiMap).forEach(([varName, dataUri]) => {
        if (dataUri) appRoot.style.setProperty(varName, `url("${dataUri}")`);
      });
    }

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && saved.nickname) {
        document.getElementById('input-nick').value = saved.nickname;
      }
    } catch (_) {}

    document.body.classList.add('in-lobby', 'screen-is-login');
    document.body.classList.remove('in-dungeon');

    const appVer = (window.Abyss && window.Abyss.Config && window.Abyss.Config.APP_VERSION) || 'v12.20';
    const verBadge = document.getElementById('login-version-badge');
    if (verBadge) verBadge.textContent = appVer;
    const cornerVer = document.getElementById('login-corner-ver');
    if (cornerVer) cornerVer.textContent = appVer;

    // Unlock crackling hearth & dark-fantasy tavern BGM on first user gesture inside lobby
    const unlockAmbience = () => {
      const { sfx } = getDeps();
      if (sfx && sfx.enabled && sfx.startAmbience && document.body.classList.contains('in-lobby') && currentScreenId === 'screen-lobby') {
        sfx.startAmbience();
      }
    };
    document.addEventListener('pointerdown', unlockAmbience, { passive: true });
    document.addEventListener('keydown', unlockAmbience, { passive: true });

    const loginNote = document.querySelector('#screen-login .login-footnote');
    if (loginNote) {
      if (!isFullscreenSupported() && !isStandaloneMode()) {
        loginNote.textContent = "아이폰: Safari 공유(□↑) → '홈 화면에 추가'로 전체화면";
        loginNote.classList.remove('hidden');
      } else {
        loginNote.classList.add('hidden');
      }
    }

    bindEntryEvents();
    bindLobbyEvents();
    bindBackButtonHandler();
    bindFullscreenAutoRestore();
    bindGlobalTouchPolish();
    initAmbientParticles();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopAmbientLoop();
        stopCharIdleDirector();
        if (getDeps().sfx && getDeps().sfx.suspend) getDeps().sfx.suspend();
      } else if (document.body.classList.contains('in-lobby')) {
        if (currentScreenId === 'screen-lobby') {
          startAmbientLoop();
          startCharIdleDirector('lobby-char-rig', false);
          if (getDeps().sfx && getDeps().sfx.enabled && getDeps().sfx.startAmbience) {
            getDeps().sfx.startAmbience();
          }
        } else if (currentScreenId === 'screen-create') {
          startCharIdleDirector('create-char-rig', false);
        }
      }
    });

    addChatLine('시스템', '선술집에 입장했습니다.', true);
  }

  // ===== SCREEN TRANSITIONS =====
  function showScreen(id) {
    const { Panels, sfx } = getDeps();
    if (Panels && typeof Panels.closeModal === 'function') {
      Panels.closeModal();
    }
    collapseLobbyChat();

    currentScreenId = id;
    document.querySelectorAll('#dnd-lobby-app .screen').forEach(sc => sc.classList.remove('active'));
    document.getElementById(id).classList.add('active');

    // Allow portrait freely ONLY on login screen so mobile typing is comfortable
    document.body.classList.toggle('screen-is-login', id === 'screen-login');

    if (id === 'screen-lobby' && document.body.classList.contains('in-lobby')) {
      clearRigContainer('create-char-rig');
      const lobbyWrap = document.getElementById('lobby-char-rig');
      const activeCid = (state && state.classId) || 'fighter';
      if (lobbyWrap && (mountedLobbyClass !== activeCid || !lobbyWrap.querySelector('.hero-rig'))) {
        if (mountRigSvg('lobby-char-rig', activeCid)) {
          mountedLobbyClass = activeCid;
        }
      }
      renderPartyStage();
      startAmbientLoop();
      startCharIdleDirector('lobby-char-rig', true);
      if (sfx && sfx.enabled && sfx.startAmbience) sfx.startAmbience();
    } else if (id === 'screen-create' && document.body.classList.contains('in-lobby')) {
      clearRigContainer('lobby-char-rig');
      clearRigContainer('lobby-party-stage');
      mountedLobbyClass = null;
      const createWrap = document.getElementById('create-char-rig');
      if (createWrap && !createWrap.querySelector('.hero-rig')) {
        mountRigSvg('create-char-rig', (state && state.selectedCreateClass) || 'fighter');
      }
      stopAmbientLoop();
      startCharIdleDirector('create-char-rig', true);
    } else {
      clearRigContainer('create-char-rig');
      clearRigContainer('lobby-char-rig');
      clearRigContainer('lobby-party-stage');
      mountedLobbyClass = null;
      stopAmbientLoop();
      stopCharIdleDirector();
      if (sfx && sfx.stopAmbience) sfx.stopAmbience();
    }
  }

  function showToast(msg) {
    const wrap = document.getElementById('toast-container');
    if (!wrap) return;
    const text = String(msg);

    // Same notification already visible -> extend its duration instead of stacking duplicates
    let el = Array.from(wrap.children).find(node => node.dataset && node.dataset.msg === text);
    if (el) {
      if (el._fadeTimer) clearTimeout(el._fadeTimer);
      if (el._removeTimer) clearTimeout(el._removeTimer);
      el.classList.remove('is-leaving');
    } else {
      while (wrap.children.length >= 2) {
        const oldest = wrap.firstElementChild;
        if (oldest._fadeTimer) clearTimeout(oldest._fadeTimer);
        if (oldest._removeTimer) clearTimeout(oldest._removeTimer);
        oldest.remove();
      }
      el = document.createElement('div');
      el.className = 'toast';
      el.dataset.msg = text;
      el.textContent = text;
      wrap.appendChild(el);
    }

    el._fadeTimer = setTimeout(() => {
      el.classList.add('is-leaving');
    }, 2150);
    el._removeTimer = setTimeout(() => {
      el.remove();
    }, 2400);
  }

  // ===== REAL-TIME AMBIENT CANVAS (Window Snow + Glowing Hearth Embers + Moonbeam Dust) =====
  function initAmbientParticles() {
    snowFlakes = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.1 + Math.random() * 1.9,
      vy: 0.045 + Math.random() * 0.065,
      vx: -0.012 + Math.random() * 0.024,
      a: 0.45 + Math.random() * 0.5
    }));
    embers = Array.from({ length: 22 }, () => ({
      x: 0.70 + Math.random() * 0.14,
      y: 0.50 + Math.random() * 0.24,
      r: 1.8 + Math.random() * 2.6,
      vy: 0.032 + Math.random() * 0.068,
      vx: -0.008 + Math.random() * 0.016,
      sway: Math.random() * Math.PI * 2,
      life: Math.random()
    }));
    dustMotes = Array.from({ length: 12 }, () => ({
      x: 0.21 + Math.random() * 0.36,
      y: 0.28 + Math.random() * 0.38,
      r: 0.9 + Math.random() * 1.4,
      vx: 0.004 + Math.random() * 0.007,
      vy: -0.003 + Math.random() * 0.006,
      phase: Math.random() * Math.PI * 2
    }));
  }

  let lobbyCandleGlowStamp = null;
  let lobbyEmberStamp = null;

  function getLobbyCandleGlowStamp() {
    if (lobbyCandleGlowStamp) return lobbyCandleGlowStamp;
    const off = document.createElement('canvas');
    off.width = 64;
    off.height = 64;
    const g = off.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 224, 148, 0.42)');
    grad.addColorStop(0.5, 'rgba(235, 165, 58, 0.14)');
    grad.addColorStop(1, 'rgba(217, 119, 6, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    lobbyCandleGlowStamp = off;
    return off;
  }

  function getLobbyEmberStamp() {
    if (lobbyEmberStamp) return lobbyEmberStamp;
    const off = document.createElement('canvas');
    off.width = 32;
    off.height = 32;
    const g = off.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0.8, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255, 250, 220, 0.98)');
    grad.addColorStop(0.28, 'rgba(255, 186, 68, 0.85)');
    grad.addColorStop(0.62, 'rgba(232, 86, 20, 0.32)');
    grad.addColorStop(1, 'rgba(210, 48, 8, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    lobbyEmberStamp = off;
    return off;
  }

  function getTavernBgTransform(cw, ch) {
    const imgW = 1280, imgH = 720;
    const scale = Math.max(cw / imgW, ch / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    // On ultra-wide mobile landscape (aspect > 1.85), anchor near bottom (0.84) so ceiling beams crop gently
    // while the FULL round oak table, map, and floor stay cleanly visible above the larger floating bottom dock
    const aspect = cw / Math.max(1, ch);
    const posY = aspect > 1.85 ? 0.84 : 0.5;
    const offX = (cw - drawW) * 0.5;
    const offY = (ch - drawH) * posY;
    const bgImg = document.getElementById('tavern-bg-img');
    if (bgImg) {
      const targetPos = aspect > 1.85 ? '50% 84%' : '50% 50%';
      if (bgImg.style.objectPosition !== targetPos) bgImg.style.objectPosition = targetPos;
    }
    return { scale, drawW, drawH, offX, offY, posY };
  }

  function startAmbientLoop() {
    if (ambientRaf) return;
    const canvas = document.getElementById('lobby-ambient-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const candleEl = document.querySelector('.candle-flicker');
    const modalBackdrop = document.getElementById('modal-backdrop');
    const glowStamp = getLobbyCandleGlowStamp();
    const emberStamp = getLobbyEmberStamp();
    const AMBIENT_MIN_FRAME_MS = 41; // ~24fps: 로비 눈/촛불/불티 체감 유지 + 모바일 GPU 부하 75~80% 절감
    let lastLayoutW = 0;
    let lastLayoutH = 0;
    let lastT = performance.now();

    function frame(now) {
      ambientRaf = requestAnimationFrame(frame);
      if (document.hidden) { lastT = now; return; }
      if (!document.body.classList.contains('in-lobby') || currentScreenId !== 'screen-lobby') return;

      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const layoutChanged = (cw !== lastLayoutW || ch !== lastLayoutH);

      // Update hero seats & candle layout immediately whenever viewport dimensions change
      const { scale, drawW, drawH, offX, offY } = getTavernBgTransform(cw, ch);

      const sx = (nx) => offX + nx * drawW;
      const sy = (ny) => offY + ny * drawH;

      if (layoutChanged) {
        lastLayoutW = cw;
        lastLayoutH = ch;
        layoutTableSeats(cw, ch);
        if (candleEl) {
          candleEl.style.left = `${sx(0.542)}px`;
          candleEl.style.top = `${sy(0.562)}px`;
        }
      }

      // Skip canvas repaint while typing chat, viewing a subtab panel, or showing a modal
      if (document.body.classList.contains('chat-typing')) return;
      if (state && state.activeTab && state.activeTab !== 'lobby') return;
      if (modalBackdrop && !modalBackdrop.classList.contains('hidden')) return;

      const elapsedMs = now - lastT;
      if (!layoutChanged && elapsedMs < AMBIENT_MIN_FRAME_MS) return;

      const dt = Math.min(0.08, Math.max(0, elapsedMs / 1000));
      lastT = now;

      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      ctx.clearRect(0, 0, cw, ch);

      // 1. Quiet winter snowfall clipped neatly inside the left arched leaded window
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx(0.196), sy(0.568));
      ctx.lineTo(sx(0.196), sy(0.315));
      ctx.ellipse(sx(0.240), sy(0.315), 0.044 * drawW, 0.095 * drawH, 0, Math.PI, 0, false);
      ctx.lineTo(sx(0.284), sy(0.568));
      ctx.closePath();
      ctx.clip();

      const winL = sx(0.196), winT = sy(0.220), winW = 0.088 * drawW, winH = 0.348 * drawH;
      const snowScale = Math.max(0.75, scale * 0.9);
      ctx.fillStyle = 'rgb(222, 236, 255)';
      for (let i = 0; i < snowFlakes.length; i++) {
        const fl = snowFlakes[i];
        fl.y += fl.vy * dt;
        fl.x += (fl.vx + Math.sin(now * 0.001 + fl.r * 5) * 0.012) * dt;
        if (fl.y > 1.05) { fl.y = -0.05; fl.x = Math.random(); }
        if (fl.x < -0.05) fl.x = 1.05;
        if (fl.x > 1.05) fl.x = -0.05;

        ctx.globalAlpha = fl.a * 0.85;
        ctx.beginPath();
        ctx.arc(winL + fl.x * winW, winT + fl.y * winH, fl.r * snowScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // 2. Warm chiaroscuro candle glow (pre-baked radial stamp, zero per-frame createRadialGradient)
      const flames = [
        [0.426, 0.155, 22], [0.466, 0.125, 26], [0.536, 0.125, 26], [0.573, 0.155, 22],
        [0.542, 0.562, 42], [0.768, 0.655, 108]
      ];
      const tSec = now * 0.0024;
      for (let i = 0; i < flames.length; i++) {
        const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(tSec * 2.9 + i * 1.9));
        const bx = sx(flames[i][0]);
        const by = sy(flames[i][1]);
        const rad = (flames[i][2] * (0.85 + 0.22 * pulse)) * scale;
        ctx.globalAlpha = (i === 5 ? 0.60 : 1.0) * pulse;
        ctx.drawImage(glowStamp, bx - rad, by - rad, rad * 2, rad * 2);
      }

      // 3. Subtle cool moonbeam dust motes drifting across the candlelit tavern air
      const dustScale = Math.max(0.75, scale);
      ctx.fillStyle = 'rgb(248, 228, 186)';
      for (let i = 0; i < dustMotes.length; i++) {
        const dm = dustMotes[i];
        dm.x += dm.vx * dt;
        dm.y += (dm.vy + Math.sin(tSec * 0.8 + dm.phase) * 0.004) * dt;
        if (dm.x > 0.62) { dm.x = 0.20; dm.y = 0.26 + Math.random() * 0.38; }
        if (dm.y < 0.20) dm.y = 0.66;
        if (dm.y > 0.68) dm.y = 0.22;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tSec * 1.4 + dm.phase));
        ctx.globalAlpha = 0.24 * twinkle;
        ctx.beginPath();
        ctx.arc(sx(dm.x), sy(dm.y), dm.r * dustScale, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Glowing rising fireplace embers (pre-baked radial ember stamp for rich AAA warmth)
      const emberScale = Math.max(0.85, scale * 1.25);
      for (let i = 0; i < embers.length; i++) {
        const em = embers[i];
        em.life += dt * 0.28;
        em.y -= em.vy * dt;
        em.x += (em.vx + Math.sin(tSec * 2.4 + em.sway) * 0.011) * dt;
        if (em.life >= 1 || em.y < 0.38) {
          em.life = 0;
          em.x = 0.70 + Math.random() * 0.11;
          em.y = 0.68 + Math.random() * 0.07;
        }
        const flicker = 0.68 + 0.32 * Math.sin(tSec * 6.5 + em.sway);
        const rad = em.r * 3.1 * emberScale * (1.15 - em.life * 0.45);
        ctx.globalAlpha = Math.sin(em.life * Math.PI) * 0.92 * flicker;
        ctx.drawImage(emberStamp, sx(em.x) - rad, sy(em.y) - rad, rad * 2, rad * 2);
      }
      ctx.globalAlpha = 1;
    }

    ambientRaf = requestAnimationFrame(frame);
  }

  function stopAmbientLoop() {
    if (ambientRaf) {
      cancelAnimationFrame(ambientRaf);
      ambientRaf = null;
    }
  }

  // ===== NATURAL SEATED IDLE MOTION DIRECTOR (Player + All Round-Table Party Mates) =====
  function stopPartyIdleDirectors() {
    partyIdleTimers.forEach(id => clearTimeout(id));
    partyIdleTimers = [];
  }

  function stopCharIdleDirector() {
    if (idleBlinkTimer) { clearTimeout(idleBlinkTimer); idleBlinkTimer = null; }
    if (idleHeadTimer) { clearTimeout(idleHeadTimer); idleHeadTimer = null; }
    if (idleGearTimer) { clearTimeout(idleGearTimer); idleGearTimer = null; }
    stopPartyIdleDirectors();
  }

  function startPartyIdleDirectors() {
    stopPartyIdleDirectors();
    if (currentScreenId !== 'screen-lobby' || !document.body.classList.contains('in-lobby')) return;
    const stage = document.getElementById('lobby-party-stage');
    if (!stage) return;
    const seats = Array.from(stage.querySelectorAll('.lobby-party-seat'));
    if (seats.length === 0) return;

    const track = (fn, ms) => {
      const id = setTimeout(() => {
        const idx = partyIdleTimers.indexOf(id);
        if (idx >= 0) partyIdleTimers.splice(idx, 1);
        fn();
      }, ms);
      partyIdleTimers.push(id);
    };

    seats.forEach((seatEl, seatIdx) => {
      let altToggle = (seatIdx % 2 === 1);
      const getSvg = () => (seatEl.isConnected ? seatEl.querySelector('.hero-rig') : null);
      const canAnimate = () => !document.hidden && currentScreenId === 'screen-lobby' && (!state || state.activeTab === 'lobby');

      function blinkLoop() {
        track(() => {
          const svg = getSvg();
          if (!svg) return;
          if (canAnimate()) {
            svg.classList.add('is-blinking');
            track(() => {
              if (svg.isConnected) svg.classList.remove('is-blinking');
              blinkLoop();
            }, 140);
          } else {
            blinkLoop();
          }
        }, 2600 + seatIdx * 650 + Math.random() * 3200);
      }

      function glanceLoop() {
        track(() => {
          const svg = getSvg();
          if (!svg) return;
          if (canAnimate() && !svg.classList.contains('do-gear-check') && !svg.classList.contains('do-gear-alt')) {
            const dir = Math.random() < 0.5 ? 'head-tilt-l' : 'head-tilt-r';
            svg.classList.remove('head-tilt-l', 'head-tilt-r');
            svg.classList.add(dir);
            track(() => {
              if (svg.isConnected) svg.classList.remove('head-tilt-l', 'head-tilt-r');
            }, 1500 + Math.random() * 1300);
          }
          glanceLoop();
        }, 3200 + seatIdx * 900 + Math.random() * 3400);
      }

      function gearLoop(initialMs) {
        track(() => {
          const svg = getSvg();
          if (!svg) return;
          if (canAnimate()) {
            svg.classList.remove('head-tilt-l', 'head-tilt-r', 'do-gear-check', 'do-gear-alt');
            void svg.getBoundingClientRect();
            const hasAlt = svg.classList.contains('hero-ranger') || svg.classList.contains('hero-rogue');
            const clsName = (hasAlt && altToggle) ? 'do-gear-alt' : 'do-gear-check';
            altToggle = !altToggle;
            svg.classList.add(clsName);
            track(() => {
              if (svg.isConnected) svg.classList.remove(clsName);
              gearLoop(5200 + Math.random() * 4000);
            }, 2600);
          } else {
            gearLoop(3200 + Math.random() * 2000);
          }
        }, initialMs);
      }

      blinkLoop();
      glanceLoop();
      gearLoop(850 + seatIdx * 900 + Math.random() * 450);
    });
  }

  function startCharIdleDirector(containerId, playInitialGesture) {
    stopCharIdleDirector();

    function getRigSvg() {
      const wrap = document.getElementById(containerId);
      return wrap ? wrap.querySelector('.hero-rig') : null;
    }

    // 1. Natural human blink rhythm (every 2.8s ~ 5.6s, occasional double blink)
    function scheduleBlink() {
      const delay = 2800 + Math.random() * 2800;
      idleBlinkTimer = setTimeout(() => {
        const svg = getRigSvg();
        if (!svg) return;
        if (!document.hidden && (!state || state.activeTab === 'lobby' || containerId === 'create-char-rig')) {
          svg.classList.add('is-blinking');
          setTimeout(() => {
            svg.classList.remove('is-blinking');
            if (Math.random() < 0.24) {
              setTimeout(() => {
                svg.classList.add('is-blinking');
                setTimeout(() => svg.classList.remove('is-blinking'), 130);
              }, 170);
            }
            scheduleBlink();
          }, 140);
        } else {
          scheduleBlink();
        }
      }, delay);
    }

    // 2. Subtle natural head tilt / glance (never robotic bobbing!)
    function scheduleHeadGlance() {
      const delay = 3600 + Math.random() * 3400;
      idleHeadTimer = setTimeout(() => {
        const svg = getRigSvg();
        if (!svg) return;
        if (!document.hidden && (!state || state.activeTab === 'lobby' || containerId === 'create-char-rig')) {
          if (!svg.classList.contains('do-gear-check') && !svg.classList.contains('do-gear-alt')) {
            const dir = Math.random() < 0.5 ? 'head-tilt-l' : 'head-tilt-r';
            svg.classList.remove('head-tilt-l', 'head-tilt-r');
            svg.classList.add(dir);
            setTimeout(() => {
              svg.classList.remove('head-tilt-l', 'head-tilt-r');
            }, 1600 + Math.random() * 1400);
          }
        }
        scheduleHeadGlance();
      }, delay);
    }

    // 3. Deliberate periodic equipment-maintenance gesture (stroke sword / adjust hat / bow / astrolabe / mask / stiletto)
    function triggerGearGesture() {
      const svg = getRigSvg();
      if (!svg) return;
      if (document.hidden || (containerId === 'lobby-char-rig' && state && state.activeTab !== 'lobby')) {
        scheduleNextGear(3200);
        return;
      }
      svg.classList.remove('head-tilt-l', 'head-tilt-r', 'do-gear-check', 'do-gear-alt');
      void svg.getBoundingClientRect();

      const hasAlt = svg.classList.contains('hero-ranger') || svg.classList.contains('hero-rogue');
      const clsName = (hasAlt && gearAltToggle) ? 'do-gear-alt' : 'do-gear-check';
      gearAltToggle = !gearAltToggle;
      svg.classList.add(clsName);

      setTimeout(() => {
        svg.classList.remove(clsName);
        scheduleNextGear(5800 + Math.random() * 3600);
      }, 2700);
    }

    function scheduleNextGear(ms) {
      idleGearTimer = setTimeout(triggerGearGesture, ms);
    }

    scheduleBlink();
    scheduleHeadGlance();
    scheduleNextGear(playInitialGesture ? 1400 : (4500 + Math.random() * 2500));
    if (containerId === 'lobby-char-rig') {
      startPartyIdleDirectors();
    }
  }


  // ===== MOBILE BACK BUTTON (popstate) + EXIT CONFIRM MODAL =====
  function pushBackGuard() {
    try {
      window.history.pushState({ dndGuard: true, ts: Date.now() }, '');
    } catch (_) {}
  }

  function openExitConfirmModal() {
    const modal = document.getElementById('exit-confirm-modal');
    if (modal) modal.classList.remove('hidden');
  }

  function closeExitConfirmModal() {
    const modal = document.getElementById('exit-confirm-modal');
    if (modal) modal.classList.add('hidden');
  }

  function isExitConfirmOpen() {
    const modal = document.getElementById('exit-confirm-modal');
    return !!(modal && !modal.classList.contains('hidden'));
  }

  function bindBackButtonHandler() {
    const { sfx, Panels } = getDeps();

    // Seed one history guard entry so first phone Back is intercepted cleanly
    pushBackGuard();

    const btnNo = document.getElementById('btn-exit-no');
    const btnYes = document.getElementById('btn-exit-yes');

    bindReliableTap(btnNo, () => {
      sfx.click();
      closeExitConfirmModal();
      // Restore fullscreen & landscape immediately on user tap if OS exited fullscreen
      if (currentScreenId !== 'screen-login' || document.body.classList.contains('in-dungeon')) {
        userDisabledFullscreen = false;
        requestFullscreenAndLandscape();
        if (document.body.classList.contains('in-dungeon') && window.Abyss && window.Abyss.Engine && typeof window.Abyss.Engine.updateViewportLayout === 'function') {
          setTimeout(() => window.Abyss.Engine.updateViewportLayout(), 120);
        }
      }
    });

    bindReliableTap(btnYes, () => {
      sfx.cancel();
      closeExitConfirmModal();
      allowBrowserExit = true;
      exitFullscreenSafe();
      // Navigate back out of our game to the previous browser page
      if (window.history.length > 2) {
        window.history.go(-2);
      } else {
        window.history.back();
        setTimeout(() => {
          // Fallback if opened directly in a fresh tab with no referrer page
          window.close();
        }, 180);
      }
    });

    window.addEventListener('popstate', () => {
      if (allowBrowserExit) return;
      if (state && state.isEnteringDungeon) { pushBackGuard(); return; }

      // Always re-arm the history guard so subsequent Back presses also stay controlled
      pushBackGuard();

      // 1. If exit confirm modal is already open -> close it
      if (isExitConfirmOpen()) {
        closeExitConfirmModal();
        return;
      }

      // 2. If inside polcho dungeon -> step back inside dungeon (close modal / open escape menu / return lobby)
      if (document.body.classList.contains('in-dungeon')) {
        if (window.Abyss.Engine && typeof window.Abyss.Engine.handleBackButton === 'function') {
          window.Abyss.Engine.handleBackButton();
        }
        return;
      }

      // 3. If a lobby modal (Dungeon Select / Settings / Mail) is open -> close it
      if (Panels.isModalOpen()) {
        sfx.click();
        Panels.closeModal();
        return;
      }

      // 4. If on Character Creation / Switch screen -> return to previous screen
      if (currentScreenId === 'screen-create') {
        sfx.click();
        if (state.fromLobbySwitch && state.classId) {
          showScreen('screen-lobby');
        } else {
          showScreen('screen-login');
        }
        return;
      }

      // 5. If on Lobby screen:
      if (currentScreenId === 'screen-lobby') {
        // 5a. Sub-tab open -> return to main '로비' tab
        if (state.activeTab !== 'lobby') {
          sfx.tab();
          state.activeTab = 'lobby';
          updateNavTabs();
          Panels.renderSubTab('lobby', state, panelActions);
          return;
        }
        // 5b. Expanded chat -> collapse first
        if (isLobbyChatExpanded()) {
          collapseLobbyChat();
          return;
        }
        // 5c. Actively searching dungeon -> cancel search first
        if (state.isSearching) {
          cancelSearch(false);
          return;
        }
        // 5d. Main lobby idle -> ask to exit game
        sfx.click();
        openExitConfirmModal();
        return;
      }

      // 6. On Login / Loading screen -> ask to exit game
      openExitConfirmModal();
    });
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
      // Dismiss soft keyboard & immediately enter Fullscreen + Landscape on user submit tap
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
      requestFullscreenAndLandscape();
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

    bindReliableTap(document.getElementById('btn-create-back'), () => {
      sfx.click();
      showScreen('screen-lobby');
    });

    bindReliableTap(document.getElementById('btn-create-confirm'), () => {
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

  // ===== 2. RENAISSANCE LOADING (LOGIN & DUNGEON ENTRY) =====
  function runArcadeLoading(onDone) {
    const titleEl = document.getElementById('loading-title');
    const subEl = document.getElementById('loading-sub');
    if (titleEl) titleEl.textContent = '다크 앤 던전';
    if (subEl) subEl.textContent = 'DARK & DUNGEON';

    showScreen('screen-loading');
    const bar = document.getElementById('loading-bar-fill');
    const pctEl = document.getElementById('loading-pct');
    const statusEl = document.getElementById('loading-status');
    const steps = [
      { pct: 32, text: '계정 연결 중...' },
      { pct: 72, text: '로비 불러오는 중...' },
      { pct: 100, text: '입장 완료' }
    ];

    bar.style.width = '0%';
    pctEl.textContent = '0%';
    statusEl.textContent = '불러오는 중...';

    let idx = 0;
    const tick = setInterval(() => {
      const step = steps[idx];
      bar.style.width = `${step.pct}%`;
      pctEl.textContent = `${step.pct}%`;
      statusEl.textContent = step.text;
      idx++;
      if (idx >= steps.length) {
        clearInterval(tick);
        setTimeout(onDone, 200);
      }
    }, 200);
  }

  function runDungeonEntryLoading(dungeon, onDone) {
    const titleEl = document.getElementById('loading-title');
    const subEl = document.getElementById('loading-sub');
    if (titleEl) titleEl.textContent = dungeon.name;
    if (subEl) subEl.textContent = getQueueModeBadgeText();

    showScreen('screen-loading');
    const bar = document.getElementById('loading-bar-fill');
    const pctEl = document.getElementById('loading-pct');
    const statusEl = document.getElementById('loading-status');
    const steps = [
      { pct: 32, text: '던전 생성 중...' },
      { pct: 72, text: '전투 준비 중...' },
      { pct: 100, text: '입장!' }
    ];

    bar.style.width = '0%';
    pctEl.textContent = '0%';
    statusEl.textContent = '이동 중...';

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
    }, 260);
  }

  function showMatchFoundOverlay(dungeon, onComplete) {
    const overlay = document.getElementById('match-found-overlay');
    const nameEl = document.getElementById('mf-dungeon-name');
    const subEl = document.getElementById('mf-dungeon-sub');
    const fillEl = document.getElementById('mf-bar-fill');

    if (nameEl) nameEl.textContent = `${dungeon.name} · ${dungeon.difficulty}`;
    if (subEl) subEl.textContent = getQueueModeBadgeText();

    if (overlay) {
      overlay.classList.remove('hidden');
      if (fillEl) {
        fillEl.style.transition = 'none';
        fillEl.style.width = '0%';
        void fillEl.offsetWidth;
        fillEl.style.transition = 'width 1.2s linear';
        fillEl.style.width = '100%';
      }
    }

    state.matchEnterTimeoutId = setTimeout(() => {
      state.matchEnterTimeoutId = null;
      if (overlay) overlay.classList.add('hidden');
      if (onComplete) onComplete();
    }, 1250);
  }

  function hideMatchFoundOverlay() {
    const overlay = document.getElementById('match-found-overlay');
    if (overlay) overlay.classList.add('hidden');
  }

  // ===== 3. CHARACTER CREATION / SWITCH =====
  function openCharacterCreate(fromLobby) {
    state.fromLobbySwitch = fromLobby;
    state.selectedCreateClass = state.classId || 'fighter';

    document.getElementById('create-heading').textContent = fromLobby ? '캐릭터 교체' : '캐릭터 생성';
    document.getElementById('btn-create-confirm').textContent = fromLobby ? '교체 완료' : '선택 완료';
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
          <img src="${(ASSETS.portraits && ASSETS.portraits[c.id]) || ASSETS.classes[c.id]}" alt="${c.name}">
        </div>
        <div class="class-opt-meta">
          <strong>${c.name}</strong>
          <span>${c.role}</span>
        </div>
      </button>
    `).join('');

    listEl.querySelectorAll('.class-option').forEach(btn => {
      bindReliableTap(btn, () => {
        if (state.selectedCreateClass === btn.dataset.cid) return;
        sfx.click();
        state.selectedCreateClass = btn.dataset.cid;
        updateCreateDetails();
      }, { scrollSafe: true });
    });

    updateCreateDetails();
  }

  function updateCreateDetails() {
    const { DATA } = getDeps();
    const listEl = document.getElementById('create-class-list');
    if (listEl) {
      listEl.querySelectorAll('.class-option').forEach(btn => {
        btn.classList.toggle('selected', btn.dataset.cid === state.selectedCreateClass);
      });
    }

    const active = DATA.CLASSES.find(c => c.id === state.selectedCreateClass) || DATA.CLASSES[0];
    if (mountRigSvg('create-char-rig', active.id)) {
      startCharIdleDirector('create-char-rig', true);
    }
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

  // 학익진(鶴翼陣) 원탁 지도 작전회의 포메이션 (v12.19 유화풍 영웅 4종 · 자연스러운 안쪽 시선/각도):
  const TABLE_SEAT_LAYOUTS = {
    1: [
      { nx: 0.448, ny: 0.678, h: 0.305, z: 4, flip: false, lean: 0.8 }
    ],
    2: [
      { nx: 0.382, ny: 0.678, h: 0.290, z: 4, flip: false, lean: 1.4 },
      { nx: 0.514, ny: 0.680, h: 0.292, z: 5, flip: true, lean: 1.4 }
    ],
    3: [
      { nx: 0.448, ny: 0.660, h: 0.275, z: 3, flip: false, lean: 0.6 },
      { nx: 0.336, ny: 0.692, h: 0.284, z: 5, flip: false, lean: 1.6 },
      { nx: 0.558, ny: 0.688, h: 0.282, z: 5, flip: true, lean: 1.6 }
    ],
    4: [
      { nx: 0.402, ny: 0.664, h: 0.268, z: 3, flip: false, lean: 0.8 },
      { nx: 0.498, ny: 0.664, h: 0.268, z: 3, flip: true, lean: 0.8 },
      { nx: 0.308, ny: 0.694, h: 0.282, z: 5, flip: false, lean: 1.8 },
      { nx: 0.598, ny: 0.688, h: 0.280, z: 5, flip: true, lean: 1.6 }
    ]
  };

  const HERO_QUOTES = {
    fighter: ['지도 경로 확인 끝.', '선봉은 내가 맡지.', '방패 점검 완료!'],
    ranger: ['화살은 충분해.', '저 구석 함정 조심해.', '뒤는 내가 지킬게.'],
    wizard: ['보스 방이 여기군.', '마력 충전 완료.', '비전 결계 준비됐어.'],
    rogue: ['보물 상자부터 털자.', '문 따는 건 맡겨.', '기습 각은 완벽해.']
  };

  function triggerSeatSpeech(anchorEl, classId) {
    if (!anchorEl) return;
    const bubble = anchorEl.querySelector('.hero-speech');
    if (!bubble) return;
    const pool = HERO_QUOTES[classId] || HERO_QUOTES.fighter;
    const line = pool[Math.floor(Math.random() * pool.length)];
    bubble.textContent = line;
    bubble.classList.remove('hidden');
    if (bubble._timer) clearTimeout(bubble._timer);
    bubble._timer = setTimeout(() => {
      bubble.classList.add('hidden');
      bubble._timer = null;
    }, 2200);
  }

  function getPartyCount() {
    return 1 + ((state && state.party) ? state.party.length : 0);
  }

  function getQueueModeBadgeText() {
    if (state && state.queueMode === 'guild_raid') return '길드 레이드';
    const isSquad = state && state.queueMode === 'squad';
    if (!isSquad) return '솔로 · 8인';
    const cnt = getPartyCount();
    return cnt > 1 ? `다인팟 · 8인 (${cnt}/4)` : '다인팟 · 8인';
  }

  function layoutTableSeats(cwOverride, chOverride) {
    const canvas = document.getElementById('lobby-ambient-canvas');
    const cw = cwOverride || (canvas && canvas.clientWidth) || window.innerWidth;
    const ch = chOverride || (canvas && canvas.clientHeight) || window.innerHeight;
    if (!cw || !ch) return;

    const { drawW, drawH, offX, offY } = getTavernBgTransform(cw, ch);

    const sx = (nx) => offX + nx * drawW;
    const sy = (ny) => offY + ny * drawH;

    const total = Math.min(4, Math.max(1, getPartyCount()));
    const seats = TABLE_SEAT_LAYOUTS[total] || TABLE_SEAT_LAYOUTS[1];

    const applySeat = (anchorEl, seat) => {
      if (!anchorEl || !seat) return;
      anchorEl.style.left = `${sx(seat.nx)}px`;
      anchorEl.style.top = `${sy(seat.ny)}px`;
      anchorEl.style.zIndex = String(seat.z);
      const frame = anchorEl.querySelector('.lobby-char-frame');
      if (frame) {
        const fh = Math.round(drawH * seat.h);
        frame.style.height = `${fh}px`;
        frame.style.width = `${Math.round(fh * 1.26)}px`;
      }
      const rig = anchorEl.querySelector('.lobby-char-rig');
      if (rig) {
        const deg = seat.lean || 0;
        rig.style.transform = seat.flip
          ? `scaleX(-1) rotate(${deg}deg)`
          : `rotate(${deg}deg)`;
      }
    };

    const heroAnchor = document.getElementById('lobby-player-seat') || document.querySelector('.lobby-stage > .lobby-character-anchor');
    applySeat(heroAnchor, seats[0]);

    const partyStage = document.getElementById('lobby-party-stage');
    if (partyStage) {
      const mateAnchors = partyStage.querySelectorAll('.lobby-party-seat');
      mateAnchors.forEach((el, idx) => {
        applySeat(el, seats[idx + 1]);
      });
    }
  }

  function renderPartyStage() {
    const { DATA, sfx, Panels } = getDeps();
    const party = (state && state.party) ? state.party : [];
    const total = 1 + party.length;
    const locked = !!(state && (state.isSearching || state.isEnteringDungeon));

    const badge = document.getElementById('party-count-badge');
    if (badge) badge.textContent = `${total}/4`;

    const partyBtn = document.getElementById('btn-party-open');
    if (partyBtn) {
      partyBtn.classList.toggle('has-party', party.length > 0);
      partyBtn.disabled = locked;
    }

    const stage = document.getElementById('lobby-party-stage');
    if (!stage) return;

    if (currentScreenId !== 'screen-lobby' || !document.body.classList.contains('in-lobby')) {
      stage.innerHTML = '';
      return;
    }

    const esc = Panels && Panels.escapeHtml ? Panels.escapeHtml : (s => String(s));
    stage.innerHTML = party.slice(0, 3).map((m, idx) => {
      const cls = DATA.CLASSES.find(c => c.id === m.classId) || DATA.CLASSES[0];
      const heroHtml = buildHeroMarkup(cls.id, idx + 1);
      return `
        <div class="lobby-character-anchor lobby-party-seat" data-seat="${idx + 1}" data-cls="${cls.id}">
          <div class="hero-speech hidden"></div>
          <div class="lobby-char-nametag party-mate-tag">
            <span class="cls-dot" style="background:${cls.accent};"></span>
            <span>${cls.name}</span>
            <span>·</span>
            <span>${esc(m.nick)}</span>
          </div>
          <div class="lobby-char-frame">
            <div class="lobby-char-rig">${heroHtml || ''}</div>
          </div>
        </div>
      `;
    }).join('');

    stage.querySelectorAll('.lobby-party-seat').forEach(el => {
      bindReliableTap(el, () => {
        if (state.activeTab !== 'lobby') return;
        sfx.click();
        triggerSeatSpeech(el, el.dataset.cls);
      });
    });

    layoutTableSeats();
    startPartyIdleDirectors();
  }

  function updateQueueModeUI() {
    const locked = !!(state.isSearching || state.isEnteringDungeon);
    const hasParty = state.party && state.party.length > 0;
    const card = document.getElementById('match-card');
    if (card) card.classList.toggle('is-guild-raid', state.queueMode === 'guild_raid');

    document.querySelectorAll('#queue-mode-toggle .mode-seg-btn').forEach(btn => {
      const mode = btn.dataset.mode;
      const isActive = state.queueMode === mode;
      const isSoloBlocked = (mode === 'solo' && hasParty);
      btn.classList.toggle('active', isActive);
      btn.classList.toggle('locked', isSoloBlocked);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.disabled = locked;
    });
  }

  function updatePlayCardContent() {
    const { ASSETS, DATA } = getDeps();
    const thumbEl = document.getElementById('match-dungeon-thumb');
    const chipEl = document.getElementById('match-change-chip');
    const diffTag = document.getElementById('match-diff-tag');
    const nameEl = document.getElementById('match-dungeon-name');
    const modeEl = document.getElementById('match-dungeon-mode');

    if (state.queueMode === 'guild_raid') {
      const raid = DATA.GUILD_RAIDS.find(r => r.id === state.guildRaidId) || DATA.GUILD_RAIDS[0];
      if (thumbEl) thumbEl.src = ASSETS.dungeons[raid.imgKey];
      if (chipEl) chipEl.textContent = '보스 ▾';
      if (diffTag) {
        diffTag.textContent = '길드';
        diffTag.style.color = '#f87171';
        diffTag.style.borderColor = '#f87171';
      }
      if (nameEl) nameEl.textContent = raid.name;
      if (modeEl) modeEl.textContent = raid.reward;
    } else {
      const dungeon = DATA.DUNGEONS.find(d => d.id === state.dungeonId) || DATA.DUNGEONS[0];
      if (thumbEl) thumbEl.src = ASSETS.dungeons[dungeon.id];
      if (chipEl) chipEl.textContent = '변경 ▾';
      if (diffTag) {
        diffTag.textContent = dungeon.difficulty;
        diffTag.style.color = dungeon.diffColor;
        diffTag.style.borderColor = dungeon.diffColor;
      }
      if (nameEl) nameEl.textContent = dungeon.name;
      if (modeEl) modeEl.textContent = dungeon.mode;
    }
  }

  function setQueueMode(mode) {
    const { sfx } = getDeps();
    if (state.isSearching || state.isEnteringDungeon) return;
    if (mode !== 'solo' && mode !== 'squad' && mode !== 'guild_raid') return;
    if (mode === 'solo' && state.party.length > 0) {
      sfx.cancel();
      showToast('파티 중에는 다인팟만 가능합니다.');
      return;
    }
    if (state.queueMode === mode) return;
    state.queueMode = mode;
    sfx.click();
    updateQueueModeUI();
    updatePlayCardContent();
    updateMatchmakingUI(false);
  }

  function invitePartyMember(member) {
    const { sfx } = getDeps();
    if (state.isSearching || state.isEnteringDungeon) {
      sfx.cancel();
      showToast('매칭 중에는 파티를 변경할 수 없습니다.');
      return false;
    }
    const nick = String((member && member.nick) || '').trim();
    if (nick.length < 1) return false;
    if (nick === (state.nickname || '').trim()) {
      sfx.cancel();
      showToast('본인은 초대할 수 없습니다.');
      return false;
    }
    if (state.party.some(m => m.nick === nick)) {
      sfx.cancel();
      showToast('이미 파티에 참여 중입니다.');
      return false;
    }
    if (state.party.length >= 3) {
      sfx.cancel();
      showToast('파티는 최대 4명까지 가능합니다.');
      return false;
    }

    state.party.push({
      nick,
      classId: (member && member.classId) || 'fighter',
      level: (member && member.level) || state.level
    });

    let autoSwitched = false;
    if (state.queueMode === 'solo') {
      state.queueMode = 'squad';
      autoSwitched = true;
    }

    sfx.confirm();
    renderPartyStage();
    updateQueueModeUI();
    updatePlayCardContent();
    updateMatchmakingUI(false);
    showToast(autoSwitched ? `${nick} 합류 · 다인팟 전환` : `${nick} 합류 (${getPartyCount()}/4)`);
    addChatLine('파티', `${nick}님이 합류했습니다.`, true);
    return true;
  }

  function kickPartyMember(nick) {
    if (state.isSearching || state.isEnteringDungeon) return false;
    const idx = state.party.findIndex(m => m.nick === nick);
    if (idx === -1) return false;
    state.party.splice(idx, 1);
    renderPartyStage();
    updateQueueModeUI();
    updateMatchmakingUI(false);
    showToast(`${nick} 파티 제외`);
    return true;
  }

  function disbandParty() {
    const { sfx } = getDeps();
    if (state.isSearching || state.isEnteringDungeon || state.party.length === 0) return;
    state.party = [];
    sfx.cancel();
    renderPartyStage();
    updateQueueModeUI();
    updateMatchmakingUI(false);
    showToast('파티 해산');
  }

  function updateLobbyUI() {
    const { ASSETS, DATA } = getDeps();
    const cls = DATA.CLASSES.find(c => c.id === state.classId) || DATA.CLASSES[0];

    document.getElementById('hud-profile-img').src = (ASSETS.portraits && ASSETS.portraits[cls.id]) || ASSETS.classes[cls.id];
    document.getElementById('hud-lvl-class').textContent = `LV.${state.level} ${cls.name}`;
    document.getElementById('hud-nick').textContent = state.nickname || '모험가';
    const lobbyRigWrap = document.getElementById('lobby-char-rig');
    if (lobbyRigWrap && (mountedLobbyClass !== cls.id || !lobbyRigWrap.querySelector('.hero-rig'))) {
      clearRigContainer('create-char-rig');
      if (mountRigSvg('lobby-char-rig', cls.id)) {
        mountedLobbyClass = cls.id;
      }
      if (currentScreenId === 'screen-lobby') {
        startCharIdleDirector('lobby-char-rig', true);
      }
    }
    document.getElementById('stage-cls-name').textContent = cls.name;
    document.getElementById('stage-nick').textContent = state.nickname || '모험가';
    document.getElementById('stage-cls-dot').style.background = cls.accent;

    document.getElementById('hud-gold').textContent = state.gold.toLocaleString();
    document.getElementById('hud-gem').textContent = state.gem.toLocaleString();
    const hasMailNotif = !state.mailClaimed;
    const hasFriendNotif = !!(state.friendRequests && state.friendRequests.length > 0);
    const mailDot = document.getElementById('mail-dot');
    if (mailDot) mailDot.classList.toggle('hidden', !hasMailNotif);
    const friendsDot = document.getElementById('friends-dot');
    if (friendsDot) friendsDot.classList.toggle('hidden', !hasFriendNotif);
    const menuDot = document.getElementById('menu-dot');
    if (menuDot) menuDot.classList.toggle('hidden', !(hasMailNotif || hasFriendNotif));
    const pn = window.Abyss && window.Abyss.Data && window.Abyss.Data.PatchNotes;
    const patchVerEl = document.getElementById('lobby-patch-ver');
    const patchDotEl = document.getElementById('lobby-patch-dot');
    if (pn && patchVerEl) patchVerEl.textContent = pn.CURRENT_VERSION;
    if (pn && patchDotEl && window.Abyss.Systems && window.Abyss.Systems.Storage) {
      const ps = window.Abyss.Systems.Storage.get();
      patchDotEl.classList.toggle('hidden', ps.lastSeenPatch === pn.CURRENT_VERSION);
    }

    renderPartyStage();
    updateQueueModeUI();
    updatePlayCardContent();
    updateMatchmakingUI(false);
  }

  function updateMatchmakingUI(matchFound = false) {
    const { DATA } = getDeps();
    const card = document.getElementById('match-card');
    const statusText = document.getElementById('search-status-text');
    const timerBig = document.getElementById('search-timer-big');
    const actionBtn = document.getElementById('btn-match-action');
    const btnMain = document.getElementById('match-btn-main');
    const btnSub = document.getElementById('match-btn-sub');
    const dungeon = DATA.DUNGEONS.find(d => d.id === state.dungeonId) || DATA.DUNGEONS[0];

    const timeStr = formatElapsed(state.searchSeconds);
    const modeBadge = getQueueModeBadgeText();

    const dungeonCardBtn = document.getElementById('match-dungeon-preview');
    if (dungeonCardBtn) dungeonCardBtn.disabled = !!state.isSearching;

    // Top-center live matchmaking HUD bar (visible across Main Lobby & all Subtabs)
    const matchBar = document.getElementById('lobby-match-bar');
    if (matchBar) {
      matchBar.classList.toggle('hidden', !state.isSearching);
      matchBar.classList.toggle('is-found', !!matchFound);
      const lmbLabel = document.getElementById('lmb-label');
      const lmbDungeon = document.getElementById('lmb-dungeon');
      const lmbTimer = document.getElementById('lmb-timer');
      const lmbCancel = document.getElementById('btn-lmb-cancel');
      if (lmbLabel) lmbLabel.textContent = matchFound ? '매칭 완료!' : `${modeBadge} 매칭 중`;
      if (lmbDungeon) lmbDungeon.textContent = dungeon.name;
      if (lmbTimer) lmbTimer.textContent = timeStr;
      if (lmbCancel) lmbCancel.classList.toggle('hidden', !!matchFound);
    }

    if (state.isSearching) {
      card.classList.add('searching');
      statusText.textContent = matchFound ? '매칭 완료!' : `${modeBadge} 매칭 중`;
      timerBig.textContent = timeStr;
      actionBtn.classList.remove('btn-gold', 'btn-raid-soon');
      actionBtn.classList.add('btn-danger');
      btnMain.textContent = matchFound ? '입장 준비' : '매칭 취소';
      btnSub.textContent = matchFound ? dungeon.name : `${dungeon.name} · ${timeStr}`;
    } else if (state.queueMode === 'guild_raid') {
      card.classList.remove('searching');
      actionBtn.classList.remove('btn-danger', 'btn-gold');
      actionBtn.classList.add('btn-raid-soon');
      btnMain.textContent = '길드 레이드';
      btnSub.textContent = '준비 중';
    } else {
      card.classList.remove('searching');
      actionBtn.classList.remove('btn-danger', 'btn-raid-soon');
      actionBtn.classList.add('btn-gold');
      btnMain.textContent = '던전 입장';
      btnSub.textContent = modeBadge;
    }
  }

  function startSearch() {
    const { DATA, sfx } = getDeps();
    if (state.isSearching || state.queueMode === 'guild_raid') return;
    state.isSearching = true;
    state.searchSeconds = 0;
    sfx.searchStart();

    const dungeon = DATA.DUNGEONS.find(d => d.id === state.dungeonId) || DATA.DUNGEONS[0];
    const modeBadge = getQueueModeBadgeText();
    showToast(`${dungeon.name} · ${modeBadge} 매칭 시작`);
    addChatLine('매칭', `${dungeon.name} (${modeBadge})`, true);
    renderPartyStage();
    updateQueueModeUI();
    updateMatchmakingUI(false);

    state.searchTimerId = setInterval(() => {
      state.searchSeconds += 1;
      if (state.searchSeconds >= MATCH_TARGET_SECONDS) {
        clearInterval(state.searchTimerId);
        state.searchTimerId = null;
        state.isEnteringDungeon = true;
        sfx.matchFound();
        updateMatchmakingUI(true);
        addChatLine('매칭', `${dungeon.name} 매칭 완료`, true);
        showMatchFoundOverlay(dungeon, () => {
          runDungeonEntryLoading(dungeon, () => {
            state.isEnteringDungeon = false;
            launchPolchoDungeon(dungeon);
          });
        });
      } else {
        updateMatchmakingUI(false);
      }
    }, 1000);
  }

  function cancelSearch(silent = false) {
    const { sfx } = getDeps();
    if (!silent && state.isEnteringDungeon) return;
    if (!state.isSearching && !state.isEnteringDungeon) return;
    hideMatchFoundOverlay();
    state.isEnteringDungeon = false;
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
    renderPartyStage();
    updateQueueModeUI();
    updateMatchmakingUI(false);
    if (!silent) {
      sfx.cancel();
      showToast('매칭 취소');
      addChatLine('매칭', '매칭 취소', true);
    }
  }

  // ===== LAUNCH POLCHO DUNGEON =====
  function launchPolchoDungeon(dungeon) {
    cancelSearch(true);
    stopAmbientLoop();
    stopCharIdleDirector();
    const { sfx } = getDeps();
    if (sfx && sfx.stopAmbience) sfx.stopAmbience();
    clearRigContainer('create-char-rig');
    clearRigContainer('lobby-char-rig');
    clearRigContainer('lobby-party-stage');
    mountedLobbyClass = null;
    getDeps().Panels.closeModal();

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
        common: 'common', uncommon: 'uncommon', rare: 'rare', epic: 'epic', legendary: 'legendary', mythic: 'mythic'
      };
      const glyphMap = {
        weapon: 'WPN', armor: 'ARM', ring: 'RNG', relic: 'RLC'
      };
      const colorMap = {
        common: '#cbd5e1', uncommon: '#22c55e', rare: '#38bdf8', epic: '#a855f7', legendary: '#f5b82e', mythic: '#ff4769'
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
        showToast(`던전 클리어 & 탈출 성공! (+${earnedGold.toLocaleString()}G)`);
        addChatLine('귀환', `보스 처치 & 탈출 (+${earnedGold}G)`, true);
      } else if (reason === 'escape') {
        showToast(`던전 탈출 완료! (+${earnedGold.toLocaleString()}G)`);
        addChatLine('귀환', `던전 탈출 완료 (+${earnedGold}G)`, true);
      } else if (reason === 'defeat') {
        showToast(`전투 불능으로 선술집에 복귀했습니다.`);
        addChatLine('귀환', `선술집으로 복귀했습니다.`, true);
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
    if (document.body.classList.contains('in-lobby') && currentScreenId === 'screen-lobby') {
      updateLobbyUI();
    }
  }

  function triggerLobbyReturnFade() {
    const chatBox = document.getElementById('lobby-mini-chat');
    if (chatBox) {
      chatBox.classList.remove('chat-return-fade');
      void chatBox.offsetWidth;
      chatBox.classList.add('chat-return-fade');
      if (chatBox._fadeTimer) clearTimeout(chatBox._fadeTimer);
      chatBox._fadeTimer = setTimeout(() => {
        chatBox.classList.remove('chat-return-fade');
        chatBox._fadeTimer = null;
      }, 420);
      requestAnimationFrame(scrollChatToBottom);
    }
    const matchCard = document.getElementById('match-card');
    if (matchCard) {
      matchCard.classList.remove('card-return-fade');
      void matchCard.offsetWidth;
      matchCard.classList.add('card-return-fade');
      if (matchCard._fadeTimer) clearTimeout(matchCard._fadeTimer);
      matchCard._fadeTimer = setTimeout(() => {
        matchCard.classList.remove('card-return-fade');
        matchCard._fadeTimer = null;
      }, 360);
    }
  }

  function updateNavTabs() {
    const isSubtab = state.activeTab !== 'lobby';
    const lobbyScreen = document.getElementById('screen-lobby');
    const wasSubtab = !!(lobbyScreen && lobbyScreen.classList.contains('in-subtab'));
    document.querySelectorAll('#dnd-lobby-app .nav-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === state.activeTab);
    });
    const titleEl = document.getElementById('top-center-title');
    if (titleEl) titleEl.textContent = TAB_TITLES[state.activeTab] || '로비';
    document.getElementById('lobby-main-controls').classList.toggle('hidden', isSubtab);
    const subtabBackdrop = document.getElementById('subtab-backdrop');
    if (subtabBackdrop) subtabBackdrop.classList.toggle('hidden', !isSubtab);
    if (lobbyScreen) lobbyScreen.classList.toggle('in-subtab', isSubtab);
    const profileSwitchBtn = document.getElementById('btn-profile-switch');
    if (profileSwitchBtn) profileSwitchBtn.disabled = isSubtab;
    if (wasSubtab && !isSubtab) {
      triggerLobbyReturnFade();
    }
  }

  const panelActions = {
    openTab(tabId) {
      const { Panels } = getDeps();
      if (!TAB_TITLES[tabId]) return;
      collapseLobbyChat();
      state.activeTab = tabId;
      updateNavTabs();
      Panels.renderSubTab(tabId, state, panelActions);
    },
    openCharSwitch() {
      if (state.activeTab !== 'lobby') return;
      if (state.isSearching) {
        cancelSearch(true);
        showToast('매칭이 중단되었습니다.');
      }
      openCharacterCreate(true);
    },
    openCharSwitchFromAnywhere() {
      if (state.isSearching) {
        cancelSearch(true);
      }
      openCharacterCreate(true);
    },
    invitePartyMember(member) {
      return invitePartyMember(member);
    },
    kickPartyMember(nick) {
      return kickPartyMember(nick);
    },
    disbandParty() {
      disbandParty();
    },
    selectGuildRaid(raidId) {
      const { DATA } = getDeps();
      const raid = DATA.GUILD_RAIDS.find(r => r.id === raidId);
      if (!raid) return;
      state.guildRaidId = raid.id;
      if (!state.isSearching) {
        state.queueMode = 'guild_raid';
      }
      updateQueueModeUI();
      updatePlayCardContent();
      updateMatchmakingUI(false);
      showToast(`${raid.name} 선택`);
    },
    guildCheckIn() {
      const { sfx, Panels } = getDeps();
      if (!state.guild || state.guild.checkedIn) return;
      sfx.coin();
      state.guild.checkedIn = true;
      state.gold += 100;
      updateLobbyUI();
      Panels.renderSubTab('guild', state, panelActions);
      showToast('길드 출석 완료 (+100G)');
    },
    leaveGuild() {
      const { sfx, Panels } = getDeps();
      if (!state.guild) return;
      const gName = state.guild.name;
      sfx.cancel();
      state.guild = null;
      Panels.renderSubTab('guild', state, panelActions);
      showToast(`${gName} 탈퇴`);
    },
    joinDefaultGuild() {
      const { DATA, sfx, Panels } = getDeps();
      sfx.confirm();
      state.guild = cloneData(DATA.INITIAL_GUILD);
      Panels.renderSubTab('guild', state, panelActions);
      showToast(`${state.guild.name} 가입`);
    },
    createGuild(name) {
      const { sfx, Panels } = getDeps();
      const trimmed = String(name || '').trim();
      if (trimmed.length < 2) {
        sfx.cancel();
        showToast('길드명은 2자 이상 입력하세요.');
        return;
      }
      sfx.confirm();
      state.guild = {
        name: trimmed,
        level: 1,
        maxMembers: 20,
        checkedIn: false,
        members: []
      };
      Panels.renderSubTab('guild', state, panelActions);
      showToast(`'${trimmed}' 창설`);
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
        showToast(`${d.name} 선택`);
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
      showToast(`${item.name} 구매`);
    },
    claimMail() {
      const { sfx } = getDeps();
      sfx.coin();
      state.mailClaimed = true;
      state.gold += 500;
      updateLobbyUI();
      showToast('우편 보상 +500G 수령');
    },
    addFriend(nick) {
      const { sfx } = getDeps();
      const clean = String(nick || '').trim();
      if (clean.length < 2) {
        sfx.cancel();
        showToast('닉네임은 2자 이상 입력해 주세요.');
        return false;
      }
      if (clean === (state.nickname || '').trim()) {
        sfx.cancel();
        showToast('본인은 추가할 수 없습니다.');
        return false;
      }
      if ((state.friends || []).some(f => f.nick === clean)) {
        sfx.cancel();
        showToast('이미 등록된 친구입니다.');
        return false;
      }
      const pool = ['fighter', 'ranger', 'wizard', 'rogue'];
      const clsId = pool[Math.floor(Math.random() * pool.length)];
      state.friends.unshift({
        id: 'fr_' + Date.now(),
        nick: clean,
        classId: clsId,
        level: Math.max(1, state.level + Math.floor(Math.random() * 5)),
        online: true,
        status: '선술집 대기 중'
      });
      sfx.confirm();
      updateLobbyUI();
      showToast(`${clean}님을 친구로 추가했습니다.`);
      return true;
    },
    removeFriend(id) {
      const idx = (state.friends || []).findIndex(f => f.id === id);
      if (idx < 0) return;
      const removed = state.friends.splice(idx, 1)[0];
      updateLobbyUI();
      showToast(`${removed.nick}님을 친구에서 삭제했습니다.`);
    },
    acceptFriendRequest(id) {
      const { sfx } = getDeps();
      const idx = (state.friendRequests || []).findIndex(r => r.id === id);
      if (idx < 0) return;
      const req = state.friendRequests.splice(idx, 1)[0];
      if (!(state.friends || []).some(f => f.nick === req.nick)) {
        state.friends.unshift({
          id: 'fr_' + Date.now(),
          nick: req.nick,
          classId: req.classId,
          level: req.level,
          online: true,
          status: '방금 친구가 됨'
        });
      }
      sfx.confirm();
      updateLobbyUI();
      showToast(`${req.nick}님과 친구가 되었습니다.`);
    },
    declineFriendRequest(id) {
      const { sfx } = getDeps();
      const idx = (state.friendRequests || []).findIndex(r => r.id === id);
      if (idx < 0) return;
      const req = state.friendRequests.splice(idx, 1)[0];
      sfx.cancel();
      updateLobbyUI();
      showToast(`${req.nick}님의 요청을 거절했습니다.`);
    },
    enterFullscreen() {
      userDisabledFullscreen = false;
      requestFullscreenAndLandscape();
    },
    exitFullscreen() {
      userDisabledFullscreen = true;
      exitFullscreenSafe();
    },
    notify(msg) {
      showToast(msg);
    },
    logout() {
      markIntentionalFsExit();
      closeTopMenu();
      cancelSearch(true);
      state.party = [];
      state.queueMode = 'solo';
      showScreen('screen-login');
      showToast('로그아웃되었습니다.');
    }
  };

  function bindLobbyEvents() {
    const { sfx, Panels } = getDeps();

    bindReliableTap(document.getElementById('btn-profile-switch'), () => {
      if (state.activeTab !== 'lobby') return;
      closeTopMenu();
      sfx.click();
      panelActions.openCharSwitch();
    });

    const partyOpenBtn = document.getElementById('btn-party-open');
    if (partyOpenBtn) {
      bindReliableTap(partyOpenBtn, () => {
        closeTopMenu();
        if (state.isSearching || state.isEnteringDungeon) {
          sfx.cancel();
          showToast('매칭 중에는 파티를 변경할 수 없습니다.');
          return;
        }
        sfx.click();
        Panels.openPartyInviteModal(state, panelActions);
      });
    }

    const lmbCancelBtn = document.getElementById('btn-lmb-cancel');
    if (lmbCancelBtn) {
      bindReliableTap(lmbCancelBtn, () => {
        cancelSearch(false);
      });
    }

    document.querySelectorAll('#queue-mode-toggle .mode-seg-btn').forEach(btn => {
      bindReliableTap(btn, () => {
        closeTopMenu();
        setQueueMode(btn.dataset.mode);
      });
    });

    const openPlaySelector = () => {
      if (state.isSearching || state.isEnteringDungeon) return;
      closeTopMenu();
      sfx.click();
      if (state.queueMode === 'guild_raid') {
        Panels.openGuildRaidModal(state, panelActions);
      } else {
        Panels.openDungeonModal(state, panelActions);
      }
    };
    bindReliableTap(document.getElementById('match-dungeon-preview'), openPlaySelector);

    bindReliableTap(document.getElementById('btn-match-action'), () => {
      closeTopMenu();
      if (state.isSearching) {
        cancelSearch(false);
      } else if (state.queueMode === 'guild_raid') {
        sfx.click();
        showToast('길드 레이드는 추후 업데이트 예정입니다.');
      } else {
        startSearch();
      }
    });

    const playerSeat = document.getElementById('lobby-player-seat');
    if (playerSeat) {
      bindReliableTap(playerSeat, () => {
        if (state.activeTab !== 'lobby') return;
        closeTopMenu();
        sfx.click();
        triggerSeatSpeech(playerSeat, state.classId || 'fighter');
      });
    }

    const subtabBackdrop = document.getElementById('subtab-backdrop');
    if (subtabBackdrop) {
      bindReliableTap(subtabBackdrop, () => {
        if (state.activeTab === 'lobby') return;
        closeTopMenu();
        if (sfx.scrollClose) sfx.scrollClose(); else sfx.tab();
        panelActions.openTab('lobby');
      });
    }

    document.querySelectorAll('#dnd-lobby-app .nav-tab').forEach(tab => {
      bindReliableTap(tab, () => {
        closeTopMenu();
        const clicked = tab.dataset.tab;
        const wasLobby = state.activeTab === 'lobby';
        const next = (clicked === state.activeTab) ? 'lobby' : clicked;
        collapseLobbyChat();
        if (next === 'lobby') {
          if (sfx.scrollClose) sfx.scrollClose(); else sfx.tab();
        } else if (wasLobby) {
          if (sfx.scrollUnfurl) sfx.scrollUnfurl(); else sfx.tab();
        } else {
          sfx.tab();
        }
        state.activeTab = next;
        updateNavTabs();
        Panels.renderSubTab(next, state, panelActions);
      });
    });

    const topMenuBtn = document.getElementById('btn-top-menu');
    if (topMenuBtn) {
      bindReliableTap(topMenuBtn, () => {
        sfx.click();
        toggleTopMenu();
      });
    }

    document.addEventListener('pointerdown', (e) => {
      if (!isTopMenuOpen()) return;
      const wrap = document.querySelector('.top-menu-wrap');
      if (wrap && !wrap.contains(e.target)) {
        closeTopMenu();
      }
    });

    bindReliableTap(document.getElementById('btn-mail'), () => {
      closeTopMenu();
      sfx.click();
      Panels.openMailModal(state, panelActions);
    });
    const friendsBtn = document.getElementById('btn-friends');
    if (friendsBtn) {
      bindReliableTap(friendsBtn, () => {
        closeTopMenu();
        sfx.click();
        Panels.openFriendsModal(state, panelActions);
      });
    }
    const patchBtn = document.getElementById('btn-lobby-patchnotes');
    if (patchBtn) {
      bindReliableTap(patchBtn, () => {
        closeTopMenu();
        sfx.click();
        Panels.openPatchNotesModal();
      });
    }
    bindReliableTap(document.getElementById('btn-settings'), () => {
      closeTopMenu();
      sfx.click();
      Panels.openSettingsModal(state, panelActions);
    });

    const backdrop = document.getElementById('modal-backdrop');
    let backdropDownOnSelf = false;
    backdrop.addEventListener('pointerdown', (e) => {
      backdropDownOnSelf = (e.target.id === 'modal-backdrop');
    });
    backdrop.addEventListener('pointercancel', () => {
      backdropDownOnSelf = false;
    });
    backdrop.addEventListener('click', (e) => {
      const wasDownOnSelf = backdropDownOnSelf;
      backdropDownOnSelf = false;
      if (!wasDownOnSelf || e.target.id !== 'modal-backdrop') return;
      const openedAt = (Panels && typeof Panels.getModalOpenedAt === 'function') ? Panels.getModalOpenedAt() : 0;
      if (performance.now() - openedAt < 350) return;
      sfx.click();
      armGhostClickShield(e.clientX, e.clientY);
      Panels.closeModal();
    });

    // Translucent floating lobby chat: calm expand on tap, keyboard-safe, 6s auto-collapse
    const chatBox = document.getElementById('lobby-mini-chat');
    const chatInput = document.getElementById('chat-input');
    const chatMessages = document.getElementById('chat-messages');
    const chatSendBtn = document.getElementById('btn-chat-send');
    let lastSendAt = 0;

    const submitChatMessage = (dismissKeyboard) => {
      if (!chatInput) return;
      lastChatActionAt = performance.now();
      const txt = chatInput.value.trim();
      if (!txt) {
        expandLobbyChat();
        return;
      }
      lastSendAt = performance.now();
      sfx.click();
      addChatLine(state.nickname || '모험가', txt, false);
      chatInput.value = '';
      expandLobbyChat(true);
      if (dismissKeyboard) {
        if (document.activeElement === chatInput) {
          chatInput.blur();
        }
        if (isTouchMobileDevice() && isFullscreenSupported() && !userDisabledFullscreen && !isFullscreenNow()) {
          requestFullscreenAndLandscape();
        }
      }
    };

    if (chatBox) {
      chatBox.addEventListener('pointerdown', () => {
        lastChatActionAt = performance.now();
        expandLobbyChat();
      });

      document.addEventListener('pointerdown', (e) => {
        if (!isLobbyChatExpanded()) return;
        if (performance.now() - lastChatActionAt < 500) return;
        if (!chatBox.contains(e.target)) {
          collapseLobbyChat();
        }
      });
    }

    if (chatSendBtn) {
      chatSendBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        submitChatMessage(true);
      });
    }

    if (chatMessages) {
      chatMessages.addEventListener('scroll', () => {
        if (isLobbyChatExpanded()) {
          lastChatActionAt = performance.now();
          scheduleLobbyChatCollapse();
        }
      }, { passive: true });
    }

    if (chatInput) {
      chatInput.addEventListener('focus', () => {
        if (chatBlurResetTimer) {
          clearTimeout(chatBlurResetTimer);
          chatBlurResetTimer = null;
        }
        lastChatActionAt = performance.now();
        document.body.classList.add('chat-typing');
        expandLobbyChat();
        clearLobbyChatTimer();
        syncChatKeyboardPosition();
        setTimeout(syncChatKeyboardPosition, 180);
        setTimeout(syncChatKeyboardPosition, 360);
      });
      chatInput.addEventListener('input', () => {
        lastChatActionAt = performance.now();
        if (!isLobbyChatExpanded()) expandLobbyChat();
        clearLobbyChatTimer();
      });
      chatInput.addEventListener('blur', () => {
        lastChatActionAt = performance.now();
        if (chatBlurResetTimer) clearTimeout(chatBlurResetTimer);
        chatBlurResetTimer = setTimeout(() => {
          chatBlurResetTimer = null;
          resetChatKeyboardLayout();
          resetViewportScroll();
          setTimeout(resetViewportScroll, 180);
          setTimeout(resetViewportScroll, 420);
          if (isLobbyChatExpanded()) {
            scheduleLobbyChatCollapse();
          }
        }, 100);
      });
    }

    document.getElementById('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (performance.now() - lastSendAt < 400) return;
      submitChatMessage(true);
    });

    const onViewportChange = () => {
      resetViewportScroll();
      if (document.body.classList.contains('chat-typing')) {
        syncChatKeyboardPosition();
      } else {
        stableViewportH = window.innerHeight || stableViewportH;
      }
    };
    window.addEventListener('resize', onViewportChange, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', onViewportChange, { passive: true });
      window.visualViewport.addEventListener('scroll', onViewportChange, { passive: true });
    }
  }

  // ===== EXPANDABLE LOBBY CHAT & KEYBOARD STABILITY HELPERS =====
  function resetViewportScroll() {
    try {
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement) {
        if (document.documentElement.scrollLeft !== 0) document.documentElement.scrollLeft = 0;
        if (document.documentElement.scrollTop !== 0) document.documentElement.scrollTop = 0;
      }
      if (document.body) {
        if (document.body.scrollLeft !== 0) document.body.scrollLeft = 0;
        if (document.body.scrollTop !== 0) document.body.scrollTop = 0;
      }
    } catch (_) {}
  }

  function syncChatKeyboardPosition() {
    const chatBox = document.getElementById('lobby-mini-chat');
    if (!chatBox || !document.body.classList.contains('chat-typing')) return;
    resetViewportScroll();
    const vv = window.visualViewport;
    const winH = window.innerHeight || 0;
    const visH = vv ? vv.height : winH;
    const kbHeight = vv ? Math.max(0, winH - vv.height - vv.offsetTop) : 0;

    if (kbHeight > 40) {
      chatBox.classList.add('kb-floating');
      const bottomOffset = Math.round(kbHeight + 8);
      const maxH = Math.max(88, Math.round(visH - 16));
      chatBox.style.setProperty('--chat-kb-bottom', `${bottomOffset}px`);
      chatBox.style.setProperty('--chat-kb-max-h', `${maxH}px`);
    } else {
      chatBox.classList.remove('kb-floating');
      chatBox.style.removeProperty('--chat-kb-bottom');
      chatBox.style.removeProperty('--chat-kb-max-h');
    }
  }

  function resetChatKeyboardLayout() {
    document.body.classList.remove('chat-typing');
    const chatBox = document.getElementById('lobby-mini-chat');
    if (chatBox) {
      chatBox.classList.remove('kb-floating');
      chatBox.style.removeProperty('--chat-kb-bottom');
      chatBox.style.removeProperty('--chat-kb-max-h');
    }
    resetViewportScroll();
  }

  function isLobbyChatExpanded() {
    const chatBox = document.getElementById('lobby-mini-chat');
    return !!(chatBox && chatBox.classList.contains('expanded'));
  }

  function clearLobbyChatTimer() {
    if (lobbyChatCollapseTimer) {
      clearTimeout(lobbyChatCollapseTimer);
      lobbyChatCollapseTimer = null;
    }
  }

  function scrollChatToBottom() {
    const box = document.getElementById('chat-messages');
    if (box) box.scrollTop = box.scrollHeight;
  }

  function collapseLobbyChat() {
    clearLobbyChatTimer();
    if (chatBlurResetTimer) {
      clearTimeout(chatBlurResetTimer);
      chatBlurResetTimer = null;
    }
    resetChatKeyboardLayout();
    const lobbyScreen = document.getElementById('screen-lobby');
    if (lobbyScreen) lobbyScreen.classList.remove('chat-is-expanded');
    const chatBox = document.getElementById('lobby-mini-chat');
    if (!chatBox) return;
    chatBox.classList.remove('expanded');
    scrollChatToBottom();
    requestAnimationFrame(scrollChatToBottom);
    setTimeout(scrollChatToBottom, 220);
    setTimeout(scrollChatToBottom, 500);
  }

  function scheduleLobbyChatCollapse(force) {
    clearLobbyChatTimer();
    const input = document.getElementById('chat-input');
    if (!force && input && document.activeElement === input) return;
    lobbyChatCollapseTimer = setTimeout(() => {
      lobbyChatCollapseTimer = null;
      const inp = document.getElementById('chat-input');
      if (inp && document.activeElement === inp) return;
      collapseLobbyChat();
    }, CHAT_COLLAPSE_DELAY);
  }

  function expandLobbyChat(forceSchedule) {
    const chatBox = document.getElementById('lobby-mini-chat');
    if (!chatBox) return;
    const lobbyScreen = document.getElementById('screen-lobby');
    if (lobbyScreen) lobbyScreen.classList.add('chat-is-expanded');
    if (!chatBox.classList.contains('expanded')) {
      chatBox.classList.add('expanded');
      requestAnimationFrame(scrollChatToBottom);
      setTimeout(scrollChatToBottom, 260);
      setTimeout(scrollChatToBottom, 500);
    }
    scheduleLobbyChatCollapse(forceSchedule);
  }

  function addChatLine(sender, text, isSystem) {
    const { Panels } = getDeps();
    const box = document.getElementById('chat-messages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = `chat-line ${isSystem ? 'sys' : ''}`;
    div.innerHTML = isSystem
      ? `[${Panels.escapeHtml(sender)}] ${Panels.escapeHtml(text)}`
      : `<span class="nick">${Panels.escapeHtml(sender)}</span>${Panels.escapeHtml(text)}`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    requestAnimationFrame(scrollChatToBottom);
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
    getProfile,
    requestFullscreenAndLandscape
  };
})();
