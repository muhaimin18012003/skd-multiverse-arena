/* =========================================================
   GAME 1: SKD SKY JUMP (DOODLE JUMP STYLE — UNLIMITED)
   UPDATED:
   - Sistem 3 Nyawa (❤️❤️❤️) + Item Extra Nyawa
   - 3 Nyawa habis -> Muncul menu pilihan: Jawab Soal Lanjut atau Restart
   - Item Boost Lengkap: Per (Spring), Rocket Jetpack, Baling-Baling
     (Propeller), dan Perisai Anti-Jatuh (Shield)
   - Auto-Save Level & dukungan onResize Anti-Oversize
   ========================================================= */

window.GameModules = window.GameModules || {};

window.GameModules.doodle = function (app) {
  let canvas, ctx, width, height;
  let rafId = null;
  let lastTime = 0;
  let isPaused = false;
  let isHandlingFall = false;
  let isDestroyed = false;
  let gameOverOverlayEl = null;

  // Konstanta Fisika & Aturan
  const GRAVITY = 1260;
  const JUMP_VY = -565;
  const SPRING_VY = -930;
  const MOVE_SPEED = 325;
  const POINTS_PER_LEVEL = 500;
  const MAX_LIVES = 3;

  // State Game
  let score = 0;
  let baseLevel = 1;
  let level = 1;
  let lives = MAX_LIVES;
  let highestClimb = 0;
  let platforms = [];
  let particles = [];
  let stars = [];
  let cameraShake = 0;
  let animTime = 0;

  // Karakter Pemain
  const player = {
    x: 0,
    y: 0,
    w: 34,
    h: 36,
    vx: 0,
    vy: 0,
    facing: 1,
    squash: 1,
    rocketTimer: 0,
    propellerTimer: 0,
    hasShield: false
  };

  // Input State
  const keys = { left: false, right: false };
  let pointerTargetX = null;

  // =========================================================
  // INISIALISASI LATAR & GENERATOR PLATFORM + ITEM BOOST
  // =========================================================
  function initStars() {
    stars = [];
    for (let i = 0; i < 42; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2 + 0.6,
        speed: Math.random() * 0.35 + 0.1,
        alpha: Math.random() * 0.6 + 0.25
      });
    }
  }

  function rollPlatformItem() {
    const r = Math.random();
    if (r < 0.11) return 'spring';     // 11% Per
    if (r < 0.155) return 'propeller'; // 4.5% Baling-Baling
    if (r < 0.185) return 'rocket';    // 3% Rocket Jetpack
    if (r < 0.22) return 'shield';     // 3.5% Perisai Anti-Jatuh
    if (r < 0.242 && lives < MAX_LIVES) return 'heart'; // 2.2% Extra Nyawa (jika < 3)
    return null;
  }

  function createPlatform(y, forceSafe) {
    const platW = Math.max(46, 78 - (level - 1) * 3.0);
    const platH = 13;
    const x = Math.random() * Math.max(10, width - platW - 16) + 8;

    let type = 'normal';
    let item = null;

    if (!forceSafe) {
      const roll = Math.random();
      const moveChance = Math.min(0.45, 0.1 + (level - 1) * 0.055);
      const fragileChance = Math.min(0.28, 0.05 + (level - 1) * 0.038);

      if (roll < moveChance) {
        type = 'moving';
      } else if (roll < moveChance + fragileChance) {
        type = 'fragile';
      }

      if (type !== 'fragile') {
        item = rollPlatformItem();
      }
    }

    const baseSpeed = 55 + Math.min(130, (level - 1) * 16);

    return {
      x: x,
      y: y,
      w: platW,
      h: platH,
      type: type,
      vx: type === 'moving' ? (Math.random() < 0.5 ? baseSpeed : -baseSpeed) : 0,
      item: item, // null | 'spring' | 'propeller' | 'rocket' | 'shield' | 'heart'
      broken: false,
      springPop: 0
    };
  }

  function getPlatformGap() {
    const minGap = Math.min(70, 45 + (level - 1) * 3.2);
    const maxGap = Math.min(98, 66 + (level - 1) * 4.0);
    return minGap + Math.random() * (maxGap - minGap);
  }

  function resetWorld(keepProgress) {
    removeGameOverOverlay();

    if (!keepProgress) {
      score = 0;
      baseLevel = typeof app.getSavedLevel === 'function' ? app.getSavedLevel() : 1;
      level = baseLevel;
      lives = MAX_LIVES;
      highestClimb = 0;
      app.updateHUD({ level: level, score: 0 });
    }

    platforms = [];
    particles = [];
    pointerTargetX = null;
    keys.left = false;
    keys.right = false;

    const baseY = height - 48;
    platforms.push({
      x: width / 2 - 55,
      y: baseY,
      w: 110,
      h: 14,
      type: 'normal',
      vx: 0,
      item: null,
      broken: false,
      springPop: 0
    });

    let curY = baseY - 58;
    while (curY > -40) {
      platforms.push(createPlatform(curY, curY > height - 170));
      curY -= getPlatformGap();
    }

    player.x = width / 2 - player.w / 2;
    player.y = baseY - player.h - 4;
    player.vx = 0;
    player.vy = JUMP_VY;
    player.squash = 1;
    player.rocketTimer = 0;
    player.propellerTimer = 0;
    player.hasShield = false;
  }

  // =========================================================
  // PENYELAMATAN PEMAIN (NYAWANYA MASIH ADA / MENANG KUIS)
  // =========================================================
  function rescuePlayerBounce(boostDuration, toastMsg) {
    const rescueY = height - 86;
    platforms.push({
      x: Math.max(10, Math.min(width - 110, width / 2 - 50)),
      y: rescueY,
      w: 100,
      h: 14,
      type: 'normal',
      vx: 0,
      item: null,
      broken: false,
      springPop: 0
    });

    player.x = width / 2 - player.w / 2;
    player.y = rescueY - player.h - 6;
    player.vx = 0;
    player.vy = SPRING_VY * 0.95;
    player.rocketTimer = boostDuration || 0.7;
    player.propellerTimer = 0;

    spawnParticles(player.x + player.w / 2, player.y + player.h, '#38bdf8', 22);
    if (toastMsg) app.toast(toastMsg);
  }

  // =========================================================
  // MENU PILIHAN SAAT 3 NYAWA HABIS (JAWAB SOAL ATAU RESTART)
  // =========================================================
  function removeGameOverOverlay() {
    if (gameOverOverlayEl && gameOverOverlayEl.parentNode) {
      gameOverOverlayEl.parentNode.removeChild(gameOverOverlayEl);
    }
    gameOverOverlayEl = null;
  }

  function showGameOverChoiceOverlay() {
    removeGameOverOverlay();
    const stage = document.getElementById('game-stage');
    if (!stage) return;

    const bestVal = Math.max(score, app.getBest('doodle'));

    const overlay = document.createElement('div');
    overlay.style.position = 'absolute';
    overlay.style.inset = '0';
    overlay.style.background = 'rgba(2, 6, 23, 0.86)';
    overlay.style.backdropFilter = 'blur(5px)';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.padding = '16px';
    overlay.style.zIndex = '55';

    const card = document.createElement('div');
    card.style.width = '100%';
    card.style.maxWidth = '310px';
    card.style.background = '#131c31';
    card.style.border = '1px solid rgba(56, 189, 248, 0.45)';
    card.style.borderRadius = '16px';
    card.style.padding = '18px 16px';
    card.style.textAlign = 'center';
    card.style.boxShadow = '0 18px 40px rgba(0,0,0,0.65)';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.gap = '10px';

    card.innerHTML =
      '<div style="font-size:2rem;line-height:1;">💔</div>' +
      '<h3 style="font-size:1.08rem;font-weight:800;color:#f8fafc;">3 Nyawa Habis!</h3>' +
      '<p style="font-size:0.77rem;color:#94a3b8;line-height:1.45;">Skor Saat Ini: <strong style="color:#38bdf8;">' +
      score +
      '</strong> &bull; Best: <strong style="color:#fbbf24;">' +
      bestVal +
      '</strong><br/>Jawab 1 soal SKD HOTS 2026 untuk lanjut dengan <strong>+3 Nyawa</strong> tanpa reset skor!</p>';

    const btnQuiz = document.createElement('button');
    btnQuiz.className = 'btn-primary full-width';
    btnQuiz.textContent = '⚡ Jawab Soal untuk Lanjut (+3 ❤️)';
    btnQuiz.addEventListener('click', async function () {
      removeGameOverOverlay();
      const ok = await app.askQuiz({
        reason: '🚀 3 NYAWA HABIS! Jawab Benar = Lanjut (+3 Nyawa) • Salah = Reset Skor',
        level: level
      });
      if (isDestroyed) return;

      if (ok) {
        lives = MAX_LIVES;
        rescuePlayerBounce(1.0, '✅ Benar! +3 Nyawa Penuh & Lanjut Skor ' + score + '!');
      } else {
        app.saveBest('doodle', score);
        resetWorld(false);
        app.toast('❌ Jawaban Salah! Skor reset ke 0 (Best Score aman)');
      }
      isHandlingFall = false;
    });

    const btnRestart = document.createElement('button');
    btnRestart.className = 'btn-secondary full-width';
    btnRestart.textContent = '🔄 Restart dari Awal (Reset Skor)';
    btnRestart.addEventListener('click', function () {
      removeGameOverOverlay();
      app.saveBest('doodle', score);
      resetWorld(false);
      app.toast('🔄 Game dimulai ulang! Semangat kejar Best Score!');
      isHandlingFall = false;
    });

    card.appendChild(btnQuiz);
    card.appendChild(btnRestart);
    overlay.appendChild(card);
    stage.appendChild(overlay);
    gameOverOverlayEl = overlay;
  }

  function handlePlayerFall() {
    if (isHandlingFall || isDestroyed) return;

    // 1. Jika punya Perisai (Shield), otomatis selamat 1x tanpa kurangi nyawa!
    if (player.hasShield) {
      player.hasShield = false;
      cameraShake = 7;
      rescuePlayerBounce(0.65, '🛡️ Perisai menyelamatkanmu dari jatuh!');
      return;
    }

    // 2. Kurangi 1 nyawa; jika masih tersisa nyawa, langsung lanjut otomatis
    lives--;
    if (lives > 0) {
      cameraShake = 6;
      rescuePlayerBounce(0.55, '💔 Jatuh! Sisa ' + lives + ' Nyawa');
      return;
    }

    // 3. Semua 3 nyawa habis -> Tampilkan menu pilihan Jawab Soal atau Restart
    isHandlingFall = true;
    keys.left = false;
    keys.right = false;
    pointerTargetX = null;
    showGameOverChoiceOverlay();
  }

  // =========================================================
  // EFEK PARTIKEL
  // =========================================================
  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 145;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        r: Math.random() * 3 + 1.5,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color: color
      });
    }
  }

  // =========================================================
  // UPDATE FISIKA, ITEM BOOST & SKOR
  // =========================================================
  function update(dt) {
    animTime += dt;
    const palette = app.getThemePalette();

    // Kontrol horizontal
    let targetVx = 0;
    if (keys.left && !keys.right) {
      targetVx = -MOVE_SPEED;
      player.facing = -1;
    } else if (keys.right && !keys.left) {
      targetVx = MOVE_SPEED;
      player.facing = 1;
    } else if (pointerTargetX !== null) {
      const diff = pointerTargetX - (player.x + player.w / 2);
      if (Math.abs(diff) > 6) {
        targetVx = Math.max(-MOVE_SPEED * 1.25, Math.min(MOVE_SPEED * 1.25, diff * 7));
        player.facing = targetVx >= 0 ? 1 : -1;
      }
    }

    player.vx += (targetVx - player.vx) * Math.min(1, dt * 14);
    player.x += player.vx * dt;

    // Wrap tepi kiri <-> kanan
    if (player.x + player.w < 0) player.x = width;
    if (player.x > width) player.x = -player.w;

    // Status Terbang Boost (Rocket / Propeller)
    if (player.rocketTimer > 0) {
      player.rocketTimer = Math.max(0, player.rocketTimer - dt);
      player.vy = -840;
      if (Math.random() < 0.85) {
        spawnParticles(player.x + player.w / 2, player.y + player.h, '#f97316', 2);
        spawnParticles(player.x + player.w / 2, player.y + player.h, '#fde047', 1);
      }
    } else if (player.propellerTimer > 0) {
      player.propellerTimer = Math.max(0, player.propellerTimer - dt);
      player.vy = -610;
      if (Math.random() < 0.45) {
        spawnParticles(player.x + player.w / 2, player.y - 6, '#38bdf8', 1);
      }
    } else {
      player.vy += GRAVITY * dt;
    }

    const prevBottom = player.y + player.h;
    player.y += player.vy * dt;
    const currBottom = player.y + player.h;

    player.squash += (1 - player.squash) * Math.min(1, dt * 12);

    // Gerakan platform
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.type === 'moving' && !p.broken) {
        p.x += p.vx * dt;
        if (p.x <= 6) {
          p.x = 6;
          p.vx = Math.abs(p.vx);
        } else if (p.x + p.w >= width - 6) {
          p.x = width - 6 - p.w;
          p.vx = -Math.abs(p.vx);
        }
      }
      if (p.springPop > 0) p.springPop = Math.max(0, p.springPop - dt * 4);
    }

    // Ambil Item Boost non-spring (Rocket, Propeller, Shield, Heart) saat menyentuh
    const pCx = player.x + player.w / 2;
    const pCy = player.y + player.h / 2;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.broken || !p.item || p.item === 'spring') continue;

      const ix = p.x + p.w / 2;
      const iy = p.y - 14;
      if (Math.hypot(pCx - ix, pCy - iy) < 28) {
        const picked = p.item;
        p.item = null;

        if (picked === 'rocket') {
          player.rocketTimer = 2.4;
          player.propellerTimer = 0;
          score += 80;
          cameraShake = 6;
          spawnParticles(ix, iy, '#f97316', 22);
          app.toast('🚀 ROCKET JETPACK! Meluncur Super Cepat!');
        } else if (picked === 'propeller') {
          player.propellerTimer = 1.9;
          score += 50;
          spawnParticles(ix, iy, '#38bdf8', 16);
          app.toast('🚁 BALING-BALING! Terbang ke atas!');
        } else if (picked === 'shield') {
          player.hasShield = true;
          score += 30;
          spawnParticles(ix, iy, '#22d3ee', 18);
          app.toast('🛡️ PERISAI AKTIF! Anti jatuh 1 kali!');
        } else if (picked === 'heart') {
          if (lives < MAX_LIVES) {
            lives++;
            app.toast('❤️ +1 NYAWA! Total ' + lives + ' Nyawa');
          } else {
            score += 60;
            app.toast('❤️ Nyawa Penuh! Bonus +60 Skor');
          }
          spawnParticles(ix, iy, '#ef4444', 18);
        }
        app.updateHUD({ level: level, score: score });
      }
    }

    // Pendaratan pada platform (hanya saat jatuh dan tidak sedang terbang boost)
    if (player.vy > 0 && player.rocketTimer <= 0 && player.propellerTimer <= 0) {
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (p.broken) continue;
        const withinX = player.x + player.w - 6 > p.x && player.x + 6 < p.x + p.w;
        const crossedTop = prevBottom <= p.y + 9 && currBottom >= p.y;

        if (withinX && crossedTop) {
          player.y = p.y - player.h;
          player.squash = 0.72;

          if (p.item === 'spring') {
            player.vy = SPRING_VY;
            p.springPop = 1;
            score += 35;
            cameraShake = 5;
            spawnParticles(p.x + p.w / 2, p.y, palette.warning, 16);
          } else {
            player.vy = JUMP_VY;
            spawnParticles(player.x + player.w / 2, p.y, palette.accent, 7);
          }

          if (p.type === 'fragile') {
            p.broken = true;
            spawnParticles(p.x + p.w / 2, p.y + 5, palette.danger, 12);
          }
          break;
        }
      }
    }

    // Scroll kamera ke atas
    const scrollThreshold = height * 0.42;
    if (player.y < scrollThreshold) {
      const dy = scrollThreshold - player.y;
      player.y = scrollThreshold;

      for (let i = 0; i < platforms.length; i++) platforms[i].y += dy;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.y += dy * s.speed;
        if (s.y > height) {
          s.y = -4;
          s.x = Math.random() * width;
        }
      }

      highestClimb += dy;
      const climbPoints = Math.floor(highestClimb / 4.5);
      if (climbPoints > score) {
        score = climbPoints;
      }

      const newLevel = baseLevel + Math.floor(score / POINTS_PER_LEVEL);
      if (newLevel > level) {
        level = newLevel;
        const nextTheme = app.cycleTheme(false);
        app.toast('🚀 Level ' + level + '! Tema: ' + nextTheme.name);
        spawnParticles(width / 2, height * 0.25, nextTheme.accent, 22);
      }

      app.updateHUD({ level: level, score: score });
    }

    // Bersihkan platform lama & buat baru di atas
    platforms = platforms.filter(function (p) {
      return p.y < height + 30 && !p.broken;
    });

    let highestPlatY = height;
    for (let i = 0; i < platforms.length; i++) {
      if (platforms[i].y < highestPlatY) highestPlatY = platforms[i].y;
    }

    while (highestPlatY > -30) {
      const gap = getPlatformGap();
      const nextY = highestPlatY - gap;
      const topPlat = platforms.find(function (p) {
        return Math.abs(p.y - highestPlatY) < 2;
      });
      const forceSafe = topPlat && topPlat.type === 'fragile';
      platforms.push(createPlatform(nextY, forceSafe));
      highestPlatY = nextY;
    }

    // Update partikel
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    if (cameraShake > 0) cameraShake = Math.max(0, cameraShake - dt * 20);

    // Deteksi jatuh ke bawah
    if (player.y > height + 26) {
      handlePlayerFall();
    }
  }

  // =========================================================
  // RENDER VISUAL CANVAS (HUD NYAWA, ITEM BOOST & KARAKTER)
  // =========================================================
  function draw() {
    const pal = app.getThemePalette();

    ctx.save();
    if (cameraShake > 0) {
      ctx.translate((Math.random() - 0.5) * cameraShake, (Math.random() - 0.5) * cameraShake);
    }

    // Latar gradien tema
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, pal.bg);
    bgGrad.addColorStop(1, pal.bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Grid futuristik
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    const gridSize = 36;
    const offsetY = (highestClimb * 0.25) % gridSize;
    for (let gx = 0; gx < width; gx += gridSize) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = offsetY; gy < height; gy += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }

    // Bintang parallax
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      ctx.fillStyle = 'rgba(255,255,255,' + s.alpha + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Watermark Level
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.font = '800 52px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LV ' + level, width / 2, height * 0.52);

    // Gambar Platform & Item Boost
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.broken) continue;

      let fill = pal.accent;
      if (p.type === 'moving') fill = pal.accent2;
      else if (p.type === 'fragile') fill = pal.danger;

      ctx.shadowColor = fill;
      ctx.shadowBlur = 7;
      ctx.fillStyle = fill;
      roundRect(ctx, p.x, p.y, p.w, p.h, 6);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (p.type === 'fragile') {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + p.w * 0.35, p.y + 2);
        ctx.lineTo(p.x + p.w * 0.5, p.y + p.h * 0.6);
        ctx.lineTo(p.x + p.w * 0.62, p.y + p.h - 2);
        ctx.stroke();
      }

      if (p.type === 'moving') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('◄ ►', p.x + p.w / 2, p.y + 10);
      }

      if (p.item) {
        drawPlatformItem(p, pal);
      }
    }

    // Partikel
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Karakter
    drawPlayer(pal);

    // HUD Nyawa (Kiri Atas) & Status Boost Aktif (Kanan Atas)
    drawInCanvasHUD(pal);

    ctx.restore();
  }

  function drawPlatformItem(p, pal) {
    const cx = p.x + p.w / 2;
    const hover = Math.sin(animTime * 6 + p.x) * 2.5;

    ctx.save();
    if (p.item === 'spring') {
      const sx = cx - 9;
      const sh = 10 + p.springPop * 10;
      const sy = p.y - sh;
      ctx.strokeStyle = pal.warning;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, p.y);
      ctx.lineTo(sx + 18, sy + sh * 0.6);
      ctx.lineTo(sx, sy + sh * 0.3);
      ctx.lineTo(sx + 18, sy);
      ctx.stroke();

      ctx.fillStyle = pal.warning;
      roundRect(ctx, sx - 2, sy - 4, 22, 5, 2);
      ctx.fill();
    } else if (p.item === 'rocket') {
      const ry = p.y - 16 + hover;
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 10;
      // Badan roket
      ctx.fillStyle = '#f8fafc';
      roundRect(ctx, cx - 6, ry - 9, 12, 18, 5);
      ctx.fill();
      // Hidung merah
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(cx - 6, ry - 7);
      ctx.lineTo(cx, ry - 15);
      ctx.lineTo(cx + 6, ry - 7);
      ctx.closePath();
      ctx.fill();
      // Sayap samping
      ctx.fillStyle = '#f97316';
      ctx.fillRect(cx - 9, ry + 3, 3, 6);
      ctx.fillRect(cx + 6, ry + 3, 3, 6);
      // Api kecil
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(cx - 4, ry + 9);
      ctx.lineTo(cx + 4, ry + 9);
      ctx.lineTo(cx, ry + 15);
      ctx.closePath();
      ctx.fill();
    } else if (p.item === 'propeller') {
      const py = p.y - 12 + hover;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 9;
      // Topi kubah biru
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(cx, py + 4, 9, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      // Batang & baling-baling kuning
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, py - 5);
      ctx.lineTo(cx, py - 9);
      ctx.moveTo(cx - 11, py - 9);
      ctx.lineTo(cx + 11, py - 9);
      ctx.stroke();
    } else if (p.item === 'shield') {
      const sy = p.y - 15 + hover;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#22d3ee';
      ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, sy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛡', cx, sy + 0.5);
    } else if (p.item === 'heart') {
      const hy = p.y - 14 + hover;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ef4444';
      ctx.font = '700 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️', cx, hy);
    }
    ctx.restore();
  }

  function drawInCanvasHUD(pal) {
    // 1. Pill 3 Nyawa di Kiri Atas
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    roundRect(ctx, 8, 8, 86, 24, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let i = 0; i < MAX_LIVES; i++) {
      const hx = 23 + i * 24;
      const hy = 20;
      ctx.font = '700 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = i < lives ? 1 : 0.22;
      ctx.fillText('❤️', hx, hy + 0.5);
    }
    ctx.globalAlpha = 1;

    // 2. Indikator Boost Aktif di Kanan Atas
    let badgeText = '';
    let badgeCol = pal.accent;
    if (player.rocketTimer > 0) {
      badgeText = '🚀 ' + player.rocketTimer.toFixed(1) + 's';
      badgeCol = '#f97316';
    } else if (player.propellerTimer > 0) {
      badgeText = '🚁 ' + player.propellerTimer.toFixed(1) + 's';
      badgeCol = '#38bdf8';
    } else if (player.hasShield) {
      badgeText = '🛡️ PERISAI';
      badgeCol = '#22d3ee';
    }

    if (badgeText) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      roundRect(ctx, width - 92, 8, 84, 24, 12);
      ctx.fill();
      ctx.strokeStyle = badgeCol;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = badgeCol;
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, width - 50, 20.5);
    }
    ctx.restore();
  }

  function drawPlayer(pal) {
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;

    ctx.save();
    ctx.translate(cx, cy);
    const scaleX = 2 - player.squash;
    const scaleY = player.squash;
    ctx.scale(scaleX, scaleY);

    // Gelembung Perisai (Shield) di sekeliling pemain
    if (player.hasShield) {
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(animTime * 8) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Api Rocket Jetpack di bawah
    if (player.rocketTimer > 0) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-10, player.h / 2 - 2);
      ctx.lineTo(10, player.h / 2 - 2);
      ctx.lineTo(0, player.h / 2 + 22 + Math.random() * 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-5, player.h / 2 - 2);
      ctx.lineTo(5, player.h / 2 - 2);
      ctx.lineTo(0, player.h / 2 + 12 + Math.random() * 6);
      ctx.closePath();
      ctx.fill();
    }

    // Badan astronot
    ctx.fillStyle = pal.highlight;
    ctx.shadowColor = pal.accent;
    ctx.shadowBlur = 12;
    roundRect(ctx, -player.w / 2, -player.h / 2, player.w, player.h - 4, 12);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Baling-baling berputar di atas helm jika Propeller aktif
    if (player.propellerTimer > 0) {
      const bladeW = 14 + Math.abs(Math.sin(animTime * 36)) * 12;
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, -player.h / 2 + 2, 10, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -player.h / 2 - 8);
      ctx.lineTo(0, -player.h / 2 - 12);
      ctx.moveTo(-bladeW, -player.h / 2 - 12);
      ctx.lineTo(bladeW, -player.h / 2 - 12);
      ctx.stroke();
    }

    // Visor helm
    ctx.fillStyle = pal.bg2;
    roundRect(ctx, -12 + player.facing * 2, -11, 24, 13, 6);
    ctx.fill();

    // Mata menyala
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(-4 + player.facing * 4, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(5 + player.facing * 4, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Kaki kecil
    ctx.fillStyle = pal.accent2;
    roundRect(ctx, -11, player.h / 2 - 6, 8, 6, 3);
    ctx.fill();
    roundRect(ctx, 3, player.h / 2 - 6, 8, 6, 3);
    ctx.fill();

    ctx.restore();
  }

  function roundRect(context, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + rad, y);
    context.lineTo(x + w - rad, y);
    context.quadraticCurveTo(x + w, y, x + w, y + rad);
    context.lineTo(x + w, y + h - rad);
    context.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    context.lineTo(x + rad, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - rad);
    context.lineTo(x, y + rad);
    context.quadraticCurveTo(x, y, x + rad, y);
    context.closePath();
  }

  // =========================================================
  // GAME LOOP
  // =========================================================
  function loop(now) {
    if (isDestroyed) return;
    rafId = requestAnimationFrame(loop);

    const dt = Math.min(0.04, (now - lastTime) / 1000);
    lastTime = now;

    if (!isPaused && !isHandlingFall) {
      update(dt);
    }
    draw();
  }

  // =========================================================
  // INPUT HANDLERS (KEYBOARD, POINTER CANVAS, TOUCH BUTTONS)
  // =========================================================
  function onKeyDown(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  }

  function onKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  }

  function onPointerMove(e) {
    if (!canvas || isHandlingFall) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    pointerTargetX = clientX - rect.left;
  }

  function onPointerEnd() {
    pointerTargetX = null;
  }

  function setupTouchControls() {
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.width = '100%';
    wrap.style.gap = '10px';

    const btnL = document.createElement('button');
    btnL.className = 'ctrl-btn';
    btnL.textContent = '◀ KIRI';

    const btnR = document.createElement('button');
    btnR.className = 'ctrl-btn';
    btnR.textContent = 'KANAN ▶';

    const bindHold = function (btn, dir) {
      const startHold = function (e) {
        e.preventDefault();
        keys[dir] = true;
        btn.classList.add('pressed');
      };
      const endHold = function (e) {
        e.preventDefault();
        keys[dir] = false;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerdown', startHold);
      btn.addEventListener('pointerup', endHold);
      btn.addEventListener('pointerleave', endHold);
      btn.addEventListener('pointercancel', endHold);
    };

    bindHold(btnL, 'left');
    bindHold(btnR, 'right');

    wrap.appendChild(btnL);
    wrap.appendChild(btnR);
    app.setTouchControls(wrap);
  }

  function setupToolbar() {
    app.setToolbar([
      {
        label: '🚀 Super Rocket (Soal)',
        className: 'ai-req',
        onClick: async function () {
          if (isHandlingFall) return;
          const ok = await app.askQuiz({
            reason: '🚀 AKTIFKAN SUPER ROCKET + PERISAI (+100 Skor)',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            player.rocketTimer = 2.4;
            player.hasShield = true;
            score += 100;
            app.updateHUD({ level: level, score: score });
            app.toast('🔥 Super Rocket + Perisai Aktif!');
          } else {
            app.toast('Jawaban belum tepat, coba lagi nanti!');
          }
        }
      },
      {
        label: '🎨 Ganti Tema',
        className: 'primary-tool',
        onClick: function () {
          const t = app.cycleTheme(true);
          app.toast('Tema: ' + t.name);
        }
      }
    ]);
  }

  // =========================================================
  // ONRESIZE & LIFECYCLE
  // =========================================================
  function onResize(setup) {
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;
    if (player.x > width - player.w) player.x = width - player.w;
  }

  function start() {
    const setup = app.useCanvasMode();
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;

    initStars();
    resetWorld(false);
    setupToolbar();
    setupTouchControls();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerMove);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);

    lastTime = performance.now();
    isPaused = false;
    isHandlingFall = false;
    isDestroyed = false;
    rafId = requestAnimationFrame(loop);

    app.toast('3 Nyawa siap! Tangkap 🚀 Rocket, 🚁 Baling-baling & 🛡️ Perisai!');
  }

  function pause() {
    isPaused = true;
    keys.left = false;
    keys.right = false;
    pointerTargetX = null;
  }

  function resume() {
    isPaused = false;
    lastTime = performance.now();
  }

  function destroy() {
    isDestroyed = true;
    removeGameOverOverlay();
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('pointerup', onPointerEnd);
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerMove);
      canvas.removeEventListener('pointermove', onPointerMove);
    }
  }

  return { start: start, pause: pause, resume: resume, destroy: destroy, onResize: onResize };
};
