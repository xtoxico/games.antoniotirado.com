/* ORQUESTADOR PRINCIPAL: XTHOME ARCADE 2.0 */
window.ArcadeApp = (() => {
  'use strict';

  let currentView = 'lobby';
  let lobbyLbGame = 'defensor';
  let crtEnabled = true;
  let toastTimer = null;
  const unlockedSet = new Set();

  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
  let konamiPos = 0;

  const BADGE_CATALOG = [
    { id: 'def_5k',        icon: '🚀', title: 'Defensor 5.000 pts',          hint: 'Supera 5.000 pts en Defensor' },
    { id: 'def_15k',       icon: '🏆', title: 'Leyenda del Armario',         hint: 'Alcanza 15.000 pts en Defensor' },
    { id: 'def_boss',      icon: '👾', title: 'Parcheador de Kernel Panic',  hint: 'Derrota a un Jefe en oleada 3+' },
    { id: 'def_aove',      icon: '🫒', title: 'Overclock AOVE de Jaén',      hint: 'Recoge 2 botellas AOVE en una partida' },
    { id: 'cables_ok',     icon: '🔌', title: 'Ingeniero de Fibra',          hint: 'Completa un Laberinto del Cableado' },
    { id: 'cables_pro',    icon: '🌐', title: 'Arquitecto de Red 7x7',       hint: 'Resuelve un tablero 7×7 o 9×9' },
    { id: 'snake_250',     icon: '🐍', title: 'Serpiente Gigabit',           hint: 'Consigue 250+ pts en Snake 192.168' },
    { id: 'synth_dj',      icon: '🎹', title: 'DJ 8-Bit del Armario',        hint: 'Guarda una melodía en Armario Synth' },
    { id: 'konami_master', icon: '🕵️', title: 'Root del Salón Recreativo',   hint: 'Código secreto clásico en teclado…' },
  ];

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function getPlayerName() {
    const inp = document.getElementById('playerNameInput');
    const raw = (inp ? inp.value : '') || localStorage.getItem('xthome_player') || 'ANTONIO';
    const clean = raw.toUpperCase().replace(/[^A-Z0-9ÁÉÍÓÚÜÑ _-]/g, '').trim().slice(0, 14) || 'ANTONIO';
    return clean;
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function syncAudioButtons() {
    const bSfx = document.getElementById('btnToggleSfx');
    const bMus = document.getElementById('btnToggleMusic');
    if (bSfx) {
      const on = ArcadeAudio.isSfxOn();
      bSfx.classList.toggle('active', on);
      bSfx.textContent = on ? '🔊 SFX' : '🔇 SFX';
    }
    if (bMus) {
      const on = ArcadeAudio.isMusicOn();
      bMus.classList.toggle('active', on);
      bMus.textContent = on ? '🎵 BGM ON' : '🎵 BGM';
    }
  }

  function setView(viewName) {
    if (!['lobby', 'defensor', 'cables', 'snake', 'synth'].includes(viewName)) viewName = 'lobby';
    currentView = viewName;

    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById('view-' + viewName);
    if (target) target.classList.add('active');

    document.querySelectorAll('[data-view]').forEach(b => {
      b.classList.toggle('active', b.dataset.view === viewName);
    });

    DefensorGame.setActive(viewName === 'defensor');
    CablesGame.setActive(viewName === 'cables');
    SnakeGame.setActive(viewName === 'snake');
    SynthStudio.setActive(viewName === 'synth');

    syncAudioButtons();
    if (viewName === 'lobby') refreshAllData();
    else if (viewName === 'defensor') loadLeaderboard('defensor', 'defLbBody');
    else if (viewName === 'cables') loadLeaderboard('cables', 'cabLbBody');
    else if (viewName === 'snake') loadLeaderboard('snake', 'snkLbBody');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderScoreRows(tbodyId, list) {
    const tb = document.getElementById(tbodyId);
    if (!tb) return;
    if (!list || !list.length) {
      tb.innerHTML = '<tr><td colspan="4" class="m">Aún sin puntuaciones. ¡Estrena el ranking!</td></tr>';
      return;
    }
    tb.innerHTML = list.slice(0, 10).map((r, i) => `
      <tr>
        <td>${i === 0 ? '👑' : (i + 1) + '.'}</td>
        <td>${esc(r.name)}</td>
        <td class="m">${esc(r.meta || '')}</td>
        <td class="r">${Number(r.score).toLocaleString('es-ES')}</td>
      </tr>
    `).join('');
  }

  async function loadLeaderboard(game, tbodyId) {
    try {
      const r = await fetch(`/api/scores?game=${encodeURIComponent(game)}`, { cache: 'no-store' });
      const d = await r.json();
      const scores = d.scores || [];
      renderScoreRows(tbodyId, scores);
      return scores;
    } catch (e) {
      return [];
    }
  }

  async function loadSummary() {
    try {
      const r = await fetch('/api/summary', { cache: 'no-store' });
      const d = await r.json();
      const s = document.getElementById('statScores');
      const a = document.getElementById('statBadges');
      const t = document.getElementById('statTracks');
      if (s) s.textContent = d.scores ?? 0;
      if (a) a.textContent = d.achievements ?? 0;
      if (t) t.textContent = d.tracks ?? 0;
      const topS = document.getElementById('topSynth');
      if (topS) topS.textContent = `${d.tracks ?? 0} melodías en SQLite`;
    } catch (e) {}
  }

  async function loadAchievements() {
    try {
      const r = await fetch('/api/achievements', { cache: 'no-store' });
      const d = await r.json();
      const list = d.achievements || [];
      const unlockedById = new Map();
      list.forEach(a => {
        unlockedSet.add(`${a.player}::${a.badge_id}`);
        if (!unlockedById.has(a.badge_id)) unlockedById.set(a.badge_id, a);
      });

      const host = document.getElementById('lobbyBadges');
      if (!host) return;
      host.innerHTML = BADGE_CATALOG.map(b => {
        const hit = unlockedById.get(b.id);
        if (hit) {
          return `<span class="badge-chip" title="${esc(b.hint)}">${b.icon} ${esc(b.title)} <small>· ${esc(hit.player)}</small></span>`;
        }
        return `<span class="badge-chip" style="opacity:0.42;background:rgba(148,163,184,0.08);border-color:rgba(148,163,184,0.22);color:var(--muted)" title="${esc(b.hint)}">🔒 ${esc(b.title)}</span>`;
      }).join('');
    } catch (e) {}
  }

  async function refreshAllData() {
    loadSummary();
    loadAchievements();
    const [dDef, dCab, dSnk] = await Promise.all([
      loadLeaderboard('defensor', 'defLbBody'),
      loadLeaderboard('cables', 'cabLbBody'),
      loadLeaderboard('snake', 'snkLbBody'),
    ]);
    const map = { defensor: dDef, cables: dCab, snake: dSnk };
    renderScoreRows('lobbyLbBody', map[lobbyLbGame] || []);

    const setTop = (id, arr) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (arr && arr.length) el.textContent = `Récord: ${arr[0].name} · ${Number(arr[0].score).toLocaleString('es-ES')} pts`;
      else el.textContent = 'Sin récord todavía';
    };
    setTop('topDefensor', dDef);
    setTop('topCables', dCab);
    setTop('topSnake', dSnk);
  }

  async function submitScore(game, score, meta = '') {
    try {
      const name = getPlayerName();
      const r = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game, name, score, meta }),
      });
      if (!r.ok) return false;
      const d = await r.json();
      const tbodyMap = { defensor: 'defLbBody', cables: 'cabLbBody', snake: 'snkLbBody' };
      if (tbodyMap[game]) renderScoreRows(tbodyMap[game], d.scores || []);
      if (lobbyLbGame === game) renderScoreRows('lobbyLbBody', d.scores || []);
      loadSummary();
      toast(`🏆 ${name}: ${Number(score).toLocaleString('es-ES')} pts guardados`);
      return true;
    } catch (e) {
      return false;
    }
  }

  async function unlockBadge(badge_id, badge_title) {
    const player = getPlayerName();
    const key = `${player}::${badge_id}`;
    if (unlockedSet.has(key)) return;
    unlockedSet.add(key);
    try {
      await fetch('/api/achievements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ player, badge_id, badge_title }),
      });
      ArcadeAudio.sfx.badge();
      toast(`🏅 Logro desbloqueado: ${badge_title}`);
      loadAchievements();
      loadSummary();
    } catch (e) {}
  }

  function init() {
    // Restaurar nombre de jugador
    const inp = document.getElementById('playerNameInput');
    if (inp) {
      inp.value = localStorage.getItem('xthome_player') || 'ANTONIO';
      inp.addEventListener('change', () => {
        const clean = getPlayerName();
        inp.value = clean;
        localStorage.setItem('xthome_player', clean);
      });
    }

    // Navegación principal
    document.getElementById('brandHome')?.addEventListener('click', () => {
      ArcadeAudio.sfx.click();
      setView('lobby');
    });

    document.querySelectorAll('[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        ArcadeAudio.sfx.click();
        setView(btn.dataset.view);
      });
    });

    document.querySelectorAll('[data-open]').forEach(card => {
      card.addEventListener('click', () => {
        ArcadeAudio.ensure();
        ArcadeAudio.sfx.click();
        setView(card.dataset.open);
      });
    });

    // Pestañas del Hall of Fame en el Lobby
    document.querySelectorAll('[data-lb-game]').forEach(btn => {
      btn.addEventListener('click', async () => {
        document.querySelectorAll('[data-lb-game]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        lobbyLbGame = btn.dataset.lbGame;
        ArcadeAudio.sfx.click();
        await loadLeaderboard(lobbyLbGame, 'lobbyLbBody');
      });
    });

    // Controles de audio y CRT
    document.getElementById('btnToggleSfx')?.addEventListener('click', () => {
      ArcadeAudio.setSfx(!ArcadeAudio.isSfxOn());
      syncAudioButtons();
      if (ArcadeAudio.isSfxOn()) ArcadeAudio.sfx.click();
    });

    document.getElementById('btnToggleMusic')?.addEventListener('click', () => {
      ArcadeAudio.setMusic(!ArcadeAudio.isMusicOn());
      syncAudioButtons();
    });

    const bCrt = document.getElementById('btnToggleCrt');
    bCrt?.addEventListener('click', () => {
      crtEnabled = !crtEnabled;
      bCrt.classList.toggle('active', crtEnabled);
      document.querySelectorAll('.stage-wrap').forEach(el => el.classList.toggle('crt', crtEnabled));
      ArcadeAudio.sfx.click();
    });

    // Código Konami secreto
    window.addEventListener('keydown', e => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.code === KONAMI[konamiPos]) {
        konamiPos++;
        if (konamiPos === KONAMI.length) {
          konamiPos = 0;
          unlockBadge('konami_master', 'Root del Salón Recreativo');
          toast('🕵️ sudo chmod +x /salon_recreativo · ¡Modo Root desbloqueado!');
        }
      } else {
        konamiPos = (e.code === KONAMI[0]) ? 1 : 0;
      }
    });

    // Inicializar las 4 estaciones
    DefensorGame.init();
    CablesGame.init();
    SnakeGame.init();
    SynthStudio.init();

    syncAudioButtons();
    refreshAllData();
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    esc,
    toast,
    getPlayerName,
    submitScore,
    unlockBadge,
    setView,
    refreshAllData,
  };
})();
