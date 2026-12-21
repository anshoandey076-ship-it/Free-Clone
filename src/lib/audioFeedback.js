const SOUNDS = {
  focus: { freq: 720, duration: 0.05, type: 'sine', gain: 0.35 },
  reveal: { freq: 880, duration: 0.07, type: 'sine', gain: 0.3 },
  toggle: { freq: 620, duration: 0.06, type: 'triangle', gain: 0.3 },
  strength: { freq: 990, duration: 0.08, type: 'sine', gain: 0.35 },
  success: { freq: 1046, duration: 0.14, type: 'sine', gain: 0.45 },
  error: { freq: 180, duration: 0.16, type: 'sawtooth', gain: 0.25 },
  otp: { freq: 760, duration: 0.06, type: 'sine', gain: 0.35 },
};

export function createAudioFeedback() {
  let context = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!context) {
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = 0.06;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') {
      context.resume().catch(() => {});
    }
    return context;
  }

  function play(name) {
    const config = SOUNDS[name];
    if (!config) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = config.type;
    oscillator.frequency.setValueAtTime(config.freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, config.gain), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + config.duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + config.duration + 0.02);
    oscillator.onended = () => {
      try {
        oscillator.disconnect();
        gain.disconnect();
      } catch {
        // no-op
      }
    };
  }

  return {
    play,
    setMuted(next) {
      muted = Boolean(next);
      if (master && context) {
        master.gain.setTargetAtTime(muted ? 0 : 0.06, context.currentTime, 0.01);
      }
    },
    getMuted() {
      return muted;
    },
    dispose() {
      if (context) {
        context.close().catch(() => {});
        context = null;
        master = null;
      }
    },
  };
}