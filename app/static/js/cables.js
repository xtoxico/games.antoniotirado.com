/* ESTACIÓN 2: LABERINTO DEL CABLEADO — Puzzle NetWalk (Fibra Homelab) */
window.CablesGame = (() => {
  'use strict';

  // Bits de dirección: 1=Arriba(N), 2=Derecha(E), 4=Abajo(S), 8=Izquierda(W)
  const DIRS = [
    { bit: 1, opp: 4, dx: 0, dy: -1 },
    { bit: 2, opp: 8, dx: 1, dy: 0 },
    { bit: 4, opp: 1, dx: 0, dy: 1 },
    { bit: 8, opp: 2, dx: -1, dy: 0 },
  ];

  const ENDPOINT_LABELS = ['NAS', 'STR', 'UBU', 'IOM', 'XBX', 'DCK', 'CLD', 'PC', 'TV', 'HA'];

  let size = 5;
  let dailyMode = false;
  let grid = [];
  let srcX = 2, srcY = 2;
  let moves = 0;
  let startTime = 0;
  let timerId = null;
  let solved = false;
  let rngState = 1;

  function seededRand() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  }

  function rotCW(mask) {
    return ((mask << 1) & 15) | (mask >> 3);
  }

  function generatePuzzle(n, isDaily = false) {
    size = n;
    dailyMode = isDaily;
    if (isDaily) {
      const d = new Date();
      rngState = (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) ^ 0x5A17;
    } else {
      rngState = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    }

    // Generar árbol de expansión aleatorio (garantiza 100% solución sin bucles)
    grid = Array.from({ length: n }, () => Array.from({ length: n }, () => ({
      mask: 0,
      rot: 0,
      powered: false,
      isSource: false,
      isLeaf: false,
      label: '',
    })));

    srcX = Math.floor(n / 2);
    srcY = Math.floor(n / 2);
    grid[srcY][srcX].isSource = true;

    const visited = new Set([`${srcX},${srcY}`]);
    const frontier = [[srcX, srcY]];

    while (frontier.length > 0) {
      const idx = Math.floor(seededRand() * frontier.length);
      const [cx, cy] = frontier[idx];
      const cands = [];
      for (const d of DIRS) {
        const nx = cx + d.dx, ny = cy + d.dy;
        if (nx >= 0 && nx < n && ny >= 0 && ny < n && !visited.has(`${nx},${ny}`)) {
          cands.push({ nx, ny, d });
        }
      }
      if (!cands.length) {
        frontier.splice(idx, 1);
        continue;
      }
      const pick = cands[Math.floor(seededRand() * cands.length)];
      grid[cy][cx].mask |= pick.d.bit;
      grid[pick.ny][pick.nx].mask |= pick.d.opp;
      visited.add(`${pick.nx},${pick.ny}`);
      frontier.push([pick.nx, pick.ny]);
    }

    // Marcar nodos terminales (hojas) y desordenar rotaciones
    let labelIdx = 0;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const cell = grid[y][x];
        const deg = [1, 2, 4, 8].filter(b => cell.mask & b).length;
        if (!cell.isSource && deg === 1) {
          cell.isLeaf = true;
          cell.label = ENDPOINT_LABELS[labelIdx++ % ENDPOINT_LABELS.length];
        }
        // Rotar aleatoriamente 0..3 veces (si no es cruz de 4)
        if (deg < 4) {
          const turns = 1 + Math.floor(seededRand() * 3);
          for (let t = 0; t < turns; t++) cell.mask = rotCW(cell.mask);
        }
      }
    }

    moves = 0;
    solved = false;
    startTime = Date.now();
    clearInterval(timerId);
    timerId = setInterval(updateClock, 500);
    document.getElementById('cabWinBar').classList.remove('show');
    recalcPower();
    renderBoard();
    updateStats();
  }

  function recalcPower() {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        grid[y][x].powered = false;

    const q = [[srcX, srcY]];
    grid[srcY][srcX].powered = true;
    let poweredCount = 1;

    while (q.length) {
      const [cx, cy] = q.shift();
      const m = grid[cy][cx].mask;
      for (const d of DIRS) {
        if (!(m & d.bit)) continue;
        const nx = cx + d.dx, ny = cy + d.dy;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
        if (grid[ny][nx].powered) continue;
        if (grid[ny][nx].mask & d.opp) {
          grid[ny][nx].powered = true;
          poweredCount++;
          q.push([nx, ny]);
        }
      }
    }

    return poweredCount === size * size;
  }

  function tileSvg(cell) {
    const stroke = solved ? '#34d399' : (cell.powered ? '#38bdf8' : '#475569');
    const glow = cell.powered ? (solved ? '#34d399' : '#38bdf8') : 'none';
    const m = cell.mask;
    let lines = '';
    if (m & 1) lines += `<line x1="50" y1="50" x2="50" y2="0" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>`;
    if (m & 2) lines += `<line x1="50" y1="50" x2="100" y2="50" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>`;
    if (m & 4) lines += `<line x1="50" y1="50" x2="50" y2="100" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>`;
    if (m & 8) lines += `<line x1="50" y1="50" x2="0" y2="50" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>`;

    let center = `<circle cx="50" cy="50" r="9" fill="${stroke}"/>`;
    if (cell.isSource) {
      center = `<rect x="22" y="22" width="56" height="56" rx="12" fill="#ea580c" stroke="#fed7aa" stroke-width="4"/>
                <text x="50" y="56" text-anchor="middle" fill="#fff" font-family="monospace" font-weight="bold" font-size="18">GW</text>`;
    } else if (cell.isLeaf) {
      const fill = cell.powered ? '#0f293a' : '#111827';
      const bd = solved ? '#34d399' : (cell.powered ? '#38bdf8' : '#64748b');
      center = `<rect x="24" y="24" width="52" height="52" rx="10" fill="${fill}" stroke="${bd}" stroke-width="4"/>
                <text x="50" y="56" text-anchor="middle" fill="${bd}" font-family="monospace" font-weight="bold" font-size="16">${cell.label}</text>`;
    }

    return `<svg viewBox="0 0 100 100" style="${glow !== 'none' ? `filter:drop-shadow(0 0 4px ${glow}88)` : ''}">${lines}${center}</svg>`;
  }

  function renderBoard() {
    const el = document.getElementById('cabGrid');
    el.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    el.innerHTML = '';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cell = grid[y][x];
        const btn = document.createElement('button');
        btn.className = 'net-tile' +
          (cell.powered ? ' powered' : '') +
          (cell.isSource ? ' source' : '') +
          (solved ? ' solved-anim' : '');
        btn.innerHTML = tileSvg(cell);
        btn.addEventListener('click', () => onTileClick(x, y));
        el.appendChild(btn);
      }
    }
  }

  function onTileClick(x, y) {
    if (solved) return;
    ArcadeAudio.ensure();
    grid[y][x].mask = rotCW(grid[y][x].mask);
    moves++;
    ArcadeAudio.sfx.rotate();
    const allPowered = recalcPower();
    if (allPowered) {
      solved = true;
      clearInterval(timerId);
      const secs = Math.max(1, Math.round((Date.now() - startTime) / 1000));
      const basePts = size === 9 ? 3200 : size === 7 ? 2000 : 1200;
      const score = Math.max(250, Math.round(basePts - secs * 6 - moves * 4));
      ArcadeAudio.sfx.wave();
      ArcadeApp.unlockBadge('cables_ok', 'Ingeniero de Fibra');
      if (size >= 7) ArcadeApp.unlockBadge('cables_pro', 'Arquitecto de Red 7x7');
      document.getElementById('cabWinMsg').textContent =
        `¡RED 100% CONECTADA! ${size}×${size} en ${secs}s y ${moves} giros → ${score} pts`;
      const btnSave = document.getElementById('cabBtnSave');
      btnSave.disabled = false;
      btnSave.textContent = 'Guardar Puntuación';
      btnSave.onclick = async () => {
        btnSave.disabled = true;
        btnSave.textContent = 'Guardando…';
        const ok = await ArcadeApp.submitScore('cables', score, `${size}x${size}${dailyMode ? ' Diario' : ''} · ${secs}s`);
        btnSave.textContent = ok ? '✓ Guardado!' : 'Error';
      };
      document.getElementById('cabWinBar').classList.add('show');
    }
    renderBoard();
    updateStats();
  }

  function updateClock() {
    if (solved) return;
    const secs = Math.max(0, Math.round((Date.now() - startTime) / 1000));
    document.getElementById('cabTime').textContent = secs + 's';
  }

  function updateStats() {
    let p = 0;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        if (grid[y][x].powered) p++;
    document.getElementById('cabMoves').textContent = moves;
    document.getElementById('cabPct').textContent = Math.round((p / (size * size)) * 100) + '%';
    updateClock();
  }

  function init() {
    document.querySelectorAll('[data-cab-size]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-cab-size]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const sz = Number(btn.dataset.cabSize);
        const daily = btn.dataset.cabDaily === '1';
        generatePuzzle(sz, daily);
      });
    });
    document.getElementById('cabBtnNew').addEventListener('click', () => generatePuzzle(size, false));
    generatePuzzle(5, false);
  }

  return { init, setActive: () => {} };
})();
