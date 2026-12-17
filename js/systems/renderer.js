/**
 * 2D Canvas 다크 판타지 렌더러
 * - 원형 고대 던전 아레나, 룬 마법진, 자색 수정, 화로 불꽃
 * - 루온/리아 캐릭터, 몬스터, 타락기사 보스, 탄막, 레이저/메테오 장판, 데미지 폰트
 */
window.Abyss.Systems.Renderer = (function () {
  const { Config, Systems } = window.Abyss;

  let canvas = null;
  let ctx = null;

  function init() {
    canvas = document.getElementById("game-canvas");
    ctx = canvas.getContext("2d");
    drawPortraits();
  }

  // 상단 HUD용 듀오 초상화 렌더링
  function drawPortraits() {
    const c1 = document.getElementById("portrait-p1");
    if (c1) {
      const g = c1.getContext("2d");
      const bg = g.createRadialGradient(32, 26, 4, 32, 32, 34);
      bg.addColorStop(0, "#2f5f9e");
      bg.addColorStop(1, "#0d1629");
      g.fillStyle = bg;
      g.fillRect(0, 0, 64, 64);
      // 망토/갑옷
      g.fillStyle = "#22447a";
      g.beginPath(); g.arc(32, 62, 24, Math.PI, 0); g.fill();
      g.fillStyle = "#e0b354";
      g.fillRect(20, 46, 24, 6);
      // 얼굴
      g.fillStyle = "#ffe0c9";
      g.beginPath(); g.arc(32, 31, 14, 0, Math.PI * 2); g.fill();
      // 은발
      g.fillStyle = "#d9ecff";
      g.beginPath();
      g.arc(32, 26, 16, Math.PI * 0.9, Math.PI * 2.1);
      g.lineTo(48, 36); g.lineTo(39, 25); g.lineTo(32, 31); g.lineTo(25, 24); g.lineTo(16, 36);
      g.closePath(); g.fill();
      // 눈
      g.fillStyle = "#2889ff";
      g.fillRect(25, 31, 4, 4);
      g.fillRect(35, 31, 4, 4);
    }

    const c2 = document.getElementById("portrait-p2");
    if (c2) {
      const g = c2.getContext("2d");
      const bg = g.createRadialGradient(32, 26, 4, 32, 32, 34);
      bg.addColorStop(0, "#7c2d8f");
      bg.addColorStop(1, "#180a26");
      g.fillStyle = bg;
      g.fillRect(0, 0, 64, 64);
      // 핑크 롱헤어
      g.fillStyle = "#ff91d4";
      g.beginPath(); g.arc(32, 38, 22, 0, Math.PI * 2); g.fill();
      // 얼굴
      g.fillStyle = "#ffe3d4";
      g.beginPath(); g.arc(32, 33, 13, 0, Math.PI * 2); g.fill();
      // 마법사 모자
      g.fillStyle = "#3a2566";
      g.beginPath(); g.ellipse(32, 22, 23, 7, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(18, 21); g.lineTo(34, 4); g.lineTo(46, 21); g.closePath(); g.fill();
      g.fillStyle = "#f4c96b";
      g.fillRect(20, 18, 24, 3);
      // 눈
      g.fillStyle = "#a333ff";
      g.fillRect(26, 33, 4, 4);
      g.fillRect(35, 33, 4, 4);
    }
  }

  function render() {
    const world = Systems.Combat.getWorld();
    const room = Systems.Dungeon.getCurrentRoom();
    if (!ctx) return;

    const W = Config.CANVAS_WIDTH;
    const H = Config.CANVAS_HEIGHT;
    ctx.save();

    // 화면 흔들림
    if (world && world.shakeTime > 0) {
      const m = world.shakeMag;
      ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
    }

    drawArena(world ? world.elapsed : performance.now() / 1000, world ? world.stage.themeColor : "#5e2ca5");

    if (world && room) {
      drawPortals(room, world.elapsed);
      drawTelegraphs(world.telegraphs, world.elapsed);
      drawShockwaves(world.shockwaves);
      drawChest(world.chest);
      drawDrops(world.drops);
      drawHeroP2(world.p2, world.elapsed);
      drawHeroP1(world.p1, world.elapsed);
      world.enemies.forEach((e) => drawEnemy(e, world.elapsed));
      if (world.boss) drawBoss(world.boss, world.elapsed);
      drawLasers(world.lasers, world.elapsed);
      drawBullets(world.playerBullets, world.enemyBullets);
      drawParticles(world.particles);
      drawFloatTexts(world.floatTexts);
    }

    ctx.restore();
  }

  // ==================== 고대 원형 아레나 ====================
  function drawArena(time, themeColor) {
    const W = Config.CANVAS_WIDTH;
    const H = Config.CANVAS_HEIGHT;
    const { CX, CY, RADIUS } = Config.ARENA;

    // 외곽 심연 배경
    const bg = ctx.createRadialGradient(CX, CY, 80, CX, CY, 520);
    bg.addColorStop(0, "#1d1533");
    bg.addColorStop(0.65, "#100a1f");
    bg.addColorStop(1, "#06040d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 외벽 석조 테두리
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS + 24, 0, Math.PI * 2);
    ctx.fillStyle = "#191329";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#49386b";
    ctx.stroke();

    // 원형 바닥 석판
    const floorGrad = ctx.createRadialGradient(CX, CY, 15, CX, CY, RADIUS);
    floorGrad.addColorStop(0, "#352c4d");
    floorGrad.addColorStop(0.55, "#231c38");
    floorGrad.addColorStop(1, "#161126");
    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = floorGrad;
    ctx.fill();

    // 황금 고대 룬 원형 문양 (스크린샷 오마주)
    ctx.strokeStyle = "rgba(218, 174, 86, 0.36)";
    ctx.lineWidth = 2;
    [RADIUS - 4, RADIUS - 26, 138, 86, 48].forEach((r) => {
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // 방사형 석판 분할선
    ctx.strokeStyle = "rgba(218, 174, 86, 0.16)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * 48, CY + Math.sin(a) * 48);
      ctx.lineTo(CX + Math.cos(a) * (RADIUS - 26), CY + Math.sin(a) * (RADIUS - 26));
      ctx.stroke();
    }

    // 회전하는 중앙 마법진
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(time * 0.12);
    ctx.strokeStyle = "rgba(244, 201, 107, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const x = Math.cos(a) * 86;
      const y = Math.sin(a) * 86;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // 외곽 자색 심연 수정 & 화로 불꽃 장식
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      const px = CX + Math.cos(a) * (RADIUS + 18);
      const py = CY + Math.sin(a) * (RADIUS + 18);

      if (i % 2 === 0) {
        // 자색 수정 클러스터
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + Math.PI / 2);
        const glow = 0.55 + Math.sin(time * 2.5 + i) * 0.2;
        ctx.shadowColor = "#c24cff";
        ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(185, 76, 255, ${glow})`;
        ctx.beginPath();
        ctx.moveTo(-7, 6); ctx.lineTo(0, -16); ctx.lineTo(7, 6); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#e8a8ff";
        ctx.beginPath();
        ctx.moveTo(3, 6); ctx.lineTo(10, -10); ctx.lineTo(13, 6); ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        // 화로 불꽃
        const fl = 8 + Math.sin(time * 9 + i * 2) * 2.5;
        ctx.save();
        ctx.shadowColor = "#ff7824";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#ff6a1a";
        ctx.beginPath();
        ctx.arc(px, py, fl, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffe066";
        ctx.beginPath();
        ctx.arc(px, py, fl * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 스테이지 테마 은은한 외곽 글로우
    ctx.strokeStyle = themeColor;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ==================== 포탈 렌더링 ====================
  function drawPortals(room, time) {
    const portals = Systems.Dungeon.getPortalPositions(room);
    portals.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);

      if (!room.cleared) {
        // 잠긴 봉인 문
        ctx.fillStyle = "rgba(40, 32, 60, 0.7)";
        ctx.strokeStyle = "rgba(140, 120, 175, 0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#9588b0";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🔒", 0, 5);
        ctx.restore();
        return;
      }

      // 열린 포탈 (보스방=진홍, 보물방=황금, 일반방=청록)
      let mainCol = "#45e3ff";
      let subCol = "#96f2ff";
      let label = "이동";
      if (p.targetType === "boss") {
        mainCol = "#ff2d55";
        subCol = "#ff8fa3";
        label = "BOSS";
      } else if (p.targetType === "treasure") {
        mainCol = "#ffc93c";
        subCol = "#fff0a8";
        label = "보물";
      }

      ctx.shadowColor = mainCol;
      ctx.shadowBlur = 18;
      ctx.rotate(time * 2.2);

      const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.45, subCol);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.rotate(-time * 2.2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, 0, -28);
      ctx.restore();
    });
  }

  // ==================== 장판 (Telegraphs) ====================
  function drawTelegraphs(telegraphs, time) {
    telegraphs.forEach((t) => {
      const prog = Math.min(1, t.elapsed / t.duration);
      ctx.save();

      if (t.type === "circle") {
        // 외곽 붉은 원
        ctx.fillStyle = `rgba(255, 42, 68, ${0.14 + prog * 0.28})`;
        ctx.strokeStyle = "rgba(255, 82, 102, 0.92)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 내부 차오르는 원
        ctx.fillStyle = "rgba(255, 65, 65, 0.34)";
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * prog, 0, Math.PI * 2);
        ctx.fill();

        // 과녁 십자선 (스크린샷 디테일)
        ctx.strokeStyle = "rgba(255, 130, 140, 0.7)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(t.x - t.radius, t.y); ctx.lineTo(t.x + t.radius, t.y);
        ctx.moveTo(t.x, t.y - t.radius); ctx.lineTo(t.x, t.y + t.radius);
        ctx.stroke();

        // 낙하 중인 불덩이 연출 (진행률 45% 이후)
        if (prog > 0.45) {
          const dropT = (prog - 0.45) / 0.55;
          const mx = t.x + (1 - dropT) * 45;
          const my = t.y - (1 - dropT) * 140;
          ctx.shadowColor = "#ff6e24";
          ctx.shadowBlur = 16;
          ctx.fillStyle = "#ff681a";
          ctx.beginPath(); ctx.arc(mx, my, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff199";
          ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
        }
      } else if (t.type === "cone") {
        const start = t.angle - t.spread / 2;
        const end = t.angle + t.spread / 2;
        ctx.fillStyle = `rgba(255, 38, 66, ${0.16 + prog * 0.28})`;
        ctx.strokeStyle = "rgba(255, 86, 110, 0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.arc(t.x, t.y, t.radius, start, end);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 50, 75, 0.3)";
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.arc(t.x, t.y, t.radius * prog, start, end);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    });
  }

  // ==================== 레이저 빔 ====================
  function drawLasers(lasers, time) {
    lasers.forEach((l) => {
      const ex = l.ox + Math.cos(l.angle) * l.length;
      const ey = l.oy + Math.sin(l.angle) * l.length;
      ctx.save();

      if (l.elapsed < l.chargeTime) {
        // 조준 예고선
        ctx.strokeStyle = "rgba(255, 70, 95, 0.8)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(l.ox, l.oy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      } else {
        // 발사 중인 진홍빛 레이저 (스크린샷 핵심 연출)
        ctx.lineCap = "round";
        ctx.shadowColor = "#ff1f44";
        ctx.shadowBlur = 24;
        ctx.strokeStyle = "rgba(255, 35, 65, 0.85)";
        ctx.lineWidth = l.width + Math.sin(time * 40) * 3;
        ctx.beginPath();
        ctx.moveTo(l.ox, l.oy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = "#fff5f7";
        ctx.lineWidth = l.width * 0.38;
        ctx.beginPath();
        ctx.moveTo(l.ox, l.oy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  // ==================== 영웅 P1 (검술사 루온) ====================
  function drawHeroP1(p1, time) {
    // 대시 잔상
    p1.afterimages.forEach((a) => {
      ctx.save();
      ctx.globalAlpha = a.life * 2.2;
      ctx.fillStyle = "#5fd0ff";
      ctx.beginPath();
      ctx.arc(a.x, a.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.save();
    ctx.translate(p1.x, p1.y);

    // 발밑 청백색 발광 링
    ctx.strokeStyle = "rgba(120, 210, 255, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 10, 20, 11, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (p1.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // 파란 망토
    ctx.fillStyle = "#1c4b96";
    ctx.beginPath();
    ctx.moveTo(-14, 10); ctx.lineTo(0, -10); ctx.lineTo(14, 10); ctx.closePath();
    ctx.fill();

    // 몸체/갑옷
    ctx.fillStyle = "#dbe7f5";
    ctx.beginPath(); ctx.arc(0, 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8bc55";
    ctx.fillRect(-8, -2, 16, 4);

    // 머리 & 은발
    ctx.fillStyle = "#ffe0ca";
    ctx.beginPath(); ctx.arc(0, -11, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d9ecff";
    ctx.beginPath(); ctx.arc(0, -14, 10, Math.PI, 0); ctx.fill();

    // 빛나는 검
    ctx.rotate(p1.facing);
    ctx.shadowColor = "#ffd966";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#fff2b3";
    ctx.fillRect(10, -2.5, 22, 5);
    ctx.fillStyle = "#e0a938";
    ctx.fillRect(8, -6, 4, 12);

    ctx.restore();
  }

  // ==================== AI 동료 P2 (마법사 리아) ====================
  function drawHeroP2(p2, time) {
    ctx.save();
    ctx.translate(p2.x, p2.y);

    if (p2.hp <= 0) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = "#c982ff";
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`복귀 ${Math.ceil(p2.reviveTimer)}s`, 0, -18);
      ctx.restore();
      return;
    }

    // 발밑 보라빛 마법진 링
    ctx.strokeStyle = "rgba(235, 110, 255, 0.78)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 10, 20, 11, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 핑크 롱헤어 & 로브
    ctx.fillStyle = "#ff8cd6";
    ctx.beginPath(); ctx.arc(0, -2, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4d2f85";
    ctx.beginPath(); ctx.moveTo(-12, 11); ctx.lineTo(0, -6); ctx.lineTo(12, 11); ctx.closePath(); ctx.fill();

    // 마법사 모자
    ctx.fillStyle = "#2d1d54";
    ctx.beginPath(); ctx.ellipse(0, -15, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9, -15); ctx.lineTo(1, -28); ctx.lineTo(9, -15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f4c96b";
    ctx.fillRect(-8, -17, 16, 2.5);

    // 마법 지팡이
    ctx.rotate(p2.facing);
    ctx.fillStyle = "#d4a13d";
    ctx.fillRect(8, -2, 18, 3.5);
    ctx.shadowColor = "#ff66eb";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ff9cf5";
    ctx.beginPath(); ctx.arc(27, 0, 5, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  // ==================== 일반 몬스터 ====================
  function drawEnemy(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);

    // 그림자
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.75, e.radius * 0.9, e.radius * 0.45, 0, 0, Math.PI * 2); ctx.fill();

    const bodyCol = e.hitFlash > 0 ? "#ffffff" : e.color;
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 2;

    if (e.typeKey === "turret") {
      // 수정 포탑
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(e.radius * 0.8, 0);
      ctx.lineTo(0, e.radius);
      ctx.lineTo(-e.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 뿔 & 붉은 눈
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.moveTo(-10, -e.radius + 4); ctx.lineTo(-14, -e.radius - 7); ctx.lineTo(-4, -e.radius + 2);
      ctx.moveTo(10, -e.radius + 4); ctx.lineTo(14, -e.radius - 7); ctx.lineTo(4, -e.radius + 2);
      ctx.fill();

      ctx.fillStyle = "#fff";
      ctx.fillRect(-6, -4, 4, 3);
      ctx.fillRect(2, -4, 4, 3);
    }

    // 체력바
    const bw = e.radius * 2.1;
    const hpRatio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = "#160d1f";
    ctx.fillRect(-bw / 2, -e.radius - 13, bw, 5);
    ctx.fillStyle = "#ff425e";
    ctx.fillRect(-bw / 2, -e.radius - 13, bw * hpRatio, 5);

    ctx.restore();
  }

  // ==================== 보스 (심연의 타락기사 스타일) ====================
  function drawBoss(b, time) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const hover = Math.sin(time * 3) * 4;
    ctx.translate(0, hover);

    // 심연의 흑자색 오라
    const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, b.radius * 1.9);
    aura.addColorStop(0, b.enraged ? "rgba(255, 30, 60, 0.52)" : "rgba(140, 30, 190, 0.38)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.9, 0, Math.PI * 2); ctx.fill();

    // 찢어진 보라빛 망토
    ctx.fillStyle = "#4b1663";
    ctx.beginPath();
    ctx.moveTo(-34, -10);
    ctx.lineTo(54, -22 + Math.sin(time * 5) * 6);
    ctx.lineTo(66, 26 + Math.cos(time * 4) * 6);
    ctx.lineTo(12, 42);
    ctx.closePath();
    ctx.fill();

    // 거대 용암 룬 대검 (스크린샷 오마주)
    ctx.save();
    ctx.rotate(0.55 + Math.sin(time * 2.2) * 0.08);
    ctx.shadowColor = b.swordColor;
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#26080d";
    ctx.strokeStyle = b.swordColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(18, -8); ctx.lineTo(96, -12); ctx.lineTo(116, 0); ctx.lineTo(96, 12); ctx.lineTo(18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 검신 균열 발광선
    ctx.strokeStyle = "#ff9d42";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, 0); ctx.lineTo(98, 0);
    ctx.stroke();
    ctx.restore();

    // 중갑 상체 & 어깨 갑옷
    const armorCol = b.hitFlash > 0 ? "#ffffff" : b.color;
    ctx.fillStyle = armorCol;
    ctx.strokeStyle = "#ff3b52";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 좌우 뾰족한 흑갑 견갑
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * 20, -18);
      ctx.lineTo(s * 54, -26);
      ctx.lineTo(s * 42, 8);
      ctx.lineTo(s * 18, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // 투구 & 악마 뿔
    ctx.fillStyle = "#19060b";
    ctx.beginPath(); ctx.arc(0, -24, 18, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2b0912";
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * 10, -34);
      ctx.quadraticCurveTo(s * 30, -52, s * 22, -68);
      ctx.quadraticCurveTo(s * 18, -46, s * 4, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // 불타는 붉은 안광
    ctx.shadowColor = "#ff2b44";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ff384f";
    ctx.fillRect(-9, -27, 6, 4);
    ctx.fillRect(3, -27, 6, 4);

    ctx.restore();
  }

  // ==================== 보물상자 & 드롭 ====================
  function drawChest(chest) {
    if (!chest) return;
    ctx.save();
    ctx.translate(chest.x, chest.y);
    const glow = 16 + Math.sin(chest.pulse) * 6;
    ctx.shadowColor = "#ffd447";
    ctx.shadowBlur = glow;
    ctx.fillStyle = "#7a4414";
    ctx.strokeStyle = "#ffd966";
    ctx.lineWidth = 3;
    ctx.fillRect(-22, -16, 44, 30);
    ctx.strokeRect(-22, -16, 44, 30);
    ctx.fillStyle = "#ffd966";
    ctx.fillRect(-22, -4, 44, 5);
    ctx.fillRect(-5, -8, 10, 12);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff5b8";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("보물 상자", 0, -24);
    ctx.restore();
  }

  function drawDrops(drops) {
    drops.forEach((d) => {
      ctx.save();
      ctx.translate(d.x, d.y + Math.sin(d.bob) * 4);
      if (d.kind === "gold") {
        ctx.shadowColor = "#ffd447";
        ctx.shadowBlur = 10;
        ctx.fillStyle = "#ffd84d";
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === "potion") {
        ctx.shadowColor = "#ff4b64";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#ff4b64";
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === "item") {
        const col = Config.RARITIES[d.payload.rarity]?.color || "#fff";
        // 등급 빛기둥
        const beam = ctx.createLinearGradient(0, 0, 0, -54);
        beam.addColorStop(0, col);
        beam.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = beam;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(-7, -54, 14, 54);
        ctx.globalAlpha = 1;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
  }

  // ==================== 탄막 / 투사체 ====================
  function drawBullets(playerBullets, enemyBullets) {
    playerBullets.forEach((b) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      if (b.style === "slash") {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.radius * 1.8, b.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(2, 0, b.radius, b.radius * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.48, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

    enemyBullets.forEach((b) => {
      ctx.save();
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff0f5";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawShockwaves(shockwaves) {
    shockwaves.forEach((s) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 5;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawParticles(particles) {
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawFloatTexts(texts) {
    texts.forEach((f) => {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.font = `${f.bold ? "900" : "700"} ${f.size}px sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });
  }

  return {
    init,
    render
  };
})();
