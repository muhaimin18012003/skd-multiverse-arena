/* =========================================================
   GAME 3: LABIRIN ANOMALI — UNLIMITED PROCEDURAL SHAPES
   UPDATED:
   - Generator Siluet Bentuk Tak Terbatas (5 Keluarga Geometri
     Prosedural: Polar/Bunga, Simetri Organik, Benteng Arsitektur,
     Kristal Superelips, & Orbit Kembar + Validasi Luas Otomatis)
   - Anomali cukup 1 per level; tertangkap langsung ulang TANPA soal
   - Opsional: Hapus Anomali / Ganti Tema & Bentuk / Naik Level (Soal)
   - Auto-Save Level & Auto-Fit layar HP (onResize)
   ========================================================= */

window.GameModules = window.GameModules || {};

window.GameModules.maze = function (app) {
  let canvas, ctx, width, height;
  let rafId = null;
  let lastTime = 0;
  let isPaused = false;
  let isDestroyed = false;
  let isBusyEvent = false;

  // State Level & Skor
  let level = 1;
  let score = 0;
  let currentShape = { name: 'Labirin Kosmik', icon: '🌀', hasIsland: false, islandClearCells: 0 };
  let pulseTime = 0;

  // Geometri & Grid Maze
  let gridSize = 13;
  let cellSize = 20;
  let offsetX = 0;
  let offsetY = 0;
  let grid = [];
  let startCell = { r: 0, c: 0 };
  let exitCell = { r: 0, c: 0 };
  let visitedTrail = new Set();

  // Pemain (Gerak Halus + Input Buffer ala Pac-Man)
  const player = {
    r: 0,
    c: 0,
    x: 0,
    y: 0,
    targetR: 0,
    targetC: 0,
    dir: null,
    nextDir: null,
    moving: false,
    speed: 4.9
  };

  // Daftar Anomali (Cukup 1)
  let anomalies = [];
  let anomalySpawns = [];
  let particles = [];

  // Swipe Touch Tracking
  let swipeStart = null;

  const DIRS = {
    N: { dr: -1, dc: 0, opp: 'S' },
    E: { dr: 0, dc: 1, opp: 'W' },
    S: { dr: 1, dc: 0, opp: 'N' },
    W: { dr: 0, dc: -1, opp: 'E' }
  };
  const DIR_KEYS = ['N', 'E', 'S', 'W'];

  // =========================================================
  // PROCEDURAL SHAPE ENGINE — SILUET BENTUK TAK TERBATAS
  // =========================================================
  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function createProceduralShape() {
    const family = Math.floor(Math.random() * 5);

    if (family === 0) {
      // KELUARGA 0: POLAR WAVE (Bunga, Bintang, Roda, Kristal 3..9 Kelopak)
      const petals = 3 + Math.floor(Math.random() * 7); // 3 sampai 9
      const amp1 = 0.14 + Math.random() * 0.14;
      const amp2 = Math.random() < 0.4 ? (Math.random() * 0.08) : 0;
      const baseR = 0.72 + Math.random() * 0.12;
      const rot = (Math.random() < 0.5 ? 0 : Math.PI / petals) + (Math.random() - 0.5) * 0.35;
      const wantHole = Math.random() < 0.65;
      const holeR = wantHole ? 0.24 + Math.random() * 0.1 : 0;
      const sharp = Math.random() < 0.45;

      const names = ['Kelopak Prisma', 'Bintang Kosmik', 'Bunga Mekar', 'Roda Surya', 'Teratai Neon', 'Mahkota Bintang'];
      const icons = ['🌸', '⭐', '🌺', '☀️', '❄️', '💠', '🌼'];

      return {
        name: pickRandom(names) + ' ' + petals,
        icon: pickRandom(icons),
        mask: function (nx, ny) {
          const dist = Math.hypot(nx, ny);
          const ang = Math.atan2(ny, nx) + rot;
          const wave = sharp ? Math.abs(Math.cos((petals * ang) / 2)) * 2 - 1 : Math.cos(petals * ang);
          const outer = baseR + amp1 * wave + amp2 * Math.cos(petals * 2 * ang);
          return dist <= outer && dist >= holeR;
        }
      };
    }

    if (family === 1) {
      // KELUARGA 1: SIMETRI ORGANIK (Kupu-kupu, Kucing, Beruang, Topeng, Alien, Sayap)
      const blobCount = 3 + Math.floor(Math.random() * 3); // 3..5 pasang simetris
      const blobs = [];
      // Inti tengah agar kiri-kanan selalu terhubung mulus
      blobs.push({ cx: 0, cy: (Math.random() - 0.5) * 0.2, rx: 0.34 + Math.random() * 0.22, ry: 0.45 + Math.random() * 0.32 });

      for (let i = 0; i < blobCount; i++) {
        const cx = 0.22 + Math.random() * 0.44;
        const cy = -0.58 + (i / Math.max(1, blobCount - 1)) * 1.16 + (Math.random() - 0.5) * 0.2;
        const rx = 0.28 + Math.random() * 0.22;
        const ry = 0.24 + Math.random() * 0.24;
        blobs.push({ cx: cx, cy: cy, rx: rx, ry: ry });
      }

      const wantHole = Math.random() < 0.42;
      const holeY = (Math.random() - 0.5) * 0.22;
      const holeR = wantHole ? 0.22 + Math.random() * 0.08 : 0;

      const names = ['Sayap Nusantara', 'Topeng Siber', 'Siluet Satwa', 'Kupu Kosmik', 'Perisai Garuda', 'Makhluk Neon'];
      const icons = ['🦋', '🐱', '🐻', '🦉', '🦊', '🐉', '🛡️'];

      return {
        name: pickRandom(names),
        icon: pickRandom(icons),
        mask: function (nx, ny) {
          const ax = Math.abs(nx);
          let inside = false;
          for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            const dx = (ax - b.cx) / b.rx;
            const dy = (ny - b.cy) / b.ry;
            if (dx * dx + dy * dy <= 1) {
              inside = true;
              break;
            }
          }
          if (!inside) return false;
          if (holeR > 0 && Math.hypot(nx, ny - holeY) < holeR) return false;
          return true;
        }
      };
    }

    if (family === 2) {
      // KELUARGA 2: BENTENG ARSITEKTUR (Sayap Simetris, Salib, Pesawat, Kastil, Pelataran)
      const rectCount = 3 + Math.floor(Math.random() * 3);
      const rects = [];
      // Koridor pusat pengikat
      rects.push({
        x1: -(0.38 + Math.random() * 0.22),
        x2: 0.38 + Math.random() * 0.22,
        y1: -(0.52 + Math.random() * 0.25),
        y2: 0.52 + Math.random() * 0.25
      });

      for (let i = 0; i < rectCount; i++) {
        const w = 0.25 + Math.random() * 0.45;
        const h = 0.22 + Math.random() * 0.34;
        const cx = Math.random() < 0.4 ? 0 : 0.3 + Math.random() * 0.42;
        const cy = (Math.random() - 0.5) * 1.15;
        rects.push({ x1: cx - w, x2: cx + w, y1: cy - h, y2: cy + h });
      }

      const wantCourtyard = Math.random() < 0.6;
      const holeW = wantCourtyard ? 0.22 + Math.random() * 0.12 : 0;
      const holeH = wantCourtyard ? 0.22 + Math.random() * 0.12 : 0;

      const names = ['Benteng Baja', 'Kastil Vektor', 'Stasiun Orbit', 'Menara Kembar', 'Kubu Prisma', 'Pesawat Induk'];
      const icons = ['🏰', '🚀', '🏛️', '🔷', '⚡', '🛰️'];

      return {
        name: pickRandom(names),
        icon: pickRandom(icons),
        mask: function (nx, ny) {
          if (Math.abs(nx) > 0.98 || Math.abs(ny) > 0.98) return false;
          const ax = Math.abs(nx);
          let inside = false;
          for (let i = 0; i < rects.length; i++) {
            const rc = rects[i];
            if (ax >= Math.max(0, rc.x1) && ax <= rc.x2 && ny >= rc.y1 && ny <= rc.y2) {
              inside = true;
              break;
            }
          }
          if (!inside) return false;
          if (holeW > 0 && ax < holeW && Math.abs(ny) < holeH) return false;
          return true;
        }
      };
    }

    if (family === 3) {
      // KELUARGA 3: KRISTAL & SUPERELIPS (Berlian, Segi-N, Perisai, Kurva Astroid)
      const exp = pickRandom([0.78, 1.0, 1.35, 2.0, 3.2, 5.0]);
      const angle = pickRandom([0, Math.PI / 4, Math.PI / 6, Math.PI / 8]);
      const scaleX = 0.84 + Math.random() * 0.16;
      const scaleY = 0.84 + Math.random() * 0.16;
      const wantHole = Math.random() < 0.65;
      const holeScale = wantHole ? 0.28 + Math.random() * 0.1 : 0;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const names = ['Berlian Vektor', 'Kristal Kuantum', 'Permata Langit', 'Oktagon Siber', 'Segi Prisma'];
      const icons = ['💎', '🔮', '✨', '💠', '🧭'];

      return {
        name: pickRandom(names),
        icon: pickRandom(icons),
        mask: function (nx, ny) {
          const rx = (nx * cosA - ny * sinA) / scaleX;
          const ry = (nx * sinA + ny * cosA) / scaleY;
          const val = Math.pow(Math.abs(rx), exp) + Math.pow(Math.abs(ry), exp);
          if (val > 1) return false;
          if (holeScale > 0) {
            const hVal = Math.pow(Math.abs(rx / holeScale), exp) + Math.pow(Math.abs(ry / holeScale), exp);
            if (hVal < 1) return false;
          }
          return true;
        }
      };
    }

    // KELUARGA 4: ORBIT KEMBAR, HATI & CINCIN EKSENTRIS
    const sub = Math.floor(Math.random() * 3);
    if (sub === 0) {
      // Cincin Kembar (Angka 8 / Infinity Vertikal atau Horizontal)
      const vertical = Math.random() < 0.5;
      const sep = 0.36 + Math.random() * 0.12;
      const rad = 0.54 + Math.random() * 0.08;
      const hole = 0.2 + Math.random() * 0.06;
      return {
        name: vertical ? 'Orbit Jam Pasir' : 'Orbit Infinity',
        icon: vertical ? '⏳' : '♾️',
        mask: function (nx, ny) {
          const d1 = vertical ? Math.hypot(nx, ny - sep) : Math.hypot(nx - sep, ny);
          const d2 = vertical ? Math.hypot(nx, ny + sep) : Math.hypot(nx + sep, ny);
          const inOuter = d1 <= rad || d2 <= rad;
          const inInner = d1 < hole || d2 < hole;
          return inOuter && !inInner;
        }
      };
    } else if (sub === 1) {
      // Hati Bervariasi (dengan atau tanpa lubang tengah)
      const wantHole = Math.random() < 0.45;
      const stretch = 1.2 + Math.random() * 0.14;
      return {
        name: 'Hati Nusantara',
        icon: '❤️',
        mask: function (nx, ny) {
          const x = nx * stretch;
          const y = -ny * stretch + 0.16;
          const a = x * x + y * y - 1;
          const inHeart = a * a * a - x * x * y * y * y <= 0.1;
          if (!inHeart) return false;
          if (wantHole && Math.hypot(nx, ny + 0.04) < 0.24) return false;
          return true;
        }
      };
    } else {
      // Cincin Planet Eksentris (Pulau bergeser)
      const hx = (Math.random() - 0.5) * 0.26;
      const hy = (Math.random() - 0.5) * 0.26;
      const outerR = 0.92 + Math.random() * 0.06;
      const innerR = 0.26 + Math.random() * 0.1;
      return {
        name: 'Cincin Gerhana',
        icon: '🌙',
        mask: function (nx, ny) {
          return Math.hypot(nx, ny) <= outerR && Math.hypot(nx - hx, ny - hy) >= innerR;
        }
      };
    }
  }

  // =========================================================
  // METRIK LAYAR & AUTO-FIT (ANTI-OVERSIZE)
  // =========================================================
  function computeMazeMetrics() {
    const topHeaderH = 24;
    const padX = 12;
    const padBot = 10;
    const availW = Math.max(120, width - padX * 2);
    const availH = Math.max(120, height - topHeaderH - padBot);

    cellSize = Math.max(10, Math.floor(Math.min(availW, availH) / gridSize));
    offsetX = Math.floor((width - cellSize * gridSize) / 2);
    offsetY = Math.floor(topHeaderH + (availH - cellSize * gridSize) / 2);
  }

  function resyncEntityCoords() {
    player.moving = false;
    player.targetR = player.r;
    player.targetC = player.c;
    player.x = cellCenterX(player.c);
    player.y = cellCenterY(player.r);

    anomalies.forEach(function (an) {
      an.moving = false;
      an.targetR = an.r;
      an.targetC = an.c;
      an.x = cellCenterX(an.c);
      an.y = cellCenterY(an.r);
    });
  }

  function cellCenterX(c) {
    return offsetX + c * cellSize + cellSize / 2;
  }

  function cellCenterY(r) {
    return offsetY + r * cellSize + cellSize / 2;
  }

  // =========================================================
  // GENERATOR LABIRIN PROSEDURAL TAK TERBATAS + VALIDASI LUAS
  // =========================================================
  function applyShapeMaskToGrid(shapeObj) {
    grid = [];
    for (let r = 0; r < gridSize; r++) {
      const row = [];
      for (let c = 0; c < gridSize; c++) {
        const nx = (c / (gridSize - 1)) * 2 - 1;
        const ny = (r / (gridSize - 1)) * 2 - 1;
        const active = shapeObj.mask(nx, ny);
        row.push({
          r: r,
          c: c,
          active: active,
          walls: { N: true, E: true, S: true, W: true },
          visited: false,
          pellet: active
        });
      }
      grid.push(row);
    }
    keepLargestConnectedComponent();
    return getAllActiveCells().length;
  }

  function detectCenterIslandSpace() {
    const mid = Math.floor(gridSize / 2);
    if (!grid[mid] || !grid[mid][mid] || grid[mid][mid].active) {
      return { hasIsland: false, islandClearCells: 0 };
    }
    // Hitung jarak sel terdekat yang aktif dari titik pusat
    let minCellDist = Infinity;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c].active) {
          const d = Math.hypot(r - mid, c - mid);
          if (d < minCellDist) minCellDist = d;
        }
      }
    }
    if (minCellDist >= 1.7) {
      return { hasIsland: true, islandClearCells: Math.min(2.6, minCellDist - 0.65) };
    }
    return { hasIsland: false, islandClearCells: 0 };
  }

  function generateMaze(targetLevel) {
    level = targetLevel;
    gridSize = Math.min(21, 13 + Math.floor((level - 1) / 2) * 2);
    computeMazeMetrics();

    const totalCells = gridSize * gridSize;
    const minNeededCells = Math.max(42, Math.floor(totalCells * 0.36));
    const maxNeededCells = Math.floor(totalCells * 0.88);

    // 1. Racik bentuk prosedural hingga mendapat proporsi yang pas & menarik
    let chosenShape = null;
    for (let attempt = 0; attempt < 14; attempt++) {
      const candidate = createProceduralShape();
      const activeCount = applyShapeMaskToGrid(candidate);
      if (activeCount >= minNeededCells && activeCount <= maxNeededCells) {
        chosenShape = candidate;
        break;
      }
    }

    // Fallback pengaman jika seluruh percobaan terlalu sempit/penuh
    if (!chosenShape) {
      chosenShape = {
        name: 'Cincin Kosmik',
        icon: '🌀',
        mask: function (nx, ny) {
          const d = Math.hypot(nx, ny);
          return d <= 0.95 && d >= 0.28;
        }
      };
      applyShapeMaskToGrid(chosenShape);
    }

    const islandInfo = detectCenterIslandSpace();
    currentShape = {
      name: chosenShape.name,
      icon: chosenShape.icon,
      hasIsland: islandInfo.hasIsland,
      islandClearCells: islandInfo.islandClearCells
    };

    // 2. Ukir lorong labirin (DFS + loop strategis)
    const allActive = getAllActiveCells();
    const seed = allActive[Math.floor(Math.random() * allActive.length)];
    carveMazeDFS(seed.r, seed.c);
    addMazeLoops(0.17);

    // 3. Tentukan Start & Exit terjauh
    startCell = pickStartCell(allActive);
    const distMap = computeBFSDistances(startCell.r, startCell.c);

    let farthest = startCell;
    let maxDist = -1;
    allActive.forEach(function (cell) {
      const d = distMap[cell.r + ',' + cell.c];
      if (typeof d === 'number' && d > maxDist) {
        maxDist = d;
        farthest = cell;
      }
    });
    exitCell = { r: farthest.r, c: farthest.c };

    grid[startCell.r][startCell.c].pellet = false;
    grid[exitCell.r][exitCell.c].pellet = false;

    // 4. Spawn HANYA 1 Anomali (jarak aman minimal 55% dari titik Start)
    const spawnCandidates = allActive.filter(function (cell) {
      const d = distMap[cell.r + ',' + cell.c] || 0;
      const notExit = !(cell.r === exitCell.r && cell.c === exitCell.c);
      return d >= Math.max(5, Math.floor(maxDist * 0.55)) && notExit;
    });

    let picked = exitCell;
    if (spawnCandidates.length > 0) {
      picked = spawnCandidates[Math.floor(Math.random() * spawnCandidates.length)];
    }

    anomalySpawns = [
      {
        id: 1,
        r: picked.r,
        c: picked.c,
        hunter: true,
        color: '#ef4444'
      }
    ];

    resetEntitiesToStart(false);
    app.updateHUD({ level: level, score: score });
    setupToolbar();
    app.toast(currentShape.icon + ' Lv.' + level + ': ' + currentShape.name + ' (1 Anomali)');
  }

  function keepLargestConnectedComponent() {
    const seen = new Set();
    let bestComp = [];

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const key = r + ',' + c;
        if (!grid[r][c].active || seen.has(key)) continue;

        const comp = [];
        const queue = [[r, c]];
        seen.add(key);

        while (queue.length > 0) {
          const cur = queue.shift();
          comp.push(cur);
          DIR_KEYS.forEach(function (dk) {
            const nr = cur[0] + DIRS[dk].dr;
            const nc = cur[1] + DIRS[dk].dc;
            const nKey = nr + ',' + nc;
            if (
              nr >= 0 &&
              nr < gridSize &&
              nc >= 0 &&
              nc < gridSize &&
              grid[nr][nc].active &&
              !seen.has(nKey)
            ) {
              seen.add(nKey);
              queue.push([nr, nc]);
            }
          });
        }

        if (comp.length > bestComp.length) bestComp = comp;
      }
    }

    const keepSet = new Set(
      bestComp.map(function (pt) {
        return pt[0] + ',' + pt[1];
      })
    );

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (!keepSet.has(r + ',' + c)) {
          grid[r][c].active = false;
          grid[r][c].pellet = false;
        }
      }
    }
  }

  function getAllActiveCells() {
    const list = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c].active) list.push(grid[r][c]);
      }
    }
    return list;
  }

  function carveMazeDFS(startR, startC) {
    const stack = [[startR, startC]];
    grid[startR][startC].visited = true;

    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const r = top[0];
      const c = top[1];

      const neighbors = [];
      DIR_KEYS.forEach(function (dk) {
        const nr = r + DIRS[dk].dr;
        const nc = c + DIRS[dk].dc;
        if (
          nr >= 0 &&
          nr < gridSize &&
          nc >= 0 &&
          nc < gridSize &&
          grid[nr][nc].active &&
          !grid[nr][nc].visited
        ) {
          neighbors.push({ dir: dk, r: nr, c: nc });
        }
      });

      if (neighbors.length > 0) {
        const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
        grid[r][c].walls[pick.dir] = false;
        grid[pick.r][pick.c].walls[DIRS[pick.dir].opp] = false;
        grid[pick.r][pick.c].visited = true;
        stack.push([pick.r, pick.c]);
      } else {
        stack.pop();
      }
    }
  }

  function addMazeLoops(chance) {
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = grid[r][c];
        if (!cell.active) continue;

        let wallCount = 0;
        DIR_KEYS.forEach(function (dk) {
          if (cell.walls[dk]) wallCount++;
        });

        if (wallCount >= 3 && Math.random() < chance) {
          const closedNeighbors = [];
          DIR_KEYS.forEach(function (dk) {
            if (!cell.walls[dk]) return;
            const nr = r + DIRS[dk].dr;
            const nc = c + DIRS[dk].dc;
            if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && grid[nr][nc].active) {
              closedNeighbors.push({ dir: dk, r: nr, c: nc });
            }
          });
          if (closedNeighbors.length > 0) {
            const pick = closedNeighbors[Math.floor(Math.random() * closedNeighbors.length)];
            cell.walls[pick.dir] = false;
            grid[pick.r][pick.c].walls[DIRS[pick.dir].opp] = false;
          }
        }
      }
    }
  }

  function pickStartCell(activeCells) {
    let best = activeCells[0];
    const midC = (gridSize - 1) / 2;
    activeCells.forEach(function (cell) {
      if (
        cell.r < best.r ||
        (cell.r === best.r && Math.abs(cell.c - midC) < Math.abs(best.c - midC))
      ) {
        best = cell;
      }
    });
    return { r: best.r, c: best.c };
  }

  function computeBFSDistances(sr, sc) {
    const dist = {};
    const queue = [[sr, sc]];
    dist[sr + ',' + sc] = 0;

    while (queue.length > 0) {
      const cur = queue.shift();
      const r = cur[0];
      const c = cur[1];
      const d = dist[r + ',' + c];

      DIR_KEYS.forEach(function (dk) {
        if (grid[r][c].walls[dk]) return;
        const nr = r + DIRS[dk].dr;
        const nc = c + DIRS[dk].dc;
        const key = nr + ',' + nc;
        if (
          nr >= 0 &&
          nr < gridSize &&
          nc >= 0 &&
          nc < gridSize &&
          grid[nr][nc].active &&
          dist[key] === undefined
        ) {
          dist[key] = d + 1;
          queue.push([nr, nc]);
        }
      });
    }
    return dist;
  }

  // =========================================================
  // RESET POSISI & FITUR HAPUS ANOMALI (VIA SOAL SKD)
  // =========================================================
  function resetEntitiesToStart(keepPellets) {
    player.r = startCell.r;
    player.c = startCell.c;
    player.targetR = startCell.r;
    player.targetC = startCell.c;
    player.x = cellCenterX(startCell.c);
    player.y = cellCenterY(startCell.r);
    player.dir = null;
    player.nextDir = null;
    player.moving = false;
    player.speed = 5.0 + Math.min(1.5, (level - 1) * 0.14);

    visitedTrail = new Set([startCell.r + ',' + startCell.c]);

    if (!keepPellets) {
      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (grid[r][c].active) {
            grid[r][c].pellet = !(
              (r === startCell.r && c === startCell.c) ||
              (r === exitCell.r && c === exitCell.c)
            );
          }
        }
      }
    }

    anomalies = anomalySpawns.map(function (sp) {
      return {
        id: sp.id,
        r: sp.r,
        c: sp.c,
        targetR: sp.r,
        targetC: sp.c,
        x: cellCenterX(sp.c),
        y: cellCenterY(sp.r),
        dir: null,
        moving: false,
        hunter: sp.hunter,
        speed: 2.5 + Math.min(1.5, (level - 1) * 0.16),
        color: sp.color,
        phase: Math.random() * Math.PI * 2
      };
    });
  }

  function eliminateNearestAnomaly() {
    if (anomalies.length === 0) {
      app.toast('Anomali sudah musnah! Jalan aman menuju ★!');
      return false;
    }

    const target = anomalies[0];
    spawnParticles(target.x, target.y, target.color, 26);
    spawnParticles(target.x, target.y, '#fde047', 14);

    anomalies = [];
    anomalySpawns = [];

    score += 100 * level;
    app.updateHUD({ level: level, score: score });
    app.toast('💥 Anomali Dihapus! Jalan bebas menuju pintu keluar ★!');
    return true;
  }

  // =========================================================
  // LOGIKA PERGERAKAN PEMAIN & AI ANOMALI PEMBURU
  // =========================================================
  function canMove(r, c, dirKey) {
    if (!dirKey || !grid[r] || !grid[r][c]) return false;
    if (grid[r][c].walls[dirKey]) return false;
    const nr = r + DIRS[dirKey].dr;
    const nc = c + DIRS[dirKey].dc;
    return nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && grid[nr][nc].active;
  }

  function updatePlayer(dt) {
    if (!player.moving) {
      if (player.nextDir && canMove(player.r, player.c, player.nextDir)) {
        player.dir = player.nextDir;
      }
      if (player.dir && canMove(player.r, player.c, player.dir)) {
        player.targetR = player.r + DIRS[player.dir].dr;
        player.targetC = player.c + DIRS[player.dir].dc;
        player.moving = true;
      }
    }

    if (player.moving) {
      const tx = cellCenterX(player.targetC);
      const ty = cellCenterY(player.targetR);
      const step = player.speed * cellSize * dt;
      const dx = tx - player.x;
      const dy = ty - player.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= step) {
        player.x = tx;
        player.y = ty;
        player.r = player.targetR;
        player.c = player.targetC;
        player.moving = false;
        visitedTrail.add(player.r + ',' + player.c);

        if (grid[player.r][player.c].pellet) {
          grid[player.r][player.c].pellet = false;
          score += 10;
          app.updateHUD({ level: level, score: score });
        }

        if (player.r === exitCell.r && player.c === exitCell.c) {
          handleReachExit();
        }
      } else {
        player.x += (dx / dist) * step;
        player.y += (dy / dist) * step;
      }
    }
  }

  function findNextStepTowardsPlayer(fromR, fromC) {
    const distFromPlayer = computeBFSDistances(player.r, player.c);
    let bestDir = null;
    let bestDist = Infinity;

    DIR_KEYS.forEach(function (dk) {
      if (!canMove(fromR, fromC, dk)) return;
      const nr = fromR + DIRS[dk].dr;
      const nc = fromC + DIRS[dk].dc;
      const d = distFromPlayer[nr + ',' + nc];
      if (typeof d === 'number' && d < bestDist) {
        bestDist = d;
        bestDir = dk;
      }
    });
    return bestDir;
  }

  function updateAnomalies(dt) {
    const chaseChance = Math.min(0.8, 0.45 + level * 0.05);

    for (let i = 0; i < anomalies.length; i++) {
      const an = anomalies[i];

      if (!an.moving) {
        const validDirs = DIR_KEYS.filter(function (dk) {
          return canMove(an.r, an.c, dk);
        });
        if (validDirs.length === 0) continue;

        let chosenDir = null;
        if (an.hunter && Math.random() < chaseChance) {
          chosenDir = findNextStepTowardsPlayer(an.r, an.c);
        }

        if (!chosenDir) {
          const nonReverse = validDirs.filter(function (dk) {
            return !an.dir || dk !== DIRS[an.dir].opp;
          });
          const pool = nonReverse.length > 0 ? nonReverse : validDirs;
          chosenDir = pool[Math.floor(Math.random() * pool.length)];
        }

        an.dir = chosenDir;
        an.targetR = an.r + DIRS[chosenDir].dr;
        an.targetC = an.c + DIRS[chosenDir].dc;
        an.moving = true;
      }

      if (an.moving) {
        const tx = cellCenterX(an.targetC);
        const ty = cellCenterY(an.targetR);
        const step = an.speed * cellSize * dt;
        const dx = tx - an.x;
        const dy = ty - an.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= step) {
          an.x = tx;
          an.y = ty;
          an.r = an.targetR;
          an.c = an.targetC;
          an.moving = false;
        } else {
          an.x += (dx / dist) * step;
          an.y += (dy / dist) * step;
        }
      }

      const hitDist = Math.hypot(an.x - player.x, an.y - player.y);
      if (hitDist < cellSize * 0.56) {
        handleCaughtByAnomaly();
        return;
      }
    }
  }

  // =========================================================
  // EVENT: TERTANGKAP ANOMALI (TANPA SOAL) & KELUAR LABIRIN
  // =========================================================
  function handleCaughtByAnomaly() {
    if (isBusyEvent || isDestroyed) return;
    isBusyEvent = true;

    spawnParticles(player.x, player.y, '#ef4444', 22);
    app.toast('👾 Tertangkap Anomali! Ulang dari titik awal...');

    setTimeout(function () {
      if (isDestroyed) return;
      resetEntitiesToStart(true);
      isBusyEvent = false;
    }, 450);
  }

  async function handleReachExit() {
    if (isBusyEvent || isDestroyed) return;
    isBusyEvent = true;

    score += 250 * level;
    app.updateHUD({ level: level, score: score });
    spawnParticles(player.x, player.y, '#22c55e', 28);

    const ok = await app.askQuiz({
      reason: '🏆 KELUAR LABIRIN! Jawab Soal untuk Naik ke Level ' + (level + 1),
      level: level + 1
    });

    if (isDestroyed) return;

    if (ok) {
      app.cycleTheme(false);
      generateMaze(level + 1);
    } else {
      app.toast('Jawaban kurang tepat! Ulangi labirin level ini.');
      resetEntitiesToStart(true);
    }

    isBusyEvent = false;
  }

  // =========================================================
  // PARTIKEL & RENDER VISUAL LABIRIN
  // =========================================================
  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 125;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: Math.random() * 2.8 + 1.2,
        life: 0.45,
        maxLife: 0.45,
        color: color
      });
    }
  }

  function draw() {
    const pal = app.getThemePalette();

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, pal.bg);
    bgGrad.addColorStop(1, pal.bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = pal.accent;
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      currentShape.icon + ' ' + currentShape.name + '  •  👾 Anomali: ' + anomalies.length,
      width / 2,
      15
    );

    // 1. Lantai sel aktif & titik energi
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = grid[r][c];
        if (!cell.active) continue;

        const x = offsetX + c * cellSize;
        const y = offsetY + r * cellSize;

        ctx.fillStyle = visitedTrail.has(r + ',' + c)
          ? 'rgba(56, 189, 248, 0.14)'
          : 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(x, y, cellSize, cellSize);

        if (cell.pellet) {
          ctx.fillStyle = pal.warning;
          ctx.beginPath();
          ctx.arc(x + cellSize / 2, y + cellSize / 2, Math.max(1.8, cellSize * 0.12), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 2. Dekorasi Pulau Tengah Pintar (hanya muncul bila pusat benar-benar kosong)
    if (currentShape.hasIsland && currentShape.islandClearCells > 0) {
      const cx = offsetX + (gridSize * cellSize) / 2;
      const cy = offsetY + (gridSize * cellSize) / 2;
      const islandR = Math.max(14, cellSize * currentShape.islandClearCells);

      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.arc(cx, cy, islandR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.font = Math.max(15, Math.floor(islandR * 1.1)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(currentShape.icon, cx, cy + 2);
      ctx.restore();
    }

    // 3. Penanda Start & Exit Portal
    ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.fillRect(
      offsetX + startCell.c * cellSize + 2,
      offsetY + startCell.r * cellSize + 2,
      cellSize - 4,
      cellSize - 4
    );

    const ex = cellCenterX(exitCell.c);
    const ey = cellCenterY(exitCell.r);
    const pulse = 0.8 + Math.sin(pulseTime * 6) * 0.2;
    ctx.save();
    ctx.shadowColor = pal.success;
    ctx.shadowBlur = 10;
    ctx.fillStyle = pal.success;
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(4, cellSize * 0.34 * pulse), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#030712';
    ctx.font = '800 ' + Math.max(8, Math.floor(cellSize * 0.42)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', ex, ey + 0.5);
    ctx.restore();

    // 4. Dinding Labirin
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = Math.max(1.8, cellSize * 0.12);
    ctx.lineCap = 'round';
    ctx.shadowColor = pal.accent;
    ctx.shadowBlur = 4;

    ctx.beginPath();
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = grid[r][c];
        if (!cell.active) continue;

        const x = offsetX + c * cellSize;
        const y = offsetY + r * cellSize;

        if (cell.walls.N) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + cellSize, y);
        }
        if (cell.walls.S) {
          ctx.moveTo(x, y + cellSize);
          ctx.lineTo(x + cellSize, y + cellSize);
        }
        if (cell.walls.W) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + cellSize);
        }
        if (cell.walls.E) {
          ctx.moveTo(x + cellSize, y);
          ctx.lineTo(x + cellSize, y + cellSize);
        }
      }
    }
    ctx.stroke();
    ctx.restore();

    // 5. Anomali Pemburu
    anomalies.forEach(function (an) {
      const rAn = Math.max(4.5, cellSize * 0.34);
      const jitterX = Math.sin(pulseTime * 18 + an.phase) * 1.1;
      const jitterY = Math.cos(pulseTime * 15 + an.phase) * 1.1;

      ctx.save();
      ctx.shadowColor = an.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = an.color;
      ctx.beginPath();
      ctx.arc(an.x + jitterX, an.y + jitterY, rAn, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(an.x + jitterX - rAn * 0.3, an.y + jitterY - 1, rAn * 0.24, 0, Math.PI * 2);
      ctx.arc(an.x + jitterX + rAn * 0.3, an.y + jitterY - 1, rAn * 0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(an.x + jitterX - rAn * 0.3, an.y + jitterY - 1, rAn * 0.11, 0, Math.PI * 2);
      ctx.arc(an.x + jitterX + rAn * 0.3, an.y + jitterY - 1, rAn * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 6. Pemain (Pac-Man)
    const rPl = Math.max(4.8, cellSize * 0.36);
    const mouth = 0.22 + Math.abs(Math.sin(pulseTime * 12)) * 0.28;
    let baseAng = 0;
    if (player.dir === 'E') baseAng = 0;
    else if (player.dir === 'S') baseAng = Math.PI / 2;
    else if (player.dir === 'W') baseAng = Math.PI;
    else if (player.dir === 'N') baseAng = -Math.PI / 2;

    ctx.save();
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.arc(player.x, player.y, rPl, baseAng + mouth, baseAng + Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 7. Partikel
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

  function update(dt) {
    pulseTime += dt;
    updatePlayer(dt);
    updateAnomalies(dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
  }

  function loop(now) {
    if (isDestroyed) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.04, (now - lastTime) / 1000);
    lastTime = now;

    if (!isPaused && !isBusyEvent) {
      update(dt);
    }
    draw();
  }

  // =========================================================
  // INPUT KEYBOARD, SWIPE CANVAS, & D-PAD LAYAR SENTUH
  // =========================================================
  function queueDirection(dirKey) {
    player.nextDir = dirKey;
    if (!player.moving && canMove(player.r, player.c, dirKey)) {
      player.dir = dirKey;
    }
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      queueDirection('N');
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      queueDirection('S');
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      queueDirection('W');
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      queueDirection('E');
    }
  }

  function onPointerDown(e) {
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    swipeStart = { x: cx, y: cy };
  }

  function onPointerMove(e) {
    if (!swipeStart) return;
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = cx - swipeStart.x;
    const dy = cy - swipeStart.y;
    if (Math.hypot(dx, dy) > 18) {
      if (Math.abs(dx) > Math.abs(dy)) {
        queueDirection(dx > 0 ? 'E' : 'W');
      } else {
        queueDirection(dy > 0 ? 'S' : 'N');
      }
      swipeStart = { x: cx, y: cy };
    }
  }

  function onPointerUp() {
    swipeStart = null;
  }

  function setupTouchControls() {
    const dpad = document.createElement('div');
    dpad.className = 'dpad-grid';

    const makeBtn = function (label, dirKey) {
      const btn = document.createElement('button');
      btn.className = 'ctrl-btn';
      btn.textContent = label;
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        queueDirection(dirKey);
        btn.classList.add('pressed');
      });
      btn.addEventListener('pointerup', function () {
        btn.classList.remove('pressed');
      });
      btn.addEventListener('pointerleave', function () {
        btn.classList.remove('pressed');
      });
      return btn;
    };

    dpad.appendChild(document.createElement('div'));
    dpad.appendChild(makeBtn('▲', 'N'));
    dpad.appendChild(document.createElement('div'));
    dpad.appendChild(makeBtn('◀', 'W'));
    dpad.appendChild(makeBtn('▼', 'S'));
    dpad.appendChild(makeBtn('▶', 'E'));

    app.setTouchControls(dpad);
  }

  function setupToolbar() {
    app.setToolbar([
      {
        label: '💥 Hapus Anomali (Soal)',
        className: 'ai-req',
        onClick: async function () {
          if (anomalies.length === 0) {
            app.toast('Anomali sudah musnah di level ini!');
            return;
          }
          const ok = await app.askQuiz({
            reason: '💥 MUSNAHKAN ANOMALI DI LEVEL INI (+100 Skor)',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            eliminateNearestAnomaly();
          } else {
            app.toast('Jawaban belum tepat! Anomali masih mengejarmu.');
          }
        }
      },
      {
        label: '🎨 Tema & Bentuk (Soal)',
        className: 'primary-tool',
        onClick: async function () {
          const ok = await app.askQuiz({
            reason: '🎨 AUTO-GENERATE TEMA & SILUET LABIRIN BARU',
            level: level
          });
          if (isDestroyed) return;
          if (ok) {
            app.cycleTheme(true);
            generateMaze(level);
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
            reason: '⏭ NAIK KE LEVEL ' + (level + 1) + ' (BENTUK LABIRIN BARU)',
            level: level + 1
          });
          if (isDestroyed) return;
          if (ok) {
            app.cycleTheme(false);
            generateMaze(level + 1);
          } else {
            app.toast('Jawab benar dulu untuk naik level!');
          }
        }
      }
    ]);
  }

  // =========================================================
  // ONRESIZE & LIFECYCLE
  // =========================================================
  function onResize(setup) {
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;
    computeMazeMetrics();
    resyncEntityCoords();
  }

  function start() {
    const setup = app.useCanvasMode();
    canvas = setup.canvas;
    ctx = setup.ctx;
    width = setup.width;
    height = setup.height;

    score = 0;
    setupTouchControls();
    const startLv = typeof app.getSavedLevel === 'function' ? app.getSavedLevel() : 1;
    generateMaze(startLv);

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    lastTime = performance.now();
    isPaused = false;
    isDestroyed = false;
    isBusyEvent = false;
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
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('pointerup', onPointerUp);
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
    }
  }

  return { start: start, pause: pause, resume: resume, destroy: destroy, onResize: onResize };
};
