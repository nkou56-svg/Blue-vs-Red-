// Note frequencies for F# Major (128 BPM - "Rocker's High" CRK inspired pop-punk / rock groove)
const NOTE: Record<string, number> = {
  B1: 61.74,
  Cs2: 69.3,
  Ds2: 77.78,
  Fs2: 92.5,
  Gs2: 103.83,
  As2: 116.54,
  B2: 123.47,
  Cs3: 138.59,
  Ds3: 155.56,
  Fs3: 185.0,
  Gs3: 207.65,
  As3: 233.08,
  B3: 246.94,
  Cs4: 277.18,
  Ds4: 311.13,
  Fs4: 369.99,
  Gs4: 415.3,
  As4: 466.16,
  B4: 493.88,
  Cs5: 554.37,
  Ds5: 622.25,
  Es5: 659.25,
  Fs5: 739.99,
  Gs5: 830.61,
  As5: 932.33,
};

// 4-bar pop-rock progression (64 eighth-note steps @ 128 BPM -> step = 60 / 128 / 2 = 0.234375s)
const STEP_SEC = 60 / 128 / 2;

const BASS_PATTERN: (string | null)[] = [
  // Bar 1: F#
  'Fs2', 'Fs2', 'Fs2', 'Fs2', 'Fs2', 'Fs2', 'Fs2', 'Gs2',
  // Bar 2: C#
  'Cs3', 'Cs3', 'Cs3', 'Cs3', 'Cs3', 'Cs3', 'Cs3', 'Ds3',
  // Bar 3: D#m
  'Ds2', 'Ds2', 'Ds2', 'Ds2', 'Ds2', 'Ds2', 'Ds2', 'Cs2',
  // Bar 4: B
  'B1', 'B1', 'B1', 'B1', 'B1', 'B1', 'Cs2', 'Ds2',
];

const CHORD_PATTERN: ([string, string] | null)[] = [
  // Bar 1: F#5 power chords
  ['Fs3', 'Cs4'], null, ['Fs3', 'Cs4'], ['Fs3', 'Cs4'], null, ['Fs3', 'Cs4'], null, ['Fs3', 'Cs4'],
  // Bar 2: C#5 power chords
  ['Cs3', 'Gs3'], null, ['Cs3', 'Gs3'], ['Cs3', 'Gs3'], null, ['Cs3', 'Gs3'], null, ['Cs3', 'Gs3'],
  // Bar 3: D#5 power chords
  ['Ds3', 'As3'], null, ['Ds3', 'As3'], ['Ds3', 'As3'], null, ['Ds3', 'As3'], null, ['Ds3', 'As3'],
  // Bar 4: B5 power chords
  ['B2', 'Fs3'], null, ['B2', 'Fs3'], ['B2', 'Fs3'], null, ['B2', 'Fs3'], ['Cs3', 'Gs3'], null,
];

