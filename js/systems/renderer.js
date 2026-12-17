/**
 * 2D Canvas 다크 판타지 렌더러 (투명 PNG 스프라이트 기반)
 */
window.Abyss.Systems.Renderer = (function () {
  const { Config, Systems } = window.Abyss;

  let canvas = null;
  let ctx = null;

  function init() {
    canvas = document.getElementById("game-canvas");
    ctx = canvas.getContext("2d");
  }

  function render() {
    if (!ctx) return;
    const world = Systems.Combat.getWorld();
    const room = Systems.Dungeon.getCurrentRoom();

    ctx.save();
    if (world && world.shakeTime > 0) {
      const m = world.shakeMag;
      ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
    }

    const t = world ? world.elapsed : performance.now() / 1000;
    drawArena(t, world ? world.stage.themeColor : "#5e2ca5");

    if (world && room) {
      drawPortals(room, t);
      drawTelegraphs(world.telegraphs);
      drawShockwaves(world.shockwaves);
      drawChest(world.chest);
      drawDrops(world.drops);
      drawHero(world.hero, world.classData, t);
      world.enemies.forEach((e) => drawEnemy(e, t));
      if (world.boss) drawBoss(world.boss, t);
      drawLasers(world.lasers, t);
      drawLightningArcs(world.lightningArcs);
      drawBullets(world.playerBullets, world.enemyBullets);
      drawParticles(world.particles);
      drawFloatTexts(world.floatTexts);
    }

    ctx.restore();
  }

  function drawArena(time, themeColor) {
    const W = Config.CANVAS_WIDTH, H = Config.CANVAS_HEIGHT;
    const { CX, CY, RADIUS } = Config.ARENA;

    const bg = ctx.createRadialGradient(CX, CY, 80, CX, CY, 520);
    bg.addColorStop(0, "#1d1533");
    bg.addColorStop(0.65, "#100a1f");
    bg.addColorStop(1, "#06040d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS + 24, 0, Math.PI * 2);
    ctx.fillStyle = "#191329";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#49386b";
    ctx.stroke();

    const floorGrad = ctx.createRadialGradient(CX, CY, 15, CX, CY, RADIUS);
    floorGrad.addColorStop(0, "#352c4d");
    floorGrad.addColorStop(0.55, "#231c38");
    floorGrad.addColorStop(1, "#161126");
    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = floorGrad;
    ctx.fill();

    ctx.strokeStyle = "rgba(218, 174, 86, 0.36)";
    ctx.lineWidth = 2;
    [RADIUS - 4, RADIUS - 26, 138, 86, 48].forEach((r) => {
      ctx.beginPath(); ctx.arc(CX, CY, r, 0, Math.PI * 2); ctx.stroke();
    });

    ctx.strokeStyle = "rgba(218, 174, 86, 0.16)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * 48, CY + Math.sin(a) * 48);
      ctx.lineTo(CX + Math.cos(a) * (RADIUS - 26), CY + Math.sin(a) * (RADIUS - 26));
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(time * 0.12);
    ctx.strokeStyle = "rgba(244, 201, 107, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const x = Math.cos(a) * 86, y = Math.sin(a) * 86;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      const px = CX + Math.cos(a) * (RADIUS + 18);
      const py = CY + Math.sin(a) * (RADIUS + 18);
      if (i % 2 === 0) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + Math.PI / 2);
        ctx.shadowColor = "#c24cff"; ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(185, 76, 255, ${0.55 + Math.sin(time * 2.5 + i) * 0.2})`;
        ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(0, -16); ctx.lineTo(7, 6); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        const fl = 8 + Math.sin(time * 9 + i * 2) * 2.5;
        ctx.save();
        ctx.shadowColor = "#ff7824"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#ff6a1a";
        ctx.beginPath(); ctx.arc(px, py, fl, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe066";
        ctx.beginPath(); ctx.arc(px, py, fl * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    ctx.strokeStyle = themeColor;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(CX, CY, RADIUS + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawPortals(room, time) {
    Systems.Dungeon.getPortalPositions(room).forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (!room.cleared) {
        ctx.fillStyle = "rgba(40, 32, 60, 0.72)";
        ctx.strokeStyle = "rgba(140, 120, 175, 0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#9588b0"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("🔒", 0, 5);
        ctx.restore();
        return;
      }

      let mainCol = "#45e3ff", subCol = "#96f2ff", label = "이동";
      if (p.targetType === "boss") { mainCol = "#ff2d55"; subCol = "#ff8fa3"; label = "BOSS"; }
      else if (p.targetType === "treasure") { mainCol = "#ffc93c"; subCol = "#fff0a8"; label = "보물"; }

      ctx.shadowColor = mainCol; ctx.shadowBlur = 18;
      ctx.rotate(time * 2.2);
      const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
      grad.addColorStop(0, "#ffffff"); grad.addColorStop(0.45, subCol); grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = mainCol; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-time * 2.2);
      ctx.shadowBlur = 0; ctx.fillStyle = "#fff"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(label, 0, -28);
      ctx.restore();
    });
  }

  function drawHero(h, cls, time) {
    h.afterimages.forEach((a) => {
      ctx.save();
      ctx.globalAlpha = a.life * 2.2;
      ctx.fillStyle = cls.ringColor;
      ctx.beginPath(); ctx.arc(a.x, a.y, 18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    ctx.save();
    ctx.translate(h.x, h.y);

    // 발밑 발광 링 + 보호막 링
    ctx.strokeStyle = cls.ringColor;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.78;
    ctx.beginPath(); ctx.ellipse(0, 18, 24, 12, 0, 0, Math.PI * 2); ctx.stroke();

    if (h.shield > 0) {
      ctx.strokeStyle = "#6be6ff";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 그림자
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath(); ctx.ellipse(0, 20, 22, 9, 0, 0, Math.PI * 2); ctx.fill();

    if (h.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) ctx.globalAlpha = 0.5;

    const bob = Math.sin(time * 7) * 2.2;
    const img = Systems.Assets.get(cls.spriteKey);
    if (img) {
      ctx.save();
      if (h.facingFlip) ctx.scale(-1, 1);
      const sz = 78;
      ctx.drawImage(img, -sz / 2, -sz / 2 - 6 + bob, sz, sz);
      ctx.restore();
    } else {
      ctx.fillStyle = cls.ringColor;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);

    // 그림자
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.85, e.radius * 0.95, e.radius * 0.42, 0, 0, Math.PI * 2); ctx.fill();

    // 슬라임 통통 튀는 스쿼시 & 스트레치 애니메이션
    const bounce = Math.sin(e.hopPhase);
    const scaleX = 1 + bounce * 0.08;
    const scaleY = 1 - bounce * 0.08;
    const liftY = Math.max(0, -bounce) * 6;

    const img = Systems.Assets.get(e.spriteKey);
    ctx.save();
    ctx.translate(0, -liftY);
    ctx.scale(scaleX, scaleY);
    if (e.hitFlash > 0) ctx.filter = "brightness(2.4)";
    if (img) {
      const sz = e.drawSize || 60;
      ctx.drawImage(img, -sz / 2, -sz / 2 - 4, sz, sz);
    } else {
      ctx.fillStyle = e.bulletColor;
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 체력바
    const bw = e.radius * 2.2;
    const hpRatio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = "#160d1f";
    ctx.fillRect(-bw / 2, -e.radius - 16, bw, 5);
    ctx.fillStyle = "#ff425e";
    ctx.fillRect(-bw / 2, -e.radius - 16, bw * hpRatio, 5);
    ctx.restore();
  }

  function drawBoss(b, time) {
    ctx.save();
    ctx.translate(b.x, b.y);

    // 심연의 오라
    const aura = ctx.createRadialGradient(0, 0, 18, 0, 0, b.radius * 2.1);
    aura.addColorStop(0, b.enraged ? "rgba(255, 30, 60, 0.55)" : "rgba(155, 32, 200, 0.42)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 0, b.radius * 2.1, 0, Math.PI * 2); ctx.fill();

    // 바닥 그림자
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath(); ctx.ellipse(0, b.radius * 0.95, b.radius * 1.15, b.radius * 0.45, 0, 0, Math.PI * 2); ctx.fill();

    const hover = Math.sin(time * 2.8) * 5;
    const img = Systems.Assets.get(b.spriteKey);
    ctx.save();
    ctx.translate(0, hover);
    if (b.hitFlash > 0) ctx.filter = "brightness(2.1)";
    if (img) {
      const sz = b.drawSize || 184;
      ctx.drawImage(img, -sz / 2, -sz / 2 - 12, sz, sz);
    } else {
      ctx.fillStyle = "#6d1022";
      ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawChest(chest) {
    if (!chest) return;
    ctx.save();
    ctx.translate(chest.x, chest.y);
    const img = Systems.Assets.get("chest");
    const bob = Math.sin(chest.pulse) * 3;
    if (img) {
      ctx.drawImage(img, -36, -36 + bob, 72, 72);
    } else {
      ctx.fillStyle = "#e0a52c";
      ctx.fillRect(-20, -14, 40, 28);
    }
    ctx.fillStyle = "#fff5b8";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("보물 & 스킬 상자", 0, -38);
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
      } else if (d.kind === "skill_tome") {
        const beam = ctx.createLinearGradient(0, 0, 0, -60);
        beam.addColorStop(0, "#d46bff"); beam.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = beam; ctx.globalAlpha = 0.65;
        ctx.fillRect(-9, -60, 18, 60);
        ctx.globalAlpha = 1;
        const img = Systems.Assets.get("skill_tome");
        if (img) ctx.drawImage(img, -20, -20, 40, 40);
        else { ctx.fillStyle = "#d46bff"; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = "#f2c6ff"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("스킬북", 0, -24);
      } else if (d.kind === "item") {
        const col = Config.RARITIES[d.payload.rarity]?.color || "#fff";
        const beam = ctx.createLinearGradient(0, 0, 0, -54);
        beam.addColorStop(0, col); beam.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = beam; ctx.globalAlpha = 0.55;
        ctx.fillRect(-7, -54, 14, 54);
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

        ctx.fillStyle = "rgba(255, 65, 65, 0.34)";
        ctx.beginPath(); ctx.arc(t.x, t.y, t.radius * prog, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = "rgba(255, 130, 140, 0.7)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(t.x - t.radius, t.y); ctx.lineTo(t.x + t.radius, t.y);
        ctx.moveTo(t.x, t.y - t.radius); ctx.lineTo(t.x, t.y + t.radius);
        ctx.stroke();

        if (prog > 0.45) {
          const dropT = (prog - 0.45) / 0.55;
          const mx = t.x + (1 - dropT) * 45;
          const my = t.y - (1 - dropT) * 140;
          ctx.shadowColor = "#ff6e24"; ctx.shadowBlur = 16;
          ctx.fillStyle = "#ff681a";
          ctx.beginPath(); ctx.arc(mx, my, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff199";
          ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
        }
      } else if (t.type === "cone") {
        const start = t.angle - t.spread / 2, end = t.angle + t.spread / 2;
        ctx.fillStyle = `rgba(255, 38, 66, ${0.16 + prog * 0.28})`;
        ctx.strokeStyle = "rgba(255, 86, 110, 0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.arc(t.x, t.y, t.radius, start, end); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255, 50, 75, 0.3)";
        ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.arc(t.x, t.y, t.radius * prog, start, end); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawLasers(lasers, time) {
    lasers.forEach((l) => {
      const ex = l.ox + Math.cos(l.angle) * l.length;
      const ey = l.oy + Math.sin(l.angle) * l.length;
      ctx.save();
      if (l.elapsed < l.chargeTime) {
        ctx.strokeStyle = "rgba(255, 70, 95, 0.8)";
        ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(l.ox, l.oy); ctx.lineTo(ex, ey); ctx.stroke();
      } else {
        ctx.lineCap = "round"; ctx.shadowColor = "#ff1f44"; ctx.shadowBlur = 24;
        ctx.strokeStyle = "rgba(255, 35, 65, 0.85)";
        ctx.lineWidth = l.width + Math.sin(time * 40) * 3;
        ctx.beginPath(); ctx.moveTo(l.ox, l.oy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = "#fff5f7"; ctx.lineWidth = l.width * 0.38;
        ctx.beginPath(); ctx.moveTo(l.ox, l.oy); ctx.lineTo(ex, ey); ctx.stroke();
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

  return { init, render };
})();
