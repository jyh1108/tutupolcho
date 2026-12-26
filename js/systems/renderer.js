/**
 * 2D Canvas 다크 판타지 렌더러 (v3.1: 확장 필드 + 2D 카메라 + 수동 조준선 + 포탈 연결선)
 */
window.Abyss.Systems.Renderer = (function () {
  const { Utils, Config, Systems } = window.Abyss;

  let canvas = null;
  let ctx = null;
  const camera = { x: 0, y: 0 };
  const chamberCache = new Map();
  const lobbyHeroCache = {};
  const glowStampCache = new Map();
  const flashSpriteCache = new Map();
  const labelWidthCache = Object.create(null);
  let lockedChestCache = { src: null, canvas: null };
  let vignetteCache = { w: 0, h: 0, canvas: null };

  // SVG data URI 캐릭터를 매 프레임 재래스터화하지 않고 1회 오프스크린 비트맵으로 캐싱
  function getLobbyHeroSprite(lobbyClassId) {
    const key = lobbyClassId || "fighter";
    const uri = window.Abyss.Lobby && window.Abyss.Lobby.Assets && window.Abyss.Lobby.Assets.classes
      ? window.Abyss.Lobby.Assets.classes[key]
      : null;
    if (!uri) return null;
    let entry = lobbyHeroCache[key];
    if (!entry || entry.src !== uri) {
      const img = new Image();
      entry = { img, src: uri, bitmap: null };
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          const off = document.createElement("canvas");
          off.width = 144;
          off.height = 170;
          const g = off.getContext("2d");
          g.drawImage(img, 0, 0, off.width, off.height);
          entry.bitmap = off;
        }
      };
      img.src = uri;
      lobbyHeroCache[key] = entry;
    }
    if (entry.bitmap) return entry.bitmap;
    if (entry.img.complete && entry.img.naturalWidth > 0) {
      const off = document.createElement("canvas");
      off.width = 144;
      off.height = 170;
      const g = off.getContext("2d");
      g.drawImage(entry.img, 0, 0, off.width, off.height);
      entry.bitmap = off;
      return off;
    }
    return null;
  }

  // 모바일 GPU 발열 주범인 shadowBlur 및 매 프레임 createRadialGradient 대체용 사전 캐시 글로우 스탬프
  function getGlowStamp(key, stops) {
    let c = glowStampCache.get(key);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    for (let i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowStampCache.set(key, c);
    return c;
  }

  function stampGlow(stamp, x, y, radius, alpha) {
    if (alpha !== undefined && alpha !== 1) {
      const prev = ctx.globalAlpha;
      ctx.globalAlpha = prev * alpha;
      ctx.drawImage(stamp, x - radius, y - radius, radius * 2, radius * 2);
      ctx.globalAlpha = prev;
    } else {
      ctx.drawImage(stamp, x - radius, y - radius, radius * 2, radius * 2);
    }
  }

  function getLockedChestBitmap(img) {
    if (!img) return null;
    if (lockedChestCache.src === img && lockedChestCache.canvas) return lockedChestCache.canvas;
    const off = document.createElement("canvas");
    off.width = 96;
    off.height = 96;
    const g = off.getContext("2d");
    g.drawImage(img, 0, 0, 96, 96);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(18, 12, 24, 0.56)";
    g.fillRect(0, 0, 96, 96);
    lockedChestCache = { src: img, canvas: off };
    return off;
  }

  function getFlashSpriteBitmap(cacheKey, img) {
    if (!img) return null;
    let entry = flashSpriteCache.get(cacheKey);
    if (entry && entry.src === img) return entry.canvas;
    const off = document.createElement("canvas");
    off.width = 96;
    off.height = 96;
    const g = off.getContext("2d");
    g.drawImage(img, 0, 0, 96, 96);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 96, 96);
    flashSpriteCache.set(cacheKey, { src: img, canvas: off });
    return off;
  }

  function getVignetteCanvas(W, H) {
    if (vignetteCache.canvas && vignetteCache.w === W && vignetteCache.h === H) {
      return vignetteCache.canvas;
    }
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const g = off.getContext("2d");
    const vig = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.38, W / 2, H / 2, Math.max(W, H) * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(5, 4, 7, 0.62)");
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);
    vignetteCache = { w: W, h: H, canvas: off };
    return off;
  }

  function getLabelWidth(label) {
    let w = labelWidthCache[label];
    if (w === undefined) {
      w = ctx.measureText(label).width + 14;
      labelWidthCache[label] = w;
    }
    return w;
  }

  function init() {
    canvas = document.getElementById("game-canvas");
    ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
    ["fighter", "ranger", "wizard", "rogue"].forEach(getLobbyHeroSprite);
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
    const hw = Config.ARENA.HALF_W || 510;
    const hh = Config.ARENA.HALF_H || 350;
    const maxOffsetX = Math.max(0, hw + 130 - Config.CANVAS_WIDTH * 0.5);
    const maxOffsetY = Math.max(0, hh + 155 - Config.CANVAS_HEIGHT * 0.5);
    const desiredX = Utils.clamp(target.x, -maxOffsetX, maxOffsetX);
    const desiredY = Utils.clamp(target.y, -maxOffsetY, maxOffsetY);
    camera.x = Utils.lerp(camera.x, desiredX, 0.14);
    camera.y = Utils.lerp(camera.y, desiredY, 0.14);
  }

  function screenToWorld(clientX, clientY) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const canvasX = ((clientX - rect.left) / rect.width) * canvas.width;
    const canvasY = ((clientY - rect.top) / rect.height) * canvas.height;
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
    ctx.fillStyle = "#08070a";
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
      drawChannelingTether(localPlayer, t);
      drawTelegraphs(world.telegraphs);
      drawShockwaves(world.shockwaves);
      drawChests(room, t);
      drawDrops(room.drops);

      const showCage = world.intro && world.intro.phase !== "done" && world.intro.roomId === room.id;
      if (showCage) drawSpawnCageBack(world.intro, t);

      const roomPlayers = Systems.PlayerManager.getPlayersInRoom(room.id);
      roomPlayers.forEach((pl) => drawPlayer(pl, t));

      if (showCage) drawSpawnCageFront(world.intro, t);

      room.enemies.forEach((e) => drawMonster(e, t));
      if (room.boss) drawBoss(room.boss, t);

      drawSlashArcs(world.slashArcs);
      drawLightningArcs(world.lightningArcs);
      drawBullets(world.playerBullets, world.enemyBullets);
      drawParticles(world.particles);
      drawChannelingOverlay(localPlayer);
      drawLootChannelOverlay(localPlayer, world);
      drawFloatTexts(world.floatTexts);
    }

    ctx.restore();

    // 3. 스크린 공간: 다크앤다커 횃불 비네팅 & 오프스크린 방향 안내 마커
    drawDungeonVignette(W, H);
    if (world && room && localPlayer) {
      drawOffscreenMarkers(room, localPlayer, W, H);
      if (world.intro && world.intro.phase !== "done") {
        drawIntroCountdown(world.intro, W, H, t);
      }
    }
  }

  // Deterministic PRNG for consistent weathered stone bricks, cracks, bones & bloodstains per room
  function makeRng(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return function () {
      h += 0x6D2B79F5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Pre-bake rich 3/4 top-down stone chamber architecture onto an offscreen canvas (60fps!)
  function getChamberCanvas(room) {
    const hw = Config.ARENA.HALF_W || 510;
    const hh = Config.ARENA.HALF_H || 350;
    const doors = (room && room.doors) ? room.doors : {};
    const doorSig = ["N", "S", "W", "E"].map((d) => (doors[d] ? d : "")).join("");
    const roomType = room ? room.type : "normal";
    const roomKey = room ? room.id : "0,0";
    const cacheKey = `${roomKey}_${roomType}_${doorSig}`;
    if (chamberCache.has(cacheKey)) return chamberCache.get(cacheKey);

    const padX = 165;
    const padTop = 160;
    const padBot = 95;
    const cw = hw * 2 + padX * 2;
    const ch = hh * 2 + padTop + padBot;
    const ox = hw + padX;
    const oy = hh + padTop;

    const off = document.createElement("canvas");
    off.width = cw;
    off.height = ch;
    const g = off.getContext("2d");
    const rand = makeRng(cacheKey);

    const isBoss = roomType === "boss";
    const isElite = roomType === "elite";

    // Outer abyss stone shadow
    g.fillStyle = "#08070a";
    g.fillRect(0, 0, cw, ch);

    g.save();
    g.translate(ox, oy);

    // 1. SIDE PORTAL ALCOVE CHAMBERS (left/right stone passage extensions like concept art!)
    const alcoveW = 110;
    const alcoveH = 148;
    const drawSideAlcove = (sideSign, hasDoor) => {
      const ax = sideSign < 0 ? -hw - alcoveW : hw;
      const ay = -alcoveH / 2 - 22;
      // Outer masonry block
      g.fillStyle = "#262328";
      g.strokeStyle = "#0b090d";
      g.lineWidth = 4;
      g.fillRect(ax - (sideSign < 0 ? 18 : 0), ay - 46, alcoveW + 18, alcoveH + 74);
      g.strokeRect(ax - (sideSign < 0 ? 18 : 0), ay - 46, alcoveW + 18, alcoveH + 74);

      // Top parapet stone wall of alcove
      g.fillStyle = "#3c373d";
      g.fillRect(ax - (sideSign < 0 ? 18 : 0), ay - 46, alcoveW + 18, 24);
      g.strokeRect(ax - (sideSign < 0 ? 18 : 0), ay - 46, alcoveW + 18, 24);

      // Alcove back stone wall face
      g.fillStyle = "#2c282e";
      g.fillRect(ax, ay - 22, alcoveW, 56);
      // Alcove stone floor
      g.fillStyle = "#363034";
      g.fillRect(ax, ay + 34, alcoveW, alcoveH - 18);

      // Floor flagstones in alcove
      g.strokeStyle = "#19161b";
      g.lineWidth = 2;
      for (let fy = ay + 34; fy <= ay + alcoveH + 16; fy += 34) {
        g.beginPath(); g.moveTo(ax, fy); g.lineTo(ax + alcoveW, fy); g.stroke();
      }
      for (let fx = ax; fx <= ax + alcoveW; fx += 36) {
        g.beginPath(); g.moveTo(fx, ay + 34); g.lineTo(fx, ay + alcoveH + 16); g.stroke();
      }

      // Iron barred archway on alcove back wall (matching concept art left/right side rooms!)
      const archCx = ax + alcoveW * 0.5;
      g.fillStyle = "#0e0c11";
      g.beginPath();
      g.moveTo(archCx - 22, ay + 34);
      g.lineTo(archCx - 22, ay + 2);
      g.arc(archCx, ay + 2, 22, Math.PI, 0, false);
      g.lineTo(archCx + 22, ay + 34);
      g.closePath();
      g.fill();
      g.strokeStyle = "#4d464c";
      g.lineWidth = 3;
      g.stroke();
      // Iron portcullis bars
      g.strokeStyle = "#28242b";
      g.lineWidth = 2.5;
      for (let bx = -14; bx <= 14; bx += 7) {
        g.beginPath(); g.moveTo(archCx + bx, ay - 16); g.lineTo(archCx + bx, ay + 34); g.stroke();
      }
      g.beginPath(); g.moveTo(archCx - 22, ay + 12); g.lineTo(archCx + 22, ay + 12); g.stroke();

      // Lower parapet rim
      g.fillStyle = "#353036";
      g.strokeStyle = "#0b090d";
      g.lineWidth = 3.5;
      g.fillRect(ax - (sideSign < 0 ? 18 : 0), ay + alcoveH + 12, alcoveW + 18, 22);
      g.strokeRect(ax - (sideSign < 0 ? 18 : 0), ay + alcoveH + 12, alcoveW + 18, 22);

      // Barrel or bones prop inside alcove
      if (hasDoor) {
        g.fillStyle = "#4d3221";
        g.strokeStyle = "#0b090d";
        g.lineWidth = 2.5;
        const bx = ax + (sideSign < 0 ? 32 : alcoveW - 32);
        const by = ay + alcoveH - 4;
        g.beginPath(); g.ellipse(bx, by, 16, 11, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = "#242228";
        g.beginPath(); g.ellipse(bx, by - 3, 14, 8, 0, 0, Math.PI * 2); g.stroke();
      }
    };

    if (doors.W) drawSideAlcove(-1, true);
    if (doors.E) drawSideAlcove(1, true);

    // 2. MAIN CHAMBER EXTERIOR THICK STONE WALL FRAME (3/4 Top-Down Depth)
    const wallTopH = 112;
    const wallSideW = 30;
    const wallBotH = 30;

    // Outer thick wall silhouette
    g.fillStyle = "#221e24";
    g.strokeStyle = "#08070a";
    g.lineWidth = 5;
    g.fillRect(-hw - wallSideW, -hh - wallTopH, hw * 2 + wallSideW * 2, hh * 2 + wallTopH + wallBotH);
    g.strokeRect(-hw - wallSideW, -hh - wallTopH, hw * 2 + wallSideW * 2, hh * 2 + wallTopH + wallBotH);

    // Top beveled parapet blocks along North wall
    g.fillStyle = isBoss ? "#3d2c31" : "#443d3e";
    g.fillRect(-hw - wallSideW, -hh - wallTopH, hw * 2 + wallSideW * 2, 26);
    g.strokeStyle = "#0c0a0e";
    g.lineWidth = 2.5;
    for (let x = -hw - wallSideW; x < hw + wallSideW; x += 56) {
      const w = Math.min(56, hw + wallSideW - x);
      g.fillStyle = rand() > 0.5 ? (isBoss ? "#473339" : "#4d4545") : (isBoss ? "#38272c" : "#3f393b");
      g.fillRect(x, -hh - wallTopH, w, 26);
      g.strokeRect(x, -hh - wallTopH, w, 26);
    }

    // North 3/4 vertical stone masonry face (y: -hh - 86 to -hh)
    const northGrad = g.createLinearGradient(0, -hh - 86, 0, -hh);
    northGrad.addColorStop(0, isBoss ? "#36242b" : "#3b3538");
    northGrad.addColorStop(1, isBoss ? "#21161c" : "#242024");
    g.fillStyle = northGrad;
    g.fillRect(-hw, -hh - 86, hw * 2, 86);

    // Individual weathered stone masonry blocks on North wall
    const brickH = 21.5;
    for (let row = 0; row < 4; row++) {
      const y = -hh - 86 + row * brickH;
      const offset = (row % 2) * 28;
      for (let x = -hw - offset; x < hw; x += 58) {
        const bx = Math.max(-hw, x);
        const bw = Math.min(x + 58, hw) - bx;
        if (bw <= 4) continue;
        const shade = (rand() - 0.5) * 18;
        const r = Math.round((isBoss ? 54 : 58) + shade);
        const gr = Math.round((isBoss ? 38 : 52) + shade);
        const b = Math.round((isBoss ? 44 : 53) + shade);
        g.fillStyle = `rgb(${r},${gr},${b})`;
        g.fillRect(bx + 1, y + 1, bw - 2, brickH - 2);
        g.strokeStyle = "#141117";
        g.lineWidth = 1.6;
        g.strokeRect(bx, y, bw, brickH);
      }
    }

    // North wall gothic arched barred windows (left & right of center arch, like 1000015087.png!)
    [-255, 255].forEach((wx) => {
      g.fillStyle = "#0e0c12";
      g.beginPath();
      g.moveTo(wx - 16, -hh - 26);
      g.lineTo(wx - 16, -hh - 54);
      g.arc(wx, -hh - 54, 16, Math.PI, 0, false);
      g.lineTo(wx + 16, -hh - 26);
      g.closePath();
      g.fill();
      g.strokeStyle = "#564d4e";
      g.lineWidth = 3.5;
      g.stroke();
      g.strokeStyle = "#2b272e";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(wx, -hh - 70); g.lineTo(wx, -hh - 26); g.stroke();
      g.beginPath(); g.moveTo(wx - 15, -hh - 46); g.lineTo(wx + 15, -hh - 46); g.stroke();
    });

    // North wall grand stone archway center (open passage if North door exists, dark sealed iron gate otherwise)
    g.save();
    g.fillStyle = "#09080c";
    g.beginPath();
    g.moveTo(-44, -hh);
    g.lineTo(-44, -hh - 46);
    g.arc(0, -hh - 46, 44, Math.PI, 0, false);
    g.lineTo(44, -hh);
    g.closePath();
    g.fill();
    g.strokeStyle = "#5c5354";
    g.lineWidth = 5;
    g.stroke();
    if (!doors.N) {
      g.strokeStyle = "#2b272e";
      g.lineWidth = 3;
      for (let gx = -30; gx <= 30; gx += 12) {
        g.beginPath(); g.moveTo(gx, -hh - 82); g.lineTo(gx, -hh); g.stroke();
      }
      g.beginPath(); g.moveTo(-42, -hh - 30); g.lineTo(42, -hh - 30); g.stroke();
    }
    g.restore();

    // Left, Right & Bottom beveled stone walls
    const drawWallStrip = (rx, ry, rw, rh, vertical) => {
      g.fillStyle = isBoss ? "#38282d" : "#3f383a";
      g.fillRect(rx, ry, rw, rh);
      g.strokeStyle = "#0b090e";
      g.lineWidth = 2.5;
      if (vertical) {
        for (let y = ry; y < ry + rh; y += 52) {
          const h = Math.min(52, ry + rh - y);
          g.fillStyle = rand() > 0.5 ? (isBoss ? "#402d33" : "#474041") : (isBoss ? "#312227" : "#3a3437");
          g.fillRect(rx, y, rw, h);
          g.strokeRect(rx, y, rw, h);
        }
      } else {
        for (let x = rx; x < rx + rw; x += 56) {
          const w = Math.min(56, rx + rw - x);
          g.fillStyle = rand() > 0.5 ? (isBoss ? "#402d33" : "#474041") : (isBoss ? "#312227" : "#3a3437");
          g.fillRect(x, ry, w, rh);
          g.strokeRect(x, ry, w, rh);
        }
      }
    };
    drawWallStrip(-hw - wallSideW, -hh - wallTopH + 26, wallSideW, hh * 2 + wallTopH - 26 + wallBotH, true);
    drawWallStrip(hw, -hh - wallTopH + 26, wallSideW, hh * 2 + wallTopH - 26 + wallBotH, true);
    drawWallStrip(-hw - wallSideW, hh, hw * 2 + wallSideW * 2, wallBotH, false);

    // Cut clean doorway openings into Left/Right/Bottom walls where portals exist
    if (doors.W) {
      g.fillStyle = "#363034";
      g.fillRect(-hw - wallSideW - 2, -62, wallSideW + 4, 124);
      g.fillStyle = "#18151a";
      g.fillRect(-hw - wallSideW, -66, wallSideW, 6);
      g.fillRect(-hw - wallSideW, 60, wallSideW, 6);
    }
    if (doors.E) {
      g.fillStyle = "#363034";
      g.fillRect(hw - 2, -62, wallSideW + 4, 124);
      g.fillStyle = "#18151a";
      g.fillRect(hw, -66, wallSideW, 6);
      g.fillRect(hw, 60, wallSideW, 6);
    }
    if (doors.S) {
      g.fillStyle = "#2b262a";
      g.fillRect(-52, hh - 2, 104, wallBotH + 4);
      g.strokeStyle = "#6b5a49";
      g.lineWidth = 3;
      g.strokeRect(-52, hh, 104, wallBotH);
    }

    // 3. WEATHERED FLAGSTONE CHAMBER FLOOR (Rich textured stone tiles!)
    g.save();
    g.beginPath();
    g.rect(-hw, -hh, hw * 2, hh * 2);
    g.clip();

    // Base warm-charcoal stone floor
    const floorBase = g.createRadialGradient(0, 0, 40, 0, 0, hw * 1.12);
    floorBase.addColorStop(0, isBoss ? "#402d2f" : (isElite ? "#423732" : "#4a413b"));
    floorBase.addColorStop(0.68, isBoss ? "#2e2024" : "#352e2c");
    floorBase.addColorStop(1, "#1e1a1d");
    g.fillStyle = floorBase;
    g.fillRect(-hw, -hh, hw * 2, hh * 2);

    // Flagstone grid with individual organic color variation, bevels & cracks
    const tileW = 64;
    const tileH = 58;
    for (let gy = -hh; gy < hh; gy += tileH) {
      const rowShift = ((Math.round((gy + hh) / tileH)) % 2) * 16;
      for (let gx = -hw - rowShift; gx < hw; gx += tileW) {
        const delta = (rand() - 0.5) * 18;
        const baseR = isBoss ? 64 : 74;
        const baseG = isBoss ? 48 : 66;
        const baseB = isBoss ? 50 : 60;
        g.fillStyle = `rgba(${Math.round(baseR + delta)}, ${Math.round(baseG + delta)}, ${Math.round(baseB + delta)}, 0.42)`;
        g.fillRect(gx + 2, gy + 2, tileW - 4, tileH - 4);

        // Top-left subtle stone highlight bevel
        g.strokeStyle = "rgba(215, 198, 175, 0.08)";
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(gx + 3, gy + tileH - 4);
        g.lineTo(gx + 3, gy + 3);
        g.lineTo(gx + tileW - 4, gy + 3);
        g.stroke();

        // Deep mortar joint
        g.strokeStyle = "rgba(12, 10, 14, 0.65)";
        g.lineWidth = 2;
        g.strokeRect(gx, gy, tileW, tileH);

        // Occasional weathered stone crack
        if (rand() < 0.22) {
          const cx = gx + 12 + rand() * (tileW - 24);
          const cy = gy + 12 + rand() * (tileH - 24);
          g.strokeStyle = "rgba(10, 8, 12, 0.55)";
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + (rand() - 0.5) * 20, cy + (rand() - 0.5) * 18);
          g.lineTo(cx + (rand() - 0.5) * 26, cy + (rand() - 0.5) * 22);
          g.stroke();
        }
      }
    }

    // Subtle weathered combat stains & scattered pebbles/bones on floor (matching concept art atmosphere!)
    for (let i = 0; i < 6; i++) {
      const sx = (rand() - 0.5) * (hw * 1.4);
      const sy = (rand() - 0.5) * (hh * 1.3);
      const sr = 12 + rand() * 20;
      g.fillStyle = "rgba(92, 16, 20, 0.30)";
      g.beginPath();
      g.ellipse(sx, sy, sr, sr * 0.62, rand() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    // Scattered small skeletal rib/bone details near outer corners
    const boneSpots = [
      [-hw + 68, hh - 56],
      [hw - 72, -hh + 58],
      [-hw + 122, -hh + 44]
    ];
    boneSpots.forEach(([bx, by]) => {
      g.save();
      g.translate(bx, by);
      g.rotate(rand() * 1.5 - 0.75);
      g.strokeStyle = "#b8ab93";
      g.lineWidth = 3;
      g.lineCap = "round";
      g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke();
      g.fillStyle = "#c9bca4";
      g.beginPath(); g.arc(-13, -2, 2.6, 0, Math.PI * 2); g.arc(-13, 2, 2.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(13, -2, 2.6, 0, Math.PI * 2); g.arc(13, 2, 2.6, 0, Math.PI * 2); g.fill();
      g.restore();
    });

    // Cracked decorative stone floor emblem in center (subtle brass/stone inlay)
    g.strokeStyle = isBoss ? "rgba(186, 52, 68, 0.25)" : "rgba(188, 152, 92, 0.16)";
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, 88, 0, Math.PI * 2); g.stroke();

    // Two weathered broken low stone pillar bases in lower left/right (purely visual floor props near perimeter)
    [[-215, 228], [215, 228]].forEach(([px, py]) => {
      g.fillStyle = "rgba(8, 6, 10, 0.5)";
      g.beginPath(); g.ellipse(px + 4, py + 14, 24, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#5c534c";
      g.strokeStyle = "#120f14";
      g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(px, py + 8, 19, 10, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#6e645b";
      g.fillRect(px - 15, py - 24, 30, 32);
      g.strokeRect(px - 15, py - 24, 30, 32);
      g.fillStyle = "#857a6f";
      g.beginPath();
      g.moveTo(px - 15, py - 24);
      g.lineTo(px - 5, py - 32);
      g.lineTo(px + 7, py - 26);
      g.lineTo(px + 15, py - 29);
      g.lineTo(px + 15, py - 20);
      g.lineTo(px - 15, py - 20);
      g.closePath();
      g.fill();
      g.stroke();
    });

    // Deep ambient occlusion shadow cast by North & Side stone walls onto floor
    const topAo = g.createLinearGradient(0, -hh, 0, -hh + 52);
    topAo.addColorStop(0, "rgba(6, 5, 8, 0.72)");
    topAo.addColorStop(1, "rgba(6, 5, 8, 0)");
    g.fillStyle = topAo;
    g.fillRect(-hw, -hh, hw * 2, 52);

    const leftAo = g.createLinearGradient(-hw, 0, -hw + 38, 0);
    leftAo.addColorStop(0, "rgba(6, 5, 8, 0.55)");
    leftAo.addColorStop(1, "rgba(6, 5, 8, 0)");
    g.fillStyle = leftAo;
    g.fillRect(-hw, -hh, 38, hh * 2);

    const rightAo = g.createLinearGradient(hw, 0, hw - 38, 0);
    rightAo.addColorStop(0, "rgba(6, 5, 8, 0.55)");
    rightAo.addColorStop(1, "rgba(6, 5, 8, 0)");
    g.fillStyle = rightAo;
    g.fillRect(hw - 38, -hh, 38, hh * 2);

    g.restore();

    // Inner stone floor crisp dark border
    g.strokeStyle = "#0b090e";
    g.lineWidth = 3.5;
    g.strokeRect(-hw, -hh, hw * 2, hh * 2);

    g.restore();

    const entry = { canvas: off, ox, oy };
    if (chamberCache.size > 48) chamberCache.clear();
    chamberCache.set(cacheKey, entry);
    return entry;
  }

  function drawArena(time, themeColor, room) {
    const { CX, CY, HALF_W, HALF_H } = Config.ARENA;
    const hw = HALF_W || 510;
    const hh = HALF_H || 350;

    // 1. Stamp cached 3/4 stone dungeon chamber
    const cached = getChamberCanvas(room);
    ctx.drawImage(cached.canvas, CX - cached.ox, CY - cached.oy);

    // 2. Dynamic warm flickering fire braziers in the 4 chamber corners (cached glow stamp)
    const brazierGlow = getGlowStamp("brazier_fire", [
      [0, "rgba(255, 168, 56, 0.34)"],
      [0.5, "rgba(234, 88, 12, 0.14)"],
      [1, "rgba(234, 88, 12, 0)"]
    ]);
    const braziers = [
      [CX - hw + 62, CY - hh + 48],
      [CX + hw - 62, CY - hh + 48],
      [CX - hw + 62, CY + hh - 56],
      [CX + hw - 62, CY + hh - 56]
    ];

    for (let idx = 0; idx < braziers.length; idx++) {
      const bx = braziers[idx][0];
      const by = braziers[idx][1];
      const flick = Math.sin(time * 9.5 + idx * 1.9) * 0.14 + Math.cos(time * 15 + idx) * 0.06;
      const glowR = 115 * (1 + flick * 0.6);

      // Warm orange light pool across flagstones
      stampGlow(brazierGlow, bx, by, glowR, 1);

      // Iron tripod & bowl
      ctx.fillStyle = "rgba(0,0,0,0.52)";
      ctx.beginPath(); ctx.ellipse(bx, by + 13, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b252b";
      ctx.strokeStyle = "#0b090d";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(bx, by + 2, 16, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#7a5e39";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(bx, by + 1, 13, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

      // Animated jagged flame tongues
      const fh = 18 + flick * 16;
      ctx.fillStyle = "#ea580c";
      ctx.beginPath();
      ctx.moveTo(bx - 11, by + 1);
      ctx.quadraticCurveTo(bx - 6, by - fh * 0.85, bx, by - fh);
      ctx.quadraticCurveTo(bx + 7, by - fh * 0.8, bx + 11, by + 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(bx - 7, by + 1);
      ctx.quadraticCurveTo(bx - 3, by - fh * 0.55, bx + Math.sin(time * 12 + idx) * 2, by - fh * 0.72);
      ctx.quadraticCurveTo(bx + 4, by - fh * 0.5, bx + 7, by + 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fef3c7";
      ctx.beginPath(); ctx.arc(bx, by - 3, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // 3. Wall torches mounted on North stone wall flanking the central arch
    const torchGlow = getGlowStamp("wall_torch", [
      [0, "rgba(255, 192, 82, 0.42)"],
      [0.55, "rgba(234, 88, 12, 0.14)"],
      [1, "rgba(234, 88, 12, 0)"]
    ]);
    const torches = [
      [CX - 118, CY - hh - 36],
      [CX + 118, CY - hh - 36]
    ];
    for (let idx = 0; idx < torches.length; idx++) {
      const tx = torches[idx][0];
      const ty = torches[idx][1];
      const fl = 1 + Math.sin(time * 11 + idx * 2.3) * 0.14;
      stampGlow(torchGlow, tx, ty, 72 * fl, 1);

      ctx.fillStyle = "#3a3236";
      ctx.fillRect(tx - 3, ty + 2, 6, 16);
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.ellipse(tx, ty - 2, 5.5, 9 * fl, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath(); ctx.ellipse(tx, ty, 3, 5 * fl, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawDungeonVignette(W, H) {
    ctx.drawImage(getVignetteCanvas(W, H), 0, 0);
  }

  // 넓은 방에서 화면 밖에 있는 보스/상자/포탈/더미 방향을 깔끔하게 표시
  function drawOffscreenMarkers(room, localPlayer, W, H) {
    const halfW = W / 2;
    const halfH = H / 2;
    const padX = 28;
    const padTop = 104;
    const padBot = 165;

    const markers = [];
    if (room.boss) {
      markers.push({ x: room.boss.x, y: room.boss.y, color: "#ff3355", label: "BOSS" });
    }
    room.chests.forEach((ch) => {
      const hasLoot = !ch.opened || (Array.isArray(ch.lootItems) && ch.lootItems.length > 0);
      if (hasLoot) {
        markers.push({ x: ch.x, y: ch.y, color: ch.locked ? "#ff8296" : "#ffd859", label: ch.locked ? "🔒" : "📦" });
      }
    });
    (room.drops || []).forEach((pile) => {
      if (pile && pile.isGroundDrop && Array.isArray(pile.lootItems) && pile.lootItems.length > 0) {
        markers.push({ x: pile.x, y: pile.y, color: "#78e0ff", label: "🎒" });
      }
    });
    Systems.Portal.getPortalsForRoom(room).forEach((pt) => {
      markers.push({
        x: pt.x, y: pt.y,
        color: pt.targetType === "boss" ? "#ff3b5c" : ((pt.targetCleared || pt.targetVisited) ? "#38bdf8" : "#c084fc"),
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
      const isSide = p.dir === "W" || p.dir === "E";

      // Visual grammar matching concept art:
      // - Boss portal: Crimson-Violet intense vortex
      // - Visited / return portal: Luminous Ice-Blue vortex
      // - Unvisited / advancing portal: Arcane Purple-Gold vortex
      let mainCol = "#a855f7", subCol = "#f0abfc", sparkCol = "#fde047", label = `${p.label} 포탈`;
      let glowKey = "portal_arcane";
      if (p.targetType === "boss") {
        mainCol = "#ff2d55"; subCol = "#e879f9"; sparkCol = "#ffb3c1"; label = "BOSS 포탈";
        glowKey = "portal_boss";
      } else if (p.targetCleared || p.targetVisited) {
        mainCol = "#38bdf8"; subCol = "#bae6fd"; sparkCol = "#7dd3fc"; label = p.targetCleared ? `${p.label} ✓` : `${p.label} 포탈`;
        glowKey = "portal_ice";
      }

      // Floor light spill casting onto nearby stone flagstones (pre-baked glow stamp)
      const spillStamp = getGlowStamp(glowKey, [
        [0, mainCol + "78"],
        [0.52, mainCol + "28"],
        [1, "rgba(0,0,0,0)"]
      ]);
      const spillR = p.radius * (isChannelingThis ? 2.15 : 1.78);
      stampGlow(spillStamp, 0, 0, spillR, 1);

      // Clear circular stay-inside zone ring matching exact portal radius (56px)
      ctx.save();
      ctx.fillStyle = isChannelingThis ? "rgba(244, 201, 107, 0.14)" : (mainCol + "18");
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isChannelingThis ? "rgba(255, 224, 130, 0.92)" : (subCol + "88");
      ctx.lineWidth = isChannelingThis ? 2.6 : 1.6;
      ctx.setLineDash(isChannelingThis ? [10, 6] : [6, 7]);
      ctx.lineDashOffset = -time * (isChannelingThis ? 42 : 16);
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Vertical elliptical portal gate on West/East walls, horizontal on North/South
      ctx.save();
      const rx = isSide ? p.radius * 0.48 : p.radius * 0.82;
      const ry = isSide ? p.radius * 0.88 : p.radius * 0.52;

      // Soft outer halo behind gate (replaces expensive 20~30px shadowBlur)
      stampGlow(spillStamp, 0, 0, Math.max(rx, ry) * (isChannelingThis ? 1.55 : 1.32), isChannelingThis ? 0.95 : 0.72);

      // Outer luminous vortex body
      ctx.fillStyle = mainCol;
      ctx.globalAlpha = 0.86;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = subCol;
      ctx.lineWidth = isChannelingThis ? 4.5 : 3;
      ctx.stroke();

      // Dark void center
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#090612";
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.68, ry * 0.68, 0, 0, Math.PI * 2); ctx.fill();

      // Crisp luminous inner swirl ring
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = isChannelingThis ? 3.2 : 2.1;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -time * (isChannelingThis ? 68 : 34);
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      // Energy tendrils streaming inward from portal
      ctx.strokeStyle = sparkCol;
      ctx.lineWidth = 1.6;
      const inDir = p.dir === "W" ? 1 : (p.dir === "E" ? -1 : 0);
      if (inDir !== 0) {
        for (let k = -1; k <= 1; k++) {
          const wave = Math.sin(time * 5 + k * 2.1) * 7;
          ctx.beginPath();
          ctx.moveTo(0, k * 16);
          ctx.quadraticCurveTo(inDir * 24, k * 14 + wave, inDir * 44, k * 10 - wave * 0.6);
          ctx.stroke();
        }
      }
      ctx.restore();

      if (isChannelingThis && ch.duration > 0) {
        const prog = Math.min(1, ch.elapsed / ch.duration);
        ctx.strokeStyle = "#f4c96b";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        ctx.stroke();
      }

      // Dark stone-brass nameplate above portal (cached label width)
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      const tw = getLabelWidth(label);
      const ly = -ry - 18;
      ctx.fillStyle = "rgba(15, 13, 18, 0.88)";
      ctx.strokeStyle = "#8a6d3b";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-tw / 2, ly - 10, tw, 17);
      ctx.strokeRect(-tw / 2, ly - 10, tw, 17);
      ctx.fillStyle = "#f5ead6";
      ctx.fillText(label, 0, ly + 2);
      ctx.restore();
    });
  }

  // 채널링 중 이동해도 포탈과 연결된 마력 선을 표시해 시각적 일관성 강화
  function drawChannelingTether(p, time) {
    const ch = p.channeling;
    if (!ch || !ch.active) return;
    ctx.save();
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 60;
    ctx.strokeStyle = "rgba(91, 238, 255, 0.24)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(ch.portalX, ch.portalY);
    ctx.stroke();

    ctx.strokeStyle = "rgba(130, 244, 255, 0.85)";
    ctx.lineWidth = 3;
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
    ctx.translate(p.x, p.y - 78);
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

  function drawLootChannelOverlay(p, world) {
    const rev = Systems.Combat.getActiveRevealState ? Systems.Combat.getActiveRevealState() : null;
    if (!rev) return;
    const prog = Math.min(1, rev.progress);
    const yOff = (p.channeling && p.channeling.active) ? -104 : -76;

    ctx.save();
    ctx.translate(p.x, p.y + yOff);
    const bw = 96, bh = 9;
    ctx.fillStyle = "rgba(10, 8, 22, 0.92)";
    ctx.strokeStyle = "#f4c96b";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

    ctx.fillStyle = "#f4c96b";
    ctx.fillRect(-bw / 2 + 1.5, -bh / 2 + 1.5, (bw - 3) * prog, bh - 3);
    ctx.restore();
  }

  function drawChests(room) {
    const remaining = room.enemies.length + (room.boss ? 1 : 0);
    room.chests.forEach((ch) => {
      ctx.save();
      ctx.translate(ch.x, ch.y);
      const img = Systems.Assets.get("chest");
      const lootCount = Array.isArray(ch.lootItems) ? ch.lootItems.length : 0;
      const isEmpty = ch.opened && lootCount === 0;
      const bob = isEmpty || ch.locked ? 0 : Math.sin(ch.pulse) * 3;

      if (isEmpty) {
        ctx.globalAlpha = 0.35;
        if (img) ctx.drawImage(img, -28, -28, 56, 56);
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = "#9d92b8";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("비어있음", 0, -30);
        ctx.restore();
        return;
      }

      if (ch.opened && lootCount > 0) {
        const chestGlow = getGlowStamp("chest_gold", [
          [0, "rgba(255, 216, 94, 0.52)"],
          [0.55, "rgba(255, 216, 94, 0.16)"],
          [1, "rgba(255, 216, 94, 0)"]
        ]);
        stampGlow(chestGlow, 0, bob, 46, 1);
        if (img) ctx.drawImage(img, -33, -33 + bob, 66, 66);
        else { ctx.fillStyle = "#e0a52c"; ctx.fillRect(-20, -14, 40, 28); }

        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#000";
        const lbl = `전리품 (${lootCount})`;
        ctx.strokeText(lbl, 0, -36);
        ctx.fillStyle = "#ffe58a";
        ctx.fillText(lbl, 0, -36);
        ctx.restore();
        return;
      }

      if (ch.locked) {
        const dimmedChest = getLockedChestBitmap(img);
        if (dimmedChest) ctx.drawImage(dimmedChest, -32, -32, 64, 64);
        else { ctx.fillStyle = "#5c422a"; ctx.fillRect(-18, -14, 36, 26); }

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
        const openGlow = ch.tier === "boss"
          ? getGlowStamp("chest_boss", [
            [0, "rgba(255, 87, 210, 0.56)"],
            [0.55, "rgba(255, 87, 210, 0.18)"],
            [1, "rgba(255, 87, 210, 0)"]
          ])
          : getGlowStamp("chest_gold", [
            [0, "rgba(255, 216, 94, 0.52)"],
            [0.55, "rgba(255, 216, 94, 0.16)"],
            [1, "rgba(255, 216, 94, 0)"]
          ]);
        stampGlow(openGlow, 0, bob, 48, 1);
        if (img) ctx.drawImage(img, -34, -34 + bob, 68, 68);
        else { ctx.fillStyle = "#e0a52c"; ctx.fillRect(-20, -14, 40, 28); }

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

    // 로컬 플레이어 수동 조준 방향 화살표 + 공격 조이스틱 드래그 시 조준선 표시
    if (p.isLocal) {
      const aimingStick = Systems.Input.isAimStickActive && Systems.Input.isAimStickActive();
      ctx.save();
      ctx.rotate(p.facing);
      if (aimingStick) {
        ctx.strokeStyle = "rgba(255, 226, 138, 0.55)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(44, 0);
        ctx.lineTo(124, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Subtle translucent halo + sharp arrow (replaces shadowBlur)
      ctx.fillStyle = cls.bulletColor;
      ctx.globalAlpha = aimingStick ? 0.34 : 0.24;
      ctx.beginPath();
      ctx.moveTo(47, 0);
      ctx.lineTo(29, -9.5);
      ctx.lineTo(33, 0);
      ctx.lineTo(29, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = aimingStick ? "#ffe694" : cls.bulletColor;
      ctx.beginPath();
      ctx.moveTo(44, 0);
      ctx.lineTo(31, -7.5);
      ctx.lineTo(34.5, 0);
      ctx.lineTo(31, 7.5);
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

    // Grounded stride tilt & footstep lift ONLY while walking (planted when idle!)
    const walkPhase = time * 8.5;
    const strideY = p.isMoving ? Math.abs(Math.sin(walkPhase)) * -3.5 : 0;
    const strideTilt = p.isMoving ? Math.sin(walkPhase) * 0.055 : 0;

    // Warrior melee greatsword swing character motion (lunge forward + upper-body twist + strike squash)
    let atkLungeX = 0, atkLungeY = 0, atkTilt = 0, atkScaleX = 1, atkScaleY = 1;
    let swingProg = -1;
    if (p.attackAnim && p.attackAnim.active) {
      const dur = Math.max(0.01, p.attackAnim.duration || 0.24);
      swingProg = Utils.clamp(1 - p.attackAnim.timer / dur, 0, 1);
      const impulse = Math.sin(swingProg * Math.PI);
      atkLungeX = Math.cos(p.attackAnim.angle) * impulse * 11;
      atkLungeY = Math.sin(p.attackAnim.angle) * impulse * 11;
      // Wind-up twist -> snappy follow-through twist
      const twistCurve = swingProg < 0.28 ? -0.18 * (swingProg / 0.28) : 0.22 * Math.sin(((swingProg - 0.28) / 0.72) * Math.PI);
      atkTilt = (p.attackAnim.dir || 1) * twistCurve;
      atkScaleX = 1 + impulse * 0.07;
      atkScaleY = 1 - impulse * 0.04;
    }

    // Render the exact selected lobby character in the dungeon (pre-baked bitmap, zero shadowBlur!)
    const lobbyKey = p.lobbyClassId
      || (p.classId === "swordsman" ? "fighter" : (p.classId === "mage" ? "wizard" : "ranger"));
    const lobbyImg = getLobbyHeroSprite(lobbyKey);
    const fallbackImg = Systems.Assets.get(cls.spriteKey);

    if (lobbyImg) {
      const heroGlow = getGlowStamp(p.isDummy ? "hero_dummy" : "hero_local", [
        [0, p.isDummy ? "rgba(255, 174, 66, 0.28)" : "rgba(232, 184, 96, 0.24)"],
        [1, "rgba(0, 0, 0, 0)"]
      ]);
      stampGlow(heroGlow, atkLungeX, strideY + atkLungeY - 14, 46, 1);
      ctx.save();
      ctx.translate(atkLungeX, strideY + atkLungeY);
      ctx.rotate(strideTilt + atkTilt);
      ctx.scale(p.facingFlip ? -atkScaleX : atkScaleX, atkScaleY);
      const drawW = 72;
      const drawH = 85;
      ctx.drawImage(lobbyImg, -drawW / 2, -drawH + 22, drawW, drawH);
      ctx.restore();
    } else if (fallbackImg) {
      ctx.save();
      ctx.translate(atkLungeX, strideY + atkLungeY);
      ctx.rotate(atkTilt);
      if (p.facingFlip) ctx.scale(-1, 1);
      const sz = 76;
      ctx.drawImage(fallbackImg, -sz / 2, -sz / 2 - 6, sz, sz);
      ctx.restore();
    } else {
      ctx.fillStyle = cls.ringColor;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    }

    // Dynamic swinging Renaissance/Picasso Greatsword rendered in warrior's hands during swing!
    if (swingProg >= 0 && cls.id === "swordsman") {
      drawWarriorSwingBlade(p, swingProg, atkLungeX, atkLungeY);
    }

    if (p.isDummy) {
      ctx.globalAlpha = 1;
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.strokeText(p.name, 0, -68);
      ctx.fillStyle = "#ffd166";
      ctx.fillText(p.name, 0, -68);

      const bw = 44;
      ctx.fillStyle = "#160d1f";
      ctx.fillRect(-bw / 2, -62, bw, 5);
      ctx.fillStyle = "#ffae42";
      ctx.fillRect(-bw / 2, -62, bw * Math.max(0, p.hp / p.maxHp), 5);
    }

    ctx.restore();
  }

  // ==================== 판타지 몬스터 6종 + 엘리트 렌더링 ====================
  function drawMonster(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.isElite) {
      const eliteGlow = getGlowStamp("elite_aura", [
        [0, "rgba(255, 58, 92, 0.48)"],
        [0.6, "rgba(150, 38, 224, 0.24)"],
        [1, "rgba(0,0,0,0)"]
      ]);
      stampGlow(eliteGlow, 0, 0, e.radius * 1.9, 1);
    }

    ctx.fillStyle = "rgba(0,0,0,0.44)";
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.82, e.radius * 0.9, e.radius * 0.4, 0, 0, Math.PI * 2); ctx.fill();

    const curWorld = Systems.Combat.getWorld();
    const frozenIntro = !!(curWorld && curWorld.intro && curWorld.intro.active);
    const isSlime = e.typeKey === "slime";
    const bounce = frozenIntro ? 0 : Math.sin(e.animPhase);
    const bob = frozenIntro ? 0 : (isSlime ? -Math.max(0, -bounce) * 5.5 : bounce * (e.typeKey === "bat" ? 6 : 2.5));
    ctx.save();
    ctx.translate(0, bob);
    if (isSlime && !frozenIntro) {
      ctx.scale(1 + bounce * 0.08, 1 - bounce * 0.08);
    }

    const spriteKey = (e.spriteKey && Systems.Assets.get(e.spriteKey)) ? e.spriteKey : ("monster_" + e.typeKey);
    const customSprite = Systems.Assets.get(spriteKey);
    if (customSprite) {
      const sz = e.radius * (isSlime ? 2.85 : 2.6);
      const oy = -sz / 2 - (isSlime ? 4 : 0);
      ctx.drawImage(customSprite, -sz / 2, oy, sz, sz);
      if (e.hitFlash > 0) {
        const flashBmp = getFlashSpriteBitmap(spriteKey, customSprite);
        if (flashBmp) {
          ctx.globalAlpha = 0.65;
          ctx.drawImage(flashBmp, -sz / 2, oy, sz, sz);
          ctx.globalAlpha = 1;
        }
      }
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

    if (e.typeKey === "slime") {
      ctx.fillStyle = main;
      ctx.strokeStyle = "#162918";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 2, r * 0.88, Math.PI, 0);
      ctx.quadraticCurveTo(r * 0.95, r * 0.82, 0, r * 0.82);
      ctx.quadraticCurveTo(-r * 0.95, r * 0.82, -r * 0.88, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffe86b";
      ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.08, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.28, -r * 0.08, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (e.typeKey === "skeleton_warrior" || e.typeKey === "skeleton_archer") {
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

    const bossAura = b.archetype === "lich"
      ? getGlowStamp("boss_lich", [[0, "rgba(130, 62, 235, 0.45)"], [1, "rgba(0,0,0,0)"]])
      : getGlowStamp("boss_brute", [[0, "rgba(224, 64, 38, 0.45)"], [1, "rgba(0,0,0,0)"]]);
    stampGlow(bossAura, 0, 0, b.radius * 2.0, 1);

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

      const lichOrbGlow = getGlowStamp("lich_orb", [[0, "rgba(120, 255, 214, 0.65)"], [1, "rgba(120, 255, 214, 0)"]]);
      stampGlow(lichOrbGlow, r * 0.9, -r * 0.25, 22, 1);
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
      ctx.fillStyle = "rgba(255, 59, 59, 0.35)";
      ctx.fillRect(-17, -17, 15, 11); ctx.fillRect(2, -17, 15, 11);
      ctx.fillStyle = "#ff3b3b";
      ctx.fillRect(-14, -14, 9, 5); ctx.fillRect(5, -14, 9, 5);
    }

    ctx.restore();
  }

  function drawDrops(drops) {
    if (!drops || drops.length === 0) return;
    const bagCol = "#e6b85c";
    const bagImg = Systems.Assets.get("loot_bag");
    const bagGlow = getGlowStamp("loot_bag_gold", [
      [0, "rgba(230, 184, 92, 0.48)"],
      [0.55, "rgba(230, 184, 92, 0.14)"],
      [1, "rgba(230, 184, 92, 0)"]
    ]);

    drops.forEach((pile) => {
      if (!pile || !pile.isGroundDrop || !Array.isArray(pile.lootItems) || pile.lootItems.length === 0) return;

      const bob = Math.sin(pile.pulse || 0) * 2.5;

      ctx.save();
      ctx.translate(pile.x, pile.y);

      // 바닥 그림자
      ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
      ctx.beginPath();
      ctx.ellipse(0, 14, 21, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // 통일된 가방 발광 테두리 링
      ctx.strokeStyle = bagCol;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 11, 22, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 통일된 가방 PNG 스프라이트 (사전 캐시 글로우 스탬프)
      stampGlow(bagGlow, 0, -4 + bob, 28, 1);
      if (bagImg) {
        ctx.drawImage(bagImg, -20, -24 + bob, 40, 40);
      } else {
        // 이미지 로딩 전 폴백 가방 도형
        ctx.fillStyle = "#7a4a24";
        ctx.strokeStyle = "#e6b85c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-14, -14 + bob, 28, 26, 6);
        ctx.fill();
        ctx.stroke();
      }

      // 전리품 개수 라벨
      const lbl = `전리품 (${pile.lootItems.length})`;
      ctx.font = "bold 10.5px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.strokeText(lbl, 0, -28);
      ctx.fillStyle = "#ffe59e";
      ctx.fillText(lbl, 0, -28);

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

  // 전사 근접 대검 휘두르기 본체 검 모션 (관성 이징 스윙)
  function drawWarriorSwingBlade(p, prog, ox, oy) {
    const anim = p.attackAnim;
    const range = p.meleeRange || 118;
    const arcSpan = p.meleeArc || 2.26;
    const dir = anim.dir || 1;
    // Snappy cubic ease-out so the blade whips fast across the front arc
    const eased = 1 - Math.pow(1 - prog, 3);
    const startAng = anim.angle - dir * (arcSpan * 0.56);
    const endAng = anim.angle + dir * (arcSpan * 0.56);
    const bladeAng = startAng + (endAng - startAng) * eased;
    const bladeLen = Math.min(92, range * 0.78);
    const fade = prog > 0.78 ? 1 - (prog - 0.78) / 0.22 : 1;

    ctx.save();
    ctx.translate(ox, oy - 8);
    ctx.rotate(bladeAng);
    ctx.globalAlpha = Math.max(0, fade);

    // Subtle motion smear wedge trailing behind the swinging sword
    ctx.fillStyle = "rgba(255, 224, 132, 0.26)";
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(bladeLen, -dir * 16);
    ctx.lineTo(bladeLen + 8, 0);
    ctx.closePath();
    ctx.fill();

    // Grip & brass pommel
    ctx.fillStyle = "#2b161b";
    ctx.strokeStyle = "#0d0a0c";
    ctx.lineWidth = 2;
    ctx.fillRect(6, -3, 14, 6);
    ctx.strokeRect(6, -3, 14, 6);
    ctx.fillStyle = "#cfa048";
    ctx.beginPath(); ctx.arc(5, 0, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Crimson & brass Picasso-Renaissance crossguard
    ctx.fillStyle = "#9c282e";
    ctx.beginPath();
    ctx.moveTo(18, -13);
    ctx.lineTo(25, -9);
    ctx.lineTo(25, 9);
    ctx.lineTo(18, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Faceted two-tone steel/gold greatsword blade (crisp edge, zero shadowBlur)
    ctx.fillStyle = "#dfd4bc";
    ctx.beginPath();
    ctx.moveTo(24, -6);
    ctx.lineTo(bladeLen - 12, -4.5);
    ctx.lineTo(bladeLen + 6, 0);
    ctx.lineTo(24, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#c49440";
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(bladeLen + 6, 0);
    ctx.lineTo(bladeLen - 12, 4.5);
    ctx.lineTo(24, 6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#0d0a0c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, -6);
    ctx.lineTo(bladeLen - 12, -4.5);
    ctx.lineTo(bladeLen + 6, 0);
    ctx.lineTo(bladeLen - 12, 4.5);
    ctx.lineTo(24, 6);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  // 전사 대검 부채꼴 베기 궤적 (초승달 검기 호)
  function drawSlashArcs(arcs) {
    if (!arcs || arcs.length === 0) return;
    arcs.forEach((s) => {
      const prog = Utils.clamp(1 - s.life / Math.max(0.01, s.maxLife), 0, 1);
      const alpha = Math.max(0, 1 - Math.pow(prog, 1.55));
      const dir = s.dir || 1;
      const half = s.arcSpan * 0.54;
      const headEased = 1 - Math.pow(1 - Math.min(1, prog * 1.45), 3);
      const tailEased = Math.pow(prog, 1.6);

      const a0 = s.angle - dir * half;
      const a1 = s.angle + dir * half;
      const curHead = a0 + (a1 - a0) * headEased;
      const curTail = a0 + (a1 - a0) * tailEased;
      const startA = Math.min(curHead, curTail);
      const endA = Math.max(curHead, curTail);
      if (endA - startA < 0.04) return;

      const outerR = s.range * (0.94 + prog * 0.08);
      const innerR = outerR * (0.48 + prog * 0.24);

      ctx.save();
      ctx.translate(s.x, s.y - 6);
      ctx.globalAlpha = alpha;

      // Outer warm amber-crimson cleave sweep (layered glow without shadowBlur)
      ctx.fillStyle = "rgba(245, 166, 35, 0.44)";
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 3, startA, endA, false);
      ctx.arc(0, 0, innerR, endA, startA, true);
      ctx.closePath();
      ctx.fill();

      // Mid sharp golden edge
      ctx.strokeStyle = "#ffd972";
      ctx.lineWidth = 7 * (1 - prog * 0.55);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 4, startA, endA, false);
      ctx.stroke();

      // Razor bright ivory-white core rim
      ctx.strokeStyle = "#fff8dc";
      ctx.lineWidth = 3 * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 1, startA, endA, false);
      ctx.stroke();

      ctx.restore();
    });
  }

  function drawLightningArcs(arcs) {
    if (!arcs || arcs.length === 0) return;
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < arcs.length; i++) {
      const a = arcs[i];
      const alpha = Math.max(0, a.life / a.maxLife);
      const mx = (a.x1 + a.x2) / 2 + (Math.random() - 0.5) * 26;
      const my = (a.y1 + a.y2) / 2 + (Math.random() - 0.5) * 26;
      // Soft outer halo stroke + crisp core stroke (replaces shadowBlur)
      ctx.globalAlpha = alpha * 0.3;
      ctx.strokeStyle = "#5eeeff";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(a.x2, a.y2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#d8fbff";
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullets(playerBullets, enemyBullets) {
    for (let i = 0; i < playerBullets.length; i++) {
      const b = playerBullets[i];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.style === "slash") {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.ellipse(0, 0, b.radius * 2.15, b.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, b.radius * 1.8, b.radius * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.ellipse(2, 0, b.radius, b.radius * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      } else if (b.style === "arrow") {
        ctx.globalAlpha = 0.26;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.ellipse(0, 0, b.radius * 2.2, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(b.radius * 2.1, 0); ctx.lineTo(-b.radius * 1.4, -4); ctx.lineTo(-b.radius, 0); ctx.lineTo(-b.radius * 1.4, 4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(-b.radius, -1, b.radius * 2.4, 2);
      } else {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.48, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    for (let i = 0; i < enemyBullets.length; i++) {
      const b = enemyBullets[i];
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius * 1.65, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff5fa";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawShockwaves(shockwaves) {
    if (!shockwaves || shockwaves.length === 0) return;
    for (let i = 0; i < shockwaves.length; i++) {
      const s = shockwaves[i];
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha * 0.28;
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(particles) {
    if (!particles || particles.length === 0) return;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloatTexts(texts) {
    if (!texts || texts.length === 0) return;
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    let lastFont = "";
    for (let i = 0; i < texts.length; i++) {
      const f = texts[i];
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      const font = `${f.bold ? "900" : "700"} ${f.size}px sans-serif`;
      if (font !== lastFont) {
        ctx.font = font;
        lastFont = font;
      }
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }


  // ==================== 던전 입장 철창 (3/4 탑뷰 단조 철제 포르쿨리스 우리) ====================
  function getCageLiftState(intro) {
    const p = intro.phase === "opening" ? Utils.clamp(intro.gateOpenProgress || 0, 0, 1) : 0;
    const ease = 1 - Math.pow(1 - p, 3);
    return {
      liftY: ease * 108,
      alpha: Math.max(0, 1 - Math.pow(p, 1.35))
    };
  }

  function drawSpawnCageBack(intro, time) {
    const { liftY, alpha } = getCageLiftState(intro);
    if (alpha <= 0.01) return;

    const cx = intro.cageX;
    const cy = intro.cageY;
    const hw = intro.cageHalfW;
    const hh = intro.cageHalfH;
    const barH = 74;

    ctx.save();
    ctx.translate(cx, cy);

    // 바닥에 깔린 철창 그림자 & 돌 바닥 쇠받침 틀 (철창이 올라가면 그림자도 옅어짐)
    ctx.globalAlpha = alpha * 0.72;
    ctx.fillStyle = "rgba(6, 5, 8, 0.55)";
    ctx.fillRect(-hw - 6, -hh - 4, (hw + 6) * 2, (hh + 4) * 2);

    ctx.strokeStyle = "#3a3438";
    ctx.lineWidth = 4;
    ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);

    // 뒷면 철창살 & 상단 쇠빗장 (플레이어 뒤에 위치)
    ctx.globalAlpha = alpha;
    ctx.translate(0, -liftY);

    // 뒷면 상단 수평 쇠보
    ctx.fillStyle = "#262229";
    ctx.strokeStyle = "#0a080c";
    ctx.lineWidth = 2.5;
    ctx.fillRect(-hw, -hh - barH, hw * 2, 10);
    ctx.strokeRect(-hw, -hh - barH, hw * 2, 10);

    // 뒷면 수직 단조 철창살 (7개)
    const backCols = 7;
    for (let i = 0; i < backCols; i++) {
      const bx = -hw + (hw * 2 * i) / (backCols - 1);
      ctx.fillStyle = "#353038";
      ctx.fillRect(bx - 3, -hh - barH + 8, 6, barH - 6);
      ctx.strokeRect(bx - 3, -hh - barH + 8, 6, barH - 6);
      ctx.fillStyle = "#5c545b";
      ctx.fillRect(bx - 1, -hh - barH + 10, 1.8, barH - 10);
    }

    // 뒷면 중간 가로 쇠빗장 + 황동 리벳
    ctx.fillStyle = "#2e2830";
    ctx.fillRect(-hw, -hh - barH * 0.48, hw * 2, 7);
    ctx.strokeRect(-hw, -hh - barH * 0.48, hw * 2, 7);

    // 뒷쪽 모서리 두꺼운 석재·철제 기둥
    [-hw, hw].forEach((px) => {
      ctx.fillStyle = "#3f383d";
      ctx.fillRect(px - 6, -hh - barH - 4, 12, barH + 8);
      ctx.strokeRect(px - 6, -hh - barH - 4, 12, barH + 8);
      ctx.fillStyle = "#b88a3e";
      ctx.beginPath(); ctx.arc(px, -hh - barH + 2, 2.5, 0, Math.PI * 2); ctx.fill();
    });

    ctx.restore();
  }

  function drawSpawnCageFront(intro, time) {
    const { liftY, alpha } = getCageLiftState(intro);
    if (alpha <= 0.01) return;

    const cx = intro.cageX;
    const cy = intro.cageY;
    const hw = intro.cageHalfW;
    const hh = intro.cageHalfH;
    const barH = 74;

    ctx.save();
    ctx.translate(cx, cy - liftY);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#09080b";
    ctx.lineWidth = 2.4;

    // 좌·우 측면 수직 철창살 (원근 연결)
    [-hw, hw].forEach((sx) => {
      for (let j = 1; j <= 3; j++) {
        const sy = -hh + ((hh * 2) * j) / 4;
        ctx.fillStyle = "#2d2830";
        ctx.fillRect(sx - 2.8, sy - barH + 6, 5.6, barH - 4);
        ctx.strokeRect(sx - 2.8, sy - barH + 6, 5.6, barH - 4);
      }
      // 측면 상단 연결 쇠보
      ctx.fillStyle = "#38323a";
      ctx.fillRect(sx - 4, -hh - barH, 8, hh * 2 + 6);
      ctx.strokeRect(sx - 4, -hh - barH, 8, hh * 2 + 6);
    });

    // 전면 수직 단조 철창살 (플레이어를 정면에서 가두는 쇠창살)
    const frontCols = 7;
    for (let i = 0; i < frontCols; i++) {
      const bx = -hw + (hw * 2 * i) / (frontCols - 1);
      ctx.fillStyle = "#3e3842";
      ctx.fillRect(bx - 3.2, hh - barH + 6, 6.4, barH - 2);
      ctx.strokeRect(bx - 3.2, hh - barH + 6, 6.4, barH - 2);
      // 촛불 반사 금속 하이라이트 엣지
      ctx.fillStyle = "#7a6f68";
      ctx.fillRect(bx - 1, hh - barH + 8, 2, barH - 6);
      // 하단 뾰족한 포르쿨리스 쇠촉
      ctx.fillStyle = "#524a52";
      ctx.beginPath();
      ctx.moveTo(bx - 3.5, hh + 4);
      ctx.lineTo(bx + 3.5, hh + 4);
      ctx.lineTo(bx, hh + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 전면 상단 & 중단 가로 단조 쇠빗장 + 황동 리벳
    ctx.fillStyle = "#2f2a33";
    ctx.fillRect(-hw - 4, hh - barH, hw * 2 + 8, 11);
    ctx.strokeRect(-hw - 4, hh - barH, hw * 2 + 8, 11);
    ctx.fillRect(-hw - 2, hh - barH * 0.45, hw * 2 + 4, 8);
    ctx.strokeRect(-hw - 2, hh - barH * 0.45, hw * 2 + 4, 8);

    // 전면 양 모서리 쇠기둥 + 리벳
    [-hw, hw].forEach((px) => {
      ctx.fillStyle = "#474046";
      ctx.fillRect(px - 6.5, hh - barH - 4, 13, barH + 10);
      ctx.strokeRect(px - 6.5, hh - barH - 4, 13, barH + 10);
      ctx.fillStyle = "#d4a34c";
      ctx.beginPath(); ctx.arc(px, hh - barH + 3, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px, hh - barH * 0.41, 2.4, 0, Math.PI * 2); ctx.fill();
    });

    // 전면 중앙 르네상스 황동 봉인 자물쇠 (카운트다운 중 붉은-황금 맥동)
    if (intro.phase === "hold" || intro.phase === "countdown") {
      const pulse = 0.55 + 0.45 * Math.sin(time * 8.5);
      const sealGlow = getGlowStamp("cage_seal_gold", [
        [0, "rgba(230, 166, 50, 0.58)"],
        [1, "rgba(230, 166, 50, 0)"]
      ]);
      ctx.save();
      ctx.translate(0, hh - barH * 0.41);
      stampGlow(sealGlow, 0, 0, 18 + pulse * 10, 0.9);
      ctx.fillStyle = "#7a1b24";
      ctx.strokeStyle = "#d9a64c";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.beginPath(); ctx.arc(0, -1.5, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-1.4, 1, 2.8, 5.5);
      ctx.restore();
    }

    ctx.restore();
  }

  // ==================== 르네상스 석판·금박 조각 숫자 (커스텀 벡터 폴리곤/세리프, 시스템 폰트 미사용!) ====================
  function drawChiseledRenaissanceNumeral(num, beatProg) {
    // 모든 숫자는 중심 (0, 0), 높이 약 74px 기준으로 직접 조각한 입체 세리프 금박 기하학으로 렌더링
    const goldGrad = ctx.createLinearGradient(0, -40, 0, 40);
    goldGrad.addColorStop(0, "#fff4cf");
    goldGrad.addColorStop(0.28, "#f0c869");
    goldGrad.addColorStop(0.58, "#b8822e");
    goldGrad.addColorStop(1, "#704916");

    const bevelLight = "rgba(255, 248, 220, 0.72)";
    const bevelDark = "rgba(22, 12, 6, 0.65)";

    ctx.save();
    ctx.lineJoin = "miter";
    ctx.lineCap = "square";

    const fillAndChisel = (drawShapePath) => {
      // 1. 깊은 주조 그림자
      ctx.save();
      ctx.translate(2.5, 4);
      ctx.fillStyle = "rgba(6, 4, 8, 0.78)";
      drawShapePath();
      ctx.fill();
      ctx.restore();

      // 2. 황금 본체 + 흑철 테두리
      ctx.fillStyle = goldGrad;
      ctx.strokeStyle = "#140e0a";
      ctx.lineWidth = 3.6;
      drawShapePath();
      ctx.fill();
      ctx.stroke();

      // 3. 상단 치즐 하이라이트 엣지
      ctx.save();
      drawShapePath();
      ctx.clip();
      ctx.strokeStyle = bevelLight;
      ctx.lineWidth = 2.4;
      ctx.translate(-1.5, -1.5);
      drawShapePath();
      ctx.stroke();

      // 4. 대각선 금속 광택 스윕
      const sweepX = -70 + beatProg * 150;
      const sheen = ctx.createLinearGradient(sweepX - 18, -45, sweepX + 18, 45);
      sheen.addColorStop(0, "rgba(255,255,255,0)");
      sheen.addColorStop(0.5, "rgba(255,248,220,0.48)");
      sheen.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(-60, -50, 120, 100);
      ctx.restore();
    };

    if (num === 1) {
      // 르네상스 석판 조각 '1' (기둥 + 상단 사선 깃 + 넓은 하단 다이아몬드 받침대)
      fillAndChisel(() => {
        ctx.beginPath();
        ctx.moveTo(-18, -22);
        ctx.lineTo(2, -37);
        ctx.lineTo(10, -37);
        ctx.lineTo(10, 27);
        ctx.lineTo(23, 30);
        ctx.lineTo(23, 37);
        ctx.lineTo(-22, 37);
        ctx.lineTo(-22, 30);
        ctx.lineTo(-8, 27);
        ctx.lineTo(-8, -19);
        ctx.lineTo(-18, -14);
        ctx.closePath();
      });
      // 중앙 수직 조각 능선
      ctx.strokeStyle = bevelDark;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(1, -33); ctx.lineTo(1, 32); ctx.stroke();
    } else if (num === 2) {
      // 르네상스 석판 조각 '2' (상단 고딕 아치 + 대각선 칼날 + 넓은 세리프 받침)
      fillAndChisel(() => {
        ctx.beginPath();
        ctx.moveTo(-25, -17);
        ctx.quadraticCurveTo(-22, -38, 1, -38);
        ctx.quadraticCurveTo(25, -38, 25, -17);
        ctx.quadraticCurveTo(25, -3, 10, 9);
        ctx.lineTo(-7, 24);
        ctx.lineTo(17, 24);
        ctx.lineTo(24, 15);
        ctx.lineTo(28, 17);
        ctx.lineTo(24, 37);
        ctx.lineTo(-28, 37);
        ctx.lineTo(-28, 29);
        ctx.lineTo(-1, 4);
        ctx.quadraticCurveTo(10, -6, 10, -16);
        ctx.quadraticCurveTo(10, -26, -1, -26);
        ctx.quadraticCurveTo(-11, -26, -13, -15);
        ctx.lineTo(-25, -17);
        ctx.closePath();
      });
    } else {
      // 르네상스 석판 조각 '3' (이중 고딕-세리프 곡선 + 중앙 창끝 돌기)
      fillAndChisel(() => {
        ctx.beginPath();
        ctx.moveTo(-23, -21);
        ctx.quadraticCurveTo(-19, -38, 1, -38);
        ctx.quadraticCurveTo(24, -38, 24, -19);
        ctx.quadraticCurveTo(24, -6, 10, -2);
        ctx.quadraticCurveTo(27, 2, 27, 17);
        ctx.quadraticCurveTo(27, 38, -1, 38);
        ctx.quadraticCurveTo(-22, 38, -27, 23);
        ctx.lineTo(-14, 18);
        ctx.quadraticCurveTo(-11, 27, 0, 27);
        ctx.quadraticCurveTo(12, 27, 12, 16);
        ctx.quadraticCurveTo(12, 5, -3, 4);
        ctx.lineTo(-10, 4);
        ctx.lineTo(-10, -6);
        ctx.lineTo(-3, -6);
        ctx.quadraticCurveTo(10, -7, 10, -18);
        ctx.quadraticCurveTo(10, -27, 0, -27);
        ctx.quadraticCurveTo(-10, -27, -12, -18);
        ctx.closePath();
      });
    }
    ctx.restore();
  }

  function drawIntroCountdown(intro, W, H, time) {
    // 1. 카운트다운 종료 후(opening): 아무 말·배너 없이 철창만 열리고 바로 전투!
    if (intro.phase === "opening" || intro.phase === "done") {
      return;
    }

    const isLandscape = W > H;
    const cx = W * 0.5;
    // 캐릭터(화면 중앙)와 철창 위쪽으로 충분히 높게 배치해 내 캐릭터가 온전히 보이도록 조정
    const cy = isLandscape ? H * 0.215 : H * 0.23;
    const baseScale = isLandscape ? 0.64 : 0.82;

    // 2. 입장 직후 어두운 정적 대기(hold): 묵직한 암전만 깔고 아무 글씨도 띄우지 않음
    if (intro.phase === "hold") {
      ctx.save();
      const spot = ctx.createRadialGradient(W * 0.5, H * 0.5, 42, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
      spot.addColorStop(0, "rgba(5, 4, 8, 0.34)");
      spot.addColorStop(0.55, "rgba(5, 4, 8, 0.62)");
      spot.addColorStop(1, "rgba(3, 2, 6, 0.78)");
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return;
    }

    // 3. 순수 3 · 2 · 1 르네상스 인장 카운트다운 (사족·로마숫자·하단 문구 전부 제거!)
    const num = Math.min(3, Math.max(1, Math.ceil(intro.timer)));
    const beat = Utils.clamp(intro.beatElapsed || 0, 0, 1);
    const slamScale = (beat < 0.16
      ? 1.28 - (beat / 0.16) * 0.28
      : 1.0 + Math.sin((beat - 0.16) * Math.PI) * 0.02) * baseScale;

    // 카운트다운 진행에 따라 어두운 정적이 서서히 걷힘
    const veilAlpha = 0.28 * Utils.clamp(intro.timer / 3.05, 0.15, 1);

    ctx.save();
    ctx.fillStyle = `rgba(5, 4, 8, ${veilAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(cx, cy);

    // 매 초 청동 종소리 파동 링
    if (beat < 0.70) {
      const waveP = beat / 0.70;
      ctx.save();
      ctx.globalAlpha = (1 - waveP) * 0.6;
      ctx.strokeStyle = "#e6ba6a";
      ctx.lineWidth = Math.max(1.2, 3.2 * (1 - waveP));
      ctx.beginPath();
      ctx.arc(0, 0, (66 + waveP * 54) * baseScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.scale(slamScale, slamScale);

    // 외곽 회전 단조 철제 8방 천구의 링
    ctx.save();
    ctx.rotate(time * 0.35);
    ctx.fillStyle = "#262026";
    ctx.strokeStyle = "#8f6c35";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-7, -64);
      ctx.lineTo(0, -82);
      ctx.lineTo(7, -64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 묵직한 단조 흑철 외곽 원판 + 12개 황동 리벳
    ctx.fillStyle = "#18141a";
    ctx.strokeStyle = "#9c783c";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 66, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      ctx.fillStyle = "#d9aa4e";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 58.5, Math.sin(a) * 58.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 내부 진홍 르네상스 밀랍 인장 바탕
    const waxGrad = ctx.createRadialGradient(-14, -18, 6, 0, 0, 54);
    waxGrad.addColorStop(0, "#7d1d29");
    waxGrad.addColorStop(0.65, "#420e16");
    waxGrad.addColorStop(1, "#1e070b");
    ctx.fillStyle = waxGrad;
    ctx.strokeStyle = "#cfa048";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 천구의 미세 눈금 내선
    ctx.strokeStyle = "rgba(244, 211, 139, 0.26)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(0, 0, 45, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // ★ 직접 조각한 르네상스 금박 입체 숫자 (3 / 2 / 1만 깔끔하게 표시)
    drawChiseledRenaissanceNumeral(num, beat);

    ctx.restore();
  }

  return { init, snapCamera, screenToWorld, render };
})();
