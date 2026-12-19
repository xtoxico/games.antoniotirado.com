/* ESTACIÓN 4: ARMARIO SYNTH — Secuenciador Chiptune 16 pasos × 6 pistas */
window.SynthStudio = (() => {
  'use strict';

  const TRACKS = [
    { name: 'Lead A5',  color: '#fb923c', kind: 'tone', freq: 880,   wave: 'square',   vol: 0.06 },
    { name: 'Lead E5',  color: '#fbbf24', kind: 'tone', freq: 659.3, wave: 'square',   vol: 0.06 },
    { name: 'Arp C5',   color: '#38bdf8', kind: 'tone', freq: 523.3, wave: 'triangle', vol: 0.08 },
    { name: 'Bajo A2',  color: '#c084fc', kind: 'tone', freq: 110,   wave: 'sawtooth', vol: 0.07 },
    { name: 'Caja 8b',  color: '#f472b6', kind: 'drum', drum: 'snare' },
    { name: 'Bombo 8b', color: '#34d399', kind: 'drum', drum: 'kick'  },
  ];

  const PRESETS = {
    armario: {
      bpm: 126,
      grid: [
        [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,1,0,0],
        [0,0,1,0, 1,0,0,0, 0,0,1,0, 0,0,1,0],
        [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
        [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0],
        [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
      ],
    },
    jaen: {
      bpm: 114,
      grid: [
        [0,0,1,0, 0,1,0,0, 1,0,0,0, 0,1,0,1],
        [1,0,0,0, 1,0,0,1, 0,0,1,0, 1,0,0,0],
        [0,1,0,1, 0,1,0,1, 0,1,0,1, 0,1,1,0],
        [1,0,0,0, 1,0,0,0, 1,0,1,0, 0,0,1,0],
        [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0],
        [1,0,1,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
      ],
    },
    boss: {
      bpm: 148,
      grid: [
        [1,0,1,0, 0,0,1,1, 1,0,1,0, 0,1,1,0],
        [0,1,0,1, 1,0,0,0, 0,1,0,1, 1,0,0,1],
        [1,1,0,0, 1,1,0,0, 1,1,0,0, 1,1,1,1],
        [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,0],
        [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
        [1,0,1,0, 0,0,1,0, 1,0,1,0, 0,1,0,0],
      ],
    },
  };

  let grid = PRESETS.armario.grid.map(r => [...r]);
  let bpm = PRESETS.armario.bpm;
  let playing = false;
  let step = 0;
  let timer = null;

  function renderGrid() {
    const host = document.getElementById('synthGrid');
    host.innerHTML = '';
    TRACKS.forEach((tr, r) => {
      const row = document.createElement('div');
      row.className = 'synth-row';
      const lbl = document.createElement('div');
      lbl.className = 'synth-label';
      lbl.innerHTML = `<span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${tr.color}"></span>${tr.name}`;
      row.appendChild(lbl);

      for (let c = 0; c < 16; c++) {
        const btn = document.createElement('button');
        btn.className = 'synth-step' + (c % 4 === 0 ? ' beat' : '') + (grid[r][c] ? ' on' : '');
        btn.style.setProperty('--rc', tr.color);
        btn.dataset.r = r;
        btn.dataset.c = c;
        btn.addEventListener('click', () => {
          grid[r][c] = grid[r][c] ? 0 : 1;
          btn.classList.toggle('on', !!grid[r][c]);
          if (grid[r][c]) playTrack(tr);
        });
        row.appendChild(btn);
      }
      host.appendChild(row);
    });
  }

  function playTrack(tr) {
    ArcadeAudio.ensure();
    if (tr.kind === 'drum') ArcadeAudio.playDrum(tr.drum);
    else ArcadeAudio.tone(tr.freq, 0.13, tr.wave, tr.vol);
  }

  function tickStep() {
    document.querySelectorAll('.synth-step.playing').forEach(el => el.classList.remove('playing'));
    for (let r = 0; r < TRACKS.length; r++) {
      const el = document.querySelector(`.synth-step[data-r="${r}"][data-c="${step}"]`);
      if (el) el.classList.add('playing');
      if (grid[r][step]) playTrack(TRACKS[r]);
    }
    step = (step + 1) % 16;
  }

  function setPlaying(on) {
    playing = on;
    clearInterval(timer);
    const btn = document.getElementById('synBtnPlay');
    btn.textContent = playing ? '⏹ Detener' : '▶ Reproducir';
    btn.classList.toggle('active', playing);
    if (playing) {
      // Pausar BGM global mientras tocas el secuenciador
      if (ArcadeAudio.isMusicOn()) ArcadeAudio.setMusic(false);
      step = 0;
      tickStep();
      timer = setInterval(tickStep, (60 / bpm / 4) * 1000);
    } else {
      document.querySelectorAll('.synth-step.playing').forEach(el => el.classList.remove('playing'));
    }
  }

  async function loadSavedTracks() {
    try {
      const r = await fetch('/api/tracks', { cache: 'no-store' });
      const d = await r.json();
      const box = document.getElementById('synTrackList');
      const list = d.tracks || [];
      if (!list.length) {
        box.innerHTML = '<div style="font-size:12px;color:var(--muted)">Aún no hay melodías guardadas. ¡Compón la primera!</div>';
        return;
      }
      box.innerHTML = '';
      list.forEach(tr => {
        const div = document.createElement('div');
        div.className = 'track-item';
        div.innerHTML = `<div><strong>${ArcadeApp.esc(tr.title)}</strong><small>por ${ArcadeApp.esc(tr.author)} · ${tr.bpm} BPM</small></div>`;
        const b = document.createElement('button');
        b.className = 'chip-btn';
        b.textContent = '▶ Cargar';
        b.addEventListener('click', () => {
          if (Array.isArray(tr.grid) && tr.grid.length === TRACKS.length) {
            grid = tr.grid.map(row => row.slice(0, 16));
            bpm = tr.bpm;
            document.getElementById('synBpm').value = bpm;
            document.getElementById('synBpmVal').textContent = bpm + ' BPM';
            renderGrid();
            setPlaying(true);
          }
        });
        div.appendChild(b);
        box.appendChild(div);
      });
    } catch (e) {}
  }

  async function saveCurrentTrack() {
    const title = (document.getElementById('synTitle').value || 'Temazo del Armario').trim();
    const author = ArcadeApp.getPlayerName();
    try {
      const r = await fetch('/api/tracks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, author, bpm, grid }),
      });
      if (r.ok) {
        ArcadeAudio.sfx.badge();
        ArcadeApp.unlockBadge('synth_dj', 'DJ 8-Bit del Armario');
        ArcadeApp.toast(`🎵 Melodía "${title}" guardada en SQLite`);
        document.getElementById('synTitle').value = '';
        loadSavedTracks();
      }
    } catch (e) {}
  }

  function init() {
    renderGrid();
    document.getElementById('synBtnPlay').addEventListener('click', () => setPlaying(!playing));
    document.getElementById('synBtnClear').addEventListener('click', () => {
      grid = TRACKS.map(() => Array(16).fill(0));
      renderGrid();
    });
    document.getElementById('synBtnRand').addEventListener('click', () => {
      grid = TRACKS.map((_, r) => Array.from({ length: 16 }, (__, c) => {
        if (r === 5) return c % 4 === 0 ? 1 : (Math.random() < 0.12 ? 1 : 0);
        if (r === 4) return c % 8 === 4 ? 1 : 0;
        return Math.random() < 0.28 ? 1 : 0;
      }));
      renderGrid();
    });
    document.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.preset];
        if (!p) return;
        grid = p.grid.map(r => [...r]);
        bpm = p.bpm;
        document.getElementById('synBpm').value = bpm;
        document.getElementById('synBpmVal').textContent = bpm + ' BPM';
        renderGrid();
        setPlaying(true);
      });
    });
    document.getElementById('synBpm').addEventListener('input', e => {
      bpm = Number(e.target.value);
      document.getElementById('synBpmVal').textContent = bpm + ' BPM';
      if (playing) setPlaying(true);
    });
    document.getElementById('synBtnSave').addEventListener('click', saveCurrentTrack);
    loadSavedTracks();
  }

  return {
    init,
    setActive: v => { if (!v && playing) setPlaying(false); },
  };
})();
