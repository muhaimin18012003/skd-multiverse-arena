/* =========================================================
   GAME 5: TEKA-TEKI NUSANTARA (WORD FINDER / TTS INDONESIA)
   UPDATED — AUTO-GENERATE KOSAKATA UNLIMITED VIA GEMINI AI:
   - Menggunakan Gemini API Key & Model (3.5 Flash / Pro / Lite)
     yang tersimpan di tombol 🔑
   - Validasi huruf otomatis (100% kata di papan pasti cocok roda)
   - Fallback mulus ke 22 paket kata populer lokal saat offline
   - Petunjuk buka 1 huruf, Tema Random & Naik Level via soal SKD
   ========================================================= */

window.GameModules = window.GameModules || {};

window.GameModules.wordfinder = function (app) {
  const STORAGE_KEY_API = 'skd2026_gemini_api_key';
  const STORAGE_KEY_MODEL = 'skd2026_gemini_model';

  let canvas, ctx, width, height;
  let rafId = null;
  let lastTime = 0;
  let isPaused = false;
  let isDestroyed = false;
  let isAdvancing = false;
  let isGeneratingAI = false;

  // State Level & Skor
  let level = 1;
  let score = 0;
  let currentSetIndex = 0;
  let currentThemeName = '';
  let currentSourceTag = 'Lokal';
  let wheelLetters = [];
  const usedBaseWords = new Set();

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
  // 22 PAKET KOSAKATA LOKAL POPULER (FALLBACK OFFLINE / CEPAT)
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
  // GEMINI AI AUTO-GENERATE PAKET KOSAKATA INDONESIA UNLIMITED
  // =========================================================
  function getApiKey() {
    return (localStorage.getItem(STORAGE_KEY_API) || '').trim();
  }

  function getSelectedModel() {
    return localStorage.getItem(STORAGE_KEY_MODEL) || 'gemini-3.5-flash';
  }

  function stripMarkdownFences(text) {
    const lines = String(text).split('\n');
    const filtered = lines.filter(function (line) {
      return line.trim().indexOf('```') !== 0;
    });
    return filtered.join('\n').trim();
  }

  function canFormWordFromLetters(word, lettersArr) {
    if (!word || word.length < 3 || word.length > lettersArr.length) return false;
    const freq = {};
    for (let i = 0; i < lettersArr.length; i++) {
      const ch = lettersArr[i];
      freq[ch] = (freq[ch] || 0) + 1;
    }
    for (let j = 0; j < word.length; j++) {
      const c = word[j];
      if (!freq[c] || freq[c] <= 0) return false;
      freq[c]--;
    }
    return true;
  }

  function validateAIWordSet(parsed) {
    if (!parsed || typeof parsed.baseWord !== 'string' || !Array.isArray(parsed.words)) {
      return null;
    }

    const cleanBase = parsed.baseWord.toUpperCase().replace(/[^A-Z]/g, '');
    if (cleanBase.length < 6 || cleanBase.length > 7) return null;

    const letters = cleanBase.split('');
    const seen = new Set([cleanBase]);
    const validMain = [cleanBase];

    // Saring kata utama: wajib 100% tersusun dari huruf cleanBase
    parsed.words.forEach(function (w) {
      if (typeof w !== 'string') return;
      const cw = w.toUpperCase().replace(/[^A-Z]/g, '');
      if (cw.length >= 3 && !seen.has(cw) && canFormWordFromLetters(cw, letters)) {
        seen.add(cw);
        validMain.push(cw);
      }
    });

    // Wajib minimal punya 5 kata valid agar papan TTS cukup menantang
    if (validMain.length < 5) return null;

    const validBonus = [];
    if (Array.isArray(parsed.bonus)) {
      parsed.bonus.forEach(function (bw) {
        if (typeof bw !== 'string') return;
        const cbw = bw.toUpperCase().replace(/[^A-Z]/g, '');
        if (cbw.length >= 3 && !seen.has(cbw) && canFormWordFromLetters(cbw, letters)) {
          seen.add(cbw);
          validBonus.push(cbw);
        }
      });
    }

    const themeLabel =
      typeof parsed.theme === 'string' && parsed.theme.trim()
        ? parsed.theme.trim().slice(0, 22)
        : 'Teka-Teki AI';

    return {
      theme: themeLabel,
      baseWord: cleanBase,
      letters: letters,
      words: validMain,
      bonus: validBonus
    };
  }

  async function fetchAIWordSet(targetLevel) {
    const apiKey = getApiKey();
    if (!apiKey) return null;

    const primaryModel = getSelectedModel();
    const rawModels = [
      primaryModel,
      'gemini-3.5-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.5-pro',
      'gemini-2.5-flash'
    ];
    const fallbackModels = rawModels.filter(function (v, i, a) {
      return a.indexOf(v) === i;
    });

    const avoidList = Array.from(usedBaseWords).slice(-15).join(', ');
    const targetLen = targetLevel <= 2 ? 6 : 7;

    const promptText =
      'Buatkan 1 paket puzzle permainan Word Connect / Susun Kata dalam Bahasa Indonesia sehari-hari yang POPULER dan akrab didengar (bukan kata kuno/langka).\n' +
      'Syarat WAJIB:\n' +
      '1. Pilih 1 kata dasar umum Bahasa Indonesia (baseWord) panjang tepat ' + targetLen + ' huruf (hanya A-Z tanpa spasi), misalnya jenis makanan, alam, kegiatan, benda, transportasi, profesi, atau perasaan.\n' +
      (avoidList ? '2. JANGAN gunakan kata dasar ini lagi: ' + avoidList + '.\n' : '') +
      '3. Buat daftar 10 sampai 14 kata populer Bahasa Indonesia (panjang 3 sampai ' + targetLen + ' huruf) di array "words" yang SEMUA hurufnya HANYA diambil dari huruf-huruf penyusun baseWord (tidak boleh memakai huruf di luar baseWord atau melebihi jumlah kemunculan hurufnya).\n' +
      '4. Sertakan baseWord di urutan pertama array "words".\n' +
      '5. Semua kata harus baku KBBI dan mudah dikenali orang Indonesia sehari-hari.\n\n' +
      'Balas HANYA dalam JSON valid tanpa markdown:\n' +
      '{\n' +
      '  "theme": "Nama Tema 1-2 Kata",\n' +
      '  "baseWord": "CONTOH",\n' +
      '  "words": ["CONTOH", "KATA1", "KATA2", "KATA3", "KATA4", "KATA5", "KATA6"],\n' +
      '  "bonus": ["BONUS1", "BONUS2"]\n' +
      '}';

    for (let i = 0; i < fallbackModels.length; i++) {
      const model = fallbackModels[i];
      try {
        const url =
          '[https://generativelanguage.googleapis.com/v1beta/models/](https://generativelanguage.googleapis.com/v1beta/models/)' +
          encodeURIComponent(model) +
          ':generateContent?key=' +
          encodeURIComponent(apiKey);

        const controller = new AbortController();
        const timer = setTimeout(function () {
          controller.abort();
        }, 12000);

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: {
              temperature: 1.0,
              responseMimeType: 'application/json'
            }
          })
        });
        clearTimeout(timer);

        if (!res.ok) continue;

        const data = await res.json();
        const candidate = data && data.candidates && data.candidates[0];
        const part = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0];
        const rawText = part ? part.text : null;
        if (!rawText) continue;

        const cleaned = stripMarkdownFences(rawText);
        const parsed = JSON.parse(cleaned);
        const validated = validateAIWordSet(parsed);

        if (validated) {
          validated.sourceTag = '✨ AI';
          return validated;
        }
      } catch (err) {
        console.warn('WordFinder AI model ' + model + ' gagal, lanjut fallback...', err);
      }
    }

    return null;
  }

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
  // MEMBANGUN LEVEL BARU (AUTO-GENERATE GEMINI AI + FALLBACK)
  // =========================================================
  function applyWordSetToBoard(wordSet, targetLevel) {
    level = targetLevel;
    currentThemeName = wordSet.theme;
    currentSourceTag = wordSet.sourceTag || 'Lokal';
    if (wordSet.words && wordSet.words[0]) {
      usedBaseWords.add(wordSet.words[0]);
    }

    wheelLetters = shuffleArray(wordSet.letters);
    foundBonusWords = new Set();
    selectedNodeIndices = [];
    isDragging = false;
    particles = [];

    const targetWordCount = Math.min(wordSet.words.length, Math.min(8, 4 + Math.ceil(level / 2)));
    let layout = buildCrosswordLayout(wordSet.words, targetWordCount);

    // Pengaman: bila hasil AI gagal menyambungkan minimal 4 kata, fallback ke paket lokal
    if (!layout || layout.placed.length < 4) {
      const fallback = WORD_SETS[(targetLevel - 1) % WORD_SETS.length];
      currentThemeName = fallback.theme;
      currentSourceTag = 'Lokal';
      wheelLetters = shuffleArray(fallback.letters);
      layout = buildCrosswordLayout(fallback.words, Math.min(fallback.words.length, targetWordCount));
      wordSet = fallback;
    }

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

    const prefix = currentSourceTag === '✨ AI' ? '✨ AI • ' : '🔤 ';
    app.toast(prefix + 'Lv.' + level + ' Tema: ' + currentThemeName + ' (' + placedWords.length + ' Kata)');
  }

  async function buildLevel(targetLevel, options) {
    const opts = options || {};
    const useAI = opts.forceLocal ? false : Boolean(getApiKey());

    level = targetLevel;
    app.updateHUD({ level: level, score: score });

    if (useAI) {
      isGeneratingAI = true;
      selectedNodeIndices = [];
      isDragging = false;

      const aiSet = await fetchAIWordSet(targetLevel);
      isGeneratingAI = false;
      if (isDestroyed) return;

      if (aiSet) {
        applyWordSetToBoard(aiSet, targetLevel);
        return;
      }
      // Jika AI gagal / timeout, otomatis lanjut ke paket lokal
    }

    if (typeof opts.forcedLocalIdx === 'number') {
      currentSetIndex = ((opts.forcedLocalIdx % WORD_SETS.length) + WORD_SETS.length) % WORD_SETS.length;
    } else {
      currentSetIndex = (targetLevel - 1) % WORD_SETS.length;
    }

    const localSet = Object.assign({}, WORD_SETS[currentSetIndex], { sourceTag: 'Lokal' });
    applyWordSetToBoard(localSet, targetLevel);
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
        return wheel.nodes[idx] ? wheel.nodes[idx].letter : '';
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
    if (isGeneratingAI || isAdvancing) return;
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
          app.toast('Jawaban belum tepat! Struktur TTS diacak ulang.');
          buildLevel(level, { forceLocal: !getApiKey(), forcedLocalIdx: currentSetIndex });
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
    if (isGeneratingAI) return;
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
    if (isPaused || isAdvancing || isGeneratingAI) return;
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
    if (!isDragging || isPaused || isAdvancing || isGeneratingAI) return;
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
    if (isPaused || isAdvancing || isGeneratingAI) return;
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
        label: '🎲 Tema AI Random (Soal)',
        className: 'primary-tool',
        onClick: async function () {
          if (isGeneratingAI) return;
          const ok = await app.askQuiz({
            reason: '🎲 GENERATE TEMA & KOSAKATA BARU (UNLIMITED)',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            app.cycleTheme(true);
            let nextLocalIdx = currentSetIndex;
            while (nextLocalIdx === currentSetIndex && WORD_SETS.length > 1) {
              nextLocalIdx = Math.floor(Math.random() * WORD_SETS.length);
            }
            buildLevel(level, { forcedLocalIdx: nextLocalIdx });
          } else {
            app.toast('Jawaban belum tepat!');
          }
        }
      },
      {
        label: '⏭ Naik Lv (Soal)',
        className: 'primary-tool',
        onClick: async function () {
          if (isGeneratingAI) return;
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

  function drawLoadingOverlay(pal) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2 - 12;

    // Spinner melingkar
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pal.accent;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, pulseTime * 5, pulseTime * 5 + Math.PI * 1.3);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ Gemini AI meracik kosakata baru...', cx, cy + 44);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Level ' + level + ' • Bahasa Indonesia Populer', cx, cy + 62);
    ctx.restore();
  }

  function draw() {
    const pal = app.getThemePalette();

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, pal.bg2);
    bgGrad.addColorStop(1, pal.bg);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    if (isGeneratingAI) {
      drawLoadingOverlay(pal);
      return;
    }

    const solvedCount = placedWords.filter(function (pw) {
      return pw.solved;
    }).length;
    ctx.fillStyle = pal.accent;
    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      '[' +
        currentSourceTag +
        '] ' +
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
        if (!node) return;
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
    if (!isGeneratingAI && placedWords.length > 0) {
      computeGeometry();
    }
  }

  function start() {
    const setup = app.useCanvasMode();
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;

    app.clearTouchControls();
    score = 0;
    setupToolbar();

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    lastTime = performance.now();
    isPaused = false;
    isDestroyed = false;
    isAdvancing = false;
    rafId = requestAnimationFrame(loop);

    const startLv = typeof app.getSavedLevel === 'function' ? app.getSavedLevel() : 1;
    buildLevel(startLv);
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
