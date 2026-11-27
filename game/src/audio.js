// All sound is synthesized with WebAudio: no audio files, no network. The context
// is created lazily on the first user gesture (browsers forbid sound before one),
// so screenshot scenes stay silent and the game stays quiet until it is played.

function tone(context, type, from, to, seconds, gainValue, when = 0) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime + when;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.02);
}

export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  return {
    /** Call from a user gesture so the context is allowed to start. */
    unlock() {
      const audio = ensure();
      if (audio !== null && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    gobble() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'square', 520, 260, 0.09, 0.10);
      tone(audio, 'square', 420, 200, 0.11, 0.10, 0.09);
    },
    jump() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'sine', 280, 620, 0.14, 0.12);
    },
    pickup() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'sine', 880, 880, 0.07, 0.10);
      tone(audio, 'sine', 1318, 1318, 0.10, 0.10, 0.07);
    },
    feather() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'triangle', 660, 660, 0.08, 0.10);
      tone(audio, 'triangle', 880, 880, 0.08, 0.10, 0.08);
      tone(audio, 'triangle', 1320, 1320, 0.14, 0.10, 0.16);
    },
    hit() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'sawtooth', 180, 60, 0.22, 0.16);
    },
    throwKnife() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'sine', 900, 300, 0.12, 0.06);
    },
    spot() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'square', 700, 700, 0.06, 0.08);
      tone(audio, 'square', 1050, 1050, 0.09, 0.08, 0.06);
    },
    stage() {
      const audio = ensure();
      if (audio === null) return;
      tone(audio, 'triangle', 523, 523, 0.10, 0.10);
      tone(audio, 'triangle', 659, 659, 0.10, 0.10, 0.10);
      tone(audio, 'triangle', 784, 784, 0.16, 0.10, 0.20);
    },
    win() {
      const audio = ensure();
      if (audio === null) return;
      [523, 659, 784, 1047].forEach((note, index) => {
        tone(audio, 'triangle', note, note, 0.16, 0.11, index * 0.13);
      });
    },
    lose() {
      const audio = ensure();
      if (audio === null) return;
      [392, 330, 262, 196].forEach((note, index) => {
        tone(audio, 'sawtooth', note, note, 0.18, 0.08, index * 0.15);
      });
    },
  };
}
