/* ESTACIÓN 3: SERPIENTE DE PAQUETES (SNAKE 192.168) */
window.SnakeGame = (() => {
  'use strict';

  const COLS = 24, ROWS = 24;
  let canvas, ctx, cell;
  let active = false;
  let mode = 'normal'; // normal | overclock
  let S = null;
  let acc = 0;

  function init() {
    canvas = document.getElementById('snkCanvas');
    ctx = canvas.getContext('2d');
    cell = canvas.width / COLS;

    document.querySelectorAll('[data-snk-mode]').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('[data-snk-mode]').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        mode = b.dataset.snkMode;
        ArcadeAudio.sfx.click();
      });
    });

    document.getElementById('snkBtnStart').addEventListener('click', startNew);
    document.getElementById('snkBtnRestart').addEventListener('click', startNew);
    document.getElementById('snkBtnSave').addEventListener('click', saveScore);

    window.addEventListener('keydown', e => {
      if (!active || !S || !S.running) return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      const map = {
        ArrowUp: [0, -1], KeyW: [0, -1],
        ArrowDown: [0, 1], KeyS: [0, 1],
        ArrowLeft: [-1, 0], KeyA: [-1, 0],
        ArrowRight: [1, 0], KeyD: [1, 0],
      };
      const nd = map[e.code];
      if (nd) {
        e.preventDefault();
        setDir(nd[0], nd[1]);
      }
    });

    const bindD = (id, dx, dy) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => setDir(dx, dy));
    };
    bindD('snkUp', 0, -1);
    bindD('snkDown', 0, 1);
    bindD('snkLeft', -1, 0);
    bindD('snkRight', 1, 0);

    // Swipe on canvas
    let tx = 0, ty = 0;
    canvas.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    canvas.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - tx;
      const dy = e.changedTouches[0].clientY - ty;
      if (Math.hypot(dx, dy) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
      else setDir(0, dy > 0 ? 1 : -1);
    }, { passive: true });

    let last = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (active) {
        if (S && S.running) {
          acc += dt;
          const step = S.stepTime;
          while (acc >= step) {
            acc -= step;
            stepSnake();
          }
        }
        draw();
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function setDir(dx, dy) {
    if (!S || !S.running) return;
    if (S.dir.x === -dx && S.dir.y === -dy) return;
    S.nextDir = { x: dx, y: dy };
  }

  function freeCell(obstacles, body) {
    for (let tries = 0; tries < 200; tries++) {
      const x = Math.floor(Math.random() * COLS);
      const y = Math.floor(Math.random() * ROWS);
      const busy = body.some(p => p.x === x && p.y === y) || obstacles.some(p => p.x === x && p.y === y);
      if (!busy) return { x, y };
    }
    return { x: 2, y: 2 };
  }

  function startNew() {
    ArcadeAudio.ensure();
    document.getElementById('snkOvStart').classList.add('hidden');
    document.getElementById('snkOvOver').classList.add('hidden');

    const body = [{ x: 12, y: 12 }, { x: 11, y: 12 }, { x: 10, y: 12 }];
    const obstacles = [];
    if (mode === 'overclock') {
      for (let i = 0; i < 8; i++) obstacles.push(freeCell(obstacles, body));
    }
    S = {
      running: true,
      score: 0,
      body,
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      obstacles,
      food: freeCell(obstacles, body),
      bonus: null,
      bonusTicks: 0,
      stepTime: mode === 'overclock' ? 0.088 : 0.12,
    };
    acc = 0;
    updateHud();
  }

  function stepSnake() {
    S.dir = S.nextDir;
    const head = S.body[0];
    let nx = head.x + S.dir.x;
    let ny = head.y + S.dir.y;

    if (mode === 'normal') {
      nx = (nx + COLS) % COLS;
      ny = (ny + ROWS) % ROWS;
    } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
      return gameOver();
    }

    if (S.body.some(p => p.x === nx && p.y === ny) || S.obstacles.some(p => p.x === nx && p.y === ny)) {
      return gameOver();
    }

    S.body.unshift({ x: nx, y: ny });

    let grew = false;
    if (nx === S.food.x && ny === S.food.y) {
      S.score += mode === 'overclock' ? 20 : 10;
      grew = true;
      ArcadeAudio.sfx.eat();
      S.food = freeCell(S.obstacles, S.body);
      S.stepTime = Math.max(0.058, S.stepTime * 0.985);
      if (!S.bonus && Math.random() < 0.25) {
        S.bonus = freeCell(S.obstacles, S.body);
        S.bonusTicks = 45;
      }
    } else if (S.bonus && nx === S.bonus.x && ny === S.bonus.y) {
      S.score += 50;
      grew = true;
      ArcadeAudio.sfx.power();
      S.bonus = null;
    }

    if (!grew) S.body.pop();
    if (S.bonus) {
      S.bonusTicks--;
      if (S.bonusTicks <= 0) S.bonus = null;
    }

    if (S.score >= 250) ArcadeApp.unlockBadge('snake_250', 'Serpiente Gigabit');
    updateHud();
  }

  function gameOver() {
    S.running = false;
    ArcadeAudio.sfx.hurt();
    document.getElementById('snkOverStats').innerHTML =
      `Has enrutado <strong>${S.score} puntos</strong> con una cola de <strong>${S.body.length} paquetes</strong> (${mode === 'overclock' ? 'Overclock' : 'Normal'}).`;
    const btn = document.getElementById('snkBtnSave');
    btn.disabled = false;
    btn.textContent = 'Guardar en Hall of Fame';
    document.getElementById('snkOvOver').classList.remove('hidden');
  }

  async function saveScore() {
    const btn = document.getElementById('snkBtnSave');
    btn.disabled = true; btn.textContent = 'Guardando…';
    const ok = await ArcadeApp.submitScore('snake', S.score, mode === 'overclock' ? 'Overclock' : 'Normal');
    btn.textContent = ok ? '✓ ¡Guardado!' : 'Error';
  }

  function updateHud() {
    document.getElementById('snkScore').textContent = S ? S.score : 0;
    document.getElementById('snkLen').textContent = S ? S.body.length : 3;
    document.getElementById('snkModeLbl').textContent = mode === 'overclock' ? 'OVERCLOCK' : 'PORTALES';
  }

  function draw() {
    ctx.fillStyle = '#050812';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    for (let i = 0; i <= COLS; i++) {
      ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, canvas.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(canvas.width, i * cell); ctx.stroke();
    }

    if (!S) return;

    // Obstacles (Sectores pendientes)
    for (const o of S.obstacles) {
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(o.x * cell + 3, o.y * cell + 3, cell - 6, cell - 6);
    }

    // Food
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc((S.food.x + 0.5) * cell, (S.food.y + 0.5) * cell, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Bonus AOVE
    if (S.bonus) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc((S.bonus.x + 0.5) * cell, (S.bonus.y + 0.5) * cell, cell * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snake body
    S.body.forEach((seg, idx) => {
      const ratio = 1 - idx / (S.body.length + 4);
      ctx.fillStyle = idx === 0 ? '#fb923c' : `rgba(52, 211, 153, ${0.35 + ratio * 0.65})`;
      ctx.beginPath();
      ctx.roundRect(seg.x * cell + 2, seg.y * cell + 2, cell - 4, cell - 4, 5);
      ctx.fill();
    });
  }

  return {
    init,
    setActive: v => { active = v; },
  };
})();
