/* =========================================================
   APP.JS — PENGENDALI UTAMA 6-IN-1 CPNS SKD 2026 ARCADE
   FIXED: Auto-Fit Canvas Anti-Oversize di Layar HP (iOS/Android)
   ========================================================= */

   window.GameModules = window.GameModules || {};

   window.GameApp = (function () {
     const BEST_STORAGE_KEY = 'skd2026_best_records';
     const SAVED_LEVEL_KEY = 'skd2026_saved_levels';
   
     // Daftar Tema Warna (Sinkron dengan CSS + Palet untuk Canvas)
     const THEMES = [
       {
         name: 'Cyber Navy',
         className: 'theme-cyber-navy',
         bg: '#060c1b',
         bg2: '#0f1b33',
         wall: '#1e293b',
         accent: '#38bdf8',
         accent2: '#818cf8',
         highlight: '#f8fafc',
         danger: '#ef4444',
         success: '#22c55e',
         warning: '#fbbf24'
       },
       {
         name: 'Emerald Matrix',
         className: 'theme-emerald-matrix',
         bg: '#04120f',
         bg2: '#09241e',
         wall: '#134e4a',
         accent: '#10b981',
         accent2: '#34d399',
         highlight: '#ecfdf5',
         danger: '#fb7185',
         success: '#4ade80',
         warning: '#facc15'
       },
       {
         name: 'Crimson Arcade',
         className: 'theme-crimson-arcade',
         bg: '#14060b',
         bg2: '#260c16',
         wall: '#4c1d2e',
         accent: '#fb7185',
         accent2: '#f43f5e',
         highlight: '#fff1f2',
         danger: '#f97316',
         success: '#4ade80',
         warning: '#fde047'
       },
       {
         name: 'Sunset Gold',
         className: 'theme-sunset-gold',
         bg: '#120c04',
         bg2: '#241809',
         wall: '#452c10',
         accent: '#fbbf24',
         accent2: '#f97316',
         highlight: '#fffbeb',
         danger: '#ef4444',
         success: '#22c55e',
         warning: '#38bdf8'
       },
       {
         name: 'Royal Amethyst',
         className: 'theme-royal-amethyst',
         bg: '#0e0619',
         bg2: '#1d0e33',
         wall: '#3b1d66',
         accent: '#c084fc',
         accent2: '#a855f7',
         highlight: '#faf5ff',
         danger: '#fb7185',
         success: '#34d399',
         warning: '#fbbf24'
       },
       {
         name: 'Arctic Cobalt',
         className: 'theme-arctic-cobalt',
         bg: '#050d1a',
         bg2: '#0d1e36',
         wall: '#1d3b66',
         accent: '#60a5fa',
         accent2: '#22d3ee',
         highlight: '#f0f9ff',
         danger: '#f43f5e',
         success: '#34d399',
         warning: '#fcd34d'
       }
     ];
   
     const GAME_META = {
       doodle: { title: 'SKD Sky Jump', metric: 'score', defaultBest: 0 },
       woodbolt: { title: 'Wood & Bolt Extreme', metric: 'level', defaultBest: 1 },
       maze: { title: 'Labirin Anomali', metric: 'level', defaultBest: 1 },
       colorsort: { title: 'Baut Warna-Warni', metric: 'level', defaultBest: 1 },
       wordfinder: { title: 'Teka-Teki Nusantara', metric: 'level', defaultBest: 1 },
       pinball: { title: 'Pinball ASN Pro', metric: 'score', defaultBest: 0 }
     };
   
     let currentThemeIndex = 0;
     let activeGameId = null;
     let activeGameInstance = null;
     let currentLevel = 1;
     let currentScore = 0;
     let toastTimer = null;
   
     // Pelacakan ukuran kanvas aktif untuk Auto-Fit Anti-Oversize
     let isCanvasActive = false;
     let lastCanvasW = 0;
     let lastCanvasH = 0;
     let resizeTimer = null;
     let stageResizeObserver = null;
   
     // =========================================================
     // PENYIMPANAN SKOR TERTINGGI & LEVEL TERBAIK
     // =========================================================
     function loadBestRecords() {
       try {
         const raw = localStorage.getItem(BEST_STORAGE_KEY);
         return raw ? JSON.parse(raw) : {};
       } catch (e) {
         return {};
       }
     }
   
     function getBest(gameId) {
       const records = loadBestRecords();
       const def = GAME_META[gameId] ? GAME_META[gameId].defaultBest : 0;
       return typeof records[gameId] === 'number' ? records[gameId] : def;
     }
   
     function saveBest(gameId, value) {
       const records = loadBestRecords();
       const currentBest = getBest(gameId);
       if (value > currentBest) {
         records[gameId] = value;
         localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(records));
         refreshLobbyBestBadges();
         return value;
       }
       return currentBest;
     }
   
     function refreshLobbyBestBadges() {
       Object.keys(GAME_META).forEach(function (id) {
         const el = document.getElementById('best-' + id);
         if (el) el.textContent = getBest(id);
       });
     }

     function loadSavedLevels() {
        try {
          const raw = localStorage.getItem(SAVED_LEVEL_KEY);
          return raw ? JSON.parse(raw) : {};
        } catch (e) {
          return {};
        }
      }
    
      function getSavedLevel(gameId) {
        const id = gameId || activeGameId;
        const records = loadSavedLevels();
        if (typeof records[id] === 'number' && records[id] >= 1) {
          return records[id];
        }
        if (GAME_META[id] && GAME_META[id].metric === 'level') {
          return Math.max(1, getBest(id));
        }
        return 1;
      }
    
      function saveLevelProgress(gameId, lv) {
        const id = gameId || activeGameId;
        if (!id || typeof lv !== 'number' || lv < 1) return;
        const records = loadSavedLevels();
        records[id] = Math.floor(lv);
        localStorage.setItem(SAVED_LEVEL_KEY, JSON.stringify(records));
      } 

     // =========================================================
     // TEMA DINAMIS (OTOMATIS NAIK LEVEL / TOMBOL RUBAH TEMA)
     // =========================================================
     function applyTheme(index) {
       const shell = document.getElementById('app-shell');
       if (!shell) return THEMES[0];
   
       currentThemeIndex = ((index % THEMES.length) + THEMES.length) % THEMES.length;
       THEMES.forEach(function (t) {
         shell.classList.remove(t.className);
       });
       const chosen = THEMES[currentThemeIndex];
       shell.classList.add(chosen.className);
       return chosen;
     }
   
     function cycleTheme(randomDifferent) {
       if (randomDifferent && THEMES.length > 1) {
         let nextIdx = currentThemeIndex;
         while (nextIdx === currentThemeIndex) {
           nextIdx = Math.floor(Math.random() * THEMES.length);
         }
         return applyTheme(nextIdx);
       }
       return applyTheme(currentThemeIndex + 1);
     }
   
     function getThemePalette() {
       return THEMES[currentThemeIndex];
     }
   
     // =========================================================
     // NAVIGASI LAYAR (LOBBY / GAME / SUMMARY)
     // =========================================================
     function showScreen(screenId) {
       ['screen-lobby', 'screen-game', 'screen-summary'].forEach(function (id) {
         const el = document.getElementById(id);
         if (el) el.classList.toggle('active', id === screenId);
       });
     }
   
     // =========================================================
     // UTILITAS ARENA GAME (HUD, TOOLBAR, CANVAS, DOM, TOAST)
     // =========================================================
     function updateHUD(opts) {
       const data = opts || {};
       if (typeof data.level === 'number') {
        currentLevel = data.level;
        if (activeGameId) saveLevelProgress(activeGameId, currentLevel);
      }
       if (typeof data.score === 'number') currentScore = data.score;
   
       if (activeGameId) {
         const meta = GAME_META[activeGameId];
         const metricVal = meta.metric === 'level' ? currentLevel : currentScore;
         const savedBest = saveBest(activeGameId, metricVal);
         const hudBestVal = typeof data.best === 'number' ? Math.max(data.best, savedBest) : savedBest;
   
         const elLv = document.getElementById('hud-level');
         const elSc = document.getElementById('hud-score');
         const elBs = document.getElementById('hud-best');
         if (elLv) elLv.textContent = currentLevel;
         if (elSc) elSc.textContent = currentScore;
         if (elBs) elBs.textContent = hudBestVal;
       }
     }
   
     function setToolbar(buttons) {
       const list = buttons || [];
       const bar = document.getElementById('game-toolbar');
       if (!bar) return;
       bar.innerHTML = '';
   
       list.forEach(function (cfg) {
         const btn = document.createElement('button');
         btn.className = ('tool-btn ' + (cfg.className || '')).trim();
         btn.innerHTML = cfg.label;
         if (cfg.id) btn.id = cfg.id;
         btn.addEventListener('click', cfg.onClick);
         bar.appendChild(btn);
       });
     }
   
     function setTouchControls(contentElOrHtml) {
       const container = document.getElementById('touch-controls');
       if (!container) return;
   
       if (!contentElOrHtml) {
         container.innerHTML = '';
         container.classList.add('hidden');
         return;
       }
   
       container.innerHTML = '';
       if (typeof contentElOrHtml === 'string') {
         container.innerHTML = contentElOrHtml;
       } else {
         container.appendChild(contentElOrHtml);
       }
       container.classList.remove('hidden');
     }
   
     function clearTouchControls() {
       setTouchControls(null);
     }
   
     function measureStageSize() {
       const stage = document.getElementById('game-stage');
       if (!stage) return { width: 320, height: 420 };
       const width = Math.max(240, Math.floor(stage.clientWidth));
       const height = Math.max(220, Math.floor(stage.clientHeight));
       return { width: width, height: height };
     }
   
     function useCanvasMode() {
       const canvas = document.getElementById('game-canvas');
       const domBoard = document.getElementById('dom-board-container');
   
       domBoard.classList.add('hidden');
       domBoard.innerHTML = '';
       canvas.classList.remove('hidden');
   
       const size = measureStageSize();
       const width = size.width;
       const height = size.height;
       const dpr = Math.min(window.devicePixelRatio || 1, 2);
   
       canvas.width = Math.floor(width * dpr);
       canvas.height = Math.floor(height * dpr);
       // Gunakan 100% agar tidak pernah memaksa stage melar atau kepotong
       canvas.style.width = '100%';
       canvas.style.height = '100%';
   
       const ctx = canvas.getContext('2d');
       ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
   
       isCanvasActive = true;
       lastCanvasW = width;
       lastCanvasH = height;
   
       return { canvas: canvas, ctx: ctx, width: width, height: height, dpr: dpr };
     }
   
     function getCanvasSize() {
       return { width: lastCanvasW, height: lastCanvasH };
     }
   
     function useDomMode() {
       const canvas = document.getElementById('game-canvas');
       const domBoard = document.getElementById('dom-board-container');
   
       isCanvasActive = false;
       canvas.classList.add('hidden');
       domBoard.classList.remove('hidden');
       domBoard.innerHTML = '';
       return domBoard;
     }
   
     function toast(message, duration) {
       const ms = duration || 2000;
       const stage = document.getElementById('game-stage');
       if (!stage) return;
   
       const existing = stage.querySelector('.game-toast');
       if (existing) existing.remove();
       if (toastTimer) clearTimeout(toastTimer);
   
       const el = document.createElement('div');
       el.className = 'game-toast';
       el.textContent = message;
       stage.appendChild(el);
   
       toastTimer = setTimeout(function () {
         el.remove();
       }, ms);
     }
   
     async function askQuiz(options) {
       const opts = options || {};
       if (activeGameInstance && typeof activeGameInstance.pause === 'function') {
         activeGameInstance.pause();
       }
       const result = await window.SKDQuiz.triggerQuiz(
         Object.assign({ level: currentLevel }, opts)
       );
       if (activeGameInstance && typeof activeGameInstance.resume === 'function') {
         activeGameInstance.resume();
       }
       return result;
     }
   
     // =========================================================
     // AUTO-RESIZE OBSERVER UNTUK STAGE (SAFARI/CHROME MOBILE)
     // =========================================================
     function handleStageResize() {
       if (!isCanvasActive || !activeGameInstance) return;
       const modalQuiz = document.getElementById('modal-quiz');
       if (modalQuiz && !modalQuiz.classList.contains('hidden')) return;
   
       const size = measureStageSize();
       if (Math.abs(size.width - lastCanvasW) <= 3 && Math.abs(size.height - lastCanvasH) <= 3) {
         return;
       }
   
       if (typeof activeGameInstance.onResize === 'function') {
         const setup = useCanvasMode();
         activeGameInstance.onResize(setup);
       }
     }
   
     function initStageResizeWatcher() {
       const stage = document.getElementById('game-stage');
       if (!stage) return;
   
       const triggerDebounced = function () {
         if (resizeTimer) clearTimeout(resizeTimer);
         resizeTimer = setTimeout(handleStageResize, 120);
       };
   
       if (typeof ResizeObserver !== 'undefined') {
         stageResizeObserver = new ResizeObserver(triggerDebounced);
         stageResizeObserver.observe(stage);
       }
       window.addEventListener('resize', triggerDebounced);
     }
   
     // =========================================================
     // MULAI & HENTIKAN GAME (DENGAN AUTO-FIT 2-TAHAP)
     // =========================================================
     function stopActiveGame() {
       if (activeGameInstance && typeof activeGameInstance.destroy === 'function') {
         activeGameInstance.destroy();
       }
       activeGameInstance = null;
       isCanvasActive = false;
       lastCanvasW = 0;
       lastCanvasH = 0;
       clearTouchControls();
       setToolbar([]);
     }
   
     function mountAndFitGame(gameId, attempt) {
       const moduleFactory = window.GameModules[gameId];
       if (!moduleFactory) return;
   
       activeGameInstance = moduleFactory(window.GameApp);
       if (activeGameInstance && typeof activeGameInstance.start === 'function') {
         activeGameInstance.start();
       }
   
       // Setelah start() selesai (toolbar & touch controls sudah masuk DOM),
       // cek apakah tinggi stage menyusut dibanding saat useCanvasMode() pertama dipanggil.
       if (isCanvasActive && attempt < 2) {
         const afterSize = measureStageSize();
         const diffW = Math.abs(afterSize.width - lastCanvasW);
         const diffH = Math.abs(afterSize.height - lastCanvasH);
   
         if (diffW > 2 || diffH > 2) {
           if (typeof activeGameInstance.onResize === 'function') {
             const setup = useCanvasMode();
             activeGameInstance.onResize(setup);
           } else {
             // Restart cepat tanpa menghapus toolbar/touch controls agar ukuran kanvas 100% pas!
             if (typeof activeGameInstance.destroy === 'function') {
               activeGameInstance.destroy();
             }
             activeGameInstance = null;
             mountAndFitGame(gameId, attempt + 1);
           }
         }
       }
     }
   
     function startGame(gameId) {
       const moduleFactory = window.GameModules[gameId];
       if (!moduleFactory) {
         alert('File game "' + gameId + '" belum dimuat. Pastikan semua file di folder games/ sudah diisi!');
         return;
       }
   
       stopActiveGame();
       window.SKDQuiz.resetSessionHistory();
   
       activeGameId = gameId;
       currentLevel = getSavedLevel(gameId);
       currentScore = 0;
   
       const meta = GAME_META[gameId];
       const titleEl = document.getElementById('hud-game-title');
       if (titleEl) titleEl.textContent = meta.title;
   
       showScreen('screen-game');
       updateHUD({ level: currentLevel, score: 0, best: getBest(gameId) });
   
       // Tunggu layout aktif terbaca sebelum mount & auto-fit
       requestAnimationFrame(function () {
         mountAndFitGame(gameId, 0);
       });
     }
   
     // =========================================================
     // LAYAR EVALUASI & PEMBAHASAN TRIK RAHASIA SETELAH SELESAI
     // =========================================================
     function openSummaryScreen(opts) {
       const isGlobal = opts && opts.isGlobal;
       stopActiveGame();
   
       const history = isGlobal
         ? window.SKDQuiz.getGlobalHistory()
         : window.SKDQuiz.getSessionHistory();
       const stats = window.SKDQuiz.getStats(history);
   
       const subEl = document.getElementById('summary-game-subtitle');
       if (subEl) {
         if (isGlobal) {
           subEl.textContent = 'Rekap Semua Sesi Latihan SKD CPNS 2026';
         } else {
           const title = GAME_META[activeGameId] ? GAME_META[activeGameId].title : 'Latihan SKD';
           subEl.textContent = title + ' • Level ' + currentLevel + ' • Skor: ' + currentScore;
         }
       }
   
       document.getElementById('sum-total').textContent = stats.total;
       document.getElementById('sum-correct').textContent = stats.correct;
       document.getElementById('sum-wrong').textContent = stats.wrong;
       document.getElementById('sum-accuracy').textContent = stats.accuracy + '%';
   
       const listEl = document.getElementById('review-list');
       listEl.innerHTML = '';
   
       if (history.length === 0) {
         listEl.innerHTML =
           '<div class="review-empty">' +
           'Belum ada soal SKD yang dijawab pada sesi ini.<br/>' +
           'Gunakan fitur <strong>Bantuan / Naik Level / Ganti Tema / Lanjut Nyawa</strong> di dalam game untuk memicu soal HOTS 2026!' +
           '</div>';
       } else {
         history
           .slice()
           .reverse()
           .forEach(function (item, idx) {
             const card = document.createElement('div');
             card.className = 'review-item ' + (item.isCorrect ? 'is-correct' : 'is-wrong');
             card.innerHTML =
               '<div class="review-meta">' +
               '<span>#' + (history.length - idx) + ' • ' + escapeHTML(item.category) + ' (' + escapeHTML(item.subtopic) + ')</span>' +
               '<span class="' + (item.isCorrect ? 'review-badge-ok' : 'review-badge-no') + '">' +
               (item.isCorrect ? '✔ BENAR' : '✖ SALAH') +
               '</span>' +
               '</div>' +
               '<div class="review-q">' + escapeHTML(item.question) + '</div>' +
               '<div class="review-ans">' +
               '<strong>Jawabanmu:</strong> ' + escapeHTML(item.userAnswerText) + '<br/>' +
               '<strong>Kunci Jawaban:</strong> ' + escapeHTML(item.correctAnswerText) +
               '</div>' +
               '<div class="review-trick">' +
               '<strong>💡 Trik Rahasia Cepat:</strong><br/>' + escapeHTML(item.trick) +
               '</div>' +
               '<div class="review-explain">' +
               '<strong>📖 Analisis Pembahasan:</strong><br/>' + escapeHTML(item.explanation) +
               '</div>';
             listEl.appendChild(card);
           });
       }
   
       const btnAgain = document.getElementById('btn-play-again');
       if (btnAgain) {
         btnAgain.style.display = isGlobal || !activeGameId ? 'none' : 'block';
       }
   
       showScreen('screen-summary');
     }
   
     function escapeHTML(str) {
       return String(str)
         .replace(/&/g, '&amp;')
         .replace(/</g, '&lt;')
         .replace(/>/g, '&gt;')
         .replace(/"/g, '&quot;');
     }
   
     // =========================================================
     // INISIALISASI EVENT LISTENER UTAMA
     // =========================================================
     function init() {
       window.SKDQuiz.initApiModal();
       refreshLobbyBestBadges();
       applyTheme(0);
       initStageResizeWatcher();
        // Kunci menu tahan lama (contextmenu / blok teks) khusus di layar arena game
    const gameScreen = document.getElementById('screen-game');
    if (gameScreen) {
      gameScreen.addEventListener('contextmenu', function (e) {
        e.preventDefault();
      });
      gameScreen.addEventListener('selectstart', function (e) {
        e.preventDefault();
      });
    }

    // Cegah pinch-zoom tak sengaja saat bermain di iOS Safari
    document.addEventListener('gesturestart', function (e) {
      e.preventDefault();
    });
   
       const catPills = document.querySelectorAll('#category-pills .cat-pill');
       catPills.forEach(function (pill) {
         pill.addEventListener('click', function () {
           catPills.forEach(function (p) {
             p.classList.remove('active');
           });
           pill.classList.add('active');
           window.SKDQuiz.setCategory(pill.dataset.cat);
         });
       });
   
       document.querySelectorAll('.game-card').forEach(function (card) {
         card.addEventListener('click', function () {
           const gameId = card.dataset.game;
           startGame(gameId);
         });
       });
   
       const btnExit = document.getElementById('btn-exit-game');
       if (btnExit) {
         btnExit.addEventListener('click', function () {
           const hasAnswered = window.SKDQuiz.getSessionHistory().length > 0;
           if (hasAnswered) {
             openSummaryScreen({ isGlobal: false });
           } else {
             stopActiveGame();
             showScreen('screen-lobby');
           }
         });
       }
   
       const btnFinish = document.getElementById('btn-finish-session');
       if (btnFinish) {
         btnFinish.addEventListener('click', function () {
           openSummaryScreen({ isGlobal: false });
         });
       }
   
       const btnGlobalStats = document.getElementById('btn-stats-global');
       if (btnGlobalStats) {
         btnGlobalStats.addEventListener('click', function () {
           openSummaryScreen({ isGlobal: true });
         });
       }
   
       const btnPlayAgain = document.getElementById('btn-play-again');
       if (btnPlayAgain) {
         btnPlayAgain.addEventListener('click', function () {
           if (activeGameId) startGame(activeGameId);
         });
       }
   
       const btnBackLobby = document.getElementById('btn-back-lobby');
       if (btnBackLobby) {
         btnBackLobby.addEventListener('click', function () {
           stopActiveGame();
           refreshLobbyBestBadges();
           showScreen('screen-lobby');
         });
       }
     }
   
     document.addEventListener('DOMContentLoaded', init);
   
     return {
        updateHUD: updateHUD,
        saveBest: saveBest,
        getBest: getBest,
        getSavedLevel: getSavedLevel,
        saveLevelProgress: saveLevelProgress,
        cycleTheme: cycleTheme,
        getThemePalette: getThemePalette,
        setToolbar: setToolbar,
        setTouchControls: setTouchControls,
        clearTouchControls: clearTouchControls,
        useCanvasMode: useCanvasMode,
        getCanvasSize: getCanvasSize,
        useDomMode: useDomMode,
        toast: toast,
        askQuiz: askQuiz,
        openSummaryScreen: openSummaryScreen
      };
   })();
