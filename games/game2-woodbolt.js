/* =========================================================
   GAME 2: WOOD & BOLT EXTREME (MELEPAS BAUT — UNLIMITED)
   FIXED:
   - Lubang papan benar-benar terbuka saat bilah terayun / jatuh
   - Indikator cincin hijau pada semua lubang kosong yang valid
   - + Lubang (Soal) menambah slot lubang atas hingga 10 lubang
   - Anti-oversize + dukungan onResize tanpa mereset level
   ========================================================= */

   window.GameModules = window.GameModules || {};

   window.GameModules.woodbolt = function (app) {
     let canvas, ctx, width, height;
     let rafId = null;
     let lastTime = 0;
     let isPaused = false;
     let isDestroyed = false;
     let isAdvancing = false;
   
     // State Level & Struktur
     let level = 1;
     let score = 0;
     let structureVariant = 0;
     let gridCols = 4;
     let gridRows = 5;
     let maxTopOpenHoles = 10;
     let removeBoltArmed = false;
   
     // Geometri Papan
     let board = { x: 0, y: 0, w: 0, h: 0 };
     let topHoles = [];   // { x, y, r, boltId, locked }
     let boardNodes = []; // { col, row, x, y, r, boltId }
     let planks = [];     // { id, orientation, style, fixedIdx, startIdx, endIdx, x, y, w, h, boltIds, initialBolts, swung, swingAngle, targetSwingAngle, pivotNodeIdx, falling, removed, vx, vy, angle, vAngle }
     let bolts = [];      // { id, locationType: 'board'|'top', index, x, y, r, spinAngle }
     let selectedBoltId = null;
     let moveHistory = [];
     let particles = [];
     let pulseTime = 0;
   
     // Palet warna bilah kayu cerah
     const PLANK_STYLES = [
       { fill: '#65a30d', edge: '#365314', grain: 'rgba(255,255,255,0.16)' }, // Hijau Limau
       { fill: '#e11d48', edge: '#881337', grain: 'rgba(255,255,255,0.16)' }, // Magenta
       { fill: '#3b82f6', edge: '#1e3a8a', grain: 'rgba(255,255,255,0.18)' }, // Biru Cobalt
       { fill: '#92400e', edge: '#451a03', grain: 'rgba(255,255,255,0.14)' }, // Cokelat Tua
       { fill: '#d97706', edge: '#78350f', grain: 'rgba(255,255,255,0.16)' }, // Amber
       { fill: '#8b5cf6', edge: '#4c1d95', grain: 'rgba(255,255,255,0.16)' }  // Ungu Royal
     ];
   
     // =========================================================
     // HITUNG ULANG TATA LETAK (ANTI-OVERSIZE & SUPPORT RESIZE)
     // =========================================================
     function computeBoardMetrics() {
       const padX = Math.max(10, Math.floor(width * 0.04));
       const padTop = 24; // Ruang lega di atas papan agar toast & info tidak menutupi lubang
       const padBot = 10;
   
       board = {
         x: padX,
         y: padTop,
         w: width - padX * 2,
         h: Math.max(200, height - padTop - padBot)
       };
   
       const topRowY = board.y + 28;
       const totalTop = Math.max(1, topHoles.length);
       const innerPadX = 20;
       const usableTopW = board.w - innerPadX * 2;
       const slotSpacing = totalTop > 1 ? usableTopW / (totalTop - 1) : 0;
       const topHoleR = Math.min(12.5, Math.max(8, slotSpacing * 0.34));
   
       topHoles.forEach(function (h, i) {
         h.x = totalTop > 1 ? board.x + innerPadX + i * slotSpacing : board.x + board.w / 2;
         h.y = topRowY;
         h.r = topHoleR;
       });
   
       const dividerY = board.y + 52;
       const gridPadX = Math.max(22, Math.floor(board.w * 0.085));
       const gridLeft = board.x + gridPadX;
       const gridRight = board.x + board.w - gridPadX;
       const gridTop = dividerY + 24;
       const gridBottom = board.y + board.h - 22;
   
       const stepX = gridCols > 1 ? (gridRight - gridLeft) / (gridCols - 1) : 0;
       const stepY = gridRows > 1 ? (gridBottom - gridTop) / (gridRows - 1) : 0;
       const boltR = Math.min(12.5, Math.max(8, Math.min(stepX, stepY) * 0.3));
       const barThick = Math.min(22, Math.max(15, Math.min(stepX, stepY) * 0.56));
   
       boardNodes.forEach(function (node) {
         node.x = gridLeft + node.col * stepX;
         node.y = gridTop + node.row * stepY;
         node.r = boltR;
       });
   
       // Update posisi & ukuran bilah yang belum jatuh
       const overhang = barThick * 0.6;
       planks.forEach(function (p) {
         if (p.falling || p.removed) return;
         if (p.orientation === 'H') {
           const x1 = gridLeft + p.startIdx * stepX - overhang;
           const x2 = gridLeft + p.endIdx * stepX + overhang;
           const cy = gridTop + p.fixedIdx * stepY;
           p.x = x1;
           p.y = cy - barThick / 2;
           p.w = x2 - x1;
           p.h = barThick;
         } else {
           const cx = gridLeft + p.fixedIdx * stepX;
           const y1 = gridTop + p.startIdx * stepY - overhang;
           const y2 = gridTop + p.endIdx * stepY + overhang;
           p.x = cx - barThick / 2;
           p.y = y1;
           p.w = barThick;
           p.h = y2 - y1;
         }
       });
   
       // Update posisi visual semua baut mengikuti lokasi lubang/node
       bolts.forEach(function (b) {
         if (b.locationType === 'board' && boardNodes[b.index]) {
           b.x = boardNodes[b.index].x;
           b.y = boardNodes[b.index].y;
           b.r = boardNodes[b.index].r;
         } else if (b.locationType === 'top' && topHoles[b.index]) {
           b.x = topHoles[b.index].x;
           b.y = topHoles[b.index].y;
           b.r = topHoles[b.index].r;
         }
       });
     }
   
     // =========================================================
     // GENERATOR LEVEL & STRUKTUR UNLIMITED (SULIT TAPI 100% SOLVABLE)
     // =========================================================
     function buildLevel(targetLevel, variantOverride) {
       level = targetLevel;
       if (typeof variantOverride === 'number') {
         structureVariant = ((variantOverride % 4) + 4) % 4;
       } else {
         structureVariant = (level - 1) % 4;
       }
   
       selectedBoltId = null;
       removeBoltArmed = false;
       moveHistory = [];
       particles = [];
       planks = [];
       bolts = [];
       boardNodes = [];
       topHoles = [];
   
       // 6 Lubang Terbuka di Atas + 1 Slot Terkunci (+) -> bisa ditambah sampai 10 lubang
       const initialOpenTop = level >= 6 ? 5 : 6;
       for (let i = 0; i < initialOpenTop; i++) {
         topHoles.push({ x: 0, y: 0, r: 11, boltId: null, locked: false });
       }
       topHoles.push({ x: 0, y: 0, r: 11, boltId: null, locked: true });
   
       // Grid titik persimpangan (4x5 sampai 5x6)
       gridCols = Math.min(5, 4 + Math.floor(level / 3));
       gridRows = Math.min(6, 5 + Math.floor((level - 1) / 4));
   
       for (let r = 0; r < gridRows; r++) {
         for (let c = 0; c < gridCols; c++) {
           boardNodes.push({ col: c, row: r, x: 0, y: 0, r: 11, boltId: null });
         }
       }
   
       let plankIdCounter = 1;
       const midC = Math.floor(gridCols / 2);
       const midR = Math.floor(gridRows / 2);
   
       if (structureVariant === 0) {
         // POLA 0: Anyaman Berjenjang (bilah pendek & panjang agar tiap baut dilepas membuka ruang)
         for (let r = 0; r < gridRows; r++) {
           const s1 = PLANK_STYLES[(r + level) % PLANK_STYLES.length];
           if (r % 2 === 0) {
             addPlankDef(plankIdCounter++, 'H', s1, r, 0, midC);
             if (midC + 1 <= gridCols - 1) {
               const s2 = PLANK_STYLES[(r + level + 2) % PLANK_STYLES.length];
               addPlankDef(plankIdCounter++, 'H', s2, r, midC, gridCols - 1);
             }
           } else {
             addPlankDef(plankIdCounter++, 'H', s1, r, 0, gridCols - 1);
           }
         }
         for (let c = 0; c < gridCols; c++) {
           const sv = PLANK_STYLES[(c * 2 + level + 1) % PLANK_STYLES.length];
           if (c % 2 === 0) {
             addPlankDef(plankIdCounter++, 'V', sv, c, 0, midR);
             addPlankDef(plankIdCounter++, 'V', PLANK_STYLES[(c + level + 3) % PLANK_STYLES.length], c, midR, gridRows - 1);
           } else {
             addPlankDef(plankIdCounter++, 'V', sv, c, 0, gridRows - 1);
           }
         }
       } else if (structureVariant === 1) {
         // POLA 1: Benteng Silang Berlubang
         for (let r = 0; r < gridRows; r++) {
           const style = PLANK_STYLES[(r + level) % PLANK_STYLES.length];
           if (r === 0 || r === gridRows - 1) {
             addPlankDef(plankIdCounter++, 'H', style, r, 0, gridCols - 1);
           } else if (r === midR) {
             addPlankDef(plankIdCounter++, 'H', style, r, 0, Math.max(1, gridCols - 2));
           } else {
             addPlankDef(plankIdCounter++, 'H', style, r, 1, gridCols - 1);
           }
         }
         for (let c = 0; c < gridCols; c++) {
           const style = PLANK_STYLES[(c + level + 2) % PLANK_STYLES.length];
           if (c === 0 || c === gridCols - 1) {
             addPlankDef(plankIdCounter++, 'V', style, c, 0, gridRows - 1);
           } else {
             addPlankDef(plankIdCounter++, 'V', style, c, 0, midR);
             addPlankDef(plankIdCounter++, 'V', PLANK_STYLES[(c + level + 4) % PLANK_STYLES.length], c, midR, gridRows - 1);
           }
         }
       } else if (structureVariant === 2) {
         // POLA 2: Menara Kembar & Jembatan
         for (let c = 0; c < gridCols; c++) {
           const style = PLANK_STYLES[(c + level) % PLANK_STYLES.length];
           addPlankDef(plankIdCounter++, 'V', style, c, 0, gridRows - 1);
         }
         for (let r = 0; r < gridRows; r += 2) {
           const style = PLANK_STYLES[(r + level + 1) % PLANK_STYLES.length];
           addPlankDef(plankIdCounter++, 'H', style, r, 0, gridCols - 1);
         }
         if (gridRows >= 4) {
           addPlankDef(plankIdCounter++, 'H', PLANK_STYLES[(level + 4) % PLANK_STYLES.length], 1, 0, Math.min(2, gridCols - 1));
           addPlankDef(plankIdCounter++, 'H', PLANK_STYLES[(level + 5) % PLANK_STYLES.length], 3, Math.max(0, gridCols - 3), gridCols - 1);
         }
       } else {
         // POLA 3: Tangga Asimetris Ekstrem
         for (let r = 0; r < gridRows; r++) {
           const startC = r % 2 === 0 ? 0 : 1;
           const endC = r % 2 === 0 ? Math.max(1, gridCols - 2) : gridCols - 1;
           addPlankDef(plankIdCounter++, 'H', PLANK_STYLES[(r * 2 + level) % PLANK_STYLES.length], r, startC, endC);
         }
         for (let c = 0; c < gridCols; c++) {
           const startR = c % 2 === 0 ? 0 : 1;
           const endR = c % 2 === 0 ? gridRows - 2 : gridRows - 1;
           addPlankDef(plankIdCounter++, 'V', PLANK_STYLES[(c + level + 2) % PLANK_STYLES.length], c, startR, Math.max(startR + 1, endR));
         }
       }
   
       // Pasang baut pada semua titik yang tertutup bilah, sisakan 2 lubang awal terbuka di papan
       let boltIdCounter = 1;
       boardNodes.forEach(function (node, nodeIdx) {
         const covering = planks.filter(function (p) {
           return isNodeInPlankSpan(node.col, node.row, p);
         });
         if (covering.length === 0) return;
   
         const boltId = boltIdCounter++;
         node.boltId = boltId;
         bolts.push({
           id: boltId,
           locationType: 'board',
           index: nodeIdx,
           x: 0,
           y: 0,
           r: 11,
           spinAngle: 0
         });
   
         covering.forEach(function (p) {
           p.boltIds.push(boltId);
           p.initialBolts = p.boltIds.length;
         });
       });
   
       computeBoardMetrics();
       app.updateHUD({ level: level, score: score });
       setupToolbar();
     }
   
     function addPlankDef(id, orientation, style, fixedIdx, startIdx, endIdx) {
       if (endIdx <= startIdx) return;
       planks.push({
         id: id,
         orientation: orientation,
         style: style,
         fixedIdx: fixedIdx,
         startIdx: startIdx,
         endIdx: endIdx,
         x: 0,
         y: 0,
         w: 0,
         h: 0,
         boltIds: [],
         initialBolts: 0,
         swung: false,
         swingAngle: 0,
         targetSwingAngle: 0,
         pivotNodeIdx: -1,
         falling: false,
         removed: false,
         vx: 0,
         vy: 0,
         angle: 0,
         vAngle: 0
       });
     }
   
     function isNodeInPlankSpan(col, row, plank) {
       if (plank.orientation === 'H') {
         return row === plank.fixedIdx && col >= plank.startIdx && col <= plank.endIdx;
       }
       return col === plank.fixedIdx && row >= plank.startIdx && row <= plank.endIdx;
     }
   
     function isNodeCoveredByActivePlank(nodeIdx) {
       const node = boardNodes[nodeIdx];
       if (!node) return true;
   
       for (let i = 0; i < planks.length; i++) {
         const p = planks[i];
         if (p.removed || p.falling) continue;
   
         if (p.swung) {
           // Bilah yang sudah terayun hanya menutupi 1 lubang poros bautnya saja!
           if (p.pivotNodeIdx === nodeIdx) return true;
         } else {
           if (isNodeInPlankSpan(node.col, node.row, p)) return true;
         }
       }
       return false;
     }
   
     function getOpenBoardHoleIndices() {
       const open = [];
       for (let i = 0; i < boardNodes.length; i++) {
         if (boardNodes[i].boltId === null && !isNodeCoveredByActivePlank(i)) {
           open.push(i);
         }
       }
       return open;
     }
   
     // =========================================================
     // SNAPSHOT UNTUK UNDO 100% AKURAT
     // =========================================================
     function pushUndoSnapshot() {
       moveHistory.push({
         score: score,
         bolts: bolts.map(function (b) {
           return {
             id: b.id,
             locationType: b.locationType,
             index: b.index,
             spinAngle: b.spinAngle
           };
         }),
         topHolesBoltIds: topHoles.map(function (h) {
           return h.boltId;
         }),
         boardNodesBoltIds: boardNodes.map(function (n) {
           return n.boltId;
         }),
         planksState: planks.map(function (p) {
           return {
             id: p.id,
             boltIds: p.boltIds.slice(),
             swung: p.swung,
             swingAngle: p.swingAngle,
             targetSwingAngle: p.targetSwingAngle,
             pivotNodeIdx: p.pivotNodeIdx,
             falling: p.falling,
             removed: p.removed
           };
         })
       });
       if (moveHistory.length > 40) moveHistory.shift();
     }
   
     function executeUndo() {
       if (moveHistory.length === 0) {
         app.toast('Belum ada langkah untuk di-Undo!');
         return false;
       }
       const snap = moveHistory.pop();
       score = snap.score;
   
       topHoles.forEach(function (h, i) {
         h.boltId = snap.topHolesBoltIds[i] !== undefined ? snap.topHolesBoltIds[i] : null;
       });
       boardNodes.forEach(function (n, i) {
         n.boltId = snap.boardNodesBoltIds[i] !== undefined ? snap.boardNodesBoltIds[i] : null;
       });
   
       bolts = snap.bolts.map(function (sb) {
         return {
           id: sb.id,
           locationType: sb.locationType,
           index: sb.index,
           x: 0,
           y: 0,
           r: 11,
           spinAngle: sb.spinAngle
         };
       });
   
       snap.planksState.forEach(function (sp) {
         const p = planks.find(function (item) {
           return item.id === sp.id;
         });
         if (p) {
           p.boltIds = sp.boltIds.slice();
           p.swung = sp.swung;
           p.swingAngle = sp.swingAngle;
           p.targetSwingAngle = sp.targetSwingAngle;
           p.pivotNodeIdx = sp.pivotNodeIdx;
           p.falling = sp.falling;
           p.removed = sp.removed;
           p.vx = 0;
           p.vy = 0;
           p.angle = 0;
           p.vAngle = 0;
         }
       });
   
       computeBoardMetrics();
       selectedBoltId = null;
       app.updateHUD({ level: level, score: score });
       app.toast('↩ Langkah terakhir dikembalikan!');
       return true;
     }
   
     // =========================================================
     // MEKANIK LEPAS BAUT, AYUN BILAH (1 BAUT), & JATUH (0 BAUT)
     // =========================================================
     function getBoltById(id) {
       for (let i = 0; i < bolts.length; i++) {
         if (bolts[i].id === id) return bolts[i];
       }
       return null;
     }
   
     function updatePlanksAfterBoltRemoved(boltId) {
       let freedHolesNotice = false;
       let droppedCount = 0;
   
       planks.forEach(function (p) {
         if (p.removed || p.falling) return;
         const idx = p.boltIds.indexOf(boltId);
         if (idx === -1) return;
   
         p.boltIds.splice(idx, 1);
   
         if (p.boltIds.length === 0) {
           // 0 baut tersisa -> Bilah langsung jatuh!
           p.falling = true;
           p.swung = false;
           p.vy = 70;
           p.vx = (Math.random() - 0.5) * 90;
           p.vAngle = (Math.random() - 0.5) * 3.5;
           score += 45 * level;
           droppedCount++;
           spawnParticles(p.x + p.w / 2, p.y + p.h / 2, p.style.fill, 14);
         } else if (p.boltIds.length === 1 && !p.swung) {
           // Tinggal 1 baut -> Bilah terayun miring oleh gravitasi & membuka lubang lain!
           const pivotBolt = getBoltById(p.boltIds[0]);
           if (pivotBolt && pivotBolt.locationType === 'board') {
             p.swung = true;
             p.pivotNodeIdx = pivotBolt.index;
             const pivotNode = boardNodes[pivotBolt.index];
             const midSpan = (p.startIdx + p.endIdx) / 2;
             if (p.orientation === 'H') {
               p.targetSwingAngle = pivotNode.col <= midSpan ? 0.36 : -0.36;
             } else {
               p.targetSwingAngle = pivotNode.row >= midSpan ? 0.32 : -0.26;
             }
             freedHolesNotice = true;
             spawnParticles(pivotNode.x, pivotNode.y, '#fde047', 6);
           }
         }
       });
   
       app.updateHUD({ level: level, score: score });
   
       const openBoardCount = getOpenBoardHoleIndices().length;
       if (droppedCount > 0) {
         app.toast('🪵 Bilah terlepas! (' + openBoardCount + ' lubang papan terbuka)');
       } else if (freedHolesNotice && openBoardCount > 0) {
         app.toast('🔓 Bilah terayun! ' + openBoardCount + ' lubang papan siap dipakai!');
       }
     }
   
     function moveBoltToHole(bolt, targetType, targetIndex) {
       pushUndoSnapshot();
   
       const prevType = bolt.locationType;
       const prevIndex = bolt.index;
   
       // Kosongkan lokasi asal
       if (prevType === 'board') {
         boardNodes[prevIndex].boltId = null;
       } else {
         topHoles[prevIndex].boltId = null;
       }
   
       // Lepaskan baut dari bilah sebelumnya
       updatePlanksAfterBoltRemoved(bolt.id);
   
       // Pindahkan ke lokasi baru
       bolt.locationType = targetType;
       bolt.index = targetIndex;
       bolt.spinAngle += Math.PI * 1.5;
   
       if (targetType === 'board') {
         const node = boardNodes[targetIndex];
         node.boltId = bolt.id;
         bolt.x = node.x;
         bolt.y = node.y;
         bolt.r = node.r;
       } else {
         const hole = topHoles[targetIndex];
         hole.boltId = bolt.id;
         bolt.x = hole.x;
         bolt.y = hole.y;
         bolt.r = hole.r;
       }
   
       selectedBoltId = null;
       checkBoardCleared();
     }
   
     function destroySingleBolt(bolt) {
       pushUndoSnapshot();
       if (bolt.locationType === 'board') {
         boardNodes[bolt.index].boltId = null;
       } else {
         topHoles[bolt.index].boltId = null;
       }
       updatePlanksAfterBoltRemoved(bolt.id);
       spawnParticles(bolt.x, bolt.y, '#fbbf24', 18);
       bolts = bolts.filter(function (b) {
         return b.id !== bolt.id;
       });
       selectedBoltId = null;
       removeBoltArmed = false;
       checkBoardCleared();
     }
   
     function getOpenTopHolesCount() {
       return topHoles.filter(function (h) {
         return !h.locked;
       }).length;
     }
   
     function unlockExtraTopHole() {
       const openCount = getOpenTopHolesCount();
       if (openCount >= maxTopOpenHoles) {
         app.toast('Maksimal ' + maxTopOpenHoles + ' lubang atas sudah terbuka!');
         return false;
       }
   
       const lockedIdx = topHoles.findIndex(function (h) {
         return h.locked;
       });
   
       if (lockedIdx !== -1) {
         topHoles[lockedIdx].locked = false;
       } else {
         topHoles.push({ x: 0, y: 0, r: 10, boltId: null, locked: false });
       }
   
       // Jika masih di bawah batas maksimal, tambahkan 1 slot (+) baru di ujung kanan
       if (getOpenTopHolesCount() < maxTopOpenHoles) {
         const hasLocked = topHoles.some(function (h) {
           return h.locked;
         });
         if (!hasLocked) {
           topHoles.push({ x: 0, y: 0, r: 10, boltId: null, locked: true });
         }
       }
   
       computeBoardMetrics();
       const targetHole = topHoles[lockedIdx !== -1 ? lockedIdx : topHoles.length - 1];
       if (targetHole) {
         spawnParticles(targetHole.x, targetHole.y, '#22c55e', 18);
       }
   
       app.toast('🔓 Lubang Atas Bertambah Jadi ' + getOpenTopHolesCount() + ' Slot!');
       return true;
     }
   
     async function checkBoardCleared() {
       const remaining = planks.filter(function (p) {
         return !p.removed && !p.falling;
       });
       if (remaining.length === 0 && !isAdvancing) {
         isAdvancing = true;
         score += 200 * level;
         app.updateHUD({ level: level, score: score });
         app.toast('🎉 Semua Papan Terlepas! Jawab soal untuk naik level...');
   
         setTimeout(async function () {
           if (isDestroyed) return;
           const ok = await app.askQuiz({
             reason: '🏆 LEVEL ' + level + ' SELESAI! Jawab Soal untuk Naik Level ' + (level + 1),
             level: level + 1
           });
           isAdvancing = false;
           if (isDestroyed) return;
   
           if (ok) {
             app.cycleTheme(false);
             buildLevel(level + 1);
             app.toast('🔥 Selamat datang di Level ' + level + '!');
           } else {
             app.toast('Jawaban belum tepat! Struktur baru untuk ulangi Level ' + level);
             buildLevel(level, (structureVariant + 1) % 4);
           }
         }, 650);
       }
     }
   
     // =========================================================
     // INTERAKSI TAP / KLIK CANVAS
     // =========================================================
     async function handleCanvasTap(clientX, clientY) {
       if (isPaused || isAdvancing) return;
       const rect = canvas.getBoundingClientRect();
       const px = clientX - rect.left;
       const py = clientY - rect.top;
   
       // 1. Cek tap pada baut yang ada
       for (let i = 0; i < bolts.length; i++) {
         const b = bolts[i];
         if (Math.hypot(px - b.x, py - b.y) <= b.r + 9) {
           if (removeBoltArmed) {
             destroySingleBolt(b);
             app.toast('🔨 Baut berhasil dibuang!');
             return;
           }
           selectedBoltId = selectedBoltId === b.id ? null : b.id;
           return;
         }
       }
   
       // 2. Cek tap pada baris lubang atas
       for (let i = 0; i < topHoles.length; i++) {
         const h = topHoles[i];
         if (Math.hypot(px - h.x, py - h.y) <= h.r + 10) {
           if (h.locked) {
             const ok = await app.askQuiz({
               reason: '➕ TAMBAH 1 LUBANG BAUT DI BARIS ATAS',
               level: level
             });
             if (!isDestroyed && ok) {
               unlockExtraTopHole();
             } else if (!isDestroyed) {
               app.toast('Jawaban salah, lubang belum bertambah!');
             }
             return;
           }
   
           if (h.boltId === null && selectedBoltId !== null) {
             const bolt = getBoltById(selectedBoltId);
             if (bolt) moveBoltToHole(bolt, 'top', i);
           }
           return;
         }
       }
   
       // 3. Cek tap pada lubang kosong di papan (termasuk lubang yang baru terbuka!)
       if (selectedBoltId !== null) {
         for (let i = 0; i < boardNodes.length; i++) {
           const node = boardNodes[i];
           if (Math.hypot(px - node.x, py - node.y) <= node.r + 11 && node.boltId === null) {
             if (!isNodeCoveredByActivePlank(i)) {
               const bolt = getBoltById(selectedBoltId);
               if (bolt) moveBoltToHole(bolt, 'board', i);
             } else {
               app.toast('Lubang ini masih tertutup bilah kayu! Lepas baut bilahnya dulu.');
             }
             return;
           }
         }
       }
     }
   
     function onPointerDown(e) {
       e.preventDefault();
       const cx = e.touches ? e.touches[0].clientX : e.clientX;
       const cy = e.touches ? e.touches[0].clientY : e.clientY;
       handleCanvasTap(cx, cy);
     }
   
     // =========================================================
     // TOOLBAR BANTUAN & KUSTOMISASI (WAJIB SOAL SKD)
     // =========================================================
     function setupToolbar() {
       app.setToolbar([
         {
           label: '➕ Lubang (Soal)',
           className: 'ai-req',
           onClick: async function () {
             if (getOpenTopHolesCount() >= maxTopOpenHoles) {
               app.toast('Maksimal ' + maxTopOpenHoles + ' lubang atas sudah terbuka!');
               return;
             }
             const ok = await app.askQuiz({
               reason: '➕ TAMBAH 1 LUBANG BAUT EKSTRA',
               level: level
             });
             if (!isDestroyed && ok) unlockExtraTopHole();
             else if (!isDestroyed) app.toast('Jawaban belum tepat!');
           }
         },
         {
           label: '↩ Undo (Soal)',
           className: 'ai-req',
           onClick: async function () {
             if (moveHistory.length === 0) {
               app.toast('Belum ada langkah untuk di-Undo!');
               return;
             }
             const ok = await app.askQuiz({
               reason: '↩ UNDO LANGKAH TERAKHIR',
               level: level
             });
             if (!isDestroyed && ok) executeUndo();
             else if (!isDestroyed) app.toast('Jawaban belum tepat!');
           }
         },
         {
           label: '🔨 Buang (Soal)',
           className: 'ai-req',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '🔨 BUANG 1 BAUT PENGHALANG',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               if (selectedBoltId !== null) {
                 const b = getBoltById(selectedBoltId);
                 if (b) {
                   destroySingleBolt(b);
                   app.toast('🔨 Baut terpilih langsung dibuang!');
                   return;
                 }
               }
               removeBoltArmed = true;
               app.toast('🔨 Mode Hapus Aktif: Tap 1 baut untuk membuangnya!');
             } else {
               app.toast('Jawaban belum tepat!');
             }
           }
         },
         {
           label: '🎨 Tema (Soal)',
           className: 'primary-tool',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '🎨 RUBAH WARNA TEMA & STRUKTUR PAPAN',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               const theme = app.cycleTheme(true);
               buildLevel(level, (structureVariant + 1) % 4);
               app.toast('🎨 Tema: ' + theme.name + ' & Struktur Baru!');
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
               reason: '⏭ NAIK KE LEVEL ' + (level + 1),
               level: level + 1
             });
             if (isDestroyed) return;
             if (ok) {
               app.cycleTheme(false);
               buildLevel(level + 1);
               app.toast('🚀 Naik ke Level ' + level + '!');
             } else {
               app.toast('Jawab benar dulu untuk naik level!');
             }
           }
         }
       ]);
     }
   
     // =========================================================
     // PARTIKEL, ANIMASI & RENDER VISUAL
     // =========================================================
     function spawnParticles(x, y, color, count) {
       for (let i = 0; i < count; i++) {
         const ang = Math.random() * Math.PI * 2;
         const spd = 45 + Math.random() * 135;
         particles.push({
           x: x,
           y: y,
           vx: Math.cos(ang) * spd,
           vy: Math.sin(ang) * spd,
           r: Math.random() * 2.8 + 1.4,
           life: 0.45,
           maxLife: 0.45,
           color: color
         });
       }
     }
   
     function update(dt) {
       pulseTime += dt;
   
       for (let i = 0; i < planks.length; i++) {
         const p = planks[i];
         if (p.swung && !p.falling && !p.removed) {
           p.swingAngle += (p.targetSwingAngle - p.swingAngle) * Math.min(1, dt * 10);
         }
         if (p.falling && !p.removed) {
           p.vy += 980 * dt;
           p.y += p.vy * dt;
           p.x += p.vx * dt;
           p.angle += p.vAngle * dt;
           if (p.y > height + 140) {
             p.removed = true;
           }
         }
       }
   
       for (let i = particles.length - 1; i >= 0; i--) {
         const pt = particles[i];
         pt.x += pt.vx * dt;
         pt.y += pt.vy * dt;
         pt.life -= dt;
         if (pt.life <= 0) particles.splice(i, 1);
       }
     }
   
     function draw() {
       const pal = app.getThemePalette();
   
       // Latar belakang
       const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
       bgGrad.addColorStop(0, pal.bg2);
       bgGrad.addColorStop(1, pal.bg);
       ctx.fillStyle = bgGrad;
       ctx.fillRect(0, 0, width, height);
   
       // Info bar mini di atas papan kayu
       const activePlanksCount = planks.filter(function (p) {
         return !p.removed && !p.falling;
       }).length;
       const freeTopCount = topHoles.filter(function (h) {
         return !h.locked && h.boltId === null;
       }).length;
       const openBoardCount = getOpenBoardHoleIndices().length;
   
       ctx.fillStyle = pal.accent;
       ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
       ctx.textAlign = 'center';
       ctx.fillText(
         'Lubang Kosong: ' + (freeTopCount + openBoardCount) +
           ' (Atas ' + getOpenTopHolesCount() + ' Slot)  •  Bilah: ' + activePlanksCount,
         width / 2,
         15
       );
   
       // Papan Utama Kayu Hangat
       ctx.save();
       ctx.shadowColor = 'rgba(0,0,0,0.55)';
       ctx.shadowBlur = 14;
       ctx.shadowOffsetY = 5;
   
       const woodGrad = ctx.createLinearGradient(board.x, board.y, board.x + board.w, board.y + board.h);
       woodGrad.addColorStop(0, '#eab676');
       woodGrad.addColorStop(0.5, '#dfa15c');
       woodGrad.addColorStop(1, '#c8843e');
       ctx.fillStyle = woodGrad;
       roundRect(ctx, board.x, board.y, board.w, board.h, 14);
       ctx.fill();
       ctx.restore();
   
       ctx.strokeStyle = '#78350f';
       ctx.lineWidth = 2.5;
       roundRect(ctx, board.x, board.y, board.w, board.h, 14);
       ctx.stroke();
   
       // Serat kayu halus
       ctx.strokeStyle = 'rgba(120, 53, 15, 0.12)';
       ctx.lineWidth = 1;
       for (let wy = board.y + 14; wy < board.y + board.h - 8; wy += 13) {
         ctx.beginPath();
         ctx.moveTo(board.x + 6, wy);
         ctx.lineTo(board.x + board.w - 6, wy);
         ctx.stroke();
       }
   
       // Garis pemisah lubang atas & area bilah
       const dividerY = board.y + 52;
       ctx.strokeStyle = 'rgba(120, 53, 15, 0.3)';
       ctx.lineWidth = 1.5;
       ctx.beginPath();
       ctx.moveTo(board.x + 10, dividerY);
       ctx.lineTo(board.x + board.w - 10, dividerY);
       ctx.stroke();
   
       // Gambar Lubang-Lubang Atas
       topHoles.forEach(function (h) {
         const canDropHere = selectedBoltId !== null && !h.locked && h.boltId === null;
         drawHole(h.x, h.y, h.r, h.locked, canDropHere);
       });
   
       // Gambar Lubang-Lubang Grid di Papan
       boardNodes.forEach(function (node, idx) {
         const isOpen = node.boltId === null && !isNodeCoveredByActivePlank(idx);
         const canDropHere = selectedBoltId !== null && isOpen;
         drawHole(node.x, node.y, node.r, false, canDropHere);
       });
   
       // Gambar Bilah Kayu (Horizontal dulu, lalu Vertikal, lalu yang sedang jatuh)
       const orderedPlanks = planks.slice().sort(function (a, b) {
         if (a.falling !== b.falling) return a.falling ? 1 : -1;
         if (a.swung !== b.swung) return a.swung ? 1 : -1;
         return a.orientation === 'H' ? -1 : 1;
       });
   
       orderedPlanks.forEach(function (p) {
         if (p.removed) return;
         drawPlank(p);
       });
   
       // Gambar ulang indikator lubang papan terbuka di atas bayangan jika baut sedang dipilih
       if (selectedBoltId !== null) {
         boardNodes.forEach(function (node, idx) {
           if (node.boltId === null && !isNodeCoveredByActivePlank(idx)) {
             drawValidTargetRing(node.x, node.y, node.r);
           }
         });
       }
   
       // Gambar Semua Baut Silang (X)
       bolts.forEach(function (b) {
         drawBolt(b, b.id === selectedBoltId);
       });
   
       // Banner Mode Buang Baut
       if (removeBoltArmed) {
         ctx.fillStyle = 'rgba(239, 68, 68, 0.94)';
         roundRect(ctx, board.x + 14, board.y + board.h - 30, board.w - 28, 24, 7);
         ctx.fill();
         ctx.fillStyle = '#fff';
         ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
         ctx.textAlign = 'center';
         ctx.fillText('🔨 TAP BAUT MANA SAJA UNTUK MEMBUANGNYA', board.x + board.w / 2, board.y + board.h - 14);
       }
   
       // Partikel
       particles.forEach(function (pt) {
         ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
         ctx.fillStyle = pt.color;
         ctx.beginPath();
         ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
         ctx.fill();
       });
       ctx.globalAlpha = 1;
     }
   
     function drawValidTargetRing(x, y, r) {
       ctx.save();
       const pulse = 1 + Math.sin(pulseTime * 8) * 0.1;
       ctx.strokeStyle = '#22c55e';
       ctx.lineWidth = 2.2;
       ctx.setLineDash([4, 3]);
       ctx.beginPath();
       ctx.arc(x, y, (r + 3.5) * pulse, 0, Math.PI * 2);
       ctx.stroke();
       ctx.restore();
     }
   
     function drawHole(x, y, r, isLocked, isValidTarget) {
       ctx.save();
       ctx.beginPath();
       ctx.arc(x, y, r, 0, Math.PI * 2);
       ctx.fillStyle = isLocked ? 'rgba(255, 255, 255, 0.4)' : '#451a03';
       ctx.fill();
   
       ctx.lineWidth = 1.8;
       ctx.strokeStyle = isLocked ? '#92400e' : '#290f02';
       ctx.stroke();
   
       if (isValidTarget) {
         drawValidTargetRing(x, y, r);
       }
   
       if (isLocked) {
         ctx.fillStyle = '#dc2626';
         ctx.beginPath();
         ctx.arc(x + r * 0.62, y - r * 0.62, 6, 0, Math.PI * 2);
         ctx.fill();
   
         ctx.strokeStyle = '#fff';
         ctx.lineWidth = 1.8;
         ctx.beginPath();
         ctx.moveTo(x + r * 0.62 - 2.8, y - r * 0.62);
         ctx.lineTo(x + r * 0.62 + 2.8, y - r * 0.62);
         ctx.moveTo(x + r * 0.62, y - r * 0.62 - 2.8);
         ctx.lineTo(x + r * 0.62, y - r * 0.62 + 2.8);
         ctx.stroke();
       }
       ctx.restore();
     }
   
     function drawPlank(p) {
       ctx.save();
   
       if (p.swung && !p.falling && p.pivotNodeIdx >= 0 && boardNodes[p.pivotNodeIdx]) {
         // Putar bilah mengelilingi baut poros terakhirnya sehingga lubang lain terbuka jelas
         const piv = boardNodes[p.pivotNodeIdx];
         ctx.translate(piv.x, piv.y);
         ctx.rotate(p.swingAngle);
         ctx.translate(-piv.x, -piv.y);
       }
   
       const cx = p.x + p.w / 2;
       const cy = p.y + p.h / 2;
       ctx.translate(cx, cy);
       if (p.angle !== 0) ctx.rotate(p.angle);
   
       const rx = -p.w / 2;
       const ry = -p.h / 2;
       const radius = Math.min(p.w, p.h) * 0.42;
   
       ctx.shadowColor = 'rgba(0,0,0,0.4)';
       ctx.shadowBlur = 6;
       ctx.shadowOffsetY = 3;
   
       ctx.fillStyle = p.style.fill;
       roundRect(ctx, rx, ry, p.w, p.h, radius);
       ctx.fill();
       ctx.shadowBlur = 0;
       ctx.shadowOffsetY = 0;
   
       ctx.strokeStyle = p.style.edge;
       ctx.lineWidth = 1.8;
       roundRect(ctx, rx, ry, p.w, p.h, radius);
       ctx.stroke();
   
       // Highlight kilau kayu
       ctx.strokeStyle = p.style.grain;
       ctx.lineWidth = 1.4;
       if (p.orientation === 'H') {
         ctx.beginPath();
         ctx.moveTo(rx + radius, ry + 3);
         ctx.lineTo(rx + p.w - radius, ry + 3);
         ctx.stroke();
       } else {
         ctx.beginPath();
         ctx.moveTo(rx + 3, ry + radius);
         ctx.lineTo(rx + 3, ry + p.h - radius);
         ctx.stroke();
       }
   
       ctx.restore();
     }
   
     function drawBolt(b, isSelected) {
       ctx.save();
       const liftY = isSelected ? -5 : 0;
       const drawR = isSelected ? b.r * 1.15 : b.r;
   
       if (isSelected) {
         ctx.beginPath();
         ctx.arc(b.x, b.y + liftY, drawR + 4, 0, Math.PI * 2);
         ctx.strokeStyle = '#38bdf8';
         ctx.lineWidth = 2.5;
         ctx.stroke();
       }
   
       ctx.shadowColor = 'rgba(0,0,0,0.48)';
       ctx.shadowBlur = 5;
       ctx.shadowOffsetY = 2;
   
       const grad = ctx.createRadialGradient(
         b.x - drawR * 0.3,
         b.y + liftY - drawR * 0.3,
         2,
         b.x,
         b.y + liftY,
         drawR
       );
       grad.addColorStop(0, '#fef08a');
       grad.addColorStop(0.6, '#d97706');
       grad.addColorStop(1, '#78350f');
   
       ctx.fillStyle = grad;
       ctx.beginPath();
       ctx.arc(b.x, b.y + liftY, drawR, 0, Math.PI * 2);
       ctx.fill();
       ctx.shadowBlur = 0;
       ctx.shadowOffsetY = 0;
   
       ctx.strokeStyle = '#451a03';
       ctx.lineWidth = 1.5;
       ctx.stroke();
   
       // Tanda silang (X) baut
       ctx.translate(b.x, b.y + liftY);
       ctx.rotate(b.spinAngle + Math.PI / 4);
       const arm = drawR * 0.46;
       ctx.strokeStyle = '#451a03';
       ctx.lineWidth = 2.2;
       ctx.lineCap = 'round';
       ctx.beginPath();
       ctx.moveTo(-arm, 0);
       ctx.lineTo(arm, 0);
       ctx.moveTo(0, -arm);
       ctx.lineTo(0, arm);
       ctx.stroke();
   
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
     // LOOP, ONRESIZE & LIFECYCLE
     // =========================================================
     function loop(now) {
       if (isDestroyed) return;
       rafId = requestAnimationFrame(loop);
       const dt = Math.min(0.04, (now - lastTime) / 1000);
       lastTime = now;
   
       if (!isPaused) {
         update(dt);
       }
       draw();
     }
   
     function onResize(setup) {
       canvas = setup.canvas;
       ctx = setup.ctx;
       width = setup.width;
       height = setup.height;
       computeBoardMetrics();
     }
   
     function start() {
       const setup = app.useCanvasMode();
       canvas = setup.canvas;
       ctx = setup.ctx;
       width = setup.width;
       height = setup.height;
   
       app.clearTouchControls();
       score = 0;
       buildLevel(app.getSavedLevel());
   
       canvas.addEventListener('pointerdown', onPointerDown);
   
       lastTime = performance.now();
       isPaused = false;
       isDestroyed = false;
       isAdvancing = false;
       rafId = requestAnimationFrame(loop);
   
       app.toast('Tap baut lalu tap lubang bercincin hijau!');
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
       if (canvas) {
         canvas.removeEventListener('pointerdown', onPointerDown);
       }
     }
   
     return { start: start, pause: pause, resume: resume, destroy: destroy, onResize: onResize };
   };