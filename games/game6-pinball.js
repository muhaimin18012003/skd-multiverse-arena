/* =========================================================
   GAME 6: PINBALL ASN PRO — PROCEDURAL NEON VECTOR EDITION
   UPDATED:
   - 100% Procedural Auto-Generate Unlimited Tables (Seeded)
   - Validasi jarak (clearance) otomatis agar bola bebas macet
   - Palet neon unlimited + nama meja prosedural unik
   - Flipper panjang & celah tengah sempit (anti mudah jatuh)
   - Auto-Save Level & dukungan onResize tanpa mereset meja
   - Bola jatuh -> Jawab soal SKD (Extra Ball / Reset Skor)
   ========================================================= */

window.GameModules = window.GameModules || {};

window.GameModules.pinball = function (app) {
  let canvas, ctx, width, height;
  let rafId = null;
  let lastTime = 0;
  let isPaused = false;
  let isDestroyed = false;
  let isHandlingDrain = false;

  // State Skor, Level, Seed Meja & Pengali
  let level = 1;
  let score = 0;
  let multiplier = 1;
  let tableSeed = 1;
  let tableName = 'Vector Prime';
  let currentPalette = null;
  let pulseTime = 0;
  let stuckTimer = 0;
  let screenFlash = 0;

  // Konstanta Fisika Pinball
  const GRAVITY = 760;
  const MAX_SPEED = 960;
  const SUB_STEPS = 6;

  // 5 Palet Vektor Neon Kurasi + Generator HSL Unlimited
  const BASE_NEON_PALETTES = [
    {
      name: 'Vector Classic',
      wall: '#3b82f6',
      wallAlt: '#ef4444',
      cyan: '#22d3ee',
      flipper: '#22c55e',
      bumper1: '#2563eb',
      bumper2: '#d946ef',
      bumper3: '#0ea5e9',
      gold: '#facc15',
      ball: '#f8fafc'
    },
    {
      name: 'Synthwave Laser',
      wall: '#a855f7',
      wallAlt: '#ec4899',
      cyan: '#38bdf8',
      flipper: '#facc15',
      bumper1: '#ec4899',
      bumper2: '#06b6d4',
      bumper3: '#8b5cf6',
      gold: '#fde047',
      ball: '#ffffff'
    },
    {
      name: 'Cyber Emerald',
      wall: '#10b981',
      wallAlt: '#06b6d4',
      cyan: '#6ee7b7',
      flipper: '#a3e635',
      bumper1: '#14b8a6',
      bumper2: '#f59e0b',
      bumper3: '#22c55e',
      gold: '#fde047',
      ball: '#ecfdf5'
    },
    {
      name: 'Crimson Overdrive',
      wall: '#f43f5e',
      wallAlt: '#fb923c',
      cyan: '#38bdf8',
      flipper: '#4ade80',
      bumper1: '#e11d48',
      bumper2: '#f97316',
      bumper3: '#a855f7',
      gold: '#facc15',
      ball: '#fff1f2'
    },
    {
      name: 'Arctic Volt',
      wall: '#60a5fa',
      wallAlt: '#818cf8',
      cyan: '#67e8f9',
      flipper: '#2dd4bf',
      bumper1: '#0284c7',
      bumper2: '#c084fc',
      bumper3: '#38bdf8',
      gold: '#fef08a',
      ball: '#f0f9ff'
    }
  ];

  const TABLE_PREFIXES = [
    'Vector', 'Quantum', 'Hyper', 'Cyber', 'Plasma',
    'Neon', 'Pulse', 'Nova', 'Astro', 'Volt', 'Prism', 'Omega'
  ];
  const TABLE_SUFFIXES = [
    'Orbit', 'Matrix', 'Vortex', 'Reactor', 'Nexus',
    'Core', 'Spire', 'Grid', 'Array', 'Pulse', 'Helix', 'Ring'
  ];

  // Dimensi Meja
  let laneW = 26;
  let laneWallX = 0;
  let playW = 0;

  // Objek Meja Pinball
  let walls = [];
  let bumpers = [];
  let slingshots = [];
  let rollovers = [];
  let dropTargets = [];
  let centerRing = null;
  let orbitRings = [];
  let leftFlipper = null;
  let rightFlipper = null;

  // Bola & Peluncur (Plunger)
  const ball = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 7.5,
    inLane: true,
    trail: []
  };

  const plunger = {
    charging: false,
    power: 0,
    maxPower: 920
  };

  // Kontrol & Efek
  const controls = { left: false, right: false };
  let particles = [];
  let floatingTexts = [];
  const activeTouches = new Map();

  // =========================================================
  // SEEDED PRNG & GENERATOR PALET NEON UNLIMITED
  // =========================================================
  function createRng(seedVal) {
    let s = (seedVal >>> 0) || 1;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeNewSeed() {
    return Math.floor(Math.random() * 9999999) + 1;
  }

  function buildProceduralPalette(rng) {
    // 50% pakai palet kurasi tajam, 50% racik palet neon HSL baru unlimited
    if (rng() < 0.5) {
      return BASE_NEON_PALETTES[Math.floor(rng() * BASE_NEON_PALETTES.length)];
    }
    const baseHue = Math.floor(rng() * 360);
    const hsl = function (offset, sat, light) {
      return 'hsl(' + ((baseHue + offset) % 360) + ', ' + sat + '%, ' + light + '%)';
    };
    return {
      name: 'Neon Spectrum #' + baseHue,
      wall: hsl(0, 92, 60),
      wallAlt: hsl(145, 92, 58),
      cyan: hsl(185, 95, 62),
      flipper: hsl(110, 90, 56),
      bumper1: hsl(25, 95, 58),
      bumper2: hsl(285, 92, 64),
      bumper3: hsl(195, 95, 58),
      gold: '#facc15',
      ball: '#f8fafc'
    };
  }

  // =========================================================
  // GENERATOR MEJA PINBALL PROSEDURAL 100% ACAK & ANTI-MACET
  // =========================================================
  function buildTable(targetLevel, seedOverride, keepBallState) {
    level = targetLevel;
    tableSeed = typeof seedOverride === 'number' ? seedOverride : makeNewSeed();

    const rng = createRng(tableSeed);
    currentPalette = buildProceduralPalette(rng);

    const pref = TABLE_PREFIXES[Math.floor(rng() * TABLE_PREFIXES.length)];
    const suff = TABLE_SUFFIXES[Math.floor(rng() * TABLE_SUFFIXES.length)];
    tableName = pref + ' ' + suff;

    laneW = Math.max(24, Math.min(28, width * 0.08));
    laneWallX = width - laneW;
    playW = laneWallX;
    ball.r = Math.max(6.8, Math.min(8.2, width * 0.022));

    walls = [];
    bumpers = [];
    slingshots = [];
    rollovers = [];
    dropTargets = [];
    orbitRings = [];
    particles = [];
    floatingTexts = [];
    centerRing = null;

    const topY = 26;
    const archStartY = Math.min(108, height * 0.2);

    // 1. Lengkungan Kubah Atas (Smooth Vector Arch)
    const archSegments = 20;
    const archCx = width / 2;
    const archRx = width / 2 - 4;
    const archRy = archStartY - topY;
    for (let i = 0; i < archSegments; i++) {
      const a1 = Math.PI + (i / archSegments) * Math.PI;
      const a2 = Math.PI + ((i + 1) / archSegments) * Math.PI;
      walls.push({
        x1: archCx + Math.cos(a1) * archRx,
        y1: archStartY + Math.sin(a1) * archRy,
        x2: archCx + Math.cos(a2) * archRx,
        y2: archStartY + Math.sin(a2) * archRy,
        colorKey: i >= archSegments * 0.65 ? 'wallAlt' : 'wall',
        bounce: 0.72,
        isGate: false
      });
    }

    // 2. Geometri Flipper Panjang & Celah Tengah Sempit (Anti Mudah Jatuh)
    const drainSlopeY = height - 96;
    const flipperY = height - 46;
    const flipperRadius = 6;
    const restAngle = 0.36;
    const activeAngle = -0.52;

    const leftPivotX = playW * 0.21;
    const rightPivotX = playW * 0.79;
    const pivotDist = rightPivotX - leftPivotX;

    const clearGapAtRest = ball.r * 2.75;
    const centerToCenterTipGap = clearGapAtRest + flipperRadius * 2;
    const flipLen = Math.max(54, ((pivotDist - centerToCenterTipGap) / 2) / Math.cos(restAngle));

    // Dinding luar kiri, kanan & jalur peluncur
    walls.push({ x1: 4, y1: archStartY, x2: 4, y2: drainSlopeY, colorKey: 'wall', bounce: 0.72, isGate: false });
    walls.push({ x1: width - 4, y1: archStartY, x2: width - 4, y2: height - 10, colorKey: 'wallAlt', bounce: 0.7, isGate: false });
    walls.push({ x1: laneWallX, y1: height - 10, x2: width - 4, y2: height - 10, colorKey: 'wallAlt', bounce: 0.4, isGate: false });

    const laneTopY = archStartY + 12;
    walls.push({ x1: laneWallX, y1: laneTopY, x2: laneWallX, y2: height - 10, colorKey: 'wallAlt', bounce: 0.74, isGate: false });

    // Gerbang satu arah (One-Way Gate)
    walls.push({
      x1: laneWallX,
      y1: topY + 14,
      x2: laneWallX,
      y2: laneTopY,
      colorKey: 'cyan',
      bounce: 0.75,
      isGate: true
    });

    // 3. Rel Corong Bawah & Saluran Inlane
    walls.push({ x1: 4, y1: drainSlopeY, x2: leftPivotX, y2: flipperY, colorKey: 'wall', bounce: 0.55, isGate: false });
    walls.push({ x1: laneWallX, y1: drainSlopeY, x2: rightPivotX, y2: flipperY, colorKey: 'wall', bounce: 0.55, isGate: false });

    const sideCh = Math.max(22, ball.r * 3.1);
    const inlaneXLeft = 4 + sideCh;
    const inlaneXRight = laneWallX - sideCh;

    walls.push({ x1: inlaneXLeft, y1: drainSlopeY - 54, x2: inlaneXLeft, y2: drainSlopeY - 12, colorKey: 'wall', bounce: 0.65, isGate: false });
    walls.push({ x1: inlaneXLeft, y1: drainSlopeY - 12, x2: leftPivotX - 2, y2: flipperY - 10, colorKey: 'wall', bounce: 0.52, isGate: false });

    walls.push({ x1: inlaneXRight, y1: drainSlopeY - 54, x2: inlaneXRight, y2: drainSlopeY - 12, colorKey: 'wall', bounce: 0.65, isGate: false });
    walls.push({ x1: inlaneXRight, y1: drainSlopeY - 12, x2: rightPivotX + 2, y2: flipperY - 10, colorKey: 'wall', bounce: 0.52, isGate: false });

    // Rollover saluran samping bawah
    rollovers.push({ x: 4 + sideCh / 2, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: currentPalette.cyan, points: 120 });
    rollovers.push({ x: inlaneXLeft + 10, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: currentPalette.cyan, points: 120 });
    rollovers.push({ x: laneWallX - sideCh / 2, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: currentPalette.cyan, points: 120 });
    rollovers.push({ x: inlaneXRight - 10, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: currentPalette.cyan, points: 120 });

    // 4. Slingshot Segitiga Neon
    const slTopY = drainSlopeY - 76;
    const slBotY = drainSlopeY - 24;
    const slLeftOuter = inlaneXLeft + 14;
    const slRightOuter = inlaneXRight - 14;

    if (leftPivotX - slLeftOuter > 16) {
      addSlingshot(
        slLeftOuter,
        slTopY,
        slLeftOuter,
        slBotY,
        leftPivotX + 8,
        slBotY + 10,
        [slLeftOuter, slTopY, leftPivotX + 8, slBotY + 10]
      );
      addSlingshot(
        slRightOuter,
        slTopY,
        slRightOuter,
        slBotY,
        rightPivotX - 8,
        slBotY + 10,
        [slRightOuter, slTopY, rightPivotX - 8, slBotY + 10]
      );
    }

    // 5. Sepasang Flipper Panjang Neon
    leftFlipper = {
      side: 'left',
      px: leftPivotX,
      py: flipperY,
      len: flipLen,
      r: flipperRadius,
      restAngle: restAngle,
      activeAngle: activeAngle,
      angle: restAngle,
      omega: 0
    };
    rightFlipper = {
      side: 'right',
      px: rightPivotX,
      py: flipperY,
      len: flipLen,
      r: flipperRadius,
      restAngle: Math.PI - restAngle,
      activeAngle: Math.PI - activeAngle,
      angle: Math.PI - restAngle,
      omega: 0
    };

    // =========================================================
    // ZONA PROSEDURAL TENGAH & ATAS (UNLIMITED AUTO-GENERATE)
    // =========================================================
    // A. Rollover Atas Prosedural (3 sampai 5 jalur O|O|O...)
    const roCount = 3 + Math.floor(rng() * 3); // 3, 4, atau 5
    const roSpan = Math.min(playW * 0.56, roCount * 29);
    const roStep = roSpan / roCount;
    const roAlignOffset = (rng() - 0.5) * (playW * 0.16);
    const roStartX = Math.max(playW * 0.22, Math.min(playW * 0.78 - roSpan, (playW - roSpan) / 2 + roAlignOffset)) + roStep / 2;
    const roY = topY + 46 + rng() * 8;

    for (let i = 0; i < roCount; i++) {
      const rx = roStartX + i * roStep;
      rollovers.push({ x: rx, y: roY, r: 6.2, lit: false, group: 'top', color: currentPalette.cyan, points: 180 });
      if (i < roCount - 1) {
        const divX = rx + roStep / 2;
        walls.push({ x1: divX, y1: roY - 10, x2: divX, y2: roY + 10, colorKey: 'cyan', bounce: 0.72, isGate: false });
      }
    }

    // Batas Zona Aman Rintangan Tengah (tidak menabrak rollover atas maupun slingshot bawah)
    const zoneTop = roY + 42;
    const zoneBot = slTopY - 34;
    const zoneLeft = Math.max(36, playW * 0.15);
    const zoneRight = Math.min(playW - 36, playW * 0.85);
    const midX = playW * 0.5;
    const zoneH = Math.max(120, zoneBot - zoneTop);

    // B. Cincin Pengali Tengah + Dekorasi Orbit Vektor Prosedural
    const ringDotCount = 5 + Math.floor(rng() * 3); // 5, 6, atau 7 lampu warna
    const ringYRatio = 0.35 + rng() * 0.42; // bisa di tengah atas, tengah, atau tengah bawah
    const ringCy = zoneTop + zoneH * ringYRatio;
    const ringOuterR = Math.min(playW * 0.24, 28 + rng() * 14);
    addCenterMultiplierRing(midX, ringCy, ringOuterR, ringDotCount);

    const orbitStyle = Math.floor(rng() * 3); // 0: Konsentris, 1: Cincin Kembar, 2: Minimalis
    const orbitColors = ['#a855f7', '#22c55e', '#ef4444', '#0ea5e9', '#facc15', '#ec4899'];
    if (orbitStyle === 0) {
      const ringCount = 2 + Math.floor(rng() * 3);
      for (let k = 0; k < ringCount; k++) {
        orbitRings.push({
          cx: midX,
          cy: ringCy,
          r: ringOuterR * (0.65 + k * 0.36),
          color: orbitColors[Math.floor(rng() * orbitColors.length)]
        });
      }
    } else if (orbitStyle === 1) {
      const sideR = playW * (0.14 + rng() * 0.06);
      const sideY = zoneTop + zoneH * (0.25 + rng() * 0.2);
      orbitRings.push({ cx: playW * 0.28, cy: sideY, r: sideR, color: currentPalette.cyan });
      orbitRings.push({ cx: playW * 0.72, cy: sideY, r: sideR, color: currentPalette.wallAlt });
    }

    // C. Penempatan Bumper Prosedural dengan Validasi Jarak Ketat (Anti Terjepit)
    const isSymmetric = rng() < 0.68;
    const bumperColorKeys = ['bumper1', 'bumper2', 'bumper3', 'gold'];
    const targetBumpers = Math.min(7, 4 + Math.floor(rng() * 3) + Math.floor(level / 4));
    const minClearance = ball.r * 3.7; // Ruang lega agar bola pasti bisa lewat di antara 2 bumper

    function isBumperSpotValid(bx, by, br) {
      if (bx - br < zoneLeft || bx + br > zoneRight || by - br < zoneTop || by + br > zoneBot) {
        return false;
      }
      for (let i = 0; i < bumpers.length; i++) {
        const other = bumpers[i];
        if (Math.hypot(bx - other.x, by - other.y) < br + other.r + minClearance) {
          return false;
        }
      }
      return true;
    }

    function pushBumper(bx, by, br, cKey, pts) {
      bumpers.push({
        x: bx,
        y: by,
        r: br,
        colorKey: cKey,
        points: pts,
        flash: 0,
        kick: 470 + Math.floor(rng() * 85) + Math.min(60, (level - 1) * 8)
      });
    }

    // 60% kesempatan menempatkan Mega Bumper di pusat cincin orbit
    if (rng() < 0.6 && ringOuterR >= 30) {
      const coreR = 14 + Math.floor(rng() * 4);
      if (isBumperSpotValid(midX, ringCy, coreR)) {
        pushBumper(midX, ringCy, coreR, 'gold', 380);
      }
    }

    let attempts = 0;
    while (bumpers.length < targetBumpers && attempts < 140) {
      attempts++;
      const br = 12 + Math.floor(rng() * 6); // radius 12..17
      const cKey = bumperColorKeys[Math.floor(rng() * bumperColorKeys.length)];
      const pts = cKey === 'gold' ? 360 : 240 + Math.floor(rng() * 4) * 30;

      if (isSymmetric && bumpers.length + 2 <= targetBumpers && rng() < 0.78) {
        // Pasangan bumper simetris kiri & kanan
        const offsetX = br + minClearance * 0.55 + rng() * Math.max(10, midX - zoneLeft - br - minClearance * 0.55);
        const by = zoneTop + br + rng() * Math.max(10, zoneH - br * 2);
        const lx = midX - offsetX;
        const rx = midX + offsetX;

        if (isBumperSpotValid(lx, by, br) && isBumperSpotValid(rx, by, br)) {
          pushBumper(lx, by, br, cKey, pts);
          pushBumper(rx, by, br, cKey, pts);
        }
      } else {
        // Bumper tunggal di tengah atau posisi asimetris
        const bx = isSymmetric && rng() < 0.5 ? midX : zoneLeft + br + rng() * Math.max(10, zoneRight - zoneLeft - br * 2);
        const by = zoneTop + br + rng() * Math.max(10, zoneH - br * 2);
        if (isBumperSpotValid(bx, by, br)) {
          pushBumper(bx, by, br, cKey, pts);
        }
      }
    }

    // D. Deflektor Miring Neon Prosedural (0 sampai 2 pasang, selalu bersudut miring anti-jebak)
    const wantDeflectors = rng() < 0.75;
    if (wantDeflectors) {
      const defPairs = rng() < 0.5 ? 1 : 2;
      for (let d = 0; d < defPairs; d++) {
        for (let tries = 0; tries < 25; tries++) {
          const dy1 = zoneTop + 14 + rng() * (zoneH * 0.55);
          const len = 24 + rng() * 18;
          const angle = 0.42 + rng() * 0.45; // Miring ke bawah 24°–50° agar bola selalu meluncur
          const lx1 = zoneLeft - 6 + rng() * 24;
          const lx2 = lx1 + Math.cos(angle) * len;
          const ly2 = dy1 + Math.sin(angle) * len;

          const rx1 = playW - lx1;
          const rx2 = playW - lx2;

          if (lx2 >= midX - 24) continue;

          if (isSegmentClearOfBumpers(lx1, dy1, lx2, ly2) && isSegmentClearOfBumpers(rx1, dy1, rx2, ly2)) {
            const defCol = rng() < 0.5 ? 'cyan' : 'wallAlt';
            walls.push({ x1: lx1, y1: dy1, x2: lx2, y2: ly2, colorKey: defCol, bounce: 0.94, isGate: false });
            walls.push({ x1: rx1, y1: dy1, x2: rx2, y2: ly2, colorKey: defCol, bounce: 0.94, isGate: false });
            break;
          }
        }
      }
    }

    // E. Drop Targets Samping Prosedural (2 sampai 3 target per sisi)
    const dtPerSide = rng() < 0.55 ? 2 : 3;
    const dtLen = dtPerSide === 3 ? 19 : 24;
    const dtGap = 8;
    const totalDtH = dtPerSide * dtLen + (dtPerSide - 1) * dtGap;
    const dtStartY = zoneTop + Math.max(12, rng() * Math.max(12, zoneH - totalDtH - 12));
    const dtColors = ['#22c55e', '#ef4444', '#facc15', '#22d3ee'];

    for (let k = 0; k < dtPerSide; k++) {
      const yA = dtStartY + k * (dtLen + dtGap);
      const yB = yA + dtLen;
      const col = dtColors[k % dtColors.length];
      dropTargets.push({ x1: 8, y1: yA, x2: 8, y2: yB, hit: false, color: col, flash: 0 });
      dropTargets.push({ x1: laneWallX - 4, y1: yA, x2: laneWallX - 4, y2: yB, hit: false, color: col, flash: 0 });
    }

    // F. Bonus Rollover Koridor Tengah (1–2 titik bonus acak di ruang kosong)
    const bonusRolloverCount = 1 + Math.floor(rng() * 2);
    for (let b = 0; b < bonusRolloverCount; b++) {
      for (let tries = 0; tries < 20; tries++) {
        const bx = zoneLeft + 24 + rng() * Math.max(10, zoneRight - zoneLeft - 48);
        const by = zoneTop + 18 + rng() * Math.max(10, zoneH - 36);
        let clear = true;
        for (let i = 0; i < bumpers.length; i++) {
          if (Math.hypot(bx - bumpers[i].x, by - bumpers[i].y) < bumpers[i].r + 18) {
            clear = false;
            break;
          }
        }
        if (clear) {
          rollovers.push({ x: bx, y: by, r: 5.8, lit: false, group: 'bonus', color: currentPalette.gold, points: 250 });
          break;
        }
      }
    }

    if (!keepBallState) {
      resetBallToPlunger();
      app.updateHUD({ level: level, score: score });
      setupToolbar();
      app.toast('🕹️ Lv.' + level + ' • ' + tableName + ' (' + bumpers.length + ' Bumper)');
    } else if (ball.inLane) {
      resetBallToPlunger();
    } else {
      // Pastikan bola tetap di dalam batas kanvas setelah resize
      ball.x = Math.max(ball.r + 8, Math.min(laneWallX - ball.r - 8, ball.x));
      ball.y = Math.max(ball.r + 28, Math.min(height - 60, ball.y));
    }
  }

  function isSegmentClearOfBumpers(x1, y1, x2, y2) {
    const safeGap = ball.r * 3.4;
    for (let i = 0; i < bumpers.length; i++) {
      const bm = bumpers[i];
      const cp = closestPointOnSegment(bm.x, bm.y, x1, y1, x2, y2);
      if (Math.hypot(bm.x - cp.x, bm.y - cp.y) < bm.r + safeGap) {
        return false;
      }
    }
    for (let j = 0; j < walls.length; j++) {
      const w = walls[j];
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const cpW = closestPointOnSegment(midX, midY, w.x1, w.y1, w.x2, w.y2);
      if (Math.hypot(midX - cpW.x, midY - cpW.y) < ball.r * 2.5) {
        return false;
      }
    }
    return true;
  }

  function addSlingshot(x1, y1, x2, y2, x3, y3, activeFace) {
    slingshots.push({
      x1: x1,
      y1: y1,
      x2: x2,
      y2: y2,
      x3: x3,
      y3: y3,
      activeFace: activeFace,
      flash: 0
    });
    walls.push({ x1: x1, y1: y1, x2: x2, y2: y2, colorKey: 'wall', bounce: 0.7, isGate: false });
    walls.push({ x1: x2, y1: y2, x2: x3, y2: y3, colorKey: 'wall', bounce: 0.7, isGate: false });
    walls.push({
      x1: activeFace[0],
      y1: activeFace[1],
      x2: activeFace[2],
      y2: activeFace[3],
      colorKey: 'cyan',
      bounce: 1.35,
      isGate: false,
      isSlingshotIdx: slingshots.length - 1
    });
  }

  function addCenterMultiplierRing(cx, cy, r, dotCount) {
    const dotColors = ['#ef4444', '#facc15', '#22c55e', '#22d3ee', '#3b82f6', '#d946ef', '#fb923c'];
    const dots = [];
    const total = dotCount || 6;
    for (let i = 0; i < total; i++) {
      const ang = -Math.PI / 2 + (i / total) * Math.PI * 2;
      dots.push({
        x: cx + Math.cos(ang) * r,
        y: cy + Math.sin(ang) * r,
        color: dotColors[i % dotColors.length],
        lit: false
      });
    }
    centerRing = { cx: cx, cy: cy, r: r * 0.54, dots: dots };
  }

  function resetBallToPlunger() {
    ball.x = laneWallX + (width - 4 - laneWallX) / 2;
    ball.y = height - 42;
    ball.vx = 0;
    ball.vy = 0;
    ball.inLane = true;
    ball.trail = [];
    plunger.charging = false;
    plunger.power = 0;
    stuckTimer = 0;
  }

  function firePlunger(powerRatio) {
    if (!ball.inLane) return;
    const p = Math.max(0.65, Math.min(1, powerRatio));
    ball.vy = -(plunger.maxPower * p + Math.random() * 45);
    ball.vx = -(15 + Math.random() * 20);
    spawnParticles(ball.x, ball.y + ball.r, currentPalette.cyan, 14);
  }

  // =========================================================
  // SKOR, PARTIKEL & TEKS MELAYANG
  // =========================================================
  function addScore(basePoints, fx, fy, color) {
    const gained = Math.round(basePoints * multiplier * (1 + (level - 1) * 0.25));
    score += gained;
    app.updateHUD({ level: level, score: score });

    if (typeof fx === 'number' && typeof fy === 'number') {
      floatingTexts.push({
        text: '+' + gained,
        x: fx,
        y: fy,
        vy: -42,
        life: 0.7,
        maxLife: 0.7,
        color: color || '#facc15'
      });
    }
  }

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 175;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: Math.random() * 2.4 + 1.1,
        life: 0.4,
        maxLife: 0.4,
        color: color
      });
    }
  }

  // =========================================================
  // EVENT BOLA JATUH -> JAWAB SOAL SKD
  // =========================================================
  async function handleBallDrain() {
    if (isHandlingDrain || isDestroyed) return;
    isHandlingDrain = true;

    spawnParticles(ball.x, height - 10, '#ef4444', 24);
    const ok = await app.askQuiz({
      reason: '🕹️ BOLA JATUH! Jawab Benar = Extra Ball & Lanjut Skor • Salah = Reset Skor',
      level: level
    });

    if (isDestroyed) return;

    if (ok) {
      resetBallToPlunger();
      app.toast('✅ Extra Ball Aktif! Lanjutkan skor ' + score + '!');
    } else {
      app.saveBest('pinball', score);
      score = 0;
      multiplier = 1;
      app.updateHUD({ level: level, score: 0 });
      resetBallToPlunger();
      app.toast('❌ Jawaban Salah! Skor reset ke 0 (Best Score aman)');
    }

    isHandlingDrain = false;
  }

  // =========================================================
  // FISIKA PINBALL SUB-STEPPED (FLIPPER RESPONSIF & KUAT)
  // =========================================================
  function updateFlipper(fl, isActive, dt) {
    const target = isActive ? fl.activeAngle : fl.restAngle;
    const speed = isActive ? 25 : 15;
    const prev = fl.angle;
    const diff = target - fl.angle;
    const step = speed * dt;

    if (Math.abs(diff) <= step) {
      fl.angle = target;
    } else {
      fl.angle += Math.sign(diff) * step;
    }
    fl.omega = dt > 0 ? (fl.angle - prev) / dt : 0;
  }

  function closestPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0.0001) {
      t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
    }
    return { x: x1 + t * dx, y: y1 + t * dy, t: t };
  }

  function collideBallWithSegment(x1, y1, x2, y2, thickness, bounce, extraVx, extraVy) {
    const cp = closestPointOnSegment(ball.x, ball.y, x1, y1, x2, y2);
    const dx = ball.x - cp.x;
    const dy = ball.y - cp.y;
    const dist = Math.hypot(dx, dy);
    const minDist = ball.r + thickness;

    if (dist < minDist && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;

      ball.x = cp.x + nx * minDist;
      ball.y = cp.y + ny * minDist;

      const rvx = ball.vx - (extraVx || 0);
      const rvy = ball.vy - (extraVy || 0);
      const vn = rvx * nx + rvy * ny;

      if (vn < 0) {
        const impulse = -(1 + bounce) * vn;
        ball.vx += impulse * nx;
        ball.vy += impulse * ny;
        return { hit: true, cx: cp.x, cy: cp.y, nx: nx, ny: ny };
      }
    }
    return { hit: false };
  }

  function collideBallWithFlipper(fl) {
    const tipX = fl.px + Math.cos(fl.angle) * fl.len;
    const tipY = fl.py + Math.sin(fl.angle) * fl.len;
    const cp = closestPointOnSegment(ball.x, ball.y, fl.px, fl.py, tipX, tipY);

    const dx = ball.x - cp.x;
    const dy = ball.y - cp.y;
    const dist = Math.hypot(dx, dy);
    const minDist = ball.r + fl.r;

    if (dist < minDist && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;

      ball.x = cp.x + nx * minDist;
      ball.y = cp.y + ny * minDist;

      const rx = cp.x - fl.px;
      const ry = cp.y - fl.py;
      const surfVx = -fl.omega * ry;
      const surfVy = fl.omega * rx;

      const rvx = ball.vx - surfVx;
      const rvy = ball.vy - surfVy;
      const vn = rvx * nx + rvy * ny;

      if (vn < 0) {
        const isSwingingUp =
          (fl.side === 'left' && fl.omega < -1) || (fl.side === 'right' && fl.omega > 1);
        const bounce = isSwingingUp ? 0.88 : 0.42;
        const impulse = -(1 + bounce) * vn;
        ball.vx += impulse * nx;
        ball.vy += impulse * ny;

        if (isSwingingUp) {
          const leverBonus = 140 + cp.t * 130;
          ball.vy -= leverBonus;
          spawnParticles(cp.x, cp.y, currentPalette.flipper, 7);
        }
      }
    }
  }

  function stepPhysics(subDt) {
    const pal = currentPalette;

    updateFlipper(leftFlipper, controls.left, subDt);
    updateFlipper(rightFlipper, controls.right, subDt);

    if (ball.inLane && Math.abs(ball.vy) < 5 && ball.y >= height - 45) {
      if (plunger.charging) {
        plunger.power = Math.min(1, plunger.power + subDt * 1.45);
      }
      ball.y = height - 42 + plunger.power * 16;
      ball.x = laneWallX + (width - 4 - laneWallX) / 2;
      return;
    }

    ball.vy += GRAVITY * subDt;
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;

    if (ball.inLane && ball.x < laneWallX - ball.r - 2) {
      ball.inLane = false;
    }

    // 1. Dinding, Deflektor & Slingshot
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (w.isGate && ball.inLane) continue;

      const res = collideBallWithSegment(w.x1, w.y1, w.x2, w.y2, 2.2, w.bounce, 0, 0);
      if (res.hit && typeof w.isSlingshotIdx === 'number') {
        const sl = slingshots[w.isSlingshotIdx];
        sl.flash = 1;
        ball.vx += res.nx * 240;
        ball.vy += res.ny * 240 - 80;
        addScore(150, res.cx, res.cy, pal.cyan);
        spawnParticles(res.cx, res.cy, pal.cyan, 10);
      }
    }

    // 2. Drop Targets Samping
    for (let i = 0; i < dropTargets.length; i++) {
      const dtgt = dropTargets[i];
      const res = collideBallWithSegment(dtgt.x1, dtgt.y1, dtgt.x2, dtgt.y2, 4, 0.92, 0, 0);
      if (res.hit) {
        dtgt.hit = true;
        dtgt.flash = 1;
        addScore(220, res.cx, res.cy, dtgt.color);
        spawnParticles(res.cx, res.cy, dtgt.color, 10);

        const allHit = dropTargets.every(function (d) {
          return d.hit;
        });
        if (allHit) {
          multiplier = Math.min(10, multiplier + 1);
          addScore(650, playW / 2, height * 0.45, pal.gold);
          screenFlash = 0.6;
          app.toast('⚡ TARGET CLEAR! Pengali Skor ' + multiplier + 'x!');
          dropTargets.forEach(function (d) {
            d.hit = false;
          });
        }
      }
    }

    // 3. Bumper Neon
    for (let i = 0; i < bumpers.length; i++) {
      const bm = bumpers[i];
      const dx = ball.x - bm.x;
      const dy = ball.y - bm.y;
      const dist = Math.hypot(dx, dy);
      const minDist = ball.r + bm.r;

      if (dist < minDist && dist > 0.0001) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = bm.x + nx * minDist;
        ball.y = bm.y + ny * minDist;

        const speed = Math.max(bm.kick, Math.hypot(ball.vx, ball.vy) * 1.12);
        ball.vx = nx * speed;
        ball.vy = ny * speed;
        bm.flash = 1;

        const col = pal[bm.colorKey] || pal.cyan;
        addScore(bm.points, bm.x, bm.y - bm.r, col);
        spawnParticles(bm.x + nx * bm.r, bm.y + ny * bm.r, col, 12);
      }
    }

    // 4. Flipper Kiri & Kanan
    collideBallWithFlipper(leftFlipper);
    collideBallWithFlipper(rightFlipper);

    // 5. Rollovers Atas, Samping & Bonus Koridor
    for (let i = 0; i < rollovers.length; i++) {
      const ro = rollovers[i];
      if (!ro.lit && Math.hypot(ball.x - ro.x, ball.y - ro.y) < ball.r + ro.r + 3) {
        ro.lit = true;
        addScore(ro.points, ro.x, ro.y, ro.color);
        spawnParticles(ro.x, ro.y, ro.color, 8);

        if (ro.group === 'top') {
          const allTop = rollovers
            .filter(function (r) {
              return r.group === 'top';
            })
            .every(function (r) {
              return r.lit;
            });
          if (allTop) {
            multiplier = Math.min(10, multiplier + 1);
            addScore(500, playW / 2, 75, pal.gold);
            screenFlash = 0.55;
            app.toast('🔥 ROLLOVER COMPLETE! Pengali ' + multiplier + 'x!');
            rollovers.forEach(function (r) {
              if (r.group === 'top') r.lit = false;
            });
          }
        } else if (ro.group === 'bonus') {
          const allBonus = rollovers
            .filter(function (r) {
              return r.group === 'bonus';
            })
            .every(function (r) {
              return r.lit;
            });
          if (allBonus) {
            addScore(400, playW / 2, height * 0.4, pal.gold);
            rollovers.forEach(function (r) {
              if (r.group === 'bonus') r.lit = false;
            });
          }
        }
      }
    }

    // 6. Cincin Pengali Tengah
    if (centerRing) {
      for (let i = 0; i < centerRing.dots.length; i++) {
        const dot = centerRing.dots[i];
        if (!dot.lit && Math.hypot(ball.x - dot.x, ball.y - dot.y) < ball.r + 9) {
          dot.lit = true;
          addScore(200, dot.x, dot.y, dot.color);
          spawnParticles(dot.x, dot.y, dot.color, 9);

          const allLit = centerRing.dots.every(function (d) {
            return d.lit;
          });
          if (allLit) {
            multiplier = Math.min(10, multiplier + 2);
            addScore(1000, centerRing.cx, centerRing.cy, pal.gold);
            screenFlash = 0.75;
            app.toast('🌟 SUPER RING BONUS +1000! Pengali ' + multiplier + 'x!');
            centerRing.dots.forEach(function (d) {
              d.lit = false;
            });
          }
        }
      }
    }

    const curSpd = Math.hypot(ball.vx, ball.vy);
    if (curSpd > MAX_SPEED) {
      const ratio = MAX_SPEED / curSpd;
      ball.vx *= ratio;
      ball.vy *= ratio;
    }
    ball.vx *= 0.9994;
    ball.vy *= 0.9994;

    if (ball.x < ball.r + 4) {
      ball.x = ball.r + 4;
      ball.vx = Math.abs(ball.vx) * 0.7;
    }
    if (ball.x > width - ball.r - 4) {
      ball.x = width - ball.r - 4;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
    if (ball.y < ball.r + 22) {
      ball.y = ball.r + 22;
      ball.vy = Math.abs(ball.vy) * 0.7;
    }
  }

  function update(dt) {
    pulseTime += dt;
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 2.5);

    const subDt = dt / SUB_STEPS;
    for (let s = 0; s < SUB_STEPS; s++) {
      stepPhysics(subDt);
    }

    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 10) ball.trail.shift();

    // Anti-macet otomatis jika kecepatan bola terlalu rendah di luar lane
    if (!ball.inLane) {
      const spd = Math.hypot(ball.vx, ball.vy);
      if (spd < 18) {
        stuckTimer += dt;
        if (stuckTimer > 1.2) {
          ball.vy = -270;
          ball.vx = (Math.random() - 0.5) * 190;
          stuckTimer = 0;
        }
      } else {
        stuckTimer = 0;
      }
    }

    bumpers.forEach(function (b) {
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 5);
    });
    slingshots.forEach(function (sl) {
      if (sl.flash > 0) sl.flash = Math.max(0, sl.flash - dt * 6);
    });
    dropTargets.forEach(function (d) {
      if (d.flash > 0) d.flash = Math.max(0, d.flash - dt * 5);
    });

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (!ball.inLane && ball.y > height + ball.r + 8) {
      handleBallDrain();
    }
  }

  // =========================================================
  // RENDER VISUAL NEON VECTOR PINBALL
  // =========================================================
  function draw() {
    const pal = currentPalette || BASE_NEON_PALETTES[0];

    ctx.fillStyle = '#020308';
    ctx.fillRect(0, 0, width, height);

    if (screenFlash > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, ' + screenFlash * 0.14 + ')';
      ctx.fillRect(0, 0, width, height);
    }

    // Header Skor, Level & Pengali
    ctx.save();
    ctx.fillStyle = pal.gold;
    ctx.font = '800 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(score.toLocaleString('id-ID'), width / 2, 18);

    ctx.fillStyle = pal.flipper;
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(multiplier + 'x', width - 10, 17);

    ctx.fillStyle = pal.cyan;
    ctx.textAlign = 'left';
    ctx.fillText('LV.' + level, 10, 17);
    ctx.restore();

    // Cincin Orbit Vektor
    orbitRings.forEach(function (ring) {
      ctx.save();
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // Cincin Pengali Tengah + Lampu Warna
    if (centerRing) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(centerRing.cx, centerRing.cy, centerRing.r, 0, Math.PI * 2);
      ctx.stroke();

      centerRing.dots.forEach(function (dot) {
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 5.2, 0, Math.PI * 2);
        if (dot.lit) {
          ctx.fillStyle = dot.color;
          ctx.shadowColor = dot.color;
          ctx.shadowBlur = 10;
          ctx.fill();
        } else {
          ctx.strokeStyle = dot.color;
          ctx.lineWidth = 1.6;
          ctx.shadowBlur = 0;
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // Dinding & Deflektor Vektor Neon
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (w.isGate && ball.inLane) {
        ctx.setLineDash([4, 4]);
      } else {
        ctx.setLineDash([]);
      }
      const col = pal[w.colorKey] || pal.wall;
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // Slingshot Flash
    slingshots.forEach(function (sl) {
      if (sl.flash > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(34, 211, 238, ' + sl.flash * 0.35 + ')';
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.lineTo(sl.x3, sl.y3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    });

    // Drop Targets Samping
    dropTargets.forEach(function (dtgt) {
      ctx.save();
      ctx.strokeStyle = dtgt.hit ? '#facc15' : dtgt.color;
      ctx.shadowColor = dtgt.hit ? '#facc15' : dtgt.color;
      ctx.shadowBlur = dtgt.flash > 0 ? 14 : 6;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dtgt.x1, dtgt.y1);
      ctx.lineTo(dtgt.x2, dtgt.y2);
      ctx.stroke();
      ctx.restore();
    });

    // Rollovers
    rollovers.forEach(function (ro) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ro.x, ro.y, ro.r, 0, Math.PI * 2);
      if (ro.lit) {
        ctx.fillStyle = ro.color;
        ctx.shadowColor = ro.color;
        ctx.shadowBlur = 12;
        ctx.fill();
      } else {
        ctx.strokeStyle = ro.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    });

    // Bumper Neon
    bumpers.forEach(function (bm) {
      const col = pal[bm.colorKey] || pal.bumper1;
      const drawR = bm.r + bm.flash * 3.5;

      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 14 + bm.flash * 12;

      ctx.fillStyle = col;
      ctx.globalAlpha = 0.28 + bm.flash * 0.45;
      ctx.beginPath();
      ctx.arc(bm.x, bm.y, drawR, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = bm.flash > 0.2 ? '#ffffff' : col;
      ctx.beginPath();
      ctx.arc(bm.x, bm.y, drawR * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Peluncur (Plunger)
    const pCx = laneWallX + (width - 4 - laneWallX) / 2;
    const springTop = height - 32 + plunger.power * 16;
    const springBot = height - 11;
    ctx.save();
    ctx.strokeStyle = plunger.charging ? pal.gold : pal.wallAlt;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pCx - 6, springTop);
    ctx.lineTo(pCx + 6, springTop);
    for (let k = 0; k < 5; k++) {
      const sy = springTop + ((k + 0.5) / 5) * (springBot - springTop);
      ctx.lineTo(k % 2 === 0 ? pCx - 5 : pCx + 5, sy);
    }
    ctx.lineTo(pCx, springBot);
    ctx.stroke();

    if (ball.inLane && Math.abs(ball.vy) < 5) {
      ctx.fillStyle = pal.gold;
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.55 + Math.sin(pulseTime * 7) * 0.45;
      ctx.fillText('▲ TAHAN / TAP LUNCUR', playW / 2, height - 12);
    }
    ctx.restore();

    // Flipper Panjang Kiri & Kanan
    drawFlipper(leftFlipper, pal.flipper);
    drawFlipper(rightFlipper, pal.flipper);

    // Ekor & Bola Pinball
    for (let i = 0; i < ball.trail.length; i++) {
      const tr = ball.trail[i];
      ctx.fillStyle = pal.cyan;
      ctx.globalAlpha = (i / ball.trail.length) * 0.35;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, ball.r * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.shadowColor = pal.ball;
    ctx.shadowBlur = 14;
    ctx.fillStyle = pal.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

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

    // Skor Melayang
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function drawFlipper(fl, color) {
    const tipX = fl.px + Math.cos(fl.angle) * fl.len;
    const tipY = fl.py + Math.sin(fl.angle) * fl.len;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = fl.r * 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fl.px, fl.py);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fl.px, fl.py);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fl.px, fl.py, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function loop(now) {
    if (isDestroyed) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.035, (now - lastTime) / 1000);
    lastTime = now;

    if (!isPaused && !isHandlingDrain) {
      update(dt);
    }
    draw();
  }

  // =========================================================
  // INPUT KEYBOARD, SENTUH CANVAS & TOMBOL BAWAH
  // =========================================================
  function onKeyDown(e) {
    if (isPaused || isHandlingDrain) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'z' || e.key === 'Z') {
      e.preventDefault();
      controls.left = true;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === '/') {
      e.preventDefault();
      controls.right = true;
    } else if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (ball.inLane) plunger.charging = true;
    }
  }

  function onKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'z' || e.key === 'Z') {
      controls.left = false;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === '/') {
      controls.right = false;
    } else if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (plunger.charging) {
        const p = plunger.power;
        plunger.charging = false;
        plunger.power = 0;
        firePlunger(p);
      }
    }
  }

  function onCanvasPointerDown(e) {
    if (isPaused || isHandlingDrain) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;

    if (ball.inLane && x > laneWallX - 18) {
      plunger.charging = true;
      activeTouches.set(e.pointerId, 'plunger');
      return;
    }

    if (x < playW / 2) {
      controls.left = true;
      activeTouches.set(e.pointerId, 'left');
    } else {
      controls.right = true;
      activeTouches.set(e.pointerId, 'right');
    }
  }

  function onCanvasPointerUp(e) {
    const role = activeTouches.get(e.pointerId);
    if (!role) return;
    activeTouches.delete(e.pointerId);

    if (role === 'left') {
      controls.left = Array.from(activeTouches.values()).indexOf('left') !== -1;
    } else if (role === 'right') {
      controls.right = Array.from(activeTouches.values()).indexOf('right') !== -1;
    } else if (role === 'plunger') {
      const p = plunger.power;
      plunger.charging = false;
      plunger.power = 0;
      firePlunger(p);
    }
  }

  function setupTouchControls() {
    const wrap = document.createElement('div');
    wrap.style.display = 'grid';
    wrap.style.gridTemplateColumns = '1fr auto 1fr';
    wrap.style.width = '100%';
    wrap.style.gap = '8px';

    const btnL = document.createElement('button');
    btnL.className = 'ctrl-btn';
    btnL.textContent = '◀ FLIP KIRI';

    const btnLaunch = document.createElement('button');
    btnLaunch.className = 'ctrl-btn';
    btnLaunch.style.padding = '0 12px';
    btnLaunch.textContent = '🚀 LUNCUR';

    const btnR = document.createElement('button');
    btnR.className = 'ctrl-btn';
    btnR.textContent = 'FLIP KANAN ▶';

    const bindFlip = function (btn, side) {
      const onDown = function (e) {
        e.preventDefault();
        controls[side] = true;
        btn.classList.add('pressed');
      };
      const onUp = function (e) {
        e.preventDefault();
        controls[side] = false;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerdown', onDown);
      btn.addEventListener('pointerup', onUp);
      btn.addEventListener('pointerleave', onUp);
      btn.addEventListener('pointercancel', onUp);
    };

    bindFlip(btnL, 'left');
    bindFlip(btnR, 'right');

    const startCharge = function (e) {
      e.preventDefault();
      btnLaunch.classList.add('pressed');
      if (ball.inLane) {
        plunger.charging = true;
      } else {
        ball.vy -= 110;
        ball.vx += (Math.random() - 0.5) * 140;
      }
    };
    const endCharge = function (e) {
      e.preventDefault();
      btnLaunch.classList.remove('pressed');
      if (plunger.charging) {
        const p = plunger.power;
        plunger.charging = false;
        plunger.power = 0;
        firePlunger(p);
      }
    };
    btnLaunch.addEventListener('pointerdown', startCharge);
    btnLaunch.addEventListener('pointerup', endCharge);
    btnLaunch.addEventListener('pointerleave', endCharge);
    btnLaunch.addEventListener('pointercancel', endCharge);

    wrap.appendChild(btnL);
    wrap.appendChild(btnLaunch);
    wrap.appendChild(btnR);
    app.setTouchControls(wrap);
  }

  function setupToolbar() {
    app.setToolbar([
      {
        label: '🎨 Meja & Neon Acak (Soal)',
        className: 'ai-req',
        onClick: async function () {
          const ok = await app.askQuiz({
            reason: '🎨 AUTO-GENERATE MEJA PINBALL & WARNA NEON BARU',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            app.cycleTheme(true);
            buildTable(level, makeNewSeed(), false);
          } else {
            app.toast('Jawaban belum tepat!');
          }
        }
      },
      {
        label: '⏭ Naik Level (Soal)',
        className: 'primary-tool',
        onClick: async function () {
          const ok = await app.askQuiz({
            reason: '⏭ NAIK KE LEVEL ' + (level + 1) + ' (MEJA PROSEDURAL BARU)',
            level: level + 1
          });
          if (isDestroyed) return;
          if (ok) {
            app.cycleTheme(true);
            multiplier = Math.min(10, multiplier + 1);
            buildTable(level + 1, makeNewSeed(), false);
          } else {
            app.toast('Jawab benar dulu untuk naik level!');
          }
        }
      }
    ]);
  }

  // =========================================================
  // ONRESIZE (SEED TETAP SAMA) & LIFECYCLE
  // =========================================================
  function onResize(setup) {
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;
    buildTable(level, tableSeed, true);
  }

  function start() {
    const setup = app.useCanvasMode();
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;

    score = 0;
    multiplier = 1;

    setupTouchControls();
    const startLv = typeof app.getSavedLevel === 'function' ? app.getSavedLevel() : 1;
    buildTable(startLv, makeNewSeed(), false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointerup', onCanvasPointerUp);
    window.addEventListener('pointercancel', onCanvasPointerUp);

    lastTime = performance.now();
    isPaused = false;
    isDestroyed = false;
    isHandlingDrain = false;
    rafId = requestAnimationFrame(loop);
  }

  function pause() {
    isPaused = true;
    controls.left = false;
    controls.right = false;
    plunger.charging = false;
    activeTouches.clear();
  }

  function resume() {
    isPaused = false;
    lastTime = performance.now();
  }

  function destroy() {
    isDestroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('pointerup', onCanvasPointerUp);
    window.removeEventListener('pointercancel', onCanvasPointerUp);
    if (canvas) {
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
    }
  }

  return { start: start, pause: pause, resume: resume, destroy: destroy, onResize: onResize };
};
