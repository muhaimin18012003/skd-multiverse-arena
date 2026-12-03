/* =========================================================
   GAME 5: TEKA-TEKI NUSANTARA (WORD FINDER / TTS INDONESIA)
   Referensi: Papan TTS saling silang + Roda huruf geser jari
   (Word Connect) versi Bahasa Indonesia baku (KBBI).
   - Petunjuk buka 1 huruf bantuan -> Wajib jawab soal SKD
   - Rubah tema/level random manual -> Wajib jawab soal SKD
   - Setiap naik level -> Wajib jawab soal SKD
   - Level unlimited & kesulitan meningkat otomatis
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
     let wheelLetters = []; // Array karakter di roda bawah
   
     // Data Papan TTS Saling Silang
     let gridRows = 0;
     let gridCols = 0;
     // cellsMap['r,c'] = { r, c, letter, revealed, solved, hintFlash }
     let cellsMap = {};
     // placedWords = [{ word, row, col, dir: 'H'|'V', solved }]
     let placedWords = [];
     let bonusWordsPool = [];
     let foundBonusWords = new Set();
   
     // Geometri Render (Papan Atas + Roda Huruf Bawah)
     let boardArea = { x: 0, y: 0, w: 0, h: 0, tileSize: 32, gap: 4, startX: 0, startY: 0 };
     let wheel = { cx: 0, cy: 0, r: 78, nodeR: 22, nodes: [] };
     let btnShuffle = { x: 0, y: 0, r: 24 };
     let btnHint = { x: 0, y: 0, r: 24 };
   
     // State Drag/Swipe Roda Huruf
     let isDragging = false;
     let selectedNodeIndices = [];
     let pointerPos = { x: 0, y: 0 };
   
     // Feedback Visual & Partikel
     let previewState = { text: '', color: '#38bdf8', timer: 0, shake: 0 };
     let particles = [];
     let pulseTime = 0;
   
     // =========================================================
     // BANK KOSA KATA BAHASA INDONESIA BAKU (KBBI) — TINGKAT SULIT
     // =========================================================
     const WORD_SETS = [
       {
         theme: 'Kenegaraan',
         letters: ['N', 'E', 'G', 'A', 'R', 'A'],
         words: ['NEGARA', 'ARENA', 'AGAR', 'AREA', 'RAGA', 'AREN', 'NAGA', 'RANA', 'ERA']
       },
       {
         theme: 'Persatuan',
         letters: ['B', 'E', 'R', 'S', 'A', 'T', 'U'],
         words: ['BERSATU', 'BERAT', 'SERAT', 'TERAS', 'SURAT', 'REBUS', 'BARU', 'BATU', 'RATU', 'SATU', 'TEBU', 'ARUS', 'BUSA', 'SATE', 'URAT', 'RUTE']
       },
       {
         theme: 'Bela Negara',
         letters: ['P', 'E', 'R', 'K', 'A', 'S', 'A'],
         words: ['PERKASA', 'KASAR', 'PASAR', 'PAKAR', 'KERAS', 'SEKAR', 'PERAK', 'PEKA', 'KERA', 'RASA', 'ARAK', 'SAPA', 'ASAR']
       },
       {
         theme: 'Sejarah Bangsa',
         letters: ['S', 'E', 'J', 'A', 'R', 'A', 'H'],
         words: ['SEJARAH', 'SERAH', 'RESAH', 'RAJA', 'RASA', 'JASA', 'ARAH', 'AJAR', 'HARA', 'JERA', 'SAJA', 'ASAR']
       },
       {
         theme: 'Kemerdekaan',
         letters: ['M', 'E', 'R', 'D', 'E', 'K', 'A'],
         words: ['MERDEKA', 'DERMA', 'KADER', 'MEKAR', 'REKAM', 'MEREK', 'KERA', 'REDA', 'DERA', 'KREM', 'ERA']
       },
       {
         theme: 'Jejaring Kerja',
         letters: ['T', 'E', 'R', 'P', 'A', 'D', 'U'],
         words: ['TERPADU', 'DAPUR', 'PUTAR', 'PARUT', 'PADU', 'RATU', 'PETA', 'TAPE', 'REDA', 'URAT', 'RUTE', 'DUET', 'PAUT', 'DATU', 'DERA']
       },
       {
         theme: 'Literasi ASN',
         letters: ['P', 'U', 'S', 'T', 'A', 'K', 'A'],
         words: ['PUSTAKA', 'PUSAT', 'PAKSA', 'KAPAS', 'KASTA', 'TAKSA', 'SUKA', 'SAPA', 'KATA', 'ATAS', 'SAKU', 'PAKU', 'TAPA', 'USAP', 'KUAT']
       },
       {
         theme: 'Profesionalisme',
         letters: ['M', 'A', 'N', 'D', 'I', 'R', 'I'],
         words: ['MANDIRI', 'INDRA', 'NADIR', 'DIRI', 'DINI', 'MINI', 'MARI', 'RANI', 'AMIN', 'MAIN', 'NADI', 'DARI', 'IMAN', 'RIMA']
       },
       {
         theme: 'Korps Pegawai',
         letters: ['S', 'E', 'R', 'A', 'G', 'A', 'M'],
         words: ['SERAGAM', 'RAGAM', 'GARAM', 'MARGA', 'MESRA', 'GEMAR', 'AGAR', 'RAGA', 'RASA', 'MASA', 'SAMA', 'ASAM', 'SEGA']
       },
       {
         theme: 'Pertahanan',
         letters: ['P', 'E', 'R', 'I', 'S', 'A', 'I'],
         words: ['PERISAI', 'PERISA', 'SERAI', 'PASIR', 'ARSIP', 'PRIA', 'SARI', 'SAPI', 'SERI', 'SEPI', 'ASRI', 'RAPI', 'IRIS']
       },
       {
         theme: 'Kebangsaan',
         letters: ['B', 'A', 'N', 'G', 'S', 'A'],
         words: ['BANGSA', 'BAGAN', 'ABANG', 'GANAS', 'NAGA', 'SAGA', 'BASA', 'SANA', 'SANG', 'BANG']
       },
       {
         theme: 'Adaptasi TIK',
         letters: ['D', 'I', 'G', 'I', 'T', 'A', 'L'],
         words: ['DIGITAL', 'GALI', 'GIAT', 'ADIL', 'TALI', 'LAGI', 'LIGA', 'ALIT', 'LIDI', 'GILA', 'TIGA', 'GITA']
       },
       {
         theme: 'Nusantara',
         letters: ['K', 'A', 'R', 'T', 'I', 'K', 'A'],
         words: ['KARTIKA', 'TARIK', 'KATAK', 'KARAT', 'ARAK', 'KIRA', 'KATA', 'RATA', 'KAKI', 'AKAR', 'AKTA', 'KIAT', 'IKAT']
       },
       {
         theme: 'Birokrasi',
         letters: ['P', 'A', 'N', 'D', 'U', 'A', 'N'],
         words: ['PANDUAN', 'PANDU', 'PADAN', 'DANAU', 'DAUN', 'DANA', 'NADA', 'PADU', 'PADA', 'PUAN', 'DUPA']
       },
       {
         theme: 'Akademik',
         letters: ['S', 'A', 'R', 'J', 'A', 'N', 'A'],
         words: ['SARJANA', 'SARAN', 'JARAN', 'NARA', 'RAJA', 'RASA', 'JASA', 'SANA', 'AJAR', 'RANA', 'ASAR', 'SAJA']
       },
       {
         theme: 'Integritas',
         letters: ['H', 'A', 'R', 'A', 'P', 'A', 'N'],
         words: ['HARAPAN', 'PANAH', 'PARAH', 'PRANA', 'ARAH', 'PAHA', 'PARA', 'RANA', 'HARA', 'APAR']
       },
       {
         theme: 'Sumpah Pemuda',
         letters: ['P', 'E', 'M', 'U', 'D', 'A'],
         words: ['PEMUDA', 'MUDA', 'MADU', 'PADU', 'EMPU', 'APEM', 'DEPA', 'MEDU', 'ADU', 'DUA']
       },
       {
         theme: 'Keberanian',
         letters: ['B', 'E', 'R', 'A', 'N', 'I'],
         words: ['BERANI', 'BENAR', 'BINA', 'NABI', 'RABI', 'BANI', 'BERI', 'RENA', 'AREN', 'RIBA', 'ERA', 'RIA']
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
   
       // Coba beberapa permutasi agar mendapat papan silang paling rapi & padat
       for (let attempt = 0; attempt < 28; attempt++) {
         const mainWord = candidateWords[0];
         const others = shuffleArray(candidateWords.slice(1)).sort(function (a, b) {
           return b.length - a.length + (Math.random() - 0.5) * 1.4;
         });
         const ordered = [mainWord].concat(others);
   
         const grid = {}; // 'r,c' -> char
         const placed = [];
   
         // Tempatkan kata utama secara horizontal di (0, 0)
         for (let i = 0; i < mainWord.length; i++) {
           grid['0,' + i] = mainWord[i];
         }
         placed.push({ word: mainWord, row: 0, col: 0, dir: 'H', solved: false });
   
         // Coba sisipkan kata-kata berikutnya secara saling silang
         for (let wIdx = 1; wIdx < ordered.length && placed.length < targetCount; wIdx++) {
           const word = ordered[wIdx];
           const placements = [];
   
           // Cari semua titik persimpangan huruf yang valid
           Object.keys(grid).forEach(function (key) {
             const parts = key.split(',');
             const gr = parseInt(parts[0], 10);
             const gc = parseInt(parts[1], 10);
             const gChar = grid[key];
   
             for (let ci = 0; ci < word.length; ci++) {
               if (word[ci] !== gChar) continue;
   
               // Coba arah Horizontal & Vertikal
               ['H', 'V'].forEach(function (dir) {
                 const startR = dir === 'H' ? gr : gr - ci;
                 const startC = dir === 'H' ? gc - ci : gc;
   
                 if (canPlaceWord(grid, word, startR, startC, dir)) {
                   // Hitung skor kepadatan & jumlah persimpangan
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
             // Pilih dari 2 kandidat terbaik secara acak agar struktur selalu bervariasi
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
   
         // Hitung ukuran bounding box agar tidak terlalu gepeng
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
   
       // 1. Sel tepat sebelum awal & tepat setelah akhir harus kosong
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
           // Sel baru tidak boleh menempel sejajar dengan huruf lain di samping kiri/kanan (untuk V) atau atas/bawah (untuk H)
           const side1 = dir === 'H' ? r - 1 + ',' + c : r + ',' + (c - 1);
           const side2 = dir === 'H' ? r + 1 + ',' + c : r + ',' + (c + 1);
           if (grid[side1] || grid[side2]) return false;
         }
       }
   
       return touchesExisting;
     }
   
     // =========================================================
     // MEMBANGUN LEVEL BARU (UNLIMITED & SANGAT SULIT)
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
   
       // Jumlah kata di papan makin banyak seiring level (5 hingga 9 kata saling silang)
       const targetWordCount = Math.min(wordSet.words.length, Math.min(9, 5 + Math.floor((level + 1) / 2)));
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
   
       // Kata yang tidak masuk papan menjadi kata bonus rahasia
       const placedSet = new Set(
         placedWords.map(function (pw) {
           return pw.word;
         })
       );
       bonusWordsPool = wordSet.words.filter(function (w) {
         return !placedSet.has(w);
       });
   
       computeGeometry();
       app.updateHUD({ level: level, score: score });
       setupToolbar();
       app.toast('🔤 Lv.' + level + ' • Tema: ' + currentThemeName + ' (' + placedWords.length + ' Kata)');
     }
   
     function computeGeometry() {
       // 1. Area Papan TTS di bagian atas (~55% tinggi canvas)
       const headerH = 26;
       const wheelZoneH = Math.max(185, Math.min(225, height * 0.43));
       const boardH = height - headerH - wheelZoneH - 12;
       const boardW = width - 24;
   
       const gap = 4;
       const maxTileW = (boardW - gap * (gridCols - 1)) / Math.max(1, gridCols);
       const maxTileH = (boardH - gap * (gridRows - 1)) / Math.max(1, gridRows);
       const tileSize = Math.max(22, Math.min(40, Math.floor(Math.min(maxTileW, maxTileH))));
   
       const totalGridW = gridCols * tileSize + (gridCols - 1) * gap;
       const totalGridH = gridRows * tileSize + (gridRows - 1) * gap;
   
       boardArea = {
         x: 12,
         y: headerH,
         w: boardW,
         h: boardH,
         tileSize: tileSize,
         gap: gap,
         startX: Math.floor((width - totalGridW) / 2),
         startY: Math.floor(headerH + (boardH - totalGridH) / 2)
       };
   
       // 2. Area Roda Huruf di bagian bawah (mirip referensi IMG)
       const wheelR = Math.min(82, Math.max(64, wheelZoneH * 0.39, width * 0.21));
       const cx = width / 2;
       const cy = height - wheelR - 18;
       const orbitR = wheelR * 0.68;
       const nodeR = Math.min(22, Math.max(17, wheelR * 0.27));
   
       wheel = { cx: cx, cy: cy, r: wheelR, nodeR: nodeR, nodes: [] };
       updateWheelNodePositions(orbitR);
   
       // 3. Tombol Samping Kiri (Acak Huruf) & Kanan (Petunjuk 1 Huruf via Soal)
       const sideOffset = Math.min(width / 2 - 28, wheelR + 36);
       btnShuffle = { x: cx - sideOffset, y: cy - wheelR * 0.46, r: 22 };
       btnHint = { x: cx + sideOffset, y: cy - wheelR * 0.46, r: 22 };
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
   
       // 1. Cek apakah cocok dengan kata di papan TTS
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
         // 2. Cek apakah kata bonus Bahasa Indonesia baku
         if (foundBonusWords.has(word)) {
           showPreview(word, '#fbbf24', true);
           app.toast('Kata bonus "' + word + '" sudah tercatat!');
         } else {
           foundBonusWords.add(word);
           score += 30 * level;
           app.updateHUD({ level: level, score: score });
           showPreview('BONUS: ' + word + ' +30', '#fbbf24', false);
           spawnParticles(wheel.cx, wheel.cy - wheel.r, '#fbbf24', 18);
           app.toast('🌟 Kata Bonus Baku "' + word + '"! Skor +30');
         }
       } else {
         // 3. Tidak cocok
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
         }, 650);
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
   
       // 1. Cek klik tombol Acak Huruf (kiri roda)
       if (Math.hypot(pt.x - btnShuffle.x, pt.y - btnShuffle.y) <= btnShuffle.r + 6) {
         shuffleWheel();
         return;
       }
   
       // 2. Cek klik tombol Petunjuk 1 Huruf (kanan roda — wajib soal SKD)
       if (Math.hypot(pt.x - btnHint.x, pt.y - btnHint.y) <= btnHint.r + 8) {
         requestHintViaQuiz();
         return;
       }
   
       // 3. Cek mulai drag pada salah satu huruf di roda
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
       // Tarik mundur ke huruf sebelumnya untuk membatalkan huruf terakhir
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
     // TOOLBAR ATAS (PETUNJUK, RUBAH TEMA/LEVEL RANDOM, NAIK LEVEL)
     // =========================================================
     function setupToolbar() {
       app.setToolbar([
         {
           label: '💡 Buka 1 Huruf (Soal)',
           className: 'ai-req',
           onClick: requestHintViaQuiz
         },
         {
           label: '🎲 Tema & Level Random (Soal)',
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
           label: '⏭ Naik Level (Soal)',
           className: 'primary-tool',
           onClick: async function () {
             const ok = await app.askQuiz({
               reason: '⏭ NAIK KE LEVEL ' + (level + 1) + ' (TTS LEBIH SULIT)',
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
   
       // 1. Latar Belakang Tema Gelap (seperti referensi)
       const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
       bgGrad.addColorStop(0, pal.bg2);
       bgGrad.addColorStop(1, pal.bg);
       ctx.fillStyle = bgGrad;
       ctx.fillRect(0, 0, width, height);
   
       // Label Info Tema & Progres Kata di Bagian Atas
       const solvedCount = placedWords.filter(function (pw) {
         return pw.solved;
       }).length;
       ctx.fillStyle = pal.accent;
       ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
       ctx.textAlign = 'center';
       ctx.fillText(
         'SULIT • TEMA: ' +
           currentThemeName.toUpperCase() +
           '  •  KATA: ' +
           solvedCount +
           '/' +
           placedWords.length,
         width / 2,
         16
       );
   
       // 2. Papan Teka-Teki Silang (Kotak Putih -> Hijau saat Terjawab)
       const ts = boardArea.tileSize;
       Object.values(cellsMap).forEach(function (cell) {
         const x = boardArea.startX + cell.c * (ts + boardArea.gap);
         const y = boardArea.startY + cell.r * (ts + boardArea.gap);
   
         ctx.save();
         ctx.shadowColor = 'rgba(0,0,0,0.35)';
         ctx.shadowBlur = 5;
         ctx.shadowOffsetY = 2;
   
         if (cell.solved) {
           ctx.fillStyle = '#76c72e'; // Hijau limau cerah persis referensi
         } else if (cell.revealed) {
           ctx.fillStyle = cell.hintFlash > 0 ? '#fde047' : '#fef08a'; // Kuning petunjuk 1 huruf
         } else {
           ctx.fillStyle = '#f8fafc'; // Putih bersih untuk kotak kosong
         }
   
         drawRoundRect(ctx, x, y, ts, ts, Math.max(5, ts * 0.18));
         ctx.fill();
         ctx.restore();
   
         if (cell.revealed) {
           ctx.fillStyle = '#1e293b';
           ctx.font = '800 ' + Math.max(13, Math.floor(ts * 0.56)) + 'px "Plus Jakarta Sans", sans-serif';
           ctx.textAlign = 'center';
           ctx.textBaseline = 'middle';
           ctx.fillText(cell.letter, x + ts / 2, y + ts / 2 + 1);
         }
       });
   
       // 3. Pill Pratinjau Kata yang Sedang Disusun di Atas Roda
       const activeWord = getFormedWord();
       const showText = activeWord || (previewState.timer > 0 ? previewState.text : '');
       if (showText) {
         const shakeX = previewState.shake > 0 ? Math.sin(pulseTime * 55) * 6 * previewState.shake : 0;
         const pillY = wheel.cy - wheel.r - 22;
         ctx.save();
         ctx.font = '800 14px "JetBrains Mono", monospace';
         const textW = ctx.measureText(showText).width;
         const pillW = Math.max(64, textW + 26);
         const pillH = 26;
   
         ctx.fillStyle = activeWord ? pal.accent : previewState.color;
         drawRoundRect(ctx, wheel.cx - pillW / 2 + shakeX, pillY - pillH / 2, pillW, pillH, 13);
         ctx.fill();
   
         ctx.fillStyle = '#030712';
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText(showText, wheel.cx + shakeX, pillY + 1);
         ctx.restore();
       }
   
       // 4. Roda Lingkaran Huruf di Bagian Bawah
       ctx.save();
       ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
       ctx.beginPath();
       ctx.arc(wheel.cx, wheel.cy, wheel.r, 0, Math.PI * 2);
       ctx.fill();
   
       ctx.strokeStyle = 'rgba(236, 72, 153, 0.38)';
       ctx.lineWidth = 6;
       ctx.stroke();
       ctx.restore();
   
       // 5. Garis Penghubung Huruf saat Drag / Swipe
       if (selectedNodeIndices.length > 0) {
         ctx.save();
         ctx.strokeStyle = '#ec4899';
         ctx.lineWidth = 7;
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
   
       // 6. Huruf-Huruf di Dalam Roda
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
         ctx.font = '800 ' + Math.max(18, Math.floor(wheel.nodeR * 1.1)) + 'px "Plus Jakarta Sans", sans-serif';
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText(node.letter, node.x, node.y + 1);
         ctx.restore();
       });
   
       // 7. Tombol Pink Kiri (Acak Huruf 🔀)
       drawCircleActionButton(btnShuffle.x, btnShuffle.y, btnShuffle.r, '#ec4899', '🔀', null);
   
       // 8. Tombol Pink Kanan (Petunjuk 1 Huruf 💡 + Badge SOAL +1)
       drawCircleActionButton(btnHint.x, btnHint.y, btnHint.r, '#ec4899', '💡', 'SOAL +1');
   
       // 9. Partikel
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
       ctx.font = '700 18px sans-serif';
       ctx.textAlign = 'center';
       ctx.textBaseline = 'middle';
       ctx.fillText(icon, x, y + 1);
   
       if (badgeText) {
         ctx.fillStyle = '#fde047';
         drawRoundRect(ctx, x - 24, y - r - 11, 48, 15, 7);
         ctx.fill();
         ctx.fillStyle = '#1e293b';
         ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
         ctx.fillText(badgeText, x, y - r - 3);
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
       buildLevel(app.getSavedLevel());
   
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
   
     return { start: start, pause: pause, resume: resume, destroy: destroy };
   };