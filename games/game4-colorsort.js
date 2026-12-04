/* =========================================================
   GAME 4: BAUT WARNA-WARNI ULTRASULIT (NUT SORT UNLIMITED)
   FIXED:
   - Tinggi dock/tiang baut presisi 100% mengikuti kapasitas mur
   - Render 3D ulir tembus lubang mur (ujung tiang pas di mur teratas)
   - 100% Procedural Auto-Generate (jumlah warna, kapasitas 4-8,
     mode misteri/berlapis, & susunan acak valid tiap level)
   - Auto-Save Level & dukungan onResize Anti-Oversize
   ========================================================= */

window.GameModules = window.GameModules || {};

window.GameModules.colorsort = function (app) {
  let canvas, ctx, width, height;
  let rafId = null;
  let lastTime = 0;
  let isPaused = false;
  let isDestroyed = false;
  let isAdvancing = false;

  // State Level & Konfigurasi Prosedural
  let level = 1;
  let score = 0;
  let capacity = 5;        // Bervariasi prosedural 4 sampai 8 mur/tiang
  let numColors = 5;       // Bervariasi prosedural 4 sampai 11 warna
  let activeMode = 'Klasik'; // 'Klasik' | 'Misteri (?)' | 'Berlapis (?)'
  let maxExtraSlots = 3;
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

  // 12 Warna Kontras Tinggi + 12 Simbol Vektor (pasangan diacak tiap level)
  const MASTER_COLORS = [
    { name: 'Oranye', top: '#fb923c', face: '#f97316', dark: '#c2410c' },
    { name: 'Biru Langit', top: '#38bdf8', face: '#0ea5e9', dark: '#0369a1' },
    { name: 'Hijau Limau', top: '#a3e635', face: '#84cc16', dark: '#4d7c0f' },
    { name: 'Merah Muda', top: '#f472b6', face: '#ec4899', dark: '#be185d' },
    { name: 'Ungu', top: '#c084fc', face: '#a855f7', dark: '#7e22ce' },
    { name: 'Kuning Emas', top: '#fde047', face: '#eab308', dark: '#a16207' },
    { name: 'Merah Rubi', top: '#f87171', face: '#ef4444', dark: '#b91c1c' },
    { name: 'Hijau Zamrud', top: '#4ade80', face: '#16a34a', dark: '#15803d' },
    { name: 'Biru Cobalt', top: '#60a5fa', face: '#2563eb', dark: '#1d4ed8' },
    { name: 'Cokelat Kayu', top: '#d97706', face: '#92400e', dark: '#5c2606' },
    { name: 'Toska', top: '#2dd4bf', face: '#14b8a6', dark: '#0f766e' },
    { name: 'Indigo', top: '#818cf8', face: '#6366f1', dark: '#4338ca' }
  ];

  const MASTER_SYMBOLS = [
    'bolt', 'diamond', 'triangle', 'crown', 'moon', 'sun',
    'heart', 'plus', 'ring', 'square', 'star', 'cross'
  ];

  // =========================================================
  // UTILITAS ACAK & PROCEDURAL AUTO-GENERATE LEVEL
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

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function generateProceduralConfig(targetLevel) {
    // Skala prosedural: makin tinggi level makin menantang, tapi tetap bervariasi acak
    let minCol, maxCol, minCap, maxCap;

    if (targetLevel === 1) {
      minCol = 4; maxCol = 5;
      minCap = 4; maxCap = 4;
    } else if (targetLevel <= 3) {
      minCol = 5; maxCol = 6;
      minCap = 4; maxCap = 5;
    } else if (targetLevel <= 6) {
      minCol = 6; maxCol = 8;
      minCap = 5; maxCap = 6;
    } else if (targetLevel <= 10) {
      minCol = 7; maxCol = 9;
      minCap = 5; maxCap = 7;
    } else {
      minCol = 8; maxCol = 11;
      minCap = 6; maxCap = 8;
    }

    const chosenColors = randInt(minCol, maxCol);
    const chosenCapacity = randInt(minCap, maxCap);

    // Pilih mode permainan secara prosedural
    let mode = 'Klasik';
    if (targetLevel >= 2) {
      const r = Math.random();
      if (targetLevel >= 4 && r < 0.25) {
        mode = 'Berlapis (?)';
      } else if (r < 0.52) {
        mode = 'Misteri (?)';
      }
    }

    return {
      numColors: chosenColors,
      capacity: chosenCapacity,
      mode: mode
    };
  }

  function generateValidStacks(colorsCount, cap) {
    const pool = [];
    for (let c = 0; c < colorsCount; c++) {
      for (let k = 0; k < cap; k++) {
        pool.push(c);
      }
    }

    const maxConsecutiveSame = Math.max(2, Math.floor(cap * 0.55));
    let bestStacks = null;
    let bestQuality = -999;

    for (let attempt = 0; attempt < 45; attempt++) {
      const shuffled = shuffleArray(pool);
      const stacks = [];
      let invalid = false;
      let longestRunOverall = 0;
      const topFreq = {};

      for (let i = 0; i < colorsCount; i++) {
        const colNuts = shuffled.slice(i * cap, (i + 1) * cap);

        // 1. Tidak boleh ada tiang yang sudah 1 warna utuh sejak awal
        const allSame = colNuts.every(function (v) {
          return v === colNuts[0];
        });
        if (allSame) {
          invalid = true;
          break;
        }

        // 2. Hitung run terpanjang warna berurutan agar acakannya terasa merata
        let run = 1;
        let maxRun = 1;
        for (let k = 1; k < colNuts.length; k++) {
          if (colNuts[k] === colNuts[k - 1]) {
            run++;
            if (run > maxRun) maxRun = run;
          } else {
            run = 1;
          }
        }
        if (maxRun > longestRunOverall) longestRunOverall = maxRun;

        const topC = colNuts[colNuts.length - 1];
        topFreq[topC] = (topFreq[topC] || 0) + 1;
        stacks.push(colNuts);
      }

      if (invalid) continue;

      // 3. Pastikan minimal ada 1 pasangan warna sama di posisi teratas agar langsung ada langkah gabung
      const mergeableTopPairs = Object.values(topFreq).filter(function (cnt) {
        return cnt >= 2;
      }).length;

      const quality =
        (mergeableTopPairs >= 1 ? 30 : 0) +
        (mergeableTopPairs >= 2 ? 15 : 0) -
        Math.max(0, longestRunOverall - maxConsecutiveSame) * 20;

      if (quality > bestQuality) {
        bestQuality = quality;
        bestStacks = stacks;
      }
      if (longestRunOverall <= maxConsecutiveSame && mergeableTopPairs >= 1) {
        return stacks;
      }
    }

    return bestStacks;
  }

  function buildLevel(targetLevel) {
    level = targetLevel;
    const cfg = generateProceduralConfig(level);
    numColors = cfg.numColors;
    capacity = cfg.capacity;
    activeMode = cfg.mode;

    selectedBoltIdx = -1;
    moveHistory = [];
    hintMove = null;
    flyingNuts = [];
    particles = [];
    addedExtraSlots = 0;

    // Acak warna & pasangan simbol vektor setiap level agar selalu segar
    const pickedColors = shuffleArray(MASTER_COLORS).slice(0, numColors);
    const pickedSymbols = shuffleArray(MASTER_SYMBOLS).slice(0, numColors);
    activePalette = pickedColors.map(function (col, idx) {
      return {
        id: idx,
        name: col.name,
        top: col.top,
        face: col.face,
        dark: col.dark,
        symbol: pickedSymbols[idx]
      };
    });

    const stacks = generateValidStacks(numColors, capacity);
    bolts = [];

    stacks.forEach(function (colNuts, idx) {
      const nutsObj = colNuts.map(function (cIdx, pos) {
        let revealed = true;
        if (activeMode === 'Misteri (?)') {
          // 2 mur teratas terlihat, sisanya tersembunyi sampai terbuka
          revealed = pos >= colNuts.length - 2;
        } else if (activeMode === 'Berlapis (?)') {
          // Mur teratas & selang-seling terlihat
          revealed = pos === colNuts.length - 1 || pos % 2 === 1;
        }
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

    app.toast(
      '🔩 Lv.' +
        level +
        ' • ' +
        activeMode +
        ' (' +
        numColors +
        ' Warna × ' +
        capacity +
        ' Mur)'
    );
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
      rodW: 11,
      nutStep: 14,
      nutBodyH: 13,
      nutW: 36
    };
  }

  // =========================================================
  // TATA LETAK DOCK PRESISI SESUAI KAPASITAS (ANTI KEPANJANGAN)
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

    // Ruang aman atas (untuk mur terangkat + lencana centang) & bawah (piringan dasar)
    const headroom = 19;
    const basePad = 11;
    const maxRodH = Math.max(38, rowH - headroom - basePad - 4);

    // Hitung ukuran mur seragam di semua tiang, lalu kunci panjang tiang = tepat kapasitas mur!
    const nutStep = Math.max(8.5, Math.min(18.5, (maxRodH - 5) / capacity));
    const nutBodyH = nutStep * 0.92;
    // Panjang ulir tepat menampung 'capacity' mur + 4px ujung tutup baut di atas mur teratas
    const exactRodH = capacity * nutStep + 4;

    bolts.forEach(function (b, idx) {
      const r = Math.floor(idx / colsPerRow);
      const itemsInThisRow = r === rows - 1 ? total - r * colsPerRow : colsPerRow;
      const c = idx - r * colsPerRow;

      const rowTotalW = itemsInThisRow * slotW;
      const startX = (width - rowTotalW) / 2;

      b.x = startX + c * slotW + slotW / 2;
      b.w = Math.min(58, slotW * 0.84);
      b.h = rowH - 4;
      b.y = topHeaderH + r * rowH + 2;

      // Pusatkan tinggi dock baut di dalam barisnya agar selalu rapi & tidak pernah kepanjangan
      const visualTotalH = headroom + exactRodH + basePad;
      const extraSpace = Math.max(0, b.h - visualTotalH);
      b.rodTop = b.y + headroom + extraSpace * 0.55;
      b.rodBottom = b.rodTop + exactRodH;

      b.nutStep = nutStep;
      b.nutBodyH = nutBodyH;
      b.nutW = Math.max(26, Math.min(46, b.w * 0.84));
      b.rodW = Math.max(8.5, Math.min(12.5, b.nutW * 0.28));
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

  // Posisi pusat vertikal mur ke-stackPos (0 = paling bawah menyentuh piringan dasar)
  function getNutCenterY(bolt, stackPos) {
    return bolt.rodBottom - 2.5 - bolt.nutBodyH * 0.5 - stackPos * bolt.nutStep;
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
        nutH: dst.nutBodyH,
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
      spawnParticles(dst.x, dst.rodTop, col.top, 22);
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
          app.toast('Jawaban belum tepat! Auto-generate susunan baru level ini.');
          buildLevel(level);
        }
      }, 600);
      return;
    }

    const anyValid = computeBestHint();
    if (!anyValid) {
      app.toast('⚠️ Langkah buntu! Gunakan Batal atau ➕ Baut (Soal).');
    }
  }

  // =========================================================
  // INTERAKSI TAP / KLIK (RESPONSIF TANPA NYANGKUT)
  // =========================================================
  async function handleTap(clientX, clientY) {
    if (isPaused || isAdvancing) return;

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
  // TOOLBAR BANTUAN & AUTO-GENERATE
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
              app.toast('Langkah buntu! Gunakan ➕ Baut (Soal).');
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
        label: '🎲 Acak & Tema (Soal)',
        className: 'primary-tool',
        onClick: async function () {
          const ok = await app.askQuiz({
            reason: '🎲 AUTO-GENERATE LEVEL, KAPASITAS & TEMA BARU',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            const t = app.cycleTheme(true);
            buildLevel(level);
            app.toast('🎲 Tema ' + t.name + ' & Susunan Acak Baru!');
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
            reason: '⏭ NAIK KE LEVEL ' + (level + 1) + ' (AUTO-GENERATE BARU)',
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
  // RENDER UTILITAS 3D BAUT & MUR (PRESISI SESUAI KAPASITAS)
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

  function drawThreadedRodSegment(cx, topY, bottomY, rodW) {
    const h = bottomY - topY;
    if (h <= 1) return;

    ctx.save();
    const rodGrad = ctx.createLinearGradient(cx - rodW / 2, 0, cx + rodW / 2, 0);
    rodGrad.addColorStop(0, '#94a3b8');
    rodGrad.addColorStop(0.45, '#f8fafc');
    rodGrad.addColorStop(1, '#64748b');

    ctx.fillStyle = rodGrad;
    pathRoundRect(cx - rodW / 2, topY, rodW, h, Math.min(4.5, rodW * 0.45));
    ctx.fill();

    ctx.strokeStyle = 'rgba(71, 85, 105, 0.48)';
    ctx.lineWidth = 1.1;
    for (let ty = topY + 4; ty < bottomY - 2; ty += 4) {
      ctx.beginPath();
      ctx.moveTo(cx - rodW / 2 + 1, ty);
      ctx.lineTo(cx + rodW / 2 - 1, ty + 1);
      ctx.stroke();
    }
    ctx.restore();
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

  function drawNut3D(cx, cy, nutW, bodyH, colorObj, revealed, isHighlighted) {
    ctx.save();
    const halfW = nutW / 2;
    const bodyTop = cy - bodyH * 0.5;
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

    // Sisi kanan gelap (bayangan 3D)
    ctx.fillStyle = darkCol;
    pathRoundRect(cx + halfW - bevelX, bodyTop + 0.5, bevelX, bodyH - 1, 2.5);
    ctx.fill();

    // Bidang atas (top bevel cerah)
    const capRy = Math.max(2.3, Math.min(4.2, bodyH * 0.24));
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.ellipse(cx, bodyTop + 0.5, halfW, capRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lubang ulir logam di tengah atas mur
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(cx, bodyTop + 0.5, halfW * 0.25, Math.max(1.4, capRy * 0.48), 0, 0, Math.PI * 2);
    ctx.fill();

    // Garis tepi halus
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.lineWidth = 1;
    pathRoundRect(cx - halfW, bodyTop, nutW, bodyH, 3.5);
    ctx.stroke();

    // Simbol vektor (atau tanda ? di Mode Misteri)
    const symCx = cx - bevelX * 0.22;
    const symCy = bodyTop + bodyH * 0.55;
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

    // Aura kotak seleksi / petunjuk (mengikuti tinggi dock asli + headroom)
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
      const boxTop = b.rodTop - 16;
      const boxH = b.rodBottom - boxTop + 9;
      pathRoundRect(b.x - b.w * 0.55, boxTop, b.w * 1.1, boxH, 10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Dudukan baut pendek terkunci (+ BAUT)
    if (b.lockedStub) {
      ctx.save();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(b.x, b.rodBottom + 1.5, b.w * 0.42, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(b.x, b.rodBottom - 1, b.w * 0.4, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#64748b';
      pathRoundRect(b.x - 6, b.rodBottom - 15, 12, 15, 4);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.font = '800 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('➕ BAUT', b.x, b.rodBottom - 21);
      ctx.restore();
      return;
    }

    // 1. Piringan Dasar Metalik
    ctx.save();
    ctx.fillStyle = isCompleted ? '#15803d' : '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(b.x, b.rodBottom + 1.8, b.w * 0.44, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isCompleted ? '#4ade80' : '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(b.x, b.rodBottom - 0.8, b.w * 0.42, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Batang Ulir Logam Vertikal (panjang TEPAT sesuai kapasitas)
    drawThreadedRodSegment(b.x, b.rodTop, b.rodBottom, b.rodW);

    // 3. Pisahkan mur yang diam di tiang & mur yang sedang terangkat (dipilih)
    const groupTopCount = isSelected ? countMovableGroup(b) : 0;
    const liftedStartIdx = isSelected ? b.nuts.length - groupTopCount : b.nuts.length;
    let highestSeatedIdx = -1;

    // Gambar mur yang diam di tiang (bawah ke atas)
    for (let i = 0; i < liftedStartIdx; i++) {
      const stillFlying = flyingNuts.some(function (fn) {
        return fn.dstIdx === idx && fn.dstStackPos === i;
      });
      if (stillFlying) continue;

      const nut = b.nuts[i];
      const cy = getNutCenterY(b, i);
      drawNut3D(b.x, cy, b.nutW, b.nutBodyH, activePalette[nut.colorIdx], nut.revealed, false);
      highestSeatedIdx = i;
    }

    // 4. Gambar ulir yang menembus ke atas dari lubang mur teratas yang diam (efek 3D asli)
    if (highestSeatedIdx >= 0) {
      const topSeatedHoleY = getNutCenterY(b, highestSeatedIdx) - b.nutBodyH * 0.5 + 1;
      if (highestSeatedIdx < capacity - 1) {
        // Sisa slot kosong di atas mur teratas terlihat persis sesuai sisa kapasitas
        drawThreadedRodSegment(b.x, b.rodTop, topSeatedHoleY, b.rodW);
      } else {
        // Tiang penuh: hanya tutup puncak baut logam yang menyembul di lubang mur teratas
        ctx.save();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.ellipse(b.x, topSeatedHoleY - 1.2, b.rodW * 0.46, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 5. Gambar mur yang terangkat (di atas ujung baut)
    for (let i = liftedStartIdx; i < b.nuts.length; i++) {
      const stillFlying = flyingNuts.some(function (fn) {
        return fn.dstIdx === idx && fn.dstStackPos === i;
      });
      if (stillFlying) continue;

      const nut = b.nuts[i];
      const baseCy = getNutCenterY(b, i);
      // Angkat mur terpilih melayang tepat di atas ujung tiang
      const liftDelta = Math.max(9, baseCy - (b.rodTop - 4 - (i - liftedStartIdx) * b.nutStep));
      const bob = Math.sin(pulseTime * 8) * 1.6;
      const liftedY = baseCy - Math.min(liftDelta, 14) - bob;

      drawNut3D(b.x, liftedY, b.nutW, b.nutBodyH, activePalette[nut.colorIdx], nut.revealed, true);
    }

    // 6. Lencana centang selesai di puncak batang baut
    if (isCompleted) {
      ctx.save();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(b.x, b.rodTop - 7, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#052e16';
      ctx.font = '800 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', b.x, b.rodTop - 6.5);
      ctx.restore();
    }
  }

  function drawHintArrow() {
    if (!hintMove || !bolts[hintMove.from] || !bolts[hintMove.to]) return;
    const b1 = bolts[hintMove.from];
    const b2 = bolts[hintMove.to];
    const sx = b1.x;
    const sy = b1.rodTop - 4;
    const ex = b2.x;
    const ey = b2.rodTop - 4;
    const midX = (sx + ex) / 2;
    const midY = Math.min(sy, ey) - 22;

    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(midX, midY, ex, ey);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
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

    // Info bar atas (Mode, Jumlah Warna & Kapasitas Dock)
    ctx.fillStyle = pal.accent;
    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      activeMode.toUpperCase() + '  •  ' + numColors + ' WARNA  •  KAPASITAS ' + capacity + ' MUR',
      width / 2,
      15
    );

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
    const startLv = typeof app.getSavedLevel === 'function' ? app.getSavedLevel() : 1;
    buildLevel(startLv);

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
