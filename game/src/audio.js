// Tiny WebAudio synth: no audio files, everything is generated. Safe when
// AudioContext is missing or blocked — every call is guarded.
export function createAudio() {
  let ctx = null; let muted = false; let hum = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch { return null; }
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    try {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.08, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start(); o.stop(c.currentTime + dur);
    } catch { /* sound is decoration, never fatal */ }
  }
  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    scan() { tone(880, 0.25, 'sine', 0.07, 1320); },
    discover() { tone(523, 0.18, 'triangle', 0.1); setTimeout(() => tone(784, 0.3, 'triangle', 0.1), 120); setTimeout(() => tone(1046, 0.4, 'sine', 0.08), 260); },
    harvest() { tone(660, 0.12, 'square', 0.05, 990); },
    bank() { tone(392, 0.15, 'triangle', 0.09); setTimeout(() => tone(587, 0.25, 'triangle', 0.09), 130); },
    hit() { tone(140, 0.3, 'sawtooth', 0.12, 60); },
    warp() { tone(220, 0.6, 'sine', 0.09, 1760); },
    fuel() { tone(440, 0.2, 'sine', 0.07, 660); },
    thrust(on) {
      if (muted) { if (hum) { try { hum.stop(); } catch {} hum = null; } return; }
      const c = ensure(); if (!c) return;
      if (on && !hum) {
        try {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = 'sawtooth'; o.frequency.value = 55; g.gain.value = 0.02;
          o.connect(g).connect(c.destination); o.start(); hum = o;
        } catch { hum = null; }
      } else if (!on && hum) { try { hum.stop(); } catch {} hum = null; }
    },
  };
}
