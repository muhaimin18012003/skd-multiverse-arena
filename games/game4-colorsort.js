/* =========================================================
   GAME 4: BAUT WARNA-WARNI ULTRASULIT (NUT SORT UNLIMITED)
   FIXED:
   - Anti-oversize + dukungan onResize (baris 1-3 tampil utuh)
   - Tap responsif (tidak nyangkut saat animasi mur terbang)
   - Ikon vektor bersih di setiap mur (bebas bug emoji HP)
   - Panah petunjuk animasi & dudukan baut ekstra berfungsi penuh
   ========================================================= */

   window.GameModules = window.GameModules || {};

   window.GameModules.colorsort = function (app) {
     let canvas, ctx, width, height;
     let rafId = null;
     let lastTime = 0;
     let isPaused = false;
     let isDestroyed = false;
     let isAdvancing = false;
   
     // State Level & Skor
     let level = 1;
     let score = 0;
     let structureVariant = 0; // 0: Klasik ULTRASULIT, 1: Mode Misteri (?), 2: Padat Ekstrem
     let capacity = 5;         // Jumlah mur per tiang (5 sampai 7)
     let maxExtraSlots = 3;    // Maksimal 3 dudukan baut tambahan per level
     let addedExtraSlots = 0;
   
     // Data Tiang Baut & Mur
     let bolts = [];
     let activePalette = [];
     let selectedBoltIdx = -1;
     let moveHistory = [];
     let hintMove = null; // { from, to, timer }
     let flyingNuts = [];
     let particles = [];
     let pulseTime = 0;
   
     // Koleksi 12 Warna Mur Heksagonal + Jenis Simbol Vektor
     const MASTER_NUT_COLORS = [
       { id: 0, name: 'Oranye', top: '#fb923c', face: '#f97316', dark: '#c2410c', symbol: 'bolt' },
       { id: 1, name: 'Biru Langit', top: '#38bdf8', face: '#0ea5e9', dark: '#0369a1', symbol: 'diamond' },
       { id: 2, name: 'Hijau Limau', top: '#a3e635', face: '#84cc16', dark: '#4d7c0f', symbol: 'triangle' },
       { id: 3, name: 'Merah Muda', top: '#f472b6', face: '#ec4899', dark: '#be185d', symbol: 'crown' },
       { id: 4, name: 'Ungu', top: '#c084fc', face: '#a855f7', dark: '#7e22ce', symbol: 'moon' },
       { id: 5, name: 'Kuning Emas', top: '#fde047', face: '#eab308', dark: '#a16207', symbol: 'sun' },
       { id: 6, name: 'Merah Rubi', top: '#f87171', face: '#ef4444', dark: '#b91c1c', symbol: 'heart' },
       { id: 7, name: 'Hijau Zamrud', top: '#4ade80', face: '#16a34a', dark: '#15803d', symbol: 'plus' },
       { id: 8, name: 'Biru Cobalt', top: '#60a5fa', face: '#2563eb', dark: '#1d4ed8', symbol: 'ring' },
       { id: 9, name: 'Cokelat Kayu', top: '#d97706', face: '#92400e', dark: '#5c2606', symbol: 'square' },
       { id: 10, name: 'Toska', top: '#2dd4bf', face: '#14b8a6', dark: '#0f766e', symbol: 'star' },
       { id: 11, name: 'Indigo', top: '#818cf8', face: '#6366f1', dark: '#4338ca', symbol: 'cross' }
     ];
   
     // =========================================================
     // UTILITAS ACAK & GENERATOR LEVEL ULTRASULIT UNLIMITED
     // =========================================================
     function shuffleArray(arr) {
       const a = arr.slice();
       for (let i = a.length - 1; i > 0; i--) {
         const j = Math.floor(Math.random() * (i + 1));
         const tmp = a[i];
         a[i] = a[j];
         a[j] = tmp;
       }
       return a;
     }
   
     function buildLevel(targetLevel, variantOverride) {
       level = targetLevel;
       if (typeof variantOverride === 'number') {
         structureVariant = ((variantOverride % 3) + 3) % 3;
       } else {
         structureVariant = (level - 1) % 3;
       }
   
       selectedBoltIdx = -1;
       moveHistory = [];
       hintMove = null;
       flyingNuts = [];
       particles = [];
       addedExtraSlots = 0;
   
       // Skala kesulitan ULTRASULIT yang bertahap dan menantang
       let numColors = Math.min(10, 6 + Math.floor(level / 2));
       capacity = level === 1 ? 5 : level <= 3 ? 6 : 7;
   
       if (structureVariant === 2) {
         numColors = Math.min(10, numColors + 1);
       }
   
       // Acak warna mur setiap level atau saat ganti tema
       activePalette = shuffleArray(MASTER_NUT_COLORS).slice(0, numColors);
   
       // Buat pool mur dan acak hingga tidak ada tiang yang langsung satu warna
       const pool = [];
       for (let c = 0; c < numColors; c++) {
         for (let k = 0; k < capacity; k++) {
           pool.push(c);
         }
       }
   
       let stacks = [];
       for (let attempt = 0; attempt < 30; attempt++) {
         const shuffled = shuffleArray(pool);
         stacks = [];
         let hasEasyStack = false;
   
         for (let i = 0; i < numColors; i++) {
           const colNuts = shuffled.slice(i * capacity, (i + 1) * capacity);
           const allSame = colNuts.every(function (v) {
             return v === colNuts[0];
           });
           if (allSame) {
             hasEasyStack = true;
             break;
           }
           stacks.push(colNuts);
         }
         if (!hasEasyStack) break;
       }
   
       bolts = [];
       const isMysteryMode = structureVariant === 1;
   
       stacks.forEach(function (colNuts, idx) {
         const nutsObj = colNuts.map(function (cIdx, pos) {
           const revealed = !isMysteryMode || pos >= colNuts.length - 2;
           return { colorIdx: cIdx, revealed: revealed };
         });
         bolts.push(createBoltObj(idx, nutsObj, false));
       });
   
       // 2 tiang baut kosong utama + 1 dudukan pendek terkunci (+ BAUT)
       bolts.push(createBoltObj(bolts.length, [], false));
       bolts.push(createBoltObj(bolts.length, [], false));
       bolts.push(createBoltObj(bolts.length, [], true));
   
       layoutBolts();
       app.updateHUD({ level: level, score: score });
       setupToolbar();
   
       const modeName =
         structureVariant === 0
           ? 'ULTRASULIT Klasik'
           : structureVariant === 1
           ? 'ULTRASULIT Misteri (?)'
           : 'ULTRASULIT Padat';
       app.toast('🔩 Lv.' + level + ' • ' + modeName + ' (' + numColors + ' Warna × ' + capacity + ')');
     }
   
     function createBoltObj(id, nuts, lockedStub) {
       return {
         id: id,
         nuts: nuts,
         lockedStub: lockedStub,
         x: 0,
         y: 0,
         w: 0,
         h: 0,
         rodTop: 0,
         rodBottom: 0,
         nutStep: 14,
         nutW: 36
       };
     }
   
     // =========================================================
     // TATA LETAK PROPORSIONAL ANTI-OVERSIZE (PASTI MUAT DI HP)
     // =========================================================
     function layoutBolts() {
       const total = bolts.length;
       const rows = total <= 8 ? 2 : 3;
       const colsPerRow = Math.ceil(total / rows);
   
       const topHeaderH = 24;
       const padX = 10;
       const padBot = 8;
       const availW = Math.max(200, width - padX * 2);
       const availH = Math.max(180, height - topHeaderH - padBot);
   
       const rowH = availH / rows;
       const slotW = availW / colsPerRow;
   
       bolts.forEach(function (b, idx) {
         const r = Math.floor(idx / colsPerRow);
         const itemsInThisRow = r === rows - 1 ? total - r * colsPerRow : colsPerRow;
         const c = idx - r * colsPerRow;
   
         const rowTotalW = itemsInThisRow * slotW;
         const startX = (width - rowTotalW) / 2;
   
         b.x = startX + c * slotW + slotW / 2;
         b.w = Math.min(56, slotW * 0.84);
         b.h = rowH - 6;
         b.y = topHeaderH + r * rowH + 3;
   
         // Ruang aman atas 16px (untuk mur terangkat & centang selesai) & bawah 12px (piringan dasar)
         b.rodTop = b.y + 16;
         b.rodBottom = b.y + b.h - 12;
   
         const usableRodH = Math.max(40, b.rodBottom - b.rodTop - 10);
         b.nutStep = Math.max(8.5, Math.min(17.5, usableRodH / capacity));
         b.nutW = Math.max(26, Math.min(44, b.w * 0.84));
       });
     }
   
     // =========================================================
     // ATURAN PERMAINAN, PERPINDAHAN MUR & UNDO
     // =========================================================
     function isBoltCompleted(bolt) {
       if (bolt.lockedStub || bolt.nuts.length !== capacity) return false;
       const first = bolt.nuts[0].colorIdx;
       return bolt.nuts.every(function (n) {
         return n.colorIdx === first && n.revealed;
       });
     }
   
     function revealTopNut(bolt) {
       if (bolt.nuts.length > 0) {
         bolt.nuts[bolt.nuts.length - 1].revealed = true;
       }
     }
   
     function countMovableGroup(bolt) {
       if (bolt.nuts.length === 0) return 0;
       const topColor = bolt.nuts[bolt.nuts.length - 1].colorIdx;
       let count = 0;
       for (let i = bolt.nuts.length - 1; i >= 0; i--) {
         if (bolt.nuts[i].revealed && bolt.nuts[i].colorIdx === topColor) {
           count++;
         } else {
           break;
         }
       }
       return count;
     }
   
     function canTransfer(fromIdx, toIdx) {
       if (fromIdx === toIdx) return false;
       const src = bolts[fromIdx];
       const dst = bolts[toIdx];
       if (!src || !dst || src.lockedStub || dst.lockedStub) return false;
       if (src.nuts.length === 0 || isBoltCompleted(src)) return false;
       if (dst.nuts.length >= capacity) return false;
   
       const topSrc = src.nuts[src.nuts.length - 1];
       if (dst.nuts.length === 0) return true;
       const topDst = dst.nuts[dst.nuts.length - 1];
       return topSrc.colorIdx === topDst.colorIdx;
     }
   
     function getNutCenterY(bolt, stackPos) {
       return bolt.rodBottom - 6 - stackPos * bolt.nutStep - bolt.nutStep * 0.45;
     }
   
     function performTransfer(fromIdx, toIdx) {
       const src = bolts[fromIdx];
       const dst = bolts[toIdx];
   
       const availableSpace = capacity - dst.nuts.length;
       const groupSize = countMovableGroup(src);
       const moveCount = Math.min(availableSpace, groupSize);
       if (moveCount <= 0) return false;
   
       const revealedBefore = src.nuts.map(function (n) {
         return n.revealed;
       });
   
       for (let k = 0; k < moveCount; k++) {
         const startY = getNutCenterY(src, src.nuts.length - 1);
         const nut = src.nuts.pop();
         const targetSlot = dst.nuts.length;
         const endY = getNutCenterY(dst, targetSlot);
         dst.nuts.push(nut);
   
         flyingNuts.push({
           colorIdx: nut.colorIdx,
           startX: src.x,
           startY: startY - 10,
           endX: dst.x,
           endY: endY,
           nutW: dst.nutW,
           nutH: dst.nutStep,
           t: -k * 0.08,
           duration: 0.2,
           dstIdx: toIdx,
           dstStackPos: targetSlot
         });
       }
   
       revealTopNut(src);
       hintMove = null;
       selectedBoltIdx = -1;
   
       moveHistory.push({
         fromIdx: fromIdx,
         toIdx: toIdx,
         count: moveCount,
         prevSrcRevealed: revealedBefore
       });
       if (moveHistory.length > 60) moveHistory.shift();
   
       if (isBoltCompleted(dst)) {
         score += 60 * level;
         const col = activePalette[dst.nuts[0].colorIdx];
         spawnParticles(dst.x, dst.rodTop + 8, col.top, 22);
         app.updateHUD({ level: level, score: score });
         app.toast('✨ 1 Tiang ' + col.name + ' Selesai!');
       }
   
       checkVictoryOrDeadlock();
       return true;
     }
   
     function executeUndo() {
       if (moveHistory.length === 0) {
         app.toast('Belum ada langkah untuk dibatalkan!');
         return;
       }
       flyingNuts = [];
       const last = moveHistory.pop();
       const src = bolts[last.fromIdx];
       const dst = bolts[last.toIdx];
   
       for (let i = 0; i < last.count; i++) {
         if (dst.nuts.length > 0) {
           src.nuts.push(dst.nuts.pop());
         }
       }
       if (last.prevSrcRevealed) {
         for (let i = 0; i < src.nuts.length; i++) {
           if (typeof last.prevSrcRevealed[i] === 'boolean') {
             src.nuts[i].revealed = last.prevSrcRevealed[i];
           }
         }
       }
       selectedBoltIdx = -1;
       hintMove = null;
     }
   
     // =========================================================
     // SMART HINT (PETUNJUK) & TAMBAH DUDUKAN BAUT
     // =========================================================
     function computeBestHint() {
       let bestMove = null;
       let bestScore = -999;
   
       for (let i = 0; i < bolts.length; i++) {
         const src = bolts[i];
         if (src.lockedStub || src.nuts.length === 0 || isBoltCompleted(src)) continue;
   
         const srcGroup = countMovableGroup(src);
         const srcAllSame = srcGroup === src.nuts.length;
   
         for (let j = 0; j < bolts.length; j++) {
           if (!canTransfer(i, j)) continue;
           const dst = bolts[j];
   
           // Hindari memindah tiang satu warna utuh ke tiang kosong (sia-sia)
           if (srcAllSame && dst.nuts.length === 0) continue;
   
           let moveScore = 0;
           const space = capacity - dst.nuts.length;
           const actualMove = Math.min(space, srcGroup);
   
           if (dst.nuts.length > 0) {
             const dstGroup = countMovableGroup(dst);
             const dstAllSame = dstGroup === dst.nuts.length;
             if (dstAllSame && dst.nuts.length + actualMove === capacity) {
               moveScore += 130;
             } else if (dstAllSame) {
               moveScore += 70 + actualMove * 10;
             } else {
               moveScore += 30 + actualMove * 6;
             }
             if (src.nuts.length === actualMove) moveScore += 35;
             else if (
               src.nuts[src.nuts.length - actualMove - 1] &&
               !src.nuts[src.nuts.length - actualMove - 1].revealed
             ) {
               moveScore += 45;
             }
           } else {
             moveScore += 15 + (src.nuts.length - srcGroup) * 5;
             if (
               src.nuts[src.nuts.length - srcGroup - 1] &&
               !src.nuts[src.nuts.length - srcGroup - 1].revealed
             ) {
               moveScore += 35;
             }
           }
   
           if (moveScore > bestScore) {
             bestScore = moveScore;
             bestMove = { from: i, to: j, timer: 5.0 };
           }
         }
       }
   
       return bestMove;
     }
   
     function unlockExtraBoltStand() {
       const stub = bolts.find(function (b) {
         return b.lockedStub;
       });
       if (stub) {
         stub.lockedStub = false;
         addedExtraSlots++;
         spawnParticles(stub.x, stub.rodBottom - 16, '#fbbf24', 24);
   
         if (addedExtraSlots < maxExtraSlots && bolts.length < 15) {
           bolts.push(createBoltObj(bolts.length, [], true));
         }
         layoutBolts();
         app.toast('🔓 1 Dudukan Baut Kosong Berhasil Ditambahkan!');
         return true;
       }
       app.toast('Maksimal dudukan baut ekstra sudah aktif di level ini!');
       return false;
     }
   
     async function checkVictoryOrDeadlock() {
       const allDone = bolts.every(function (b) {
         if (b.lockedStub || b.nuts.length === 0) return true;
         return isBoltCompleted(b);
       });
   
       if (allDone && !isAdvancing) {
         isAdvancing = true;
         score += 220 * level;
         app.updateHUD({ level: level, score: score });
         app.toast('🏆 Semua Baut Tersusun Sempurna!');
   
         setTimeout(async function () {
           if (isDestroyed) return;
           const ok = await app.askQuiz({
             reason: '🏆 LEVEL ' + level + ' SELESAI! Jawab Soal untuk Naik Level ' + (level + 1),
             level: level + 1
           });
           isAdvancing = false;
           if (isDestroyed) return;
   
           if (ok) {
             app.cycleTheme(true);
             buildLevel(level + 1);
           } else {
             app.toast('Jawaban belum tepat! Coba lagi susunan baru level ini.');
             buildLevel(level, (structureVariant + 1) % 3);
           }
         }, 600);
         return;
       }
   
       // Cek apakah masih ada langkah valid; jika buntu, beritahu user dengan ramah
       const anyValid = computeBestHint();
       if (!anyValid) {
         app.toast('⚠️ Langkah buntu! Gunakan Batal atau ➕ Tambah Baut (Soal).');
       }
     }
   
     // =========================================================
     // INTERAKSI TAP / KLIK (RESPONSIF TANPA NYANGKUT)
     // =========================================================
     async function handleTap(clientX, clientY) {
       if (isPaused || isAdvancing) return;
   
       // Jika animasi sebelumnya belum selesai, selesaikan instan agar tap tidak hilang
       if (flyingNuts.length > 0) {
         flyingNuts = [];
       }
   
       const rect = canvas.getBoundingClientRect();
       const px = clientX - rect.left;
       const py = clientY - rect.top;
   
       let hitIdx = -1;
       for (let i = 0; i < bolts.length; i++) {
         const b = bolts[i];
         if (px >= b.x - b.w * 0.6 && px <= b.x + b.w * 0.6 && py >= b.y && py <= b.y + b.h) {
           hitIdx = i;
           break;
         }
       }
       if (hitIdx === -1) {
         selectedBoltIdx = -1;
         return;
       }
   
       const clicked = bolts[hitIdx];
   
       if (clicked.lockedStub) {
         const ok = await app.askQuiz({
           reason: '➕ TAMBAH DUDUKAN BAUT EKSTRA',
           level: level
         });
         if (!isDestroyed && ok) {
           unlockExtraBoltStand();
         } else if (!isDestroyed) {
           app.toast('Jawaban belum tepat, dudukan baut masih terkunci!');
         }
         return;
       }
   
       if (selectedBoltIdx === -1) {
         if (clicked.nuts.length > 0 && !isBoltCompleted(clicked)) {
           selectedBoltIdx = hitIdx;
         }
       } else if (selectedBoltIdx === hitIdx) {
         selectedBoltIdx = -1;
       } else {
         if (canTransfer(selectedBoltIdx, hitIdx)) {
           performTransfer(selectedBoltIdx, hitIdx);
         } else if (clicked.nuts.length > 0 && !isBoltCompleted(clicked)) {
           // Langsung pindah pilihan ke tiang yang diklik agar tidak terasa macet
           selectedBoltIdx = hitIdx;
         } else {
           app.toast('Warna tidak cocok atau tiang baut sudah penuh!');
           selectedBoltIdx = -1;
         }
       }
     }
   
     function onPointerDown(e) {
       e.preventDefault();
       const cx = e.touches ? e.touches[0].clientX : e.clientX;
       const cy = e.touches ? e.touches[0].clientY : e.clientY;
       handleTap(cx, cy);
     }
   
     // =========================================================
     // TOOLBAR BANTUAN & KUSTOMISASI
     // =========================================================
     function setupToolbar() {
       app.setToolbar([
         {
           label: '💡 Petunjuk (Soal)',
           className: 'ai-req',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '💡 AKTIFKAN PETUNJUK LANGKAH TERBAIK',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               const best = computeBestHint();
               if (best) {
                 hintMove = best;
                 selectedBoltIdx = best.from;
                 app.toast('💡 Pindahkan mur dari tiang HIJAU ke tiang KUNING!');
               } else {
                 app.toast('Langkah buntu! Gunakan ➕ Tambah Baut (Soal).');
               }
             } else {
               app.toast('Jawaban belum tepat!');
             }
           }
         },
         {
           label: '➕ Baut (Soal)',
           className: 'ai-req',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '➕ TAMBAH 1 DUDUKAN BAUT KOSONG',
               level: level
             });
             if (!isDestroyed && ok) {
               unlockExtraBoltStand();
             } else if (!isDestroyed) {
               app.toast('Jawaban belum tepat!');
             }
           }
         },
         {
           label: '↩ Batal',
           className: '',
           onClick: function () {
             executeUndo();
           }
         },
         {
           label: '🎨 Tema (Soal)',
           className: 'primary-tool',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '🎨 RUBAH WARNA TEMA, WARNA MUR & STRUKTUR',
               level: level
             });
             if (isDestroyed) return;
             if (ok) {
               const t = app.cycleTheme(true);
               buildLevel(level, (structureVariant + 1) % 3);
               app.toast('🎨 Tema: ' + t.name + ' & Warna Mur Baru!');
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
               reason: '⏭ NAIK KE LEVEL ' + (level + 1) + ' (ULTRASULIT)',
               level: level + 1
             });
             if (isDestroyed) return;
             if (ok) {
               app.cycleTheme(true);
               buildLevel(level + 1);
             } else {
               app.toast('Jawab benar dulu untuk naik level!');
             }
           }
         }
       ]);
     }
   
     // =========================================================
     // RENDER UTILITAS AMAN (TANPA DEPENDENSI CTX.ROUNDRECT)
     // =========================================================
     function pathRoundRect(x, y, w, h, r) {
       const rad = Math.min(r, w / 2, h / 2);
       ctx.beginPath();
       ctx.moveTo(x + rad, y);
       ctx.lineTo(x + w - rad, y);
       ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
       ctx.lineTo(x + w, y + h - rad);
       ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
       ctx.lineTo(x + rad, y + h);
       ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
       ctx.lineTo(x, y + rad);
       ctx.quadraticCurveTo(x, y, x + rad, y);
       ctx.closePath();
     }
   
     function drawNutSymbol(symbol, cx, cy, sz) {
       ctx.save();
       ctx.translate(cx, cy);
       ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
       ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
       ctx.lineWidth = Math.max(1.2, sz * 0.22);
       ctx.lineCap = 'round';
       ctx.lineJoin = 'round';
   
       const r = sz * 0.44;
       ctx.beginPath();
       if (symbol === 'diamond') {
         ctx.moveTo(0, -r);
         ctx.lineTo(r, 0);
         ctx.lineTo(0, r);
         ctx.lineTo(-r, 0);
         ctx.closePath();
         ctx.fill();
       } else if (symbol === 'triangle') {
         ctx.moveTo(0, -r);
         ctx.lineTo(r, r * 0.85);
         ctx.lineTo(-r, r * 0.85);
         ctx.closePath();
         ctx.fill();
       } else if (symbol === 'square') {
         ctx.fillRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56);
       } else if (symbol === 'ring') {
         ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
         ctx.stroke();
       } else if (symbol === 'plus') {
         ctx.moveTo(-r * 0.8, 0);
         ctx.lineTo(r * 0.8, 0);
         ctx.moveTo(0, -r * 0.8);
         ctx.lineTo(0, r * 0.8);
         ctx.stroke();
       } else if (symbol === 'cross') {
         ctx.moveTo(-r * 0.7, -r * 0.7);
         ctx.lineTo(r * 0.7, r * 0.7);
         ctx.moveTo(r * 0.7, -r * 0.7);
         ctx.lineTo(-r * 0.7, r * 0.7);
         ctx.stroke();
       } else if (symbol === 'bolt') {
         ctx.moveTo(r * 0.2, -r);
         ctx.lineTo(-r * 0.55, r * 0.1);
         ctx.lineTo(r * 0.05, r * 0.1);
         ctx.lineTo(-r * 0.2, r);
         ctx.lineTo(r * 0.55, -r * 0.1);
         ctx.lineTo(-r * 0.05, -r * 0.1);
         ctx.closePath();
         ctx.fill();
       } else if (symbol === 'heart') {
         ctx.moveTo(0, r * 0.85);
         ctx.bezierCurveTo(-r * 1.2, r * 0.1, -r * 1.1, -r * 0.9, 0, -r * 0.3);
         ctx.bezierCurveTo(r * 1.1, -r * 0.9, r * 1.2, r * 0.1, 0, r * 0.85);
         ctx.fill();
       } else if (symbol === 'crown') {
         ctx.moveTo(-r, r * 0.65);
         ctx.lineTo(-r, -r * 0.45);
         ctx.lineTo(-r * 0.35, r * 0.1);
         ctx.lineTo(0, -r * 0.7);
         ctx.lineTo(r * 0.35, r * 0.1);
         ctx.lineTo(r, -r * 0.45);
         ctx.lineTo(r, r * 0.65);
         ctx.closePath();
         ctx.fill();
       } else if (symbol === 'moon') {
         ctx.arc(0, 0, r * 0.82, 0.4, Math.PI * 1.75);
         ctx.arc(r * 0.3, -r * 0.1, r * 0.62, Math.PI * 1.65, 0.5, true);
         ctx.closePath();
         ctx.fill();
       } else if (symbol === 'sun') {
         ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
         ctx.fill();
         ctx.beginPath();
         for (let k = 0; k < 6; k++) {
           const a = (k / 6) * Math.PI * 2;
           ctx.moveTo(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68);
           ctx.lineTo(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0);
         }
         ctx.stroke();
       } else {
         // star
         for (let k = 0; k < 10; k++) {
           const rad = k % 2 === 0 ? r : r * 0.45;
           const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
           if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
           else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
         }
         ctx.closePath();
         ctx.fill();
       }
       ctx.restore();
     }
   
     function drawNut3D(cx, cy, nutW, nutH, colorObj, revealed, isHighlighted) {
       ctx.save();
       const halfW = nutW / 2;
       const bodyH = Math.max(7.5, nutH * 0.9);
       const bodyTop = cy - bodyH * 0.45;
       const bevelX = nutW * 0.22;
   
       if (isHighlighted) {
         ctx.shadowColor = '#38bdf8';
         ctx.shadowBlur = 10;
       }
   
       const topCol = revealed ? colorObj.top : '#64748b';
       const faceCol = revealed ? colorObj.face : '#475569';
       const darkCol = revealed ? colorObj.dark : '#1e293b';
   
       // Badan utama mur heksagonal
       ctx.fillStyle = faceCol;
       pathRoundRect(cx - halfW, bodyTop, nutW, bodyH, 3.5);
       ctx.fill();
   
       // Sisi kanan lebih gelap untuk kesan 3D
       ctx.fillStyle = darkCol;
       pathRoundRect(cx + halfW - bevelX, bodyTop + 0.5, bevelX, bodyH - 1, 2.5);
       ctx.fill();
   
       // Bidang atas (top bevel cerah)
       const capRy = Math.max(2.4, Math.min(4.5, nutH * 0.24));
       ctx.fillStyle = topCol;
       ctx.beginPath();
       ctx.ellipse(cx, bodyTop + 0.5, halfW, capRy, 0, 0, Math.PI * 2);
       ctx.fill();
   
       // Lubang ulir logam di tengah atas mur
       ctx.fillStyle = '#cbd5e1';
       ctx.beginPath();
       ctx.ellipse(cx, bodyTop + 0.5, halfW * 0.24, Math.max(1.4, capRy * 0.46), 0, 0, Math.PI * 2);
       ctx.fill();
   
       // Garis tepi halus
       ctx.shadowBlur = 0;
       ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
       ctx.lineWidth = 1;
       pathRoundRect(cx - halfW, bodyTop, nutW, bodyH, 3.5);
       ctx.stroke();
   
       // Simbol vektor bersih (atau tanda ? di Mode Misteri)
       const symCx = cx - bevelX * 0.22;
       const symCy = bodyTop + bodyH * 0.56;
       if (revealed) {
         drawNutSymbol(colorObj.symbol, symCx, symCy, Math.min(bodyH * 0.85, 13));
       } else {
         ctx.fillStyle = '#f8fafc';
         ctx.font = '800 ' + Math.max(8, Math.floor(bodyH * 0.72)) + 'px sans-serif';
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText('?', symCx, symCy);
       }
   
       ctx.restore();
     }
   
     function drawBoltStand(b, idx) {
       const isSelected = idx === selectedBoltIdx;
       const isCompleted = isBoltCompleted(b);
       const isHintFrom = hintMove && hintMove.from === idx;
       const isHintTo = hintMove && hintMove.to === idx;
   
       // Aura kotak seleksi / petunjuk
       if (isSelected || isHintFrom || isHintTo) {
         ctx.save();
         const auraColor = isHintFrom ? '#22c55e' : isHintTo ? '#fbbf24' : '#38bdf8';
         ctx.strokeStyle = auraColor;
         ctx.fillStyle = isHintFrom
           ? 'rgba(34, 197, 94, 0.14)'
           : isHintTo
           ? 'rgba(251, 191, 36, 0.14)'
           : 'rgba(56, 189, 248, 0.12)';
         ctx.lineWidth = 2;
         pathRoundRect(b.x - b.w * 0.56, b.y + 1, b.w * 1.12, b.h - 2, 10);
         ctx.fill();
         ctx.stroke();
         ctx.restore();
       }
   
       // Dudukan baut pendek terkunci (+ BAUT)
       if (b.lockedStub) {
         ctx.save();
         ctx.fillStyle = '#475569';
         ctx.beginPath();
         ctx.ellipse(b.x, b.rodBottom + 1, b.w * 0.42, 6, 0, 0, Math.PI * 2);
         ctx.fill();
         ctx.fillStyle = '#64748b';
         ctx.beginPath();
         ctx.ellipse(b.x, b.rodBottom - 1.5, b.w * 0.4, 5, 0, 0, Math.PI * 2);
         ctx.fill();
   
         ctx.fillStyle = '#64748b';
         pathRoundRect(b.x - 6, b.rodBottom - 16, 12, 16, 4);
         ctx.fill();
   
         ctx.fillStyle = '#fde047';
         ctx.font = '800 9.5px "Plus Jakarta Sans", sans-serif';
         ctx.textAlign = 'center';
         ctx.fillText('➕ BAUT', b.x, b.rodBottom - 22);
         ctx.restore();
         return;
       }
   
       // 1. Piringan Dasar Metalik
       ctx.save();
       ctx.fillStyle = isCompleted ? '#15803d' : '#94a3b8';
       ctx.beginPath();
       ctx.ellipse(b.x, b.rodBottom + 1.5, b.w * 0.43, 6, 0, 0, Math.PI * 2);
       ctx.fill();
   
       ctx.fillStyle = isCompleted ? '#4ade80' : '#e2e8f0';
       ctx.beginPath();
       ctx.ellipse(b.x, b.rodBottom - 1, b.w * 0.41, 5, 0, 0, Math.PI * 2);
       ctx.fill();
   
       // 2. Batang Ulir Logam Vertikal
       const rodW = Math.max(9, Math.min(12.5, b.w * 0.23));
       const rodH = Math.max(24, b.rodBottom - b.rodTop);
       const rodGrad = ctx.createLinearGradient(b.x - rodW / 2, 0, b.x + rodW / 2, 0);
       rodGrad.addColorStop(0, '#94a3b8');
       rodGrad.addColorStop(0.45, '#f8fafc');
       rodGrad.addColorStop(1, '#64748b');
   
       ctx.fillStyle = rodGrad;
       pathRoundRect(b.x - rodW / 2, b.rodTop, rodW, rodH, 4.5);
       ctx.fill();
   
       // Garis ulir horizontal
       ctx.strokeStyle = 'rgba(71, 85, 105, 0.48)';
       ctx.lineWidth = 1.1;
       for (let ty = b.rodTop + 4; ty < b.rodBottom - 4; ty += 4.2) {
         ctx.beginPath();
         ctx.moveTo(b.x - rodW / 2 + 1, ty);
         ctx.lineTo(b.x + rodW / 2 - 1, ty + 1);
         ctx.stroke();
       }
       ctx.restore();
   
       // 3. Mur yang Terpasang (dari bawah ke atas)
       const groupTopCount = isSelected ? countMovableGroup(b) : 0;
   
       for (let i = 0; i < b.nuts.length; i++) {
         const stillFlying = flyingNuts.some(function (fn) {
           return fn.dstIdx === idx && fn.dstStackPos === i;
         });
         if (stillFlying) continue;
   
         const nut = b.nuts[i];
         const cy = getNutCenterY(b, i);
         const isLifted = isSelected && i >= b.nuts.length - groupTopCount;
         const liftOffset = isLifted ? -9 - Math.sin(pulseTime * 8) * 1.8 : 0;
   
         drawNut3D(
           b.x,
           cy + liftOffset,
           b.nutW,
           b.nutStep,
           activePalette[nut.colorIdx],
           nut.revealed,
           isLifted
         );
       }
   
       // Lencana centang selesai di puncak batang baut
       if (isCompleted) {
         ctx.save();
         ctx.fillStyle = '#22c55e';
         ctx.beginPath();
         ctx.arc(b.x, b.rodTop - 3, 7.5, 0, Math.PI * 2);
         ctx.fill();
         ctx.fillStyle = '#052e16';
         ctx.font = '800 9.5px sans-serif';
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText('✓', b.x, b.rodTop - 2.5);
         ctx.restore();
       }
     }
   
     function drawHintArrow() {
       if (!hintMove || !bolts[hintMove.from] || !bolts[hintMove.to]) return;
       const b1 = bolts[hintMove.from];
       const b2 = bolts[hintMove.to];
       const sx = b1.x;
       const sy = b1.rodTop + 6;
       const ex = b2.x;
       const ey = b2.rodTop + 6;
       const midX = (sx + ex) / 2;
       const midY = Math.min(sy, ey) - 24;
   
       ctx.save();
       ctx.strokeStyle = '#fde047';
       ctx.lineWidth = 2.5;
       ctx.setLineDash([5, 4]);
       ctx.beginPath();
       ctx.moveTo(sx, sy);
       ctx.quadraticCurveTo(midX, midY, ex, ey);
       ctx.stroke();
   
       // Kepala panah di tiang tujuan
       ctx.setLineDash([]);
       ctx.fillStyle = '#fde047';
       ctx.beginPath();
       ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
       ctx.fill();
       ctx.restore();
     }
   
     function spawnParticles(x, y, color, count) {
       for (let i = 0; i < count; i++) {
         const ang = Math.random() * Math.PI * 2;
         const spd = 40 + Math.random() * 130;
         particles.push({
           x: x,
           y: y,
           vx: Math.cos(ang) * spd,
           vy: Math.sin(ang) * spd,
           r: Math.random() * 2.8 + 1.3,
           life: 0.45,
           maxLife: 0.45,
           color: color
         });
       }
     }
   
     function update(dt) {
       pulseTime += dt;
   
       if (hintMove) {
         hintMove.timer -= dt;
         if (hintMove.timer <= 0) hintMove = null;
       }
   
       for (let i = flyingNuts.length - 1; i >= 0; i--) {
         const fn = flyingNuts[i];
         fn.t += dt;
         if (fn.t >= fn.duration) {
           flyingNuts.splice(i, 1);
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
   
       const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
       bgGrad.addColorStop(0, pal.bg2);
       bgGrad.addColorStop(1, pal.bg);
       ctx.fillStyle = bgGrad;
       ctx.fillRect(0, 0, width, height);
   
       // Header sub-badge ULTRASULIT
       ctx.fillStyle = pal.accent;
       ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
       ctx.textAlign = 'center';
       const modeTag = structureVariant === 1 ? 'ULTRASULIT • MISTERI (?)' : 'ULTRASULIT • SUSUN WARNA';
       ctx.fillText(modeTag + '  •  ' + capacity + ' MUR/TIANG', width / 2, 15);
   
       // Gambar semua tiang baut
       for (let i = 0; i < bolts.length; i++) {
         drawBoltStand(bolts[i], i);
       }
   
       // Panah petunjuk jika aktif
       drawHintArrow();
   
       // Mur yang sedang melayang berpindah tiang
       for (let i = 0; i < flyingNuts.length; i++) {
         const fn = flyingNuts[i];
         const prog = Math.max(0, Math.min(1, fn.t / fn.duration));
         const curX = fn.startX + (fn.endX - fn.startX) * prog;
         const linearY = fn.startY + (fn.endY - fn.startY) * prog;
         const arcLift = Math.sin(prog * Math.PI) * 38;
         drawNut3D(curX, linearY - arcLift, fn.nutW, fn.nutH, activePalette[fn.colorIdx], true, true);
       }
   
       // Partikel perayaan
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
   
     // =========================================================
     // ONRESIZE & LIFECYCLE
     // =========================================================
     function onResize(setup) {
       canvas = setup.canvas;
       ctx = setup.ctx;
       width = setup.width;
       height = setup.height;
       flyingNuts = [];
       layoutBolts();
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