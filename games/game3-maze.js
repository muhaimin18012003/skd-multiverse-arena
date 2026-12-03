/* =========================================================
   GAME 3: LABIRIN ANOMALI (SHAPED MAZE UNLIMITED)
   FIXED:
   - Tambah tombol Hapus Anomali (Soal) untuk memusnahkan Anomali
   - Auto-Fit & dukungan onResize agar 100% pas di layar HP
   - Bentuk unlimited: Bunga, Kucing, Kupu-Kupu, Beruang,
     Lingkaran, Kotak, Bintang, Hati (dengan pulau tengah)
   ========================================================= */

   window.GameModules = window.GameModules || {};

   window.GameModules.maze = function (app) {
     let canvas, ctx, width, height;
     let rafId = null;
     let lastTime = 0;
     let isPaused = false;
     let isDestroyed = false;
     let isBusyEvent = false;
   
     // State Level & Skor
     let level = 1;
     let score = 0;
     let shapeIndex = 0;
     let pulseTime = 0;
   
     // Geometri & Grid Maze
     let gridSize = 13;
     let cellSize = 20;
     let offsetX = 0;
     let offsetY = 0;
     let grid = [];
     let startCell = { r: 0, c: 0 };
     let exitCell = { r: 0, c: 0 };
     let visitedTrail = new Set();
   
     // Pemain (Gerak Halus + Input Buffer ala Pac-Man)
     const player = {
       r: 0,
       c: 0,
       x: 0,
       y: 0,
       targetR: 0,
       targetC: 0,
       dir: null,
       nextDir: null,
       moving: false,
       speed: 4.8
     };
   
     // Daftar Anomali Pemburu
     let anomalies = [];
     let anomalySpawns = []; // { id, r, c, color, hunter }
     let particles = [];
   
     // Swipe Touch Tracking
     let swipeStart = null;
   
     // =========================================================
     // DAFTAR BENTUK LABIRIN UNLIMITED (BUNGA, HEWAN, GEOMETRI)
     // =========================================================
     const SHAPES = [
       {
         name: 'Bunga Mekar',
         icon: '🌸',
         hasIsland: true,
         mask: function (nx, ny) {
           const dist = Math.hypot(nx, ny);
           const ang = Math.atan2(ny, nx);
           const outer = 0.78 + 0.2 * Math.cos(6 * ang);
           return dist <= outer && dist >= 0.28;
         }
       },
       {
         name: 'Hewan Kucing',
         icon: '🐱',
         hasIsland: true,
         mask: function (nx, ny) {
           const head = Math.hypot(nx, ny - 0.14) <= 0.76;
           const leftEar = ny < -0.15 && nx < -0.1 && nx > -0.78 && ny > -0.96 + Math.abs(nx + 0.45) * 1.45;
           const rightEar = ny < -0.15 && nx > 0.1 && nx < 0.78 && ny > -0.96 + Math.abs(nx - 0.45) * 1.45;
           const island = Math.hypot(nx, ny - 0.16) < 0.22;
           return (head || leftEar || rightEar) && !island;
         }
       },
       {
         name: 'Lingkaran Cincin',
         icon: '🌀',
         hasIsland: true,
         mask: function (nx, ny) {
           const dist = Math.hypot(nx, ny);
           return dist <= 0.96 && dist >= 0.3;
         }
       },
       {
         name: 'Hewan Kupu-Kupu',
         icon: '🦋',
         hasIsland: false,
         mask: function (nx, ny) {
           const body = Math.abs(nx) <= 0.22 && Math.abs(ny) <= 0.74;
           const upperL = Math.hypot(nx + 0.52, ny + 0.34) <= 0.48;
           const upperR = Math.hypot(nx - 0.52, ny + 0.34) <= 0.48;
           const lowerL = Math.hypot(nx + 0.44, ny - 0.38) <= 0.4;
           const lowerR = Math.hypot(nx - 0.44, ny - 0.38) <= 0.4;
           return body || upperL || upperR || lowerL || lowerR;
         }
       },
       {
         name: 'Kotak Benteng',
         icon: '🏰',
         hasIsland: true,
         mask: function (nx, ny) {
           const inside = Math.abs(nx) <= 0.98 && Math.abs(ny) <= 0.98;
           const hole = Math.abs(nx) < 0.26 && Math.abs(ny) < 0.26;
           return inside && !hole;
         }
       },
       {
         name: 'Hewan Beruang',
         icon: '🐻',
         hasIsland: true,
         mask: function (nx, ny) {
           const face = Math.hypot(nx, ny - 0.12) <= 0.78;
           const earL = Math.hypot(nx + 0.56, ny + 0.54) <= 0.33;
           const earR = Math.hypot(nx - 0.56, ny + 0.54) <= 0.33;
           const island = Math.hypot(nx, ny - 0.14) < 0.23;
           return (face || earL || earR) && !island;
         }
       },
       {
         name: 'Bintang Kosmik',
         icon: '⭐',
         hasIsland: true,
         mask: function (nx, ny) {
           const dist = Math.hypot(nx, ny);
           const ang = Math.atan2(ny, nx) + Math.PI / 2;
           const outer = 0.68 + 0.28 * Math.cos(5 * ang);
           return dist <= outer && dist >= 0.24;
         }
       },
       {
         name: 'Hati Nusantara',
         icon: '❤️',
         hasIsland: false,
         mask: function (nx, ny) {
           const x = nx * 1.28;
           const y = -ny * 1.28 + 0.14;
           const a = x * x + y * y - 1;
           return a * a * a - x * x * y * y * y <= 0.08;
         }
       }
     ];
   
     const DIRS = {
       N: { dr: -1, dc: 0, opp: 'S' },
       E: { dr: 0, dc: 1, opp: 'W' },
       S: { dr: 1, dc: 0, opp: 'N' },
       W: { dr: 0, dc: -1, opp: 'E' }
     };
     const DIR_KEYS = ['N', 'E', 'S', 'W'];
   
     // =========================================================
     // METRIK LAYAR & AUTO-FIT (ANTI-OVERSIZE)
     // =========================================================
     function computeMazeMetrics() {
       const topHeaderH = 24;
       const padX = 12;
       const padBot = 10;
       const availW = Math.max(120, width - padX * 2);
       const availH = Math.max(120, height - topHeaderH - padBot);
   
       cellSize = Math.max(10, Math.floor(Math.min(availW, availH) / gridSize));
       offsetX = Math.floor((width - cellSize * gridSize) / 2);
       offsetY = Math.floor(topHeaderH + (availH - cellSize * gridSize) / 2);
     }
   
     function resyncEntityCoords() {
       player.moving = false;
       player.targetR = player.r;
       player.targetC = player.c;
       player.x = cellCenterX(player.c);
       player.y = cellCenterY(player.r);
   
       anomalies.forEach(function (an) {
         an.moving = false;
         an.targetR = an.r;
         an.targetC = an.c;
         an.x = cellCenterX(an.c);
         an.y = cellCenterY(an.r);
       });
     }
   
     function cellCenterX(c) {
       return offsetX + c * cellSize + cellSize / 2;
     }
   
     function cellCenterY(r) {
       return offsetY + r * cellSize + cellSize / 2;
     }
   
     // =========================================================
     // GENERATOR LABIRIN BERBENTUK UNLIMITED
     // =========================================================
     function generateMaze(targetLevel, forceShapeIdx) {
       level = targetLevel;
       if (typeof forceShapeIdx === 'number') {
         shapeIndex = ((forceShapeIdx % SHAPES.length) + SHAPES.length) % SHAPES.length;
       } else {
         shapeIndex = (level - 1) % SHAPES.length;
       }
   
       const shape = SHAPES[shapeIndex];
       gridSize = Math.min(21, 13 + Math.floor((level - 1) / 2) * 2);
       computeMazeMetrics();
   
       // 1. Inisialisasi grid & terapkan mask bentuk
       grid = [];
       for (let r = 0; r < gridSize; r++) {
         const row = [];
         for (let c = 0; c < gridSize; c++) {
           const nx = (c / (gridSize - 1)) * 2 - 1;
           const ny = (r / (gridSize - 1)) * 2 - 1;
           const active = shape.mask(nx, ny);
           row.push({
             r: r,
             c: c,
             active: active,
             walls: { N: true, E: true, S: true, W: true },
             visited: false,
             pellet: active
           });
         }
         grid.push(row);
       }
   
       // 2. Pastikan 1 komponen terhubung penuh
       keepLargestConnectedComponent();
   
       if (getAllActiveCells().length < 10) {
         for (let r = 0; r < gridSize; r++) {
           for (let c = 0; c < gridSize; c++) {
             grid[r][c].active = true;
             grid[r][c].pellet = true;
           }
         }
       }
   
       const allActive = getAllActiveCells();
       const seed = allActive[Math.floor(Math.random() * allActive.length)];
       carveMazeDFS(seed.r, seed.c);
       addMazeLoops(0.16);
   
       // 3. Tentukan Start & Exit terjauh
       startCell = pickStartCell(allActive);
       const distMap = computeBFSDistances(startCell.r, startCell.c);
   
       let farthest = startCell;
       let maxDist = -1;
       allActive.forEach(function (cell) {
         const d = distMap[cell.r + ',' + cell.c];
         if (typeof d === 'number' && d > maxDist) {
           maxDist = d;
           farthest = cell;
         }
       });
       exitCell = { r: farthest.r, c: farthest.c };
   
       grid[startCell.r][startCell.c].pellet = false;
       grid[exitCell.r][exitCell.c].pellet = false;
   
       // 4. Spawn Anomali (2 sampai 5 anomali sesuai level)
       const anomalyCount = Math.min(5, 2 + Math.floor(level / 2));
       const spawnCandidates = allActive.filter(function (cell) {
         const d = distMap[cell.r + ',' + cell.c] || 0;
         const notExit = !(cell.r === exitCell.r && cell.c === exitCell.c);
         return d >= Math.max(4, Math.floor(maxDist * 0.45)) && notExit;
       });
   
       const anomalyColors = ['#ef4444', '#f97316', '#d946ef', '#f43f5e', '#a855f7'];
       anomalySpawns = [];
       for (let i = 0; i < anomalyCount; i++) {
         let picked = exitCell;
         if (spawnCandidates.length > 0) {
           const idx = Math.floor(Math.random() * spawnCandidates.length);
           picked = spawnCandidates.splice(idx, 1)[0];
         }
         anomalySpawns.push({
           id: i + 1,
           r: picked.r,
           c: picked.c,
           hunter: i % 2 === 0,
           color: anomalyColors[i % anomalyColors.length]
         });
       }
   
       resetEntitiesToStart(false);
       app.updateHUD({ level: level, score: score });
       setupToolbar();
       app.toast(shape.icon + ' Lv.' + level + ': Labirin ' + shape.name + ' (' + anomalies.length + ' Anomali)');
     }
   
     function keepLargestConnectedComponent() {
       const seen = new Set();
       let bestComp = [];
   
       for (let r = 0; r < gridSize; r++) {
         for (let c = 0; c < gridSize; c++) {
           const key = r + ',' + c;
           if (!grid[r][c].active || seen.has(key)) continue;
   
           const comp = [];
           const queue = [[r, c]];
           seen.add(key);
   
           while (queue.length > 0) {
             const cur = queue.shift();
             comp.push(cur);
             DIR_KEYS.forEach(function (dk) {
               const nr = cur[0] + DIRS[dk].dr;
               const nc = cur[1] + DIRS[dk].dc;
               const nKey = nr + ',' + nc;
               if (
                 nr >= 0 &&
                 nr < gridSize &&
                 nc >= 0 &&
                 nc < gridSize &&
                 grid[nr][nc].active &&
                 !seen.has(nKey)
               ) {
                 seen.add(nKey);
                 queue.push([nr, nc]);
               }
             });
           }
   
           if (comp.length > bestComp.length) bestComp = comp;
         }
       }
   
       const keepSet = new Set(
         bestComp.map(function (pt) {
           return pt[0] + ',' + pt[1];
         })
       );
   
       for (let r = 0; r < gridSize; r++) {
         for (let c = 0; c < gridSize; c++) {
           if (!keepSet.has(r + ',' + c)) {
             grid[r][c].active = false;
             grid[r][c].pellet = false;
           }
         }
       }
     }
   
     function getAllActiveCells() {
       const list = [];
       for (let r = 0; r < gridSize; r++) {
         for (let c = 0; c < gridSize; c++) {
           if (grid[r][c].active) list.push(grid[r][c]);
         }
       }
       return list;
     }
   
     function carveMazeDFS(startR, startC) {
       const stack = [[startR, startC]];
       grid[startR][startC].visited = true;
   
       while (stack.length > 0) {
         const top = stack[stack.length - 1];
         const r = top[0];
         const c = top[1];
   
         const neighbors = [];
         DIR_KEYS.forEach(function (dk) {
           const nr = r + DIRS[dk].dr;
           const nc = c + DIRS[dk].dc;
           if (
             nr >= 0 &&
             nr < gridSize &&
             nc >= 0 &&
             nc < gridSize &&
             grid[nr][nc].active &&
             !grid[nr][nc].visited
           ) {
             neighbors.push({ dir: dk, r: nr, c: nc });
           }
         });
   
         if (neighbors.length > 0) {
           const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
           grid[r][c].walls[pick.dir] = false;
           grid[pick.r][pick.c].walls[DIRS[pick.dir].opp] = false;
           grid[pick.r][pick.c].visited = true;
           stack.push([pick.r, pick.c]);
         } else {
           stack.pop();
         }
       }
     }
   
     function addMazeLoops(chance) {
       for (let r = 0; r < gridSize; r++) {
         for (let c = 0; c < gridSize; c++) {
           const cell = grid[r][c];
           if (!cell.active) continue;
   
           let wallCount = 0;
           DIR_KEYS.forEach(function (dk) {
             if (cell.walls[dk]) wallCount++;
           });
   
           if (wallCount >= 3 && Math.random() < chance) {
             const closedNeighbors = [];
             DIR_KEYS.forEach(function (dk) {
               if (!cell.walls[dk]) return;
               const nr = r + DIRS[dk].dr;
               const nc = c + DIRS[dk].dc;
               if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && grid[nr][nc].active) {
                 closedNeighbors.push({ dir: dk, r: nr, c: nc });
               }
             });
             if (closedNeighbors.length > 0) {
               const pick = closedNeighbors[Math.floor(Math.random() * closedNeighbors.length)];
               cell.walls[pick.dir] = false;
               grid[pick.r][pick.c].walls[DIRS[pick.dir].opp] = false;
             }
           }
         }
       }
     }
   
     function pickStartCell(activeCells) {
       let best = activeCells[0];
       const midC = (gridSize - 1) / 2;
       activeCells.forEach(function (cell) {
         if (
           cell.r < best.r ||
           (cell.r === best.r && Math.abs(cell.c - midC) < Math.abs(best.c - midC))
         ) {
           best = cell;
         }
       });
       return { r: best.r, c: best.c };
     }
   
     function computeBFSDistances(sr, sc) {
       const dist = {};
       const queue = [[sr, sc]];
       dist[sr + ',' + sc] = 0;
   
       while (queue.length > 0) {
         const cur = queue.shift();
         const r = cur[0];
         const c = cur[1];
         const d = dist[r + ',' + c];
   
         DIR_KEYS.forEach(function (dk) {
           if (grid[r][c].walls[dk]) return;
           const nr = r + DIRS[dk].dr;
           const nc = c + DIRS[dk].dc;
           const key = nr + ',' + nc;
           if (
             nr >= 0 &&
             nr < gridSize &&
             nc >= 0 &&
             nc < gridSize &&
             grid[nr][nc].active &&
             dist[key] === undefined
           ) {
             dist[key] = d + 1;
             queue.push([nr, nc]);
           }
         });
       }
       return dist;
     }
   
     // =========================================================
     // RESET POSISI & FITUR HAPUS ANOMALI (VIA SOAL SKD)
     // =========================================================
     function resetEntitiesToStart(keepPellets) {
       player.r = startCell.r;
       player.c = startCell.c;
       player.targetR = startCell.r;
       player.targetC = startCell.c;
       player.x = cellCenterX(startCell.c);
       player.y = cellCenterY(startCell.r);
       player.dir = null;
       player.nextDir = null;
       player.moving = false;
       player.speed = 4.9 + Math.min(1.6, (level - 1) * 0.15);
   
       visitedTrail = new Set([startCell.r + ',' + startCell.c]);
   
       if (!keepPellets) {
         for (let r = 0; r < gridSize; r++) {
           for (let c = 0; c < gridSize; c++) {
             if (grid[r][c].active) {
               grid[r][c].pellet = !(
                 (r === startCell.r && c === startCell.c) ||
                 (r === exitCell.r && c === exitCell.c)
               );
             }
           }
         }
       }
   
       // Hanya memunculkan anomali yang belum dihapus di level ini
       anomalies = anomalySpawns.map(function (sp, idx) {
         return {
           id: sp.id,
           r: sp.r,
           c: sp.c,
           targetR: sp.r,
           targetC: sp.c,
           x: cellCenterX(sp.c),
           y: cellCenterY(sp.r),
           dir: null,
           moving: false,
           hunter: sp.hunter,
           speed: 2.7 + Math.min(1.9, (level - 1) * 0.22) + (idx % 2) * 0.25,
           color: sp.color,
           phase: Math.random() * Math.PI * 2
         };
       });
     }
   
     function eliminateNearestAnomaly() {
       if (anomalies.length === 0) {
         app.toast('Semua Anomali di level ini sudah musnah! Jalan aman!');
         return false;
       }
   
       // Cari Anomali terdekat dari pemain
       let nearestIdx = 0;
       let minDist = Infinity;
       for (let i = 0; i < anomalies.length; i++) {
         const d = Math.hypot(anomalies[i].x - player.x, anomalies[i].y - player.y);
         if (d < minDist) {
           minDist = d;
           nearestIdx = i;
         }
       }
   
       const target = anomalies[nearestIdx];
       spawnParticles(target.x, target.y, target.color, 26);
       spawnParticles(target.x, target.y, '#fde047', 14);
   
       // Hapus permanen dari daftar aktif & daftar spawn level ini
       anomalies.splice(nearestIdx, 1);
       anomalySpawns = anomalySpawns.filter(function (sp) {
         return sp.id !== target.id;
       });
   
       score += 100 * level;
       app.updateHUD({ level: level, score: score });
   
       if (anomalies.length === 0) {
         app.toast('💥 Semua Anomali Musnah! Bebas menuju pintu keluar ★!');
       } else {
         app.toast('💥 1 Anomali Dihapus! Sisa ' + anomalies.length + ' Anomali.');
       }
       return true;
     }
   
     // =========================================================
     // LOGIKA PERGERAKAN PEMAIN & AI ANOMALI PEMBURU
     // =========================================================
     function canMove(r, c, dirKey) {
       if (!dirKey || !grid[r] || !grid[r][c]) return false;
       if (grid[r][c].walls[dirKey]) return false;
       const nr = r + DIRS[dirKey].dr;
       const nc = c + DIRS[dirKey].dc;
       return nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && grid[nr][nc].active;
     }
   
     function updatePlayer(dt) {
       if (!player.moving) {
         if (player.nextDir && canMove(player.r, player.c, player.nextDir)) {
           player.dir = player.nextDir;
         }
         if (player.dir && canMove(player.r, player.c, player.dir)) {
           player.targetR = player.r + DIRS[player.dir].dr;
           player.targetC = player.c + DIRS[player.dir].dc;
           player.moving = true;
         }
       }
   
       if (player.moving) {
         const tx = cellCenterX(player.targetC);
         const ty = cellCenterY(player.targetR);
         const step = player.speed * cellSize * dt;
         const dx = tx - player.x;
         const dy = ty - player.y;
         const dist = Math.hypot(dx, dy);
   
         if (dist <= step) {
           player.x = tx;
           player.y = ty;
           player.r = player.targetR;
           player.c = player.targetC;
           player.moving = false;
           visitedTrail.add(player.r + ',' + player.c);
   
           if (grid[player.r][player.c].pellet) {
             grid[player.r][player.c].pellet = false;
             score += 10;
             app.updateHUD({ level: level, score: score });
           }
   
           if (player.r === exitCell.r && player.c === exitCell.c) {
             handleReachExit();
           }
         } else {
           player.x += (dx / dist) * step;
           player.y += (dy / dist) * step;
         }
       }
     }
   
     function findNextStepTowardsPlayer(fromR, fromC) {
       const distFromPlayer = computeBFSDistances(player.r, player.c);
       let bestDir = null;
       let bestDist = Infinity;
   
       DIR_KEYS.forEach(function (dk) {
         if (!canMove(fromR, fromC, dk)) return;
         const nr = fromR + DIRS[dk].dr;
         const nc = fromC + DIRS[dk].dc;
         const d = distFromPlayer[nr + ',' + nc];
         if (typeof d === 'number' && d < bestDist) {
           bestDist = d;
           bestDir = dk;
         }
       });
       return bestDir;
     }
   
     function updateAnomalies(dt) {
       const chaseChance = Math.min(0.85, 0.45 + level * 0.06);
   
       for (let i = 0; i < anomalies.length; i++) {
         const an = anomalies[i];
   
         if (!an.moving) {
           const validDirs = DIR_KEYS.filter(function (dk) {
             return canMove(an.r, an.c, dk);
           });
           if (validDirs.length === 0) continue;
   
           let chosenDir = null;
           if (an.hunter && Math.random() < chaseChance) {
             chosenDir = findNextStepTowardsPlayer(an.r, an.c);
           }
   
           if (!chosenDir) {
             const nonReverse = validDirs.filter(function (dk) {
               return !an.dir || dk !== DIRS[an.dir].opp;
             });
             const pool = nonReverse.length > 0 ? nonReverse : validDirs;
             chosenDir = pool[Math.floor(Math.random() * pool.length)];
           }
   
           an.dir = chosenDir;
           an.targetR = an.r + DIRS[chosenDir].dr;
           an.targetC = an.c + DIRS[chosenDir].dc;
           an.moving = true;
         }
   
         if (an.moving) {
           const tx = cellCenterX(an.targetC);
           const ty = cellCenterY(an.targetR);
           const step = an.speed * cellSize * dt;
           const dx = tx - an.x;
           const dy = ty - an.y;
           const dist = Math.hypot(dx, dy);
   
           if (dist <= step) {
             an.x = tx;
             an.y = ty;
             an.r = an.targetR;
             an.c = an.targetC;
             an.moving = false;
           } else {
             an.x += (dx / dist) * step;
             an.y += (dy / dist) * step;
           }
         }
   
         const hitDist = Math.hypot(an.x - player.x, an.y - player.y);
         if (hitDist < cellSize * 0.56) {
           handleCaughtByAnomaly();
           return;
         }
       }
     }
   
     // =========================================================
     // EVENT: DIMAKAN ANOMALI & MENCAPAI PINTU KELUAR
     // =========================================================
     async function handleCaughtByAnomaly() {
       if (isBusyEvent || isDestroyed) return;
       isBusyEvent = true;
   
       spawnParticles(player.x, player.y, '#ef4444', 22);
   
       const ok = await app.askQuiz({
         reason: '👾 DIMAKAN ANOMALI! Benar = Struktur Tetap • Salah = Struktur Acak Baru',
         level: level
       });
   
       if (isDestroyed) return;
   
       if (ok) {
         resetEntitiesToStart(true);
         app.toast('✅ Benar! Mulai dari awal, struktur labirin TETAP SAMA.');
       } else {
         generateMaze(level, shapeIndex);
         app.toast('❌ Salah! Mulai dari awal dengan struktur labirin BARU!');
       }
   
       isBusyEvent = false;
     }
   
     async function handleReachExit() {
       if (isBusyEvent || isDestroyed) return;
       isBusyEvent = true;
   
       score += 250 * level;
       app.updateHUD({ level: level, score: score });
       spawnParticles(player.x, player.y, '#22c55e', 28);
   
       const ok = await app.askQuiz({
         reason: '🏆 KELUAR LABIRIN! Jawab Soal untuk Naik ke Level ' + (level + 1),
         level: level + 1
       });
   
       if (isDestroyed) return;
   
       if (ok) {
         app.cycleTheme(false);
         generateMaze(level + 1);
       } else {
         app.toast('Jawaban kurang tepat! Ulangi labirin level ini.');
         resetEntitiesToStart(true);
       }
   
       isBusyEvent = false;
     }
   
     // =========================================================
     // PARTIKEL & RENDER VISUAL LABIRIN
     // =========================================================
     function spawnParticles(x, y, color, count) {
       for (let i = 0; i < count; i++) {
         const ang = Math.random() * Math.PI * 2;
         const spd = 35 + Math.random() * 125;
         particles.push({
           x: x,
           y: y,
           vx: Math.cos(ang) * spd,
           vy: Math.sin(ang) * spd,
           r: Math.random() * 2.8 + 1.2,
           life: 0.45,
           maxLife: 0.45,
           color: color
         });
       }
     }
   
     function draw() {
       const pal = app.getThemePalette();
       const shape = SHAPES[shapeIndex];
   
       const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
       bgGrad.addColorStop(0, pal.bg);
       bgGrad.addColorStop(1, pal.bg2);
       ctx.fillStyle = bgGrad;
       ctx.fillRect(0, 0, width, height);
   
       // Header info bentuk & sisa anomali (selalu terlihat rapi di atas)
       ctx.fillStyle = pal.accent;
       ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
       ctx.textAlign = 'center';
       ctx.fillText(
         shape.icon + ' ' + shape.name + '  •  👾 Anomali: ' + anomalies.length,
         width / 2,
         15
       );
   
       // 1. Lantai sel aktif & titik energi
       for (let r = 0; r < gridSize; r++) {
         for (let c = 0; c < gridSize; c++) {
           const cell = grid[r][c];
           if (!cell.active) continue;
   
           const x = offsetX + c * cellSize;
           const y = offsetY + r * cellSize;
   
           ctx.fillStyle = visitedTrail.has(r + ',' + c)
             ? 'rgba(56, 189, 248, 0.14)'
             : 'rgba(255, 255, 255, 0.06)';
           ctx.fillRect(x, y, cellSize, cellSize);
   
           if (cell.pellet) {
             ctx.fillStyle = pal.warning;
             ctx.beginPath();
             ctx.arc(x + cellSize / 2, y + cellSize / 2, Math.max(1.8, cellSize * 0.12), 0, Math.PI * 2);
             ctx.fill();
           }
         }
       }
   
       // 2. Dekorasi Pulau Tengah
       if (shape.hasIsland) {
         const cx = offsetX + (gridSize * cellSize) / 2;
         const cy = offsetY + (gridSize * cellSize) / 2;
         const islandR = cellSize * (gridSize * 0.115);
   
         ctx.save();
         ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
         ctx.beginPath();
         ctx.arc(cx, cy, islandR, 0, Math.PI * 2);
         ctx.fill();
         ctx.strokeStyle = pal.accent;
         ctx.globalAlpha = 0.45;
         ctx.lineWidth = 1.5;
         ctx.stroke();
         ctx.globalAlpha = 1;
   
         ctx.font = Math.max(18, Math.floor(islandR * 1.15)) + 'px sans-serif';
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText(shape.icon, cx, cy + 2);
         ctx.restore();
       }
   
       // 3. Penanda Start & Exit Portal
       ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
       ctx.fillRect(
         offsetX + startCell.c * cellSize + 2,
         offsetY + startCell.r * cellSize + 2,
         cellSize - 4,
         cellSize - 4
       );
   
       const ex = cellCenterX(exitCell.c);
       const ey = cellCenterY(exitCell.r);
       const pulse = 0.8 + Math.sin(pulseTime * 6) * 0.2;
       ctx.save();
       ctx.shadowColor = pal.success;
       ctx.shadowBlur = 10;
       ctx.fillStyle = pal.success;
       ctx.beginPath();
       ctx.arc(ex, ey, Math.max(4, cellSize * 0.34 * pulse), 0, Math.PI * 2);
       ctx.fill();
       ctx.fillStyle = '#030712';
       ctx.font = '800 ' + Math.max(8, Math.floor(cellSize * 0.42)) + 'px sans-serif';
       ctx.textAlign = 'center';
       ctx.textBaseline = 'middle';
       ctx.fillText('★', ex, ey + 0.5);
       ctx.restore();
   
       // 4. Dinding Labirin
       ctx.save();
       ctx.strokeStyle = pal.accent;
       ctx.lineWidth = Math.max(1.8, cellSize * 0.12);
       ctx.lineCap = 'round';
       ctx.shadowColor = pal.accent;
       ctx.shadowBlur = 4;
   
       ctx.beginPath();
       for (let r = 0; r < gridSize; r++) {
         for (let c = 0; c < gridSize; c++) {
           const cell = grid[r][c];
           if (!cell.active) continue;
   
           const x = offsetX + c * cellSize;
           const y = offsetY + r * cellSize;
   
           if (cell.walls.N) {
             ctx.moveTo(x, y);
             ctx.lineTo(x + cellSize, y);
           }
           if (cell.walls.S) {
             ctx.moveTo(x, y + cellSize);
             ctx.lineTo(x + cellSize, y + cellSize);
           }
           if (cell.walls.W) {
             ctx.moveTo(x, y);
             ctx.lineTo(x, y + cellSize);
           }
           if (cell.walls.E) {
             ctx.moveTo(x + cellSize, y);
             ctx.lineTo(x + cellSize, y + cellSize);
           }
         }
       }
       ctx.stroke();
       ctx.restore();
   
       // 5. Anomali Pemburu
       anomalies.forEach(function (an) {
         const rAn = Math.max(4.5, cellSize * 0.34);
         const jitterX = Math.sin(pulseTime * 18 + an.phase) * 1.1;
         const jitterY = Math.cos(pulseTime * 15 + an.phase) * 1.1;
   
         ctx.save();
         ctx.shadowColor = an.color;
         ctx.shadowBlur = 10;
         ctx.fillStyle = an.color;
         ctx.beginPath();
         ctx.arc(an.x + jitterX, an.y + jitterY, rAn, 0, Math.PI * 2);
         ctx.fill();
         ctx.shadowBlur = 0;
   
         ctx.fillStyle = '#ffffff';
         ctx.beginPath();
         ctx.arc(an.x + jitterX - rAn * 0.3, an.y + jitterY - 1, rAn * 0.24, 0, Math.PI * 2);
         ctx.arc(an.x + jitterX + rAn * 0.3, an.y + jitterY - 1, rAn * 0.24, 0, Math.PI * 2);
         ctx.fill();
   
         ctx.fillStyle = '#09090b';
         ctx.beginPath();
         ctx.arc(an.x + jitterX - rAn * 0.3, an.y + jitterY - 1, rAn * 0.11, 0, Math.PI * 2);
         ctx.arc(an.x + jitterX + rAn * 0.3, an.y + jitterY - 1, rAn * 0.11, 0, Math.PI * 2);
         ctx.fill();
         ctx.restore();
       });
   
       // 6. Pemain (Pac-Man)
       const rPl = Math.max(4.8, cellSize * 0.36);
       const mouth = 0.22 + Math.abs(Math.sin(pulseTime * 12)) * 0.28;
       let baseAng = 0;
       if (player.dir === 'E') baseAng = 0;
       else if (player.dir === 'S') baseAng = Math.PI / 2;
       else if (player.dir === 'W') baseAng = Math.PI;
       else if (player.dir === 'N') baseAng = -Math.PI / 2;
   
       ctx.save();
       ctx.shadowColor = '#facc15';
       ctx.shadowBlur = 10;
       ctx.fillStyle = '#facc15';
       ctx.beginPath();
       ctx.moveTo(player.x, player.y);
       ctx.arc(player.x, player.y, rPl, baseAng + mouth, baseAng + Math.PI * 2 - mouth);
       ctx.closePath();
       ctx.fill();
       ctx.restore();
   
       // 7. Partikel
       for (let i = 0; i < particles.length; i++) {
         const pt = particles[i];
         ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
         ctx.fillStyle = pt.color;
         ctx.beginPath();
         ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
         ctx.fill();
       }
       ctx.globalAlpha = 1;
     }
   
     function update(dt) {
       pulseTime += dt;
       updatePlayer(dt);
       updateAnomalies(dt);
   
       for (let i = particles.length - 1; i >= 0; i--) {
         const pt = particles[i];
         pt.x += pt.vx * dt;
         pt.y += pt.vy * dt;
         pt.life -= dt;
         if (pt.life <= 0) particles.splice(i, 1);
       }
     }
   
     function loop(now) {
       if (isDestroyed) return;
       rafId = requestAnimationFrame(loop);
       const dt = Math.min(0.04, (now - lastTime) / 1000);
       lastTime = now;
   
       if (!isPaused && !isBusyEvent) {
         update(dt);
       }
       draw();
     }
   
     // =========================================================
     // INPUT KEYBOARD, SWIPE CANVAS, & D-PAD LAYAR SENTUH
     // =========================================================
     function queueDirection(dirKey) {
       player.nextDir = dirKey;
       if (!player.moving && canMove(player.r, player.c, dirKey)) {
         player.dir = dirKey;
       }
     }
   
     function onKeyDown(e) {
       if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
         e.preventDefault();
         queueDirection('N');
       } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
         e.preventDefault();
         queueDirection('S');
       } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
         e.preventDefault();
         queueDirection('W');
       } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
         e.preventDefault();
         queueDirection('E');
       }
     }
   
     function onPointerDown(e) {
       const cx = e.touches ? e.touches[0].clientX : e.clientX;
       const cy = e.touches ? e.touches[0].clientY : e.clientY;
       swipeStart = { x: cx, y: cy };
     }
   
     function onPointerMove(e) {
       if (!swipeStart) return;
       const cx = e.touches ? e.touches[0].clientX : e.clientX;
       const cy = e.touches ? e.touches[0].clientY : e.clientY;
       const dx = cx - swipeStart.x;
       const dy = cy - swipeStart.y;
       if (Math.hypot(dx, dy) > 18) {
         if (Math.abs(dx) > Math.abs(dy)) {
           queueDirection(dx > 0 ? 'E' : 'W');
         } else {
           queueDirection(dy > 0 ? 'S' : 'N');
         }
         swipeStart = { x: cx, y: cy };
       }
     }
   
     function onPointerUp() {
       swipeStart = null;
     }
   
     function setupTouchControls() {
       const dpad = document.createElement('div');
       dpad.className = 'dpad-grid';
   
       const makeBtn = function (label, dirKey) {
         const btn = document.createElement('button');
         btn.className = 'ctrl-btn';
         btn.textContent = label;
         btn.addEventListener('pointerdown', function (e) {
           e.preventDefault();
           queueDirection(dirKey);
           btn.classList.add('pressed');
         });
         btn.addEventListener('pointerup', function () {
           btn.classList.remove('pressed');
         });
         btn.addEventListener('pointerleave', function () {
           btn.classList.remove('pressed');
         });
         return btn;
       };
   
       dpad.appendChild(document.createElement('div'));
       dpad.appendChild(makeBtn('▲', 'N'));
       dpad.appendChild(document.createElement('div'));
       dpad.appendChild(makeBtn('◀', 'W'));
       dpad.appendChild(makeBtn('▼', 'S'));
       dpad.appendChild(makeBtn('▶', 'E'));
   
       app.setTouchControls(dpad);
     }
   
     function setupToolbar() {
       app.setToolbar([
         {
           label: '💥 Hapus Anomali (Soal)',
           className: 'ai-req',
           onClick: async function () {
             if (anomalies.length === 0) {
               app.toast('Semua Anomali sudah musnah di level ini!');
               return;
             }
             const ok = await app.askQuiz({
               reason: '💥 MUSNAHKAN 1 ANOMALI TERDEKAT (+100 Skor)',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               eliminateNearestAnomaly();
             } else {
               app.toast('Jawaban belum tepat! Anomali masih mengejarmu.');
             }
           }
         },
         {
           label: '🎨 Tema & Bentuk (Soal)',
           className: 'primary-tool',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '🎨 RUBAH WARNA TEMA & BENTUK LABIRIN',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               app.cycleTheme(true);
               let nextShape = shapeIndex;
               while (nextShape === shapeIndex) {
                 nextShape = Math.floor(Math.random() * SHAPES.length);
               }
               generateMaze(level, nextShape);
             } else {
               app.toast('Jawaban belum tepat!');
             }
           }
         },
         {
           label: '⏭ Naik Lv (Soal)',
           className: 'primary-tool',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '⏭ NAIK KE LEVEL ' + (level + 1) + ' (LABIRIN LEBIH RUMIT)',
               level: level + 1
             });
             if (isDestroyed) return;
             if (ok) {
               app.cycleTheme(false);
               generateMaze(level + 1);
             } else {
               app.toast('Jawab benar dulu untuk naik level!');
             }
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
       computeMazeMetrics();
       resyncEntityCoords();
     }
   
     function start() {
       const setup = app.useCanvasMode();
       canvas = setup.canvas;
       ctx = setup.ctx;
       width = setup.width;
       height = setup.height;
   
       score = 0;
       setupTouchControls();
       generateMaze(app.getSavedLevel());
   
       window.addEventListener('keydown', onKeyDown);
       canvas.addEventListener('pointerdown', onPointerDown);
       canvas.addEventListener('pointermove', onPointerMove);
       window.addEventListener('pointerup', onPointerUp);
   
       lastTime = performance.now();
       isPaused = false;
       isDestroyed = false;
       isBusyEvent = false;
       rafId = requestAnimationFrame(loop);
     }
   
     function pause() {
       isPaused = true;
     }
   
     function resume() {
       isPaused = false;
       lastTime = performance.now();
     }
   
     function destroy() {
       isDestroyed = true;
       if (rafId) cancelAnimationFrame(rafId);
       window.removeEventListener('keydown', onKeyDown);
       window.removeEventListener('pointerup', onPointerUp);
       if (canvas) {
         canvas.removeEventListener('pointerdown', onPointerDown);
         canvas.removeEventListener('pointermove', onPointerMove);
       }
     }
   
     return { start: start, pause: pause, resume: resume, destroy: destroy, onResize: onResize };
   };