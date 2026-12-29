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

  function classMeta(DATA, classId) {
    return DATA.CLASSES.find(c => c.id === classId) || DATA.CLASSES[0];
  }

  function attachSubtabClose(layer, actions, sfx) {
    const head = layer.querySelector('.subtab-head');
    if (!head || head.querySelector('.subtab-close-btn')) return;
    const h3 = head.querySelector('h3');
    const extras = Array.from(head.children).filter(el => el !== h3);
    const rightWrap = document.createElement('div');
    rightWrap.className = 'subtab-head-right';
    extras.forEach(el => rightWrap.appendChild(el));
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'subtab-close-btn';
    closeBtn.title = '로비로 돌아가기';
    closeBtn.setAttribute('aria-label', '로비로 돌아가기');
    closeBtn.textContent = '×';
    rightWrap.appendChild(closeBtn);
    head.appendChild(rightWrap);
    bindPanelTap(closeBtn, () => {
      if (sfx.scrollClose) sfx.scrollClose(); else sfx.tab();
      if (actions.openTab) actions.openTab('lobby');
    }, false);
  }

  function renderSubTab(tabId, state, actions) {
    const { ASSETS, DATA, sfx } = getDeps();
    const outer = document.getElementById('subtab-layer');
    const layer = document.getElementById('subtab-sheet') || outer;
    if (!outer) return;
    if (tabId === 'lobby') {
      outer.classList.add('hidden');
      outer.classList.remove('is-unfurling', 'is-switching');
      delete outer.dataset.scrollTab;
      layer.innerHTML = '';
      return;
    }

    const wasHidden = outer.classList.contains('hidden');
    const prevTab = outer.dataset.scrollTab || '';
    outer.dataset.scrollTab = tabId;
    outer.classList.remove('hidden');
    if (wasHidden) {
      outer.classList.remove('is-unfurling', 'is-switching');
      void outer.offsetWidth;
      outer.classList.add('is-unfurling');
    } else if (prevTab && prevTab !== tabId) {
      outer.classList.remove('is-unfurling', 'is-switching');
      void outer.offsetWidth;
      outer.classList.add('is-switching');
    }
    try {

    if (tabId === 'stash') {
      const invSlots = padSlots(state.inventory, 12);
      const stashSlots = padSlots(state.stash, 12);
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>보관함</h3>
          <span class="sub-gold">${state.gold.toLocaleString()} G</span>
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
            <span>아이템 선택 시 정보 표시</span>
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

    if (tabId === 'class') {
      const cls = classMeta(DATA, state.classId);
      const fullHeroSrc = (ASSETS.classes && ASSETS.classes[cls.id]) || (ASSETS.portraits && ASSETS.portraits[cls.id]) || '';
      layer.innerHTML = `
        <div class="subtab-head">
          <h3>클래스 <span class="sub-note">${cls.name} · ${cls.role}</span></h3>
        </div>
        <div class="subtab-body compact-body class-open-body">
          <div class="class-open-stage">
            <div class="class-hero-stage" aria-label="${cls.name}">
              <div class="stage-torch-halo" aria-hidden="true"></div>
              <div class="stage-character-rig class-hero-rig">
                <img src="${fullHeroSrc}" alt="${cls.name}" draggable="false" />
              </div>
              <div class="stage-nameplate">
                <span class="sn-role">${cls.role}</span>
                <strong class="sn-name">${cls.name}</strong>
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

            <aside class="class-stats-panel">
              <div class="csp-heading">전투 능력치</div>
              <div class="stat-list compact-stat-list">
                ${renderMiniStat('체력', cls.stats.hp)}
                ${renderMiniStat('공격', cls.stats.atk)}
                ${renderMiniStat('민첩', cls.stats.agi)}
                ${renderMiniStat('마법', cls.stats.mag)}
              </div>
              <button type="button" id="btn-class-tab-switch" class="btn-arcade btn-gold class-switch-cta">캐릭터 교체</button>
            </aside>
          </div>
        </div>
      `;
      bindPanelTap(layer.querySelector('#btn-class-tab-switch'), () => {
        sfx.click();
        if (actions.openCharSwitchFromAnywhere) actions.openCharSwitchFromAnywhere();
      }, false);
      return;
    }

    if (tabId === 'shop') {
      const items = DATA.SHOP_ITEMS || [];
      if (!state.selectedShopId || !items.some(i => i.id === state.selectedShopId)) {
        state.selectedShopId = items[0] ? items[0].id : null;
      }
      const sel = items.find(i => i.id === state.selectedShopId) || items[0];
      const getOwnedQty = (name) => {
        const hit = (state.stash || []).find(s => s.name === name);
        return hit ? (hit.qty || 1) : 0;
      };
      const owned = sel ? getOwnedQty(sel.name) : 0;
      const canAfford = sel ? (state.gold >= sel.price) : false;
      const merchantSrc = (ASSETS.npcs && ASSETS.npcs.merchant) || '';
      const ITEM_LINES = {
        shop_hp: '던전 바닥에서 목숨을 살리는 건 결국 물약 한 병이라오.',
        shop_mp: '마력이 마르면 지팡이도 그저 몽둥이일 뿐이지.',
        shop_key: '잠긴 궤짝 뒤엔 늘 대박이 숨어 있다네.',
        shop_dagger: '흑철 날에 출혈까지… 눈썰미가 예사롭지 않군.',
        shop_shield: '살아 돌아와야 전리품도 챙기는 법이지.',
        shop_charm: '행운을 돈으로 살 수 있다면, 이거야말로 헐값이오.'
      };
      const NPC_CHATS = [
        '어서 오시오. 오늘 물건은 유독 빛이 곱다오.',
        '흥정은 사절이지만, 품질만큼은 선술집 최고라네.',
        '던전 들어가기 전에 주머니 든든히 채워 두시게.',
        '금화 냄새가 좋군… 귀한 물건 하나 골라 보시오.',
        '빈손으로 내려갔다간 고블린 밥이 되기 십상이지.'
      ];
      const npcQuote = state.shopNpcQuote || (sel && ITEM_LINES[sel.id]) || NPC_CHATS[0];

      layer.innerHTML = `
        <div class="subtab-head">
          <h3>상점 <span class="sub-note">선술집 잡화상</span></h3>
        </div>
        <div class="subtab-body compact-body shop-body-wrap">
          <div class="shop-open-stage">
            <div class="shop-npc-stage" id="shop-npc-tap" role="button" tabindex="0" aria-label="잡화상 베르나르">
              <div class="stage-torch-halo" aria-hidden="true"></div>
              <div class="stage-character-rig merchant-npc-rig">
                <img src="${merchantSrc}" alt="잡화상 베르나르" draggable="false" />
              </div>
              <div class="merchant-whisper">
                <span class="mw-name">잡화상 베르나르</span>
                <p id="merchant-quote-text" class="mw-quote">${escapeHtml(npcQuote)}</p>
              </div>
            </div>

            <div class="shop-tiles-grid">
              ${items.map(item => `
                <button type="button" class="shop-tile grade-${item.grade} ${sel && sel.id === item.id ? 'selected' : ''}" data-shop-select="${item.id}">
                  <span class="shop-tile-grade" style="color:${gradeColor(item.grade)};">${gradeKorean(item.grade)}</span>
                  <div class="shop-glyph-box" style="color:${item.color};">${item.glyph}</div>
                  <div class="shop-tile-name">${escapeHtml(item.name)}</div>
                  <div class="shop-tile-price">${item.price.toLocaleString()} G</div>
                </button>
              `).join('')}
            </div>

            ${sel ? `
              <aside class="shop-inspector">
                <div class="shop-insp-head">
                  <div class="shop-insp-icon" style="color:${sel.color};">${sel.glyph}</div>
                  <div class="shop-insp-title">
                    <span class="shop-grade-tag" style="color:${gradeColor(sel.grade)};">${gradeKorean(sel.grade)}</span>
                    <h4>${escapeHtml(sel.name)}</h4>
                  </div>
                </div>
                <div class="shop-insp-stat">${escapeHtml(sel.stat)}</div>
                <div class="shop-insp-meta">
                  <span>창고 보유 <strong>${owned}개</strong></span>
                  <span>소지 골드 <strong>${state.gold.toLocaleString()} G</strong></span>
                </div>
                <button type="button" id="btn-shop-buy-selected" class="btn-arcade btn-gold shop-insp-buy" ${canAfford ? '' : 'disabled'}>
                  ${canAfford ? `구매 · ${sel.price.toLocaleString()} G` : `골드 부족 (${sel.price.toLocaleString()} G)`}
                </button>
              </aside>
            ` : ''}
          </div>
        </div>
      `;

      const npcTap = layer.querySelector('#shop-npc-tap');
      if (npcTap) {
        bindPanelTap(npcTap, () => {
          sfx.click();
          state._npcIdx = ((state._npcIdx || 0) + 1) % NPC_CHATS.length;
          state.shopNpcQuote = NPC_CHATS[state._npcIdx];
          const qEl = layer.querySelector('#merchant-quote-text');
          if (qEl) qEl.textContent = state.shopNpcQuote;
        }, false);
      }

      layer.querySelectorAll('.shop-tile[data-shop-select]').forEach(tile => {
        bindPanelTap(tile, () => {
          sfx.click();
          state.selectedShopId = tile.dataset.shopSelect;
          state.shopNpcQuote = ITEM_LINES[state.selectedShopId] || NPC_CHATS[0];
          renderSubTab('shop', state, actions);
        }, true);
      });
      const buyBtn = layer.querySelector('#btn-shop-buy-selected');
      if (buyBtn && sel) {
        bindPanelTap(buyBtn, () => {
          actions.buyShopItem(sel);
        }, false);
      }
      return;
    }

    if (tabId === 'guild') {
      const g = state.guild;
      if (!g) {
        layer.innerHTML = `
          <div class="subtab-head">
            <h3>길드</h3>
            <span class="sub-note">미가입</span>
          </div>
          <div class="subtab-body compact-body">
            <div class="guild-empty-box">
              <h4>가입된 길드가 없습니다</h4>
              <div class="guild-empty-actions">
                <button type="button" id="btn-guild-rejoin" class="btn-arcade btn-gold">여명의 기사단 가입</button>
                <form id="guild-create-form" class="guild-create-form" autocomplete="off">
                  <input type="text" id="guild-create-input" maxlength="12" placeholder="새 길드명 (2자+)" />
                  <button type="submit" class="btn-arcade">창설</button>
                </form>
              </div>
            </div>
          </div>
        `;
        bindPanelTap(layer.querySelector('#btn-guild-rejoin'), () => {
          if (actions.joinDefaultGuild) actions.joinDefaultGuild();
        }, false);
        const cForm = layer.querySelector('#guild-create-form');
        if (cForm) {
          cForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const inp = layer.querySelector('#guild-create-input');
            const name = inp ? inp.value.trim() : '';
            if (actions.createGuild) actions.createGuild(name);
          });
        }
        return;
      }

      const myCls = classMeta(DATA, state.classId);
      const totalMembers = 1 + g.members.length;
      const partyNicks = new Set((state.party || []).map(m => m.nick));

      layer.innerHTML = `
        <div class="subtab-head">
          <h3>${escapeHtml(g.name)} <span class="sub-note">Lv.${g.level} · ${totalMembers}/${g.maxMembers}</span></h3>
          <button type="button" id="btn-guild-leave" class="sub-action-btn danger">탈퇴</button>
        </div>
        <div class="subtab-body compact-body">
          <div class="guild-layout">
            <div class="guild-info-col">
              <div class="guild-summary-card">
                <div class="guild-crest-row">
                  <span class="guild-crest">⚑</span>
                  <div>
                    <div class="guild-title-name">${escapeHtml(g.name)}</div>
                    <div class="guild-title-meta">Lv.${g.level} · 길드원 ${totalMembers}/${g.maxMembers}</div>
                  </div>
                </div>
                <button type="button" id="btn-guild-checkin" class="btn-arcade ${g.checkedIn ? '' : 'btn-gold'} guild-checkin-btn" ${g.checkedIn ? 'disabled' : ''}>
                  ${g.checkedIn ? '출석 완료' : '길드 출석 (+100G)'}
                </button>
              </div>

              <button type="button" id="btn-guild-tab-raid" class="guild-raid-shortcut">
                <div class="grs-top">
                  <strong>길드 레이드</strong>
                  <span class="grs-pill">준비 중</span>
                </div>
                <div class="grs-boss">지하 묘지의 대리치 · 미노타우로스</div>
              </button>
            </div>

            <div class="guild-members-col">
              <div class="guild-member-row me">
                <span class="gm-dot online"></span>
                <span class="gm-nick">${escapeHtml(state.nickname || '모험가')} <small>나</small></span>
                <span class="gm-cls">${myCls.name}</span>
                <span class="gm-role">길드장</span>
              </div>
              ${g.members.map(m => {
                const mc = classMeta(DATA, m.classId);
                const inParty = partyNicks.has(m.nick);
                return `
                  <div class="guild-member-row">
                    <span class="gm-dot ${m.online ? 'online' : ''}"></span>
                    <span class="gm-nick">${escapeHtml(m.nick)} <small>Lv.${m.level}</small></span>
                    <span class="gm-cls">${mc.name}</span>
                    ${m.online ? `
                      <button type="button" class="gm-invite-btn ${inParty ? 'joined' : ''}" data-gm-id="${m.id}" ${inParty ? 'disabled' : ''}>
                        ${inParty ? '파티 중' : '초대'}
                      </button>
                    ` : `<span class="gm-off">오프라인</span>`}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;

      bindPanelTap(layer.querySelector('#btn-guild-checkin'), () => {
        if (actions.guildCheckIn) actions.guildCheckIn();
      }, false);
      bindPanelTap(layer.querySelector('#btn-guild-tab-raid'), () => {
        sfx.click();
        openGuildRaidModal(state, actions);
      }, false);
      bindPanelTap(layer.querySelector('#btn-guild-leave'), () => {
        if (actions.leaveGuild) actions.leaveGuild();
      }, false);
      layer.querySelectorAll('.gm-invite-btn[data-gm-id]').forEach(btn => {
        bindPanelTap(btn, () => {
          const member = g.members.find(x => x.id === btn.dataset.gmId);
          if (!member) return;
          if (actions.invitePartyMember) {
            actions.invitePartyMember({ nick: member.nick, classId: member.classId, level: member.level });
            renderSubTab('guild', state, actions);
          }
        }, true);
      });
      return;
    }

    if (tabId === 'ranking') {
      const filter = state.rankFilter || 'score';
      const rows = DATA.RANKING_DATA[filter] || DATA.RANKING_DATA.score;
      const myClass = classMeta(DATA, state.classId).name;
      const myVal = filter === 'score'
        ? String(420 + state.totalKills * 10 + state.totalEscapes * 50)
        : (filter === 'kills' ? String(12 + state.totalKills) : String(state.totalEscapes));

      layer.innerHTML = `
        <div class="subtab-head">
          <h3>랭킹</h3>
          <span class="sub-note">시즌 1</span>
        </div>
        <div class="subtab-body compact-body">
          <div class="rank-layout">
            <div class="rank-filters">
              <button type="button" class="rank-filter-btn ${filter === 'score' ? 'active' : ''}" data-rf="score">점수</button>
              <button type="button" class="rank-filter-btn ${filter === 'kills' ? 'active' : ''}" data-rf="kills">킬</button>
              <button type="button" class="rank-filter-btn ${filter === 'escapes' ? 'active' : ''}" data-rf="escapes">탈출</button>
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
                <span class="rank-num" style="color:#38bdf8;">나</span>
                <span>${escapeHtml(state.nickname)}</span>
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
    } finally {
      attachSubtabClose(layer, actions, sfx);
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

  function openGuildRaidModal(state, actions) {
    const { ASSETS, DATA, sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
    const guildLabel = state.guild ? escapeHtml(state.guild.name) : '길드 미가입';
    let tempRaidId = state.guildRaidId || (DATA.GUILD_RAIDS[0] && DATA.GUILD_RAIDS[0].id);

    backdrop.innerHTML = `
      <div class="modal-box guild-raid-modal">
        <div class="modal-header">
          <h3>길드 레이드 <span class="sub-note">${guildLabel}</span></h3>
          <button type="button" class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-content">
          <div class="raid-grid">
            ${DATA.GUILD_RAIDS.map(r => `
              <div class="raid-card ${r.id === tempRaidId ? 'featured selected' : ''}" data-rid="${r.id}">
                <div class="raid-banner">
                  <img src="${ASSETS.dungeons[r.imgKey]}" alt="${r.name}">
                  <span class="raid-status-pill">${r.status}</span>
                </div>
                <div class="raid-card-body">
                  <h4>${r.name}</h4>
                  <div class="raid-foot">
                    <span class="raid-reward-line">${r.reward}</span>
                    <button type="button" class="btn-arcade raid-select-btn" data-rid="${r.id}">
                      ${r.id === tempRaidId ? '선택됨' : '선택'}
                    </button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="dungeon-modal-footer">
          <div class="dungeon-footer-summary">길드 전용 보스 토벌 · 추후 업데이트 예정</div>
          <button type="button" id="btn-guild-raid-close" class="btn-arcade btn-gold" style="min-height:36px;padding:6px 16px;font-size:12px;">닫기</button>
        </div>
      </div>
    `;

    markModalOpened();
    backdrop.classList.remove('hidden');

    bindPanelTap(backdrop.querySelector('#modal-close-btn'), closeModal, false);
    const selectBoss = (rid) => {
      sfx.confirm();
      if (actions.selectGuildRaid) actions.selectGuildRaid(rid);
      closeModal();
    };
    backdrop.querySelectorAll('.raid-card[data-rid]').forEach(card => {
      bindPanelTap(card, () => selectBoss(card.dataset.rid), true);
    });
    bindPanelTap(backdrop.querySelector('#btn-guild-raid-close'), () => {
      sfx.click();
      closeModal();
    }, false);
  }

  function openPartyInviteModal(state, actions) {
    const { DATA, sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
    const party = state.party || [];
    const partyCount = 1 + party.length;
    const partyNicks = new Set(party.map(m => m.nick));
    const myCls = classMeta(DATA, state.classId);

    const seenNicks = new Set();
    const candidates = [];
    DATA.PARTY_CANDIDATES.forEach(c => {
      if (!seenNicks.has(c.nick)) {
        seenNicks.add(c.nick);
        candidates.push(c);
      }
    });
    (state.friends || []).forEach(f => {
      if (!seenNicks.has(f.nick)) {
        seenNicks.add(f.nick);
        candidates.push({ id: f.id, nick: f.nick, classId: f.classId, level: f.level, tag: '친구' });
      }
    });

    backdrop.innerHTML = `
      <div class="modal-box compact party-invite-modal">
        <div class="modal-header">
          <h3>파티 관리 <span class="sub-note">${partyCount}/4</span></h3>
          <div class="modal-head-right">
            ${party.length > 0 ? `<button type="button" id="btn-modal-disband" class="sub-action-btn danger">해산</button>` : ''}
            <button type="button" class="modal-close" id="modal-close-btn">×</button>
          </div>
        </div>
        <div class="modal-content">
          ${party.length > 0 ? `
            <div class="party-current-strip">
              <span class="pcs-chip leader"><i style="background:${myCls.accent};"></i>${escapeHtml(state.nickname || '나')} ★</span>
              ${party.map(m => {
                const mc = classMeta(DATA, m.classId);
                return `<span class="pcs-chip"><i style="background:${mc.accent};"></i>${escapeHtml(m.nick)}<button type="button" class="pcs-x" data-kick-nick="${escapeHtml(m.nick)}" title="제외">×</button></span>`;
              }).join('')}
            </div>
          ` : ''}
          <form id="party-direct-form" class="party-direct-form" autocomplete="off">
            <input type="text" id="party-direct-nick" maxlength="12" placeholder="닉네임 초대" ${partyCount >= 4 ? 'disabled' : ''} />
            <button type="submit" class="btn-arcade btn-gold" ${partyCount >= 4 ? 'disabled' : ''}>초대</button>
          </form>
          <div class="party-cand-list">
            ${candidates.map(c => {
              const cls = classMeta(DATA, c.classId);
              const joined = partyNicks.has(c.nick);
              return `
                <div class="party-cand-row">
                  <span class="pc-dot" style="background:${cls.accent};"></span>
                  <span class="pc-name">${escapeHtml(c.nick)} <small>Lv.${c.level} ${cls.name}</small></span>
                  <span class="pc-tag">${c.tag}</span>
                  ${joined ? `
                    <button type="button" class="pc-btn kick" data-kick-nick="${escapeHtml(c.nick)}">추방</button>
                  ` : `
                    <button type="button" class="pc-btn invite" data-cand-id="${c.id}" ${partyCount >= 4 ? 'disabled' : ''}>초대</button>
                  `}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    markModalOpened();
    backdrop.classList.remove('hidden');

    bindPanelTap(backdrop.querySelector('#modal-close-btn'), closeModal, false);

    const disbandBtn = backdrop.querySelector('#btn-modal-disband');
    if (disbandBtn) {
      bindPanelTap(disbandBtn, () => {
        if (actions.disbandParty) actions.disbandParty();
        openPartyInviteModal(state, actions);
      }, false);
    }

    const directForm = backdrop.querySelector('#party-direct-form');
    if (directForm) {
      directForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = backdrop.querySelector('#party-direct-nick');
        const nick = inp ? inp.value.trim() : '';
        if (!nick) return;
        const ok = actions.invitePartyMember && actions.invitePartyMember({ nick, classId: 'fighter', level: state.level });
        if (ok) openPartyInviteModal(state, actions);
      });
    }

    backdrop.querySelectorAll('.pc-btn.invite[data-cand-id]').forEach(btn => {
      bindPanelTap(btn, () => {
        const c = candidates.find(x => x.id === btn.dataset.candId);
        if (!c) return;
        const ok = actions.invitePartyMember && actions.invitePartyMember({ nick: c.nick, classId: c.classId, level: c.level });
        if (ok) openPartyInviteModal(state, actions);
      }, true);
    });

    backdrop.querySelectorAll('[data-kick-nick]').forEach(btn => {
      bindPanelTap(btn, () => {
        sfx.cancel();
        if (actions.kickPartyMember) actions.kickPartyMember(btn.dataset.kickNick);
        openPartyInviteModal(state, actions);
      }, true);
    });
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
                  <div class="dungeon-card-meta">${d.boss} · ${d.reward}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="dungeon-modal-footer">
          <div id="dungeon-footer-summary" class="dungeon-footer-summary">
            <strong>${initial.name}</strong> · ${initial.reward}
          </div>
          <div class="dungeon-footer-actions">
            <button type="button" id="btn-dungeon-select-only" class="btn-arcade btn-gold" style="min-height:40px;padding:7px 20px;">선택</button>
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
          summaryEl.innerHTML = `<strong>${sel.name}</strong> · ${sel.reward}`;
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
    const fsLabel = isStandalone ? '앱 전체화면' : (!canFs ? '안내' : (isFs ? '해제' : '켜기'));

    backdrop.innerHTML = `
      <div class="modal-box compact">
        <div class="modal-header">
          <h3>설정</h3>
          <button type="button" class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-content">
          <div class="settings-list">
            <div class="setting-row">
              <span>효과음</span>
              <button type="button" id="btn-toggle-sfx" class="btn-arcade" style="min-height:36px;padding:6px 14px;font-size:12.5px;">
                ${sfx.enabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <div class="setting-row">
              <span>전체화면</span>
              <button type="button" id="btn-toggle-fs" class="btn-arcade" style="min-height:36px;padding:6px 14px;font-size:12.5px;" ${isStandalone ? 'disabled' : ''}>
                ${fsLabel}
              </button>
            </div>
            <div class="setting-row">
              <span>계정</span>
              <button type="button" id="btn-virtual-logout" class="btn-arcade btn-danger" style="min-height:36px;padding:6px 14px;font-size:12.5px;">로그아웃</button>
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
      if (sfxBtn) sfxBtn.textContent = sfx.enabled ? 'ON' : 'OFF';
      if (sfx.enabled) {
        sfx.click();
        if (sfx.startAmbience && document.body.classList.contains('in-lobby')) sfx.startAmbience();
      }
    }, true);
    bindPanelTap(backdrop.querySelector('#btn-toggle-fs'), () => {
      sfx.click();
      if (isStandalone) return;
      if (!canFs) {
        closeModal();
        if (actions.notify) {
          actions.notify("아이폰: Safari 공유 → '홈 화면에 추가' 후 실행");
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
            <div class="setting-row">
              <div>
                <strong style="color:#d9a64c;display:block;">개장 보상</strong>
                <span style="font-size:11.5px;color:#cbd5e1;">+500 G</span>
              </div>
              <button type="button" id="btn-claim-mail" class="btn-arcade ${state.mailClaimed ? '' : 'btn-gold'}" style="min-height:36px;padding:6px 14px;font-size:12px;" ${state.mailClaimed ? 'disabled' : ''}>
                ${state.mailClaimed ? '완료' : '수령'}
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

  function openFriendsModal(state, actions) {
    const { DATA, sfx } = getDeps();
    const backdrop = document.getElementById('modal-backdrop');
    const friends = state.friends || [];
    const reqs = state.friendRequests || [];
    const party = state.party || [];
    const partyCount = 1 + party.length;
    const partyNicks = new Set(party.map(m => m.nick));
    const onlineCnt = friends.filter(f => f.online).length;

    backdrop.innerHTML = `
      <div class="modal-box compact friends-modal">
        <div class="modal-header">
          <h3>친구 <span class="sub-note">온라인 ${onlineCnt}/${friends.length}</span></h3>
          <button type="button" class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-content">
          <form id="friend-add-form" class="party-direct-form" autocomplete="off">
            <input type="text" id="friend-add-nick" maxlength="12" placeholder="친구 추가할 닉네임" />
            <button type="submit" class="btn-arcade btn-gold">추가</button>
          </form>

          ${reqs.length > 0 ? `
            <div class="friends-sec-title">받은 요청 (${reqs.length})</div>
            <div class="friends-req-list">
              ${reqs.map(r => {
                const cls = classMeta(DATA, r.classId);
                return `
                  <div class="friend-row req">
                    <span class="pc-dot" style="background:${cls.accent};"></span>
                    <span class="pc-name">${escapeHtml(r.nick)} <small>Lv.${r.level} ${cls.name}</small></span>
                    <div class="fr-actions">
                      <button type="button" class="pc-btn invite" data-accept-req="${r.id}">수락</button>
                      <button type="button" class="pc-btn kick" data-decline-req="${r.id}">거절</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}

          <div class="friends-sec-title">친구 목록 (${friends.length})</div>
          <div class="party-cand-list">
            ${friends.length === 0 ? `<div class="friends-empty">등록된 친구가 없습니다.</div>` : friends.map(f => {
              const cls = classMeta(DATA, f.classId);
              const joined = partyNicks.has(f.nick);
              return `
                <div class="friend-row ${f.online ? 'online' : 'offline'}">
                  <span class="fr-status-dot ${f.online ? 'on' : 'off'}"></span>
                  <div class="fr-info">
                    <div class="pc-name">${escapeHtml(f.nick)} <small>Lv.${f.level} ${cls.name}</small></div>
                    <div class="fr-sub">${escapeHtml(f.status || (f.online ? '접속 중' : '오프라인'))}</div>
                  </div>
                  <div class="fr-actions">
                    ${joined ? `
                      <span class="pc-tag in-party">파티중</span>
                    ` : `
                      <button type="button" class="pc-btn invite" data-fr-invite="${f.id}" ${(!f.online || partyCount >= 4 || state.isSearching) ? 'disabled' : ''}>파티초대</button>
                    `}
                    <button type="button" class="fr-del-btn" data-fr-del="${f.id}" title="친구 삭제">×</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    markModalOpened();
    backdrop.classList.remove('hidden');

    bindPanelTap(backdrop.querySelector('#modal-close-btn'), closeModal, false);

    const addForm = backdrop.querySelector('#friend-add-form');
    if (addForm) {
      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = backdrop.querySelector('#friend-add-nick');
        const nick = inp ? inp.value.trim() : '';
        if (!nick) return;
        const ok = actions.addFriend && actions.addFriend(nick);
        if (ok) openFriendsModal(state, actions);
      });
    }

    backdrop.querySelectorAll('[data-accept-req]').forEach(btn => {
      bindPanelTap(btn, () => {
        if (actions.acceptFriendRequest) actions.acceptFriendRequest(btn.dataset.acceptReq);
        openFriendsModal(state, actions);
      }, true);
    });

    backdrop.querySelectorAll('[data-decline-req]').forEach(btn => {
      bindPanelTap(btn, () => {
        if (actions.declineFriendRequest) actions.declineFriendRequest(btn.dataset.declineReq);
        openFriendsModal(state, actions);
      }, true);
    });

    backdrop.querySelectorAll('[data-fr-invite]').forEach(btn => {
      bindPanelTap(btn, () => {
        const f = friends.find(x => x.id === btn.dataset.frInvite);
        if (!f) return;
        const ok = actions.invitePartyMember && actions.invitePartyMember({ nick: f.nick, classId: f.classId, level: f.level });
        if (ok) openFriendsModal(state, actions);
      }, true);
    });

    backdrop.querySelectorAll('[data-fr-del]').forEach(btn => {
      bindPanelTap(btn, () => {
        sfx.cancel();
        if (actions.removeFriend) actions.removeFriend(btn.dataset.frDel);
        openFriendsModal(state, actions);
      }, true);
    });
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
          <h3>패치노트 ${pn ? escapeHtml(pn.CURRENT_VERSION) : ''}</h3>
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
          <button type="button" id="btn-patch-confirm" class="btn-arcade btn-gold" style="width:100%;min-height:40px;margin-top:10px;padding:8px;font-size:13px;">확인</button>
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
    openGuildRaidModal,
    openPartyInviteModal,
    openFriendsModal,
    openSettingsModal,
    openMailModal,
    openPatchNotesModal,
    closeModal,
    isModalOpen,
    getModalOpenedAt,
    escapeHtml
  };
})();
