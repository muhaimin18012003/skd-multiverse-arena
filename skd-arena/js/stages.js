import { THEMES } from './ai-director.js';

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/* =========================================================
   PARTICLE SYSTEM
   ========================================================= */
export const Particles = {
  list: [],

  clear() {
    this.list = [];
  },

  spawn(x, y, color, count = 12, speed = 4) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const vel = (0.3 + Math.random() * 0.7) * speed;
      this.list.push({
        x,
        y,
        vx: Math.cos(angle) * vel,
        vy: Math.sin(angle) * vel,
        size: 2.5 + Math.random() * 3.5,
        alpha: 1,
        color
      });
    }
  },

  updateAndDraw(ctx, cameraX = 0) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.alpha -= 0.032;

      if (p.alpha <= 0) {
        this.list.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 8;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cameraX, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
};

/* =========================================================
   STAGE 1: SKY RUINS PLATFORMER (UNLIMITED MECHANICS & BOSS)
   ========================================================= */
export const PlatformerStage = {
  player: {
    x: 80,
    y: 200,
    w: 34,
    h: 44,
    vx: 0,
    vy: 0,
    speed: 5.0,
    jumpForce: -12.0,
    gravity: 0.55,
    grounded: false,
    onIce: false,
    jumpsLeft: 2,
    invuln: 0,
    facing: 1,
    squash: 1
  },
  cameraX: 0,
  platforms: [],
  qBlocks: [],
  enemies: [],
  spikes: [],
  springs: [],
  coins: [],
  bgStars: [],
  windForce: 0,
  mechanicLabel: 'Normal',
  portal: { x: 3000, y: 240, w: 58, h: 110, bossHp: 1, maxBossHp: 1 },
  portalTriggered: false,

  init(state, aiConfig) {
    Particles.clear();
    this.portalTriggered = false;

    const fallbackTheme = THEMES[(state.cycle - 1) % THEMES.length];
    const mechanicPool = ['standard', 'moving_platforms', 'fragile_bridges', 'ice_slippery', 'low_gravity'];
    const defaultMechanic = mechanicPool[(state.cycle - 1) % mechanicPool.length];

    if (aiConfig) {
      state.theme = {
        themeName: aiConfig.themeName || fallbackTheme.themeName,
        skyTop: aiConfig.skyTop || fallbackTheme.skyTop,
        skyMid: aiConfig.skyMid || fallbackTheme.skyMid,
        skyBottom: aiConfig.skyBottom || fallbackTheme.skyBottom,
        groundTop: aiConfig.groundTop || fallbackTheme.groundTop,
        groundBody: aiConfig.groundBody || fallbackTheme.groundBody,
        accent: aiConfig.accent || fallbackTheme.accent,
        mechanic: aiConfig.mechanic || defaultMechanic,
        gravityScale: Number(aiConfig.gravityScale) || (defaultMechanic === 'low_gravity' ? 0.74 : 1.0),
        windForce: typeof aiConfig.windForce === 'number' ? aiConfig.windForce : 0
      };
      state.enemySpeed = Math.min(4.8, (Number(aiConfig.enemySpeed) || 2.3) + (state.cycle - 1) * 0.35);
    } else {
      state.theme = {
        ...fallbackTheme,
        mechanic: defaultMechanic,
        gravityScale: defaultMechanic === 'low_gravity' ? 0.74 : 1.0,
        windForce: state.cycle >= 3 ? Math.sin(state.cycle * 1.4) * 0.35 : 0
      };
      state.enemySpeed = Math.min(4.8, 2.2 + (state.cycle - 1) * 0.35);
    }

    const mechNames = {
      standard: 'Standar',
      moving_platforms: 'Platform Melayang',
      fragile_bridges: 'Jembatan Rapuh',
      ice_slippery: 'Lantai Kristal Licin',
      low_gravity: 'Gravitasi Rendah'
    };
    this.mechanicLabel = mechNames[state.theme.mechanic] || 'Standar';
    this.windForce = state.theme.windForce || 0;

    this.cameraX = 0;
    Object.assign(this.player, {
      x: 80,
      y: 200,
      vx: 0,
      vy: 0,
      gravity: 0.55 * (state.theme.gravityScale || 1.0),
      grounded: false,
      onIce: false,
      jumpsLeft: 2,
      invuln: 0,
      facing: 1,
      squash: 1
    });

    this.platforms = [{ x: 0, y: 350, w: 430, h: 70, type: 'ground' }];
    this.qBlocks = [];
    this.enemies = [];
    this.spikes = [];
    this.springs = [];
    this.coins = [
      { x: 220, y: 300, collected: false },
      { x: 265, y: 300, collected: false }
    ];
    this.bgStars = Array.from({ length: 45 }, () => ({
      x: Math.random() * 1200,
      y: Math.random() * 260,
      r: 1 + Math.random() * 2,
      speed: 0.15 + Math.random() * 0.25
    }));

    let curX = 510;
    const chunks = 6 + Math.min(6, state.cycle);
    let lastPattern = -1;
    const groundStyle = state.theme.mechanic === 'ice_slippery' ? 'ice' : 'ground';

    for (let i = 0; i < chunks; i++) {
      let pattern = 0;
      if (i > 0) {
        do {
          pattern = Math.floor(Math.random() * 7);
        } while (pattern === lastPattern);
      }
      lastPattern = pattern;

      if (pattern === 0) {
        const w = 370;
        this.platforms.push({ x: curX, y: 350, w, h: 70, type: groundStyle });
        this.platforms.push({ x: curX + 115, y: 240, w: 135, h: 20, type: state.theme.mechanic === 'ice_slippery' ? 'ice' : 'solid' });
        this.qBlocks.push({ x: curX + 164, y: 165, w: 38, h: 38, used: false });
        this.enemies.push({
          x: curX + 270,
          y: 314,
          w: 34,
          h: 36,
          minX: curX + 20,
          maxX: curX + w - 45,
          dir: -1,
          alive: true,
          mode: 'ground'
        });
        curX += w + 95;
      } else if (pattern === 1) {
        const w = 350;
        this.platforms.push({ x: curX, y: 350, w, h: 70, type: groundStyle });
        this.springs.push({ x: curX + 60, y: 334, w: 38, h: 16 });
        this.platforms.push({ x: curX + 165, y: 185, w: 145, h: 20, type: 'solid' });
        this.coins.push(
          { x: curX + 110, y: 155, collected: false },
          { x: curX + 145, y: 132, collected: false },
          { x: curX + 225, y: 145, collected: false }
        );
        curX += w + 100;
      } else if (pattern === 2) {
        const count = 3 + Math.min(2, Math.floor(state.cycle / 2));
        for (let b = 0; b < count; b++) {
          this.platforms.push({
            x: curX + b * 124,
            y: 305 - (b % 3) * 24,
            w: 94,
            h: 20,
            type: 'crumble',
            triggered: false,
            timer: Math.max(26, 44 - state.cycle * 2),
            broken: false
          });
        }
        this.coins.push({ x: curX + 170, y: 225, collected: false });
        curX += count * 124 + 55;
      } else if (pattern === 3) {
        const w = 430;
        this.platforms.push({ x: curX, y: 350, w, h: 70, type: groundStyle });
        this.spikes.push({ x: curX + 150, y: 330, w: 68, h: 20 });
        this.platforms.push({
          x: curX + 125,
          y: 235,
          w: 115,
          h: 20,
          type: 'moving',
          axis: 'x',
          min: curX + 80,
          max: curX + 265,
          dir: 1,
          speed: 2.2 + Math.min(1.5, state.cycle * 0.2)
        });
        this.qBlocks.push({ x: curX + 215, y: 155, w: 38, h: 38, used: false });
        curX += w + 90;
      } else if (pattern === 4) {
        const w = 410;
        this.platforms.push({ x: curX, y: 350, w, h: 70, type: groundStyle });
        this.platforms.push({ x: curX + 80, y: 280, w: 50, h: 70, type: 'pillar' });
        this.platforms.push({ x: curX + 280, y: 260, w: 50, h: 90, type: 'pillar' });
        this.enemies.push({
          x: curX + 185,
          y: 210,
          w: 34,
          h: 30,
          minX: curX + 130,
          maxX: curX + 240,
          baseY: 210,
          phase: 0,
          dir: 1,
          alive: true,
          mode: 'flying'
        });
        curX += w + 95;
      } else if (pattern === 5) {
        this.platforms.push({ x: curX, y: 350, w: 145, h: 70, type: groundStyle });
        this.platforms.push({
          x: curX + 180,
          y: 285,
          w: 105,
          h: 20,
          type: 'moving',
          axis: 'y',
          min: 165,
          max: 315,
          dir: -1,
          speed: 2.0 + Math.min(1.4, state.cycle * 0.2)
        });
        this.qBlocks.push({ x: curX + 214, y: 105, w: 38, h: 38, used: false });
        this.platforms.push({ x: curX + 325, y: 350, w: 165, h: 70, type: groundStyle });
        curX += 540;
      } else {
        // Pola 6: Arena Pelompat & Lantai Es
        const w = 420;
        this.platforms.push({ x: curX, y: 350, w, h: 70, type: 'ice' });
        this.enemies.push({
          x: curX + 220,
          y: 314,
          baseY: 314,
          vy: 0,
          w: 34,
          h: 36,
          minX: curX + 40,
          maxX: curX + w - 50,
          dir: -1,
          alive: true,
          mode: 'jumper',
          jumpTimer: 40
        });
        this.coins.push({ x: curX + 210, y: 220, collected: false });
        curX += w + 95;
      }
    }

    this.platforms.push({ x: curX, y: 350, w: 420, h: 70, type: 'ground' });
    const bossShields = Math.min(3, 1 + Math.floor((state.cycle - 1) / 2));
    this.portal = {
      x: curX + 260,
      y: 240,
      w: 58,
      h: 110,
      bossHp: bossShields,
      maxBossHp: bossShields
    };
  },

  jump(sfx) {
    const p = this.player;
    if (p.jumpsLeft > 0) {
      const isSecond = p.jumpsLeft === 1 && !p.grounded;
      p.vy = p.jumpForce;
      p.grounded = false;
      p.onIce = false;
      p.jumpsLeft--;
      p.squash = 1.25;
      Particles.spawn(p.x + p.w / 2, p.y + p.h, isSecond ? '#38bdf8' : '#e2e8f0', 10, 3);
      if (isSecond) sfx.doubleJump();
      else sfx.jump();
    }
  },

  update(state, keys, canvas, callbacks) {
    const p = this.player;
    if (p.invuln > 0) p.invuln--;
    p.squash += (1 - p.squash) * 0.18;

    const friction = p.onIce ? 0.95 : 0.8;
    const accel = p.onIce ? 0.55 : p.speed;

    if (keys.left) {
      p.vx = p.onIce ? Math.max(-p.speed * 1.15, p.vx - accel) : -p.speed;
      p.facing = -1;
    } else if (keys.right) {
      p.vx = p.onIce ? Math.min(p.speed * 1.15, p.vx + accel) : p.speed;
      p.facing = 1;
    } else {
      p.vx *= friction;
    }

    for (const plat of this.platforms) {
      if (plat.type === 'moving') {
        if (plat.axis === 'x') {
          plat.x += plat.dir * plat.speed;
          if (plat.x <= plat.min || plat.x >= plat.max) plat.dir *= -1;
        } else {
          plat.y += plat.dir * plat.speed;
          if (plat.y <= plat.min || plat.y >= plat.max) plat.dir *= -1;
        }
      } else if (plat.type === 'crumble' && plat.triggered && !plat.broken) {
        plat.timer--;
        if (plat.timer <= 0) {
          plat.broken = true;
          Particles.spawn(plat.x + plat.w / 2, plat.y + 10, '#f59e0b', 16, 4);
        }
      }
    }

    p.vy += p.gravity;
    p.x += p.vx + this.windForce;
    if (p.x < 0) p.x = 0;

    p.y += p.vy;
    const wasGrounded = p.grounded;
    p.grounded = false;
    p.onIce = false;

    for (const plat of this.platforms) {
      if (plat.broken) continue;
      if (rectsOverlap(p, plat)) {
        if (p.vy > 0 && p.y + p.h - p.vy <= plat.y + 16) {
          if (!wasGrounded && p.vy > 4) p.squash = 0.78;
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.onIce = plat.type === 'ice';
          p.jumpsLeft = 2;
          if (plat.type === 'crumble') plat.triggered = true;
          if (plat.type === 'moving' && plat.axis === 'x') p.x += plat.dir * plat.speed;
        }
      }
    }

    for (const s of this.springs) {
      if (rectsOverlap(p, s) && p.vy >= 0) {
        p.vy = -18.0;
        p.grounded = false;
        p.jumpsLeft = 1;
        p.squash = 1.35;
        Particles.spawn(s.x + s.w / 2, s.y, '#f43f5e', 15, 5);
        callbacks.sfx.spring();
      }
    }

    for (const sp of this.spikes) {
      if (rectsOverlap(p, sp) && p.invuln <= 0) {
        p.vy = -9.5;
        p.invuln = 70;
        Particles.spawn(p.x + p.w / 2, p.y + p.h / 2, '#f43f5e', 18, 5);
        callbacks.onDamage();
      }
    }

    if (p.y > canvas.height + 50) {
      if (p.invuln <= 0) {
        p.invuln = 65;
        callbacks.onDamage();
      }
      if (state.hp > 0) {
        let safe = this.platforms[0];
        for (const plat of this.platforms) {
          if ((plat.type === 'ground' || plat.type === 'ice') && plat.x <= p.x) safe = plat;
        }
        p.x = safe.x + 35;
        p.y = 170;
        p.vx = 0;
        p.vy = 0;
      }
    }

    for (const b of this.qBlocks) {
      if (!b.used && rectsOverlap(p, b)) {
        b.used = true;
        p.vy = 2;
        Particles.spawn(b.x + b.w / 2, b.y + b.h / 2, '#facc15', 22, 5);
        callbacks.sfx.box();
        callbacks.onQuiz('qblock');
        return;
      }
    }

    for (const c of this.coins) {
      if (!c.collected && rectsOverlap(p, { x: c.x - 12, y: c.y - 12, w: 24, h: 24 })) {
        c.collected = true;
        state.xp += 15;
        Particles.spawn(c.x, c.y, '#fde047', 10, 3.5);
        callbacks.sfx.coin();
        callbacks.onHudUpdate();
      }
    }

    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.x += e.dir * state.enemySpeed;
      if (e.x <= e.minX || e.x >= e.maxX) e.dir *= -1;

      if (e.mode === 'flying') {
        e.phase += 0.08;
        e.y = e.baseY + Math.sin(e.phase) * 28;
      } else if (e.mode === 'jumper') {
        e.jumpTimer--;
        if (e.jumpTimer <= 0 && e.y >= e.baseY) {
          e.vy = -10.5;
          e.jumpTimer = 65;
        }
        e.vy += 0.5;
        e.y += e.vy;
        if (e.y > e.baseY) {
          e.y = e.baseY;
          e.vy = 0;
        }
      }

      if (rectsOverlap(p, e)) {
        if (p.vy > 0 && p.y + p.h - p.vy <= e.y + 18) {
          e.alive = false;
          p.vy = -10.0;
          p.jumpsLeft = 2;
          state.xp += 35;
          Particles.spawn(e.x + e.w / 2, e.y + e.h / 2, '#a855f7', 20, 5);
          callbacks.sfx.stomp();
          callbacks.onHudUpdate();
        } else if (p.invuln <= 0) {
          p.invuln = 75;
          Particles.spawn(p.x + p.w / 2, p.y + p.h / 2, '#ef4444', 18, 5);
          callbacks.onDamage();
        }
      }
    }

    if (!this.portalTriggered && rectsOverlap(p, this.portal)) {
      this.portalTriggered = true;
      p.x = this.portal.x - p.w - 14;
      p.vx = 0;
      Particles.spawn(this.portal.x + 25, this.portal.y + 50, state.theme.accent, 28, 6);
      callbacks.sfx.box();
      callbacks.onQuiz('stage1_boss');
      return;
    }

    this.cameraX = Math.max(0, p.x - 250);
  },

  draw(ctx, canvas, state) {
    const t = Date.now() * 0.003;

    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, state.theme.skyTop);
    sky.addColorStop(0.55, state.theme.skyMid);
    sky.addColorStop(1, state.theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    for (const st of this.bgStars) {
      const sx = (((st.x - this.cameraX * st.speed) % canvas.width) + canvas.width) % canvas.width;
      ctx.beginPath();
      ctx.arc(sx, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(6, 12, 28, 0.42)';
    for (let m = 0; m < 8; m++) {
      const mx = m * 240 - ((this.cameraX * 0.25) % 240);
      ctx.beginPath();
      ctx.moveTo(mx - 60, canvas.height);
      ctx.lineTo(mx + 90, 170 + (m % 2) * 35);
      ctx.lineTo(mx + 250, canvas.height);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(-this.cameraX, 0);

    for (const plat of this.platforms) {
      if (plat.broken) continue;
      if (plat.type === 'crumble') {
        const shake = plat.triggered ? Math.sin(t * 25) * 2.5 : 0;
        ctx.fillStyle = plat.triggered ? '#ef4444' : '#d97706';
        drawRoundedRect(ctx, plat.x + shake, plat.y, plat.w, plat.h, 8);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (plat.type === 'moving') {
        const g = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
        g.addColorStop(0, '#7dd3fc');
        g.addColorStop(1, '#0284c7');
        ctx.fillStyle = g;
        drawRoundedRect(ctx, plat.x, plat.y, plat.w, plat.h, 9);
        ctx.fill();
      } else if (plat.type === 'ice') {
        const g = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
        g.addColorStop(0, '#e0f2fe');
        g.addColorStop(0.35, '#38bdf8');
        g.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = g;
        drawRoundedRect(ctx, plat.x, plat.y, plat.w, plat.h, 10);
        ctx.fill();
      } else if (plat.type === 'pillar') {
        const g = ctx.createLinearGradient(plat.x, 0, plat.x + plat.w, 0);
        g.addColorStop(0, '#059669');
        g.addColorStop(0.5, '#34d399');
        g.addColorStop(1, '#065f46');
        ctx.fillStyle = g;
        drawRoundedRect(ctx, plat.x, plat.y, plat.w, plat.h, 6);
        ctx.fill();
      } else {
        ctx.fillStyle = state.theme.groundBody;
        drawRoundedRect(ctx, plat.x, plat.y, plat.w, plat.h, 10);
        ctx.fill();

        const topGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + 12);
        topGrad.addColorStop(0, state.theme.groundTop);
        topGrad.addColorStop(1, state.theme.groundBody);
        ctx.fillStyle = topGrad;
        drawRoundedRect(ctx, plat.x, plat.y, plat.w, 12, 8);
        ctx.fill();
      }
    }

    for (const s of this.springs) {
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#f43f5e';
      ctx.fillStyle = '#f43f5e';
      drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 6);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(s.x + 5, s.y - 4 + Math.sin(t * 3) * 2, s.w - 10, 4);
      ctx.restore();
    }

    for (const sp of this.spikes) {
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#f43f5e';
      ctx.fillStyle = '#fb7185';
      const teeth = 4;
      const tw = sp.w / teeth;
      for (let i = 0; i < teeth; i++) {
        ctx.beginPath();
        ctx.moveTo(sp.x + i * tw, sp.y + sp.h);
        ctx.lineTo(sp.x + i * tw + tw / 2, sp.y);
        ctx.lineTo(sp.x + (i + 1) * tw, sp.y + sp.h);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const b of this.qBlocks) {
      const bob = b.used ? 0 : Math.sin(t * 2 + b.x) * 4;
      ctx.save();
      if (!b.used) {
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#facc15';
      }
      const grad = ctx.createLinearGradient(b.x, b.y + bob, b.x + b.w, b.y + b.h + bob);
      grad.addColorStop(0, b.used ? '#475569' : '#fef08a');
      grad.addColorStop(1, b.used ? '#1e293b' : '#eab308');
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, b.x, b.y + bob, b.w, b.h, 10);
      ctx.fill();
      ctx.fillStyle = b.used ? '#94a3b8' : '#0f172a';
      ctx.font = '900 20px system-ui';
      ctx.fillText(b.used ? '✓' : '?', b.x + 12, b.y + 26 + bob);
      ctx.restore();
    }

    for (const c of this.coins) {
      if (c.collected) continue;
      const pulse = 8 + Math.sin(t * 3 + c.x) * 1.5;
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#fde047';
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(c.x, c.y, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(c.x - 2.5, c.y - 2.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const e of this.enemies) {
      if (!e.alive) continue;
      ctx.save();
      const colorMap = { flying: '#9333ea', jumper: '#f59e0b', ground: '#e11d48' };
      ctx.shadowBlur = 12;
      ctx.shadowColor = colorMap[e.mode] || '#f43f5e';
      ctx.fillStyle = colorMap[e.mode] || '#e11d48';
      drawRoundedRect(ctx, e.x, e.y, e.w, e.h, 12);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      drawRoundedRect(ctx, e.x + 6, e.y + 9, e.w - 12, 8, 4);
      ctx.fill();
      ctx.restore();
    }

    // Portal & Segel Penjaga Akhir
    ctx.save();
    ctx.shadowBlur = 22;
    ctx.shadowColor = state.theme.accent;
    const pGrad = ctx.createLinearGradient(
      this.portal.x,
      this.portal.y,
      this.portal.x + this.portal.w,
      this.portal.y + this.portal.h
    );
    pGrad.addColorStop(0, '#e0f2fe');
    pGrad.addColorStop(0.5, state.theme.accent);
    pGrad.addColorStop(1, '#6366f1');
    ctx.fillStyle = pGrad;
    drawRoundedRect(ctx, this.portal.x, this.portal.y, this.portal.w, this.portal.h, 24);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText('🛡️'.repeat(this.portal.bossHp), this.portal.x + 8, this.portal.y - 10);

    ctx.fillStyle = '#060913';
    ctx.font = '900 12px system-ui';
    ctx.fillText('PORTAL', this.portal.x + 6, this.portal.y + 58);
    ctx.restore();

    const p = this.player;
    if (p.invuln % 8 < 5) {
      ctx.save();
      const centerX = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      ctx.translate(centerX, bottomY);
      ctx.scale(2 - p.squash, p.squash);

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(-p.facing * 22, -26 + Math.sin(t * 5) * 4);
      ctx.lineTo(-p.facing * 18, -16 + Math.cos(t * 5) * 3);
      ctx.closePath();
      ctx.fill();

      const bodyGrad = ctx.createLinearGradient(0, -p.h, 0, 0);
      bodyGrad.addColorStop(0, '#7dd3fc');
      bodyGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = bodyGrad;
      drawRoundedRect(ctx, -p.w / 2, -p.h, p.w, p.h, 14);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      drawRoundedRect(ctx, p.facing === 1 ? -2 : -14, -34, 18, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(p.facing === 1 ? 10 : -8, -28, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (state.shield > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -p.h / 2, 30, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
    Particles.updateAndDraw(ctx, this.cameraX);
  }
};

/* =========================================================
   STAGE 2: DIAMOND CRUSH (MATCH-3)
   ========================================================= */
export const Match3Stage = {
  gems: ['💎', '🔥', '⚡', '🍀', '🔮', '🌟'],
  size: 7,
  board: [],
  selected: null,
  score: 0,
  target: 300,
  moves: 14,
  isResolving: false,
  callbacks: null,

  init(state, callbacks) {
    this.callbacks = callbacks;
    this.score = 0;
    this.target = 280 + state.cycle * 75;
    this.moves = Math.max(9, 15 - Math.floor(state.cycle / 2));
    this.selected = null;
    this.isResolving = false;
    this.fillBoardNoMatches();
    this.render();
  },

  fillBoardNoMatches() {
    this.board = [];
    for (let r = 0; r < this.size; r++) {
      const row = [];
      for (let c = 0; c < this.size; c++) {
        let g;
        do {
          g = this.gems[Math.floor(Math.random() * this.gems.length)];
        } while (
          (c >= 2 && row[c - 1] === g && row[c - 2] === g) ||
          (r >= 2 && this.board[r - 1][c] === g && this.board[r - 2][c] === g)
        );
        row.push(g);
      }
      this.board.push(row);
    }
    if (!this.hasPossibleMove()) {
      this.fillBoardNoMatches();
    }
  },

  hasPossibleMove() {
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (c + 1 < this.size) {
          [this.board[r][c], this.board[r][c + 1]] = [this.board[r][c + 1], this.board[r][c]];
          const ok = this.findMatches().length > 0;
          [this.board[r][c], this.board[r][c + 1]] = [this.board[r][c + 1], this.board[r][c]];
          if (ok) return true;
        }
        if (r + 1 < this.size) {
          [this.board[r][c], this.board[r + 1][c]] = [this.board[r + 1][c], this.board[r][c]];
          const ok = this.findMatches().length > 0;
          [this.board[r][c], this.board[r + 1][c]] = [this.board[r + 1][c], this.board[r][c]];
          if (ok) return true;
        }
      }
    }
    return false;
  },

  render() {
    document.getElementById('m3-score').innerText = `Skor: ${this.score} / ${this.target}`;
    document.getElementById('m3-moves').innerText = `Langkah: ${this.moves}`;
    const grid = document.getElementById('m3-grid');
    grid.innerHTML = '';

    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const cell = document.createElement('div');
        cell.className = 'gem-cell';
        if (this.selected && this.selected.r === r && this.selected.c === c) {
          cell.classList.add('selected');
        }
        cell.innerText = this.board[r][c];
        cell.addEventListener('click', () => this.onCellClick(r, c));
        grid.appendChild(cell);
      }
    }
  },

  onCellClick(r, c) {
    if (this.isResolving) return;

    if (!this.selected) {
      this.selected = { r, c };
      this.render();
      return;
    }

    const dr = Math.abs(this.selected.r - r);
    const dc = Math.abs(this.selected.c - c);

    if (dr + dc === 1) {
      const { r: r1, c: c1 } = this.selected;
      [this.board[r1][c1], this.board[r][c]] = [this.board[r][c], this.board[r1][c1]];

      if (this.findMatches().length > 0) {
        this.moves--;
        this.selected = null;
        this.isResolving = true;
        this.resolve();
      } else {
        [this.board[r1][c1], this.board[r][c]] = [this.board[r][c], this.board[r1][c1]];
        this.selected = null;
        this.callbacks.sfx.wrong();
        this.render();
      }
    } else {
      this.selected = { r, c };
      this.render();
    }
  },

  findMatches() {
    const matched = new Set();
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size - 2; c++) {
        const g = this.board[r][c];
        if (g && g === this.board[r][c + 1] && g === this.board[r][c + 2]) {
          matched.add(`${r},${c}`);
          matched.add(`${r},${c + 1}`);
          matched.add(`${r},${c + 2}`);
        }
      }
    }
    for (let c = 0; c < this.size; c++) {
      for (let r = 0; r < this.size - 2; r++) {
        const g = this.board[r][c];
        if (g && g === this.board[r + 1][c] && g === this.board[r + 2][c]) {
          matched.add(`${r},${c}`);
          matched.add(`${r + 1},${c}`);
          matched.add(`${r + 2},${c}`);
        }
      }
    }
    return Array.from(matched).map(s => s.split(',').map(Number));
  },

  resolve() {
    const matches = this.findMatches();
    if (matches.length === 0) {
      if (!this.hasPossibleMove()) {
        this.fillBoardNoMatches();
      }
      this.isResolving = false;
      this.render();

      if (this.score >= this.target) {
        this.callbacks.onWin();
      } else if (this.moves <= 0) {
        this.callbacks.onOutOfMoves();
      }
      return;
    }

    this.callbacks.sfx.crush();
    this.score += matches.length * 20;
    for (const [r, c] of matches) {
      this.board[r][c] = null;
    }

    for (let c = 0; c < this.size; c++) {
      let emptyRow = this.size - 1;
      for (let r = this.size - 1; r >= 0; r--) {
        if (this.board[r][c] !== null) {
          this.board[emptyRow][c] = this.board[r][c];
          if (emptyRow !== r) this.board[r][c] = null;
          emptyRow--;
        }
      }
      for (let r = emptyRow; r >= 0; r--) {
        this.board[r][c] = this.gems[Math.floor(Math.random() * this.gems.length)];
      }
    }

    this.render();
    setTimeout(() => this.resolve(), 210);
  }
};

/* =========================================================
   STAGE 3: BRANKAS CIPHER PUZZLE (3x3 -> 4x4 PADA CYCLE >= 3)
   ========================================================= */
export const PuzzleStage = {
  gridSize: 3,
  tiles: [],
  solved: false,
  callbacks: null,

  init(state, callbacks) {
    this.callbacks = callbacks;
    this.solved = false;
    this.gridSize = state.cycle >= 3 ? 4 : 3;

    const total = this.gridSize * this.gridSize;
    this.tiles = Array.from({ length: total - 1 }, (_, i) => i + 1);
    this.tiles.push(0);

    let emptyIdx = total - 1;
    const steps = (this.gridSize === 4 ? 36 : 18) + state.cycle * 6;
    for (let i = 0; i < steps; i++) {
      const neighbors = this.getNeighbors(emptyIdx);
      const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
      [this.tiles[emptyIdx], this.tiles[pick]] = [this.tiles[pick], this.tiles[emptyIdx]];
      emptyIdx = pick;
    }

    if (this.isComplete()) {
      [this.tiles[total - 2], this.tiles[total - 1]] = [this.tiles[total - 1], this.tiles[total - 2]];
    }
    this.render();
  },

  isComplete() {
    const maxVal = this.gridSize * this.gridSize - 1;
    return this.tiles.slice(0, maxVal).every((v, i) => v === i + 1);
  },

  getNeighbors(idx) {
    const n = this.gridSize;
    const r = Math.floor(idx / n);
    const c = idx % n;
    const res = [];
    if (r > 0) res.push(idx - n);
    if (r < n - 1) res.push(idx + n);
    if (c > 0) res.push(idx - 1);
    if (c < n - 1) res.push(idx + 1);
    return res;
  },

  render() {
    const grid = document.getElementById('puzzle-grid');
    grid.style.gridTemplateColumns = `repeat(${this.gridSize}, 1fr)`;
    grid.innerHTML = '';

    this.tiles.forEach((val, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = val === 0 ? 'tile-btn empty' : 'tile-btn';
      btn.innerText = val === 0 ? '' : String(val);
      if (val !== 0) {
        btn.addEventListener('click', () => this.move(idx));
      }
      grid.appendChild(btn);
    });
  },

  move(idx) {
    if (this.solved) return;
    const emptyIdx = this.tiles.indexOf(0);
    if (this.getNeighbors(emptyIdx).includes(idx)) {
      [this.tiles[emptyIdx], this.tiles[idx]] = [this.tiles[idx], this.tiles[emptyIdx]];
      this.callbacks.sfx.slide();
      this.render();

      if (this.isComplete()) {
        this.solved = true;
        this.callbacks.onWin();
      }
    }
  }
};

/* =========================================================
   STAGE 4: MYSTERY CHEST HELPER
   ========================================================= */
export const ChestStage = {
  reset() {
    document.querySelectorAll('.chest-card').forEach(card => {
      card.classList.remove('unlocked');
    });
  },

  unlock(tier) {
    this.reset();
    const card = document.querySelector(`.chest-card[data-chest="${tier}"]`);
    if (card) {
      card.classList.add('unlocked');
    }
  }
};

/* =========================================================
   STAGE 5: SKYWARD JUMP (DOODLE JUMP + SKY DRONES)
   ========================================================= */
export const DoodleStage = {
  hero: { x: 210, y: 480, w: 36, h: 38, vx: 0, vy: -12, gravity: 0.42, facing: 1, invuln: 0 },
  platforms: [],
  stars: [],
  drones: [],
  altitude: 0,
  targetHeight: 1400,
  boostTimer: 0,
  goalTriggered: false,

  init(state, canvas) {
    Particles.clear();
    this.goalTriggered = false;
    Object.assign(this.hero, {
      x: canvas.width / 2 - 18,
      y: 480,
      vx: 0,
      vy: -12.8,
      facing: 1,
      invuln: 0
    });
    this.altitude = 0;
    this.targetHeight = 1300 + state.cycle * 400;
    this.boostTimer = 0;
    this.platforms = [
      {
        x: canvas.width / 2 - 48,
        y: 530,
        w: 96,
        h: 15,
        type: 'normal',
        dir: 1,
        broken: false
      }
    ];
    this.stars = [];
    this.drones = [];

    let curY = 460;
    let lastSolidY = 530;

    while (curY > -this.targetHeight - 240) {
      const r = Math.random();
      let type = 'normal';

      if (lastSolidY - curY > 125) {
        type = Math.random() < 0.7 ? 'normal' : 'moving';
      } else if (r < 0.25) {
        type = 'moving';
      } else if (r < 0.42) {
        type = 'fragile';
      } else if (r < 0.56) {
        type = 'spring';
      }

      if (type !== 'fragile') {
        lastSolidY = curY;
      }

      const platW = Math.max(66, 88 - state.cycle * 2);
      const px = 22 + Math.random() * (canvas.width - platW - 36);
      this.platforms.push({
        x: px,
        y: curY,
        w: platW,
        h: 15,
        type,
        dir: Math.random() < 0.5 ? -1 : 1,
        broken: false
      });

      if (Math.abs(curY) % 420 < 65) {
        this.stars.push({
          x: canvas.width / 2 - 17,
          y: curY - 46,
          w: 34,
          h: 34,
          used: false
        });
      } else if (state.cycle >= 2 && Math.abs(curY) > 350 && Math.random() < Math.min(0.28, 0.08 * state.cycle)) {
        this.drones.push({
          x: 40 + Math.random() * (canvas.width - 100),
          y: curY - 28,
          w: 32,
          h: 22,
          dir: Math.random() < 0.5 ? -1 : 1,
          speed: 1.8 + Math.min(2.2, state.cycle * 0.25),
          alive: true
        });
      }

      curY -= 62 + Math.random() * 22;
    }
  },

  update(state, keys, canvas, callbacks) {
    const h = this.hero;
    if (h.invuln > 0) h.invuln--;

    if (keys.left) {
      h.vx = -5.6;
      h.facing = -1;
    } else if (keys.right) {
      h.vx = 5.6;
      h.facing = 1;
    } else {
      h.vx *= 0.82;
    }

    h.x += h.vx;
    if (h.x + h.w < 0) h.x = canvas.width;
    if (h.x > canvas.width) h.x = -h.w;

    if (this.boostTimer > 0) {
      this.boostTimer--;
      h.vy = -16.5;
      Particles.spawn(h.x + h.w / 2, h.y + h.h, '#facc15', 3, 2.5);
    } else {
      h.vy += h.gravity;
    }
    h.y += h.vy;

    for (const p of this.platforms) {
      if (p.type === 'moving') {
        p.x += p.dir * (2.1 + state.cycle * 0.25);
        if (p.x <= 8 || p.x + p.w >= canvas.width - 8) p.dir *= -1;
      }
    }

    for (const d of this.drones) {
      if (!d.alive) continue;
      d.x += d.dir * d.speed;
      if (d.x <= 10 || d.x + d.w >= canvas.width - 10) d.dir *= -1;

      if (rectsOverlap(h, d)) {
        if (this.boostTimer > 0 || (h.vy > 0 && h.y + h.h - h.vy <= d.y + 14)) {
          d.alive = false;
          h.vy = -14.5;
          state.xp += 40;
          Particles.spawn(d.x + d.w / 2, d.y + d.h / 2, '#c084fc', 18, 4.5);
          callbacks.sfx.stomp();
        } else if (h.invuln <= 0) {
          h.invuln = 65;
          Particles.spawn(h.x + h.w / 2, h.y + h.h / 2, '#f43f5e', 16, 4.5);
          callbacks.onDamage();
        }
      }
    }

    if (h.vy > 0) {
      for (const p of this.platforms) {
        if (p.broken) continue;
        if (
          h.x + h.w - 6 > p.x &&
          h.x + 6 < p.x + p.w &&
          h.y + h.h >= p.y &&
          h.y + h.h - h.vy <= p.y + 15
        ) {
          if (p.type === 'fragile') {
            p.broken = true;
            Particles.spawn(p.x + p.w / 2, p.y + 7, '#d97706', 14, 4);
            callbacks.sfx.hurt();
          } else if (p.type === 'spring') {
            h.vy = -20.0;
            Particles.spawn(p.x + p.w / 2, p.y, '#f43f5e', 16, 5);
            callbacks.sfx.spring();
          } else {
            h.vy = -12.8;
            Particles.spawn(h.x + h.w / 2, p.y, '#6ee7b7', 8, 2.5);
            callbacks.sfx.jump();
          }
        }
      }
    }

    for (const st of this.stars) {
      if (!st.used && rectsOverlap(h, st)) {
        st.used = true;
        Particles.spawn(st.x + 17, st.y + 17, '#facc15', 22, 5);
        callbacks.sfx.box();
        callbacks.onQuiz('doodle_star');
        return;
      }
    }

    if (h.y < 245) {
      const diff = 245 - h.y;
      h.y = 245;
      this.altitude += Math.round(diff * 0.5);
      for (const p of this.platforms) p.y += diff;
      for (const st of this.stars) st.y += diff;
      for (const d of this.drones) d.y += diff;
    }

    if (!this.goalTriggered && this.altitude >= this.targetHeight) {
      this.goalTriggered = true;
      callbacks.onWin();
      return;
    }

    if (h.y > canvas.height + 30) {
      callbacks.onDamage();
      if (state.hp > 0) {
        h.y = canvas.height - 65;
        h.vy = -18.5;
        this.platforms.push({
          x: Math.max(10, Math.min(canvas.width - 108, h.x - 28)),
          y: canvas.height - 20,
          w: 98,
          h: 15,
          type: 'normal',
          dir: 1,
          broken: false
        });
      }
    }
  },

  draw(ctx, canvas, state) {
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, '#040711');
    sky.addColorStop(1, state.theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const p of this.platforms) {
      if (p.broken || p.y < -20 || p.y > canvas.height + 20) continue;
      ctx.save();
      if (p.type === 'normal') ctx.fillStyle = '#34d399';
      else if (p.type === 'moving') ctx.fillStyle = '#38bdf8';
      else if (p.type === 'fragile') ctx.fillStyle = '#d97706';
      else if (p.type === 'spring') ctx.fillStyle = '#f43f5e';

      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 8);
      ctx.fill();

      if (p.type === 'spring') {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(p.x + p.w / 2 - 14, p.y - 5, 28, 5);
      }
      ctx.restore();
    }

    for (const d of this.drones) {
      if (!d.alive || d.y < -30 || d.y > canvas.height + 30) continue;
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#c084fc';
      ctx.fillStyle = '#9333ea';
      drawRoundedRect(ctx, d.x, d.y, d.w, d.h, 9);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(d.x + 6, d.y + 7, d.w - 12, 5);
      ctx.restore();
    }

    for (const st of this.stars) {
      if (st.used || st.y < -40 || st.y > canvas.height + 40) continue;
      ctx.save();
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#facc15';
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(st.x + 17, st.y + 17, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#060913';
      ctx.font = '900 18px system-ui';
      ctx.fillText('?', st.x + 12, st.y + 23);
      ctx.restore();
    }

    const h = this.hero;
    if (h.invuln % 8 < 5) {
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = this.boostTimer > 0 ? '#facc15' : '#38bdf8';
      ctx.fillStyle = this.boostTimer > 0 ? '#facc15' : '#38bdf8';
      drawRoundedRect(ctx, h.x, h.y, h.w, h.h, 14);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      drawRoundedRect(ctx, h.facing === 1 ? h.x + 14 : h.x + 4, h.y + 9, 18, 11, 5);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(h.facing === 1 ? h.x + 26 : h.x + 10, h.y + 14, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    Particles.updateAndDraw(ctx, 0);

    ctx.fillStyle = 'rgba(9, 14, 28, 0.82)';
    drawRoundedRect(ctx, 12, 12, 225, 32, 10);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 13px system-ui';
    ctx.fillText(`🚀 Ketinggian: ${this.altitude}m / ${this.targetHeight}m`, 22, 32);
  }
};