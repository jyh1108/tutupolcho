window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.Panels = (function () {
  function getDeps() {
    return {
      ASSETS: window.Abyss.Lobby.Assets,
      DATA: window.Abyss.Lobby.Data,
      sfx: window.Abyss.Lobby.Sfx
    };
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
  }

  function padSlots(list, total) {
    const arr = [...list];
    while (arr.length < total) arr.push(null);
    return arr.slice(0, total);
  }

  function renderMiniStat(label, val) {
    return `
      <div class="stat-row compact-stat-row">
        <span class="stat-label">${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${val}%;"></div></div>
        <span class="stat-val">${val}</span>
      </div>
    `;
  }

  function gradeKorean(g) {
    return {
      common: '일반',
      uncommon: '고급',
      rare: '희귀',
      epic: '영웅',
      legendary: '전설',
      mythic: '신화'
    }[g] || '일반';
  }

  function gradeColor(g) {
    return {
      common: '#78716c',
      uncommon: '#22c55e',
      rare: '#38bdf8',
      epic: '#a855f7',
      legendary: '#d9a64c',
      mythic: '#ff4769'
    }[g] || '#78716c';
  }

  function renderSubTab(tabId, state, actions) {
    const { ASSETS, DATA, sfx } = getDeps();
    const layer = document.getElementById('subtab-layer');
    if (tabId === 'lobby') {
      layer.classList.add('hidden');
      layer.innerHTML = '';
      return;
    }

    layer.classList.remove('hidden');

    if (tabId === 'raid') {
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>레이드 <span class="sub-note">보스 토벌 · 준비 중</span></h3>
          <span class="sub-note">업데이트 예정</span>
        </div>
        <div class="subtab-body compact-body">
          <div class="raid-grid">
            <div class="raid-card featured">
              <div class="raid-banner">
                <img src="${ASSETS.dungeons.crypt}" alt="지하 묘지의 리치">
                <span class="raid-status-pill">COMING SOON</span>
              </div>
              <div class="raid-card-body">
                <h4>지하 묘지의 대리치</h4>
                <p>영혼 화로를 지키는 불사의 대마도사. 광역 저주와 탄막을 뚫고 토벌하세요.</p>
                <div class="raid-foot">
                  <span class="raid-reward-line">영웅~전설 무기 · +1,200G</span>
                  <button type="button" class="btn-arcade raid-soon-btn">준비 중</button>
                </div>
              </div>
            </div>
            <div class="raid-card">
              <div class="raid-banner">
                <img src="${ASSETS.dungeons.ruins}" alt="미궁의 미노타우로스">
                <span class="raid-status-pill">COMING SOON</span>
              </div>
              <div class="raid-card-body">
                <h4>붉은 일식의 미노타우로스</h4>
                <p>고대 폐허 중앙의 거대 괴수. 광폭화 돌진과 강타를 피해 약점을 공략하세요.</p>
                <div class="raid-foot">
                  <span class="raid-reward-line">전설~신화 유물 · +2,000G</span>
                  <button type="button" class="btn-arcade raid-soon-btn">준비 중</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
      layer.querySelectorAll('.raid-soon-btn').forEach(btn => {
        bindPanelTap(btn, () => {
          sfx.click();
          if (actions.notify) actions.notify('레이드 콘텐츠는 추후 업데이트 예정입니다.');
        }, true);
      });
      return;
    }

    if (tabId === 'class') {
      const cls = DATA.CLASSES.find(c => c.id === state.classId) || DATA.CLASSES[0];
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>클래스 정보 <span class="sub-note">장착 직업 · 던전 전투 연동</span></h3>
          <span class="sub-note">캐릭터 교체는 로비에서 가능</span>
        </div>
        <div class="subtab-body compact-body">
          <div class="class-tab-grid">
            <div class="class-summary-card">
              <div class="class-summary-top">
                <div class="class-portrait-frame">
                  <img src="${ASSETS.classes[cls.id]}" alt="${cls.name}">
                </div>
                <div class="class-summary-meta">
                  <div class="class-summary-name">${cls.name} <span>${cls.eng}</span></div>
                  <div class="class-summary-role">${cls.role}</div>
                </div>
              </div>
              <div class="stat-list compact-stat-list">
                ${renderMiniStat('체력', cls.stats.hp)}
                ${renderMiniStat('공격', cls.stats.atk)}
                ${renderMiniStat('민첩', cls.stats.agi)}
                ${renderMiniStat('마법', cls.stats.mag)}
              </div>
            </div>
            <div class="class-skills-list">
              ${cls.skills.map(s => `
                <div class="skill-item">
                  <div class="skill-item-top">
                    <span class="skill-tag">${s.tag}</span>
                    <strong>${s.name}</strong>
                  </div>
                  <p>${s.desc}</p>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (tabId === 'stash') {
      const invSlots = padSlots(state.inventory, 12);
      const stashSlots = padSlots(state.stash, 12);
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>보관함 <span class="sub-note">착용 장비 · 인벤토리 · 창고</span></h3>
          <span class="sub-note" style="color:#d9a64c;font-weight:800;">${state.gold.toLocaleString()} G</span>
        </div>
        <div class="subtab-body compact-body stash-body-wrap">
          <div class="stash-columns">
            <div class="stash-col">
              <div class="stash-col-title"><span>착용</span><span>${state.equipment.length}/6</span></div>
              <div class="equip-grid">
                ${state.equipment.map((it, idx) => `
                  <button type="button" class="item-slot grade-${it.grade}" data-src="equip" data-idx="${idx}">
                    <span class="item-glyph">${it.glyph}</span>
                    <span class="item-name">${escapeHtml(it.name)}</span>
                    <span class="item-qty" style="color:#a89b8c;">${it.slot}</span>
                  </button>
                `).join('')}
              </div>
            </div>
            <div class="stash-col">
              <div class="stash-col-title"><span>인벤토리</span><span>${state.inventory.length}/12</span></div>
              <div class="inv-grid">
                ${invSlots.map((it, idx) => it ? `
                  <button type="button" class="item-slot grade-${it.grade}" data-src="inv" data-idx="${idx}">
                    <span class="item-glyph" style="color:${it.color || '#f1f5f9'}">${it.glyph}</span>
                    <span class="item-name">${escapeHtml(it.name)}</span>
                    ${it.qty > 1 ? `<span class="item-qty">${it.qty}</span>` : ''}
                  </button>
                ` : `<div class="item-slot empty"></div>`).join('')}
              </div>
            </div>
            <div class="stash-col">
              <div class="stash-col-title"><span>창고</span><span>${state.stash.length}/12</span></div>
              <div class="inv-grid">
                ${stashSlots.map((it, idx) => it ? `
                  <button type="button" class="item-slot grade-${it.grade}" data-src="stash" data-idx="${idx}">
                    <span class="item-glyph" style="color:${it.color || '#f1f5f9'}">${it.glyph}</span>
                    <span class="item-name">${escapeHtml(it.name)}</span>
                    ${it.qty > 1 ? `<span class="item-qty">${it.qty}</span>` : ''}
                  </button>
                ` : `<div class="item-slot empty"></div>`).join('')}
              </div>
            </div>
          </div>
          <div id="stash-detail-bar" class="stash-detail-bar">
            <span>아이템 슬롯을 눌러 상세 능력치를 확인하세요.</span>
            <span style="color:#d9a64c;font-weight:800;">총 30슬롯</span>
          </div>
        </div>
      `;

      layer.querySelectorAll('.item-slot[data-src]').forEach(btn => {
        bindPanelTap(btn, () => {
          sfx.click();
          const src = btn.dataset.src;
          const idx = Number(btn.dataset.idx);
          const list = src === 'equip' ? state.equipment : (src === 'inv' ? state.inventory : state.stash);
          const item = list[idx];
          if (!item) return;
          const bar = layer.querySelector('#stash-detail-bar');
          bar.innerHTML = `
            <span><strong style="color:#ffffff;">${escapeHtml(item.name)}</strong> · ${escapeHtml(item.stat)}</span>
            <span style="color:${gradeColor(item.grade)};font-weight:800;">${gradeKorean(item.grade)}</span>
          `;
        }, true);
      });
      return;
    }

    if (tabId === 'shop') {
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>선술집 상점 <span class="sub-note">구매 시 보관함 지급</span></h3>
          <span style="font-size:12.5px;font-weight:900;color:#d9a64c;">보유 골드: ${state.gold.toLocaleString()} G</span>
        </div>
        <div class="subtab-body compact-body">
          <div class="shop-grid">
            ${DATA.SHOP_ITEMS.map(item => `
              <div class="shop-card">
                <div class="shop-card-top">
                  <div class="shop-glyph-box" style="color:${item.color};border-color:${gradeColor(item.grade)};">${item.glyph}</div>
                  <div class="shop-card-meta">
                    <h4>${item.name}</h4>
                    <p>${item.stat}</p>
                  </div>
                </div>
                <button type="button" class="btn-arcade btn-gold shop-buy-btn" data-shop-id="${item.id}">
                  ${item.price.toLocaleString()} G 구매
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      layer.querySelectorAll('.shop-buy-btn').forEach(btn => {
        bindPanelTap(btn, () => {
          const item = DATA.SHOP_ITEMS.find(i => i.id === btn.dataset.shopId);
          if (!item) return;
          actions.buyShopItem(item);
        }, true);
      });
      return;
    }

    if (tabId === 'ranking') {
      const filter = state.rankFilter || 'score';
      const rows = DATA.RANKING_DATA[filter] || DATA.RANKING_DATA.score;
      const myClass = (DATA.CLASSES.find(c => c.id === state.classId) || DATA.CLASSES[0]).name;
      const myVal = filter === 'score'
        ? String(420 + state.totalKills * 10 + state.totalEscapes * 50)
        : (filter === 'kills' ? `${12 + state.totalKills} 킬` : `${state.totalEscapes} 회`);

      layer.innerHTML = `
        <div class="subtab-head">
          <h3>탐험 랭킹 <span class="sub-note">시즌 1 리더보드</span></h3>
          <span class="sub-note">처치·탈출 기록 반영</span>
        </div>
        <div class="subtab-body compact-body">
          <div class="rank-layout">
            <div class="rank-filters">
              <button type="button" class="rank-filter-btn ${filter === 'score' ? 'active' : ''}" data-rf="score">랭크 점수</button>
              <button type="button" class="rank-filter-btn ${filter === 'kills' ? 'active' : ''}" data-rf="kills">플레이어 킬</button>
              <button type="button" class="rank-filter-btn ${filter === 'escapes' ? 'active' : ''}" data-rf="escapes">탈출 횟수</button>
            </div>
            <div class="rank-table">
              ${rows.map(r => `
                <div class="rank-row ${r.rank === 1 ? 'top1' : ''}">
                  <span class="rank-num">#${r.rank}</span>
                  <span>${r.nick}</span>
                  <span class="rank-cls">${r.cls}</span>
                  <span class="rank-val">${r.value}</span>
                </div>
              `).join('')}
              <div class="rank-row me">
                <span class="rank-num" style="color:#38bdf8;">내 순위</span>
                <span>${escapeHtml(state.nickname)} (나)</span>
                <span class="rank-cls">${myClass}</span>
                <span class="rank-val">${myVal}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      layer.querySelectorAll('.rank-filter-btn').forEach(btn => {
        bindPanelTap(btn, () => {
          sfx.tab();
          state.rankFilter = btn.dataset.rf;
          renderSubTab('ranking', state, actions);
        }, true);
      });
    }
  }

  let modalOpenedAt = 0;

  function markModalOpened() {
    modalOpenedAt = performance.now();
  }

  function getModalOpenedAt() {
    return modalOpenedAt;
  }

  function bindPanelTap(el, handler, scrollSafe) {
    if (!el) return;
    if (window.Abyss && window.Abyss.Lobby && typeof window.Abyss.Lobby.bindTap === 'function') {
      window.Abyss.Lobby.bindTap(el, handler, { scrollSafe: !!scrollSafe });
    } else {
      el.addEventListener('click', handler);
    }
  }

  function openDungeonModal(state, actions) {
    const { ASSETS, DATA, sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
    let tempId = state.dungeonId;

    const getSelected = () => DATA.DUNGEONS.find(d => d.id === tempId) || DATA.DUNGEONS[0];
    const initial = getSelected();

    backdrop.innerHTML = `
      <div class="modal-box dungeon-select-modal">
        <div class="modal-header">
          <h3>던전 선택</h3>
          <button type="button" class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-content">
          <div class="dungeon-modal-grid">
            ${DATA.DUNGEONS.map(d => `
              <div class="dungeon-card ${d.id === tempId ? 'selected' : ''}" data-did="${d.id}">
                <img src="${ASSETS.dungeons[d.id]}" alt="${d.name}">
                <div class="dungeon-card-body">
                  <div class="dungeon-card-top">
                    <strong>${d.name}</strong>
                    <span class="diff-pill" style="color:${d.diffColor};">${d.difficulty}</span>
                  </div>
                  <div class="dungeon-card-meta">${d.players}</div>
                  <div class="dungeon-card-desc">${d.desc}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="dungeon-modal-footer">
          <div id="dungeon-footer-summary" class="dungeon-footer-summary">
            선택: <strong>${initial.name}</strong> · ${initial.reward}
          </div>
          <div class="dungeon-footer-actions">
            <button type="button" id="btn-dungeon-select-only" class="btn-arcade btn-gold" style="min-height:42px;padding:8px 18px;">이 던전 선택</button>
          </div>
        </div>
      </div>
    `;

    markModalOpened();
    backdrop.classList.remove('hidden');

    bindPanelTap(backdrop.querySelector('#modal-close-btn'), closeModal, false);
    const cards = backdrop.querySelectorAll('.dungeon-card');
    const summaryEl = backdrop.querySelector('#dungeon-footer-summary');

    cards.forEach(card => {
      bindPanelTap(card, () => {
        sfx.click();
        tempId = card.dataset.did;
        cards.forEach(c => c.classList.toggle('selected', c.dataset.did === tempId));
        const sel = getSelected();
        if (summaryEl) {
          summaryEl.innerHTML = `선택: <strong>${sel.name}</strong> · ${sel.reward}`;
        }
      }, true);
    });

    bindPanelTap(backdrop.querySelector('#btn-dungeon-select-only'), () => {
      sfx.confirm();
      actions.selectDungeon(tempId, false);
      closeModal();
    }, false);
  }

  function openSettingsModal(state, actions) {
    const { sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
    const canFs = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled || document.mozFullScreenEnabled);
    const isStandalone = !!(window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement);
    const fsLabel = isStandalone ? '앱 전체화면 중' : (!canFs ? '사용법 보기' : (isFs ? '해제' : '전체화면'));

    backdrop.innerHTML = `
      <div class="modal-box compact">
        <div class="modal-header">
          <h3>설정 및 메뉴</h3>
          <button type="button" class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-content">
          <div class="settings-list">
            <div class="setting-row">
              <span>UI / 전투 효과음</span>
              <button type="button" id="btn-toggle-sfx" class="btn-arcade" style="min-height:38px;padding:7px 14px;font-size:12.5px;">
                ${sfx.enabled ? '켜짐 ON' : '꺼짐 OFF'}
              </button>
            </div>
            <div class="setting-row">
              <span>전체화면 전환</span>
              <button type="button" id="btn-toggle-fs" class="btn-arcade" style="min-height:38px;padding:7px 14px;font-size:12.5px;" ${isStandalone ? 'disabled' : ''}>
                ${fsLabel}
              </button>
            </div>
            <div class="setting-row">
              <span>가상 로그인 화면으로</span>
              <button type="button" id="btn-virtual-logout" class="btn-arcade btn-danger" style="min-height:38px;padding:7px 14px;font-size:12.5px;">로그아웃</button>
            </div>
          </div>
        </div>
      </div>
    `;
    markModalOpened();
    backdrop.classList.remove('hidden');

    bindPanelTap(backdrop.querySelector('#modal-close-btn'), closeModal, false);
    const sfxBtn = backdrop.querySelector('#btn-toggle-sfx');
    bindPanelTap(sfxBtn, () => {
      sfx.enabled = !sfx.enabled;
      if (window.Abyss && window.Abyss.Systems && window.Abyss.Systems.Audio) {
        window.Abyss.Systems.Audio.setEnabled(sfx.enabled);
      }
      if (window.Abyss && window.Abyss.Systems && window.Abyss.Systems.Storage) {
        const s = window.Abyss.Systems.Storage.get();
        if (s) {
          s.soundEnabled = sfx.enabled;
          window.Abyss.Systems.Storage.save();
        }
      }
      if (sfxBtn) sfxBtn.textContent = sfx.enabled ? '켜짐 ON' : '꺼짐 OFF';
      if (sfx.enabled) sfx.click();
    }, true);
    bindPanelTap(backdrop.querySelector('#btn-toggle-fs'), () => {
      sfx.click();
      if (isStandalone) return;
      if (!canFs) {
        closeModal();
        if (actions.notify) {
          actions.notify("아이폰은 Safari 공유(□↑) → '홈 화면에 추가' 후 가로로 돌리면 전체화면으로 실행됩니다.");
        }
        return;
      }
      const currentlyFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement);
      if (!currentlyFs) {
        if (actions.enterFullscreen) actions.enterFullscreen();
      } else if (actions.exitFullscreen) {
        actions.exitFullscreen();
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
      closeModal();
    }, true);
    bindPanelTap(backdrop.querySelector('#btn-virtual-logout'), () => {
      sfx.cancel();
      closeModal();
      actions.logout();
    }, true);
  }

  function openMailModal(state, actions) {
    const backdrop = document.getElementById('modal-backdrop');
    backdrop.innerHTML = `
      <div class="modal-box compact">
        <div class="modal-header">
          <h3>우편함</h3>
          <button type="button" class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-content">
          <div class="settings-list">
            <div class="setting-row" style="flex-direction:column;align-items:flex-start;gap:6px;">
              <div style="display:flex;width:100%;justify-content:space-between;align-items:center;">
                <strong style="color:#d9a64c;">겨울 선술집 개장 선물</strong>
                <span style="font-size:11px;color:#94a3b8;">운영자</span>
              </div>
              <p style="font-size:12px;color:#cbd5e1;font-weight:500;">다크 앤 던전 로비에 오신 것을 환영합니다. 따듯한 선술집에서 던전을 준비하세요.</p>
              <button type="button" id="btn-claim-mail" class="btn-arcade ${state.mailClaimed ? '' : 'btn-gold'}" style="width:100%;min-height:40px;padding:8px;font-size:12.5px;" ${state.mailClaimed ? 'disabled' : ''}>
                ${state.mailClaimed ? '수령 완료 (+500 골드)' : '보상 수령 (+500 골드)'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    markModalOpened();
    backdrop.classList.remove('hidden');
    bindPanelTap(backdrop.querySelector('#modal-close-btn'), closeModal, false);
    const claimBtn = backdrop.querySelector('#btn-claim-mail');
    if (!state.mailClaimed) {
      bindPanelTap(claimBtn, () => {
        actions.claimMail();
        closeModal();
      }, true);
    }
  }

  function openPatchNotesModal() {
    const { sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
    if (!backdrop) return;
    const pn = window.Abyss && window.Abyss.Data && window.Abyss.Data.PatchNotes;
    const notes = (pn && Array.isArray(pn.NOTES)) ? pn.NOTES : [];

    if (pn && window.Abyss.Systems && window.Abyss.Systems.Storage) {
      const s = window.Abyss.Systems.Storage.get();
      s.lastSeenPatch = pn.CURRENT_VERSION;
      window.Abyss.Systems.Storage.save();
    }
    const dot = document.getElementById('lobby-patch-dot');
    if (dot) dot.classList.add('hidden');

    backdrop.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <h3>📋 패치노트 ${pn ? escapeHtml(pn.CURRENT_VERSION) : ''}</h3>
          <button type="button" class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-content">
          <div class="lobby-patch-list">
            ${notes.map((note, idx) => `
              <div class="lobby-patch-card ${idx === 0 ? 'latest' : ''}">
                <div class="lobby-patch-head">
                  <span class="lobby-patch-ver">${escapeHtml(note.version)}</span>
                  <span class="lobby-patch-tag">${escapeHtml(note.tag)}</span>
                </div>
                <div class="lobby-patch-title">${escapeHtml(note.title)}</div>
                <ul class="lobby-patch-items">
                  ${(note.items || []).map(it => `<li>${escapeHtml(it)}</li>`).join('')}
                </ul>
              </div>
            `).join('')}
          </div>
          <button type="button" id="btn-patch-confirm" class="btn-arcade btn-gold" style="width:100%;min-height:42px;margin-top:10px;padding:9px;font-size:13px;">확인</button>
        </div>
      </div>
    `;

    markModalOpened();
    backdrop.classList.remove('hidden');
    const closeBtn = document.getElementById('modal-close-btn');
    const okBtn = document.getElementById('btn-patch-confirm');
    const doClose = () => { sfx.click(); closeModal(); };
    if (closeBtn) bindPanelTap(closeBtn, doClose, false);
    if (okBtn) bindPanelTap(okBtn, doClose, false);
  }

  function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.innerHTML = '';
  }

  function isModalOpen() {
    const backdrop = document.getElementById('modal-backdrop');
    return !!(backdrop && !backdrop.classList.contains('hidden'));
  }

  return {
    renderSubTab,
    openDungeonModal,
    openSettingsModal,
    openMailModal,
    openPatchNotesModal,
    closeModal,
    isModalOpen,
    getModalOpenedAt,
    escapeHtml
  };
})();
