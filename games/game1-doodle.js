/* =========================================================
   GAME 1: SKD SKY JUMP (DOODLE JUMP STYLE — UNLIMITED)
   - Jatuh? Jawab soal SKD 2026 untuk lanjut tanpa reset skor
   - Salah jawab? Skor reset ke 0, skor tertinggi tetap tersimpan
   - Semakin tinggi semakin sulit & tema otomatis berubah dinamis
   ========================================================= */

   window.GameModules = window.GameModules || {};

   window.GameModules.doodle = function (app) {
     let canvas, ctx, width, height;
     let rafId = null;
     let lastTime = 0;
     let isPaused = false;
     let isHandlingFall = false;
     let isDestroyed = false;
   
     // Fisika & Kesulitan
     const GRAVITY = 1280;
     const JUMP_VY = -565;
     const SPRING_VY = -920;
     const MOVE_SPEED = 320;
     const POINTS_PER_LEVEL = 500;
   
     // State Game
     let score = 0;
     let level = 1;
     let highestClimb = 0;
     let platforms = [];
     let particles = [];
     let stars = [];
     let cameraShake = 0;
   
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
       jetpackTimer: 0
     };
   
     // Input State
     const keys = { left: false, right: false };
     let pointerTargetX = null;
   
     // =========================================================
     // INISIALISASI BINTANG LATAR & PLATFORM AWAL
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
   
     function createPlatform(y, forceSafe = false) {
       // Lebar platform mengecil perlahan seiring naik level (tetap adil)
       const platW = Math.max(46, 78 - (level - 1) * 3.2);
       const platH = 13;
       const x = Math.random() * (width - platW - 16) + 8;
   
       let type = 'normal';
       let hasSpring = false;
   
       if (!forceSafe) {
         const roll = Math.random();
         const moveChance = Math.min(0.45, 0.1 + (level - 1) * 0.06);
         const fragileChance = Math.min(0.28, 0.05 + (level - 1) * 0.04);
   
         if (roll < moveChance) {
           type = 'moving';
         } else if (roll < moveChance + fragileChance) {
           type = 'fragile';
         }
   
         // Peluang pegas (spring) hanya di platform non-fragile
         if (type !== 'fragile' && Math.random() < 0.14) {
           hasSpring = true;
         }
       }
   
       const baseSpeed = 55 + Math.min(130, (level - 1) * 18);
   
       return {
         x,
         y,
         w: platW,
         h: platH,
         type,
         vx: type === 'moving' ? (Math.random() < 0.5 ? baseSpeed : -baseSpeed) : 0,
         hasSpring,
         broken: false,
         springPop: 0
       };
     }
   
     function resetWorld(keepProgress = false) {
       if (!keepProgress) {
         score = 0;
         level = 1;
         highestClimb = 0;
         app.updateHUD({ level: 1, score: 0 });
       }
   
       platforms = [];
       particles = [];
       pointerTargetX = null;
       keys.left = false;
       keys.right = false;
   
       // Platform pijakan dasar yang lebar & aman
       const baseY = height - 48;
       platforms.push({
         x: width / 2 - 55,
         y: baseY,
         w: 110,
         h: 14,
         type: 'normal',
         vx: 0,
         hasSpring: false,
         broken: false,
         springPop: 0
       });
   
       // Generate platform sampai ke atas layar
       let curY = baseY - 58;
       while (curY > -40) {
         platforms.push(createPlatform(curY, curY > height - 180));
         curY -= getPlatformGap();
       }
   
       player.x = width / 2 - player.w / 2;
       player.y = baseY - player.h - 4;
       player.vx = 0;
       player.vy = JUMP_VY;
       player.squash = 1;
       player.jetpackTimer = 0;
     }
   
     function getPlatformGap() {
       // Jarak vertikal makin renggang di level tinggi, tetap di bawah batas lompat (122px)
       const minGap = Math.min(72, 46 + (level - 1) * 3.5);
       const maxGap = Math.min(102, 68 + (level - 1) * 4.5);
       return minGap + Math.random() * (maxGap - minGap);
     }
   
     // =========================================================
     // PARTIKEL EFEK VISUAL
     // =========================================================
     function spawnParticles(x, y, color, count = 8) {
       for (let i = 0; i < count; i++) {
         const angle = Math.random() * Math.PI * 2;
         const spd = 40 + Math.random() * 140;
         particles.push({
           x,
           y,
           vx: Math.cos(angle) * spd,
           vy: Math.sin(angle) * spd,
           r: Math.random() * 3 + 1.5,
           life: 0.35 + Math.random() * 0.25,
           maxLife: 0.6,
           color
         });
       }
     }
   
     // =========================================================
     // MEKANIK JATUH -> JAWAB SOAL UNTUK LANJUT / RESET SKOR
     // =========================================================
     async function handlePlayerFall() {
       if (isHandlingFall || isDestroyed) return;
       isHandlingFall = true;
   
       const ok = await app.askQuiz({
         reason: '🚀 KAMU JATUH! Jawab Benar = Lanjut Skor • Salah = Reset Skor',
         level
       });
   
       if (isDestroyed) return;
   
       if (ok) {
         // Selamat! Lanjut skor dengan penyelamatan roket + pijakan aman
         const rescueY = height - 85;
         // Bersihkan platform rusak & tambahkan pijakan penyelamat di bawah pemain
         platforms.push({
           x: Math.max(10, Math.min(width - 110, width / 2 - 50)),
           y: rescueY,
           w: 100,
           h: 14,
           type: 'normal',
           vx: 0,
           hasSpring: false,
           broken: false,
           springPop: 0
         });
   
         player.x = width / 2 - player.w / 2;
         player.y = rescueY - player.h - 6;
         player.vx = 0;
         player.vy = SPRING_VY * 0.92;
         player.jetpackTimer = 0.75;
         spawnParticles(player.x + player.w / 2, player.y + player.h, '#38bdf8', 20);
         app.toast('✅ Jawaban Benar! Lanjut kejar skor tertinggi!');
       } else {
         // Salah -> Reset skor ke 0, simpan Best tetap utuh
         app.saveBest('doodle', score);
         resetWorld(false);
         app.toast('❌ Jawaban Salah! Skor reset ke 0 (Best tersimpan)');
       }
   
       isHandlingFall = false;
     }
   
     // =========================================================
     // UPDATE FISIKA & LOGIKA GAME
     // =========================================================
     function update(dt) {
       const palette = app.getThemePalette();
   
       // Kontrol horizontal (Keyboard / Touch Button / Pointer Drag)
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
   
       // Wrap-around tepi kiri <-> kanan layar
       if (player.x + player.w < 0) player.x = width;
       if (player.x > width) player.x = -player.w;
   
       // Jetpack boost timer
       if (player.jetpackTimer > 0) {
         player.jetpackTimer -= dt;
         player.vy = Math.min(player.vy, -620);
         if (Math.random() < 0.7) {
           spawnParticles(player.x + player.w / 2, player.y + player.h, palette.warning, 2);
         }
       } else {
         player.vy += GRAVITY * dt;
       }
   
       const prevBottom = player.y + player.h;
       player.y += player.vy * dt;
       const currBottom = player.y + player.h;
   
       // Kembalikan efek squash & stretch ke normal
       player.squash += (1 - player.squash) * Math.min(1, dt * 12);
   
       // Update gerakan platform
       for (const p of platforms) {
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
   
       // Deteksi pendaratan pada platform (hanya saat jatuh ke bawah)
       if (player.vy > 0) {
         for (const p of platforms) {
           if (p.broken) continue;
           const withinX = player.x + player.w - 6 > p.x && player.x + 6 < p.x + p.w;
           const crossedTop = prevBottom <= p.y + 8 && currBottom >= p.y;
   
           if (withinX && crossedTop) {
             player.y = p.y - player.h;
             player.squash = 0.72;
   
             if (p.hasSpring) {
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
   
       // Scroll kamera ke atas saat pemain melewati 42% tinggi layar
       const scrollThreshold = height * 0.42;
       if (player.y < scrollThreshold) {
         const dy = scrollThreshold - player.y;
         player.y = scrollThreshold;
   
         // Geser platform & bintang
         for (const p of platforms) p.y += dy;
         for (const s of stars) {
           s.y += dy * s.speed;
           if (s.y > height) {
             s.y = -4;
             s.x = Math.random() * width;
           }
         }
   
         // Hitung kenaikan skor
         highestClimb += dy;
         const climbPoints = Math.floor(highestClimb / 4.5);
         if (climbPoints > score) {
           score = climbPoints;
         }
   
         // Cek kenaikan level & pergantian tema otomatis
         const newLevel = Math.floor(score / POINTS_PER_LEVEL) + 1;
         if (newLevel > level) {
           level = newLevel;
           const nextTheme = app.cycleTheme(false);
           app.toast(`🚀 Level ${level}! Tema: ${nextTheme.name}`);
           spawnParticles(width / 2, height * 0.25, nextTheme.accent, 22);
         }
   
         app.updateHUD({ level, score });
       }
   
       // Hapus platform yang keluar dari bawah & generate platform baru di atas
       platforms = platforms.filter((p) => p.y < height + 30 && !p.broken);
   
       let highestPlatY = height;
       for (const p of platforms) {
         if (p.y < highestPlatY) highestPlatY = p.y;
       }
   
       while (highestPlatY > -30) {
         const gap = getPlatformGap();
         const nextY = highestPlatY - gap;
         // Pastikan tidak ada 2 fragile berturut-turut agar selalu bisa dilompati
         const topPlat = platforms.find((p) => Math.abs(p.y - highestPlatY) < 2);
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
   
       // Cek apakah pemain jatuh ke bawah jurang
       if (player.y > height + 26) {
         handlePlayerFall();
       }
     }
   
     // =========================================================
     // RENDER VISUAL CANVAS
     // =========================================================
     function draw() {
       const pal = app.getThemePalette();
   
       ctx.save();
       if (cameraShake > 0) {
         ctx.translate((Math.random() - 0.5) * cameraShake, (Math.random() - 0.5) * cameraShake);
       }
   
       // Latar gradien mengikuti tema level
       const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
       bgGrad.addColorStop(0, pal.bg);
       bgGrad.addColorStop(1, pal.bg2);
       ctx.fillStyle = bgGrad;
       ctx.fillRect(0, 0, width, height);
   
       // Grid halus futuristik di latar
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
       for (const s of stars) {
         ctx.fillStyle = `rgba(255,255,255,${s.alpha})`;
         ctx.beginPath();
         ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
         ctx.fill();
       }
   
       // Watermark Level di latar
       ctx.fillStyle = 'rgba(255,255,255,0.05)';
       ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
       ctx.textAlign = 'center';
       ctx.fillText(`LV ${level}`, width / 2, height * 0.52);
   
       // Gambar Platform
       for (const p of platforms) {
         if (p.broken) continue;
   
         let fill = pal.accent;
         let stroke = 'rgba(255,255,255,0.35)';
         if (p.type === 'moving') {
           fill = pal.accent2;
         } else if (p.type === 'fragile') {
           fill = pal.danger;
         }
   
         // Glow tipis
         ctx.shadowColor = fill;
         ctx.shadowBlur = 8;
         ctx.fillStyle = fill;
         roundRect(ctx, p.x, p.y, p.w, p.h, 6);
         ctx.fill();
         ctx.shadowBlur = 0;
   
         ctx.strokeStyle = stroke;
         ctx.lineWidth = 1.2;
         ctx.stroke();
   
         // Garis retak untuk platform rapuh
         if (p.type === 'fragile') {
           ctx.strokeStyle = '#fff';
           ctx.lineWidth = 1.5;
           ctx.beginPath();
           ctx.moveTo(p.x + p.w * 0.35, p.y + 2);
           ctx.lineTo(p.x + p.w * 0.5, p.y + p.h * 0.6);
           ctx.lineTo(p.x + p.w * 0.62, p.y + p.h - 2);
           ctx.stroke();
         }
   
         // Panah penanda untuk platform bergerak
         if (p.type === 'moving') {
           ctx.fillStyle = 'rgba(255,255,255,0.85)';
           ctx.font = '700 9px sans-serif';
           ctx.textAlign = 'center';
           ctx.fillText('◄ ►', p.x + p.w / 2, p.y + 10);
         }
   
         // Gambar Pegas (Spring) di atas platform
         if (p.hasSpring) {
           const sx = p.x + p.w / 2 - 9;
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
         }
       }
   
       // Partikel
       for (const pt of particles) {
         ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
         ctx.fillStyle = pt.color;
         ctx.beginPath();
         ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
         ctx.fill();
       }
       ctx.globalAlpha = 1;
   
       // Gambar Karakter (Astronot / Mascot SKD Jump)
       drawPlayer(pal);
   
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
   
       // Api roket di bawah jika sedang jetpack boost
       if (player.jetpackTimer > 0) {
         ctx.fillStyle = pal.warning;
         ctx.beginPath();
         ctx.moveTo(-8, player.h / 2 - 2);
         ctx.lineTo(8, player.h / 2 - 2);
         ctx.lineTo(0, player.h / 2 + 16 + Math.random() * 8);
         ctx.closePath();
         ctx.fill();
       }
   
       // Badan karakter
       ctx.fillStyle = pal.highlight;
       ctx.shadowColor = pal.accent;
       ctx.shadowBlur = 12;
       roundRect(ctx, -player.w / 2, -player.h / 2, player.w, player.h - 4, 12);
       ctx.fill();
       ctx.shadowBlur = 0;
   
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
       context.beginPath();
       context.moveTo(x + r, y);
       context.lineTo(x + w - r, y);
       context.quadraticCurveTo(x + w, y, x + w, y + r);
       context.lineTo(x + w, y + h - r);
       context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
       context.lineTo(x + r, y + h);
       context.quadraticCurveTo(x, y + h, x, y + h - r);
       context.lineTo(x, y + r);
       context.quadraticCurveTo(x, y, x + r, y);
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
       if (!canvas) return;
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
   
       const bindHold = (btn, dir) => {
         const startHold = (e) => {
           e.preventDefault();
           keys[dir] = true;
           btn.classList.add('pressed');
         };
         const endHold = (e) => {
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
           label: '🚀 Super Jetpack (Soal)',
           className: 'ai-req',
           onClick: async () => {
             const ok = await app.askQuiz({
               reason: '🚀 AKTIFKAN SUPER JETPACK (+100 Skor)',
               level
             });
             if (isDestroyed) return;
             if (ok) {
               player.jetpackTimer = 1.6;
               score += 100;
               app.updateHUD({ level, score });
               app.toast('🔥 Super Jetpack Aktif! Meluncur!');
             } else {
               app.toast('Jawaban belum tepat, coba lagi nanti!');
             }
           }
         },
         {
           label: '🎨 Ganti Tema',
           className: 'primary-tool',
           onClick: () => {
             const t = app.cycleTheme(true);
             app.toast(`Tema: ${t.name}`);
           }
         }
       ]);
     }
   
     // =========================================================
     // LIFECYCLE INTERFACE UNTUK APP.JS
     // =========================================================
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
       isDestroyed = false;
       rafId = requestAnimationFrame(loop);
   
       app.toast('Geser layar / tekan panah untuk melompat!');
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
       if (rafId) cancelAnimationFrame(rafId);
       window.removeEventListener('keydown', onKeyDown);
       window.removeEventListener('keyup', onKeyUp);
       window.removeEventListener('pointerup', onPointerEnd);
       if (canvas) {
         canvas.removeEventListener('pointerdown', onPointerMove);
         canvas.removeEventListener('pointermove', onPointerMove);
       }
     }
   
     return { start, pause, resume, destroy };
   };