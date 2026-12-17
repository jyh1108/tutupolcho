/**
 * 2D Canvas 다크 판타지 렌더러 (v3.1: 확장 필드 + 2D 카메라 + 수동 조준선 + 포탈 연결선)
 */
window.Abyss.Systems.Renderer = (function () {
  const { Utils, Config, Systems } = window.Abyss;

  let canvas = null;
  let ctx = null;
  const camera = { x: 0, y: 0 };

  function init() {
    canvas = document.getElementById("game-canvas");
    ctx = canvas.getContext("2d");
  }

  function snapCamera(wx, wy) {
    camera.x = wx || 0;
    camera.y = wy || 0;
  }

  function updateCamera(target) {
    if (!target) {
      camera.x = 0;
      camera.y = 0;
      return;
    }
    // 부드러운 카메라 추적 + 방 외곽이 너무 비지 않도록 완만한 경계 제한
    const maxOffsetX = Math.max(0, Config.ARENA.RADIUS + 90 - Config.CANVAS_WIDTH * 0.5);
    const maxOffsetY = Math.max(0, Config.ARENA.RADIUS + 130 - Config.CANVAS_HEIGHT * 0.5);
    const desiredX = Utils.clamp(target.x, -maxOffsetX, maxOffsetX);
    const desiredY = Utils.clamp(target.y, -maxOffsetY, maxOffsetY);
    camera.x = Utils.lerp(camera.x, desiredX, 0.14);
    camera.y = Utils.lerp(camera.y, desiredY, 0.14);
  }

  function screenToWorld(clientX, clientY) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const isRotated = !!(Config.VIEWPORT && Config.VIEWPORT.isRotated);
    let normX, normY;
    if (isRotated) {
      normX = (clientY - rect.top) / rect.height;
      normY = (rect.right - clientX) / rect.width;
    } else {
      normX = (clientX - rect.left) / rect.width;
      normY = (clientY - rect.top) / rect.height;
    }
    const canvasX = normX * canvas.width;
    const canvasY = normY * canvas.height;
    return {
      x: canvasX - canvas.width / 2 + camera.x,
      y: canvasY - canvas.height / 2 + camera.y
    };
  }

  function render() {
    if (!ctx) return;
    const world = Systems.Combat.getWorld();
    const room = Systems.Combat.getActiveRoom();
    const localPlayer = Systems.PlayerManager.getLocalPlayer();

    updateCamera(localPlayer);

    const W = Config.CANVAS_WIDTH;
    const H = Config.CANVAS_HEIGHT;
    const t = world ? world.elapsed : performance.now() / 1000;

    // 1. 스크린 공간 외곽 암흑 배경
    ctx.fillStyle = "#06040c";
    ctx.fillRect(0, 0, W, H);

    // 2. 월드 공간 (카메라 적용)
    ctx.save();
    let shakeX = 0, shakeY = 0;
    if (world && world.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * world.shakeMag * 2;
      shakeY = (Math.random() - 0.5) * world.shakeMag * 2;
    }
    ctx.translate(W / 2 - camera.x + shakeX, H / 2 - camera.y + shakeY);

    drawArena(t, world ? world.stage.themeColor : "#4f2c7a", room);

    if (world && room && localPlayer) {
      drawPortals(room, localPlayer, t);
      drawTelegraphs(world.telegraphs);
      drawShockwaves(world.shockwaves);
      drawChests(room, t);
      drawDrops(room.drops);

      const roomPlayers = Systems.PlayerManager.getPlayersInRoom(room.id);
      roomPlayers.forEach((pl) => drawPlayer(pl, t));

      room.enemies.forEach((e) => drawMonster(e, t));
      if (room.boss) drawBoss(room.boss, t);

      drawLightningArcs(world.lightningArcs);
      drawBullets(world.playerBullets, world.enemyBullets);
      drawParticles(world.particles);
      drawChannelingOverlay(localPlayer);
      drawFloatTexts(world.floatTexts);
    }

    ctx.restore();

    // 3. 스크린 공간: 다크앤다커 횃불 비네팅 & 오프스크린 방향 안내 마커
    drawDungeonVignette(W, H);
    if (world && room && localPlayer) {
      drawOffscreenMarkers(room, localPlayer, W, H);
    }
  }

  function drawArena(time, themeColor, room) {
    const { CX, CY, RADIUS } = Config.ARENA;

    ctx.save();
    // 외벽 석조 성벽 링
    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS + 36, 0, Math.PI * 2);
    ctx.fillStyle = "#161122";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = room && room.type === "boss" ? "#7a2638" : "#3b3054";
    ctx.stroke();

    // 원형 던전 바닥 클리핑 + 석판 타일 패턴
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS, 0, Math.PI * 2);
    ctx.clip();

    const floorGrad = ctx.createRadialGradient(CX, CY, 30, CX, CY, RADIUS);
    floorGrad.addColorStop(0, room && room.type === "boss" ? "#341d2b" : "#2b243b");
    floorGrad.addColorStop(0.6, "#1d172b");
    floorGrad.addColorStop(1, "#110d1b");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(CX - RADIUS, CY - RADIUS, RADIUS * 2, RADIUS * 2);

    // 석판 격자 (넓은 방 이동 속도감 체감용)
    const tile = 68;
    ctx.strokeStyle = "rgba(180, 160, 210, 0.08)";
    ctx.lineWidth = 1.5;
    for (let x = -RADIUS; x <= RADIUS; x += tile) {
      ctx.beginPath(); ctx.moveTo(x, -RADIUS); ctx.lineTo(x, RADIUS); ctx.stroke();
    }
    for (let y = -RADIUS; y <= RADIUS; y += tile) {
      ctx.beginPath(); ctx.moveTo(-RADIUS, y); ctx.lineTo(RADIUS, y); ctx.stroke();
    }

    // 동심원 고대 룬 라인
    ctx.strokeStyle = "rgba(205, 168, 92, 0.22)";
    ctx.lineWidth = 2;
    [RADIUS - 6, RADIUS - 42, 300, 180, 86].forEach((r) => {
      ctx.beginPath(); ctx.arc(CX, CY, r, 0, Math.PI * 2); ctx.stroke();
    });

    ctx.strokeStyle = "rgba(205, 168, 92, 0.1)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * 86, CY + Math.sin(a) * 86);
      ctx.lineTo(CX + Math.cos(a) * (RADIUS - 42), CY + Math.sin(a) * (RADIUS - 42));
      ctx.stroke();
    }
    ctx.restore();

    // 외벽 16개 석조 기둥 & 횃불
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + Math.PI / 16;
      const px = CX + Math.cos(a) * (RADIUS + 18);
      const py = CY + Math.sin(a) * (RADIUS + 18);
      if (i % 2 === 0) {
        const fl = 8 + Math.sin(time * 8 + i * 1.7) * 2.5;
        ctx.save();
        ctx.shadowColor = "#ff7824"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#e8611a";
        ctx.beginPath(); ctx.arc(px, py, fl, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe078";
        ctx.beginPath(); ctx.arc(px, py, fl * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = "#2b233d";
        ctx.strokeStyle = "#51436e";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    ctx.strokeStyle = room && room.type === "boss" ? "#d62845" : themeColor;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(CX, CY, RADIUS + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawDungeonVignette(W, H) {
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.68);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(4, 2, 10, 0.56)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  // 넓은 방에서 화면 밖에 있는 보스/상자/포탈/더미 방향을 깔끔하게 표시
  function drawOffscreenMarkers(room, localPlayer, W, H) {
    const halfW = W / 2;
    const halfH = H / 2;
    const padX = 28;
    const padTop = 76;
    const padBot = 96;

    const markers = [];
    if (room.boss) {
      markers.push({ x: room.boss.x, y: room.boss.y, color: "#ff3355", label: "BOSS" });
    }
    room.chests.forEach((ch) => {
      if (!ch.opened) {
        markers.push({ x: ch.x, y: ch.y, color: ch.locked ? "#ff8296" : "#ffd859", label: ch.locked ? "🔒" : "📦" });
      }
    });
    Systems.Portal.getPortalsForRoom(room).forEach((pt) => {
      markers.push({
        x: pt.x, y: pt.y,
        color: pt.targetType === "boss" ? "#ff3b5c" : "#5be6ff",
        label: pt.targetType === "boss" ? "B" : pt.label
      });
    });

    markers.forEach((m) => {
      const sx = halfW + (m.x - camera.x);
      const sy = halfH + (m.y - camera.y);
      if (sx > padX && sx < W - padX && sy > padTop && sy < H - padBot) return;

      const ang = Math.atan2(sy - halfH, sx - halfW);
      const mx = Utils.clamp(sx, padX, W - padX);
      const my = Utils.clamp(sy, padTop, H - padBot);

      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = "rgba(12, 9, 24, 0.84)";
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // 방향 삼각 촉
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(11, -4.5); ctx.lineTo(11, 4.5); ctx.closePath(); ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#fff";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(m.label, 0, 3);
      ctx.restore();
    });
  }

  function drawPortals(room, localPlayer, time) {
    const portals = Systems.Portal.getPortalsForRoom(room);
    const ch = localPlayer.channeling;

    portals.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);

      const isChannelingThis = ch && ch.active && ch.dir === p.dir;
      let mainCol = "#45d8ff", subCol = "#96f0ff", label = `${p.label} 포탈`;
      if (p.targetType === "boss") {
        mainCol = "#ff2d55"; subCol = "#ff94a8"; label = "BOSS 포탈";
      } else if (p.targetCleared) {
        mainCol = "#52d988"; subCol = "#a8ffcb"; label = `${p.label} ✓`;
      }

      // 포탈 구역 바닥 영역 (이 원 안에 머물러야 포탈 이동 가능)
      ctx.fillStyle = isChannelingThis ? "rgba(96, 238, 255, 0.2)" : "rgba(69, 216, 255, 0.1)";
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();

      // 정확한 포탈 구역 경계선
      ctx.strokeStyle = isChannelingThis ? "#ffe56b" : mainCol;
      ctx.lineWidth = isChannelingThis ? 3 : 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      // 중앙 회전 소용돌이 코어
      ctx.save();
      ctx.shadowColor = mainCol;
      ctx.shadowBlur = isChannelingThis ? 26 : 16;
      ctx.rotate(time * (isChannelingThis ? 4.8 : 2.0));
      const coreR = p.radius * 0.62;
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, coreR);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.5, subCol);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, coreR, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // 채널링 진행 게이지 (포탈 구역 외곽선)
      if (isChannelingThis && ch.duration > 0) {
        const prog = Math.min(1, ch.elapsed / ch.duration);
        ctx.strokeStyle = "#ffe56b";
        ctx.shadowColor = "#ffe56b";
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.strokeText(label, 0, -p.radius - 10);
      ctx.fillText(label, 0, -p.radius - 10);
      ctx.restore();
    });
  }

  // 채널링 중 이동해도 포탈과 연결된 마력 선을 표시해 시각적 일관성 강화
  function drawChannelingTether(p, time) {
    const ch = p.channeling;
    if (!ch || !ch.active) return;
    ctx.save();
    ctx.strokeStyle = "rgba(110, 238, 255, 0.72)";
    ctx.shadowColor = "#5beeff";
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(ch.portalX, ch.portalY);
    ctx.stroke();
    ctx.restore();
  }

  function drawChannelingOverlay(p) {
    const ch = p.channeling;
    if (!ch || !ch.active) return;
    const prog = Math.min(1, ch.elapsed / Math.max(0.01, ch.duration));
    const rem = Math.max(0, ch.duration - ch.elapsed);

    ctx.save();
    ctx.translate(p.x, p.y - 56);
    const bw = 96, bh = 10;
    ctx.fillStyle = "rgba(10, 8, 22, 0.9)";
    ctx.strokeStyle = "#f4c96b";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

    ctx.fillStyle = "#5eeeff";
    ctx.fillRect(-bw / 2 + 1.5, -bh / 2 + 1.5, (bw - 3) * prog, bh - 3);

    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    const text = `포탈 이동 ${rem.toFixed(1)}s`;
    ctx.strokeText(text, 0, -10);
    ctx.fillStyle = "#ffe785";
    ctx.fillText(text, 0, -10);
    ctx.restore();
  }

  function drawChests(room) {
    const remaining = room.enemies.length + (room.boss ? 1 : 0);
    room.chests.forEach((ch) => {
      ctx.save();
      ctx.translate(ch.x, ch.y);
      const img = Systems.Assets.get("chest");
      const bob = ch.opened || ch.locked ? 0 : Math.sin(ch.pulse) * 3;

      if (ch.opened) {
        ctx.globalAlpha = 0.35;
        if (img) ctx.drawImage(img, -28, -28, 56, 56);
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = "#9d92b8";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("열림", 0, -30);
        ctx.restore();
        return;
      }

      if (ch.locked) {
        ctx.save();
        ctx.filter = "brightness(0.55) saturate(0.45)";
        if (img) ctx.drawImage(img, -32, -32, 64, 64);
        else { ctx.fillStyle = "#5c422a"; ctx.fillRect(-18, -14, 36, 26); }
        ctx.restore();

        ctx.strokeStyle = "rgba(255, 78, 96, 0.8)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(0, 0, ch.radius + 3, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "rgba(24, 10, 18, 0.92)";
        ctx.beginPath(); ctx.arc(0, -2, 13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ff6378";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🔒", 0, 3);

        ctx.font = "bold 11px sans-serif";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#000";
        const lockTxt = `잠김 (적 ${remaining})`;
        ctx.strokeText(lockTxt, 0, -34);
        ctx.fillStyle = "#ff8595";
        ctx.fillText(lockTxt, 0, -34);
      } else {
        ctx.shadowColor = ch.tier === "boss" ? "#ff57d2" : "#ffd85e";
        ctx.shadowBlur = 18;
        if (img) ctx.drawImage(img, -34, -34 + bob, 68, 68);
        else { ctx.fillStyle = "#e0a52c"; ctx.fillRect(-20, -14, 40, 28); }
        ctx.shadowBlur = 0;

        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#000";
        const openTxt = ch.tier === "boss" ? "보스 상자 열기" : "상자 열기";
        ctx.strokeText(openTxt, 0, -36);
        ctx.fillStyle = "#fff2a8";
        ctx.fillText(openTxt, 0, -36);
      }
      ctx.restore();
    });
  }

  function drawPlayer(p, time) {
    const cls = p.classData;
    p.afterimages.forEach((a) => {
      ctx.save();
      ctx.globalAlpha = a.life * 2.2;
      ctx.fillStyle = cls.ringColor;
      ctx.beginPath(); ctx.arc(a.x, a.y, 18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    ctx.save();
    ctx.translate(p.x, p.y);

    // 로컬 플레이어 수동 조준 방향 화살표 (수동 공격 방향을 직관적으로 확인)
    if (p.isLocal) {
      ctx.save();
      ctx.rotate(p.facing);
      ctx.fillStyle = cls.bulletColor;
      ctx.shadowColor = cls.bulletColor;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(42, 0);
      ctx.lineTo(31, -7);
      ctx.lineTo(34, 0);
      ctx.lineTo(31, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = p.isDummy ? "#ffae42" : cls.ringColor;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.82;
    ctx.beginPath(); ctx.ellipse(0, 18, 24, 12, 0, 0, Math.PI * 2); ctx.stroke();

    if (p.shield > 0) {
      ctx.strokeStyle = "#6be6ff";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath(); ctx.ellipse(0, 20, 22, 9, 0, 0, Math.PI * 2); ctx.fill();

    if (p.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) ctx.globalAlpha = 0.5;

    const bob = Math.sin(time * 7) * 2;
    const img = Systems.Assets.get(cls.spriteKey);
    if (img) {
      ctx.save();
      if (p.facingFlip) ctx.scale(-1, 1);
      const sz = 76;
      ctx.drawImage(img, -sz / 2, -sz / 2 - 6 + bob, sz, sz);
      ctx.restore();
    } else {
      ctx.fillStyle = cls.ringColor;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    }

    if (p.isDummy) {
      ctx.globalAlpha = 1;
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.strokeText(p.name, 0, -44);
      ctx.fillStyle = "#ffd166";
      ctx.fillText(p.name, 0, -44);

      const bw = 44;
      ctx.fillStyle = "#160d1f";
      ctx.fillRect(-bw / 2, -39, bw, 5);
      ctx.fillStyle = "#ffae42";
      ctx.fillRect(-bw / 2, -39, bw * Math.max(0, p.hp / p.maxHp), 5);
    }

    ctx.restore();
  }

  // ==================== 판타지 몬스터 6종 + 엘리트 렌더링 ====================
  function drawMonster(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.isElite) {
      const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, e.radius * 1.9);
      aura.addColorStop(0, "rgba(255, 58, 92, 0.48)");
      aura.addColorStop(0.6, "rgba(150, 38, 224, 0.24)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 1.9, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = "rgba(0,0,0,0.44)";
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.82, e.radius * 0.9, e.radius * 0.4, 0, 0, Math.PI * 2); ctx.fill();

    const bob = Math.sin(e.animPhase) * (e.typeKey === "bat" ? 6 : 2.5);
    ctx.save();
    ctx.translate(0, bob);

    const customSprite = Systems.Assets.get("monster_" + e.typeKey);
    if (customSprite) {
      if (e.hitFlash > 0) ctx.filter = "brightness(2.3)";
      const sz = e.radius * 2.6;
      ctx.drawImage(customSprite, -sz / 2, -sz / 2, sz, sz);
    } else {
      drawFantasyMonsterVector(e, time);
    }
    ctx.restore();

    const bw = e.radius * 2.3;
    const hpRatio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = "#160d1f";
    ctx.fillRect(-bw / 2, -e.radius - 16, bw, 5);
    ctx.fillStyle = e.isElite ? "#ff9824" : "#ff425e";
    ctx.fillRect(-bw / 2, -e.radius - 16, bw * hpRatio, 5);

    if (e.isElite) {
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.strokeText("★ 엘리트", 0, -e.radius - 22);
      ctx.fillStyle = "#ffbd4a";
      ctx.fillText("★ 엘리트", 0, -e.radius - 22);
    }

    ctx.restore();
  }

  function drawFantasyMonsterVector(e, time) {
    const r = e.radius;
    const flash = e.hitFlash > 0;
    const main = flash ? "#ffffff" : e.primaryColor;
    const acc = flash ? "#ffffff" : e.accentColor;

    if (e.typeKey === "skeleton_warrior" || e.typeKey === "skeleton_archer") {
      ctx.fillStyle = "#2b2538";
      ctx.beginPath(); ctx.arc(0, 3, r * 0.65, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = main;
      ctx.strokeStyle = "#1a1424"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -r * 0.28, r * 0.56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#120c18";
      ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.3, r * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.2, -r * 0.3, r * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.isElite ? "#ff3b52" : "#ffaa44";
      ctx.fillRect(-r * 0.23, -r * 0.34, 3, 3);
      ctx.fillRect(r * 0.17, -r * 0.34, 3, 3);
      if (e.typeKey === "skeleton_warrior") {
        ctx.fillStyle = acc;
        ctx.beginPath(); ctx.arc(-r * 0.65, 4, r * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#dce3ed";
        ctx.fillRect(r * 0.55, -r * 0.75, 4, r * 1.1);
      } else {
        ctx.strokeStyle = "#b8894c"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(r * 0.45, 0, r * 0.65, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
      }
    } else if (e.typeKey === "goblin") {
      ctx.fillStyle = main; ctx.strokeStyle = "#162412"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.3); ctx.lineTo(-r * 1.15, -r * 0.55); ctx.lineTo(-r * 0.4, 0);
      ctx.moveTo(r * 0.5, -r * 0.3); ctx.lineTo(r * 1.15, -r * 0.55); ctx.lineTo(r * 0.4, 0);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffea59";
      ctx.fillRect(-r * 0.34, -r * 0.2, r * 0.22, r * 0.15);
      ctx.fillRect(r * 0.12, -r * 0.2, r * 0.22, r * 0.15);
      ctx.fillStyle = "#d9e2ec";
      ctx.fillRect(r * 0.6, -r * 0.1, r * 0.5, 4);
    } else if (e.typeKey === "zombie") {
      ctx.fillStyle = main; ctx.strokeStyle = "#1b2419"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = acc;
      ctx.fillRect(-r * 0.45, r * 0.1, r * 0.9, r * 0.35);
      ctx.fillStyle = "#c8ff5c";
      ctx.beginPath(); ctx.arc(-r * 0.26, -r * 0.22, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.26, -r * 0.22, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.typeKey === "bat") {
      const flap = Math.sin(time * 18 + e.animPhase) * r * 0.55;
      ctx.fillStyle = main; ctx.strokeStyle = "#1d0f29"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, 0); ctx.lineTo(-r * 1.4, -r * 0.4 + flap); ctx.lineTo(-r * 0.9, r * 0.5);
      ctx.lineTo(0, r * 0.2);
      ctx.lineTo(r * 0.9, r * 0.5); ctx.lineTo(r * 1.4, -r * 0.4 + flap); ctx.lineTo(r * 0.3, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = acc;
      ctx.fillRect(-5, -3, 3, 3); ctx.fillRect(2, -3, 3, 3);
    } else if (e.typeKey === "mummy") {
      ctx.fillStyle = main; ctx.strokeStyle = "#4d432e"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#7a6d50"; ctx.lineWidth = 2;
      [-r * 0.35, 0, r * 0.35].forEach((yy) => {
        ctx.beginPath(); ctx.moveTo(-r * 0.72, yy); ctx.lineTo(r * 0.72, yy); ctx.stroke();
      });
      ctx.fillStyle = "#24182e";
      ctx.fillRect(-r * 0.42, -r * 0.26, r * 0.84, r * 0.22);
      ctx.fillStyle = "#c97aff";
      ctx.fillRect(-r * 0.26, -r * 0.2, 4, 4);
      ctx.fillRect(r * 0.16, -r * 0.2, 4, 4);
    }
  }

  function drawBoss(b, time) {
    ctx.save();
    ctx.translate(b.x, b.y);

    const aura = ctx.createRadialGradient(0, 0, 14, 0, 0, b.radius * 2.0);
    aura.addColorStop(0, b.archetype === "lich" ? "rgba(130, 62, 235, 0.45)" : "rgba(224, 64, 38, 0.45)");
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 0, b.radius * 2.0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath(); ctx.ellipse(0, b.radius * 0.9, b.radius * 1.1, b.radius * 0.42, 0, 0, Math.PI * 2); ctx.fill();

    const hover = Math.sin(time * 2.6) * 4;
    ctx.translate(0, hover);
    const flash = b.hitFlash > 0;
    const r = b.radius;

    if (b.archetype === "lich") {
      ctx.fillStyle = flash ? "#ffffff" : "#2d144d";
      ctx.strokeStyle = "#78ffd6"; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85); ctx.lineTo(r * 0.85, r * 0.85); ctx.lineTo(0, r * 0.62); ctx.lineTo(-r * 0.85, r * 0.85);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "#e2ddcf";
      ctx.beginPath(); ctx.arc(0, -r * 0.35, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f0c654";
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.65); ctx.lineTo(-r * 0.25, -r * 1.05); ctx.lineTo(0, -r * 0.78);
      ctx.lineTo(r * 0.25, -r * 1.05); ctx.lineTo(r * 0.35, -r * 0.65);
      ctx.closePath(); ctx.fill();

      ctx.shadowColor = "#78ffd6"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#78ffd6";
      ctx.fillRect(-11, -r * 0.4, 7, 5); ctx.fillRect(4, -r * 0.4, 7, 5);
      ctx.beginPath(); ctx.arc(r * 0.9, -r * 0.25, 11, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = flash ? "#ffffff" : "#542a1d";
      ctx.strokeStyle = "#ff6842"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 4, r * 0.86, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = "#e6dbc3";
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.35, -r * 0.45);
        ctx.quadraticCurveTo(s * r * 1.15, -r * 0.55, s * r * 0.95, -r * 1.15);
        ctx.quadraticCurveTo(s * r * 0.75, -r * 0.65, s * r * 0.18, -r * 0.58);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });

      ctx.strokeStyle = "#f4c96b"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 6, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowColor = "#ff3b3b"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#ff3b3b";
      ctx.fillRect(-14, -14, 9, 5); ctx.fillRect(5, -14, 9, 5);
    }

    ctx.restore();
  }

  function drawDrops(drops) {
    drops.forEach((d) => {
      ctx.save();
      ctx.translate(d.x, d.y + Math.sin(d.bob) * 4);
      if (d.kind === "gold") {
        ctx.shadowColor = "#ffd447"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#ffd84d";
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === "potion") {
        ctx.shadowColor = "#ff4b64"; ctx.shadowBlur = 12;
        ctx.fillStyle = "#ff4b64";
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === "item") {
        const col = Config.RARITIES[d.payload.rarity]?.color || "#fff";
        const beam = ctx.createLinearGradient(0, 0, 0, -52);
        beam.addColorStop(0, col); beam.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = beam; ctx.globalAlpha = 0.55;
        ctx.fillRect(-7, -52, 14, 52);
        ctx.globalAlpha = 1;
        ctx.shadowColor = col; ctx.shadowBlur = 14;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawTelegraphs(telegraphs) {
    telegraphs.forEach((t) => {
      const prog = Math.min(1, t.elapsed / t.duration);
      ctx.save();
      if (t.type === "circle") {
        ctx.fillStyle = `rgba(255, 42, 68, ${0.14 + prog * 0.28})`;
        ctx.strokeStyle = "rgba(255, 82, 102, 0.92)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255, 65, 65, 0.3)";
        ctx.beginPath(); ctx.arc(t.x, t.y, t.radius * prog, 0, Math.PI * 2); ctx.fill();
      } else if (t.type === "cone") {
        const start = t.angle - t.spread / 2, end = t.angle + t.spread / 2;
        ctx.fillStyle = `rgba(255, 38, 66, ${0.16 + prog * 0.28})`;
        ctx.strokeStyle = "rgba(255, 86, 110, 0.92)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.arc(t.x, t.y, t.radius, start, end); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255, 50, 75, 0.3)";
        ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.arc(t.x, t.y, t.radius * prog, start, end); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawLightningArcs(arcs) {
    arcs.forEach((a) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, a.life / a.maxLife);
      ctx.strokeStyle = "#8cf0ff";
      ctx.shadowColor = "#5eeeff"; ctx.shadowBlur = 14;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      ctx.lineTo((a.x1 + a.x2) / 2 + (Math.random() - 0.5) * 26, (a.y1 + a.y2) / 2 + (Math.random() - 0.5) * 26);
      ctx.lineTo(a.x2, a.y2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawBullets(playerBullets, enemyBullets) {
    playerBullets.forEach((b) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.shadowColor = b.color; ctx.shadowBlur = 10;
      if (b.style === "slash") {
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.ellipse(0, 0, b.radius * 1.8, b.radius * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.ellipse(2, 0, b.radius, b.radius * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      } else if (b.style === "arrow") {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(b.radius * 2.1, 0); ctx.lineTo(-b.radius * 1.4, -4); ctx.lineTo(-b.radius, 0); ctx.lineTo(-b.radius * 1.4, 4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(-b.radius, -1, b.radius * 2.4, 2);
      } else {
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.48, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

    enemyBullets.forEach((b) => {
      ctx.save();
      ctx.shadowColor = b.color; ctx.shadowBlur = 10;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff5fa";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawShockwaves(shockwaves) {
    shockwaves.forEach((s) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = s.color; ctx.lineWidth = 5;
      ctx.shadowColor = s.color; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
  }

  function drawParticles(particles) {
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawFloatTexts(texts) {
    texts.forEach((f) => {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.font = `${f.bold ? "900" : "700"} ${f.size}px sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3; ctx.strokeStyle = "#000";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });
  }

  return { init, snapCamera, screenToWorld, render };
})();
