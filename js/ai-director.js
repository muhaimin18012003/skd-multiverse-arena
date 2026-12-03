export const THEMES = [
    {
      themeName: "Aurora Nusantara",
      skyTop: "#060a17",
      skyMid: "#132347",
      skyBottom: "#1d4ed8",
      groundTop: "#34d399",
      groundBody: "#064e3b",
      accent: "#38bdf8"
    },
    {
      themeName: "Senja Candi Emas",
      skyTop: "#140b1c",
      skyMid: "#4c1d3d",
      skyBottom: "#9a3412",
      groundTop: "#fbbf24",
      groundBody: "#78350f",
      accent: "#fde047"
    },
    {
      themeName: "Zamrud Khatulistiwa",
      skyTop: "#041a12",
      skyMid: "#0d3b2e",
      skyBottom: "#15803d",
      groundTop: "#86efac",
      groundBody: "#14532d",
      accent: "#a3e635"
    },
    {
      themeName: "Kristal Jayawijaya",
      skyTop: "#090d1f",
      skyMid: "#1e293b",
      skyBottom: "#0284c7",
      groundTop: "#e0f2fe",
      groundBody: "#334155",
      accent: "#7dd3fc"
    },
    {
      themeName: "Nebula Samudra",
      skyTop: "#090518",
      skyMid: "#2e1065",
      skyBottom: "#6d28d9",
      groundTop: "#f472b6",
      groundBody: "#4c0519",
      accent: "#e879f9"
    }
  ];
  
  const FALLBACK_QUESTIONS = [
    {
      category: "TWK • Empat Konsensus Kebangsaan",
      source: "📦 Bank Cadangan 2026",
      question: "Pemerintah daerah merencanakan pembangunan jalur logistik strategis yang melintasi kawasan hutan adat masyarakat setempat. Sebagian warga khawatir kehilangan ruang hidup dan situs budaya, sementara proyek itu penting untuk menekan ketimpangan harga pangan antarwilayah. Penerapan nilai Pancasila dan NKRI yang paling tepat adalah...",
      options: [
        "A. Melanjutkan pembangunan secara sepihak karena kepentingan distribusi nasional berada di atas kepentingan kelompok adat",
        "B. Membatalkan proyek seluruhnya dan membiarkan distribusi pangan antardaerah tetap berjalan lambat",
        "C. Mengadakan musyawarah mufakat bersama tokoh adat dan ahli lingkungan untuk menyepakati trase jalan yang melindungi situs budaya sekaligus memberi akses ekonomi bagi warga setempat",
        "D. Meminta aparat keamanan berjaga di lokasi proyek agar warga tidak menyampaikan keberatan selama pembangunan",
        "E. Menyerahkan sepenuhnya keputusan proyek kepada investor swasta agar pemerintah terhindar dari konflik sosial"
      ],
      correctIndex: 2,
      tkpScores: null,
      explanation: "Sesuai kisi-kisi Empat Konsensus Kebangsaan 2026, soal menguji analisis kasus penerapan Sila ke-4 (musyawarah bermakna) dan Sila ke-5 (keadilan sosial serta perlindungan hak masyarakat adat dalam kerangka NKRI)."
    },
    {
      category: "TWK • Bahasa Indonesia",
      source: "📦 Bank Cadangan 2026",
      question: "Cermati kalimat berikut: \"Bagi seluruh peserta seleksi kompetensi dasar yang mana telah lolos verifikasi administrasi diwajibkan untuk mencetak kartu ujian sebelum hari pelaksanaan.\" Perbaikan agar kalimat tersebut menjadi efektif dan sesuai kaidah bahasa Indonesia baku adalah...",
      options: [
        "A. Menghilangkan kata \"Bagi\" dan \"yang mana\" serta mengganti \"untuk mencetak\" menjadi \"mencetak\"",
        "B. Mengganti kata \"Bagi\" menjadi \"Kepada\" dan mempertahankan frasa \"yang mana\"",
        "C. Menghilangkan kata \"seluruh\" dan menambahkan tanda koma setelah kata \"administrasi\"",
        "D. Mengubah kata \"diwajibkan\" menjadi \"mewajibkan\" tanpa mengubah susunan lainnya",
        "E. Memindahkan frasa \"sebelum hari pelaksanaan\" ke awal kalimat tanpa menghapus kata \"Bagi\""
      ],
      correctIndex: 0,
      tkpScores: null,
      explanation: "Kata depan \"Bagi\" di awal membuat kalimat kehilangan subjek, sedangkan \"yang mana\" merupakan bentuk tidak baku. Kalimat efektifnya: \"Seluruh peserta seleksi kompetensi dasar yang telah lolos verifikasi administrasi diwajibkan mencetak kartu ujian sebelum hari pelaksanaan.\""
    },
    {
      category: "TWK • Bela Negara",
      source: "📦 Bank Cadangan 2026",
      question: "Sebagai ASN muda yang bertugas di unit layanan publik berbasis digital, ditemukan celah keamanan data warga yang berpotensi disalahgunakan pihak luar. Wujud kesiapsiagaan dan kemampuan awal bela negara yang paling relevan dengan profesi tersebut adalah...",
      options: [
        "A. Menunggu instruksi tertulis dari pimpinan puncak meskipun kebocoran data berisiko terjadi sewaktu-waktu",
        "B. Menyebarkan temuan celah keamanan tersebut ke media sosial agar instansi segera mendapat tekanan publik",
        "C. Segera melaporkan celah secara berjenjang kepada tim keamanan siber internal, menerapkan protokol mitigasi darurat, dan menjaga kerahasiaan data warga",
        "D. Mematikan seluruh server layanan publik tanpa koordinasi hingga sistem diperbaiki",
        "E. Menganggap hal tersebut sebagai tanggung jawab penuh vendor aplikasi karena bukan tugas pokok jabatan"
      ],
      correctIndex: 2,
      tkpScores: null,
      explanation: "Bela negara pada SKD 2026 menekankan nilai dasar bela negara yang diaktualisasikan melalui kemampuan awal bela negara sesuai profesi, termasuk kesiapsiagaan menjaga keamanan informasi negara dan pelayanan masyarakat."
    },
    {
      category: "TIU • Penalaran Induktif",
      source: "📦 Bank Cadangan 2026",
      question: "Selama lima tahun terakhir, kabupaten yang menerapkan sistem perizinan berusaha terpadu satu pintu mengalami peningkatan investasi rata-rata 18% per tahun, penurunan waktu pengurusan izin dari 14 hari menjadi 2 hari, serta kenaikan serapan tenaga kerja lokal sebesar 12%. Simpulan induktif (generalisasi) yang paling tepat berdasarkan fakta tersebut adalah...",
      options: [
        "A. Semua kabupaten yang tidak menerapkan perizinan terpadu pasti mengalami kebangkrutan ekonomi",
        "B. Penyederhanaan layanan perizinan berkorelasi positif dengan percepatan birokrasi dan pertumbuhan iklim usaha daerah",
        "C. Satu-satunya faktor yang menentukan serapan tenaga kerja di daerah adalah sistem perizinan daring",
        "D. Investasi di seluruh kabupaten Indonesia dipastikan naik 18% pada tahun depan",
        "E. Waktu pengurusan izin di semua instansi pemerintah kini tidak pernah melebihi dua hari"
      ],
      correctIndex: 1,
      tkpScores: null,
      explanation: "Penalaran induktif menarik generalisasi yang wajar dan proporsional dari tren data spesifik tanpa membuat klaim mutlak (\"semua\", \"pasti\", \"satu-satunya\") yang melampaui fakta."
    },
    {
      category: "TIU • Silogisme Multi-Premis",
      source: "📦 Bank Cadangan 2026",
      question: "Premis 1: Semua analis kebijakan yang ditempatkan di unit fiskal wajib lulus uji pemodelan ekonomi. Premis 2: Sebagian peserta pelatihan tahun ini tidak lulus uji pemodelan ekonomi. Premis 3: Semua peserta pelatihan tahun ini adalah CPNS formasi baru. Simpulan yang paling sah tanpa asumsi tambahan adalah...",
      options: [
        "A. Sebagian CPNS formasi baru tidak dapat ditempatkan sebagai analis kebijakan di unit fiskal",
        "B. Semua CPNS formasi baru bukan analis kebijakan di unit fiskal",
        "C. Sebagian analis kebijakan di unit fiskal adalah peserta pelatihan tahun ini",
        "D. Tidak ada CPNS formasi baru yang lulus uji pemodelan ekonomi",
        "E. Semua yang lulus uji pemodelan ekonomi ditempatkan di unit fiskal"
      ],
      correctIndex: 0,
      tkpScores: null,
      explanation: "Dari Premis 2 & 3, sebagian CPNS formasi baru tidak lulus uji pemodelan ekonomi. Karena syarat mutlak unit fiskal adalah lulus uji tersebut (Premis 1), maka sebagian CPNS formasi baru itu tidak dapat ditempatkan di unit fiskal."
    },
    {
      category: "TIU • Perbandingan Kuantitatif (3 Data)",
      source: "📦 Bank Cadangan 2026",
      question: "Diketahui tiga nilai berikut: P = 37,5% dari 64, Q = (4/7) dari 42, dan R = √625 − 2. Hubungan urutan nilai yang benar dari yang terbesar hingga terkecil adalah...",
      options: [
        "A. P > Q > R",
        "B. Q > P > R",
        "C. P = Q > R",
        "D. R > P = Q",
        "E. Q > R > P"
      ],
      correctIndex: 2,
      tkpScores: null,
      explanation: "P = (3/8) × 64 = 24. Q = (4/7) × 42 = 24. R = 25 − 2 = 23. Jadi P dan Q bernilai sama (24) dan keduanya lebih besar dari R (23), sehingga P = Q > R."
    },
    {
      category: "TIU • Penalaran Analitis",
      source: "📦 Bank Cadangan 2026",
      question: "Enam berkas audit (K, L, M, N, O, P) diperiksa berurutan dari urutan ke-1 hingga ke-6. Berkas M diperiksa tepat sebelum O. Berkas K tidak boleh diperiksa pada urutan ke-1 atau ke-6. Berkas P diperiksa pada urutan ke-2, dan N diperiksa pada urutan ke-6. Jika L diperiksa pada urutan ke-1, maka berkas yang diperiksa pada urutan ke-4 adalah...",
      options: [
        "A. K",
        "B. L",
        "C. M",
        "D. O",
        "E. P"
      ],
      correctIndex: 2,
      tkpScores: null,
      explanation: "Urutan: 1=L, 2=P, 6=N. Tersisa kursi 3, 4, 5 untuk K, M, O. Karena K tidak di ujung (sudah aman) dan pasangan berurutan (M, O) butuh dua kursi bersebelahan, maka K=3, M=4, dan O=5."
    },
    {
      category: "TKP • Adaptasi terhadap Perkembangan TIK",
      source: "📦 Bank Cadangan 2026",
      question: "Unit kerja Anda mulai mengintegrasikan asisten kecerdasan buatan (AI) dan dasbor analitik berbasis cloud untuk menyusun ringkasan laporan layanan publik. Beberapa pegawai senior ragu memakainya karena khawatir salah mengoperasikan fitur baru dan takut data keliru. Sikap Anda adalah...",
      options: [
        "A. Menggunakan dasbor baru untuk pekerjaan pribadi saja agar target kinerja individu cepat tercapai",
        "B. Meminta pimpinan mewajibkan sanksi pemotongan tunjangan bagi pegawai yang masih memakai cara lama",
        "C. Menyusun panduan penggunaan praktis, mencontohkan cara verifikasi akurasi data AI, serta mendampingi rekan senior secara bertahap hingga percaya diri",
        "D. Mengerjakan seluruh laporan rekan senior menggunakan akun Anda agar proses migrasi terlihat berjalan mulus",
        "E. Mengusulkan penundaan penggunaan teknologi baru selama satu tahun ke depan sampai semua pegawai mahir sendiri"
      ],
      correctIndex: 2,
      tkpScores: [3, 1, 5, 2, 1],
      explanation: "Skor 5 (Opsi C): Mencerminkan aspek Adaptasi terhadap Perkembangan TIK 2026 — proaktif menguasai teknologi baru, menjaga akurasi/keamanan penggunaannya, dan memberdayakan rekan kerja."
    },
    {
      category: "TKP • Anti Radikalisme",
      source: "📦 Bank Cadangan 2026",
      question: "Dalam grup diskusi internal unit kerja, seorang rekan membagikan tautan artikel yang merendahkan kelompok masyarakat tertentu serta mengajak rekan lain menolak bekerja sama dengan pegawai yang berbeda latar belakang keyakinan. Tindakan yang paling mencerminkan sikap ASN adalah...",
      options: [
        "A. Keluar dari grup diskusi secara diam-diam agar tidak terlibat perdebatan",
        "B. Membalas dengan komentar keras dan menyebarkan tangkapan layar pesan tersebut ke publik",
        "C. Mengingatkan secara santun namun tegas bahwa ASN terikat netralitas serta nilai persatuan, melaporkan konten intoleran sesuai prosedur etik instansi, dan tetap menjaga profesionalitas kerja tim",
        "D. Membiarkan pesan tersebut karena menganggap setiap orang bebas berpendapat di ruang obrolan",
        "E. Mengikuti ajakan tersebut sementara waktu demi menjaga kekompakan dengan rekan satu ruangan"
      ],
      correctIndex: 2,
      tkpScores: [2, 2, 5, 1, 1],
      explanation: "Skor 5 (Opsi C): Menolak pemaksaan kehendak dan intoleransi secara tegas sesuai koridor etika ASN tanpa memicu konflik destruktif."
    }
  ];
  
  let questionQueue = [...FALLBACK_QUESTIONS];
  let levelQueue = [];
  let isFetchingAI = false;
  
  const GEMINI_STUDIO_BASE = ['https:', '', 'generativelanguage.googleapis.com', 'v1beta', 'models', ''].join('/');
  const GEMINI_VERTEX_BASE = ['https:', '', 'aiplatform.googleapis.com', 'v1', 'publishers', 'google', 'models', ''].join('/');
  
  function sanitizeApiKey(raw) {
    return String(raw || '')
      .replace(/^GEMINI_API_KEY\s*=\s*/i, '')
      .replace(/['"\s]+/g, '')
      .trim();
  }
  
  function cleanJsonString(raw) {
    const stripped = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
  
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return stripped.slice(start, end + 1);
    }
    return stripped;
  }
  
  function normalizeQuestion(rawQ, modelLabel) {
    const opts = Array.isArray(rawQ.options) && rawQ.options.length === 5
      ? rawQ.options.map(String)
      : ["A. Opsi 1", "B. Opsi 2", "C. Opsi 3", "D. Opsi 4", "E. Opsi 5"];
  
    const cIdx = typeof rawQ.correctIndex === 'number' && rawQ.correctIndex >= 0 && rawQ.correctIndex <= 4
      ? Math.floor(rawQ.correctIndex)
      : 0;
  
    const isTKP = String(rawQ.category || '').toUpperCase().includes('TKP');
    let tkp = null;
  
    if (isTKP) {
      if (Array.isArray(rawQ.tkpScores) && rawQ.tkpScores.length === 5) {
        tkp = rawQ.tkpScores.map(n => Math.min(5, Math.max(1, Number(n) || 1)));
      } else {
        const pool = [1, 2, 3, 4];
        tkp = opts.map((_, idx) => (idx === cIdx ? 5 : pool.pop() || 2));
      }
    }
  
    return {
      category: String(rawQ.category || "SKD 2026 • HOTS"),
      source: "✨ " + modelLabel,
      question: String(rawQ.question || "Pertanyaan SKD 2026"),
      options: opts,
      correctIndex: cIdx,
      tkpScores: tkp,
      explanation: String(rawQ.explanation || "Pelajari kembali konsep dasar kisi-kisi SKD 2026.")
    };
  }
  
  function applyAiPayload(parsed, modelLabel, onStatusChange) {
    if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
      const normalized = parsed.questions.map(q => normalizeQuestion(q, modelLabel));
      questionQueue = [...normalized];
    }
  
    if (parsed.levelConfig && typeof parsed.levelConfig === 'object') {
      levelQueue.push(parsed.levelConfig);
    }
  
    if (onStatusChange) {
      onStatusChange('✨ ' + modelLabel + ' (' + questionQueue.length + ' soal 2026)', 'ready');
    }
  }
  
  export async function fetchBatchFromGemini(onStatusChange = null) {
    const apiKey = sanitizeApiKey(localStorage.getItem('skd_gemini_key'));
    const preferredModel = (localStorage.getItem('skd_gemini_model') || 'auto').trim();
  
    if (!apiKey) {
      if (onStatusChange) onStatusChange('📦 Bank Cadangan 2026', '');
      return { ok: false, message: 'API Key belum diisi. Game berjalan menggunakan Bank Soal Cadangan 2026.' };
    }
  
    if (isFetchingAI) {
      return { ok: true, message: 'Sedang memproses permintaan sebelumnya...' };
    }
  
    isFetchingAI = true;
    if (onStatusChange) onStatusChange('⏳ AI meracik soal 2026...', 'loading');
  
    const models = [
      preferredModel === 'auto' ? '' : preferredModel,
      'gemini-3-flash-preview',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3.5-flash-lite'
    ].filter((v, i, a) => v && a.indexOf(v) === i);
  
    const endpoints = [
      { label: 'AI Studio', base: GEMINI_STUDIO_BASE, jsonMode: true },
      { label: 'Vertex AI', base: GEMINI_VERTEX_BASE, jsonMode: false }
    ];
  
    const prompt = [
      'Kamu adalah pembuat soal resmi CAT BKN untuk seleksi CPNS 2026 berdasarkan KepmenPANRB No. 674/2026 (Lampiran F).',
      'Buatlah JSON valid murni (tanpa markdown) berisi 1 tema dunia Nusantara futuristik dan 9 soal SKD HOTS 2026 (3 TWK, 3 TIU, 3 TKP) dengan aturan ketat berikut:',
      '',
      '1. ATURAN TWK (3 soal, pilih acak dari 5 sub-kisi resmi 2026):',
      '- "TWK • Nasionalisme": cinta tanah air, menghargai keberagaman, menjaga persatuan.',
      '- "TWK • Integritas": keselarasan pikiran, perkataan, sikap, dan tindakan.',
      '- "TWK • Bela Negara": nilai dasar bela negara dan kemampuan awal bela negara sesuai profesi.',
      '- "TWK • Empat Konsensus Kebangsaan": (JANGAN pakai istilah Pilar Negara) menguji kemampuan memahami, menganalisis, dan menerapkan Pancasila, UUD 1945, NKRI, dan Bhinneka Tunggal Ika melalui ANALISIS KASUS nyata, BUKAN hafalan pasal atau tanggal.',
      '- "TWK • Bahasa Indonesia": (JANGAN pakai istilah Bahasa Negara) menguji kebahasaan dan kemampuan berbahasa (kalimat efektif, ejaan baku EYD V, hubungan antarkalimat, atau simpulan wacana).',
      '',
      '2. ATURAN TIU (3 soal, wajib mengikuti perubahan kisi-kisi 2026):',
      '- DILARANG membuat soal Analogi Verbal dan Ketidaksamaan karena sudah DIHAPUS pada 2026.',
      '- Wajib membuat kombinasi dari materi berikut:',
      '  * "TIU • Penalaran Induktif" (MATERI BARU 2026): menyajikan tren/pola/data spesifik lalu meminta generalisasi yang paling logis tanpa klaim mutlak melampaui fakta.',
      '  * "TIU • Silogisme" (DIPERLUAS 2026): penarikan simpulan sah dari 3 premis majemuk/kuantor tanpa asumsi tambahan.',
      '  * "TIU • Analitis" (DIPERDALAM 2026): menyusun kombinasi posisi, urutan, atau jadwal dari syarat dan batasan berlapis.',
      '  * "TIU • Perbandingan Kuantitatif (3 Data)" (DIPERBARUI 2026): membandingkan 3 variabel P, Q, dan R (misal P = ..., Q = ..., R = ...).',
      '  * "TIU • Numerik": deret angka pola bertingkat atau soal cerita aritmetika sosial/kecepatan/perbandingan.',
      '',
      '3. ATURAN TKP (3 soal, pilih acak dari 6 aspek resmi 2026):',
      '- "TKP • Adaptasi terhadap Perkembangan TIK" (GANTI NAMA & FOKUS 2026, bukan sekadar TIK biasa).',
      '- "TKP • Pelayanan Publik": cekatan, tanpa pamrih, terus perbaiki kualitas.',
      '- "TKP • Jejaring Kerja": kolaborasi internal dan eksternal.',
      '- "TKP • Sosial Budaya": hubungan sosial positif, komunitas harmonis.',
      '- "TKP • Profesionalisme": keahlian, akuntabilitas, integritas, komitmen.',
      '- "TKP • Anti Radikalisme": menolak kekerasan dan pemaksaan kehendak atas keyakinan.',
      '',
      'Format wajib JSON:',
      '{"levelConfig":{"themeName":"Nama Tema Nusantara Futuristik","skyTop":"#060a17","skyMid":"#132347","skyBottom":"#1d4ed8","groundTop":"#34d399","groundBody":"#064e3b","accent":"#38bdf8","enemySpeed":2.4},"questions":[{"category":"TWK • Empat Konsensus Kebangsaan","question":"Teks soal kasus HOTS...","options":["A. ...","B. ...","C. ...","D. ...","E. ..."],"correctIndex":0,"tkpScores":[5,4,3,2,1],"explanation":"Pembahasan singkat sesuai kisi-kisi 2026..."}]}',
      'Aturan teknis: opsi wajib 5 (A sampai E), correctIndex angka 0-4 (untuk TKP wajib indeks dengan skor 5), tkpScores untuk TWK/TIU diisi null sedangkan untuk TKP wajib permutasi unik [1,2,3,4,5].'
    ].join('\n');
  
    let firstError = '';
  
    for (const ep of endpoints) {
      for (const modelName of models) {
        try {
          const url = ep.base + encodeURIComponent(modelName) + ':generateContent?key=' + encodeURIComponent(apiKey);
          const genConfig = { temperature: 0.85 };
          if (ep.jsonMode) {
            genConfig.responseMimeType = 'application/json';
          }
  
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: genConfig
            })
          });
  
          if (!response.ok) {
            const errBody = await response.json().catch(() => ({}));
            const detail = errBody?.error?.message || ('HTTP ' + response.status);
            if (!firstError) {
              firstError = ep.label + ' (' + modelName + '): ' + detail;
            }
            continue;
          }
  
          const data = await response.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (!rawText) continue;
  
          const parsed = JSON.parse(cleanJsonString(rawText));
          applyAiPayload(parsed, modelName, onStatusChange);
          isFetchingAI = false;
          return {
            ok: true,
            message: 'Berhasil terhubung ke ' + ep.label + ' (' + modelName + ')! Antrean berisi ' + questionQueue.length + ' soal kisi-kisi 2026 siap pakai.'
          };
        } catch (err) {
          if (!firstError) {
            firstError = ep.label + ': ' + (err?.message || 'Gagal menjangkau server');
          }
        }
      }
    }
  
    isFetchingAI = false;
    if (onStatusChange) {
      onStatusChange('📦 Mode Cadangan 2026', 'error');
    }
    return {
      ok: false,
      message: 'Gagal memuat AI (' + (firstError || 'Koneksi gagal') + '). Game tetap jalan dengan Bank Soal Cadangan 2026.'
    };
  }
  
  export function getNextQuestion(preferredCategory = null, onStatusChange = null) {
    if (questionQueue.length <= 3) {
      fetchBatchFromGemini(onStatusChange);
    }
  
    if (questionQueue.length === 0) {
      questionQueue = [...FALLBACK_QUESTIONS].sort(() => Math.random() - 0.5);
    }
  
    if (preferredCategory) {
      const target = preferredCategory.toUpperCase();
      const matchIndex = questionQueue.findIndex(q => q.category.toUpperCase().includes(target));
      if (matchIndex >= 0) {
        return questionQueue.splice(matchIndex, 1)[0];
      }
    }
  
    return questionQueue.shift();
  }
  
  export function popNextLevelConfig() {
    return levelQueue.length > 0 ? levelQueue.shift() : null;
  }