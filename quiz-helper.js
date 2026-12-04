/* =========================================================
   QUIZ-HELPER.JS — ASISTEN CERDAS SOAL SKD CPNS 2026
   Fitur di setiap soal (TANPA membocorkan jawaban langsung):
   1. Stopwatch Pacing CAT BKN (Target <= 54 detik/soal)
   2. 📐 Cara Rumus (Rumus / Kerangka Pikir via AI + Offline)
   3. 👀 Spoiler Halus (Clue Konsep tanpa sebut opsi/hasil)
   4. ✂️ Eliminasi 50:50 (Buang 2 pengecoh via Gemini AI)
   5. 🔍 Kata Kunci (Sorot kata jebakan SKD di teks soal)
   6. 📝 Coretan & Kalkulator Mini (Scratchpad TIU)
   ========================================================= */

   (function () {
    const STORAGE_KEY_API = 'skd2026_gemini_api_key';
    const STORAGE_KEY_MODEL = 'skd2026_gemini_model';
  
    let currentSig = '';
    let originalQuestionText = '';
    let keywordsHighlighted = false;
    let helperCache = {};
    let eliminatedDone = false;
    let activeTab = '';
    let isAnswered = false;
  
    // State Stopwatch Pacing CAT BKN
    let timerInterval = null;
    let elapsedSec = 0;
  
    // =========================================================
    // INJEKSI CSS OTOMATIS (TANPA PERLU EDIT STYLE.CSS)
    // =========================================================
    function injectStyles() {
      if (document.getElementById('skd-quiz-helper-styles')) return;
      const style = document.createElement('style');
      style.id = 'skd-quiz-helper-styles';
      style.textContent =
        '.skd-helper-root{margin-top:8px;display:flex;flex-direction:column;gap:7px;}' +
        '.skd-helper-toprow{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;}' +
        '.skd-timer-pill{font-family:var(--font-mono,monospace);font-size:0.68rem;font-weight:800;padding:3px 9px;border-radius:999px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.35);color:#38bdf8;display:inline-flex;align-items:center;gap:5px;}' +
        '.skd-timer-pill.fast{border-color:rgba(34,197,94,0.5);color:#4ade80;}' +
        '.skd-timer-pill.warn{border-color:rgba(251,191,36,0.55);color:#fde047;}' +
        '.skd-timer-pill.slow{border-color:rgba(239,68,68,0.6);color:#fca5a5;}' +
        '.skd-helper-label{font-size:0.64rem;font-weight:700;color:#94a3b8;letter-spacing:0.03em;}' +
        '.skd-helper-bar{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;}' +
        '.skd-hbtn{padding:6px 3px;border-radius:8px;border:1px solid rgba(148,163,184,0.25);background:rgba(15,23,42,0.75);color:#e2e8f0;font-size:0.62rem;font-weight:700;line-height:1.2;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;transition:all 0.15s ease;text-align:center;}' +
        '.skd-hbtn:hover:not(:disabled){border-color:#38bdf8;background:rgba(56,189,248,0.14);}' +
        '.skd-hbtn:active:not(:disabled){transform:scale(0.95);}' +
        '.skd-hbtn.active{border-color:#fbbf24;background:rgba(251,191,36,0.18);color:#fde68a;}' +
        '.skd-hbtn:disabled{opacity:0.45;cursor:not-allowed;}' +
        '.skd-hbtn-ico{font-size:0.88rem;line-height:1;}' +
        '.skd-helper-drawer{background:rgba(9,15,29,0.92);border:1px solid rgba(56,189,248,0.38);border-radius:10px;padding:9px 10px;font-size:0.74rem;line-height:1.45;color:#e2e8f0;animation:skdFadeIn 0.18s ease;}' +
        '.skd-helper-drawer.hidden{display:none;}' +
        '.skd-drawer-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;padding-bottom:4px;border-bottom:1px solid rgba(148,163,184,0.18);}' +
        '.skd-drawer-title{font-size:0.7rem;font-weight:800;color:#38bdf8;text-transform:uppercase;letter-spacing:0.03em;}' +
        '.skd-drawer-close{background:transparent;border:none;color:#94a3b8;font-size:0.8rem;cursor:pointer;padding:0 4px;}' +
        '.skd-drawer-body{white-space:pre-line;}' +
        '.skd-drawer-note{margin-top:6px;font-size:0.64rem;color:#94a3b8;font-style:italic;}' +
        '.skd-scratch-wrap{display:flex;flex-direction:column;gap:6px;}' +
        '.skd-calc-row{display:flex;gap:5px;align-items:center;}' +
        '.skd-calc-input{flex:1;padding:6px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.3);background:#050a14;color:#f8fafc;font-family:var(--font-mono,monospace);font-size:0.74rem;outline:none;}' +
        '.skd-calc-input:focus{border-color:#38bdf8;}' +
        '.skd-calc-res{font-family:var(--font-mono,monospace);font-size:0.76rem;font-weight:800;color:#4ade80;min-width:56px;text-align:right;padding:0 4px;}' +
        '.skd-scratch-area{width:100%;min-height:58px;resize:vertical;padding:6px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.28);background:#050a14;color:#f8fafc;font-family:var(--font-mono,monospace);font-size:0.72rem;line-height:1.38;outline:none;}' +
        '.skd-scratch-area:focus{border-color:#38bdf8;}' +
        '.skd-kw-mark{background:rgba(251,191,36,0.28);color:#fef08a;padding:0 3px;border-radius:4px;font-weight:800;}' +
        '.skd-kw-trap{background:rgba(239,68,68,0.35);color:#fecaca;border:1px solid rgba(239,68,68,0.55);padding:0 4px;border-radius:4px;font-weight:800;}' +
        '.quiz-opt-btn.skd-eliminated{opacity:0.32!important;text-decoration:line-through;border-style:dashed!important;border-color:rgba(239,68,68,0.45)!important;pointer-events:none;}' +
        '@keyframes skdFadeIn{from{opacity:0;transform:translateY(-3px);}to{opacity:1;transform:translateY(0);}}';
      document.head.appendChild(style);
    }
  
    // =========================================================
    // UTILITAS AMAN & GEMINI API CLIENT
    // =========================================================
    function escapeHTML(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  
    function getApiKey() {
      return (localStorage.getItem(STORAGE_KEY_API) || '').trim();
    }
  
    function getSelectedModel() {
      return localStorage.getItem(STORAGE_KEY_MODEL) || 'gemini-3.5-flash';
    }
  
    function stripMarkdownFences(text) {
      return String(text)
        .split('\n')
        .filter(function (line) {
          return line.trim().indexOf('```') !== 0;
        })
        .join('\n')
        .trim();
    }
  
    async function callGeminiJSON(promptText) {
      const apiKey = getApiKey();
      if (!apiKey) return null;
  
      const primary = getSelectedModel();
      const rawModels = [
        primary,
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-3.5-pro',
        'gemini-2.5-flash'
      ];
      const models = rawModels.filter(function (v, i, a) {
        return a.indexOf(v) === i;
      });
  
      for (let i = 0; i < models.length; i++) {
        const model = models[i];
        try {
          const url =
            '[https://generativelanguage.googleapis.com/v1beta/models/](https://generativelanguage.googleapis.com/v1beta/models/)' +
            encodeURIComponent(model) +
            ':generateContent?key=' +
            encodeURIComponent(apiKey);
  
          const controller = new AbortController();
          const timer = setTimeout(function () {
            controller.abort();
          }, 11000);
  
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptText }] }],
              generationConfig: {
                temperature: 0.4,
                responseMimeType: 'application/json'
              }
            })
          });
          clearTimeout(timer);
  
          if (!res.ok) continue;
  
          const data = await res.json();
          const cand = data && data.candidates && data.candidates[0];
          const part = cand && cand.content && cand.content.parts && cand.content.parts[0];
          if (!part || !part.text) continue;
  
          return JSON.parse(stripMarkdownFences(part.text));
        } catch (e) {
          // Lanjut ke model cadangan berikutnya
        }
      }
      return null;
    }
  
    // =========================================================
    // BACA KONTEKS SOAL AKTIF DARI MODAL KUIS
    // =========================================================
    function readCurrentQuizContext() {
      const modal = document.getElementById('modal-quiz');
      if (!modal) return null;
  
      const qEl = modal.querySelector('.quiz-question');
      const optWrap = modal.querySelector('.quiz-options');
      const badgeEl = modal.querySelector('.q-badge');
  
      const questionText = originalQuestionText || (qEl ? qEl.textContent.trim() : '');
      const categoryText = badgeEl ? badgeEl.textContent.trim() : 'SKD CPNS 2026';
      const optBtns = optWrap ? Array.from(optWrap.querySelectorAll('.quiz-opt-btn')) : [];
      const options = optBtns.map(function (btn, idx) {
        const letter = String.fromCharCode(65 + idx);
        const raw = btn.textContent.trim().replace(/^[A-E][\.\)\s]+/, '').trim();
        return letter + '. ' + raw;
      });
  
      return {
        question: questionText,
        category: categoryText,
        options: options,
        optBtns: optBtns
      };
    }
  
    // =========================================================
    // GENERATOR FALLBACK OFFLINE (RUMUS & SPOILER TANPA JAWABAN)
    // =========================================================
    function buildOfflineFormula(ctx) {
      const text = (ctx.category + ' ' + ctx.question).toLowerCase();
  
      // 1. Deteksi Pola TIU Numerik & Logika
      if (/deret|pola bilangan|angka selanjutnya|suku berikut|\d+\s*,\s*\d+\s*,\s*\d+/.test(text)) {
        return (
          '📐 Kerangka Pengerjaan Deret Angka:\n' +
          '1. Hitung selisih antar suku berurutan (+ atau -). Jika belum teratur, cek selisih tingkat ke-2.\n' +
          '2. Jika naik/turun drastis, uji pola perkalian/pembagian (×2, ×3) atau pangkat (n², n³).\n' +
          '3. Jika naik-turun bergantian, pecah menjadi 2 seri (lompat 1 suku: ganjil sendiri, genap sendiri).'
        );
      }
      if (/pekerja|hari|selesai|kecepatan|waktu|jarak|berbalik|senilai/.test(text)) {
        return (
          '📐 Rumus Perbandingan & Gerak:\n' +
          '• Perbandingan Senilai: A1 / B1 = A2 / B2 (kali silang).\n' +
          '• Perbandingan Berbalik Nilai (pekerja vs hari, kecepatan vs waktu): A1 × B1 = A2 × B2 (kali lurus).\n' +
          '• Gerak: Jarak (s) = Kecepatan (v) × Waktu (t).\n' +
          '• Berpapasan: t = s / (v1 + v2)  |  Menyusul: t = Δs / (v2 - v1).'
        );
      }
      if (/persen|%|diskon|untung|rugi|bunga|harga beli|harga jual|rata-rata|mean/.test(text)) {
        return (
          '📐 Rumus Aritmetika Sosial & Statistik:\n' +
          '• % Untung/Rugi = (Selisih / Harga Beli) × 100%.\n' +
          '• Diskon Bertingkat (a% lalu b%): Total Diskon = a + b - (a × b / 100)%.\n' +
          '• Rata-rata Gabungan: Xgab = (n1·X1 + n2·X2) / (n1 + n2).\n' +
          '• Tips: Gunakan kolom Kalkulator Mini di tombol 📝 Coretan.'
        );
      }
      if (/semua|sebagian|beberapa|jika|maka|premis|kesimpulan|silogisme/.test(text)) {
        return (
          '📐 Rumus Penarikan Kesimpulan (Silogisme):\n' +
          '1. Semua A = B, dan Sebagian C = A → Kesimpulan: Sebagian C = B.\n' +
          '2. Modus Ponens: P → Q, P benar ⇒ Q benar.\n' +
          '3. Modus Tollens / Kontraposisi: P → Q setara dengan ¬Q → ¬P.\n' +
          '4. Dilarang menarik kesimpulan "Semua" jika salah satu premis memuat kata "Sebagian/Ada".'
        );
      }
      if (/peluang|kombinasi|permutasi|cara menyusun|duduk melingkar|dadu|koin/.test(text)) {
        return (
          '📐 Rumus Peluang & Kaidah Pencacahan:\n' +
          '• Urutan diperhatikan (ketua/sekretaris/peringkat): Permutasi P(n,r) = n! / (n-r)!.\n' +
          '• Urutan bebas (tim/jabat tangan): Kombinasi C(n,r) = n! / [r!(n-r)!].\n' +
          '• Duduk melingkar (siklis): (n - 1)!.\n' +
          '• Peluang P(A) = n(A) / n(S).'
        );
      }
      if (/analogi|padanan|hubungan kata|::|:/.test(text)) {
        return (
          '📐 Cara Merumus Analogi Verbal:\n' +
          '1. Buat 1 kalimat penghubung yang sangat spesifik antara pasangan kata soal (misal: "X adalah alat untuk Y").\n' +
          '2. Pastikan arah hubungan (kiri → kanan) identik pada pilihan jawaban.\n' +
          '3. Perhatikan jenis kata (kata benda, kerja, sifat) agar tidak tertukar.'
        );
      }
  
      // 2. Deteksi TKP (ASN BerAKHLAK)
      if (/tkp|pelayanan|jejaring|sosial budaya|profesional|anti radikalisme|atasan|rekan kerja|pelanggan|warga/.test(text)) {
        return (
          '📐 Kerangka Skor 5 TKP (Core Values BerAKHLAK):\n' +
          '1. Identifikasi sub-aspek soal (Pelayanan Publik, Profesionalisme, Jejaring Kerja, TIK, Sosial Budaya, Anti Radikalisme).\n' +
          '2. Eliminasi opsi yang pasif ("diam saja", "menunggu perintah") atau emosional/otoriter.\n' +
          '3. Pilih tindakan paling SOLUTIF, proaktif, ramah, sesuai SOP, dan mengutamakan kepentingan publik/instansi.'
        );
      }
  
      // 3. Deteksi TWK
      if (/twk|uud|pancasila|pasal|bela negara|nasionalisme|integritas|pilar|kalimat efektif|eyd|baku/.test(text)) {
        return (
          '📐 Kerangka Analisis TWK HOTS 2026:\n' +
          '1. Pisahkan cerita pengantar dengan inti pertanyaan di kalimat terakhir.\n' +
          '2. Cocokkan kasus dengan nilai dasarnya: Integritas (jujur/anti-korupsi), Nasionalisme (cinta bangsa), Bela Negara (aksi nyata jaga kedaulatan), atau Bahasa (struktur S-P-O-K tanpa kata mubazir).\n' +
          '3. Hati-hati terhadap opsi yang terdengar baik tetapi tidak menjawab inti pertanyaan.'
        );
      }
  
      return (
        '📐 Langkah Sistematis Menjawab Soal SKD:\n' +
        '1. Baca kalimat terakhir terlebih dahulu untuk tahu apa yang ditanyakan.\n' +
        '2. Tandai batasan soal (pakai tombol 🔍 Kata Kunci) agar tidak kena jebakan kata negatif.\n' +
        '3. Eliminasi 2 opsi yang paling jauh dari konteks, lalu bandingkan opsi paling logis & lengkap.'
      );
    }
  
    function buildOfflineSpoiler(ctx) {
      const text = (ctx.category + ' ' + ctx.question).toLowerCase();
      const hasNegTrap = /\b(kecuali|bukan|tidak|selain|yang salah)\b/i.test(ctx.question);
  
      let clue = '';
      if (hasNegTrap) {
        clue += '⚠️ Perhatikan baik-baik! Soal ini memuat kata PENGECUALIAN — cari opsi yang justru bertolak belakang dengan pernyataan utama.\n\n';
      }
  
      if (/tkp|rekan|atasan|masyarakat|pelanggan|kantor|tim/.test(text)) {
        clue +=
          '👀 Clue Konsep TKP:\n' +
          'Di antara pilihan yang sama-sama terlihat positif, skor tertinggi (5) biasanya bukan sekadar "setuju/patuh", melainkan yang menunjukkan INISIATIF NYATA, solusi konkret, dan tetap menjaga aturan serta harmoni tim.';
      } else if (/tiu|deret|hitung|persen|hari|jam|km|premis|semua|sebagian/.test(text)) {
        clue +=
          '👀 Clue Logika/Hitung TIU:\n' +
          'Cek kembali satuan akhir dan angka satuan (digit terakhir) dari perhitunganmu. Untuk soal logika, buang opsi yang menambahkan informasi baru di luar teks soal.';
      } else {
        clue +=
          '👀 Clue Konsep TWK/SKD:\n' +
          'Fokus pada kata kunci inti di kalimat penanya. Opsi jebakan biasanya memakai istilah mirip tetapi berbeda ranah (misalnya mencampuradukkan nilai Pancasila antar sila atau kewenangan antar lembaga).';
      }
  
      return clue;
    }
  
    // =========================================================
    // FITUR 1: STOPWATCH PACING CAT BKN
    // =========================================================
    function formatTimeMMSS(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return m + ':' + s;
    }
  
    function updateTimerUI() {
      const pill = document.getElementById('skd-timer-pill');
      if (!pill) return;
  
      pill.classList.remove('fast', 'warn', 'slow');
      let status = '';
      if (elapsedSec <= 35) {
        pill.classList.add('fast');
        status = isAnswered ? 'Cepat!' : 'Cepat';
      } else if (elapsedSec <= 54) {
        pill.classList.add('warn');
        status = isAnswered ? 'Pas Target' : 'Target ≤54d';
      } else {
        pill.classList.add('slow');
        status = isAnswered ? 'Perlu Lebih Cepat' : 'Lewat 54d';
      }
  
      pill.textContent = (isAnswered ? '🏁 ' : '⏱️ ') + formatTimeMMSS(elapsedSec) + ' • ' + status;
    }
  
    function startStopwatch() {
      stopStopwatch();
      elapsedSec = 0;
      updateTimerUI();
      timerInterval = setInterval(function () {
        if (isAnswered) {
          stopStopwatch();
          return;
        }
        elapsedSec++;
        updateTimerUI();
      }, 1000);
    }
  
    function stopStopwatch() {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }
  
    // =========================================================
    // FITUR 2: SOROT KATA KUNCI & JEBAKAN SKD
    // =========================================================
    function toggleKeywordHighlight() {
      const modal = document.getElementById('modal-quiz');
      const qEl = modal ? modal.querySelector('.quiz-question') : null;
      if (!qEl || !originalQuestionText) return;
  
      keywordsHighlighted = !keywordsHighlighted;
      const btnKw = document.getElementById('skd-hbtn-kw');
      if (btnKw) btnKw.classList.toggle('active', keywordsHighlighted);
  
      if (!keywordsHighlighted) {
        qEl.textContent = originalQuestionText;
        if (activeTab === 'kw') hideDrawer();
        return;
      }
  
      let safeHtml = escapeHTML(originalQuestionText);
  
      // 1. Kata jebakan negatif (merah menyala)
      const trapRegex = /\b(KECUALI|BUKAN|TIDAK|SELAIN|YANG SALAH|TIDAK TEPAT|TANPA|DILARANG)\b/gi;
      const trapsFound = [];
      safeHtml = safeHtml.replace(trapRegex, function (m) {
        if (trapsFound.indexOf(m.toUpperCase()) === -1) trapsFound.push(m.toUpperCase());
        return '<mark class="skd-kw-trap">' + m + '</mark>';
      });
  
      // 2. Kata pengunci logika, skala & angka (kuning emas)
      const anchorRegex =
        /\b(PALING|UTAMA|MINIMAL|MAKSIMAL|SEMUA|SEBAGIAN|BEBERAPA|HANYA|BERBANDING TERBALIK|BERBANDING LURUS|SENILAI|PASAL\s+\d+[A-Z]?|SILA\s+KE-\d|\d+(?:[.,]\d+)?%|\d+(?:[.,]\d+)?)\b/gi;
      safeHtml = safeHtml.replace(anchorRegex, function (m) {
        return '<mark class="skd-kw-mark">' + m + '</mark>';
      });
  
      qEl.innerHTML = safeHtml;
  
      const note =
        trapsFound.length > 0
          ? '⚠️ TERDETEKSI KATA JEBAKAN: ' +
            trapsFound.join(', ') +
            '\nJangan sampai terbalik memilih jawaban yang benar padahal soal meminta pengecualian!'
          : '✅ Kata kunci angka, skala, dan kuantor (Semua/Sebagian/Paling) telah disorot dengan warna kuning untuk membantu fokus.';
  
      showDrawer('kw', '🔍 Fokus Kata Kunci & Jebakan', note, 'Klik tombol 🔍 lagi untuk mematikan sorotan.');
    }
  
    // =========================================================
    // FITUR 3: CARA RUMUS & LANGKAH (TANPA JAWABAN LANGSUNG)
    // =========================================================
    async function handleFormulaClick() {
      if (activeTab === 'formula') {
        hideDrawer();
        return;
      }
  
      const ctx = readCurrentQuizContext();
      if (!ctx || !ctx.question) return;
  
      if (helperCache.formula) {
        showDrawer('formula', '📐 Cara Merumus & Langkah Pengerjaan', helperCache.formula.text, helperCache.formula.note);
        return;
      }
  
      if (!getApiKey()) {
        const offline = buildOfflineFormula(ctx);
        helperCache.formula = {
          text: offline,
          note: 'Mode Offline • Masukkan Gemini API Key (🔑) untuk rumus spesifik per soal.'
        };
        showDrawer('formula', '📐 Cara Merumus & Langkah Pengerjaan', offline, helperCache.formula.note);
        return;
      }
  
      showDrawer('formula', '📐 Cara Merumus & Langkah Pengerjaan', '⏳ Menyusun rumus & langkah pengerjaan...');
  
      const prompt =
        'Kamu adalah mentor CPNS SKD 2026. Siswa sedang mengerjakan soal ini dan meminta BANTUAN CARA MERUMUS / LANGKAH PENGERJAANNYA.\n' +
        'ATURAN MUTLAK:\n' +
        '- JANGAN PERNAH menyebutkan huruf opsi jawaban (A, B, C, D, atau E).\n' +
        '- JANGAN PERNAH menyebutkan angka hasil akhir atau kesimpulan final.\n' +
        '- Berikan HANYA: (1) Rumus/prinsip/pasal/nilai BerAKHLAK yang dipakai, dan (2) 2-3 langkah pendek cara mengerjakannya agar siswa menghitung/menyimpulkan sendiri.\n' +
        '- Maksimal 75 kata, bahasa Indonesia ringkas dan mudah dipahami.\n\n' +
        'Kategori: ' + ctx.category + '\n' +
        'Soal: ' + ctx.question + '\n\n' +
        'Balas HANYA JSON valid: {"formula": "isi cara merumus di sini"}';
  
      const res = await callGeminiJSON(prompt);
      if (res && typeof res.formula === 'string' && res.formula.trim()) {
        helperCache.formula = {
          text: res.formula.trim(),
          note: '✨ Dianalisis Gemini AI • Hasil akhir sengaja disembunyikan agar kamu berlatih sendiri.'
        };
      } else {
        helperCache.formula = {
          text: buildOfflineFormula(ctx),
          note: 'Mode Cadangan Lokal • Rumus umum sesuai tipe soal.'
        };
      }
  
      if (activeTab === 'formula') {
        showDrawer('formula', '📐 Cara Merumus & Langkah Pengerjaan', helperCache.formula.text, helperCache.formula.note);
      }
    }
  
    // =========================================================
    // FITUR 4: SPOILER HALUS (CLUE KONSEP TANPA BOCOR JAWABAN)
    // =========================================================
    async function handleSpoilerClick() {
      if (activeTab === 'spoiler') {
        hideDrawer();
        return;
      }
  
      const ctx = readCurrentQuizContext();
      if (!ctx || !ctx.question) return;
  
      if (helperCache.spoiler) {
        showDrawer('spoiler', '👀 Spoiler Halus (Clue Konsep)', helperCache.spoiler.text, helperCache.spoiler.note);
        return;
      }
  
      if (!getApiKey()) {
        const offline = buildOfflineSpoiler(ctx);
        helperCache.spoiler = {
          text: offline,
          note: 'Mode Offline • Aktifkan Gemini API Key (🔑) untuk spoiler kontekstual per soal.'
        };
        showDrawer('spoiler', '👀 Spoiler Halus (Clue Konsep)', offline, helperCache.spoiler.note);
        return;
      }
  
      showDrawer('spoiler', '👀 Spoiler Halus (Clue Konsep)', '⏳ Meracik petunjuk halus tanpa membocorkan jawaban...');
  
      const prompt =
        'Kamu adalah mentor CPNS SKD 2026. Siswa meminta SPOILER SEDIKIT / CLUE RINGAN untuk soal ini.\n' +
        'ATURAN MUTLAK:\n' +
        '- DILARANG KERAS menyebutkan huruf opsi (A/B/C/D/E).\n' +
        '- DILARANG KERAS menyebutkan kata/angka jawaban akhirnya secara langsung.\n' +
        '- Berikan HANYA 2 kalimat petunjuk halus: (1) arah konsep/ciri jawaban yang dicari, dan (2) jenis pengecoh yang sebaiknya dihindari.\n\n' +
        'Kategori: ' + ctx.category + '\n' +
        'Soal: ' + ctx.question + '\n' +
        'Pilihan:\n' + ctx.options.join('\n') + '\n\n' +
        'Balas HANYA JSON valid: {"clue": "isi petunjuk halus di sini"}';
  
      const res = await callGeminiJSON(prompt);
      if (res && typeof res.clue === 'string' && res.clue.trim()) {
        helperCache.spoiler = {
          text: res.clue.trim(),
          note: '✨ Clue Halus Gemini AI • Tetap butuh analisismu untuk menentukan opsi tepat.'
        };
      } else {
        helperCache.spoiler = {
          text: buildOfflineSpoiler(ctx),
          note: 'Mode Cadangan Lokal • Clue strategi pengerjaan.'
        };
      }
  
      if (activeTab === 'spoiler') {
        showDrawer('spoiler', '👀 Spoiler Halus (Clue Konsep)', helperCache.spoiler.text, helperCache.spoiler.note);
      }
    }
  
    // =========================================================
    // FITUR 5: ELIMINASI 50:50 (BUANG 2 OPSI PENGECOH VIA AI)
    // =========================================================
    async function handleEliminateClick() {
      if (eliminatedDone || isAnswered) return;
  
      const ctx = readCurrentQuizContext();
      if (!ctx || ctx.optBtns.length < 4) return;
  
      if (!getApiKey()) {
        showDrawer(
          'elim',
          '✂️ Eliminasi 50:50',
          'Fitur Eliminasi 2 Pengecoh membutuhkan Gemini API Key aktif agar sistem tidak salah mencoret jawaban yang benar.\n\nTips sementara: gunakan 📐 Rumus dan 👀 Spoiler untuk mengeliminasi opsi sendiri.',
          'Aktifkan API Key lewat ikon 🔑 di pojok kanan atas.'
        );
        return;
      }
  
      const btnElim = document.getElementById('skd-hbtn-elim');
      if (btnElim) btnElim.disabled = true;
  
      showDrawer('elim', '✂️ Eliminasi 50:50', '⏳ Menganalisis opsi untuk membuang 2 pengecoh...');
  
      const prompt =
        'Analisis soal CPNS SKD berikut secara internal untuk mengetahui 1 jawaban terbaik (atau skor 5 untuk TKP).\n' +
        'Lalu pilih TEPAT 2 indeks opsi (0=A, 1=B, 2=C, 3=D, 4=E) yang PASTI BUKAN jawaban terbaik (pengecoh terlemah).\n' +
        'DILARANG memasukkan indeks jawaban yang benar ke dalam wrongIndices!\n' +
        'Berikan juga 1 kalimat singkat alasan umum mengapa 2 pengecoh itu lemah TANPA membocorkan jawaban benar.\n\n' +
        'Kategori: ' + ctx.category + '\n' +
        'Soal: ' + ctx.question + '\n' +
        'Pilihan:\n' + ctx.options.join('\n') + '\n\n' +
        'Balas HANYA JSON valid: {"wrongIndices": [1, 3], "reason": "alasan singkat tanpa sebut jawaban benar"}';
  
      const res = await callGeminiJSON(prompt);
      if (isAnswered) return;
  
      if (res && Array.isArray(res.wrongIndices)) {
        const validIndices = res.wrongIndices
          .map(function (n) {
            return parseInt(n, 10);
          })
          .filter(function (n, i, arr) {
            return !isNaN(n) && n >= 0 && n < ctx.optBtns.length && arr.indexOf(n) === i;
          })
          .slice(0, 2);
  
        if (validIndices.length === 2) {
          eliminatedDone = true;
          validIndices.forEach(function (idx) {
            const btn = ctx.optBtns[idx];
            if (btn) {
              btn.classList.add('skd-eliminated');
              btn.disabled = true;
            }
          });
  
          const letters = validIndices
            .map(function (idx) {
              return String.fromCharCode(65 + idx);
            })
            .join(' & ');
  
          const msg =
            '✅ Opsi ' +
            letters +
            ' telah dicoret sebagai pengecoh!\n' +
            (res.reason ? res.reason : 'Sekarang fokus bandingkan 3 pilihan tersisa.');
  
          showDrawer('elim', '✂️ Eliminasi 50:50 Aktif', msg, 'Tersisa 3 pilihan untuk kamu analisis.');
          return;
        }
      }
  
      if (btnElim) btnElim.disabled = false;
      showDrawer(
        'elim',
        '✂️ Eliminasi 50:50',
        'Gagal menghubungi Gemini AI untuk eliminasi otomatis. Coba lagi sebentar atau gunakan 📐 Rumus.',
        'Pastikan koneksi internet & kuota API Key aktif.'
      );
    }
  
    // =========================================================
    // FITUR 6: CORETAN & KALKULATOR MINI (SCRATCHPAD TIU)
    // =========================================================
    function evaluateSafeMath(raw) {
      let expr = String(raw || '').trim();
      if (!expr) return '';
  
      // Normalisasi simbol matematika populer
      expr = expr
        .replace(/,/g, '.')
        .replace(/[×xX]/g, '*')
        .replace(/[÷:]/g, '/')
        .replace(/(\d+(?:\.\d+)?)%/g, '($1/100)')
        .replace(/\^/g, '**');
  
      // Validasi ketat: hanya angka, spasi, dan operator aritmetika dasar
      if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
        return '…';
      }
  
      try {
        const val = new Function('return (' + expr + ')')();
        if (typeof val === 'number' && isFinite(val)) {
          const rounded = Math.round(val * 10000) / 10000;
          return '= ' + rounded;
        }
        return '…';
      } catch (e) {
        return '…';
      }
    }
  
    function handleScratchpadClick() {
      if (activeTab === 'scratch') {
        hideDrawer();
        return;
      }
  
      const drawer = document.getElementById('skd-helper-drawer');
      if (!drawer) return;
  
      activeTab = 'scratch';
      syncActiveButtons();
  
      drawer.classList.remove('hidden');
      drawer.innerHTML =
        '<div class="skd-drawer-head">' +
        '<span class="skd-drawer-title">📝 Coretan & Kalkulator Mini TIU</span>' +
        '<button type="button" class="skd-drawer-close" id="skd-drawer-close-btn">✕</button>' +
        '</div>' +
        '<div class="skd-scratch-wrap">' +
        '<div class="skd-calc-row">' +
        '<input type="text" id="skd-calc-input" class="skd-calc-input" placeholder="Hitung cepat: mis. 240*15% atau (120+80)/4" autocomplete="off" />' +
        '<span id="skd-calc-res" class="skd-calc-res">= 0</span>' +
        '</div>' +
        '<textarea id="skd-scratch-area" class="skd-scratch-area" placeholder="Coret pola deret (+3, +6, +12) atau premis silogisme (A → B) di sini..."></textarea>' +
        '</div>';
  
      const closeBtn = document.getElementById('skd-drawer-close-btn');
      if (closeBtn) closeBtn.addEventListener('click', hideDrawer);
  
      const calcIn = document.getElementById('skd-calc-input');
      const calcOut = document.getElementById('skd-calc-res');
      const area = document.getElementById('skd-scratch-area');
  
      if (helperCache.calcText && calcIn) {
        calcIn.value = helperCache.calcText;
        if (calcOut) calcOut.textContent = evaluateSafeMath(calcIn.value) || '= 0';
      }
      if (helperCache.scratchText && area) {
        area.value = helperCache.scratchText;
      }
  
      if (calcIn && calcOut) {
        calcIn.addEventListener('input', function () {
          helperCache.calcText = calcIn.value;
          calcOut.textContent = evaluateSafeMath(calcIn.value) || '= 0';
        });
      }
      if (area) {
        area.addEventListener('input', function () {
          helperCache.scratchText = area.value;
        });
      }
    }
  
    // =========================================================
    // RENDER PANEL BANTUAN DI DALAM MODAL KUIS
    // =========================================================
    function syncActiveButtons() {
      const map = {
        formula: 'skd-hbtn-formula',
        spoiler: 'skd-hbtn-spoiler',
        elim: 'skd-hbtn-elim',
        scratch: 'skd-hbtn-scratch'
      };
      Object.keys(map).forEach(function (key) {
        const btn = document.getElementById(map[key]);
        if (btn) btn.classList.toggle('active', activeTab === key);
      });
    }
  
    function showDrawer(tabKey, title, bodyText, noteText) {
      const drawer = document.getElementById('skd-helper-drawer');
      if (!drawer) return;
  
      activeTab = tabKey;
      syncActiveButtons();
  
      drawer.classList.remove('hidden');
      drawer.innerHTML =
        '<div class="skd-drawer-head">' +
        '<span class="skd-drawer-title">' + escapeHTML(title) + '</span>' +
        '<button type="button" class="skd-drawer-close" id="skd-drawer-close-btn">✕</button>' +
        '</div>' +
        '<div class="skd-drawer-body">' + escapeHTML(bodyText) + '</div>' +
        (noteText ? '<div class="skd-drawer-note">' + escapeHTML(noteText) + '</div>' : '');
  
      const closeBtn = document.getElementById('skd-drawer-close-btn');
      if (closeBtn) closeBtn.addEventListener('click', hideDrawer);
    }
  
    function hideDrawer() {
      const drawer = document.getElementById('skd-helper-drawer');
      if (drawer) drawer.classList.add('hidden');
      activeTab = '';
      syncActiveButtons();
    }
  
    function mountHelperPanel(modal) {
      const optWrap = modal.querySelector('.quiz-options');
      if (!optWrap || !optWrap.parentNode) return;
  
      const existing = document.getElementById('skd-quiz-helper-root');
      if (existing) existing.remove();
  
      const root = document.createElement('div');
      root.id = 'skd-quiz-helper-root';
      root.className = 'skd-helper-root';
  
      root.innerHTML =
        '<div class="skd-helper-toprow">' +
        '<span id="skd-timer-pill" class="skd-timer-pill fast">⏱️ 00:00 • Cepat</span>' +
        '<span class="skd-helper-label">Bantuan Tanpa Bocor Jawaban:</span>' +
        '</div>' +
        '<div class="skd-helper-bar">' +
        '<button type="button" id="skd-hbtn-formula" class="skd-hbtn"><span class="skd-hbtn-ico">📐</span><span>Rumus</span></button>' +
        '<button type="button" id="skd-hbtn-spoiler" class="skd-hbtn"><span class="skd-hbtn-ico">👀</span><span>Spoiler</span></button>' +
        '<button type="button" id="skd-hbtn-elim" class="skd-hbtn"><span class="skd-hbtn-ico">✂️</span><span>50:50</span></button>' +
        '<button type="button" id="skd-hbtn-kw" class="skd-hbtn"><span class="skd-hbtn-ico">🔍</span><span>Kunci</span></button>' +
        '<button type="button" id="skd-hbtn-scratch" class="skd-hbtn"><span class="skd-hbtn-ico">📝</span><span>Coretan</span></button>' +
        '</div>' +
        '<div id="skd-helper-drawer" class="skd-helper-drawer hidden"></div>';
  
      optWrap.parentNode.insertBefore(root, optWrap);
  
      document.getElementById('skd-hbtn-formula').addEventListener('click', handleFormulaClick);
      document.getElementById('skd-hbtn-spoiler').addEventListener('click', handleSpoilerClick);
      document.getElementById('skd-hbtn-elim').addEventListener('click', handleEliminateClick);
      document.getElementById('skd-hbtn-kw').addEventListener('click', toggleKeywordHighlight);
      document.getElementById('skd-hbtn-scratch').addEventListener('click', handleScratchpadClick);
    }
  
    function setHelperButtonsLockedAfterAnswer() {
      ['skd-hbtn-formula', 'skd-hbtn-spoiler', 'skd-hbtn-elim'].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn) btn.disabled = true;
      });
    }
  
    // =========================================================
    // OBSERVER OTOMATIS MODAL KUIS (MOUNT, RESET & STOP TIMER)
    // =========================================================
    function inspectQuizModal() {
      const modal = document.getElementById('modal-quiz');
      if (!modal) return;
  
      const modalVisible = !modal.classList.contains('hidden');
      if (!modalVisible) {
        stopStopwatch();
        currentSig = '';
        originalQuestionText = '';
        isAnswered = false;
        return;
      }
  
      const loadingEl = modal.querySelector('.quiz-loading');
      const isLoading = loadingEl && !loadingEl.classList.contains('hidden');
      if (isLoading) {
        stopStopwatch();
        const existing = document.getElementById('skd-quiz-helper-root');
        if (existing) existing.remove();
        currentSig = '';
        return;
      }
  
      const qEl = modal.querySelector('.quiz-question');
      const optWrap = modal.querySelector('.quiz-options');
      const fbEl = modal.querySelector('.quiz-feedback');
      if (!qEl || !optWrap) return;
  
      const optBtns = optWrap.querySelectorAll('.quiz-opt-btn');
      if (optBtns.length === 0) return;
  
      const qTextRaw = qEl.textContent.trim();
      const firstOpt = optBtns[0].textContent.trim();
      const sig = qTextRaw + '||' + firstOpt;
  
      // Soal baru terdeteksi -> reset semua state & pasang panel bantuan
      if (sig !== currentSig && qTextRaw.length > 5) {
        currentSig = sig;
        originalQuestionText = qTextRaw;
        keywordsHighlighted = false;
        helperCache = {};
        eliminatedDone = false;
        activeTab = '';
        isAnswered = false;
  
        mountHelperPanel(modal);
        startStopwatch();
      }
  
      // Deteksi jika pemain sudah memilih jawaban (feedback tampil)
      const feedbackVisible = fbEl && !fbEl.classList.contains('hidden');
      if (feedbackVisible && !isAnswered) {
        isAnswered = true;
        stopStopwatch();
        updateTimerUI();
        setHelperButtonsLockedAfterAnswer();
        if (activeTab !== 'scratch') hideDrawer();
      }
    }
  
    function initQuizHelper() {
      injectStyles();
      const modal = document.getElementById('modal-quiz');
      if (!modal) return;
  
      let rafCheck = null;
      const scheduleInspect = function () {
        if (rafCheck) return;
        rafCheck = requestAnimationFrame(function () {
          rafCheck = null;
          inspectQuizModal();
        });
      };
  
      const observer = new MutationObserver(scheduleInspect);
      observer.observe(modal, {
        attributes: true,
        attributeFilter: ['class'],
        childList: true,
        subtree: true
      });
  
      inspectQuizModal();
    }
  
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initQuizHelper);
    } else {
      initQuizHelper();
    }
  })();