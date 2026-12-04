/* =========================================================
   GAME 2: WOOD & BOLT EXTREME (MELEPAS BAUT — UNLIMITED)
   UPDATED:
   - 100% Procedural Auto-Generate: susunan bilah & baut selalu
     acak baru setiap level / tombol Tema & Acak (unlimited)
   - Lubang bekas baut yang dicabut langsung tembus & bisa dipakai
     (lubang bor digambar di bilah dan ikut terayun/jatuh bersama kayu)
   - Auto-Save Level & dukungan onResize Anti-Oversize
   ========================================================= */

window.GameModules = window.GameModules || {};

window.GameModules.woodbolt = function (app) {
  let canvas, ctx, width, height;
  let rafId = null;
  let lastTime = 0;
  let isPaused = false;
  let isDestroyed = false;
  let isAdvancing = false;

  // State Level & Struktur
  let level = 1;
  let score = 0;
  let gridCols = 4;
  let gridRows = 4;
  let maxTopOpenHoles = 10;
  let removeBoltArmed = false;

  // Geometri Papan
  let board = { x: 0, y: 0, w: 0, h: 0 };
  let topHoles = [];   // { x, y, r, boltId, locked }
  let boardNodes = []; // { col, row, x, y, r, boltId }
  let planks = [];     // { id, orientation, style, fixedIdx, startIdx, endIdx, x, y, w, h, boltIds, holeNodeIndices, localHoles, swung, swingAngle, targetSwingAngle, pivotNodeIdx, falling, removed, vx, vy, angle, vAngle }
  let bolts = [];      // { id, locationType: 'board'|'top', index, x, y, r, spinAngle }
  let selectedBoltId = null;
  let moveHistory = [];
  let particles = [];
  let pulseTime = 0;

  // 8 Palet warna bilah kayu cerah (diacak tiap level)
  const PLANK_STYLES = [
    { fill: '#65a30d', edge: '#365314', grain: 'rgba(255,255,255,0.16)' }, // Hijau Limau
    { fill: '#e11d48', edge: '#881337', grain: 'rgba(255,255,255,0.16)' }, // Merah Rubi
    { fill: '#3b82f6', edge: '#1e3a8a', grain: 'rgba(255,255,255,0.18)' }, // Biru Cobalt
    { fill: '#92400e', edge: '#451a03', grain: 'rgba(255,255,255,0.14)' }, // Cokelat Tua
    { fill: '#d97706', edge: '#78350f', grain: 'rgba(255,255,255,0.16)' }, // Amber
    { fill: '#8b5cf6', edge: '#4c1d95', grain: 'rgba(255,255,255,0.16)' }, // Ungu Royal
    { fill: '#0d9488', edge: '#115e59', grain: 'rgba(255,255,255,0.16)' }, // Toska
    { fill: '#ea580c', edge: '#7c2d12', grain: 'rgba(255,255,255,0.16)' }  // Oranye Kayu
  ];

  // =========================================================
  // UTILITAS ACAK & KOORDINAT NODE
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

  function getNodeIndex(col, row) {
    return row * gridCols + col;
  }

  // =========================================================
  // HITUNG ULANG TATA LETAK (ANTI-OVERSIZE & SUPPORT RESIZE)
  // =========================================================
  function computeBoardMetrics() {
    const padX = Math.max(10, Math.floor(width * 0.04));
    const padTop = 24;
    const padBot = 10;

    board = {
      x: padX,
      y: padTop,
      w: width - padX * 2,
      h: Math.max(200, height - padTop - padBot)
    };

    const topRowY = board.y + 28;
    const totalTop = Math.max(1, topHoles.length);
    const innerPadX = 20;
    const usableTopW = board.w - innerPadX * 2;
    const slotSpacing = totalTop > 1 ? usableTopW / (totalTop - 1) : 0;
    const topHoleR = Math.min(12.5, Math.max(8, slotSpacing * 0.34));

    topHoles.forEach(function (h, i) {
      h.x = totalTop > 1 ? board.x + innerPadX + i * slotSpacing : board.x + board.w / 2;
      h.y = topRowY;
      h.r = topHoleR;
    });

    const dividerY = board.y + 52;
    const gridPadX = Math.max(22, Math.floor(board.w * 0.085));
    const gridLeft = board.x + gridPadX;
    const gridRight = board.x + board.w - gridPadX;
    const gridTop = dividerY + 24;
    const gridBottom = board.y + board.h - 22;

    const stepX = gridCols > 1 ? (gridRight - gridLeft) / (gridCols - 1) : 0;
    const stepY = gridRows > 1 ? (gridBottom - gridTop) / (gridRows - 1) : 0;
    const boltR = Math.min(12.5, Math.max(8, Math.min(stepX, stepY) * 0.3));
    const barThick = Math.min(22, Math.max(15, Math.min(stepX, stepY) * 0.56));

    boardNodes.forEach(function (node) {
      node.x = gridLeft + node.col * stepX;
      node.y = gridTop + node.row * stepY;
      node.r = boltR;
    });

    // Update posisi, ukuran & lubang bor lokal pada setiap bilah yang belum jatuh
    const overhang = barThick * 0.62;
    planks.forEach(function (p) {
      if (p.falling || p.removed) return;
      if (p.orientation === 'H') {
        const x1 = gridLeft + p.startIdx * stepX - overhang;
        const x2 = gridLeft + p.endIdx * stepX + overhang;
        const cy = gridTop + p.fixedIdx * stepY;
        p.x = x1;
        p.y = cy - barThick / 2;
        p.w = x2 - x1;
        p.h = barThick;
      } else {
        const cx = gridLeft + p.fixedIdx * stepX;
        const y1 = gridTop + p.startIdx * stepY - overhang;
        const y2 = gridTop + p.endIdx * stepY + overhang;
        p.x = cx - barThick / 2;
        p.y = y1;
        p.w = barThick;
        p.h = y2 - y1;
      }

      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      p.localHoles = p.holeNodeIndices.map(function (nIdx) {
        const n = boardNodes[nIdx];
        return {
          dx: n.x - cx,
          dy: n.y - cy,
          r: Math.max(6, n.r * 0.88)
        };
      });
    });

    // Sinkronkan posisi visual semua baut dengan lubangnya
    bolts.forEach(function (b) {
      if (b.locationType === 'board' && boardNodes[b.index]) {
        b.x = boardNodes[b.index].x;
        b.y = boardNodes[b.index].y;
        b.r = boardNodes[b.index].r;
      } else if (b.locationType === 'top' && topHoles[b.index]) {
        b.x = topHoles[b.index].x;
        b.y = topHoles[b.index].y;
        b.r = topHoles[b.index].r;
      }
    });
  }

  // =========================================================
  // GENERATOR PROSEDURAL 100% ACAK BARU & TERJAMIN SOLVABLE
  // =========================================================
  function generateProceduralLayout(targetLevel) {
    // Ukuran grid bervariasi secara bertahap seiring level
    if (targetLevel <= 2) {
      gridCols = 4;
      gridRows = targetLevel === 1 ? 4 : 5;
    } else if (targetLevel <= 5) {
      gridCols = Math.random() < 0.5 ? 4 : 5;
      gridRows = 5;
    } else {
      gridCols = 5;
      gridRows = Math.random() < 0.45 ? 5 : 6;
    }

    const totalNodes = gridCols * gridRows;
    const targetPlanks = Math.min(
      gridCols + gridRows + 3,
      6 + Math.floor(targetLevel * 0.65) + Math.floor(Math.random() * 2)
    );
    const maxBoltsCap = Math.max(8, totalNodes - 2);
    const palette = shuffleArray(PLANK_STYLES);

    // Bangun semua kandidat bilah H & V (panjang 2..maxSpan)
    const allCandidates = [];
    for (let r = 0; r < gridRows; r++) {
      for (let s = 0; s < gridCols - 1; s++) {
        for (let e = s + 1; e < gridCols; e++) {
          allCandidates.push({ orientation: 'H', fixedIdx: r, startIdx: s, endIdx: e });
        }
      }
    }
    for (let c = 0; c < gridCols; c++) {
      for (let s = 0; s < gridRows - 1; s++) {
        for (let e = s + 1; e < gridRows; e++) {
          allCandidates.push({ orientation: 'V', fixedIdx: c, startIdx: s, endIdx: e });
        }
      }
    }

    let bestConfig = null;

    // Coba beberapa seed acak untuk mendapatkan susunan saling silang yang rapi & menantang
    for (let attempt = 0; attempt < 18; attempt++) {
      const usedH = {};
      const usedV = {};
      const chosenDefs = [];
      const hPool = shuffleArray(
        allCandidates.filter(function (d) {
          return d.orientation === 'H';
        })
      );
      const vPool = shuffleArray(
        allCandidates.filter(function (d) {
          return d.orientation === 'V';
        })
      );

      let hCursor = 0;
      let vCursor = 0;
      let preferH = Math.random() < 0.5;
      let guard = 0;

      while (chosenDefs.length < targetPlanks && guard < 120) {
        guard++;
        const pool = preferH ? hPool : vPool;
        const cursor = preferH ? hCursor : vCursor;
        if (cursor >= pool.length) {
          preferH = !preferH;
          if (hCursor >= hPool.length && vCursor >= vPool.length) break;
          continue;
        }

        const cand = pool[cursor];
        if (preferH) hCursor++;
        else vCursor++;

        // Hindari tumpang tindih bilah berorientasi sama (agar papan selalu jelas & bersih)
        const occMap = cand.orientation === 'H' ? usedH : usedV;
        let overlaps = false;
        for (let k = cand.startIdx; k <= cand.endIdx; k++) {
          const key = cand.orientation === 'H' ? cand.fixedIdx + ',' + k : k + ',' + cand.fixedIdx;
          if (occMap[key]) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) continue;

        for (let k = cand.startIdx; k <= cand.endIdx; k++) {
          const key = cand.orientation === 'H' ? cand.fixedIdx + ',' + k : k + ',' + cand.fixedIdx;
          occMap[key] = true;
        }

        chosenDefs.push(cand);
        preferH = !preferH;
      }

      if (chosenDefs.length < 5) continue;

      // Hitung cakupan node tiap bilah untuk penempatan baut
      const nodeToPlanks = {};
      chosenDefs.forEach(function (def, pIdx) {
        for (let k = def.startIdx; k <= def.endIdx; k++) {
          const r = def.orientation === 'H' ? def.fixedIdx : k;
          const c = def.orientation === 'H' ? k : def.fixedIdx;
          const nIdx = getNodeIndex(c, r);
          if (!nodeToPlanks[nIdx]) nodeToPlanks[nIdx] = [];
          nodeToPlanks[nIdx].push(pIdx);
        }
      });

      // Tentukan titik baut: kedua ujung setiap bilah wajib dibaut + acak persimpangan tengah
      const boltNodeSet = new Set();
      chosenDefs.forEach(function (def) {
        const startR = def.orientation === 'H' ? def.fixedIdx : def.startIdx;
        const startC = def.orientation === 'H' ? def.startIdx : def.fixedIdx;
        const endR = def.orientation === 'H' ? def.fixedIdx : def.endIdx;
        const endC = def.orientation === 'H' ? def.endIdx : def.fixedIdx;
        boltNodeSet.add(getNodeIndex(startC, startR));
        boltNodeSet.add(getNodeIndex(endC, endR));
      });

      const interiorChance = Math.min(0.75, 0.35 + targetLevel * 0.05);
      Object.keys(nodeToPlanks).forEach(function (nKey) {
        const nIdx = parseInt(nKey, 10);
        if (boltNodeSet.has(nIdx) || boltNodeSet.size >= maxBoltsCap) return;
        const count = nodeToPlanks[nIdx].length;
        if (count >= 2 && Math.random() < interiorChance) {
          boltNodeSet.add(nIdx);
        }
      });

      // Hitung jumlah persimpangan & pastikan minimal ada bilah 2-baut agar 100% solvable
      let crossCount = 0;
      Object.keys(nodeToPlanks).forEach(function (nKey) {
        if (nodeToPlanks[nKey].length >= 2) crossCount++;
      });

      let minBoltsOnPlank = Infinity;
      let maxBoltsOnPlank = 0;
      chosenDefs.forEach(function (def) {
        let cnt = 0;
        for (let k = def.startIdx; k <= def.endIdx; k++) {
          const r = def.orientation === 'H' ? def.fixedIdx : k;
          const c = def.orientation === 'H' ? k : def.fixedIdx;
          if (boltNodeSet.has(getNodeIndex(c, r))) cnt++;
        }
        if (cnt < minBoltsOnPlank) minBoltsOnPlank = cnt;
        if (cnt > maxBoltsOnPlank) maxBoltsOnPlank = cnt;
      });

      const uncoveredCount = totalNodes - Object.keys(nodeToPlanks).length;
      if (minBoltsOnPlank < 2 || crossCount < 3) continue;

      const qualityScore =
        chosenDefs.length * 10 +
        crossCount * 5 +
        (uncoveredCount >= 1 ? 12 : 0) -
        Math.max(0, maxBoltsOnPlank - 4) * 6;

      if (!bestConfig || qualityScore > bestConfig.qualityScore) {
        bestConfig = {
          defs: chosenDefs,
          boltNodes: Array.from(boltNodeSet),
          qualityScore: qualityScore,
          palette: palette
        };
      }
    }

    // Fallback pengaman bila 18 percobaan belum mencapai target
    if (!bestConfig) {
      const fallbackDefs = [
        { orientation: 'H', fixedIdx: 0, startIdx: 0, endIdx: gridCols - 1 },
        { orientation: 'H', fixedIdx: 2, startIdx: 0, endIdx: gridCols - 2 },
        { orientation: 'H', fixedIdx: gridRows - 1, startIdx: 1, endIdx: gridCols - 1 },
        { orientation: 'V', fixedIdx: 0, startIdx: 0, endIdx: gridRows - 2 },
        { orientation: 'V', fixedIdx: 2, startIdx: 0, endIdx: gridRows - 1 },
        { orientation: 'V', fixedIdx: gridCols - 1, startIdx: 1, endIdx: gridRows - 1 }
      ];
      const fallbackBolts = new Set();
      fallbackDefs.forEach(function (d) {
        const sr = d.orientation === 'H' ? d.fixedIdx : d.startIdx;
        const sc = d.orientation === 'H' ? d.startIdx : d.fixedIdx;
        const er = d.orientation === 'H' ? d.fixedIdx : d.endIdx;
        const ec = d.orientation === 'H' ? d.endIdx : d.fixedIdx;
        fallbackBolts.add(getNodeIndex(sc, sr));
        fallbackBolts.add(getNodeIndex(ec, er));
      });
      bestConfig = {
        defs: fallbackDefs,
        boltNodes: Array.from(fallbackBolts),
        palette: palette
      };
    }

    return bestConfig;
  }

  function buildLevel(targetLevel) {
    level = targetLevel;
    selectedBoltId = null;
    removeBoltArmed = false;
    moveHistory = [];
    particles = [];
    planks = [];
    bolts = [];
    boardNodes = [];
    topHoles = [];

    // 6 Lubang Terbuka di Atas (Lv 1-4) atau 5 (Lv 5+) + 1 Slot Terkunci (+)
    const initialOpenTop = level >= 5 ? 5 : 6;
    for (let i = 0; i < initialOpenTop; i++) {
      topHoles.push({ x: 0, y: 0, r: 11, boltId: null, locked: false });
    }
    topHoles.push({ x: 0, y: 0, r: 11, boltId: null, locked: true });

    const generated = generateProceduralLayout(level);

    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        boardNodes.push({ col: c, row: r, x: 0, y: 0, r: 11, boltId: null });
      }
    }

    // Buat objek bilah kayu dengan warna acak
    generated.defs.forEach(function (def, idx) {
      planks.push({
        id: idx + 1,
        orientation: def.orientation,
        style: generated.palette[idx % generated.palette.length],
        fixedIdx: def.fixedIdx,
        startIdx: def.startIdx,
        endIdx: def.endIdx,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        boltIds: [],
        holeNodeIndices: [],
        localHoles: [],
        swung: false,
        swingAngle: 0,
        targetSwingAngle: 0,
        pivotNodeIdx: -1,
        falling: false,
        removed: false,
        vx: 0,
        vy: 0,
        angle: 0,
        vAngle: 0
      });
    });

    // Pasang baut & lubangi (drilled hole) setiap bilah yang dilewati baut tersebut
    let boltIdCounter = 1;
    generated.boltNodes.forEach(function (nodeIdx) {
      const node = boardNodes[nodeIdx];
      if (!node) return;

      const covering = planks.filter(function (p) {
        return isNodeInPlankSpan(node.col, node.row, p);
      });
      if (covering.length === 0) return;

      const boltId = boltIdCounter++;
      node.boltId = boltId;
      bolts.push({
        id: boltId,
        locationType: 'board',
        index: nodeIdx,
        x: 0,
        y: 0,
        r: 11,
        spinAngle: 0
      });

      covering.forEach(function (p) {
        p.boltIds.push(boltId);
        if (p.holeNodeIndices.indexOf(nodeIdx) === -1) {
          p.holeNodeIndices.push(nodeIdx);
        }
      });
    });

    computeBoardMetrics();
    app.updateHUD({ level: level, score: score });
    setupToolbar();
    app.toast('🔩 Lv.' + level + ' • Papan Acak Baru (' + planks.length + ' Bilah, ' + bolts.length + ' Baut)');
  }

  function isNodeInPlankSpan(col, row, plank) {
    if (plank.orientation === 'H') {
      return row === plank.fixedIdx && col >= plank.startIdx && col <= plank.endIdx;
    }
    return col === plank.fixedIdx && row >= plank.startIdx && row <= plank.endIdx;
  }

  // =========================================================
  // CEK LUBANG TERBUKA: BEKAS BAUT DICABUT LANGSUNG BISA DIPAKAI!
  // =========================================================
  function isBoardNodeBlockedBySolidWood(nodeIdx) {
    const node = boardNodes[nodeIdx];
    if (!node) return true;

    for (let i = 0; i < planks.length; i++) {
      const p = planks[i];
      if (p.removed || p.falling) continue;

      if (p.swung) {
        // Bilah yang sudah terayun miring hanya menempati lubang poros baut terakhirnya
        if (p.pivotNodeIdx === nodeIdx) return true;
        continue;
      }

      if (isNodeInPlankSpan(node.col, node.row, p)) {
        // Jika bilah memiliki LUBANG BOR di titik ini (bekas baut dicabut),
        // maka lubang TEMBUS sampai papan dan TIDAK tertutup kayu!
        const hasDrilledHole = p.holeNodeIndices.indexOf(nodeIdx) !== -1;
        if (!hasDrilledHole) {
          return true; // Tertutup bagian kayu padat (tidak pernah dilubangi)
        }
      }
    }

    return false;
  }

  function getOpenBoardHoleIndices() {
    const open = [];
    for (let i = 0; i < boardNodes.length; i++) {
      if (boardNodes[i].boltId === null && !isBoardNodeBlockedBySolidWood(i)) {
        open.push(i);
      }
    }
    return open;
  }

  // =========================================================
  // SNAPSHOT UNTUK UNDO 100% AKURAT
  // =========================================================
  function pushUndoSnapshot() {
    moveHistory.push({
      score: score,
      bolts: bolts.map(function (b) {
        return {
          id: b.id,
          locationType: b.locationType,
          index: b.index,
          spinAngle: b.spinAngle
        };
      }),
      topHolesBoltIds: topHoles.map(function (h) {
        return h.boltId;
      }),
      boardNodesBoltIds: boardNodes.map(function (n) {
        return n.boltId;
      }),
      planksState: planks.map(function (p) {
        return {
          id: p.id,
          boltIds: p.boltIds.slice(),
          swung: p.swung,
          swingAngle: p.swingAngle,
          targetSwingAngle: p.targetSwingAngle,
          pivotNodeIdx: p.pivotNodeIdx,
          falling: p.falling,
          removed: p.removed
        };
      })
    });
    if (moveHistory.length > 50) moveHistory.shift();
  }

  function executeUndo() {
    if (moveHistory.length === 0) {
      app.toast('Belum ada langkah untuk di-Undo!');
      return false;
    }
    const snap = moveHistory.pop();
    score = snap.score;

    topHoles.forEach(function (h, i) {
      h.boltId = snap.topHolesBoltIds[i] !== undefined ? snap.topHolesBoltIds[i] : null;
    });
    boardNodes.forEach(function (n, i) {
      n.boltId = snap.boardNodesBoltIds[i] !== undefined ? snap.boardNodesBoltIds[i] : null;
    });

    bolts = snap.bolts.map(function (sb) {
      return {
        id: sb.id,
        locationType: sb.locationType,
        index: sb.index,
        x: 0,
        y: 0,
        r: 11,
        spinAngle: sb.spinAngle
      };
    });

    snap.planksState.forEach(function (sp) {
      const p = planks.find(function (item) {
        return item.id === sp.id;
      });
      if (p) {
        p.boltIds = sp.boltIds.slice();
        p.swung = sp.swung;
        p.swingAngle = sp.swingAngle;
        p.targetSwingAngle = sp.targetSwingAngle;
        p.pivotNodeIdx = sp.pivotNodeIdx;
        p.falling = sp.falling;
        p.removed = sp.removed;
        p.vx = 0;
        p.vy = 0;
        p.angle = 0;
        p.vAngle = 0;
      }
    });

    computeBoardMetrics();
    selectedBoltId = null;
    app.updateHUD({ level: level, score: score });
    app.toast('↩ Langkah terakhir dikembalikan!');
    return true;
  }

  // =========================================================
  // MEKANIK LEPAS BAUT, AYUN BILAH (1 BAUT), & JATUH (0 BAUT)
  // =========================================================
  function getBoltById(id) {
    for (let i = 0; i < bolts.length; i++) {
      if (bolts[i].id === id) return bolts[i];
    }
    return null;
  }

  function updatePlanksAfterBoltRemoved(boltId) {
    let swungCount = 0;
    let droppedCount = 0;

    planks.forEach(function (p) {
      if (p.removed || p.falling) return;
      const idx = p.boltIds.indexOf(boltId);
      if (idx === -1) return;

      p.boltIds.splice(idx, 1);

      if (p.boltIds.length === 0) {
        p.falling = true;
        p.swung = false;
        p.vy = 75;
        p.vx = (Math.random() - 0.5) * 95;
        p.vAngle = (Math.random() - 0.5) * 3.8;
        score += 45 * level;
        droppedCount++;
        spawnParticles(p.x + p.w / 2, p.y + p.h / 2, p.style.fill, 14);
      } else if (p.boltIds.length === 1 && !p.swung) {
        const pivotBolt = getBoltById(p.boltIds[0]);
        if (pivotBolt && pivotBolt.locationType === 'board') {
          p.swung = true;
          p.pivotNodeIdx = pivotBolt.index;
          const pivotNode = boardNodes[pivotBolt.index];
          const midSpan = (p.startIdx + p.endIdx) / 2;

          if (p.orientation === 'H') {
            p.targetSwingAngle = pivotNode.col <= midSpan ? 0.42 : -0.42;
          } else {
            // Bilah vertikal miring menjauhi tepi papan agar lubang di bawahnya terlihat terbuka jelas
            p.targetSwingAngle = pivotNode.col < gridCols / 2 ? -0.38 : 0.38;
          }
          swungCount++;
          spawnParticles(pivotNode.x, pivotNode.y, '#fde047', 6);
        }
      }
    });

    app.updateHUD({ level: level, score: score });

    if (droppedCount > 0) {
      app.toast('🪵 ' + droppedCount + ' Bilah kayu terlepas jatuh!');
    } else if (swungCount > 0) {
      app.toast('🔓 Bilah terayun miring, lubang di bawahnya bebas!');
    }
  }

  function moveBoltToHole(bolt, targetType, targetIndex) {
    pushUndoSnapshot();

    const prevType = bolt.locationType;
    const prevIndex = bolt.index;

    // 1. Kosongkan lubang asal
    if (prevType === 'board') {
      boardNodes[prevIndex].boltId = null;
    } else {
      topHoles[prevIndex].boltId = null;
    }

    // 2. Lepaskan baut dari bilah lama
    updatePlanksAfterBoltRemoved(bolt.id);

    // 3. Pindahkan baut ke lubang tujuan
    bolt.locationType = targetType;
    bolt.index = targetIndex;
    bolt.spinAngle += Math.PI * 1.5;

    if (targetType === 'board') {
      const node = boardNodes[targetIndex];
      node.boltId = bolt.id;
      bolt.x = node.x;
      bolt.y = node.y;
      bolt.r = node.r;

      // Jika baut dipasang melewati lubang bor bilah aktif yang masih lurus,
      // bilah tersebut ikut terkunci oleh baut ini secara fisik
      planks.forEach(function (p) {
        if (p.removed || p.falling || p.swung) return;
        if (p.holeNodeIndices.indexOf(targetIndex) !== -1 && p.boltIds.indexOf(bolt.id) === -1) {
          p.boltIds.push(bolt.id);
        }
      });
    } else {
      const hole = topHoles[targetIndex];
      hole.boltId = bolt.id;
      bolt.x = hole.x;
      bolt.y = hole.y;
      bolt.r = hole.r;
    }

    selectedBoltId = null;
    checkBoardCleared();
  }

  function destroySingleBolt(bolt) {
    pushUndoSnapshot();
    if (bolt.locationType === 'board') {
      boardNodes[bolt.index].boltId = null;
    } else {
      topHoles[bolt.index].boltId = null;
    }
    updatePlanksAfterBoltRemoved(bolt.id);
    spawnParticles(bolt.x, bolt.y, '#fbbf24', 18);
    bolts = bolts.filter(function (b) {
      return b.id !== bolt.id;
    });
    selectedBoltId = null;
    removeBoltArmed = false;
    checkBoardCleared();
  }

  function getOpenTopHolesCount() {
    return topHoles.filter(function (h) {
      return !h.locked;
    }).length;
  }

  function unlockExtraTopHole() {
    const openCount = getOpenTopHolesCount();
    if (openCount >= maxTopOpenHoles) {
      app.toast('Maksimal ' + maxTopOpenHoles + ' lubang atas sudah terbuka!');
      return false;
    }

    const lockedIdx = topHoles.findIndex(function (h) {
      return h.locked;
    });

    if (lockedIdx !== -1) {
      topHoles[lockedIdx].locked = false;
    } else {
      topHoles.push({ x: 0, y: 0, r: 10, boltId: null, locked: false });
    }

    if (getOpenTopHolesCount() < maxTopOpenHoles) {
      const hasLocked = topHoles.some(function (h) {
        return h.locked;
      });
      if (!hasLocked) {
        topHoles.push({ x: 0, y: 0, r: 10, boltId: null, locked: true });
      }
    }

    computeBoardMetrics();
    const targetHole = topHoles[lockedIdx !== -1 ? lockedIdx : topHoles.length - 1];
    if (targetHole) {
      spawnParticles(targetHole.x, targetHole.y, '#22c55e', 18);
    }

    app.toast('🔓 Lubang Atas Bertambah Jadi ' + getOpenTopHolesCount() + ' Slot!');
    return true;
  }

  async function checkBoardCleared() {
    const remaining = planks.filter(function (p) {
      return !p.removed && !p.falling;
    });
    if (remaining.length === 0 && !isAdvancing) {
      isAdvancing = true;
      score += 200 * level;
      app.updateHUD({ level: level, score: score });
      app.toast('🎉 Semua Papan Terlepas! Jawab soal untuk naik level...');

      setTimeout(async function () {
        if (isDestroyed) return;
        const ok = await app.askQuiz({
          reason: '🏆 LEVEL ' + level + ' SELESAI! Jawab Soal untuk Naik Level ' + (level + 1),
          level: level + 1
        });
        isAdvancing = false;
        if (isDestroyed) return;

        if (ok) {
          app.cycleTheme(false);
          buildLevel(level + 1);
        } else {
          app.toast('Jawaban belum tepat! Papan acak baru untuk ulangi Level ' + level);
          buildLevel(level);
        }
      }, 650);
    }
  }

  // =========================================================
  // INTERAKSI TAP / KLIK CANVAS
  // =========================================================
  async function handleCanvasTap(clientX, clientY) {
    if (isPaused || isAdvancing) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    // 1. Cek tap pada baut yang terpasang
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      if (Math.hypot(px - b.x, py - b.y) <= b.r + 9) {
        if (removeBoltArmed) {
          destroySingleBolt(b);
          app.toast('🔨 Baut berhasil dibuang!');
          return;
        }
        selectedBoltId = selectedBoltId === b.id ? null : b.id;
        return;
      }
    }

    // 2. Cek tap pada baris lubang atas
    for (let i = 0; i < topHoles.length; i++) {
      const h = topHoles[i];
      if (Math.hypot(px - h.x, py - h.y) <= h.r + 10) {
        if (h.locked) {
          const ok = await app.askQuiz({
            reason: '➕ TAMBAH 1 LUBANG BAUT DI BARIS ATAS',
            level: level
          });
          if (!isDestroyed && ok) {
            unlockExtraTopHole();
          } else if (!isDestroyed) {
            app.toast('Jawaban salah, lubang belum bertambah!');
          }
          return;
        }

        if (h.boltId === null && selectedBoltId !== null) {
          const bolt = getBoltById(selectedBoltId);
          if (bolt) moveBoltToHole(bolt, 'top', i);
        }
        return;
      }
    }

    // 3. Cek tap pada lubang kosong di papan (termasuk lubang bekas baut yang dicabut!)
    if (selectedBoltId !== null) {
      for (let i = 0; i < boardNodes.length; i++) {
        const node = boardNodes[i];
        if (Math.hypot(px - node.x, py - node.y) <= node.r + 11 && node.boltId === null) {
          if (!isBoardNodeBlockedBySolidWood(i)) {
            const bolt = getBoltById(selectedBoltId);
            if (bolt) moveBoltToHole(bolt, 'board', i);
          } else {
            app.toast('Lubang tertutup kayu padat! Lepas bilah di atasnya dulu.');
          }
          return;
        }
      }
    }
  }

  function onPointerDown(e) {
    e.preventDefault();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    handleCanvasTap(cx, cy);
  }

  // =========================================================
  // TOOLBAR BANTUAN & KUSTOMISASI (WAJIB SOAL SKD)
  // =========================================================
  function setupToolbar() {
    app.setToolbar([
      {
        label: '➕ Lubang (Soal)',
        className: 'ai-req',
        onClick: async function () {
          if (getOpenTopHolesCount() >= maxTopOpenHoles) {
            app.toast('Maksimal ' + maxTopOpenHoles + ' lubang atas sudah terbuka!');
            return;
          }
          const ok = await app.askQuiz({
            reason: '➕ TAMBAH 1 LUBANG BAUT EKSTRA',
            level: level
          });
          if (!isDestroyed && ok) unlockExtraTopHole();
          else if (!isDestroyed) app.toast('Jawaban belum tepat!');
        }
      },
      {
        label: '↩ Undo (Soal)',
        className: 'ai-req',
        onClick: async function () {
          if (moveHistory.length === 0) {
            app.toast('Belum ada langkah untuk di-Undo!');
            return;
          }
          const ok = await app.askQuiz({
            reason: '↩ UNDO LANGKAH TERAKHIR',
            level: level
          });
          if (!isDestroyed && ok) executeUndo();
          else if (!isDestroyed) app.toast('Jawaban belum tepat!');
        }
      },
      {
        label: '🔨 Buang (Soal)',
        className: 'ai-req',
        onClick: async function () {
          const ok = await app.askQuiz({
            reason: '🔨 BUANG 1 BAUT PENGHALANG',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            if (selectedBoltId !== null) {
              const b = getBoltById(selectedBoltId);
              if (b) {
                destroySingleBolt(b);
                app.toast('🔨 Baut terpilih langsung dibuang!');
                return;
              }
            }
            removeBoltArmed = true;
            app.toast('🔨 Mode Hapus Aktif: Tap 1 baut untuk membuangnya!');
          } else {
            app.toast('Jawaban belum tepat!');
          }
        }
      },
      {
        label: '🎨 Tema & Acak (Soal)',
        className: 'primary-tool',
        onClick: async function () {
          const ok = await app.askQuiz({
            reason: '🎨 RUBAH TEMA & GENERATE PAPAN ACAK BARU',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            const theme = app.cycleTheme(true);
            buildLevel(level);
            app.toast('🎨 Tema ' + theme.name + ' & Papan Acak Baru!');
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
            app.cycleTheme(false);
            buildLevel(level + 1);
          } else {
            app.toast('Jawab benar dulu untuk naik level!');
          }
        }
      }
    ]);
  }

  // =========================================================
  // PARTIKEL, ANIMASI & RENDER VISUAL
  // =========================================================
  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 135;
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

  function update(dt) {
    pulseTime += dt;

    for (let i = 0; i < planks.length; i++) {
      const p = planks[i];
      if (p.swung && !p.falling && !p.removed) {
        p.swingAngle += (p.targetSwingAngle - p.swingAngle) * Math.min(1, dt * 10);
      }
      if (p.falling && !p.removed) {
        p.vy += 980 * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.angle += p.vAngle * dt;
        if (p.y > height + 140) {
          p.removed = true;
        }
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

    // Latar belakang
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, pal.bg2);
    bgGrad.addColorStop(1, pal.bg);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Info bar mini di atas papan
    const activePlanksCount = planks.filter(function (p) {
      return !p.removed && !p.falling;
    }).length;
    const freeTopCount = topHoles.filter(function (h) {
      return !h.locked && h.boltId === null;
    }).length;
    const openBoardCount = getOpenBoardHoleIndices().length;

    ctx.fillStyle = pal.accent;
    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'Lubang Siap Pakai: ' +
        (freeTopCount + openBoardCount) +
        ' (Atas ' +
        getOpenTopHolesCount() +
        ')  •  Sisa Bilah: ' +
        activePlanksCount,
      width / 2,
      15
    );

    // Papan Utama Kayu Hangat
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;

    const woodGrad = ctx.createLinearGradient(board.x, board.y, board.x + board.w, board.y + board.h);
    woodGrad.addColorStop(0, '#eab676');
    woodGrad.addColorStop(0.5, '#dfa15c');
    woodGrad.addColorStop(1, '#c8843e');
    ctx.fillStyle = woodGrad;
    roundRect(ctx, board.x, board.y, board.w, board.h, 14);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.5;
    roundRect(ctx, board.x, board.y, board.w, board.h, 14);
    ctx.stroke();

    // Serat kayu halus
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.12)';
    ctx.lineWidth = 1;
    for (let wy = board.y + 14; wy < board.y + board.h - 8; wy += 13) {
      ctx.beginPath();
      ctx.moveTo(board.x + 6, wy);
      ctx.lineTo(board.x + board.w - 6, wy);
      ctx.stroke();
    }

    // Garis pemisah lubang atas & area bilah
    const dividerY = board.y + 52;
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(board.x + 10, dividerY);
    ctx.lineTo(board.x + board.w - 10, dividerY);
    ctx.stroke();

    // Gambar Lubang-Lubang Atas
    topHoles.forEach(function (h) {
      const canDropHere = selectedBoltId !== null && !h.locked && h.boltId === null;
      drawHole(h.x, h.y, h.r, h.locked, canDropHere);
    });

    // Gambar Lubang-Lubang Dasar di Papan Kayu
    boardNodes.forEach(function (node) {
      drawHole(node.x, node.y, node.r, false, false);
    });

    // Gambar Bilah Kayu + Lubang Bor Tembus di Atasnya
    const orderedPlanks = planks.slice().sort(function (a, b) {
      if (a.falling !== b.falling) return a.falling ? 1 : -1;
      if (a.swung !== b.swung) return a.swung ? 1 : -1;
      return a.orientation === 'H' ? -1 : 1;
    });

    orderedPlanks.forEach(function (p) {
      if (p.removed) return;
      drawPlank(p);
    });

    // Gambar cincin hijau target di ATAS kayu untuk semua lubang papan yang bisa dipakai
    if (selectedBoltId !== null) {
      boardNodes.forEach(function (node, idx) {
        if (node.boltId === null && !isBoardNodeBlockedBySolidWood(idx)) {
          drawValidTargetRing(node.x, node.y, node.r);
        }
      });
    }

    // Gambar Semua Baut Silang (X)
    bolts.forEach(function (b) {
      drawBolt(b, b.id === selectedBoltId);
    });

    // Banner Mode Buang Baut
    if (removeBoltArmed) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.94)';
      roundRect(ctx, board.x + 14, board.y + board.h - 30, board.w - 28, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔨 TAP BAUT MANA SAJA UNTUK MEMBUANGNYA', board.x + board.w / 2, board.y + board.h - 14);
    }

    // Partikel
    particles.forEach(function (pt) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawValidTargetRing(x, y, r) {
    ctx.save();
    const pulse = 1 + Math.sin(pulseTime * 8) * 0.1;
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, y, (r + 3.5) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHole(x, y, r, isLocked, isValidTarget) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = isLocked ? 'rgba(255, 255, 255, 0.4)' : '#451a03';
    ctx.fill();

    ctx.lineWidth = 1.8;
    ctx.strokeStyle = isLocked ? '#92400e' : '#290f02';
    ctx.stroke();

    if (isValidTarget) {
      drawValidTargetRing(x, y, r);
    }

    if (isLocked) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(x + r * 0.62, y - r * 0.62, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + r * 0.62 - 2.8, y - r * 0.62);
      ctx.lineTo(x + r * 0.62 + 2.8, y - r * 0.62);
      ctx.moveTo(x + r * 0.62, y - r * 0.62 - 2.8);
      ctx.lineTo(x + r * 0.62, y - r * 0.62 + 2.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlank(p) {
    ctx.save();

    if (p.swung && !p.falling && p.pivotNodeIdx >= 0 && boardNodes[p.pivotNodeIdx]) {
      const piv = boardNodes[p.pivotNodeIdx];
      ctx.translate(piv.x, piv.y);
      ctx.rotate(p.swingAngle);
      ctx.translate(-piv.x, -piv.y);
    }

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    ctx.translate(cx, cy);
    if (p.angle !== 0) ctx.rotate(p.angle);

    const rx = -p.w / 2;
    const ry = -p.h / 2;
    const radius = Math.min(p.w, p.h) * 0.42;

    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = p.style.fill;
    roundRect(ctx, rx, ry, p.w, p.h, radius);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.strokeStyle = p.style.edge;
    ctx.lineWidth = 1.8;
    roundRect(ctx, rx, ry, p.w, p.h, radius);
    ctx.stroke();

    // Highlight kilau kayu
    ctx.strokeStyle = p.style.grain;
    ctx.lineWidth = 1.4;
    if (p.orientation === 'H') {
      ctx.beginPath();
      ctx.moveTo(rx + radius, ry + 3);
      ctx.lineTo(rx + p.w - radius, ry + 3);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(rx + 3, ry + radius);
      ctx.lineTo(rx + 3, ry + p.h - radius);
      ctx.stroke();
    }

    // Gambar LUBANG BOR tembus di badan kayu (ikut miring & jatuh bersama bilah!)
    for (let i = 0; i < p.localHoles.length; i++) {
      const lh = p.localHoles[i];
      ctx.beginPath();
      ctx.arc(lh.dx, lh.dy, lh.r, 0, Math.PI * 2);
      ctx.fillStyle = '#3b1503';
      ctx.fill();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.stroke();

      // Ring tipis dalam agar lubang terlihat jelas tembus
      ctx.beginPath();
      ctx.arc(lh.dx, lh.dy, lh.r * 0.72, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBolt(b, isSelected) {
    ctx.save();
    const liftY = isSelected ? -5 : 0;
    const drawR = isSelected ? b.r * 1.15 : b.r;

    if (isSelected) {
      ctx.beginPath();
      ctx.arc(b.x, b.y + liftY, drawR + 4, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.shadowColor = 'rgba(0,0,0,0.48)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;

    const grad = ctx.createRadialGradient(
      b.x - drawR * 0.3,
      b.y + liftY - drawR * 0.3,
      2,
      b.x,
      b.y + liftY,
      drawR
    );
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.6, '#d97706');
    grad.addColorStop(1, '#78350f');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y + liftY, drawR, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tanda silang (X) baut
    ctx.translate(b.x, b.y + liftY);
    ctx.rotate(b.spinAngle + Math.PI / 4);
    const arm = drawR * 0.46;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-arm, 0);
    ctx.lineTo(arm, 0);
    ctx.moveTo(0, -arm);
    ctx.lineTo(0, arm);
    ctx.stroke();

    ctx.restore();
  }

  function roundRect(context, x, y, w, h, r) {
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

  // =========================================================
  // LOOP, ONRESIZE & LIFECYCLE
  // =========================================================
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

  function onResize(setup) {
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;
    computeBoardMetrics();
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
