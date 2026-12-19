/* ESTACIÓN 1: DEFENSOR DEL ARMARIO 2.0 — Shoot 'em up Pixel-Art + Roguelite Shop */
window.DefensorGame = (() => {
  'use strict';

  // Matrices pixel-art (cada carácter = píxel de 3x3)
  const SPRITES = {
    ship: [
      '.....1.....',
      '....121....',
      '....121....',
      '...11211...',
      '..1122211..',
      '.111121111.',
      '11.11111.11',
      '1..1...1..1',
    ],
    uncA: [
      '..111111..',
      '.11111111.',
      '1122112211',
      '1111111111',
      '11.1111.11',
      '.1.1..1.1.',
    ],
    uncB: [
      '..111111..',
      '.11111111.',
      '1122112211',
      '1111111111',
      '.11.11.11.',
      '1..1..1..1',
    ],
    phishA: [
      '...1111...',
      '.11111111.',
      '1121111211',
      '1111111111',
      '..11..11..',
      '.1......1.',
    ],
    phishB: [
      '...1111...',
      '.11111111.',
      '1121111211',
      '1111111111',
      '.1..11..1.',
      '..1....1..',
    ],
    crcA: [
      '.1......1.',
      '..111111..',
      '.11211211.',
      '1111111111',
      '1.111111.1',
      '..1....1..',
    ],
    crcB: [
      '..1....1..',
      '..111111..',
      '.11211211.',
      '1111111111',
      '.11111111.',
      '.1......1.',
    ],
    surgeA: [
      '....11....',
      '...1221...',
      '..112211..',
      '...1111...',
      '..11..11..',
      '...1..1...',
    ],
    boss: [
      '....111111111111....',
      '..1111122222211111..',
      '.111122222222221111.',
      '11122111222211122111',
      '11111111111111111111',
      '11.11111222211111.11',
      '1..11..111111..11..1',
      '....1..1....1..1....',
    ],
  };

  function drawSprite(ctx, map, cx, cy, scale, c1, c2 = '#ffffff') {
    const h = map.length, w = map[0].length;
    const ox = Math.round(cx - (w * scale) / 2);
    const oy = Math.round(cy - (h * scale) / 2);
    for (let y = 0; y < h; y++) {
      const row = map[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        ctx.fillStyle = ch === '1' ? c1 : c2;
        ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
      }
    }
  }

  let canvas, ctx, W, H;
  let G = null;
  let active = false;
  let selectedShip = 'TACHYON-01';
  let autofire = true;
  let pointerX = null;
  const keys = { left: false, right: false, fire: false };
  const stars = [];

  const SHIP_COLORS = {
    'TACHYON-01': ['#fb923c', '#fde68a'],
    'KIRKWOOD':   ['#38bdf8', '#e0f2fe'],
    'GUARDIAN':   ['#34d399', '#d1fae5'],
  };

  function init() {
    canvas = document.getElementById('defCanvas');
    ctx = canvas.getContext('2d');
    W = canvas.width;
    H = canvas.height;
    for (let i = 0; i < 95; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 2 + 0.6, v: Math.random() * 48 + 18 });
    }

    document.getElementById('defShipPicker').addEventListener('click', e => {
      const card = e.target.closest('.ship-card');
      if (!card) return;
      document.querySelectorAll('#defShipPicker .ship-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedShip = card.dataset.ship;
      ArcadeAudio.sfx.click();
    });

    document.getElementById('defBtnStart').addEventListener('click', startNew);
    document.getElementById('defBtnRestart').addEventListener('click', startNew);
    document.getElementById('defBtnSave').addEventListener('click', saveCurrentScore);
    document.getElementById('defBtnNextWave').addEventListener('click', closeShopAndNextWave);
    document.getElementById('defBtnPause').addEventListener('click', togglePause);
    document.getElementById('defBtnEmp').addEventListener('click', triggerEmp);

    const btnAuto = document.getElementById('defBtnAuto');
    btnAuto.addEventListener('click', () => {
      autofire = !autofire;
      btnAuto.textContent = autofire ? '⚡ Autofire ON' : '⚡ Autofire OFF';
      btnAuto.classList.toggle('active', autofire);
    });

    window.addEventListener('keydown', e => {
      if (!active) return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.left = true; pointerX = null; }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.right = true; pointerX = null; }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { keys.fire = true; e.preventDefault(); }
      if (e.code === 'KeyE') { triggerEmp(); }
      if (e.code === 'KeyP') { togglePause(); }
    });
    window.addEventListener('keyup', e => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') keys.fire = false;
    });

    const setPtr = e => {
      const rect = canvas.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      pointerX = ((cx - rect.left) / rect.width) * W;
    };
    canvas.addEventListener('touchstart', e => { setPtr(e); keys.fire = true; }, { passive: true });
    canvas.addEventListener('touchmove', e => { setPtr(e); }, { passive: true });
    canvas.addEventListener('touchend', () => { pointerX = null; keys.fire = false; });

    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = e => { e.preventDefault(); keys[key] = true; pointerX = null; };
      const off = e => { e.preventDefault(); keys[key] = false; };
      el.addEventListener('touchstart', on, { passive: false });
      el.addEventListener('touchend', off, { passive: false });
      el.addEventListener('mousedown', on);
      el.addEventListener('mouseup', off);
      el.addEventListener('mouseleave', off);
    };
    bindHold('defTLeft', 'left');
    bindHold('defTRight', 'right');
    bindHold('defTFire', 'fire');
    document.getElementById('defTEmp')?.addEventListener('click', triggerEmp);

    let last = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (active) {
        update(dt);
        draw();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function startNew() {
    ArcadeAudio.ensure();
    document.getElementById('defOvStart').classList.add('hidden');
    document.getElementById('defOvShop').classList.add('hidden');
    document.getElementById('defOvOver').classList.add('hidden');

    const isFast = selectedShip === 'KIRKWOOD';
    const isShield = selectedShip === 'GUARDIAN';
    G = {
      running: true,
      paused: false,
      inShop: false,
      over: false,
      score: 0,
      bytes: 0,
      wave: 1,
      combo: 1,
      comboTimer: 0,
      rackHp: [2, 2, 2, 2],
      shake: 0,
      empFlash: 0,
      animT: 0,
      banner: { text: 'OLEADA 1 · ¡DEFIENDE EL ARMARIO!', sub: '192.168.2.x ONLINE · E = BOMBA EMP', timer: 2.3 },
      player: {
        x: W / 2,
        y: H - 56,
        speed: isFast ? 480 : 385,
        cooldown: 0,
        fireRateMult: 1.0,
        shield: isShield ? 1 : 0,
        triple: 0,
        aove: 0,
        invuln: 0,
        empCount: 1,
        hasMissiles: false,
        missileCd: 1.6,
        hasDrone: false,
        droneAngle: 0,
        droneCd: 0.7,
      },
      bullets: [],
      missiles: [],
      eBullets: [],
      enemies: [],
      powerups: [],
      particles: [],
      floatTexts: [],
      boss: null,
      spawnQueue: [],
      spawnTimer: 0,
      bossesKilled: 0,
      aovePicked: 0,
    };
    spawnWave(1);
    updateRackUI();
    updateHud();
  }

  function togglePause() {
    if (G && G.running && !G.inShop && !G.over) G.paused = !G.paused;
  }

  function triggerEmp() {
    if (!G || !G.running || G.paused || G.inShop || G.over) return;
    if (G.player.empCount <= 0) return;
    G.player.empCount--;
    G.empFlash = 0.5;
    G.shake = 0.4;
    ArcadeAudio.sfx.emp();
    G.eBullets = [];
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      e.hp -= 3;
      addParticles(e.x, e.y, '#38bdf8', 14);
      if (e.hp <= 0) {
        G.score += e.pts;
        G.bytes += e.bytes;
        G.enemies.splice(i, 1);
      }
    }
    if (G.boss) {
      G.boss.hp = Math.max(1, G.boss.hp - 18);
      addParticles(G.boss.x, G.boss.y, '#38bdf8', 28);
    }
    addFloat(W / 2, H / 2, '💥 PULSO EMP ACTIVADO!', '#38bdf8');
    updateHud();
  }

  function spawnWave(wave) {
    G.wave = wave;
    G.spawnQueue = [];
    G.boss = null;

    if (wave % 3 === 0) {
      const names = ['KERNEL PANIC 0xDEAD', 'EL GRAN BIT-ROT', 'RANSOMWARE OMEGA', 'TORMENTA SOLAR'];
      const bName = names[(Math.floor(wave / 3) - 1) % names.length];
      const maxHp = 65 + wave * 28;
      G.boss = {
        name: bName,
        x: W / 2,
        y: -75,
        targetY: 96,
        w: 150,
        h: 64,
        vx: 115 + wave * 9,
        hp: maxHp,
        maxHp,
        shootTimer: 1.1,
        phase: 0,
      };
      G.banner = { text: `⚠ JEFE: ${bName}`, sub: '¡ESTÁ ATACANDO TU POOL ZFS!', timer: 2.8 };
      ArcadeAudio.sfx.boss();
      return;
    }

    const total = 10 + wave * 4;
    for (let i = 0; i < total; i++) {
      const r = Math.random();
      let type = r < 0.25 ? 'unc' : r < 0.55 ? 'phish' : r < 0.80 ? 'crc' : 'surge';
      if (wave === 1 && type === 'surge') type = 'phish';
      G.spawnQueue.push(type);
    }
    G.spawnTimer = 0.35;
    G.banner = { text: `OLEADA ${wave}`, sub: `${total} amenazas detectadas en 192.168.2.x`, timer: 2.0 };
    if (wave > 1) ArcadeAudio.sfx.wave();
  }

  function openShop() {
    G.inShop = true;
    const shopOv = document.getElementById('defOvShop');
    document.getElementById('defShopBytes').textContent = G.bytes;
    document.getElementById('defShopWave').textContent = `Oleada ${G.wave} completada · Prepara la Oleada ${G.wave + 1}`;
    const pl = G.player;
    const damagedRack = G.rackHp.some(h => h < 2);

    const items = [
      { id: 'rate',    name: '⚡ Overclock Láser', desc: '+18% cadencia permanente', cost: 45, disabled: pl.fireRateMult >= 2.2 },
      { id: 'missile', name: '🚀 Misiles Rust', desc: pl.hasMissiles ? 'Ya instalados ✓' : 'Teledirigidos automáticos', cost: 75, disabled: pl.hasMissiles },
      { id: 'drone',   name: '🐧 Dron Escolta Tux', desc: pl.hasDrone ? 'Ya desplegado ✓' : 'Orbita tu nave y dispara solo', cost: 90, disabled: pl.hasDrone },
      { id: 'shield',  name: '🛡️ Escudo ISO 27001', desc: '+1 escudo protector (máx 3)', cost: 40, disabled: pl.shield >= 3 },
      { id: 'emp',     name: '💥 Carga EMP', desc: '+1 Bomba EMP (tecla E)', cost: 50, disabled: pl.empCount >= 3 },
      { id: 'repair',  name: '🔧 Scrub ZFS', desc: damagedRack ? 'Repara +1 vida al Rack' : 'Rack al 100% ✓', cost: 35, disabled: !damagedRack },
    ];

    const grid = document.getElementById('defShopGrid');
    grid.innerHTML = items.map(it => `
      <button class="shop-item" data-buy="${it.id}" data-cost="${it.cost}" ${(it.disabled || G.bytes < it.cost) ? 'disabled' : ''}>
        <b>${it.name}</b>
        <small>${it.desc}</small>
        <span class="shop-cost">⚡ ${it.cost} B</span>
      </button>
    `).join('');

    grid.querySelectorAll('.shop-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buy;
        const cost = Number(btn.dataset.cost);
        if (G.bytes < cost) return;
        G.bytes -= cost;
        if (id === 'rate') pl.fireRateMult = Math.min(2.2, pl.fireRateMult + 0.18);
        else if (id === 'missile') pl.hasMissiles = true;
        else if (id === 'drone') pl.hasDrone = true;
        else if (id === 'shield') pl.shield = Math.min(3, pl.shield + 1);
        else if (id === 'emp') pl.empCount = Math.min(3, pl.empCount + 1);
        else if (id === 'repair') {
          const idx = G.rackHp.findIndex(h => h < 2);
          if (idx !== -1) { G.rackHp[idx]++; updateRackUI(); }
        }
        ArcadeAudio.sfx.power();
        updateHud();
        openShop(); // refresh shop buttons
      });
    });

    shopOv.classList.remove('hidden');
  }

  function closeShopAndNextWave() {
    if (!G) return;
    G.inShop = false;
    document.getElementById('defOvShop').classList.add('hidden');
    spawnWave(G.wave + 1);
  }

  function createEnemy(type) {
    const x = 52 + Math.random() * (W - 104);
    const sp = 1 + (G.wave - 1) * 0.085;
    const cfg = {
      unc:   { label: 'UNC-4', color: '#c084fc', w: 38, h: 26, hp: 3 + Math.floor(G.wave / 3), vy: 56 * sp, pts: 150, bytes: 14, shoot: 0 },
      phish: { label: 'PHISH', color: '#fb7185', w: 34, h: 24, hp: 1, vy: 94 * sp, pts: 100, bytes: 9, shoot: 0, zig: true },
      crc:   { label: 'CRC!',  color: '#fbbf24', w: 36, h: 26, hp: 2, vy: 66 * sp, pts: 140, bytes: 12, shoot: 1.75 },
      surge: { label: 'PICO',  color: '#38bdf8', w: 30, h: 28, hp: 1, vy: 155 * sp, pts: 160, bytes: 15, shoot: 0 },
    }[type];
    G.enemies.push({
      type, ...cfg,
      maxHp: cfg.hp,
      x, y: -32, baseX: x,
      t: Math.random() * 6,
      shootCd: cfg.shoot ? (0.7 + Math.random() * 1.4) : 999,
    });
  }

  function maybeDropPowerup(x, y, force = false) {
    if (!force && Math.random() > 0.15) return;
    const pool = [
      { kind: 'triple', label: 'RUST x3', color: '#fb923c' },
      { kind: 'shield', label: 'ISO27001', color: '#34d399' },
      { kind: 'aove',   label: 'AOVE', color: '#fbbf24' },
      { kind: 'scrub',  label: 'SCRUB', color: '#38bdf8' },
    ];
    const p = pool[Math.floor(Math.random() * pool.length)];
    G.powerups.push({ ...p, x, y, vy: 112 });
  }

  function addParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 220;
      G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.35, maxLife: 0.7, size: 2 + Math.random() * 3.5, color });
    }
  }

  function addFloat(x, y, text, color = '#fff') {
    G.floatTexts.push({ x, y, text, color, life: 1.05 });
  }

  function damageRack(xPos) {
    const idx = Math.min(3, Math.max(0, Math.floor((xPos / W) * 4)));
    let target = G.rackHp[idx] > 0 ? idx : G.rackHp.findIndex(h => h > 0);
    if (target === -1) return;
    G.rackHp[target]--;
    G.combo = 1;
    G.shake = 0.28;
    ArcadeAudio.sfx.hurt();
    const names = ['TrueNAS', 'Stora 3.6T', 'Ubuntu .20', 'Iomega R1'];
    addFloat((target + 0.5) * (W / 4), H - 26, `⚠ ${names[target]}!`, '#fb7185');
    updateRackUI();
    if (G.rackHp.every(h => h <= 0)) triggerGameOver();
  }

  function hitPlayer() {
    const pl = G.player;
    if (pl.invuln > 0) return;
    if (pl.shield > 0) {
      pl.shield--;
      pl.invuln = 1.0;
      G.shake = 0.18;
      ArcadeAudio.sfx.hit();
      addParticles(pl.x, pl.y, '#34d399', 18);
      addFloat(pl.x, pl.y - 24, 'ESCUDO ISO!', '#34d399');
      return;
    }
    pl.invuln = 1.1;
    addParticles(pl.x, pl.y, '#fb7185', 22);
    damageRack(pl.x);
  }

  function updateRackUI() {
    for (let i = 0; i < 4; i++) {
      const el = document.getElementById('defRn' + i);
      if (!el) continue;
      el.classList.remove('damaged', 'down');
      if (G.rackHp[i] === 1) el.classList.add('damaged');
      else if (G.rackHp[i] <= 0) el.classList.add('down');
    }
  }

  function updateHud() {
    document.getElementById('defScore').textContent = G.score.toLocaleString('es-ES');
    document.getElementById('defWave').textContent = G.wave;
    document.getElementById('defBytes').textContent = G.bytes + ' B';
    document.getElementById('defCombo').textContent = 'x' + G.combo;
    document.getElementById('defEmp').textContent = '💥 ' + G.player.empCount;
  }

  function checkAchievements() {
    if (G.score >= 5000) ArcadeApp.unlockBadge('def_5k', 'Defensor 5.000 pts');
    if (G.score >= 15000) ArcadeApp.unlockBadge('def_15k', 'Leyenda del Armario');
    if (G.bossesKilled >= 1) ArcadeApp.unlockBadge('def_boss', 'Parcheador de Kernel Panic');
    if (G.aovePicked >= 2) ArcadeApp.unlockBadge('def_aove', 'Overclock AOVE de Jaén');
  }

  function triggerGameOver() {
    G.over = true;
    G.running = false;
    ArcadeAudio.sfx.boom();
    checkAchievements();
    document.getElementById('defOverStats').innerHTML =
      `Has defendido el armario hasta la <strong>Oleada ${G.wave}</strong> con <strong>${G.score.toLocaleString('es-ES')} puntos</strong> (${selectedShip}).`;
    const bSave = document.getElementById('defBtnSave');
    bSave.disabled = false;
    bSave.textContent = 'Guardar en Hall of Fame';
    document.getElementById('defOvOver').classList.remove('hidden');
  }

  async function saveCurrentScore() {
    const bSave = document.getElementById('defBtnSave');
    bSave.disabled = true;
    bSave.textContent = 'Guardando…';
    const ok = await ArcadeApp.submitScore('defensor', G.score, `O${G.wave} · ${selectedShip}`);
    bSave.textContent = ok ? '✓ ¡Guardado!' : 'Error';
    if (!ok) bSave.disabled = false;
  }

  function shoot() {
    const pl = G.player;
    const color = SHIP_COLORS[selectedShip][0];
    if (pl.triple > 0) {
      G.bullets.push(
        { x: pl.x, y: pl.y - 18, vx: 0, vy: -650, color },
        { x: pl.x - 14, y: pl.y - 10, vx: -95, vy: -630, color },
        { x: pl.x + 14, y: pl.y - 10, vx: 95, vy: -630, color }
      );
    } else {
      G.bullets.push({ x: pl.x, y: pl.y - 18, vx: 0, vy: -660, color });
    }
    ArcadeAudio.sfx.shoot();
  }

  function update(dt) {
    if (!G || !G.running || G.paused || G.inShop || G.over) return;
    G.animT += dt;
    const slow = G.player.aove > 0 ? 0.50 : 1.0;
    const pl = G.player;

    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
    if (G.empFlash > 0) G.empFlash = Math.max(0, G.empFlash - dt);
    if (G.banner.timer > 0) G.banner.timer = Math.max(0, G.banner.timer - dt);
    if (pl.triple > 0) pl.triple = Math.max(0, pl.triple - dt);
    if (pl.aove > 0) pl.aove = Math.max(0, pl.aove - dt);
    if (pl.invuln > 0) pl.invuln = Math.max(0, pl.invuln - dt);
    if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 1; }

    for (const s of stars) {
      s.y += s.v * dt * slow;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    }

    // Move player
    let move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (pointerX !== null) {
      const diff = pointerX - pl.x;
      pl.x += Math.max(-pl.speed * dt * 1.45, Math.min(pl.speed * dt * 1.45, diff * 12 * dt));
    } else {
      pl.x += move * pl.speed * dt;
    }
    pl.x = Math.max(28, Math.min(W - 28, pl.x));

    // Shoot
    pl.cooldown -= dt;
    const baseCd = selectedShip === 'KIRKWOOD' ? 0.16 : 0.19;
    const fireInterval = (pl.aove > 0 ? 0.10 : baseCd) / pl.fireRateMult;
    if ((autofire || keys.fire) && pl.cooldown <= 0) {
      shoot();
      pl.cooldown = Math.max(0.075, fireInterval);
    }

    // Homing missiles
    if (pl.hasMissiles && (G.enemies.length > 0 || G.boss)) {
      pl.missileCd -= dt;
      if (pl.missileCd <= 0) {
        G.missiles.push({ x: pl.x, y: pl.y - 16, vx: 0, vy: -320 });
        ArcadeAudio.sfx.missile();
        pl.missileCd = 1.5;
      }
    }

    // Tux escort drone
    if (pl.hasDrone) {
      pl.droneAngle += dt * 3.2;
      pl.droneCd -= dt;
      if (pl.droneCd <= 0 && (G.enemies.length > 0 || G.boss)) {
        const dx = pl.x + Math.cos(pl.droneAngle) * 44;
        const dy = pl.y + Math.sin(pl.droneAngle) * 24 - 10;
        G.bullets.push({ x: dx, y: dy, vx: 0, vy: -580, color: '#38bdf8' });
        pl.droneCd = 0.55;
      }
    }

    // Spawn
    if (G.spawnQueue.length > 0) {
      G.spawnTimer -= dt * slow;
      if (G.spawnTimer <= 0) {
        createEnemy(G.spawnQueue.shift());
        G.spawnTimer = Math.max(0.26, 0.90 - G.wave * 0.055);
      }
    }

    // Bullets
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > W + 20) G.bullets.splice(i, 1);
    }

    // Missiles
    for (let i = G.missiles.length - 1; i >= 0; i--) {
      const m = G.missiles[i];
      const target = G.boss || G.enemies[0];
      if (target) {
        const ang = Math.atan2(target.y - m.y, target.x - m.x);
        m.vx += Math.cos(ang) * 900 * dt;
        m.vy += Math.sin(ang) * 900 * dt;
        const mag = Math.hypot(m.vx, m.vy) || 1;
        m.vx = (m.vx / mag) * 440;
        m.vy = (m.vy / mag) * 440;
      }
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.y < -30 || m.x < -30 || m.x > W + 30) { G.missiles.splice(i, 1); continue; }

      let hit = false;
      if (G.boss && Math.abs(m.x - G.boss.x) < G.boss.w / 2 && Math.abs(m.y - G.boss.y) < G.boss.h / 2) {
        G.boss.hp -= 3;
        addParticles(m.x, m.y, '#fb923c', 12);
        G.missiles.splice(i, 1);
        hit = true;
      }
      if (!hit) {
        for (let j = G.enemies.length - 1; j >= 0; j--) {
          const e = G.enemies[j];
          if (Math.abs(m.x - e.x) < e.w / 2 + 8 && Math.abs(m.y - e.y) < e.h / 2 + 8) {
            e.hp -= 3;
            addParticles(m.x, m.y, '#fb923c', 12);
            G.missiles.splice(i, 1);
            if (e.hp <= 0) {
              G.score += e.pts * G.combo;
              G.bytes += e.bytes;
              ArcadeAudio.sfx.boom();
              maybeDropPowerup(e.x, e.y);
              G.enemies.splice(j, 1);
            }
            break;
          }
        }
      }
    }

    // Enemy bullets
    for (let i = G.eBullets.length - 1; i >= 0; i--) {
      const b = G.eBullets[i];
      b.x += b.vx * dt * slow; b.y += b.vy * dt * slow;
      if (b.y > H + 20 || b.x < -20 || b.x > W + 20) { G.eBullets.splice(i, 1); continue; }
      if (Math.abs(b.x - pl.x) < 19 && Math.abs(b.y - pl.y) < 16) {
        G.eBullets.splice(i, 1);
        hitPlayer();
      }
    }

    // Boss
    if (G.boss) {
      const bs = G.boss;
      if (bs.y < bs.targetY) bs.y += 88 * dt;
      else {
        bs.x += bs.vx * dt * slow;
        if (bs.x < 98 || bs.x > W - 98) bs.vx *= -1;
        bs.shootTimer -= dt * slow;
        if (bs.shootTimer <= 0) {
          bs.phase = (bs.phase + 1) % 3;
          if (bs.phase === 0) {
            for (let k = -2; k <= 2; k++) G.eBullets.push({ x: bs.x + k * 24, y: bs.y + 30, vx: k * 56, vy: 225, color: '#fb7185' });
          } else {
            const ang = Math.atan2(pl.y - bs.y, pl.x - bs.x);
            for (let k = -1; k <= 1; k++) {
              const a = ang + k * 0.21;
              G.eBullets.push({ x: bs.x, y: bs.y + 26, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, color: '#fbbf24' });
            }
          }
          bs.shootTimer = Math.max(0.62, 1.32 - G.wave * 0.04);
        }
      }

      for (let i = G.bullets.length - 1; i >= 0; i--) {
        const b = G.bullets[i];
        if (Math.abs(b.x - bs.x) < bs.w / 2 && Math.abs(b.y - bs.y) < bs.h / 2) {
          G.bullets.splice(i, 1);
          bs.hp--;
          addParticles(b.x, b.y, '#fb923c', 5);
        }
      }

      if (bs.hp <= 0) {
        const bonus = 1500 + G.wave * 250;
        G.score += bonus;
        G.bytes += 65;
        G.bossesKilled++;
        G.shake = 0.5;
        ArcadeAudio.sfx.boom();
        addParticles(bs.x, bs.y, '#fbbf24', 60);
        addParticles(bs.x, bs.y, '#fb7185', 40);
        addFloat(bs.x, bs.y, `+${bonus} ¡JEFE PARCHEADO!`, '#34d399');
        checkAchievements();
        G.boss = null;
        openShop();
        return;
      }
    }

    // Enemies
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      e.t += dt * slow;
      e.y += e.vy * dt * slow;
      if (e.zig) e.x = Math.max(28, Math.min(W - 28, e.baseX + Math.sin(e.t * 4.2) * 58));

      if (e.shoot > 0) {
        e.shootCd -= dt * slow;
        if (e.shootCd <= 0 && e.y > 20 && e.y < H - 150) {
          G.eBullets.push({ x: e.x, y: e.y + 16, vx: 0, vy: 245, color: '#fbbf24' });
          e.shootCd = e.shoot;
        }
      }

      if (Math.abs(e.x - pl.x) < 32 && Math.abs(e.y - pl.y) < 26) {
        G.enemies.splice(i, 1);
        addParticles(e.x, e.y, e.color, 16);
        hitPlayer();
        continue;
      }

      if (e.y > H - 14) {
        G.enemies.splice(i, 1);
        damageRack(e.x);
        continue;
      }

      for (let j = G.bullets.length - 1; j >= 0; j--) {
        const b = G.bullets[j];
        if (Math.abs(b.x - e.x) < e.w / 2 + 5 && Math.abs(b.y - e.y) < e.h / 2 + 6) {
          G.bullets.splice(j, 1);
          e.hp--;
          if (e.hp <= 0) {
            const pts = e.pts * G.combo;
            G.score += pts;
            G.bytes += e.bytes;
            G.combo = Math.min(8, G.combo + 1);
            G.comboTimer = 2.6;
            ArcadeAudio.sfx.boom();
            addParticles(e.x, e.y, e.color, 16);
            addFloat(e.x, e.y, `+${pts}`, e.color);
            maybeDropPowerup(e.x, e.y);
            G.enemies.splice(i, 1);
            break;
          } else {
            ArcadeAudio.sfx.hit();
            addParticles(b.x, b.y, '#fff', 4);
          }
        }
      }
    }

    // Powerups
    for (let i = G.powerups.length - 1; i >= 0; i--) {
      const p = G.powerups[i];
      p.y += p.vy * dt;
      if (p.y > H + 25) { G.powerups.splice(i, 1); continue; }
      if (Math.abs(p.x - pl.x) < 34 && Math.abs(p.y - pl.y) < 28) {
        G.powerups.splice(i, 1);
        ArcadeAudio.sfx.power();
        if (p.kind === 'triple') { pl.triple = 10; addFloat(pl.x, pl.y - 25, 'RUST TRIPLE x3!', '#fb923c'); }
        else if (p.kind === 'shield') { pl.shield = Math.min(3, pl.shield + 1); addFloat(pl.x, pl.y - 25, 'ESCUDO ISO 27001!', '#34d399'); }
        else if (p.kind === 'aove') { pl.aove = 8; G.aovePicked++; checkAchievements(); addFloat(pl.x, pl.y - 25, 'AOVE OVERCLOCK!', '#fbbf24'); }
        else if (p.kind === 'scrub') {
          G.eBullets = [];
          const idx = G.rackHp.findIndex(h => h < 2);
          if (idx !== -1) { G.rackHp[idx]++; updateRackUI(); }
          addFloat(pl.x, pl.y - 25, 'ZFS SCRUB OK!', '#38bdf8');
        }
      }
    }

    // Particles & float texts
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) G.particles.splice(i, 1);
    }
    for (let i = G.floatTexts.length - 1; i >= 0; i--) {
      const f = G.floatTexts[i];
      f.y -= 36 * dt; f.life -= dt;
      if (f.life <= 0) G.floatTexts.splice(i, 1);
    }

    // Wave cleared -> open Roguelite Shop!
    if (!G.boss && G.spawnQueue.length === 0 && G.enemies.length === 0) {
      checkAchievements();
      openShop();
    }

    updateHud();
  }

  function draw() {
    ctx.save();
    if (G && G.shake > 0) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);

    ctx.fillStyle = '#050812';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    for (const s of stars) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.5)';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    if (!G) { ctx.restore(); return; }

    if (G.empFlash > 0) {
      ctx.fillStyle = `rgba(56, 189, 248, ${G.empFlash * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Defense line
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(0, H - 16); ctx.lineTo(W, H - 16); ctx.stroke();
    ctx.setLineDash([]);

    // Player bullets
    for (const b of G.bullets) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - 2.5, b.y - 10, 5, 16);
    }
    // Missiles
    for (const m of G.missiles) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(m.x, m.y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    // Enemy bullets
    for (const b of G.eBullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Powerups
    for (const p of G.powerups) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(p.x - 32, p.y - 12, 64, 24, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, p.x, p.y + 3.5);
    }

    // Enemies (pixel-art sprites!)
    const frameB = Math.floor(G.animT * 3) % 2 === 1;
    for (const e of G.enemies) {
      const spKey = e.type === 'surge' ? 'surgeA' : (e.type + (frameB ? 'B' : 'A'));
      drawSprite(ctx, SPRITES[spKey] || SPRITES.phishA, e.x, e.y, 3.5, e.color, '#ffffff');
      if (e.maxHp > 1) {
        const bw = e.w;
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(e.x - bw / 2, e.y - 20, bw, 3);
        ctx.fillStyle = e.color;
        ctx.fillRect(e.x - bw / 2, e.y - 20, bw * (e.hp / e.maxHp), 3);
      }
    }

    // Boss
    if (G.boss) {
      const bs = G.boss;
      drawSprite(ctx, SPRITES.boss, bs.x, bs.y, 7, '#fb7185', '#fbbf24');
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(140, 12, W - 280, 11);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(140, 12, (W - 280) * (bs.hp / bs.maxHp), 11);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${bs.name} (${bs.hp}/${bs.maxHp})`, W / 2, 37);
    }

    // Player ship + Drone
    const pl = G.player;
    if (pl.invuln <= 0 || Math.floor(pl.invuln * 16) % 2 === 0) {
      const [c1, c2] = SHIP_COLORS[selectedShip];
      if (pl.shield > 0) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, 28, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = pl.aove > 0 ? '#fbbf24' : '#38bdf8';
      ctx.fillRect(pl.x - 4, pl.y + 14, 8, 6 + Math.random() * 7);
      drawSprite(ctx, SPRITES.ship, pl.x, pl.y, 3.6, c1, c2);
    }
    if (pl.hasDrone) {
      const dx = pl.x + Math.cos(pl.droneAngle) * 44;
      const dy = pl.y + Math.sin(pl.droneAngle) * 24 - 10;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(dx, dy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#050812';
      ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
      ctx.fillText('TX', dx, dy + 3);
    }

    for (const p of G.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const f of G.floatTexts) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    if (G.banner.timer > 0) {
      ctx.globalAlpha = Math.min(1, G.banner.timer);
      ctx.fillStyle = 'rgba(7, 11, 20, 0.80)';
      ctx.fillRect(0, H / 2 - 42, W, 82);
      ctx.fillStyle = '#fb923c';
      ctx.font = 'bold 23px monospace'; ctx.textAlign = 'center';
      ctx.fillText(G.banner.text, W / 2, H / 2 - 4);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px monospace';
      ctx.fillText(G.banner.sub, W / 2, H / 2 + 22);
      ctx.globalAlpha = 1;
    }

    if (G.paused) {
      ctx.fillStyle = 'rgba(5, 8, 17, 0.68)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 28px monospace'; ctx.textAlign = 'center';
      ctx.fillText('⏸ PAUSA', W / 2, H / 2);
    }
    ctx.restore();
  }

  return {
    init,
    setActive: v => {
      active = v;
      if (!v && G && G.running && !G.over && !G.inShop) G.paused = true;
    },
  };
})();
