/* Motor de audio chiptune Web Audio API (SFX + Música Synthwave + Notas) */
window.ArcadeAudio = (() => {
  'use strict';

  let ctx = null;
  let sfxOn = true;
  let musicOn = false;
  let bgmTimer = null;
  let bgmStep = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'square', vol = 0.07, slideTo = null, delay = 0) {
    if (!sfxOn && !musicOn) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur = 0.14, vol = 0.07, highpass = 600) {
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = highpass;
    const g = c.createGain();
    const now = c.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    src.start(now);
  }

  function playSfx(fn) {
    if (!sfxOn) return;
    fn();
  }

  const sfx = {
    shoot:   () => playSfx(() => tone(680, 0.055, 'square', 0.04, 240)),
    missile: () => playSfx(() => tone(340, 0.12, 'sawtooth', 0.05, 860)),
    hit:     () => playSfx(() => tone(210, 0.08, 'sawtooth', 0.06, 80)),
    boom:    () => playSfx(() => { tone(135, 0.22, 'sawtooth', 0.09, 34); noise(0.18, 0.06, 250); }),
    emp:     () => playSfx(() => { tone(880, 0.45, 'sawtooth', 0.09, 65); noise(0.35, 0.08, 120); }),
    power:   () => playSfx(() => { tone(523, 0.08, 'triangle', 0.08, 784, 0); tone(784, 0.14, 'triangle', 0.08, 1175, 0.07); }),
    hurt:    () => playSfx(() => { tone(170, 0.26, 'sawtooth', 0.11, 48); noise(0.2, 0.07, 180); }),
    boss:    () => playSfx(() => [220, 196, 175, 147].forEach((f, i) => tone(f, 0.14, 'sawtooth', 0.08, null, i * 0.11))),
    wave:    () => playSfx(() => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.10, 'triangle', 0.07, null, i * 0.07))),
    click:   () => playSfx(() => tone(520, 0.04, 'triangle', 0.05, 620)),
    rotate:  () => playSfx(() => tone(420, 0.045, 'sine', 0.055, 580)),
    eat:     () => playSfx(() => { tone(587, 0.06, 'square', 0.055, 880); }),
    badge:   () => playSfx(() => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.12, 'triangle', 0.07, null, i * 0.065))),
  };

  // Banda sonora Synthwave 8-bit suave (16 pasos en La menor / Do mayor)
  const BASS = [110, 110, 0, 110, 87.3, 87.3, 0, 87.3, 130.8, 130.8, 0, 130.8, 98, 98, 110, 123.5];
  const ARP  = [440, 523.2, 659.2, 523.2, 349.2, 440, 523.2, 440, 523.2, 659.2, 784, 659.2, 392, 493.9, 587.3, 493.9];

  function startMusic() {
    if (bgmTimer) return;
    ensure();
    bgmTimer = setInterval(() => {
      if (!musicOn) return;
      const s = bgmStep % 16;
      if (BASS[s]) tone(BASS[s], 0.13, 'sawtooth', 0.028);
      if (ARP[s]) tone(ARP[s], 0.09, 'triangle', 0.022);
      if (s % 4 === 0) tone(110, 0.07, 'sine', 0.045, 42); // kick
      if (s % 4 === 2) noise(0.035, 0.018, 4200); // hi-hat
      bgmStep++;
    }, 145);
  }

  function stopMusic() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  }

  return {
    ensure,
    tone,
    noise,
    sfx,
    isSfxOn: () => sfxOn,
    isMusicOn: () => musicOn,
    setSfx: v => { sfxOn = !!v; },
    setMusic: v => {
      musicOn = !!v;
      if (musicOn) startMusic(); else stopMusic();
    },
    playDrum: kind => {
      const c = ensure();
      if (!c) return;
      if (kind === 'kick') tone(140, 0.11, 'sine', 0.13, 38);
      else if (kind === 'snare') { tone(190, 0.07, 'triangle', 0.07, 90); noise(0.11, 0.07, 1400); }
      else if (kind === 'hat') noise(0.04, 0.04, 5200);
    },
  };
})();
