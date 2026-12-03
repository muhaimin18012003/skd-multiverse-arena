/* =========================================================
   GAME 6: PINBALL ASN PRO — NEON VECTOR EDITION (UNLIMITED)
   Referensi: Vector Pinball Neon (latar hitam pekat, garis
   vektor menyala, rollover atas O|O|O|O, orbit & bumper neon).
   - Bola jatuh -> Jawab soal SKD:
     * BENAR: Extra Ball (lanjut skor & pengali)
     * SALAH: Skor reset ke 0 (Best Score tersimpan)
   - Rubah struktur & warna tema / Naik level -> Wajib jawab soal
   ========================================================= */

   window.GameModules = window.GameModules || {};

   window.GameModules.pinball = function (app) {
     let canvas, ctx, width, height;
     let rafId = null;
     let lastTime = 0;
     let isPaused = false;
     let isDestroyed = false;
     let isHandlingDrain = false;
   
     // State Skor, Level & Pengali
     let level = 1;
     let score = 0;
     let multiplier = 1;
     let structureVariant = 0;
     let neonPaletteIdx = 0;
     let pulseTime = 0;
     let stuckTimer = 0;
     let screenFlash = 0;
   
     // Konstanta Fisika Pinball
     const GRAVITY = 780;
     const MAX_SPEED = 940;
     const SUB_STEPS = 6;
   
     // Palet Warna Vektor Neon (di atas latar hitam pekat ala Vector Pinball)
     const NEON_PALETTES = [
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
   
     // Dimensi Meja
     let laneW = 28;
     let laneWallX = 0;
     let playW = 0;
   
     // Objek Meja Pinball
     let walls = [];        // { x1, y1, x2, y2, colorKey, bounce, isGate }
     let bumpers = [];      // { x, y, r, colorKey, points, flash, kick }
     let slingshots = [];   // { x1, y1, x2, y2, x3, y3, activeFace: [x1,y1,x2,y2], flash }
     let rollovers = [];    // { x, y, r, lit, group, color, points }
     let dropTargets = [];  // { x1, y1, x2, y2, hit, color, flash }
     let centerRing = null; // { cx, cy, r, dots: [{ x, y, color, lit }] }
     let orbitRings = [];   // Dekorasi orbit konsentris vektor (seperti referensi kiri)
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
       power: 0, // 0..1
       maxPower: 910
     };
   
     // Kontrol & Efek
     const controls = { left: false, right: false };
     let particles = [];
     let floatingTexts = [];
     const activeTouches = new Map();
   
     // =========================================================
     // KONSTRUKTOR STRUKTUR MEJA NEON VECTOR (4 VARIASI + UNLIMITED)
     // =========================================================
     function buildTable(targetLevel, variantOverride) {
       level = targetLevel;
       if (typeof variantOverride === 'number') {
         structureVariant = ((variantOverride % 4) + 4) % 4;
       } else {
         structureVariant = (level - 1) % 4;
       }
   
       laneW = Math.max(24, Math.min(30, width * 0.082));
       laneWallX = width - laneW;
       playW = laneWallX;
       ball.r = Math.max(6.5, Math.min(8.2, width * 0.022));
   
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
       const archStartY = Math.min(115, height * 0.22);
   
       // 1. Lengkungan Kubah Atas (Smooth Vector Arch agar bola meluncur mulus dari lane kanan)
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
   
       // 2. Dinding Luar Kiri & Kanan
       const drainSlopeY = height - 92;
       const flipperY = height - 48;
       const flipLen = Math.min(62, playW * 0.205);
       const leftPivotX = playW * 0.26;
       const rightPivotX = playW * 0.74;
   
       // Dinding kiri luar
       walls.push({ x1: 4, y1: archStartY, x2: 4, y2: drainSlopeY, colorKey: 'wall', bounce: 0.72, isGate: false });
       // Dinding kanan terluar (sisi luar jalur peluncur)
       walls.push({ x1: width - 4, y1: archStartY, x2: width - 4, y2: height - 10, colorKey: 'wallAlt', bounce: 0.7, isGate: false });
       // Lantai bawah jalur peluncur
       walls.push({ x1: laneWallX, y1: height - 10, x2: width - 4, y2: height - 10, colorKey: 'wallAlt', bounce: 0.4, isGate: false });
   
       // Dinding pemisah jalur peluncur kanan (berhenti di atas agar bola bisa keluar ke kiri)
       const laneTopY = archStartY + 12;
       walls.push({ x1: laneWallX, y1: laneTopY, x2: laneWallX, y2: height - 10, colorKey: 'wallAlt', bounce: 0.74, isGate: false });
   
       // Gerbang satu arah (One-Way Gate) — aktif hanya jika bola sudah keluar dari lane
       walls.push({
         x1: laneWallX,
         y1: topY + 14,
         x2: laneWallX,
         y2: laneTopY,
         colorKey: 'cyan',
         bounce: 0.75,
         isGate: true
       });
   
       // 3. Rel Corong Bawah (Inlanes menuju Flipper)
       walls.push({ x1: 4, y1: drainSlopeY, x2: leftPivotX, y2: flipperY, colorKey: 'wall', bounce: 0.65, isGate: false });
       walls.push({ x1: laneWallX, y1: drainSlopeY, x2: rightPivotX, y2: flipperY, colorKey: 'wall', bounce: 0.65, isGate: false });
   
       // Pembatas Inlane / Outlane tipis kiri & kanan (ala Vector Pinball)
       const inlaneXLeft = 24;
       const inlaneXRight = laneWallX - 20;
       walls.push({ x1: inlaneXLeft, y1: drainSlopeY - 56, x2: inlaneXLeft, y2: drainSlopeY - 12, colorKey: 'wall', bounce: 0.68, isGate: false });
       walls.push({ x1: inlaneXLeft, y1: drainSlopeY - 12, x2: leftPivotX - 4, y2: flipperY - 10, colorKey: 'wall', bounce: 0.65, isGate: false });
   
       walls.push({ x1: inlaneXRight, y1: drainSlopeY - 56, x2: inlaneXRight, y2: drainSlopeY - 12, colorKey: 'wall', bounce: 0.68, isGate: false });
       walls.push({ x1: inlaneXRight, y1: drainSlopeY - 12, x2: rightPivotX + 4, y2: flipperY - 10, colorKey: 'wall', bounce: 0.65, isGate: false });
   
       // Rollover di saluran kiri & kanan bawah (titik cyan kembar seperti referensi)
       rollovers.push({ x: 14, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: '#22d3ee', points: 120 });
       rollovers.push({ x: 34, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: '#22d3ee', points: 120 });
       rollovers.push({ x: laneWallX - 10, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: '#22d3ee', points: 120 });
       rollovers.push({ x: laneWallX - 30, y: drainSlopeY - 26, r: 5.5, lit: false, group: 'side', color: '#22d3ee', points: 120 });
   
       // 4. Slingshot Segitiga Neon di Atas Flipper
       const slTopY = drainSlopeY - 78;
       const slBotY = drainSlopeY - 22;
       addSlingshot(
         inlaneXLeft + 16,
         slTopY,
         inlaneXLeft + 16,
         slBotY,
         leftPivotX - 10,
         slBotY + 12,
         [inlaneXLeft + 16, slTopY, leftPivotX - 10, slBotY + 12]
       );
       addSlingshot(
         inlaneXRight - 16,
         slTopY,
         inlaneXRight - 16,
         slBotY,
         rightPivotX + 10,
         slBotY + 12,
         [inlaneXRight - 16, slTopY, rightPivotX + 10, slBotY + 12]
       );
   
       // 5. Sepasang Flipper Neon Hijau
       leftFlipper = {
         side: 'left',
         px: leftPivotX,
         py: flipperY,
         len: flipLen,
         r: 5.5,
         restAngle: 0.44,
         activeAngle: -0.52,
         angle: 0.44,
         omega: 0
       };
       rightFlipper = {
         side: 'right',
         px: rightPivotX,
         py: flipperY,
         len: flipLen,
         r: 5.5,
         restAngle: Math.PI - 0.44,
         activeAngle: Math.PI + 0.52,
         angle: Math.PI - 0.44,
         omega: 0
       };
   
       // 6. Baris Rollover Atas O|O|O|O (seperti referensi tengah)
       const roCount = 4;
       const roStartX = playW * 0.42;
       const roStep = Math.min(28, (playW * 0.48) / roCount);
       const roY = topY + 50;
       for (let i = 0; i < roCount; i++) {
         const rx = roStartX + i * roStep;
         rollovers.push({ x: rx, y: roY, r: 6.5, lit: false, group: 'top', color: '#22d3ee', points: 180 });
         if (i < roCount - 1) {
           const divX = rx + roStep / 2;
           walls.push({ x1: divX, y1: roY - 11, x2: divX, y2: roY + 11, colorKey: 'cyan', bounce: 0.72, isGate: false });
         }
       }
   
       // 7. Variasi Struktur Arena (4 Pola Vektor Berbeda — Berubah tiap Level / Tombol Random)
       const midX = playW * 0.5;
       const midY = height * 0.47;
   
       if (structureVariant === 0) {
         // STRUKTUR 0: VECTOR SOLAR ORBIT (seperti referensi kiri)
         orbitRings = [
           { cx: midX, cy: midY + 18, r: playW * 0.34, color: '#a855f7' },
           { cx: midX, cy: midY + 18, r: playW * 0.26, color: '#22c55e' },
           { cx: midX, cy: midY + 18, r: playW * 0.19, color: '#ef4444' },
           { cx: midX, cy: midY + 18, r: playW * 0.12, color: '#0ea5e9' }
         ];
         // Matahari bumper besar di pusat orbit
         bumpers.push({ x: midX, y: midY + 18, r: 17, colorKey: 'gold', points: 350, flash: 0, kick: 520 });
         // Kluster 3 bumper biru di kanan atas
         bumpers.push({ x: playW * 0.64, y: height * 0.28, r: 13, colorKey: 'bumper3', points: 250, flash: 0, kick: 470 });
         bumpers.push({ x: playW * 0.80, y: height * 0.28, r: 13, colorKey: 'bumper3', points: 250, flash: 0, kick: 470 });
         bumpers.push({ x: playW * 0.72, y: height * 0.36, r: 13, colorKey: 'bumper1', points: 300, flash: 0, kick: 490 });
         // Bumper oranye di kiri atas
         bumpers.push({ x: playW * 0.22, y: height * 0.25, r: 15, colorKey: 'bumper2', points: 300, flash: 0, kick: 480 });
         // Target cincin bonus di bawah orbit
         addCenterMultiplierRing(midX, midY + 18, playW * 0.27);
       } else if (structureVariant === 1) {
         // STRUKTUR 1: VECTOR CLASSIC MATRIX (seperti referensi tengah)
         bumpers.push({ x: playW * 0.24, y: height * 0.27, r: 15, colorKey: 'bumper2', points: 320, flash: 0, kick: 490 });
         bumpers.push({ x: playW * 0.36, y: height * 0.36, r: 17, colorKey: 'bumper1', points: 280, flash: 0, kick: 510 });
         bumpers.push({ x: playW * 0.68, y: height * 0.34, r: 17, colorKey: 'bumper1', points: 280, flash: 0, kick: 510 });
         bumpers.push({ x: playW * 0.52, y: height * 0.44, r: 16, colorKey: 'bumper3', points: 350, flash: 0, kick: 520 });
         // Cincin multiplier 6 warna di bawah bumper
         addCenterMultiplierRing(midX, height * 0.61, 34);
       } else if (structureVariant === 2) {
         // STRUKTUR 2: CYBER DIAMOND GAUNTLET
         bumpers.push({ x: midX, y: height * 0.26, r: 15, colorKey: 'bumper2', points: 350, flash: 0, kick: 510 });
         bumpers.push({ x: playW * 0.26, y: height * 0.38, r: 16, colorKey: 'bumper1', points: 300, flash: 0, kick: 500 });
         bumpers.push({ x: playW * 0.74, y: height * 0.38, r: 16, colorKey: 'bumper1', points: 300, flash: 0, kick: 500 });
         bumpers.push({ x: midX, y: height * 0.49, r: 15, colorKey: 'gold', points: 400, flash: 0, kick: 540 });
         // 2 Deflektor miring neon di atas
         walls.push({ x1: playW * 0.16, y1: height * 0.22, x2: playW * 0.30, y2: height * 0.28, colorKey: 'cyan', bounce: 0.9, isGate: false });
         walls.push({ x1: playW * 0.84, y1: height * 0.22, x2: playW * 0.70, y2: height * 0.28, colorKey: 'cyan', bounce: 0.9, isGate: false });
         addCenterMultiplierRing(midX, height * 0.63, 30);
       } else {
         // STRUKTUR 3: HYPER NOVA CLUSTER
         orbitRings = [
           { cx: midX, cy: height * 0.37, r: playW * 0.31, color: '#22d3ee' },
           { cx: midX, cy: height * 0.37, r: playW * 0.18, color: '#f43f5e' }
         ];
         bumpers.push({ x: playW * 0.24, y: height * 0.30, r: 14, colorKey: 'bumper3', points: 300, flash: 0, kick: 490 });
         bumpers.push({ x: playW * 0.76, y: height * 0.30, r: 14, colorKey: 'bumper3', points: 300, flash: 0, kick: 490 });
         bumpers.push({ x: midX, y: height * 0.37, r: 18, colorKey: 'bumper2', points: 420, flash: 0, kick: 550 });
         bumpers.push({ x: playW * 0.32, y: height * 0.48, r: 13, colorKey: 'bumper1', points: 280, flash: 0, kick: 480 });
         bumpers.push({ x: playW * 0.68, y: height * 0.48, r: 13, colorKey: 'bumper1', points: 280, flash: 0, kick: 480 });
         addCenterMultiplierRing(midX, height * 0.62, 28);
       }
   
       // 8. Drop Targets Neon di Sisi Kiri & Kanan Dinding
       const dtY1 = height * 0.43;
       dropTargets.push({ x1: 8, y1: dtY1, x2: 8, y2: dtY1 + 26, hit: false, color: '#22c55e', flash: 0 });
       dropTargets.push({ x1: 8, y1: dtY1 + 34, x2: 8, y2: dtY1 + 60, hit: false, color: '#ef4444', flash: 0 });
       dropTargets.push({ x1: laneWallX - 4, y1: dtY1, x2: laneWallX - 4, y2: dtY1 + 26, hit: false, color: '#22c55e', flash: 0 });
       dropTargets.push({ x1: laneWallX - 4, y1: dtY1 + 34, x2: laneWallX - 4, y2: dtY1 + 60, hit: false, color: '#ef4444', flash: 0 });
   
       resetBallToPlunger();
       app.updateHUD({ level: level, score: score });
       setupToolbar();
   
       const variantNames = ['Solar Orbit', 'Classic Matrix', 'Cyber Diamond', 'Hyper Nova'];
       const pName = NEON_PALETTES[neonPaletteIdx].name;
       app.toast('🕹️ Lv.' + level + ' • ' + variantNames[structureVariant] + ' (' + pName + ')');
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
       // 2 sisi biasa + 1 sisi pemantul aktif (slingshot face)
       walls.push({ x1: x1, y1: y1, x2: x2, y2: y2, colorKey: 'wall', bounce: 0.72, isGate: false });
       walls.push({ x1: x2, y1: y2, x2: x3, y2: y3, colorKey: 'wall', bounce: 0.72, isGate: false });
       walls.push({
         x1: activeFace[0],
         y1: activeFace[1],
         x2: activeFace[2],
         y2: activeFace[3],
         colorKey: 'cyan',
         bounce: 1.38,
         isGate: false,
         isSlingshotIdx: slingshots.length - 1
       });
     }
   
     function addCenterMultiplierRing(cx, cy, r) {
       const dotColors = ['#ef4444', '#facc15', '#22c55e', '#22d3ee', '#3b82f6', '#d946ef'];
       const dots = [];
       for (let i = 0; i < 6; i++) {
         const ang = -Math.PI / 2 + (i / 6) * Math.PI * 2;
         dots.push({
           x: cx + Math.cos(ang) * r,
           y: cy + Math.sin(ang) * r,
           color: dotColors[i],
           lit: false
         });
       }
       centerRing = { cx: cx, cy: cy, r: r * 0.52, dots: dots };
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
       const p = Math.max(0.62, Math.min(1, powerRatio));
       ball.vy = -(plunger.maxPower * p + Math.random() * 45);
       ball.vx = -(15 + Math.random() * 20);
       spawnParticles(ball.x, ball.y + ball.r, '#22d3ee', 14);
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
     // EVENT BOLA JATUH -> JAWAB SOAL SKD (EXTRA BALL / RESET)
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
     // FISIKA PINBALL SUB-STEPPED (PRESISI & ANTI TEMBUS)
     // =========================================================
     function updateFlipper(fl, isActive, dt) {
       const target = isActive ? fl.activeAngle : fl.restAngle;
       const speed = isActive ? 22 : 14;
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
   
         // Pisahkan bola dari dinding/flipper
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
   
         // Kecepatan tangensial permukaan flipper di titik kontak
         const rx = cp.x - fl.px;
         const ry = cp.y - fl.py;
         const surfVx = -fl.omega * ry;
         const surfVy = fl.omega * rx;
   
         const rvx = ball.vx - surfVx;
         const rvy = ball.vy - surfVy;
         const vn = rvx * nx + rvy * ny;
   
         if (vn < 0) {
           const bounce = Math.abs(fl.omega) > 1 ? 0.85 : 0.45;
           const impulse = -(1 + bounce) * vn;
           ball.vx += impulse * nx;
           ball.vy += impulse * ny;
   
           // Tendangan ekstra ke atas saat flipper aktif mengayun naik
           if (Math.abs(fl.omega) > 2) {
             ball.vy -= 140;
             spawnParticles(cp.x, cp.y, '#22c55e', 6);
           }
         }
       }
     }
   
     function stepPhysics(subDt) {
       const pal = NEON_PALETTES[neonPaletteIdx];
   
       // Update Flipper
       updateFlipper(leftFlipper, controls.left, subDt);
       updateFlipper(rightFlipper, controls.right, subDt);
   
       // Bola menunggu di peluncur kanan
       if (ball.inLane && Math.abs(ball.vy) < 5 && ball.y >= height - 45) {
         if (plunger.charging) {
           plunger.power = Math.min(1, plunger.power + subDt * 1.45);
         }
         ball.y = height - 42 + plunger.power * 16;
         ball.x = laneWallX + (width - 4 - laneWallX) / 2;
         return;
       }
   
       // Gravitasi & Integrasi posisi
       ball.vy += GRAVITY * subDt;
       ball.x += ball.vx * subDt;
       ball.y += ball.vy * subDt;
   
       // Deteksi keluar dari jalur peluncur ke arena utama
       if (ball.inLane && ball.x < laneWallX - ball.r - 2) {
         ball.inLane = false;
       }
   
       // 1. Tabrakan dengan Semua Dinding & Slingshot
       for (let i = 0; i < walls.length; i++) {
         const w = walls[i];
         if (w.isGate && ball.inLane) continue; // Satu arah: bola boleh lewat keluar dari lane
   
         const res = collideBallWithSegment(w.x1, w.y1, w.x2, w.y2, 2.2, w.bounce, 0, 0);
         if (res.hit && typeof w.isSlingshotIdx === 'number') {
           const sl = slingshots[w.isSlingshotIdx];
           sl.flash = 1;
           // Kick slingshot tajam
           ball.vx += res.nx * 240;
           ball.vy += res.ny * 240 - 80;
           addScore(150, res.cx, res.cy, pal.cyan);
           spawnParticles(res.cx, res.cy, pal.cyan, 10);
         }
       }
   
       // 2. Tabrakan dengan Drop Targets Samping
       for (let i = 0; i < dropTargets.length; i++) {
         const dtgt = dropTargets[i];
         const res = collideBallWithSegment(dtgt.x1, dtgt.y1, dtgt.x2, dtgt.y2, 4, 0.92, 0, 0);
         if (res.hit) {
           dtgt.hit = true;
           dtgt.flash = 1;
           addScore(220, res.cx, res.cy, dtgt.color);
           spawnParticles(res.cx, res.cy, dtgt.color, 10);
   
           // Jika semua 4 target samping menyala -> Bonus + Multiplier!
           const allHit = dropTargets.every(function (d) {
             return d.hit;
           });
           if (allHit) {
             multiplier = Math.min(10, multiplier + 1);
             addScore(600, playW / 2, height * 0.45, pal.gold);
             screenFlash = 0.6;
             app.toast('⚡ TARGET CLEAR! Pengali Skor ' + multiplier + 'x!');
             dropTargets.forEach(function (d) {
               d.hit = false;
             });
           }
         }
       }
   
       // 3. Tabrakan dengan Bumper Neon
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
   
       // 4. Tabrakan dengan Flipper Kiri & Kanan
       collideBallWithFlipper(leftFlipper);
       collideBallWithFlipper(rightFlipper);
   
       // 5. Deteksi Lewat Rollover Atas & Samping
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
           }
         }
       }
   
       // 6. Deteksi Lampu 6 Warna di Cincin Tengah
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
   
       // Batasi kecepatan maksimal & gesekan udara tipis
       const curSpd = Math.hypot(ball.vx, ball.vy);
       if (curSpd > MAX_SPEED) {
         const ratio = MAX_SPEED / curSpd;
         ball.vx *= ratio;
         ball.vy *= ratio;
       }
       ball.vx *= 0.9994;
       ball.vy *= 0.9994;
   
       // Batas pengaman tepi kiri & atas agar bola mustahil keluar kanvas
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
   
       // Simpan jejak ekor neon bola
       ball.trail.push({ x: ball.x, y: ball.y });
       if (ball.trail.length > 10) ball.trail.shift();
   
       // Anti-macet otomatis jika bola berhenti di arena utama
       if (!ball.inLane) {
         const spd = Math.hypot(ball.vx, ball.vy);
         if (spd < 16) {
           stuckTimer += dt;
           if (stuckTimer > 1.4) {
             ball.vy = -260;
             ball.vx = (Math.random() - 0.5) * 180;
             stuckTimer = 0;
           }
         } else {
           stuckTimer = 0;
         }
       }
   
       // Decay flash animasi bumper, slingshot & target
       bumpers.forEach(function (b) {
         if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 5);
       });
       slingshots.forEach(function (sl) {
         if (sl.flash > 0) sl.flash = Math.max(0, sl.flash - dt * 6);
       });
       dropTargets.forEach(function (d) {
         if (d.flash > 0) d.flash = Math.max(0, d.flash - dt * 5);
       });
   
       // Update partikel
       for (let i = particles.length - 1; i >= 0; i--) {
         const pt = particles[i];
         pt.x += pt.vx * dt;
         pt.y += pt.vy * dt;
         pt.life -= dt;
         if (pt.life <= 0) particles.splice(i, 1);
       }
   
       // Update skor melayang
       for (let i = floatingTexts.length - 1; i >= 0; i--) {
         const ft = floatingTexts[i];
         ft.y += ft.vy * dt;
         ft.life -= dt;
         if (ft.life <= 0) floatingTexts.splice(i, 1);
       }
   
       // Cek apakah bola jatuh ke lubang drain bawah
       if (!ball.inLane && ball.y > height + ball.r + 8) {
         handleBallDrain();
       }
     }
   
     // =========================================================
     // RENDER VISUAL NEON VECTOR PINBALL (GAYA VECTOR PINBALL)
     // =========================================================
     function draw() {
       const pal = NEON_PALETTES[neonPaletteIdx];
   
       // 1. Latar Hitam Pekat agar garis vektor neon menyala tajam
       ctx.fillStyle = '#020308';
       ctx.fillRect(0, 0, width, height);
   
       if (screenFlash > 0) {
         ctx.fillStyle = 'rgba(56, 189, 248, ' + screenFlash * 0.14 + ')';
         ctx.fillRect(0, 0, width, height);
       }
   
       // Header Skor Kuning Monospace & Badge Pengali (persis referensi)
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
   
       // 2. Dekorasi Cincin Orbit Vektor Konsentris (jika ada)
       orbitRings.forEach(function (ring) {
         ctx.save();
         ctx.strokeStyle = ring.color;
         ctx.globalAlpha = 0.42;
         ctx.lineWidth = 1.4;
         ctx.beginPath();
         ctx.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2);
         ctx.stroke();
         ctx.restore();
       });
   
       // 3. Cincin Pengali Tengah + 6 Lampu Warna
       if (centerRing) {
         ctx.save();
         ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
         ctx.lineWidth = 1.6;
         ctx.beginPath();
         ctx.arc(centerRing.cx, centerRing.cy, centerRing.r, 0, Math.PI * 2);
         ctx.stroke();
   
         centerRing.dots.forEach(function (dot) {
           ctx.beginPath();
           ctx.arc(dot.x, dot.y, 5.5, 0, Math.PI * 2);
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
   
       // 4. Gambar Semua Garis Dinding Vektor Neon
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
   
       // 5. Slingshot Segitiga Flash Glow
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
   
       // 6. Drop Targets Samping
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
   
       // 7. Rollovers Atas (O|O|O|O) & Samping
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
   
       // 8. Bumper Neon Berlingkar Ganda
       bumpers.forEach(function (bm) {
         const col = pal[bm.colorKey] || pal.bumper1;
         const drawR = bm.r + bm.flash * 3.5;
   
         ctx.save();
         ctx.shadowColor = col;
         ctx.shadowBlur = 14 + bm.flash * 12;
   
         // Lingkaran luar
         ctx.fillStyle = col;
         ctx.globalAlpha = 0.28 + bm.flash * 0.45;
         ctx.beginPath();
         ctx.arc(bm.x, bm.y, drawR, 0, Math.PI * 2);
         ctx.fill();
   
         ctx.globalAlpha = 1;
         ctx.strokeStyle = col;
         ctx.lineWidth = 2.4;
         ctx.stroke();
   
         // Inti lingkaran dalam menyala
         ctx.fillStyle = bm.flash > 0.2 ? '#ffffff' : col;
         ctx.beginPath();
         ctx.arc(bm.x, bm.y, drawR * 0.48, 0, Math.PI * 2);
         ctx.fill();
         ctx.restore();
       });
   
       // 9. Pegas Peluncur (Plunger Spring) di Jalur Kanan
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
   
       // Teks panduan peluncur jika bola diam di lane
       if (ball.inLane && Math.abs(ball.vy) < 5) {
         ctx.fillStyle = pal.gold;
         ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
         ctx.textAlign = 'center';
         const blink = 0.55 + Math.sin(pulseTime * 7) * 0.45;
         ctx.globalAlpha = blink;
         ctx.fillText('▲ TAHAN / TAP LUNCUR', playW / 2, height - 14);
       }
       ctx.restore();
   
       // 10. Flipper Kiri & Kanan (Neon Hijau Tajam)
       drawFlipper(leftFlipper, pal.flipper);
       drawFlipper(rightFlipper, pal.flipper);
   
       // 11. Ekor Cahaya & Bola Pinball
       for (let i = 0; i < ball.trail.length; i++) {
         const tr = ball.trail[i];
         const alpha = (i / ball.trail.length) * 0.35;
         ctx.fillStyle = pal.cyan;
         ctx.globalAlpha = alpha;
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
   
       // 12. Partikel Percikan Neon
       for (let i = 0; i < particles.length; i++) {
         const pt = particles[i];
         ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
         ctx.fillStyle = pt.color;
         ctx.beginPath();
         ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
         ctx.fill();
       }
       ctx.globalAlpha = 1;
   
       // 13. Skor Melayang (+250, +500, dst)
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
       ctx.lineWidth = fl.r * 1.85;
       ctx.lineCap = 'round';
       ctx.beginPath();
       ctx.moveTo(fl.px, fl.py);
       ctx.lineTo(tipX, tipY);
       ctx.stroke();
   
       // Garis inti terang di dalam flipper
       ctx.strokeStyle = '#ffffff';
       ctx.lineWidth = 2;
       ctx.beginPath();
       ctx.moveTo(fl.px, fl.py);
       ctx.lineTo(tipX, tipY);
       ctx.stroke();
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
     // INPUT KEYBOARD, SENTUH LANGSUNG CANVAS & TOMBOL BAWAH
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
   
       // Tap di jalur peluncur kanan -> isi & luncurkan bola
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
       btnLaunch.style.padding = '0 14px';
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
           // Jika bola sudah di arena, tombol ini berfungsi sebagai Nudge ringan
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
   
     // =========================================================
     // TOOLBAR RUBAH STRUKTUR, WARNA TEMA NEON & NAIK LEVEL (SOAL SKD)
     // =========================================================
     function setupToolbar() {
       app.setToolbar([
         {
           label: '🎨 Tema & Struktur Random (Soal)',
           className: 'ai-req',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '🎨 RUBAH STRUKTUR ARENA & WARNA NEON RANDOM',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               app.cycleTheme(true);
               neonPaletteIdx = (neonPaletteIdx + 1) % NEON_PALETTES.length;
               let nextVar = structureVariant;
               while (nextVar === structureVariant) {
                 nextVar = Math.floor(Math.random() * 4);
               }
               buildTable(level, nextVar);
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
               reason: '⏭ NAIK KE LEVEL ' + (level + 1) + ' (BONUS SKOR LEBIH TINGGI)',
               level: level + 1
             });
             if (isDestroyed) return;
             if (ok) {
               app.cycleTheme(true);
               neonPaletteIdx = (neonPaletteIdx + 1) % NEON_PALETTES.length;
               multiplier = Math.min(10, multiplier + 1);
               buildTable(level + 1);
             } else {
               app.toast('Jawab benar dulu untuk naik level!');
             }
           }
         }
       ]);
     }
   
     // =========================================================
     // LIFECYCLE
     // =========================================================
     function start() {
       const setup = app.useCanvasMode();
       canvas = setup.canvas;
       ctx = setup.ctx;
       width = setup.width;
       height = setup.height;
   
       score = 0;
       multiplier = 1;
       neonPaletteIdx = 0;
   
       setupTouchControls();
       buildTable(1, 0);
   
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
   
     return { start: start, pause: pause, resume: resume, destroy: destroy };
   };