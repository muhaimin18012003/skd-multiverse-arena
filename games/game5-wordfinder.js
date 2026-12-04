/* =========================================================
   GAME 5: TEKA-TEKI NUSANTARA (WORD FINDER / TTS INDONESIA)
   UPDATED:
   - 22 Paket Kosakata Bahasa Indonesia Sehari-hari yang Akrab
   - Tanpa kata jarang terdengar di papan utama
   - Petunjuk buka 1 huruf bantuan -> Wajib jawab soal SKD
   - Rubah tema/level random & Naik level -> Wajib jawab soal SKD
   - Auto-Save Level & dukungan onResize Anti-Oversize
   ========================================================= */

window.GameModules = window.GameModules || {};

window.GameModules.wordfinder = function (app) {
  let canvas, ctx, width, height;
  let rafId = null;
  let lastTime = 0;
  let isPaused = false;
  let isDestroyed = false;
  let isAdvancing = false;

  // State Level & Skor
  let level = 1;
  let score = 0;
  let currentSetIndex = 0;
  let currentThemeName = '';
  let wheelLetters = [];

  // Data Papan TTS Saling Silang
  let gridRows = 0;
  let gridCols = 0;
  let cellsMap = {};
  let placedWords = [];
  let bonusWordsPool = [];
  let foundBonusWords = new Set();

  // Geometri Render
  let boardArea = { x: 0, y: 0, w: 0, h: 0, tileSize: 32, gap: 4, startX: 0, startY: 0 };
  let wheel = { cx: 0, cy: 0, r: 74, nodeR: 20, nodes: [] };
  let btnShuffle = { x: 0, y: 0, r: 22 };
  let btnHint = { x: 0, y: 0, r: 22 };

  // State Drag/Swipe Roda Huruf
  let isDragging = false;
  let selectedNodeIndices = [];
  let pointerPos = { x: 0, y: 0 };

  // Feedback Visual & Partikel
  let previewState = { text: '', color: '#38bdf8', timer: 0, shake: 0 };
  let particles = [];
  let pulseTime = 0;

  // =========================================================
  // 22 PAKET KOSAKATA BAHASA INDONESIA POPULER & SEHARI-HARI
  // =========================================================
  const WORD_SETS = [
    {
      theme: 'Liburan Pantai',
      letters: ['P', 'A', 'N', 'T', 'A', 'I'],
      words: ['PANTAI', 'ATAP', 'PITA', 'NIAT', 'TAPI', 'TANI', 'ANTI', 'TIAP', 'API', 'APA'],
      bonus: ['PANTI', 'TAPA']
    },
    {
      theme: 'Pakaian & Gaya',
      letters: ['S', 'E', 'P', 'A', 'T', 'U'],
      words: ['SEPATU', 'PESAT', 'SATU', 'SATE', 'PETA', 'PUAS', 'SUAP', 'TAPE', 'USAP', 'TAS', 'SUP', 'PAS'],
      bonus: ['TUAS', 'TES', 'PAUS', 'APES']
    },
    {
      theme: 'Alat Tulis',
      letters: ['K', 'E', 'R', 'T', 'A', 'S'],
      words: ['KERTAS', 'KERAS', 'KARET', 'TERAS', 'RETAK', 'SERTA', 'SATE', 'KERA', 'TEKS', 'TAS', 'RAK'],
      bonus: ['SERAT', 'KAS', 'TES', 'REKA', 'ERA', 'TAK', 'RAS']
    },
    {
      theme: 'Makan Pagi',
      letters: ['S', 'A', 'R', 'A', 'P', 'A', 'N'],
      words: ['SARAPAN', 'PASAR', 'PANAS', 'SARAN', 'ASAP', 'RASA', 'SAPA', 'SANA', 'PARA', 'APA', 'PAS'],
      bonus: ['PARAS', 'ASAR', 'PRANA', 'RAS']
    },
    {
      theme: 'Warna Langit',
      letters: ['P', 'E', 'L', 'A', 'N', 'G', 'I'],
      words: ['PELANGI', 'ELANG', 'PAGI', 'LAGI', 'LAIN', 'LEGA', 'PENA', 'GALI', 'GILA', 'LIGA', 'API'],
      bonus: ['PIN', 'GEL', 'LAP', 'PAL']
    },
    {
      theme: 'Aktivitas Rumah',
      letters: ['K', 'E', 'L', 'U', 'A', 'R'],
      words: ['KELUAR', 'LUKA', 'LAUK', 'RELA', 'KERA', 'ELAK', 'KUE', 'AKU', 'KAU', 'RAK', 'REL'],
      bonus: ['KURA', 'KARE', 'ERA', 'ALU']
    },
    {
      theme: 'Hari & Waktu',
      letters: ['K', 'E', 'M', 'A', 'R', 'I', 'N'],
      words: ['KEMARIN', 'MEKAR', 'REKAM', 'MAKIN', 'KAMI', 'KAIN', 'IKAN', 'NAIK', 'MAIN', 'MARI', 'KIRA', 'IMAN'],
      bonus: ['KERA', 'KREM', 'KARI', 'AIR', 'RAK', 'REM', 'ERA', 'AMIN', 'RIMA']
    },
    {
      theme: 'Perjalanan Udara',
      letters: ['P', 'E', 'S', 'A', 'W', 'A', 'T'],
      words: ['PESAWAT', 'PESAT', 'SEWA', 'AWAS', 'AWET', 'ATAP', 'ATAS', 'ASAP', 'SATE', 'PETA', 'SAPA', 'TAS'],
      bonus: ['TAPE', 'APA', 'PAS', 'TES', 'TAPA']
    },
    {
      theme: 'Pertemanan',
      letters: ['S', 'A', 'H', 'A', 'B', 'A', 'T'],
      words: ['SAHABAT', 'BAHASA', 'BASAH', 'BATAS', 'BAHAS', 'TABAH', 'ASAH', 'BATA', 'ATAS', 'SAAT', 'TAS'],
      bonus: ['ABAH', 'BASA', 'ASA', 'SAH']
    },
    {
      theme: 'Kabar Harian',
      letters: ['B', 'E', 'R', 'I', 'T', 'A'],
      words: ['BERITA', 'BERAT', 'TEBAR', 'BERI', 'BIAR', 'TIBA', 'TARI', 'BAIT', 'AIR', 'ERA'],
      bonus: ['RIBET', 'BIR', 'BAR']
    },
    {
      theme: 'Lautan Luas',
      letters: ['S', 'A', 'M', 'U', 'D', 'R', 'A'],
      words: ['SAMUDRA', 'SUARA', 'DRAMA', 'DASAR', 'MUDA', 'MADU', 'RUSA', 'ARUS', 'RASA', 'MASA', 'SAMA', 'ASAM', 'DUA'],
      bonus: ['ADA', 'ADU', 'DARA', 'MAS', 'RAS', 'DAM']
    },
    {
      theme: 'Dunia Kerja',
      letters: ['K', 'A', 'N', 'T', 'O', 'R'],
      words: ['KANTOR', 'KARTON', 'KONTRA', 'KORAN', 'KOTA', 'OTAK', 'TANK', 'KANO', 'RAK', 'ROK', 'TON'],
      bonus: ['AKOR', 'TAK', 'ONTA']
    },
    {
      theme: 'Kuliner Nusantara',
      letters: ['K', 'E', 'T', 'U', 'P', 'A', 'T'],
      words: ['KETUPAT', 'TEPAT', 'KETAT', 'PATUT', 'TAKUT', 'KUAT', 'PETA', 'PAKU', 'PEKA', 'TAPE', 'KUE', 'TUA', 'AKU'],
      bonus: ['KAU', 'TEKA', 'APEK', 'PAK', 'TAK', 'PAUT']
    },
    {
      theme: 'Waktu Santai',
      letters: ['B', 'E', 'R', 'M', 'A', 'I', 'N'],
      words: ['BERMAIN', 'BERANI', 'BENAR', 'MAIN', 'MARI', 'BERI', 'BIAR', 'IMAN', 'AMIN', 'BINA', 'AIR', 'BAN'],
      bonus: ['REM', 'BAR', 'RIMA', 'ERA', 'BIR', 'NABI']
    },
    {
      theme: 'Angkasa Raya',
      letters: ['T', 'E', 'R', 'B', 'A', 'N', 'G'],
      words: ['TERBANG', 'TERANG', 'TEBANG', 'GENTAR', 'GETAR', 'TEGAR', 'BERAT', 'BENAR', 'TEBAR', 'ERAT', 'TANG', 'BAN'],
      bonus: ['BANG', 'BAR', 'ERA', 'RENTA', 'NET']
    },
    {
      theme: 'Musim & Cuaca',
      letters: ['K', 'E', 'M', 'A', 'R', 'A', 'U'],
      words: ['KEMARAU', 'KAMAR', 'MEKAR', 'REKAM', 'KARAM', 'KAMU', 'MUKA', 'AKAR', 'KERA', 'KAUM', 'KUE', 'AKU', 'MAU'],
      bonus: ['ARAK', 'MAKAR', 'KURA', 'RAK', 'REM', 'KAU', 'ERA', 'KARE', 'RUAM']
    },
    {
      theme: 'Gotong Royong',
      letters: ['B', 'A', 'N', 'T', 'U', 'A', 'N'],
      words: ['BANTUAN', 'BANTU', 'BUAT', 'BATU', 'BUTA', 'BAUT', 'TUAN', 'BATA', 'ATAU', 'TUNA', 'UBAN', 'BAU', 'TUA', 'ABU'],
      bonus: ['BAN', 'TAU', 'NATA']
    },
    {
      theme: 'Langit Malam',
      letters: ['B', 'I', 'N', 'T', 'A', 'N', 'G'],
      words: ['BINTANG', 'GANTI', 'NANTI', 'NIAT', 'TANI', 'ANTI', 'TIBA', 'BAIT', 'GIAT', 'BINA', 'TANG', 'BAN'],
      bonus: ['BANG', 'NABI', 'GITA', 'BIN', 'BANI']
    },
    {
      theme: 'Kebun & Taman',
      letters: ['T', 'A', 'N', 'A', 'M', 'A', 'N'],
      words: ['TANAMAN', 'MANTAN', 'TANAM', 'TAMAN', 'AMAN', 'MATA', 'NAMA', 'MANA'],
      bonus: ['NATA']
    },
    {
      theme: 'Olahraga Pagi',
      letters: ['B', 'E', 'R', 'L', 'A', 'R', 'I'],
      words: ['BERLARI', 'LEBAR', 'LARI', 'LIAR', 'BERI', 'BIAR', 'BELA', 'RELA', 'AIR', 'REL'],
      bonus: ['BALI', 'BEL', 'BIR', 'ERA', 'LAB']
    },
    {
      theme: 'Belajar & Karya',
      letters: ['M', 'E', 'N', 'U', 'L', 'I', 'S'],
      words: ['MENULIS', 'MESIN', 'MINUS', 'MULES', 'ILMU', 'MENU', 'SENI', 'SEMI', 'LEM', 'LES', 'SEL'],
      bonus: ['SEN', 'MIL', 'MIE']
    },
    {
      theme: 'Kemerdekaan',
      letters: ['M', 'E', 'R', 'D', 'E', 'K', 'A'],
      words: ['MERDEKA', 'MEKAR', 'REKAM', 'MEREK', 'KADER', 'DERMA', 'KERA', 'REDA', 'KREM', 'REM', 'RAK'],
      bonus: ['KARE', 'ERA', 'DEK', 'REKA', 'DAM']
    }
  ];

  // =========================================================
  // UTILITAS ACAK & GENERATOR PAPAN TTS SALING SILANG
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

  function buildCrosswordLayout(candidateWords, targetCount) {
    let bestResult = null;

    for (let attempt = 0; attempt < 28; attempt++) {
      const mainWord = candidateWords[0];
      const others = shuffleArray(candidateWords.slice(1)).sort(function (a, b) {
        return b.length - a.length + (Math.random() - 0.5) * 1.4;
      });
      const ordered = [mainWord].concat(others);

      const grid = {};
      const placed = [];

      for (let i = 0; i < mainWord.length; i++) {
        grid['0,' + i] = mainWord[i];
      }
      placed.push({ word: mainWord, row: 0, col: 0, dir: 'H', solved: false });

      for (let wIdx = 1; wIdx < ordered.length && placed.length < targetCount; wIdx++) {
        const word = ordered[wIdx];
        const placements = [];

        Object.keys(grid).forEach(function (key) {
          const parts = key.split(',');
          const gr = parseInt(parts[0], 10);
          const gc = parseInt(parts[1], 10);
          const gChar = grid[key];

          for (let ci = 0; ci < word.length; ci++) {
            if (word[ci] !== gChar) continue;

            ['H', 'V'].forEach(function (dir) {
              const startR = dir === 'H' ? gr : gr - ci;
              const startC = dir === 'H' ? gc - ci : gc;

              if (canPlaceWord(grid, word, startR, startC, dir)) {
                let intersections = 0;
                for (let k = 0; k < word.length; k++) {
                  const rr = dir === 'H' ? startR : startR + k;
                  const cc = dir === 'H' ? startC + k : startC;
                  if (grid[rr + ',' + cc]) intersections++;
                }
                placements.push({
                  word: word,
                  row: startR,
                  col: startC,
                  dir: dir,
                  score: intersections * 10 - Math.abs(startR) - Math.abs(startC) * 0.5
                });
              }
            });
          }
        });

        if (placements.length > 0) {
          placements.sort(function (a, b) {
            return b.score - a.score;
          });
          const chosen = placements[Math.floor(Math.random() * Math.min(2, placements.length))];
          for (let k = 0; k < chosen.word.length; k++) {
            const rr = chosen.dir === 'H' ? chosen.row : chosen.row + k;
            const cc = chosen.dir === 'H' ? chosen.col + k : chosen.col;
            grid[rr + ',' + cc] = chosen.word[k];
          }
          placed.push({
            word: chosen.word,
            row: chosen.row,
            col: chosen.col,
            dir: chosen.dir,
            solved: false
          });
        }
      }

      let minR = Infinity,
        maxR = -Infinity,
        minC = Infinity,
        maxC = -Infinity;
      Object.keys(grid).forEach(function (key) {
        const p = key.split(',');
        const r = parseInt(p[0], 10);
        const c = parseInt(p[1], 10);
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      });
      const rows = maxR - minR + 1;
      const cols = maxC - minC + 1;
      const aspectPenalty = Math.abs(rows - cols) * 1.5;
      const layoutScore = placed.length * 25 - aspectPenalty;

      if (!bestResult || layoutScore > bestResult.layoutScore) {
        bestResult = {
          grid: grid,
          placed: placed,
          minR: minR,
          minC: minC,
          rows: rows,
          cols: cols,
          layoutScore: layoutScore
        };
      }
    }

    return bestResult;
  }

  function canPlaceWord(grid, word, startR, startC, dir) {
    const dr = dir === 'V' ? 1 : 0;
    const dc = dir === 'H' ? 1 : 0;

    const beforeKey = startR - dr + ',' + (startC - dc);
    const afterKey = startR + dr * word.length + ',' + (startC + dc * word.length);
    if (grid[beforeKey] || grid[afterKey]) return false;

    let touchesExisting = false;

    for (let i = 0; i < word.length; i++) {
      const r = startR + dr * i;
      const c = startC + dc * i;
      const key = r + ',' + c;
      const existing = grid[key];

      if (existing) {
        if (existing !== word[i]) return false;
        touchesExisting = true;
      } else {
        const side1 = dir === 'H' ? r - 1 + ',' + c : r + ',' + (c - 1);
        const side2 = dir === 'H' ? r + 1 + ',' + c : r + ',' + (c + 1);
        if (grid[side1] || grid[side2]) return false;
      }
    }

    return touchesExisting;
  }

  // =========================================================
  // MEMBANGUN LEVEL BARU (KATA AKRAB & BERTAHAP)
  // =========================================================
  function buildLevel(targetLevel, forcedSetIdx) {
    level = targetLevel;

    if (typeof forcedSetIdx === 'number') {
      currentSetIndex = ((forcedSetIdx % WORD_SETS.length) + WORD_SETS.length) % WORD_SETS.length;
    } else {
      currentSetIndex = (level - 1) % WORD_SETS.length;
    }

    const wordSet = WORD_SETS[currentSetIndex];
    currentThemeName = wordSet.theme;
    wheelLetters = shuffleArray(wordSet.letters);
    foundBonusWords = new Set();
    selectedNodeIndices = [];
    isDragging = false;
    particles = [];

    // Mulai 5 kata di Level 1, naik bertahap hingga 8 kata di level tinggi
    const targetWordCount = Math.min(wordSet.words.length, Math.min(8, 4 + Math.ceil(level / 2)));
    const layout = buildCrosswordLayout(wordSet.words, targetWordCount);

    gridRows = layout.rows;
    gridCols = layout.cols;
    cellsMap = {};
    placedWords = layout.placed.map(function (pw) {
      return {
        word: pw.word,
        row: pw.row - layout.minR,
        col: pw.col - layout.minC,
        dir: pw.dir,
        solved: false
      };
    });

    Object.keys(layout.grid).forEach(function (key) {
      const parts = key.split(',');
      const nr = parseInt(parts[0], 10) - layout.minR;
      const nc = parseInt(parts[1], 10) - layout.minC;
      cellsMap[nr + ',' + nc] = {
        r: nr,
        c: nc,
        letter: layout.grid[key],
        revealed: false,
        solved: false,
        hintFlash: 0
      };
    });

    // Gabungkan sisa kata populer + daftar bonus sebagai Kata Bonus (+30 skor)
    const placedSet = new Set(
      placedWords.map(function (pw) {
        return pw.word;
      })
    );
    const unplacedMain = wordSet.words.filter(function (w) {
      return !placedSet.has(w);
    });
    bonusWordsPool = unplacedMain.concat(wordSet.bonus || []);

    computeGeometry();
    app.updateHUD({ level: level, score: score });
    setupToolbar();
    app.toast('🔤 Lv.' + level + ' • Tema: ' + currentThemeName + ' (' + placedWords.length + ' Kata)');
  }

  function computeGeometry() {
    const headerH = 24;
    const wheelZoneH = Math.max(166, Math.min(205, height * 0.42));
    const boardH = Math.max(120, height - headerH - wheelZoneH - 12);
    const boardW = width - 20;

    const gap = 4;
    const maxTileW = (boardW - gap * Math.max(0, gridCols - 1)) / Math.max(1, gridCols);
    const maxTileH = (boardH - gap * Math.max(0, gridRows - 1)) / Math.max(1, gridRows);
    const tileSize = Math.max(20, Math.min(38, Math.floor(Math.min(maxTileW, maxTileH))));

    const totalGridW = gridCols * tileSize + Math.max(0, gridCols - 1) * gap;
    const totalGridH = gridRows * tileSize + Math.max(0, gridRows - 1) * gap;

    boardArea = {
      x: 10,
      y: headerH,
      w: boardW,
      h: boardH,
      tileSize: tileSize,
      gap: gap,
      startX: Math.floor((width - totalGridW) / 2),
      startY: Math.floor(headerH + (boardH - totalGridH) / 2)
    };

    const wheelR = Math.min(76, Math.max(58, wheelZoneH * 0.38, width * 0.2));
    const cx = width / 2;
    const cy = height - wheelR - 14;
    const orbitR = wheelR * 0.68;
    const nodeR = Math.min(20, Math.max(15, wheelR * 0.27));

    wheel = { cx: cx, cy: cy, r: wheelR, nodeR: nodeR, nodes: [] };
    updateWheelNodePositions(orbitR);

    const sideOffset = Math.min(width / 2 - 26, wheelR + 34);
    btnShuffle = { x: cx - sideOffset, y: cy - wheelR * 0.44, r: 21 };
    btnHint = { x: cx + sideOffset, y: cy - wheelR * 0.44, r: 21 };
  }

  function updateWheelNodePositions(orbitR) {
    const rOrb = orbitR || wheel.r * 0.68;
    const count = wheelLetters.length;
    wheel.nodes = wheelLetters.map(function (ch, idx) {
      const ang = -Math.PI / 2 + (idx / count) * Math.PI * 2;
      return {
        letter: ch,
        x: wheel.cx + Math.cos(ang) * rOrb,
        y: wheel.cy + Math.sin(ang) * rOrb
      };
    });
  }

  // =========================================================
  // VALIDASI KATA, PETUNJUK 1 HURUF & CEK KEMENANGAN
  // =========================================================
  function getFormedWord() {
    return selectedNodeIndices
      .map(function (idx) {
        return wheel.nodes[idx].letter;
      })
      .join('');
  }

  function submitFormedWord() {
    const word = getFormedWord();
    if (word.length < 2) {
      selectedNodeIndices = [];
      return;
    }

    const match = placedWords.find(function (pw) {
      return pw.word === word;
    });

    if (match) {
      if (match.solved) {
        showPreview(word, '#fbbf24', true);
        app.toast('Kata "' + word + '" sudah ditemukan!');
      } else {
        revealWordOnBoard(match);
        showPreview(word + ' ✓', '#22c55e', false);
        score += word.length * 25 * level;
        app.updateHUD({ level: level, score: score });
        checkAllWordsSolved();
      }
    } else if (bonusWordsPool.indexOf(word) !== -1) {
      if (foundBonusWords.has(word)) {
        showPreview(word, '#fbbf24', true);
        app.toast('Kata bonus "' + word + '" sudah tercatat!');
      } else {
        foundBonusWords.add(word);
        score += 30 * level;
        app.updateHUD({ level: level, score: score });
        showPreview('BONUS: ' + word + ' +30', '#fbbf24', false);
        spawnParticles(wheel.cx, wheel.cy - wheel.r, '#fbbf24', 18);
        app.toast('🌟 Kata Bonus "' + word + '"! Skor +' + 30 * level);
      }
    } else {
      showPreview(word, '#ef4444', true);
    }

    selectedNodeIndices = [];
  }

  function revealWordOnBoard(pw) {
    pw.solved = true;
    for (let i = 0; i < pw.word.length; i++) {
      const r = pw.dir === 'H' ? pw.row : pw.row + i;
      const c = pw.dir === 'H' ? pw.col + i : pw.col;
      const cell = cellsMap[r + ',' + c];
      if (cell) {
        cell.revealed = true;
        cell.solved = true;
        const pos = getTileCenter(r, c);
        spawnParticles(pos.x, pos.y, '#84cc16', 6);
      }
    }
    syncSolvedStatusFromCells();
  }

  function syncSolvedStatusFromCells() {
    placedWords.forEach(function (pw) {
      if (pw.solved) return;
      let allRevealed = true;
      for (let i = 0; i < pw.word.length; i++) {
        const r = pw.dir === 'H' ? pw.row : pw.row + i;
        const c = pw.dir === 'H' ? pw.col + i : pw.col;
        const cell = cellsMap[r + ',' + c];
        if (!cell || !cell.revealed) {
          allRevealed = false;
          break;
        }
      }
      if (allRevealed) {
        pw.solved = true;
        for (let i = 0; i < pw.word.length; i++) {
          const r = pw.dir === 'H' ? pw.row : pw.row + i;
          const c = pw.dir === 'H' ? pw.col + i : pw.col;
          const cell = cellsMap[r + ',' + c];
          if (cell) cell.solved = true;
        }
      }
    });
  }

  function revealOneHintLetter() {
    const hiddenCells = Object.values(cellsMap).filter(function (cell) {
      return !cell.revealed;
    });
    if (hiddenCells.length === 0) {
      app.toast('Semua huruf sudah terbuka!');
      return false;
    }

    const picked = hiddenCells[Math.floor(Math.random() * hiddenCells.length)];
    picked.revealed = true;
    picked.hintFlash = 1.6;

    const pos = getTileCenter(picked.r, picked.c);
    spawnParticles(pos.x, pos.y, '#fbbf24', 18);

    syncSolvedStatusFromCells();
    app.toast('💡 1 Huruf Bantuan "' + picked.letter + '" Terbuka!');
    checkAllWordsSolved();
    return true;
  }

  async function requestHintViaQuiz() {
    const ok = await app.askQuiz({
      reason: '💡 BUKA 1 HURUF BANTUAN TEKA-TEKI',
      level: level
    });
    if (isDestroyed) return;
    if (ok) {
      revealOneHintLetter();
    } else {
      app.toast('Jawaban belum tepat! Huruf bantuan belum terbuka.');
    }
  }

  async function checkAllWordsSolved() {
    const done = placedWords.every(function (pw) {
      return pw.solved;
    });
    if (done && !isAdvancing) {
      isAdvancing = true;
      score += 200 * level;
      app.updateHUD({ level: level, score: score });
      app.toast('🎉 Semua Kata Terpecahkan! Jawab soal untuk naik level...');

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
          app.toast('Jawaban belum tepat! Struktur TTS diacak ulang untuk latihan.');
          buildLevel(level, currentSetIndex);
        }
      }, 600);
    }
  }

  function showPreview(text, color, shouldShake) {
    previewState.text = text;
    previewState.color = color;
    previewState.timer = 1.1;
    previewState.shake = shouldShake ? 1 : 0;
  }

  function getTileCenter(r, c) {
    return {
      x: boardArea.startX + c * (boardArea.tileSize + boardArea.gap) + boardArea.tileSize / 2,
      y: boardArea.startY + r * (boardArea.tileSize + boardArea.gap) + boardArea.tileSize / 2
    };
  }

  function shuffleWheel() {
    wheelLetters = shuffleArray(wheelLetters);
    updateWheelNodePositions();
    selectedNodeIndices = [];
    spawnParticles(btnShuffle.x, btnShuffle.y, '#ec4899', 10);
  }

  // =========================================================
  // INTERAKSI DRAG RODA HURUF, TOMBOL SAMPING & KEYBOARD
  // =========================================================
  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: cx - rect.left, y: cy - rect.top };
  }

  function findHitWheelNode(px, py) {
    for (let i = 0; i < wheel.nodes.length; i++) {
      const n = wheel.nodes[i];
      if (Math.hypot(px - n.x, py - n.y) <= wheel.nodeR + 6) {
        return i;
      }
    }
    return -1;
  }

  function onPointerDown(e) {
    if (isPaused || isAdvancing) return;
    e.preventDefault();
    const pt = getCanvasCoords(e);
    pointerPos = pt;

    if (Math.hypot(pt.x - btnShuffle.x, pt.y - btnShuffle.y) <= btnShuffle.r + 6) {
      shuffleWheel();
      return;
    }

    if (Math.hypot(pt.x - btnHint.x, pt.y - btnHint.y) <= btnHint.r + 8) {
      requestHintViaQuiz();
      return;
    }

    const hitIdx = findHitWheelNode(pt.x, pt.y);
    if (hitIdx !== -1) {
      isDragging = true;
      selectedNodeIndices = [hitIdx];
    }
  }

  function onPointerMove(e) {
    if (!isDragging || isPaused || isAdvancing) return;
    e.preventDefault();
    const pt = getCanvasCoords(e);
    pointerPos = pt;

    const hitIdx = findHitWheelNode(pt.x, pt.y);
    if (hitIdx === -1) return;

    const len = selectedNodeIndices.length;
    if (len >= 2 && selectedNodeIndices[len - 2] === hitIdx) {
      selectedNodeIndices.pop();
      return;
    }

    if (selectedNodeIndices.indexOf(hitIdx) === -1) {
      selectedNodeIndices.push(hitIdx);
    }
  }

  function onPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    submitFormedWord();
  }

  function onKeyDown(e) {
    if (isPaused || isAdvancing) return;
    const key = e.key.toUpperCase();

    if (e.key === 'Backspace') {
      selectedNodeIndices.pop();
      return;
    }
    if (e.key === 'Enter') {
      submitFormedWord();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      shuffleWheel();
      return;
    }
    if (/^[A-Z]$/.test(key)) {
      for (let i = 0; i < wheel.nodes.length; i++) {
        if (wheel.nodes[i].letter === key && selectedNodeIndices.indexOf(i) === -1) {
          selectedNodeIndices.push(i);
          break;
        }
      }
    }
  }

  // =========================================================
  // TOOLBAR ATAS
  // =========================================================
  function setupToolbar() {
    app.setToolbar([
      {
        label: '💡 Buka 1 Huruf (Soal)',
        className: 'ai-req',
        onClick: requestHintViaQuiz
      },
      {
        label: '🎲 Tema Random (Soal)',
        className: 'primary-tool',
        onClick: async function () {
          const ok = await app.askQuiz({
            reason: '🎲 RUBAH TEMA & LEVEL RANDOM BARU',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            app.cycleTheme(true);
            let nextIdx = currentSetIndex;
            while (nextIdx === currentSetIndex && WORD_SETS.length > 1) {
              nextIdx = Math.floor(Math.random() * WORD_SETS.length);
            }
            buildLevel(level, nextIdx);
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
  // PARTIKEL & RENDER VISUAL CANVAS
  // =========================================================
  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 120;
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

  function drawRoundRect(context, x, y, w, h, r) {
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

  function update(dt) {
    pulseTime += dt;

    if (previewState.timer > 0) {
      previewState.timer = Math.max(0, previewState.timer - dt);
    }
    if (previewState.shake > 0) {
      previewState.shake = Math.max(0, previewState.shake - dt * 4);
    }

    Object.values(cellsMap).forEach(function (cell) {
      if (cell.hintFlash > 0) {
        cell.hintFlash = Math.max(0, cell.hintFlash - dt);
      }
    });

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

    const solvedCount = placedWords.filter(function (pw) {
      return pw.solved;
    }).length;
    ctx.fillStyle = pal.accent;
    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'TEMA: ' +
        currentThemeName.toUpperCase() +
        '  •  KATA: ' +
        solvedCount +
        '/' +
        placedWords.length +
        '  •  BONUS: ' +
        foundBonusWords.size,
      width / 2,
      15
    );

    // Papan Teka-Teki Silang
    const ts = boardArea.tileSize;
    Object.values(cellsMap).forEach(function (cell) {
      const x = boardArea.startX + cell.c * (ts + boardArea.gap);
      const y = boardArea.startY + cell.r * (ts + boardArea.gap);

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;

      if (cell.solved) {
        ctx.fillStyle = '#76c72e';
      } else if (cell.revealed) {
        ctx.fillStyle = cell.hintFlash > 0 ? '#fde047' : '#fef08a';
      } else {
        ctx.fillStyle = '#f8fafc';
      }

      drawRoundRect(ctx, x, y, ts, ts, Math.max(5, ts * 0.18));
      ctx.fill();
      ctx.restore();

      if (cell.revealed) {
        ctx.fillStyle = '#1e293b';
        ctx.font = '800 ' + Math.max(12, Math.floor(ts * 0.56)) + 'px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cell.letter, x + ts / 2, y + ts / 2 + 1);
      }
    });

    // Pill Pratinjau Kata
    const activeWord = getFormedWord();
    const showText = activeWord || (previewState.timer > 0 ? previewState.text : '');
    if (showText) {
      const shakeX = previewState.shake > 0 ? Math.sin(pulseTime * 55) * 6 * previewState.shake : 0;
      const pillY = wheel.cy - wheel.r - 20;
      ctx.save();
      ctx.font = '800 13.5px "JetBrains Mono", monospace';
      const textW = ctx.measureText(showText).width;
      const pillW = Math.max(62, textW + 24);
      const pillH = 24;

      ctx.fillStyle = activeWord ? pal.accent : previewState.color;
      drawRoundRect(ctx, wheel.cx - pillW / 2 + shakeX, pillY - pillH / 2, pillW, pillH, 12);
      ctx.fill();

      ctx.fillStyle = '#030712';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(showText, wheel.cx + shakeX, pillY + 1);
      ctx.restore();
    }

    // Roda Lingkaran Huruf
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(wheel.cx, wheel.cy, wheel.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(236, 72, 153, 0.38)';
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.restore();

    // Garis Penghubung Huruf
    if (selectedNodeIndices.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = '#ec4899';
      ctx.shadowBlur = 10;

      ctx.beginPath();
      selectedNodeIndices.forEach(function (nIdx, step) {
        const node = wheel.nodes[nIdx];
        if (step === 0) ctx.moveTo(node.x, node.y);
        else ctx.lineTo(node.x, node.y);
      });
      if (isDragging) {
        ctx.lineTo(pointerPos.x, pointerPos.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Huruf di Roda
    wheel.nodes.forEach(function (node, idx) {
      const isSelected = selectedNodeIndices.indexOf(idx) !== -1;
      ctx.save();
      if (isSelected) {
        ctx.fillStyle = '#ec4899';
        ctx.shadowColor = '#ec4899';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(node.x, node.y, wheel.nodeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.max(17, Math.floor(wheel.nodeR * 1.08)) + 'px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.letter, node.x, node.y + 1);
      ctx.restore();
    });

    // Tombol Acak Huruf & Petunjuk 1 Huruf
    drawCircleActionButton(btnShuffle.x, btnShuffle.y, btnShuffle.r, '#ec4899', '🔀', null);
    drawCircleActionButton(btnHint.x, btnHint.y, btnHint.r, '#ec4899', '💡', 'SOAL +1');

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
  }

  function drawCircleActionButton(x, y, r, bg, icon, badgeText) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, x, y + 1);

    if (badgeText) {
      ctx.fillStyle = '#fde047';
      drawRoundRect(ctx, x - 23, y - r - 11, 46, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.font = '800 8px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(badgeText, x, y - r - 3.5);
    }
    ctx.restore();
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
    computeGeometry();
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
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    lastTime = performance.now();
    isPaused = false;
    isDestroyed = false;
    isAdvancing = false;
    rafId = requestAnimationFrame(loop);
  }

  function pause() {
    isPaused = true;
    isDragging = false;
    selectedNodeIndices = [];
  }

  function resume() {
    isPaused = false;
    lastTime = performance.now();
  }

  function destroy() {
    isDestroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
    }
  }

  return { start: start, pause: pause, resume: resume, destroy: destroy, onResize: onResize };
};
