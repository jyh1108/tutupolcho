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
      <div class="stat-row" style="font-size:11px;">
        <span class="stat-label">${label}</span>
        <div class="stat-track" style="height:7px;"><div class="stat-fill" style="width:${val}%;"></div></div>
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
      common: '#64748b',
      uncommon: '#22c55e',
      rare: '#38bdf8',
      epic: '#a855f7',
      legendary: '#f5b82e',
      mythic: '#ff4769'
    }[g] || '#64748b';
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
          <h3>레이드 <span class="sub-note">보스 토벌 콘텐츠 · 준비 중</span></h3>
          <span class="sub-note">업데이트 예정</span>
        </div>
        <div class="subtab-body">
          <div class="raid-grid">
            <div class="raid-card featured">
              <div class="raid-banner">
                <img src="${ASSETS.dungeons.crypt}" alt="지하 묘지의 리치">
                <span class="raid-status-pill">COMING SOON</span>
              </div>
              <div class="raid-card-body">
                <h4>지하 묘지의 대리치</h4>
                <p>심층 납골당의 영혼 화로를 지키는 불사의 대마도사. 광역 저주와 영혼 탄막을 뚫고 토벌해야 합니다.</p>
                <div class="raid-reward-line">예정 보상 · 영웅~전설 무기 · 골드 +1,200G</div>
                <button type="button" class="btn-arcade raid-soon-btn" style="width:100%;padding:7px;font-size:12px;">준비 중</button>
              </div>
            </div>
            <div class="raid-card">
              <div class="raid-banner">
                <img src="${ASSETS.dungeons.ruins}" alt="미궁의 미노타우로스">
                <span class="raid-status-pill">COMING SOON</span>
              </div>
              <div class="raid-card-body">
                <h4>붉은 일식의 미노타우로스</h4>
                <p>고대 폐허 중앙에서 깨어난 거대 괴수. 광폭화 돌진과 부채꼴 강타를 피해 약점을 공략하세요.</p>
                <div class="raid-reward-line">예정 보상 · 전설~신화 유물 · 골드 +2,000G</div>
                <button type="button" class="btn-arcade raid-soon-btn" style="width:100%;padding:7px;font-size:12px;">준비 중</button>
              </div>
            </div>
          </div>
        </div>
      `;
      layer.querySelectorAll('.raid-soon-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          sfx.click();
          if (actions.notify) actions.notify('레이드 콘텐츠는 추후 업데이트 예정입니다.');
        });
      });
      return;
    }

    if (tabId === 'class') {
      const cls = DATA.CLASSES.find(c => c.id === state.classId) || DATA.CLASSES[0];
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>클래스 정보 <span class="sub-note">현재 장착 직업 · 던전 전투 연동</span></h3>
          <button type="button" class="btn-arcade btn-gold" id="sub-open-switch" style="padding:6px 12px;font-size:12px;">캐릭터 교체</button>
        </div>
        <div class="subtab-body">
          <div class="class-tab-grid">
            <div class="class-summary-card">
              <img src="${ASSETS.classes[cls.id]}" alt="${cls.name}">
              <div style="text-align:center;">
                <div style="font-size:16px;font-weight:900;">${cls.name} <span style="font-size:11px;color:#f5b82e;">${cls.eng}</span></div>
                <div style="font-size:11.5px;color:#94a3b8;margin-top:2px;">${cls.role}</div>
              </div>
              <div class="stat-list" style="width:100%;">
                ${renderMiniStat('체력', cls.stats.hp)}
                ${renderMiniStat('공격', cls.stats.atk)}
                ${renderMiniStat('민첩', cls.stats.agi)}
                ${renderMiniStat('마법', cls.stats.mag)}
              </div>
            </div>
            <div class="class-skills-list">
              <div style="font-size:12.5px;font-weight:800;color:#94a3b8;">던전 전투 핵심 스킬</div>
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
      layer.querySelector('#sub-open-switch').addEventListener('click', () => {
        sfx.click();
        actions.openCharSwitch();
      });
      return;
    }

    if (tabId === 'stash') {
      const invSlots = padSlots(state.inventory, 12);
      const stashSlots = padSlots(state.stash, 12);
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>보관함 <span class="sub-note">착용 장비 · 인벤토리 · 창고</span></h3>
          <span class="sub-note">던전에서 획득한 전리품도 보관됩니다</span>
        </div>
        <div class="subtab-body" style="display:flex;flex-direction:column;">
          <div class="stash-columns" style="flex:1;">
            <div class="stash-col">
              <div class="stash-col-title"><span>착용 장비</span><span>${state.equipment.length} / 6</span></div>
              <div class="equip-grid">
                ${state.equipment.map((it, idx) => `
                  <button type="button" class="item-slot grade-${it.grade}" data-src="equip" data-idx="${idx}">
                    <span class="item-glyph">${it.glyph}</span>
                    <span class="item-name">${escapeHtml(it.name)}</span>
                    <span class="item-qty" style="color:#94a3b8;">${it.slot}</span>
                  </button>
                `).join('')}
              </div>
            </div>
            <div class="stash-col">
              <div class="stash-col-title"><span>인벤토리</span><span>${state.inventory.length} / 12</span></div>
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
              <div class="stash-col-title"><span>보관함 창고</span><span>${state.stash.length} / 12</span></div>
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
            <span>슬롯의 아이템을 클릭하면 능력치를 확인할 수 있습니다.</span>
            <span style="color:#f5b82e;font-weight:800;">보유 골드 ${state.gold.toLocaleString()} G</span>
          </div>
        </div>
      `;

      layer.querySelectorAll('.item-slot[data-src]').forEach(btn => {
        btn.addEventListener('click', () => {
          sfx.click();
          const src = btn.dataset.src;
          const idx = Number(btn.dataset.idx);
          const list = src === 'equip' ? state.equipment : (src === 'inv' ? state.inventory : state.stash);
          const item = list[idx];
          if (!item) return;
          const bar = layer.querySelector('#stash-detail-bar');
          bar.innerHTML = `
            <span><strong style="color:#ffffff;">${escapeHtml(item.name)}</strong> · ${escapeHtml(item.stat)}</span>
            <span style="color:#94a3b8;font-size:11px;">등급: ${gradeKorean(item.grade)}</span>
          `;
        });
      });
      return;
    }

    if (tabId === 'shop') {
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>선술집 상점 <span class="sub-note">보유 골드로 구매 가능</span></h3>
          <span style="font-size:13px;font-weight:900;color:#f5b82e;">보유 골드: ${state.gold.toLocaleString()} G</span>
        </div>
        <div class="subtab-body">
          <div class="shop-grid">
            ${DATA.SHOP_ITEMS.map(item => `
              <div class="shop-card">
                <div class="shop-card-top">
                  <div class="shop-glyph-box" style="color:${item.color};border-color:${gradeColor(item.grade)};">${item.glyph}</div>
                  <div>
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
        btn.addEventListener('click', () => {
          const item = DATA.SHOP_ITEMS.find(i => i.id === btn.dataset.shopId);
          if (!item) return;
          actions.buyShopItem(item);
        });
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
          <span class="sub-note">던전 처치·탈출 기록 반영</span>
        </div>
        <div class="subtab-body">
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
                  <span style="color:#94a3b8;font-size:12px;">${r.cls}</span>
                  <span class="rank-val">${r.value}</span>
                </div>
              `).join('')}
              <div class="rank-row me" style="margin-top:6px;">
                <span class="rank-num" style="color:#38bdf8;">내 순위</span>
                <span>${escapeHtml(state.nickname)} (나)</span>
                <span style="color:#94a3b8;font-size:12px;">${myClass}</span>
                <span class="rank-val">${myVal}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      layer.querySelectorAll('.rank-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          sfx.tab();
          state.rankFilter = btn.dataset.rf;
          renderSubTab('ranking', state, actions);
        });
      });
    }
  }

  function openDungeonModal(state, actions) {
    const { ASSETS, DATA, sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
    let tempId = state.dungeonId;

    function draw() {
      const selected = DATA.DUNGEONS.find(d => d.id === tempId) || DATA.DUNGEONS[0];
      backdrop.innerHTML = `
        <div class="modal-box">
          <div class="modal-header">
            <h3>던전 선택 · 탐색할 던전 고르기</h3>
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
                    <div style="font-size:10.5px;color:#cbd5e1;margin-top:auto;">${d.avgWait}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="dungeon-modal-footer">
            <div class="dungeon-footer-summary">
              선택됨: <strong>${selected.name}</strong> · ${selected.reward}
            </div>
            <div class="dungeon-footer-actions">
              <button type="button" id="btn-dungeon-select-only" class="btn-arcade">던전만 변경</button>
              <button type="button" id="btn-dungeon-search-now" class="btn-arcade btn-gold">선택 후 매칭 시작</button>
            </div>
          </div>
        </div>
      `;

      backdrop.classList.remove('hidden');

      backdrop.querySelector('#modal-close-btn').addEventListener('click', closeModal);
      backdrop.querySelectorAll('.dungeon-card').forEach(card => {
        card.addEventListener('click', () => {
          sfx.click();
          tempId = card.dataset.did;
          draw();
        });
      });

      backdrop.querySelector('#btn-dungeon-select-only').addEventListener('click', () => {
        sfx.confirm();
        actions.selectDungeon(tempId, false);
        closeModal();
      });

      backdrop.querySelector('#btn-dungeon-search-now').addEventListener('click', () => {
        sfx.searchStart();
        actions.selectDungeon(tempId, true);
        closeModal();
      });
    }

    draw();
  }

  function openSettingsModal(state, actions) {
    const { sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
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
              <button type="button" id="btn-toggle-sfx" class="btn-arcade" style="padding:5px 12px;font-size:12px;">
                ${sfx.enabled ? '켜짐 ON' : '꺼짐 OFF'}
              </button>
            </div>
            <div class="setting-row">
              <span>전체화면 전환</span>
              <button type="button" id="btn-toggle-fs" class="btn-arcade" style="padding:5px 12px;font-size:12px;">
                ${document.fullscreenElement ? '해제' : '전체화면'}
              </button>
            </div>
            <div class="setting-row">
              <span>캐릭터 변경</span>
              <button type="button" id="btn-set-switch" class="btn-arcade btn-gold" style="padding:5px 12px;font-size:12px;">직업 선택창</button>
            </div>
            <div class="setting-row">
              <span>가상 로그인 화면으로</span>
              <button type="button" id="btn-virtual-logout" class="btn-arcade btn-danger" style="padding:5px 12px;font-size:12px;">로그아웃</button>
            </div>
          </div>
        </div>
      </div>
    `;
    backdrop.classList.remove('hidden');

    backdrop.querySelector('#modal-close-btn').addEventListener('click', closeModal);
    backdrop.querySelector('#btn-toggle-sfx').addEventListener('click', (e) => {
      sfx.enabled = !sfx.enabled;
      if (window.Abyss && window.Abyss.Systems && window.Abyss.Systems.Audio) {
        window.Abyss.Systems.Audio.setEnabled(sfx.enabled);
      }
      e.currentTarget.textContent = sfx.enabled ? '켜짐 ON' : '꺼짐 OFF';
      if (sfx.enabled) sfx.click();
    });
    backdrop.querySelector('#btn-toggle-fs').addEventListener('click', () => {
      sfx.click();
      if (!document.fullscreenElement) {
        if (actions.enterFullscreen) actions.enterFullscreen();
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
      closeModal();
    });
    backdrop.querySelector('#btn-set-switch').addEventListener('click', () => {
      sfx.click();
      closeModal();
      actions.openCharSwitch();
    });
    backdrop.querySelector('#btn-virtual-logout').addEventListener('click', () => {
      sfx.cancel();
      closeModal();
      actions.logout();
    });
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
                <strong style="color:#f5b82e;">겨울 선술집 개장 선물</strong>
                <span style="font-size:11px;color:#94a3b8;">운영자</span>
              </div>
              <p style="font-size:12px;color:#cbd5e1;font-weight:500;">다크 앤 던전 로비에 오신 것을 환영합니다. 따듯한 선술집에서 던전을 준비하세요.</p>
              <button type="button" id="btn-claim-mail" class="btn-arcade ${state.mailClaimed ? '' : 'btn-gold'}" style="width:100%;padding:6px;font-size:12px;" ${state.mailClaimed ? 'disabled' : ''}>
                ${state.mailClaimed ? '수령 완료 (+500 골드)' : '보상 수령 (+500 골드)'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    backdrop.classList.remove('hidden');
    backdrop.querySelector('#modal-close-btn').addEventListener('click', closeModal);
    const claimBtn = backdrop.querySelector('#btn-claim-mail');
    if (!state.mailClaimed) {
      claimBtn.addEventListener('click', () => {
        actions.claimMail();
        closeModal();
      });
    }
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
    closeModal,
    isModalOpen,
    escapeHtml
  };
})();