const LEAD_PATTERN: (string | null)[] = [
  // Catchy upbeat pop-rock chorus riff in F# Major
  'As4', 'Cs5', 'Fs5', null, 'Ds5', 'Cs5', 'As4', null,
  'Gs4', 'As4', 'Cs5', null, 'As4', 'Gs4', 'Fs4', null,
  'Fs4', 'Gs4', 'As4', 'Cs5', 'Ds5', null, 'Cs5', 'As4',
  'B4', 'Cs5', 'Ds5', null, 'Cs5', 'As4', 'Gs4', null,
  // Second half variation (higher energy)
  'Fs5', null, 'Fs5', 'Ds5', 'Cs5', null, 'As4', 'Cs5',
  'Gs5', null, 'Fs5', 'Ds5', 'Cs5', null, 'As4', null,
  'Ds5', 'Fs5', 'Gs5', null, 'Fs5', 'Ds5', 'Cs5', 'As4',
  'B4', 'Ds5', 'Fs5', null, 'Gs5', 'Fs5', 'Cs5', null,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private guitarWaveShaper: WaveShaperNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicEnabled = true;
  private musicPlaying = false;
  private stepIndex = 0;
  private nextStepTime = 0;
  private schedulerId: number | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMuted(value: boolean): void {
    this.muted = value;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(value ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted && this.musicEnabled && !this.musicPlaying) {
      this.startMusic();
    }
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.28;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.masterGain);

      // Soft overdrive curve for electric rock guitar synth
      const shaper = this.ctx.createWaveShaper();
      const samples = 256;
      const curve = new Float32Array(samples);
      const k = 18;
      for (let i = 0; i < samples; i++) {
        const x = (i * 2) / samples - 1;
        curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
      }
      shaper.curve = curve;
      shaper.oversample = '2x';
      const guitarFilter = this.ctx.createBiquadFilter();
      guitarFilter.type = 'lowpass';
      guitarFilter.frequency.value = 2300;
      shaper.connect(guitarFilter);
      guitarFilter.connect(this.musicGain);
      this.guitarWaveShaper = shaper;

      // White noise buffer for snare & hi-hat
      const bufferSize = this.ctx.sampleRate * 0.4;
      const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public startMusic(): void {
    if (!this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.stepIndex = 0;
    this.nextStepTime = ctx.currentTime + 0.05;

    this.schedulerId = window.setInterval(() => {
      this.scheduleMusicAhead();
    }, 45);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private scheduleMusicAhead(): void {
    if (!this.musicPlaying || !this.musicEnabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') return;

    const lookAhead = 0.16;
    while (this.nextStepTime < this.ctx.currentTime + lookAhead) {
      this.playMusicStep(this.stepIndex, this.nextStepTime);
      this.nextStepTime += STEP_SEC;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  private playMusicStep(step: number, time: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;

    const barStep = step % 8;

    // 1. Kick & Snare & Hi-hat drums
    if (barStep === 0 || barStep === 4 || (step % 16 === 10)) {
      this.triggerKick(ctx, time);
    }
    if (barStep === 2 || barStep === 6) {
      this.triggerSnare(ctx, time);
    }
    this.triggerHiHat(ctx, time, barStep % 2 === 0 ? 0.05 : 0.025);

    if (step % 32 === 0) {
      // Crash cymbal accent at phrase boundary
      this.triggerHiHat(ctx, time, 0.09, 0.28);
    }

    // 2. Driving Bass
    const bassNote = BASS_PATTERN[step % BASS_PATTERN.length];
    if (bassNote && NOTE[bassNote]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(NOTE[bassNote], time);
      gain.gain.setValueAtTime(0.32, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + STEP_SEC * 0.88);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + STEP_SEC * 0.9);
    }

    // 3. Overdriven Rock Power Chords
    const chord = CHORD_PATTERN[step % CHORD_PATTERN.length];
    if (chord && this.guitarWaveShaper) {
      for (const n of chord) {
        const freq = NOTE[n];
        if (!freq) continue;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.11, time);
        gain.gain.exponentialRampToValueAtTime(0.008, time + STEP_SEC * 0.92);
        osc.connect(gain);
        gain.connect(this.guitarWaveShaper);
        osc.start(time);
        osc.stop(time + STEP_SEC * 0.95);
      }
    }

    // 4. Lead Pop-Rock Synth Melody
    const leadNote = LEAD_PATTERN[step % LEAD_PATTERN.length];
    if (leadNote && NOTE[leadNote]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(NOTE[leadNote], time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.12, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.008, time + STEP_SEC * 1.15);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + STEP_SEC * 1.2);
    }
  }

  private triggerKick(ctx: AudioContext, time: number): void {
    if (!this.musicGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    gain.gain.setValueAtTime(0.42, time);
    gain.gain.exponentialRampToValueAtTime(0.005, time + 0.14);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private triggerSnare(ctx: AudioContext, time: number): void {
    if (!this.musicGain || !this.noiseBuffer) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.005, time + 0.13);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + 0.14);
  }

  private triggerHiHat(
    ctx: AudioContext,
    time: number,
    volume: number,
    duration = 0.045
  ): void {
    if (!this.musicGain || !this.noiseBuffer) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.002, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + duration + 0.01);
  }

  public playShoot(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playHit(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.13);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playHurt(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.24);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.musicEnabled && !this.musicPlaying) {
      this.startMusic();
    }

    if (this.muted || !this.sfxGain) return;

    const notes = [330, 440, 587];
    const now = ctx.currentTime;
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + index * 0.06;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playHeal(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const notes = [523.25, 659.25, 783.99];
    const now = ctx.currentTime;
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + index * 0.055;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playGameOver(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const notes = [330, 294, 247, 175];
    const now = ctx.currentTime;
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + index * 0.14;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.18);

      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }
}

export const sound = new SoundEngine();
