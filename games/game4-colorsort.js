/* =========================================================
   GAME 4: BAUT WARNA-WARNI ULTRASULIT (NUT SORT UNLIMITED)
   Referensi: Tiang baut berulir 3 baris, mur heksagonal 3D
   warna-warni berikon + dudukan baut ekstra terkunci.
   - Petunjuk (Hint) & Tambah Dudukan Baut -> Wajib jawab soal SKD
   - Rubah Warna Tema & Struktur / Naik Level -> Wajib jawab soal SKD
   - Level unlimited, warna baut acak & makin sulit (termasuk Mode Misteri ?)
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
     let structureVariant = 0; // 0: Standar Ultra Sulit, 1: Mode Misteri (?), 2: Grid Padat Ekstra
     let capacity = 6;         // Jumlah mur per tiang (5 sampai 7)
     let maxExtraSlots = 2;    // Maksimal dudukan baut tambahan per level
     let addedExtraSlots = 0;
   
     // Data Tiang Baut & Mur
     // bolts: Array of { id, nuts: [{ colorId, revealed }], lockedStub: boolean, x, y, w, h, rodTop, rodBottom }
     let bolts = [];
     let activePalette = [];
     let selectedBoltIdx = -1;
     let moveHistory = [];
     let hintMove = null; // { from, to, timer }
     let flyingNuts = []; // Animasi mur terbang antar tiang
     let particles = [];
     let pulseTime = 0;
   
     // Koleksi 12 Warna Mur Heksagonal + Ikon Timbul (mirip referensi)
     const MASTER_NUT_COLORS = [
       { id: 0, name: 'Oranye', top: '#fb923c', face: '#f97316', dark: '#c2410c', icon: '⚡' },
       { id: 1, name: 'Biru Muda', top: '#38bdf8', face: '#0ea5e9', dark: '#0369a1', icon: '♦' },
       { id: 2, name: 'Hijau Limau', top: '#a3e635', face: '#84cc16', dark: '#4d7c0f', icon: '♣' },
       { id: 3, name: 'Merah Muda', top: '#f472b6', face: '#ec4899', dark: '#be185d', icon: '♛' },
       { id: 4, name: 'Ungu', top: '#c084fc', face: '#a855f7', dark: '#7e22ce', icon: '☾' },
       { id: 5, name: 'Kuning Emas', top: '#fde047', face: '#eab308', dark: '#a16207', icon: '☀' },
       { id: 6, name: 'Merah Rubi', top: '#f87171', face: '#ef4444', dark: '#b91c1c', icon: '♥' },
       { id: 7, name: 'Hijau Zamrud', top: '#4ade80', face: '#16a34a', dark: '#15803d', icon: '♠' },
       { id: 8, name: 'Biru Cobalt', top: '#60a5fa', face: '#2563eb', dark: '#1d4ed8', icon: '💧' },
       { id: 9, name: 'Cokelat Kayu', top: '#b45309', face: '#92400e', dark: '#5c2606', icon: '☁' },
       { id: 10, name: 'Toska', top: '#2dd4bf', face: '#14b8a6', dark: '#0f766e', icon: '★' },
       { id: 11, name: 'Indigo', top: '#818cf8', face: '#6366f1', dark: '#4338ca', icon: '✦' }
     ];
   
     // =========================================================
     // GENERATOR LEVEL ULTRASULIT UNLIMITED (WARNA ACAK)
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
   
       // Skala kesulitan ULTRASULIT seperti referensi (hingga 10 warna x 7 mur!)
       let numColors = Math.min(10, 6 + Math.floor((level + 1) / 2));
       capacity = level === 1 ? 5 : level <= 3 ? 6 : 7;
   
       if (structureVariant === 2) {
         // Struktur Grid Padat: lebih banyak warna tapi tetap 2 tiang kosong
         numColors = Math.min(11, numColors + 1);
       }
   
       // Acak warna baut setiap level / ganti tema agar tidak membosankan
       activePalette = shuffleArray(MASTER_NUT_COLORS).slice(0, numColors);
   
       // Bangun pool semua mur dan acak dengan entropi tinggi (tidak ada tiang langsung jadi)
       let pool = [];
       for (let c = 0; c < numColors; c++) {
         for (let k = 0; k < capacity; k++) {
           pool.push(c);
         }
       }
   
       let stacks = [];
       for (let attempt = 0; attempt < 25; attempt++) {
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
   
       // Konversi menjadi objek tiang baut
       bolts = [];
       const isMysteryMode = structureVariant === 1;
   
       stacks.forEach(function (colNuts, idx) {
         const nutsObj = colNuts.map(function (cIdx, pos) {
           // Pada Mode Misteri, mur di bawah (selain 2 teratas) disembunyikan dengan "?"
           const revealed = !isMysteryMode || pos >= colNuts.length - 2;
           return { colorIdx: cIdx, revealed: revealed };
         });
         bolts.push({
           id: idx,
           nuts: nutsObj,
           lockedStub: false,
           x: 0,
           y: 0,
           w: 0,
           h: 0,
           rodTop: 0,
           rodBottom: 0
         });
       });
   
       // Tambahkan 2 tiang baut kosong utama (mirip referensi IMG_9841)
       bolts.push({ id: bolts.length, nuts: [], lockedStub: false, x: 0, y: 0, w: 0, h: 0, rodTop: 0, rodBottom: 0 });
       bolts.push({ id: bolts.length, nuts: [], lockedStub: false, x: 0, y: 0, w: 0, h: 0, rodTop: 0, rodBottom: 0 });
   
       // Tambahkan 1 dudukan baut pendek terkunci di pojok kanan bawah (untuk Tambah Baut via Soal)
       bolts.push({ id: bolts.length, nuts: [], lockedStub: true, x: 0, y: 0, w: 0, h: 0, rodTop: 0, rodBottom: 0 });
   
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
   
     // =========================================================
     // TATA LETAK 3 BARIS PROPORSIONAL UNTUK POTRAIT
     // =========================================================
     function layoutBolts() {
       const total = bolts.length;
       const rows = total <= 8 ? 2 : 3;
       const colsPerRow = Math.ceil(total / rows);
   
       const topHeaderH = 26;
       const padX = 12;
       const padBot = 12;
       const availW = width - padX * 2;
       const availH = height - topHeaderH - padBot;
   
       const rowH = availH / rows;
       const slotW = availW / colsPerRow;
   
       bolts.forEach(function (b, idx) {
         const r = Math.floor(idx / colsPerRow);
         const itemsInThisRow = r === rows - 1 ? total - r * colsPerRow : colsPerRow;
         const c = idx - r * colsPerRow;
   
         // Pusatkan baris terakhir jika jumlah kolom lebih sedikit
         const rowTotalW = itemsInThisRow * slotW;
         const startX = (width - rowTotalW) / 2;
   
         b.x = startX + c * slotW + slotW / 2;
         b.w = Math.min(58, slotW * 0.8);
         b.h = rowH - 12;
         b.y = topHeaderH + r * rowH + 6;
         b.rodBottom = b.y + b.h - 12;
         b.rodTop = b.y + 14;
       });
     }
   
     // =========================================================
     // LOGIKA ATURAN PERMAINAN & PERPINDAHAN MUR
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
       if (src.nuts.length === 0) return false;
       if (dst.nuts.length >= capacity) return false;
   
       const topSrc = src.nuts[src.nuts.length - 1];
       if (dst.nuts.length === 0) return true;
       const topDst = dst.nuts[dst.nuts.length - 1];
       return topSrc.colorIdx === topDst.colorIdx;
     }
   
     function getNutPosition(bolt, stackPos) {
       const nutH = Math.min(20, (bolt.rodBottom - bolt.rodTop - 6) / capacity);
       return {
         x: bolt.x,
         y: bolt.rodBottom - 6 - stackPos * nutH - nutH / 2,
         h: nutH
       };
     }
   
     function performTransfer(fromIdx, toIdx) {
       const src = bolts[fromIdx];
       const dst = bolts[toIdx];
   
       const availableSpace = capacity - dst.nuts.length;
       const groupSize = countMovableGroup(src);
       const moveCount = Math.min(availableSpace, groupSize);
       if (moveCount <= 0) return false;
   
       const movedItems = [];
       const revealedBefore = src.nuts.map(function (n) {
         return n.revealed;
       });
   
       for (let k = 0; k < moveCount; k++) {
         const startPos = getNutPosition(src, src.nuts.length - 1);
         const nut = src.nuts.pop();
         const endPos = getNutPosition(dst, dst.nuts.length);
         dst.nuts.push(nut);
         movedItems.push(nut);
   
         flyingNuts.push({
           colorIdx: nut.colorIdx,
           startX: startPos.x,
           startY: startPos.y - 12,
           endX: endPos.x,
           endY: endPos.y,
           nutW: Math.min(src.w * 0.86, 46),
           nutH: endPos.h,
           t: -k * 0.14,
           duration: 0.24,
           dstIdx: toIdx,
           dstStackPos: dst.nuts.length - 1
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
   
       // Bonus skor bila satu tiang baut selesai tersusun sempurna
       if (isBoltCompleted(dst)) {
         score += 60 * level;
         const col = activePalette[dst.nuts[0].colorIdx];
         spawnParticles(dst.x, dst.rodTop + 20, col.top, 22);
         app.updateHUD({ level: level, score: score });
         app.toast('✨ 1 Tiang ' + col.name + ' Selesai!');
       }
   
       checkVictory();
       return true;
     }
   
     function executeUndo() {
       if (moveHistory.length === 0) {
         app.toast('Belum ada langkah untuk dibatalkan!');
         return;
       }
       const last = moveHistory.pop();
       const src = bolts[last.fromIdx];
       const dst = bolts[last.toIdx];
   
       for (let i = 0; i < last.count; i++) {
         if (dst.nuts.length > 0) {
           src.nuts.push(dst.nuts.pop());
         }
       }
       // Kembalikan status tersembunyi (?) seperti semula jika di Mode Misteri
       if (last.prevSrcRevealed) {
         for (let i = 0; i < src.nuts.length; i++) {
           if (typeof last.prevSrcRevealed[i] === 'boolean') {
             src.nuts[i].revealed = last.prevSrcRevealed[i];
           }
         }
       }
       selectedBoltIdx = -1;
       hintMove = null;
       flyingNuts = [];
     }
   
     // =========================================================
     // ENGINE PETUNJUK (SMART HINT) & TAMBAH DUDUKAN BAUT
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
   
           // Hindari memindahkan tiang satu warna ke tiang kosong (langkah sia-sia)
           if (srcAllSame && dst.nuts.length === 0) continue;
   
           let moveScore = 0;
           const space = capacity - dst.nuts.length;
           const actualMove = Math.min(space, srcGroup);
   
           if (dst.nuts.length > 0) {
             const dstGroup = countMovableGroup(dst);
             const dstAllSame = dstGroup === dst.nuts.length;
             // Prioritas sangat tinggi jika langsung menyelesaikan 1 tiang penuh
             if (dstAllSame && dst.nuts.length + actualMove === capacity) {
               moveScore += 120;
             } else if (dstAllSame) {
               moveScore += 65 + actualMove * 10;
             } else {
               moveScore += 30 + actualMove * 6;
             }
             // Bonus ekstra jika membuka mur misteri (?) atau mengosongkan tiang sumber
             if (src.nuts.length === actualMove) moveScore += 35;
             else if (src.nuts[src.nuts.length - actualMove - 1] && !src.nuts[src.nuts.length - actualMove - 1].revealed) {
               moveScore += 45;
             }
           } else {
             // Memindah ke tiang kosong bagus untuk membongkar tumpukan campuran
             moveScore += 15 + (src.nuts.length - srcGroup) * 4;
             if (src.nuts[src.nuts.length - srcGroup - 1] && !src.nuts[src.nuts.length - srcGroup - 1].revealed) {
               moveScore += 30;
             }
           }
   
           if (moveScore > bestScore) {
             bestScore = moveScore;
             bestMove = { from: i, to: j, timer: 4.5 };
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
         spawnParticles(stub.x, stub.rodBottom - 20, '#fbbf24', 24);
   
         // Bila masih di bawah batas maksimal ekstra, hadirkan 1 dudukan terkunci baru
         if (addedExtraSlots < maxExtraSlots && bolts.length < 15) {
           bolts.push({
             id: bolts.length,
             nuts: [],
             lockedStub: true,
             x: 0,
             y: 0,
             w: 0,
             h: 0,
             rodTop: 0,
             rodBottom: 0
           });
           layoutBolts();
         }
         app.toast('🔓 1 Dudukan Baut Kosong Berhasil Ditambahkan!');
         return true;
       }
       app.toast('Maksimal dudukan baut ekstra sudah aktif di level ini!');
       return false;
     }
   
     async function checkVictory() {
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
         }, 650);
       }
     }
   
     // =========================================================
     // INTERAKSI TAP / KLIK PADA TIANG BAUT
     // =========================================================
     async function handleTap(clientX, clientY) {
       if (isPaused || isAdvancing || flyingNuts.length > 0) return;
   
       const rect = canvas.getBoundingClientRect();
       const px = clientX - rect.left;
       const py = clientY - rect.top;
   
       let hitIdx = -1;
       for (let i = 0; i < bolts.length; i++) {
         const b = bolts[i];
         if (px >= b.x - b.w * 0.62 && px <= b.x + b.w * 0.62 && py >= b.y && py <= b.y + b.h) {
           hitIdx = i;
           break;
         }
       }
       if (hitIdx === -1) {
         selectedBoltIdx = -1;
         return;
       }
   
       const clicked = bolts[hitIdx];
   
       // Jika klik dudukan baut pendek terkunci -> langsung tawarkan kuis Tambah Dudukan Baut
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
                 app.toast('Tidak ada langkah tersisa! Gunakan Tambah Baut (Soal).');
               }
             } else {
               app.toast('Jawaban belum tepat!');
             }
           }
         },
         {
           label: '➕ Tambah Baut (Soal)',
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
           label: '🎨 Tema & Struktur (Soal)',
           className: 'primary-tool',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '🎨 RUBAH WARNA TEMA, WARNA BAUT & STRUKTUR',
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
           label: '⏭ Naik Level (Soal)',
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
     // PARTIKEL & RENDER 3D BAUT HEKSAGONAL
     // =========================================================
     function spawnParticles(x, y, color, count) {
       for (let i = 0; i < count; i++) {
         const ang = Math.random() * Math.PI * 2;
         const spd = 40 + Math.random() * 140;
         particles.push({
           x: x,
           y: y,
           vx: Math.cos(ang) * spd,
           vy: Math.sin(ang) * spd,
           r: Math.random() * 3 + 1.5,
           life: 0.5,
           maxLife: 0.5,
           color: color
         });
       }
     }
   
     function drawNut3D(cx, cy, nutW, nutH, colorObj, revealed, isHighlighted) {
       ctx.save();
       const halfW = nutW / 2;
       const halfH = nutH / 2;
   
       if (isHighlighted) {
         ctx.shadowColor = '#38bdf8';
         ctx.shadowBlur = 12;
       }
   
       const topCol = revealed ? colorObj.top : '#64748b';
       const faceCol = revealed ? colorObj.face : '#475569';
       const darkCol = revealed ? colorObj.dark : '#1e293b';
   
       // 1. Bagian depan mur heksagonal (3 bidang untuk kesan 3D)
       const bevelX = nutW * 0.22;
       // Bidang tengah depan
       ctx.fillStyle = faceCol;
       ctx.beginPath();
       ctx.roundRect(cx - halfW, cy - halfH * 0.5, nutW, nutH * 0.92, 4);
       ctx.fill();
   
       // Sisi kanan lebih gelap (bayangan 3D)
       ctx.fillStyle = darkCol;
       ctx.beginPath();
       ctx.roundRect(cx + halfW - bevelX, cy - halfH * 0.45, bevelX, nutH * 0.87, [0, 4, 4, 0]);
       ctx.fill();
   
       // Bidang atas (top bevel cerah)
       ctx.fillStyle = topCol;
       ctx.beginPath();
       ctx.ellipse(cx, cy - halfH * 0.48, halfW, Math.max(3.5, nutH * 0.28), 0, 0, Math.PI * 2);
       ctx.fill();
   
       // Lubang ulir baut di bagian atas mur
       ctx.fillStyle = '#cbd5e1';
       ctx.beginPath();
       ctx.ellipse(cx, cy - halfH * 0.48, halfW * 0.26, Math.max(1.8, nutH * 0.12), 0, 0, Math.PI * 2);
       ctx.fill();
   
       // Garis tepi halus
       ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
       ctx.lineWidth = 1;
       ctx.beginPath();
       ctx.roundRect(cx - halfW, cy - halfH * 0.5, nutW, nutH * 0.92, 4);
       ctx.stroke();
   
       // Ikon timbul di sisi depan mur (atau "?" di Mode Misteri)
       ctx.shadowBlur = 0;
       ctx.fillStyle = revealed ? 'rgba(0, 0, 0, 0.55)' : '#f8fafc';
       ctx.font = '800 ' + Math.max(9, Math.floor(nutH * 0.62)) + 'px sans-serif';
       ctx.textAlign = 'center';
       ctx.textBaseline = 'middle';
       ctx.fillText(revealed ? colorObj.icon : '?', cx - bevelX * 0.2, cy + 1);
   
       ctx.restore();
     }
   
     function drawBoltStand(b, idx) {
       const isSelected = idx === selectedBoltIdx;
       const isCompleted = isBoltCompleted(b);
       const isHintFrom = hintMove && hintMove.from === idx;
       const isHintTo = hintMove && hintMove.to === idx;
   
       // Highlight kotak aura jika dipilih / petunjuk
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
         ctx.beginPath();
         ctx.roundRect(b.x - b.w * 0.56, b.y + 2, b.w * 1.12, b.h - 4, 12);
         ctx.fill();
         ctx.stroke();
         ctx.restore();
       }
   
       // Jika dudukan baut terkunci (pendek gelap di pojok kanan bawah seperti IMG_9841)
       if (b.lockedStub) {
         ctx.save();
         // Piringan dasar gelap
         ctx.fillStyle = '#475569';
         ctx.beginPath();
         ctx.ellipse(b.x, b.rodBottom + 2, b.w * 0.44, 7, 0, 0, Math.PI * 2);
         ctx.fill();
         ctx.fillStyle = '#64748b';
         ctx.beginPath();
         ctx.ellipse(b.x, b.rodBottom - 1, b.w * 0.42, 6, 0, 0, Math.PI * 2);
         ctx.fill();
   
         // Tonggak pendek terkunci
         ctx.fillStyle = '#64748b';
         ctx.beginPath();
         ctx.roundRect(b.x - 7, b.rodBottom - 18, 14, 18, 5);
         ctx.fill();
   
         // Label + Soal di atas dudukan
         ctx.fillStyle = '#fde047';
         ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
         ctx.textAlign = 'center';
         ctx.fillText('➕ BAUT', b.x, b.rodBottom - 26);
         ctx.restore();
         return;
       }
   
       // 1. Piringan Dasar Baut Metalik
       ctx.save();
       ctx.fillStyle = isCompleted ? '#15803d' : '#94a3b8';
       ctx.beginPath();
       ctx.ellipse(b.x, b.rodBottom + 2, b.w * 0.45, 7, 0, 0, Math.PI * 2);
       ctx.fill();
   
       ctx.fillStyle = isCompleted ? '#4ade80' : '#e2e8f0';
       ctx.beginPath();
       ctx.ellipse(b.x, b.rodBottom - 1, b.w * 0.43, 6, 0, 0, Math.PI * 2);
       ctx.fill();
   
       // 2. Batang Ulir Logam Vertikal
       const rodW = Math.max(10, Math.min(14, b.w * 0.25));
       const rodH = b.rodBottom - b.rodTop;
       const rodGrad = ctx.createLinearGradient(b.x - rodW / 2, 0, b.x + rodW / 2, 0);
       rodGrad.addColorStop(0, '#94a3b8');
       rodGrad.addColorStop(0.45, '#f8fafc');
       rodGrad.addColorStop(1, '#64748b');
   
       ctx.fillStyle = rodGrad;
       ctx.beginPath();
       ctx.roundRect(b.x - rodW / 2, b.rodTop, rodW, rodH, [6, 6, 2, 2]);
       ctx.fill();
   
       // Garis ulir horizontal pada batang baut
       ctx.strokeStyle = 'rgba(71, 85, 105, 0.48)';
       ctx.lineWidth = 1.2;
       for (let ty = b.rodTop + 5; ty < b.rodBottom - 4; ty += 4.5) {
         ctx.beginPath();
         ctx.moveTo(b.x - rodW / 2 + 1, ty);
         ctx.lineTo(b.x + rodW / 2 - 1, ty + 1.2);
         ctx.stroke();
       }
       ctx.restore();
   
       // 3. Gambar Mur yang Terpasang di Tiang
       const nutW = Math.min(b.w * 0.86, 46);
       const groupTopCount = isSelected ? countMovableGroup(b) : 0;
   
       for (let i = 0; i < b.nuts.length; i++) {
         // Jangan gambar mur tujuan yang masih dalam animasi terbang
         const stillFlying = flyingNuts.some(function (fn) {
           return fn.dstIdx === idx && fn.dstStackPos === i;
         });
         if (stillFlying) continue;
   
         const nut = b.nuts[i];
         const pos = getNutPosition(b, i);
         const isLifted = isSelected && i >= b.nuts.length - groupTopCount;
         const liftOffset = isLifted ? -12 - Math.sin(pulseTime * 8) * 2 : 0;
   
         drawNut3D(
           pos.x,
           pos.y + liftOffset,
           nutW,
           pos.h,
           activePalette[nut.colorIdx],
           nut.revealed,
           isLifted
         );
       }
   
       // Lencana centang selesai di atas tiang jika sudah 1 warna penuh
       if (isCompleted) {
         ctx.save();
         ctx.fillStyle = '#22c55e';
         ctx.beginPath();
         ctx.arc(b.x, b.rodTop - 2, 8, 0, Math.PI * 2);
         ctx.fill();
         ctx.fillStyle = '#052e16';
         ctx.font = '800 10px sans-serif';
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText('✓', b.x, b.rodTop - 1.5);
         ctx.restore();
       }
     }
   
     function update(dt) {
       pulseTime += dt;
   
       if (hintMove) {
         hintMove.timer -= dt;
         if (hintMove.timer <= 0) hintMove = null;
       }
   
       // Update animasi mur terbang
       for (let i = flyingNuts.length - 1; i >= 0; i--) {
         const fn = flyingNuts[i];
         fn.t += dt;
         if (fn.t >= fn.duration) {
           flyingNuts.splice(i, 1);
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
   
       // Latar gelap bergradasi mengikuti tema aktif
       const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
       bgGrad.addColorStop(0, pal.bg2);
       bgGrad.addColorStop(1, pal.bg);
       ctx.fillStyle = bgGrad;
       ctx.fillRect(0, 0, width, height);
   
       // Header sub-badge ULTRASULIT di dalam stage
       ctx.fillStyle = pal.accent;
       ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
       ctx.textAlign = 'center';
       const modeTag = structureVariant === 1 ? 'ULTRASULIT • MODE MISTERI (?)' : 'ULTRASULIT • SUSUN WARNA';
       ctx.fillText(modeTag + '  •  KAPASITAS ' + capacity + ' MUR', width / 2, 16);
   
       // Gambar semua tiang baut
       for (let i = 0; i < bolts.length; i++) {
         drawBoltStand(bolts[i], i);
       }
   
       // Gambar mur yang sedang melayang berpindah tiang (efek parabola)
       for (let i = 0; i < flyingNuts.length; i++) {
         const fn = flyingNuts[i];
         const prog = Math.max(0, Math.min(1, fn.t / fn.duration));
         const curX = fn.startX + (fn.endX - fn.startX) * prog;
         const linearY = fn.startY + (fn.endY - fn.startY) * prog;
         const arcLift = Math.sin(prog * Math.PI) * 52;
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
     // LIFECYCLE
     // =========================================================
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
   
     return { start: start, pause: pause, resume: resume, destroy: destroy };
   };