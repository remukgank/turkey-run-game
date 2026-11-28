// Tiny WebAudio sound kit for Gobble Run: every effect is an oscillator or a
// burst of filtered noise made on the spot, so the game ships no audio files
// and still gobbles, thuds and jingles. Browsers only let sound start after a
// gesture, so the context wakes on the first confirm press; the staged
// screenshot scenes never call this module's sounds.

export function createAudio() {
  let context = null;
  let musicTimer = 0;
  let musicStep = 0;

  function wake() {
    if (context === null) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freqFrom, freqTo, seconds, type, volume, delay = 0) {
    const ctx = wake();
    if (ctx === null) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function thud(volume = 0.16) {
    const ctx = wake();
    if (ctx === null) return;
    const length = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  // A cheerful two-bar pluck loop (square wave, very quiet) while a run plays.
  const MELODY = [392, 494, 587, 494, 440, 587, 659, 587, 392, 494, 587, 784, 659, 587, 494, 440];

  return {
    wake,
    jump() {
      tone(280, 640, 0.14, 'square', 0.05);
    },
    duck() {
      tone(340, 180, 0.09, 'square', 0.035);
    },
    corn() {
      tone(880, 1320, 0.09, 'sine', 0.07);
      tone(1320, 1760, 0.1, 'sine', 0.05, 0.06);
    },
    goldenCorn() {
      tone(784, 784, 0.08, 'triangle', 0.08);
      tone(988, 988, 0.08, 'triangle', 0.08, 0.07);
      tone(1319, 1568, 0.16, 'triangle', 0.08, 0.14);
    },
    hit() {
      thud(0.22);
      tone(220, 70, 0.24, 'sawtooth', 0.1);
    },
    mud() {
      thud(0.1);
    },
    gobble() {
      for (let i = 0; i < 4; i += 1) tone(620 + (i % 2) * 160, 300, 0.07, 'square', 0.045, i * 0.075);
    },
    spotted() {
      tone(1180, 1180, 0.09, 'square', 0.07);
      tone(1180, 1180, 0.12, 'square', 0.07, 0.13);
    },
    sneaky() {
      tone(520, 760, 0.12, 'sine', 0.05);
    },
    stageUp() {
      tone(523, 523, 0.09, 'triangle', 0.07);
      tone(659, 659, 0.09, 'triangle', 0.07, 0.08);
      tone(784, 1047, 0.18, 'triangle', 0.07, 0.16);
    },
    caught() {
      tone(392, 392, 0.16, 'triangle', 0.09);
      tone(370, 370, 0.16, 'triangle', 0.09, 0.17);
      tone(349, 262, 0.34, 'triangle', 0.09, 0.34);
    },
    escaped() {
      const notes = [523, 659, 784, 1047, 784, 1047, 1319];
      notes.forEach((note, i) => tone(note, note, 0.14, 'triangle', 0.08, i * 0.11));
    },
    /** Advance the background pluck loop; call once a frame while playing. */
    music(dt, playing) {
      if (!playing || context === null) return;
      musicTimer -= dt;
      if (musicTimer <= 0) {
        musicTimer = 0.21;
        tone(MELODY[musicStep % MELODY.length], MELODY[musicStep % MELODY.length], 0.16, 'square', 0.016);
        musicStep += 1;
      }
    },
  };
}
