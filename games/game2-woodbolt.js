/* =========================================================
   GAME 2: WOOD & BOLT EXTREME (MELEPAS BAUT — UNLIMITED)
   Referensi: Papan kayu berlubang atas + bilah horizontal &
   vertikal bertumpuk yang dikunci baut silang (X).
   - Tambah lubang, Undo, Buang baut -> Wajib jawab soal SKD
   - Naik level / Rubah warna tema & struktur -> Wajib jawab soal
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
     let extraHolesCount = 0; // Maksimal 3 lubang tambahan via kuis
     let removeBoltArmed = false;
   
     // Geometri Papan
     let board = { x: 0, y: 0, w: 0, h: 0 };
     let topHoles = []; // { x, y, r, boltId, locked }
     let boardNodes = []; // { col, row, x, y, r, boltId }
     let planks = []; // { id, orientation, color, borderColor, x, y, w, h, boltIds, falling, vy, vx, angle, vAngle, removed }
     let bolts = []; // { id, locationType: 'board'|'top', index, x, y, r, spinAngle }
     let selectedBoltId = null;
     let moveHistory = []; // Untuk Undo
     let particles = [];
   
     // Palet warna bilah kayu cerah (kontras di atas papan)
     const PLANK_STYLES = [
       { fill: '#65a30d', edge: '#365314', grain: 'rgba(255,255,255,0.14)' }, // Hijau Limau
       { fill: '#e11d48', edge: '#881337', grain: 'rgba(255,255,255,0.14)' }, // Merah Muda / Magenta
       { fill: '#3b82f6', edge: '#1e3a8a', grain: 'rgba(255,255,255,0.16)' }, // Biru Cobalt
       { fill: '#92400e', edge: '#451a03', grain: 'rgba(255,255,255,0.12)' }, // Cokelat Kayu Tua
       { fill: '#d97706', edge: '#78350f', grain: 'rgba(255,255,255,0.15)' }, // Kuning Amber
       { fill: '#8b5cf6', edge: '#4c1d95', grain: 'rgba(255,255,255,0.15)' }  // Ungu Royal
     ];
   
     // =========================================================
     // GENERATOR LEVEL & STRUKTUR UNLIMITED (SULIT & INTERLOCKING)
     // =========================================================
     function buildLevel(targetLevel, variantOverride) {
       level = targetLevel;
       if (typeof variantOverride === 'number') {
         structureVariant = variantOverride;
       } else {
         structureVariant = (level - 1) % 4;
       }
   
       extraHolesCount = 0;
       selectedBoltId = null;
       removeBoltArmed = false;
       moveHistory = [];
       particles = [];
       planks = [];
       bolts = [];
       boardNodes = [];
       topHoles = [];
   
       // Ukuran papan proporsional potrait
       const padX = Math.max(14, width * 0.05);
       const padTop = Math.max(14, height * 0.035);
       const padBot = Math.max(16, height * 0.045);
       board = {
         x: padX,
         y: padTop,
         w: width - padX * 2,
         h: height - padTop - padBot
       };
   
       // Baris Lubang Kosong di Bagian Atas Papan (mirip referensi)
       const baseTopSlots = level >= 4 ? 5 : 6;
       const totalSlots = baseTopSlots + 1; // +1 slot terkunci (+) di ujung kanan
       const topRowY = board.y + 34;
       const slotSpacing = (board.w - 36) / Math.max(1, totalSlots - 1);
       const holeR = Math.min(13, Math.max(9.5, slotSpacing * 0.34));
   
       for (let i = 0; i < totalSlots; i++) {
         const isLockedPlus = i === totalSlots - 1;
         topHoles.push({
           x: board.x + 18 + i * slotSpacing,
           y: topRowY,
           r: holeR,
           boltId: null,
           locked: isLockedPlus
         });
       }
   
       // Grid titik persimpangan bilah kayu (Cols x Rows)
       const cols = Math.min(6, 4 + Math.floor((level + 1) / 3)); // 4 sampai 6 kolom
       const rows = Math.min(7, 5 + Math.floor(level / 2));       // 5 sampai 7 baris
   
       const gridLeft = board.x + 28;
       const gridRight = board.x + board.w - 28;
       const gridTop = topRowY + 46;
       const gridBottom = board.y + board.h - 28;
   
       const stepX = (gridRight - gridLeft) / Math.max(1, cols - 1);
       const stepY = (gridBottom - gridTop) / Math.max(1, rows - 1);
       const boltR = Math.min(13, Math.max(9, Math.min(stepX, stepY) * 0.31));
   
       for (let r = 0; r < rows; r++) {
         for (let c = 0; c < cols; c++) {
           boardNodes.push({
             col: c,
             row: r,
             x: gridLeft + c * stepX,
             y: gridTop + r * stepY,
             r: boltR,
             boltId: null
           });
         }
       }
   
       const barThick = Math.min(24, Math.max(17, Math.min(stepX, stepY) * 0.62));
       let plankIdCounter = 1;
   
       // Bangun bilah horizontal & vertikal berdasarkan pola struktur
       if (structureVariant === 0) {
         // POLA 0: Anyaman Klasik Penuh (mirip gambar referensi)
         for (let r = 0; r < rows; r++) {
           const style = PLANK_STYLES[(r + level) % PLANK_STYLES.length];
           if (r % 2 === 1 || cols <= 4) {
             addPlank(plankIdCounter++, 'H', style, r, 0, cols - 1, gridLeft, gridTop, stepX, stepY, barThick);
           } else {
             const mid = Math.floor(cols / 2);
             addPlank(plankIdCounter++, 'H', style, r, 0, mid - 1, gridLeft, gridTop, stepX, stepY, barThick);
             const style2 = PLANK_STYLES[(r + level + 2) % PLANK_STYLES.length];
             addPlank(plankIdCounter++, 'H', style2, r, mid, cols - 1, gridLeft, gridTop, stepX, stepY, barThick);
           }
         }
         for (let c = 0; c < cols; c++) {
           const style = PLANK_STYLES[(c * 2 + level + 1) % PLANK_STYLES.length];
           addPlank(plankIdCounter++, 'V', style, c, 0, rows - 1, gridLeft, gridTop, stepX, stepY, barThick);
         }
       } else if (structureVariant === 1) {
         // POLA 1: Benteng Silang Bertingkat (Bilah pendek & panjang saling mengunci)
         for (let r = 0; r < rows; r++) {
           const style = PLANK_STYLES[(r + level) % PLANK_STYLES.length];
           if (r === 0 || r === rows - 1 || r === Math.floor(rows / 2)) {
             addPlank(plankIdCounter++, 'H', style, r, 0, cols - 1, gridLeft, gridTop, stepX, stepY, barThick);
           } else {
             addPlank(plankIdCounter++, 'H', style, r, 1, Math.max(1, cols - 2), gridLeft, gridTop, stepX, stepY, barThick);
           }
         }
         for (let c = 0; c < cols; c++) {
           const style = PLANK_STYLES[(c + level + 3) % PLANK_STYLES.length];
           const midR = Math.floor(rows / 2);
           if (c % 2 === 0) {
             addPlank(plankIdCounter++, 'V', style, c, 0, midR, gridLeft, gridTop, stepX, stepY, barThick);
             addPlank(plankIdCounter++, 'V', style, c, midR, rows - 1, gridLeft, gridTop, stepX, stepY, barThick);
           } else {
             addPlank(plankIdCounter++, 'V', style, c, 0, rows - 1, gridLeft, gridTop, stepX, stepY, barThick);
           }
         }
       } else if (structureVariant === 2) {
         // POLA 2: Menara Kembar & Jembatan
         for (let c = 0; c < cols; c++) {
           const style = PLANK_STYLES[(c + level) % PLANK_STYLES.length];
           addPlank(plankIdCounter++, 'V', style, c, 0, rows - 1, gridLeft, gridTop, stepX, stepY, barThick);
         }
         for (let r = 0; r < rows; r += 2) {
           const style = PLANK_STYLES[(r + level + 1) % PLANK_STYLES.length];
           addPlank(plankIdCounter++, 'H', style, r, 0, cols - 1, gridLeft, gridTop, stepX, stepY, barThick);
         }
         if (rows > 3) {
           const styleExtra = PLANK_STYLES[(level + 4) % PLANK_STYLES.length];
           addPlank(plankIdCounter++, 'H', styleExtra, 1, 0, Math.min(2, cols - 1), gridLeft, gridTop, stepX, stepY, barThick);
         }
       } else {
         // POLA 3: Tangga Asimetris Ekstrem
         for (let r = 0; r < rows; r++) {
           const startC = r % 2 === 0 ? 0 : 1;
           const endC = r % 2 === 0 ? Math.max(1, cols - 2) : cols - 1;
           const style = PLANK_STYLES[(r * 2 + level) % PLANK_STYLES.length];
           addPlank(plankIdCounter++, 'H', style, r, startC, endC, gridLeft, gridTop, stepX, stepY, barThick);
         }
         for (let c = 0; c < cols; c++) {
           const startR = c % 2 === 0 ? 0 : 1;
           const endR = c % 2 === 0 ? rows - 1 : Math.max(1, rows - 2);
           const style = PLANK_STYLES[(c + level + 2) % PLANK_STYLES.length];
           addPlank(plankIdCounter++, 'V', style, c, startR, endR, gridLeft, gridTop, stepX, stepY, barThick);
         }
       }
   
       // Pasang baut pada titik persimpangan yang dilewati minimal 1 bilah
       // Sisakan beberapa node kosong di sudut/tepi agar puzzle selalu punya ruang gerak awal
       let boltIdCounter = 1;
       boardNodes.forEach(function (node, nodeIdx) {
         const coveringPlanks = planks.filter(function (p) {
           return isNodeCoveredByPlank(node.col, node.row, p);
         });
         if (coveringPlanks.length === 0) return;
   
         // Sisakan 1-2 node sebagai lubang kosong di papan bila coveringPlanks hanya 1
         const isCornerRelief =
           coveringPlanks.length === 1 &&
           ((node.row === 0 && node.col === cols - 1) || (node.row === rows - 1 && node.col === 0));
   
         if (isCornerRelief && level <= 3) return;
   
         const boltId = boltIdCounter++;
         node.boltId = boltId;
         bolts.push({
           id: boltId,
           locationType: 'board',
           index: nodeIdx,
           x: node.x,
           y: node.y,
           r: node.r,
           spinAngle: 0
         });
   
         coveringPlanks.forEach(function (p) {
           p.boltIds.push(boltId);
         });
       });
   
       app.updateHUD({ level: level, score: score });
       setupToolbar();
     }
   
     function addPlank(id, orientation, style, fixedIdx, startIdx, endIdx, gridLeft, gridTop, stepX, stepY, thick) {
       if (endIdx < startIdx) return;
       const overhang = thick * 0.62;
       let x, y, w, h;
   
       if (orientation === 'H') {
         const x1 = gridLeft + startIdx * stepX - overhang;
         const x2 = gridLeft + endIdx * stepX + overhang;
         const cy = gridTop + fixedIdx * stepY;
         x = x1;
         y = cy - thick / 2;
         w = x2 - x1;
         h = thick;
       } else {
         const cx = gridLeft + fixedIdx * stepX;
         const y1 = gridTop + startIdx * stepY - overhang;
         const y2 = gridTop + endIdx * stepY + overhang;
         x = cx - thick / 2;
         y = y1;
         w = thick;
         h = y2 - y1;
       }
   
       planks.push({
         id: id,
         orientation: orientation,
         style: style,
         fixedIdx: fixedIdx,
         startIdx: startIdx,
         endIdx: endIdx,
         x: x,
         y: y,
         w: w,
         h: h,
         boltIds: [],
         falling: false,
         removed: false,
         vx: 0,
         vy: 0,
         angle: 0,
         vAngle: 0
       });
     }
   
     function isNodeCoveredByPlank(col, row, plank) {
       if (plank.removed || plank.falling) return false;
       if (plank.orientation === 'H') {
         return row === plank.fixedIdx && col >= plank.startIdx && col <= plank.endIdx;
       }
       return col === plank.fixedIdx && row >= plank.startIdx && row <= plank.endIdx;
     }
   
     function isBoardNodeBlockedByPlank(node) {
       for (let i = 0; i < planks.length; i++) {
         if (isNodeCoveredByPlank(node.col, node.row, planks[i])) {
           return true;
         }
       }
       return false;
     }
   
     // =========================================================
     // LOGIKA KLIK BAUT & PINDAH KE LUBANG KOSONG
     // =========================================================
     function getBoltById(id) {
       for (let i = 0; i < bolts.length; i++) {
         if (bolts[i].id === id) return bolts[i];
       }
       return null;
     }
   
     function releaseBoltFromPlanks(boltId) {
       const droppedPlanks = [];
       planks.forEach(function (p) {
         if (p.removed || p.falling) return;
         const idx = p.boltIds.indexOf(boltId);
         if (idx !== -1) {
           p.boltIds.splice(idx, 1);
           if (p.boltIds.length === 0) {
             p.falling = true;
             p.vy = 60;
             p.vx = (Math.random() - 0.5) * 90;
             p.vAngle = (Math.random() - 0.5) * 3.2;
             droppedPlanks.push(p.id);
             score += 45 * level;
             spawnParticles(p.x + p.w / 2, p.y + p.h / 2, p.style.fill, 14);
           }
         }
       });
       app.updateHUD({ level: level, score: score });
       return droppedPlanks;
     }
   
     function moveBoltToHole(bolt, targetType, targetIndex) {
       const prevType = bolt.locationType;
       const prevIndex = bolt.index;
   
       // Kosongkan lokasi lama
       if (prevType === 'board') {
         boardNodes[prevIndex].boltId = null;
       } else {
         topHoles[prevIndex].boltId = null;
       }
   
       // Lepaskan keterikatan baut pada bilah lama
       const droppedIds = releaseBoltFromPlanks(bolt.id);
   
       // Pasang ke lokasi baru
       bolt.locationType = targetType;
       bolt.index = targetIndex;
       bolt.spinAngle += Math.PI * 1.5;
   
       if (targetType === 'board') {
         const node = boardNodes[targetIndex];
         node.boltId = bolt.id;
         bolt.x = node.x;
         bolt.y = node.y;
   
         // Jika di node papan ini ada bilah aktif yang melewati lubang kosong, baut menguncinya
         planks.forEach(function (p) {
           if (!p.removed && !p.falling && isNodeCoveredByPlank(node.col, node.row, p)) {
             if (p.boltIds.indexOf(bolt.id) === -1) {
               p.boltIds.push(bolt.id);
             }
           }
         });
       } else {
         const hole = topHoles[targetIndex];
         hole.boltId = bolt.id;
         bolt.x = hole.x;
         bolt.y = hole.y;
       }
   
       moveHistory.push({
         boltId: bolt.id,
         fromType: prevType,
         fromIndex: prevIndex,
         toType: targetType,
         toIndex: targetIndex,
         droppedPlankIds: droppedIds
       });
   
       selectedBoltId = null;
       checkBoardCleared();
     }
   
     function executeUndo() {
       if (moveHistory.length === 0) {
         app.toast('Belum ada langkah untuk di-Undo!');
         return false;
       }
       const last = moveHistory.pop();
       const bolt = getBoltById(last.boltId);
       if (!bolt) return false;
   
       // Pulihkan bilah yang sempat jatuh pada langkah tersebut
       last.droppedPlankIds.forEach(function (pid) {
         const p = planks.find(function (item) {
           return item.id === pid;
         });
         if (p) {
           p.falling = false;
           p.removed = false;
           p.vy = 0;
           p.vx = 0;
           p.angle = 0;
           p.vAngle = 0;
           // Kembalikan posisi awal bilah
           recalculatePlankGeometry(p);
         }
       });
   
       // Kosongkan lokasi tujuan sebelumnya
       if (last.toType === 'board') {
         boardNodes[last.toIndex].boltId = null;
       } else {
         topHoles[last.toIndex].boltId = null;
       }
   
       // Hapus boltId dari bilah manapun dulu, lalu bangun ulang ikatan
       planks.forEach(function (p) {
         const i = p.boltIds.indexOf(bolt.id);
         if (i !== -1) p.boltIds.splice(i, 1);
       });
   
       bolt.locationType = last.fromType;
       bolt.index = last.fromIndex;
       if (last.fromType === 'board') {
         const node = boardNodes[last.fromIndex];
         node.boltId = bolt.id;
         bolt.x = node.x;
         bolt.y = node.y;
         planks.forEach(function (p) {
           if (!p.removed && !p.falling && isNodeCoveredByPlank(node.col, node.row, p)) {
             p.boltIds.push(bolt.id);
           }
         });
       } else {
         const hole = topHoles[last.fromIndex];
         hole.boltId = bolt.id;
         bolt.x = hole.x;
         bolt.y = hole.y;
       }
   
       selectedBoltId = null;
       app.toast('↩ Langkah terakhir dibatalkan!');
       return true;
     }
   
     function recalculatePlankGeometry(p) {
       const cols = Math.min(6, 4 + Math.floor((level + 1) / 3));
       const rows = Math.min(7, 5 + Math.floor(level / 2));
       const topRowY = board.y + 34;
       const gridLeft = board.x + 28;
       const gridRight = board.x + board.w - 28;
       const gridTop = topRowY + 46;
       const gridBottom = board.y + board.h - 28;
       const stepX = (gridRight - gridLeft) / Math.max(1, cols - 1);
       const stepY = (gridBottom - gridTop) / Math.max(1, rows - 1);
       const thick = Math.min(24, Math.max(17, Math.min(stepX, stepY) * 0.62));
       const overhang = thick * 0.62;
   
       if (p.orientation === 'H') {
         p.x = gridLeft + p.startIdx * stepX - overhang;
         p.y = gridTop + p.fixedIdx * stepY - thick / 2;
       } else {
         p.x = gridLeft + p.fixedIdx * stepX - thick / 2;
         p.y = gridTop + p.startIdx * stepY - overhang;
       }
     }
   
     function destroySingleBolt(bolt) {
       if (bolt.locationType === 'board') {
         boardNodes[bolt.index].boltId = null;
       } else {
         topHoles[bolt.index].boltId = null;
       }
       releaseBoltFromPlanks(bolt.id);
       spawnParticles(bolt.x, bolt.y, '#fbbf24', 18);
       bolts = bolts.filter(function (b) {
         return b.id !== bolt.id;
       });
       selectedBoltId = null;
       removeBoltArmed = false;
       checkBoardCleared();
     }
   
     function unlockExtraTopHole() {
       const lockedIdx = topHoles.findIndex(function (h) {
         return h.locked;
       });
       if (lockedIdx !== -1) {
         topHoles[lockedIdx].locked = false;
         extraHolesCount++;
         spawnParticles(topHoles[lockedIdx].x, topHoles[lockedIdx].y, '#22c55e', 16);
   
         // Tambahkan 1 slot terkunci baru di samping jika masih muat (maks 3 ekstra)
         if (extraHolesCount < 3 && topHoles.length < 9) {
           const newCount = topHoles.length + 1;
           const slotSpacing = (board.w - 36) / Math.max(1, newCount - 1);
           const holeR = Math.min(13, Math.max(8.5, slotSpacing * 0.34));
           topHoles.push({
             x: 0,
             y: topHoles[0].y,
             r: holeR,
             boltId: null,
             locked: true
           });
           topHoles.forEach(function (h, idx) {
             h.x = board.x + 18 + idx * slotSpacing;
             h.r = holeR;
             if (h.boltId !== null) {
               const b = getBoltById(h.boltId);
               if (b) {
                 b.x = h.x;
                 b.y = h.y;
                 b.r = holeR;
               }
             }
           });
         }
         app.toast('🔓 1 Lubang Baut Tambahan Terbuka!');
         return true;
       }
       app.toast('Maksimal lubang tambahan sudah terbuka!');
       return false;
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
             reason: '🏆 LEVEL ' + level + ' SELESAI! Jawab Soal untuk Lanjut Level ' + (level + 1),
             level: level + 1
           });
           isAdvancing = false;
           if (isDestroyed) return;
   
           if (ok) {
             app.cycleTheme(false);
             buildLevel(level + 1);
             app.toast('🔥 Selamat datang di Level ' + level + '!');
           } else {
             app.toast('Jawaban belum tepat! Ulangi tantangan atau klik Naik Level.');
             buildLevel(level, (structureVariant + 1) % 4);
           }
         }, 650);
       }
     }
   
     // =========================================================
     // PENANGANAN TAP / KLIK PADA CANVAS
     // =========================================================
     async function handleCanvasTap(clientX, clientY) {
       if (isPaused || isAdvancing) return;
       const rect = canvas.getBoundingClientRect();
       const px = clientX - rect.left;
       const py = clientY - rect.top;
   
       // 1. Cek apakah user mengetuk baut yang ada
       for (let i = 0; i < bolts.length; i++) {
         const b = bolts[i];
         const dist = Math.hypot(px - b.x, py - b.y);
         if (dist <= b.r + 9) {
           if (removeBoltArmed) {
             destroySingleBolt(b);
             app.toast('🔨 Baut berhasil dibuang!');
             return;
           }
           selectedBoltId = selectedBoltId === b.id ? null : b.id;
           return;
         }
       }
   
       // 2. Cek apakah user mengetuk baris lubang atas
       for (let i = 0; i < topHoles.length; i++) {
         const h = topHoles[i];
         const dist = Math.hypot(px - h.x, py - h.y);
         if (dist <= h.r + 10) {
           if (h.locked) {
             const ok = await app.askQuiz({
               reason: '🔓 BUKA LUBANG BAUT TAMBAHAN (+1 Slot)',
               level: level
             });
             if (!isDestroyed && ok) {
               unlockExtraTopHole();
             } else if (!isDestroyed) {
               app.toast('Jawaban salah, lubang masih terkunci!');
             }
             return;
           }
   
           if (h.boltId === null && selectedBoltId !== null) {
             const bolt = getBoltById(selectedBoltId);
             if (bolt) {
               moveBoltToHole(bolt, 'top', i);
             }
           }
           return;
         }
       }
   
       // 3. Cek apakah user mengetuk lubang kosong di grid papan (yang tidak tertutup bilah kayu)
       if (selectedBoltId !== null) {
         for (let i = 0; i < boardNodes.length; i++) {
           const node = boardNodes[i];
           const dist = Math.hypot(px - node.x, py - node.y);
           if (dist <= node.r + 10 && node.boltId === null) {
             if (!isBoardNodeBlockedByPlank(node)) {
               const bolt = getBoltById(selectedBoltId);
               if (bolt) {
                 moveBoltToHole(bolt, 'board', i);
               }
             } else {
               app.toast('Lubang tertutup bilah kayu! Lepas bilahnya dulu.');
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
     // TOOLBAR BANTUAN & KUSTOMISASI (WAJIB JAWAB SOAL SKD)
     // =========================================================
     function setupToolbar() {
       app.setToolbar([
         {
           label: '➕ Lubang (Soal)',
           className: 'ai-req',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '➕ TAMBAH LUBANG BAUT EKSTRA',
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
           label: '🔨 Buang Baut (Soal)',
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
               app.toast('🔨 Mode Hapus Aktif: Tap 1 baut mana saja untuk membuangnya!');
             } else {
               app.toast('Jawaban belum tepat!');
             }
           }
         },
         {
           label: '🎨 Tema & Struktur (Soal)',
           className: 'primary-tool',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '🎨 RUBAH WARNA TEMA & STRUKTUR PAPAN',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               const theme = app.cycleTheme(true);
               const nextVar = (structureVariant + 1) % 4;
               buildLevel(level, nextVar);
               app.toast('🎨 Tema: ' + theme.name + ' & Struktur Baru!');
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
     // PARTIKEL & LOOP ANIMASI
     // =========================================================
     function spawnParticles(x, y, color, count) {
       for (let i = 0; i < count; i++) {
         const ang = Math.random() * Math.PI * 2;
         const spd = 45 + Math.random() * 140;
         particles.push({
           x: x,
           y: y,
           vx: Math.cos(ang) * spd,
           vy: Math.sin(ang) * spd,
           r: Math.random() * 3 + 1.5,
           life: 0.45,
           maxLife: 0.45,
           color: color
         });
       }
     }
   
     function update(dt) {
       // Update bilah kayu yang sedang jatuh
       for (let i = 0; i < planks.length; i++) {
         const p = planks[i];
         if (p.falling && !p.removed) {
           p.vy += 980 * dt;
           p.y += p.vy * dt;
           p.x += p.vx * dt;
           p.angle += p.vAngle * dt;
           if (p.y > height + 120) {
             p.removed = true;
           }
         }
       }
   
       // Update partikel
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
   
       // Latar belakang meja kayu gelap berpadu aksen tema
       const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
       bgGrad.addColorStop(0, pal.bg2);
       bgGrad.addColorStop(1, pal.bg);
       ctx.fillStyle = bgGrad;
       ctx.fillRect(0, 0, width, height);
   
       // Papan Utama Kayu Hangat (mirip referensi IMG_9840)
       ctx.save();
       ctx.shadowColor = 'rgba(0,0,0,0.6)';
       ctx.shadowBlur = 18;
       ctx.shadowOffsetY = 8;
   
       const woodGrad = ctx.createLinearGradient(board.x, board.y, board.x + board.w, board.y + board.h);
       woodGrad.addColorStop(0, '#eab676');
       woodGrad.addColorStop(0.5, '#dfa15c');
       woodGrad.addColorStop(1, '#c8843e');
       ctx.fillStyle = woodGrad;
       roundRect(ctx, board.x, board.y, board.w, board.h, 16);
       ctx.fill();
       ctx.restore();
   
       // Bingkai luar papan
       ctx.strokeStyle = '#78350f';
       ctx.lineWidth = 3;
       roundRect(ctx, board.x, board.y, board.w, board.h, 16);
       ctx.stroke();
   
       // Serat kayu halus horizontal pada papan
       ctx.strokeStyle = 'rgba(120, 53, 15, 0.12)';
       ctx.lineWidth = 1;
       for (let wy = board.y + 16; wy < board.y + board.h - 10; wy += 14) {
         ctx.beginPath();
         ctx.moveTo(board.x + 8, wy);
         ctx.lineTo(board.x + board.w - 8, wy);
         ctx.stroke();
       }
   
       // Garis pemisah area lubang atas & area bilah
       const dividerY = board.y + 58;
       ctx.strokeStyle = 'rgba(120, 53, 15, 0.28)';
       ctx.lineWidth = 1.5;
       ctx.beginPath();
       ctx.moveTo(board.x + 12, dividerY);
       ctx.lineTo(board.x + board.w - 12, dividerY);
       ctx.stroke();
   
       // Gambar Lubang-Lubang Atas
       topHoles.forEach(function (h) {
         drawHole(h.x, h.y, h.r, h.locked);
       });
   
       // Gambar Lubang-Lubang Grid di Papan
       boardNodes.forEach(function (node) {
         drawHole(node.x, node.y, node.r, false);
       });
   
       // Gambar Bilah Kayu (Horizontal dulu baru Vertikal agar efek anyaman jelas)
       const orderedPlanks = planks.slice().sort(function (a, b) {
         if (a.falling !== b.falling) return a.falling ? 1 : -1;
         return a.orientation === 'H' ? -1 : 1;
       });
   
       orderedPlanks.forEach(function (p) {
         if (p.removed) return;
         drawPlank(p);
       });
   
       // Gambar Semua Baut Silang (X)
       bolts.forEach(function (b) {
         const isSelected = b.id === selectedBoltId;
         drawBolt(b, isSelected);
       });
   
       // Banner indikator jika Mode Buang Baut aktif
       if (removeBoltArmed) {
         ctx.fillStyle = 'rgba(239, 68, 68, 0.92)';
         roundRect(ctx, board.x + 20, board.y + board.h - 34, board.w - 40, 26, 8);
         ctx.fill();
         ctx.fillStyle = '#fff';
         ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
         ctx.textAlign = 'center';
         ctx.fillText('🔨 TAP BAUT MANA SAJA UNTUK MEMBUANGNYA', board.x + board.w / 2, board.y + board.h - 17);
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
   
     function drawHole(x, y, r, isLocked) {
       ctx.save();
       ctx.beginPath();
       ctx.arc(x, y, r, 0, Math.PI * 2);
       ctx.fillStyle = isLocked ? 'rgba(255, 255, 255, 0.35)' : '#451a03';
       ctx.fill();
   
       // Inner shadow ring
       ctx.lineWidth = 2;
       ctx.strokeStyle = isLocked ? '#92400e' : '#290f02';
       ctx.stroke();
   
       if (isLocked) {
         // Lencana tanda + pada lubang terkunci
         ctx.fillStyle = '#dc2626';
         ctx.beginPath();
         ctx.arc(x + r * 0.65, y - r * 0.65, 6.5, 0, Math.PI * 2);
         ctx.fill();
   
         ctx.strokeStyle = '#fff';
         ctx.lineWidth = 1.8;
         ctx.beginPath();
         ctx.moveTo(x + r * 0.65 - 3, y - r * 0.65);
         ctx.lineTo(x + r * 0.65 + 3, y - r * 0.65);
         ctx.moveTo(x + r * 0.65, y - r * 0.65 - 3);
         ctx.lineTo(x + r * 0.65, y - r * 0.65 + 3);
         ctx.stroke();
       }
       ctx.restore();
     }
   
     function drawPlank(p) {
       ctx.save();
       const cx = p.x + p.w / 2;
       const cy = p.y + p.h / 2;
       ctx.translate(cx, cy);
       if (p.angle !== 0) ctx.rotate(p.angle);
   
       const rx = -p.w / 2;
       const ry = -p.h / 2;
       const radius = Math.min(p.w, p.h) * 0.42;
   
       // Bayangan bilah
       ctx.shadowColor = 'rgba(0,0,0,0.42)';
       ctx.shadowBlur = 7;
       ctx.shadowOffsetY = 4;
   
       ctx.fillStyle = p.style.fill;
       roundRect(ctx, rx, ry, p.w, p.h, radius);
       ctx.fill();
       ctx.shadowBlur = 0;
       ctx.shadowOffsetY = 0;
   
       // Garis tepi bilah
       ctx.strokeStyle = p.style.edge;
       ctx.lineWidth = 2;
       roundRect(ctx, rx, ry, p.w, p.h, radius);
       ctx.stroke();
   
       // Kilau highlight kayu di sisi atas/kiri
       ctx.strokeStyle = p.style.grain;
       ctx.lineWidth = 1.5;
       if (p.orientation === 'H') {
         ctx.beginPath();
         ctx.moveTo(rx + radius, ry + 3.5);
         ctx.lineTo(rx + p.w - radius, ry + 3.5);
         ctx.stroke();
       } else {
         ctx.beginPath();
         ctx.moveTo(rx + 3.5, ry + radius);
         ctx.lineTo(rx + 3.5, ry + p.h - radius);
         ctx.stroke();
       }
   
       ctx.restore();
     }
   
     function drawBolt(b, isSelected) {
       ctx.save();
       const liftY = isSelected ? -5 : 0;
       const drawR = isSelected ? b.r * 1.14 : b.r;
   
       if (isSelected) {
         // Cincin seleksi menyala
         ctx.beginPath();
         ctx.arc(b.x, b.y + liftY, drawR + 4.5, 0, Math.PI * 2);
         ctx.strokeStyle = '#38bdf8';
         ctx.lineWidth = 2.5;
         ctx.stroke();
       }
   
       // Kepala baut logam keemasan
       ctx.shadowColor = 'rgba(0,0,0,0.5)';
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
       ctx.lineWidth = 1.6;
       ctx.stroke();
   
       // Tanda silang obeng (X) di tengah baut
       ctx.translate(b.x, b.y + liftY);
       ctx.rotate(b.spinAngle + Math.PI / 4);
       const arm = drawR * 0.48;
       ctx.strokeStyle = '#451a03';
       ctx.lineWidth = 2.4;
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
     // LOOP & LIFECYCLE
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
   
     function start() {
       const setup = app.useCanvasMode();
       canvas = setup.canvas;
       ctx = setup.ctx;
       width = setup.width;
       height = setup.height;
   
       app.clearTouchControls();
       score = 0;
       buildLevel(1, 0);
   
       canvas.addEventListener('pointerdown', onPointerDown);
   
       lastTime = performance.now();
       isPaused = false;
       isDestroyed = false;
       rafId = requestAnimationFrame(loop);
   
       app.toast('Tap baut lalu tap lubang kosong atas untuk melepas papan!');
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
   
     return { start: start, pause: pause, resume: resume, destroy: destroy };
   };