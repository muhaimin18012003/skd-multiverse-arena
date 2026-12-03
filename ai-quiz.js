/* =========================================================
   AI-QUIZ.JS - MESIN SOAL SKD CPNS 2026 HOTS
   Acuan Kisi-Kisi: KepmenPANRB No. 674/2026 (Lampiran F)
   ========================================================= */

   window.SKDQuiz = (function () {
    const STORAGE_KEY_API = 'skd2026_gemini_api_key';
    const STORAGE_KEY_MODEL = 'skd2026_gemini_model';
  
    let sessionHistory = [];
    let globalHistory = [];
    let usedLocalIndices = new Set();
    let selectedCategory = 'MIX';
    let isQuizOpen = false;
  
    const LOCAL_BANK = [
      {
        category: 'TWK',
        subtopic: 'Empat Konsensus Kebangsaan (Analisis Kasus)',
        question:
          'Sebuah pemerintah daerah menerbitkan peraturan daerah (Perda) yang membatasi pendirian rumah ibadah kelompok minoritas meskipun syarat administratif dan dukungan warga sekitar telah terpenuhi. Jika dianalisis menggunakan Empat Konsensus Kebangsaan, pelanggaran paling mendasar dari kebijakan tersebut adalah...',
        options: [
          'Bertentangan dengan asas desentralisasi fiskal dalam NKRI',
          'Mengabaikan jaminan kebebasan beragama pada Pasal 29 ayat (2) UUD 1945 dan Sila Pertama Pancasila',
          'Melanggar kewenangan DPR dalam membentuk undang-undang nasional',
          'Menghambat percepatan pembangunan ekonomi daerah tertinggal',
          'Mengurangi efisiensi pelayanan birokrasi tingkat kelurahan'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT: Jika kasus menyangkut diskriminasi agama atau ibadah oleh aturan daerah, langsung kunci kata Pasal 29 ayat (2) UUD 1945 dan Sila ke-1 / Bhinneka Tunggal Ika. Abaikan opsi ekonomi atau teknis birokrasi.',
        explanation:
          'Empat Konsensus Kebangsaan (Pancasila, UUD 1945, NKRI, Bhinneka Tunggal Ika) menempatkan jaminan kebebasan beribadah sebagai hak konstitusional (Pasal 28E dan Pasal 29 ayat 2 UUD 1945). Perda tidak boleh bertentangan dengan norma yang lebih tinggi maupun nilai persatuan dalam keberagaman.'
      },
      {
        category: 'TWK',
        subtopic: 'Integritas',
        question:
          'Sebagai pejabat pembuat komitmen (PPK), Raka menolak tawaran komisi 5% dari vendor proyek. Namun, saat rapat evaluasi, Raka membiarkan rekannya meloloskan dokumen vendor yang sama meski belum lengkap agar penyerapan anggaran akhir tahun terlihat tinggi. Sikap Raka menunjukkan...',
        options: [
          'Integritas penuh karena ia tidak menerima suap secara pribadi',
          'Ketidakselarasan antara perkataan, sikap, dan tindakan dalam menjaga integritas',
          'Bentuk profesionalisme demi mengejar target kinerja instansi',
          'Loyalitas tinggi terhadap pimpinan dan rekan kerja',
          'Penerapan asas diskresi yang dibenarkan dalam kondisi darurat'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT: Definisi Integritas 2026 menekankan selaras pikiran, perkataan, sikap, dan tindakan. Membiarkan kecurangan terjadi berarti gagal integritas meski tidak menerima uangnya.',
        explanation:
          'Integritas tidak berhenti pada menolak suap pribadi, melainkan keberanian konsisten menegakkan aturan. Membiarkan dokumen tidak lengkap lolos demi citra serapan anggaran merusak keselarasan sikap dan tindakan.'
      },
      {
        category: 'TWK',
        subtopic: 'Bela Negara',
        question:
          'Di tengah maraknya serangan disinformasi digital yang memecah belah masyarakat menjelang pemilu, seorang ASN membuat kanal edukasi literasi digital untuk memverifikasi hoaks di lingkungan masyarakatnya tanpa menggunakan anggaran negara. Tindakan ini mencerminkan...',
        options: [
          'Kemampuan awal bela negara secara non-fisik di era ancaman siber',
          'Pelanggaran netralitas ASN karena membahas isu menjelang pemilu',
          'Tugas eksklusif TNI-Polri yang diambil alih oleh sipil',
          'Bentuk kerja lembur yang wajib dibayar dengan tunjangan khusus',
          'Upaya pencitraan pribadi untuk kenaikan pangkat'
        ],
        answerIndex: 0,
        trick:
          'TRIK CEPAT: Bela Negara 2026 menyoroti nilai dasar ditambah kemampuan awal bela negara. Ancaman modern berupa hoaks/siber dijawab dengan bela negara non-fisik sesuai profesi.',
        explanation:
          'Ancaman terhadap kedaulatan kini banyak bersifat non-militer seperti disinformasi dan polarisasi. Literasi digital dan verifikasi fakta secara netral adalah wujud nyata kemampuan awal bela negara non-fisik.'
      },
      {
        category: 'TWK',
        subtopic: 'Nasionalisme',
        question:
          'Sebuah tim kerja lintas provinsi di kementerian mengalami ketegangan karena perbedaan gaya komunikasi antara pegawai dari daerah berbeda. Langkah yang paling mencerminkan nasionalisme inklusif adalah...',
        options: [
          'Mewajibkan seluruh anggota meniru gaya komunikasi daerah mayoritas',
          'Memisahkan pembagian tim berdasarkan kesamaan asal daerah agar cepat selesai',
          'Membangun kesepakatan tata komunikasi kerja yang saling menghargai keberagaman budaya',
          'Melaporkan pegawai yang berbeda gaya bicara ke bagian disiplin',
          'Mengurangi rapat tatap muka agar tidak terjadi interaksi budaya'
        ],
        answerIndex: 2,
        trick:
          'TRIK CEPAT: Nasionalisme 2026 fokus pada cinta tanah air, hargai keberagaman, dan jaga persatuan. Hindari opsi yang menyeragamkan paksa atau memisahkan kelompok.',
        explanation:
          'Nasionalisme Indonesia berlandaskan persatuan dalam keberagaman. Menghargai perbedaan gaya komunikasi sambil menyepakati standar profesional bersama menjaga kohesi tanpa menghilangkan identitas budaya.'
      },
      {
        category: 'TWK',
        subtopic: 'Bahasa Indonesia (Kebahasaan)',
        question:
          'Manakah di antara kalimat dinas berikut yang penulisannya PALING BAKU dan EFEKTIF sesuai EYD V?',
        options: [
          'Kepada seluruh para peserta seleksi diharap hadir tepat waktu.',
          'Berdasarkan hasil rapat kemarin, maka diputuskan bahwa jadwal ujian ditunda.',
          'Atas perhatian dan kerja sama Saudara, kami mengucapkan terima kasih.',
          'Setiap pegawai-pegawai wajib mengunggah laporan di bulan Januari 2026.',
          'Dalam rapat tersebut membahas mengenai strategi transformasi digital ASN.'
        ],
        answerIndex: 2,
        trick:
          'TRIK CEPAT: Eliminasi kata mubazir (seluruh para, setiap pegawai-pegawai), konjungsi ganda (Berdasarkan..., maka...), dan kalimat tanpa subjek (Dalam rapat membahas...).',
        explanation:
          'Opsi C efektif, baku (kerja sama dipisah, Saudara kapital sebagai sapaan), dan memiliki struktur jelas. Opsi A dan D pleonastis, Opsi B rancu konjungsi, Opsi E kehilangan subjek karena preposisi Dalam.'
      },
      {
        category: 'TIU',
        subtopic: 'Verbal - Penalaran Induktif (Baru 2026)',
        question:
          'Data layanan publik Kota X selama 4 triwulan berturut-turut:\n- Q1: Antrean online 20%, kepuasan 68%\n- Q2: Antrean online 45%, kepuasan 76%\n- Q3: Antrean online 70%, kepuasan 85%\n- Q4: Antrean online 85%, kepuasan 91%\nGeneralisasi induktif yang PALING TEPAT berdasarkan tren tersebut adalah...',
        options: [
          'Jika antrean online mencapai 100%, tingkat kepuasan pasti menyentuh 100%',
          'Peningkatan adopsi antrean online cenderung berkorelasi positif dengan kenaikan kepuasan layanan di Kota X',
          'Kepuasan layanan publik di seluruh Indonesia hanya dipengaruhi oleh antrean online',
          'Warga Kota X tidak lagi membutuhkan petugas pelayanan tatap muka sama sekali',
          'Penurunan antrean manual menyebabkan biaya operasional turun 50%'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT: Penalaran Induktif mencari pola atau tren yang aman dan probabilistik. Coret opsi dengan kata absolut (pasti, hanya, sama sekali, seluruh Indonesia) dan pilih yang memakai kata cenderung atau berkorelasi.',
        explanation:
          'Kesimpulan induktif yang valid harus mencerminkan tren data tanpa melakukan over-generalisasi. Kenaikan konsisten dari Q1 ke Q4 menunjukkan korelasi positif antara antrean online dan kepuasan di Kota X.'
      },
      {
        category: 'TIU',
        subtopic: 'Verbal - Penalaran Induktif (Baru 2026)',
        question:
          'Lima proyek infrastruktur daerah yang dikerjakan dengan audit transparan sejak tahap perencanaan selesai tepat waktu. Dua proyek lainnya yang baru diaudit setelah proyek berjalan mengalami keterlambatan rata-rata 4 bulan. Kesimpulan induktif yang paling kuat adalah...',
        options: [
          'Audit sejak tahap perencanaan berpotensi besar mendorong ketepatan waktu penyelesaian proyek',
          'Semua proyek yang terlambat pasti disebabkan oleh praktik korupsi kontraktor',
          'Proyek tanpa audit mustahil bisa selesai dalam kurun waktu satu tahun',
          'Jumlah auditor daerah harus ditambah dua kali lipat tahun depan',
          'Audit di tengah proyek lebih mahal daripada audit di awal proyek'
        ],
        answerIndex: 0,
        trick:
          'TRIK CEPAT: Pada soal induktif pola data, buang asumsi liar di luar teks (korupsi, biaya, jumlah auditor). Pilih pernyataan sebab-akibat lunak seperti berpotensi besar atau cenderung.',
        explanation:
          'Pola data membandingkan waktu audit (awal vs tengah) terhadap ketepatan waktu proyek. Generalisasi yang paling kuat dan tetap setia pada data adalah opsi A.'
      },
      {
        category: 'TIU',
        subtopic: 'Verbal - Silogisme Diperluas',
        question:
          'Premis 1: Semua analis kebijakan yang lulus uji kompetensi berhak mengikuti diklat internasional.\nPremis 2: Sebagian pegawai Direktorat A adalah analis kebijakan yang lulus uji kompetensi.\nPremis 3: Tidak ada peserta diklat internasional yang bebas dari tugas menyusun policy brief.\nKesimpulan yang SAH tanpa asumsi tambahan adalah...',
        options: [
          'Semua pegawai Direktorat A wajib menyusun policy brief',
          'Sebagian pegawai Direktorat A tidak bebas dari tugas menyusun policy brief jika mengikuti diklat internasional',
          'Semua analis kebijakan adalah pegawai Direktorat A',
          'Sebagian peserta diklat internasional bukan pegawai Direktorat A',
          'Tidak ada pegawai Direktorat A yang menjadi analis kebijakan'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT: Rumus Semua + Sebagian = Sebagian. Jika ada syarat berhak (belum tentu ikut semua), kesimpulan tetap ketat mengikuti premis tanpa menambah fakta baru.',
        explanation:
          'Dari P1 dan P2: sebagian pegawai Direktorat A berhak ikut diklat internasional. Dikaitkan dengan P3 (setiap peserta diklat tidak bebas menyusun policy brief), maka opsi B adalah satu-satunya kesimpulan sah tanpa melompati asumsi.'
      },
      {
        category: 'TIU',
        subtopic: 'Verbal - Penalaran Analitis',
        question:
          'Lima kandidat ASN (A, B, C, D, E) diwawancara berurutan dari sesi 1 hingga 5.\n- A diwawancara tepat sebelum C.\n- D tidak boleh di sesi 1 atau 5.\n- B diwawancara lebih awal daripada E, tetapi setelah D.\n- C bukan di sesi terakhir.\nSiapakah yang PASTI diwawancara pada sesi ke-5?',
        options: ['A', 'B', 'C', 'D', 'E'],
        answerIndex: 4,
        trick:
          'TRIK CEPAT: Cari kandidat yang TIDAK bisa di posisi 5: A (ada C setelahnya), C (dilarang di akhir), D (dilarang di 1 dan 5), B (ada E setelahnya). Tersisa HANYA E!',
        explanation:
          'Eliminasi langsung untuk posisi 5: A harus sebelum C (bukan 5), C dilarang di 5, D dilarang di 5, B harus sebelum E (bukan 5). Maka tanpa perlu menyusun urutan lengkap, sesi 5 PASTI ditempati oleh E.'
      },
      {
        category: 'TIU',
        subtopic: 'Numerik - Perbandingan Kuantitatif 3 Data (Baru 2026)',
        question:
          'Diketahui x adalah bilangan bulat dengan -3 < x < 0.\n- P = x^2 + 2\n- Q = -2x + 1\n- R = x^3 + 10\nHubungan perbandingan yang BENAR untuk semua nilai x yang memenuhi adalah...',
        options: [
          'P > Q > R',
          'R > P > Q',
          'P = Q < R',
          'Q > P dan R > Q',
          'Hubungan P, Q, dan R tidak dapat ditentukan secara tunggal'
        ],
        answerIndex: 4,
        trick:
          'TRIK CEPAT: Untuk 3 data dengan variabel rentang, UJI 2 NILAI EKSTREM! Di sini x hanya bisa -2 atau -1. Jika urutan berubah antara x=-2 dan x=-1, jawabannya langsung tidak dapat ditentukan secara tunggal.',
        explanation:
          'Nilai x bulat antara -3 dan 0 adalah x = -2 dan x = -1. Untuk x = -2: P = 6, Q = 5, R = 2 (urutan: P > Q > R). Untuk x = -1: P = 3, Q = 3, R = 9 (urutan: R > P = Q). Karena urutan berubah, hubungan tunggal untuk semua x tidak dapat ditentukan.'
      },
      {
        category: 'TIU',
        subtopic: 'Numerik - Perbandingan Kuantitatif 3 Data (Baru 2026)',
        question:
          'Sebuah tim menyelesaikan proyek dalam 12 hari dengan 10 pekerja.\n- P = Jumlah hari jika dikerjakan 15 pekerja\n- Q = 25% dari 36\n- R = Akar(81) - 2\nUrutan dari yang TERKECIL ke TERBESAR adalah...',
        options: [
          'P < Q < R',
          'R < P < Q',
          'Q < R < P',
          'R < Q < P',
          'P = R < Q'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT: Hitung kilat satu per satu! P = (12 x 10) / 15 = 8; Q = 36 / 4 = 9; R = 9 - 2 = 7. Urutan terkecil ke terbesar: 7 < 8 < 9 yaitu R < P < Q.',
        explanation:
          'Perbandingan berbalik nilai: P = (12 x 10) / 15 = 8. Q = 1/4 x 36 = 9. R = 9 - 2 = 7. Maka urutan dari terkecil ke terbesar adalah R (7) < P (8) < Q (9).'
      },
      {
        category: 'TIU',
        subtopic: 'Figural/Logika - Penalaran Matriks (Baru 2026)',
        question:
          'Perhatikan matriks pola 3x3 berikut (pola konsisten secara baris DAN kolom):\n[ Segitiga-1 ]  [ Lingkaran-3 ]  [ Kotak-4 ]\n[ Lingkaran-2 ] [ Kotak-5 ]      [ Segitiga-7 ]\n[ Kotak-6 ]     [ Segitiga-4 ]   [    ?    ]\nIsi sel [ ? ] yang tepat adalah...',
        options: ['Lingkaran-10', 'Segitiga-10', 'Kotak-10', 'Lingkaran-2', 'Segitiga-2'],
        answerIndex: 0,
        trick:
          'TRIK CEPAT: Pecah matriks jadi 2 lapis! Lapis 1 (Bentuk): tiap baris wajib lengkap {Segitiga, Lingkaran, Kotak} sehingga baris 3 kurang Lingkaran. Lapis 2 (Angka): Kolom 1 + Kolom 2 = Kolom 3 (1+3=4; 2+5=7; 6+4=10). Hasil: Lingkaran-10!',
        explanation:
          'Penalaran matriks menguji pola multi-dimensi. Setiap baris memuat tepat satu simbol Segitiga, Lingkaran, dan Kotak (baris 3 sudah punya Kotak dan Segitiga, maka simbolnya Lingkaran). Secara numerik, Kolom 3 = Kolom 1 + Kolom 2, sehingga 6 + 4 = 10.'
      },
      {
        category: 'TIU',
        subtopic: 'Numerik - Deret dan Pola',
        question:
          'Tentukan dua bilangan berikutnya dari deret berikut:\n4, 7, 13, 25, 49, ..., ...',
        options: [
          '95 dan 189',
          '97 dan 193',
          '96 dan 192',
          '98 dan 195',
          '99 dan 197'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT: Cek selisih: +3, +6, +12, +24 (selalu dikali 2). Maka selisih berikutnya +48 dan +96. Atau rumus kilat: (angka x 2) - 1 sehingga 49x2-1 = 97 dan 97x2-1 = 193.',
        explanation:
          'Pola selisih bertingkat geometri rasio 2 (+3, +6, +12, +24, +48, +96). 49 + 48 = 97, lalu 97 + 96 = 193.'
      },
      {
        category: 'TKP',
        subtopic: 'Adaptasi terhadap Perkembangan TIK (Fokus Baru 2026)',
        question:
          'Instansi Anda baru menerapkan sistem persuratan berbasis AI dan tanda tangan elektronik, namun sebagian pegawai senior kesulitan menggunakannya sehingga pekerjaan tim melambat. Sebagai ASN muda yang paham teknologi, langkah TERBAIK (Skor 5) adalah...',
        options: [
          'Mengerjakan semua tugas input pegawai senior agar target tim tetap tercapai cepat',
          'Membuat panduan ringkas visual dan mengajak sesi pendampingan singkat agar mereka bisa mandiri mengoperasikannya',
          'Melaporkan kepada atasan bahwa pegawai senior tidak kompeten mengikuti era digital',
          'Mengusulkan kembali ke sistem kertas sementara waktu sampai semua siap',
          'Fokus pada pekerjaan sendiri karena masing-masing pegawai punya tanggung jawab individu'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT TKP TIK 2026: Cari opsi yang adaptif dan proaktif mengedukasi atau memberdayakan agar semua bisa mandiri. Hindari mengerjakan tugas orang lain terus-terusan (opsi A) atau mundur ke cara manual (opsi D).',
        explanation:
          'Adaptasi TIK bernilai poin 5 ketika Anda tidak hanya menguasai teknologi secara pribadi, tetapi juga mendorong transformasi digital tim melalui panduan praktis dan transfer pengetahuan yang empatik.'
      },
      {
        category: 'TKP',
        subtopic: 'Pelayanan Publik',
        question:
          'Menjelang jam tutup loket, seorang warga lansia datang dari desa jauh untuk mengurus berkas penting, tetapi ada satu dokumen fotokopi yang kurang. Tindakan paling tepat (Skor 5) adalah...',
        options: [
          'Menolak langsung dengan sopan dan meminta datang kembali besok pagi',
          'Menerima berkas tanpa syarat dokumen tersebut agar warga tidak kecewa',
          'Membantu memeriksa apakah berkas bisa difotokopi di sekitar kantor atau didigitalisasi sesuai prosedur agar tetap terlayani hari itu',
          'Meminta imbalan kecil untuk membantu menguruskan berkasnya setelah jam kerja',
          'Menyuruh petugas keamanan menjelaskan syarat berkas kepada warga tersebut'
        ],
        answerIndex: 2,
        trick:
          'TRIK CEPAT TKP PELAYANAN: Cekatan + Tanpa Pamrih + Tetap Patuh Prosedur. Tolak keras opsi melanggar SOP (opsi B) dan pungli (opsi D), pilih solusi solutif dalam koridor aturan.',
        explanation:
          'Pelayanan publik 2026 menekankan sikap cekatan, empatik, tanpa pamrih, dan terus memperbaiki kualitas tanpa melanggar aturan administrasi.'
      },
      {
        category: 'TKP',
        subtopic: 'Anti Radikalisme',
        question:
          'Di grup percakapan internal pegawai, seorang rekan membagikan artikel yang mendorong pemaksaan kehendak atas nama keyakinan tertentu dan merendahkan kelompok lain. Sikap Anda yang paling tepat (Skor 5) adalah...',
        options: [
          'Keluar dari grup secara diam-diam agar tidak terlibat masalah',
          'Membalas dengan kata-kata keras di grup agar rekan tersebut merasa malu',
          'Mengingatkan secara santun tentang etika ASN dan nilai toleransi, serta melaporkannya melalui mekanisme resmi bila terus berulang',
          'Membiarkan saja karena setiap orang memiliki kebebasan berpendapat',
          'Ikut membagikan artikel tandingan dari sudut pandang lain agar seimbang'
        ],
        answerIndex: 2,
        trick:
          'TRIK CEPAT TKP ANTI RADIKALISME: Tolak kekerasan dan pemaksaan kehendak dengan cara Tegas + Santun + Jalur Resmi/Edukasi. Jangan pasif/diam (opsi A/D) dan jangan emosional (opsi B).',
        explanation:
          'Fokus Anti Radikalisme 2026 adalah menolak kekerasan dan pemaksaan kehendak atas keyakinan secara tegas namun tetap menjunjung etika komunikasi dan mekanisme pengawasan instansi.'
      },
      {
        category: 'TKP',
        subtopic: 'Jejaring Kerja',
        question:
          'Program pencegahan stunting di wilayah kerja Anda terkendala minimnya data warga rentan. Pihak puskesmas dan komunitas lokal sebenarnya memiliki data terpisah. Langkah paling efektif (Skor 5) adalah...',
        options: [
          'Menggunakan data internal saja meskipun kurang lengkap agar cepat dilaporkan',
          'Menginisiasi forum koordinasi lintas instansi bersama puskesmas dan komunitas lokal untuk sinkronisasi data terpadu',
          'Meminta atasan mengambil alih seluruh data komunitas secara sepihak',
          'Menunggu sampai puskesmas mengirimkan data mereka secara sukarela',
          'Membuat survei baru dari nol tanpa melibatkan pihak luar agar independen'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT TKP JEJARING KERJA: Kata kunci 2026 adalah Kolaborasi internal dan eksternal. Pilih aksi inisiatif membangun sinergi lintas pihak, bukan kerja sendiri atau pasif menunggu.',
        explanation:
          'Jejaring kerja menuntut kemampuan membangun kolaborasi produktif baik dengan unit internal maupun pemangku kepentingan eksternal seperti komunitas dan instansi lain.'
      },
      {
        category: 'TKP',
        subtopic: 'Profesionalisme',
        question:
          'Anda baru menyadari ada kesalahan input angka pada laporan kinerja yang sudah dikirim ke pimpinan 10 menit lalu, padahal pimpinan belum membacanya. Apa yang Anda lakukan (Skor 5)?',
        options: [
          'Berharap pimpinan tidak menyadari kesalahan kecil tersebut',
          'Segera menghubungi pimpinan secara terbuka, mengakui kesalahan, dan langsung mengirimkan revisi data yang sudah diverifikasi ulang',
          'Menyalahkan rekan yang membantu mengumpulkan data mentahnya',
          'Menunggu jika nanti ditanya baru menjelaskan alasannya',
          'Mengubah data di arsip lokal saja tanpa memberi tahu pimpinan'
        ],
        answerIndex: 1,
        trick:
          'TRIK CEPAT TKP PROFESIONALISME: Kata kunci 2026 adalah Keahlian, Akuntabilitas, Integritas, Komitmen. Akui cepat + langsung bawa solusi perbaikan.',
        explanation:
          'Akuntabilitas dan komitmen profesional ditunjukkan dengan keberanian bertanggung jawab atas kekeliruan secara cepat sekaligus langsung menyediakan perbaikan akurat.'
      }
    ];
  
    function getApiKey() {
      return (localStorage.getItem(STORAGE_KEY_API) || '').trim();
    }
  
    function getSelectedModel() {
        return localStorage.getItem(STORAGE_KEY_MODEL) || 'gemini-3.5-flash';
    }
  
    function setCategory(cat) {
      selectedCategory = cat || 'MIX';
    }
  
    function getCategory() {
      return selectedCategory;
    }
  
    function updateApiStatusUI() {
      const indicator = document.getElementById('api-status-indicator');
      const textEl = document.getElementById('api-status-text');
      if (!indicator || !textEl) return;
  
      const dot = indicator.querySelector('.dot');
      const key = getApiKey();
      const model = getSelectedModel();
  
      if (key) {
        if (dot) {
          dot.classList.remove('offline');
          dot.classList.add('online');
        }
        textEl.textContent = 'Gemini AI Aktif (' + model + ') - Soal Unlimited';
      } else {
        if (dot) {
          dot.classList.remove('online');
          dot.classList.add('offline');
        }
        textEl.textContent = 'Mode Bank Soal Lokal (Klik ikon kunci untuk Gemini AI)';
      }
    }
  
    function initApiModal() {
      const btnOpen = document.getElementById('btn-api-modal');
      const modal = document.getElementById('modal-api');
      const btnClose = document.getElementById('btn-close-api');
      const btnSave = document.getElementById('btn-save-api');
      const btnClear = document.getElementById('btn-clear-api');
      const inputKey = document.getElementById('input-gemini-key');
      const selectModel = document.getElementById('select-gemini-model');
  
      if (!modal) return;
  
      const openModal = function () {
        if (inputKey) inputKey.value = getApiKey();
        if (selectModel) selectModel.value = getSelectedModel();
        modal.classList.remove('hidden');
      };
  
      const closeModal = function () {
        modal.classList.add('hidden');
      };
  
      if (btnOpen) btnOpen.addEventListener('click', openModal);
      if (btnClose) btnClose.addEventListener('click', closeModal);
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeModal();
      });
  
      if (btnSave) {
        btnSave.addEventListener('click', function () {
          const val = inputKey ? inputKey.value.trim() : '';
          const mdl = selectModel ? selectModel.value : 'gemini-3.5-flash';
          if (val) {
            localStorage.setItem(STORAGE_KEY_API, val);
          } else {
            localStorage.removeItem(STORAGE_KEY_API);
          }
          localStorage.setItem(STORAGE_KEY_MODEL, mdl);
          updateApiStatusUI();
          closeModal();
        });
      }
  
      if (btnClear) {
        btnClear.addEventListener('click', function () {
          localStorage.removeItem(STORAGE_KEY_API);
          if (inputKey) inputKey.value = '';
          updateApiStatusUI();
          closeModal();
        });
      }
  
      updateApiStatusUI();
    }
  
    function pickTargetCategory(overrideCat) {
      const base = overrideCat || selectedCategory;
      if (base !== 'MIX') return base;
      const pool = ['TWK', 'TIU', 'TKP'];
      return pool[Math.floor(Math.random() * pool.length)];
    }
  
    function pickSubtopicPrompt(cat) {
      const map = {
        TWK: [
          'Empat Konsensus Kebangsaan (Pancasila, UUD 1945, NKRI, Bhinneka Tunggal Ika) berbasis analisis kasus nyata bukan hafalan',
          'Nasionalisme (cinta tanah air, hargai keberagaman, jaga persatuan)',
          'Integritas (selaras pikiran, perkataan, sikap, dan tindakan)',
          'Bela Negara (nilai dasar bela negara dan kemampuan awal bela negara)',
          'Bahasa Indonesia (kebahasaan baku EYD V dan kalimat efektif)'
        ],
        TIU: [
          'Verbal Penalaran Induktif (menarik generalisasi pola/tren dari data) - materi baru 2026',
          'Verbal Silogisme Diperluas (premis-premis tanpa asumsi tambahan)',
          'Verbal Analitis Diperdalam (menyusun kombinasi dari syarat dan batasan)',
          'Numerik Perbandingan Kuantitatif 3 Data (P, Q, dan R) - materi baru 2026',
          'Figural/Logika Penalaran Matriks 3x3 berbasis simbol teks dan angka - materi baru 2026',
          'Numerik Deret Angka atau Soal Cerita HOTS'
        ],
        TKP: [
          'Adaptasi terhadap Perkembangan TIK (fokus baru 2026) - pilih jawaban skor 5',
          'Pelayanan Publik (cekatan, tanpa pamrih, terus perbaiki kualitas) - pilih jawaban skor 5',
          'Jejaring Kerja (kolaborasi internal dan eksternal) - pilih jawaban skor 5',
          'Sosial Budaya (hubungan sosial positif, komunitas harmonis) - pilih jawaban skor 5',
          'Profesionalisme (keahlian, akuntabilitas, integritas, komitmen) - pilih jawaban skor 5',
          'Anti Radikalisme (tolak kekerasan dan pemaksaan kehendak atas keyakinan) - pilih jawaban skor 5'
        ]
      };
      const list = map[cat] || map.TIU;
      return list[Math.floor(Math.random() * list.length)];
    }
  
    function stripMarkdownFences(text) {
      const lines = String(text).split('\n');
      const filtered = lines.filter(function (line) {
        return line.trim().indexOf('```') !== 0;
      });
      return filtered.join('\n').trim();
    }
  
    async function fetchGeminiQuestion(cat, levelHint) {
      const apiKey = getApiKey();
      if (!apiKey) return null;
  
      const chosenCat = pickTargetCategory(cat);
      const subtopic = pickSubtopicPrompt(chosenCat);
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
  
      const tkpRule =
        chosenCat === 'TKP'
          ? 'Untuk TKP, buat 5 opsi realistis dan jadikan opsi dengan skor tertinggi (Skor 5) sebagai answerIndex.'
          : 'Untuk TWK/TIU, pastikan hanya ada 1 jawaban yang benar mutlak secara logika atau hukum.';
  
      const promptText =
        'Buatlah 1 soal SKD CPNS BKN HOTS terbaru mengacu pada KepmenPANRB No. 674/2026 (Lampiran F).\n' +
        'Kategori: ' + chosenCat + '\n' +
        'Submateri Wajib: ' + subtopic + '\n' +
        'Tingkat kesulitan: HOTS Level ' + (levelHint || 1) + ' (unik, tajam, tidak klise, berbahasa Indonesia baku).\n' +
        tkpRule + '\n\n' +
        'Balas HANYA dalam format JSON valid tanpa markdown dengan struktur persis:\n' +
        '{\n' +
        '  "category": "' + chosenCat + '",\n' +
        '  "subtopic": "Nama submateri singkat",\n' +
        '  "question": "Teks soal lengkap (maksimal 550 karakter, rapi)",\n' +
        '  "options": ["Opsi A", "Opsi B", "Opsi C", "Opsi D", "Opsi E"],\n' +
        '  "answerIndex": 0,\n' +
        '  "trick": "Trik rahasia jawab cepat dalam 1-2 kalimat padat",\n' +
        '  "explanation": "Analisis pembahasan lengkap mengapa jawaban tersebut benar dan opsi lain salah"\n' +
        '}';
  
      for (let i = 0; i < fallbackModels.length; i++) {
        const model = fallbackModels[i];
        try {
          const url =
            'https://generativelanguage.googleapis.com/v1beta/models/' +
            encodeURIComponent(model) +
            ':generateContent?key=' +
            encodeURIComponent(apiKey);
  
          const controller = new AbortController();
          const timer = setTimeout(function () {
            controller.abort();
          }, 14000);
  
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptText }] }],
              generationConfig: {
                temperature: 0.9,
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
  
          if (
            parsed &&
            typeof parsed.question === 'string' &&
            Array.isArray(parsed.options) &&
            parsed.options.length === 5 &&
            typeof parsed.answerIndex === 'number' &&
            parsed.answerIndex >= 0 &&
            parsed.answerIndex <= 4
          ) {
            parsed.source = 'Gemini (' + model + ')';
            return parsed;
          }
        } catch (err) {
          console.warn('Gemini model ' + model + ' gagal, mencoba fallback...', err);
        }
      }
  
      return null;
    }
  
    function getLocalQuestion(overrideCat) {
      const targetCat = overrideCat && overrideCat !== 'MIX' ? overrideCat : selectedCategory;
  
      let candidates = LOCAL_BANK.map(function (q, idx) {
        return { q: q, idx: idx };
      });
  
      if (targetCat !== 'MIX') {
        candidates = candidates.filter(function (item) {
          return item.q.category === targetCat;
        });
      }
  
      let fresh = candidates.filter(function (item) {
        return !usedLocalIndices.has(item.idx);
      });
  
      if (fresh.length === 0) {
        usedLocalIndices.clear();
        fresh = candidates;
      }
  
      const picked = fresh[Math.floor(Math.random() * fresh.length)];
      usedLocalIndices.add(picked.idx);
  
      return Object.assign({}, picked.q, { source: 'Bank HOTS 2026' });
    }
  
    function triggerQuiz(opts) {
      const options = opts || {};
      const reason = options.reason || 'JAWAB SOAL HOTS';
      const category = options.category || null;
      const level = options.level || 1;
  
      if (isQuizOpen) return Promise.resolve(false);
      isQuizOpen = true;
  
      return new Promise(function (resolve) {
        const modal = document.getElementById('modal-quiz');
        const badgeTrigger = document.getElementById('quiz-trigger-badge');
        const badgeType = document.getElementById('quiz-type-badge');
        const badgeSource = document.getElementById('quiz-source-badge');
        const loadingEl = document.getElementById('quiz-loading');
        const contentEl = document.getElementById('quiz-content');
        const qTextEl = document.getElementById('quiz-question-text');
        const optionsEl = document.getElementById('quiz-options');
        const feedbackEl = document.getElementById('quiz-instant-feedback');
        const fbBanner = document.getElementById('feedback-status-banner');
        const fbTrick = document.getElementById('feedback-trick-text');
        const fbExplain = document.getElementById('feedback-explain-text');
        const btnContinue = document.getElementById('btn-quiz-continue');
  
        badgeTrigger.textContent = reason;
        badgeType.textContent = 'Menyiapkan Soal 2026...';
        badgeSource.textContent = getApiKey() ? 'Gemini AI' : 'Lokal';
        feedbackEl.classList.add('hidden');
        contentEl.classList.add('hidden');
        loadingEl.classList.remove('hidden');
        modal.classList.remove('hidden');
  
        (async function () {
          let qObj = null;
          if (getApiKey()) {
            qObj = await fetchGeminiQuestion(category, level);
          }
          if (!qObj) {
            qObj = getLocalQuestion(category);
          }
  
          loadingEl.classList.add('hidden');
          contentEl.classList.remove('hidden');
          badgeType.textContent = qObj.category + ' - ' + qObj.subtopic;
          badgeSource.textContent = qObj.source || 'HOTS 2026';
          qTextEl.textContent = qObj.question;
  
          const letters = ['A', 'B', 'C', 'D', 'E'];
          optionsEl.innerHTML = '';
  
          let answeredCorrect = false;
  
          qObj.options.forEach(function (optText, idx) {
            const btn = document.createElement('button');
            btn.className = 'quiz-opt-btn';
            btn.innerHTML =
              '<span class="opt-letter">' +
              letters[idx] +
              '.</span><span>' +
              escapeHTML(optText) +
              '</span>';
  
            btn.addEventListener('click', function () {
              const allBtns = optionsEl.querySelectorAll('.quiz-opt-btn');
              allBtns.forEach(function (b) {
                b.disabled = true;
              });
  
              answeredCorrect = idx === qObj.answerIndex;
  
              if (answeredCorrect) {
                btn.classList.add('correct');
                fbBanner.textContent =
                  qObj.category === 'TKP'
                    ? 'TEPAT! JAWABAN SKOR 5 (TERBAIK)'
                    : 'JAWABAN BENAR! AKSES TERBUKA';
                fbBanner.className = 'fb-banner ok';
              } else {
                btn.classList.add('wrong');
                if (allBtns[qObj.answerIndex]) {
                  allBtns[qObj.answerIndex].classList.add('correct');
                }
                fbBanner.textContent = 'KURANG TEPAT! Kunci: ' + letters[qObj.answerIndex];
                fbBanner.className = 'fb-banner no';
              }
  
              fbTrick.textContent = qObj.trick;
              fbExplain.textContent = qObj.explanation;
              feedbackEl.classList.remove('hidden');
  
              const record = {
                category: qObj.category,
                subtopic: qObj.subtopic,
                question: qObj.question,
                userAnswerText: letters[idx] + '. ' + qObj.options[idx],
                correctAnswerText: letters[qObj.answerIndex] + '. ' + qObj.options[qObj.answerIndex],
                isCorrect: answeredCorrect,
                trick: qObj.trick,
                explanation: qObj.explanation,
                reason: reason
              };
              sessionHistory.push(record);
              globalHistory.push(record);
  
              const modalCard = modal.querySelector('.modal-card');
              if (modalCard) {
                setTimeout(function () {
                  modalCard.scrollTop = modalCard.scrollHeight;
                }, 60);
              }
            });
  
            optionsEl.appendChild(btn);
          });
  
          const onContinue = function () {
            btnContinue.removeEventListener('click', onContinue);
            modal.classList.add('hidden');
            isQuizOpen = false;
            resolve(answeredCorrect);
          };
          btnContinue.addEventListener('click', onContinue);
        })();
      });
    }
  
    function resetSessionHistory() {
      sessionHistory = [];
    }
  
    function getSessionHistory() {
      return sessionHistory.slice();
    }
  
    function getGlobalHistory() {
      return globalHistory.slice();
    }
  
    function getStats(list) {
      const total = list.length;
      const correct = list.filter(function (i) {
        return i.isCorrect;
      }).length;
      const wrong = total - correct;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
      return { total: total, correct: correct, wrong: wrong, accuracy: accuracy };
    }
  
    function escapeHTML(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  
    return {
      initApiModal: initApiModal,
      updateApiStatusUI: updateApiStatusUI,
      setCategory: setCategory,
      getCategory: getCategory,
      triggerQuiz: triggerQuiz,
      resetSessionHistory: resetSessionHistory,
      getSessionHistory: getSessionHistory,
      getGlobalHistory: getGlobalHistory,
      getStats: getStats
    };
  })();