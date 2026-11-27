// Procedural NES-style Web Audio Chiptune SFX & Retro Background Music Engine

const NOTE_FREQ: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
};

// Upbeat original Mario-inspired 8-bit overworld loop (32 eighth-note steps)
const BGM_LEAD: (string | null)[] = [
  'E5', 'E5', null, 'E5', null, 'C5', 'E5', null,
  'G5', null, null, null, 'G4', null, null, null,
  'C5', null, null, 'G4', null, null, 'E4', null,
  'A4', null, 'B4', null, 'Bb4', 'A4', null, null,
  'G4', 'E5', 'G5', 'A5', null, 'F5', 'G5', null,
  'E5', null, 'C5', 'D5', 'B4', null, null, null,
  'C5', null, 'G4', null, 'E4', 'G4', 'C5', 'D5',
  'E5', null, 'D5', null, 'C5', null, null, null,
];

const BGM_BASS: (string | null)[] = [
  'C3', null, 'G3', null, 'C3', null, 'G3', null,
  'G3', null, 'D3', null, 'G3', null, 'G3', null,
  'C3', null, 'E3', null, 'G3', null, 'C3', null,
  'F3', null, 'F3', null, 'C3', null, 'G3', null,
  'E3', null, 'C3', null, 'F3', null, 'D3', null,
  'C3', null, 'G3', null, 'G3', null, 'B3', null,
  'C3', null, 'E3', null, 'G3', null, 'F3', null,
  'G3', null, 'G3', null, 'C3', null, null, null,
];

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private sfxEnabled = true;

  private bgmPlaying = false;
  private bgmStep = 0;
  private nextNoteTime = 0;
  private bgmTimer: number | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.getContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopMusicLoopInternal();
    } else if (this.bgmPlaying && this.musicEnabled) {
      this.startMusicLoopInternal();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopMusicLoopInternal();
    } else if (this.bgmPlaying && !this.muted) {
      this.startMusicLoopInternal();
    }
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public startMusic() {
    this.bgmPlaying = true;
    if (!this.muted && this.musicEnabled) {
      this.startMusicLoopInternal();
    }
  }

  public stopMusic() {
    this.bgmPlaying = false;
    this.stopMusicLoopInternal();
  }

  private startMusicLoopInternal() {
    if (this.bgmTimer !== null) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.nextNoteTime = ctx.currentTime + 0.06;
    const stepDuration = 0.145; // snappy 8-bit overworld tempo

    const schedule = () => {
      if (!this.ctx || this.muted || !this.musicEnabled || !this.bgmPlaying) {
        return;
      }
      if (this.ctx.state === 'suspended') return;

      while (this.nextNoteTime < this.ctx.currentTime + 0.18) {
        const idx = this.bgmStep % BGM_LEAD.length;
        const leadNote = BGM_LEAD[idx];
        const bassNote = BGM_BASS[idx];

        if (leadNote && NOTE_FREQ[leadNote]) {
          this.scheduleTone(
            NOTE_FREQ[leadNote],
            this.nextNoteTime,
            stepDuration * 0.78,
            'square',
            0.036
          );
        }
        if (bassNote && NOTE_FREQ[bassNote]) {
          this.scheduleTone(
            NOTE_FREQ[bassNote],
            this.nextNoteTime,
            stepDuration * 0.85,
            'triangle',
            0.065
          );
        }

        this.nextNoteTime += stepDuration;
        this.bgmStep = (this.bgmStep + 1) % BGM_LEAD.length;
      }
    };

    this.bgmTimer = window.setInterval(schedule, 55);
  }

  private stopMusicLoopInternal() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleTone(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  // ==========================================================================
  // PROCEDURAL 8-BIT SOUND EFFECTS
  // ==========================================================================

  public playClick() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleTone(740, now, 0.045, 'square', 0.06);
  }

  public playJump() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.13);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playCoin() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Iconic B5 -> E6 coin chime
    this.scheduleTone(NOTE_FREQ.B5, now, 0.075, 'square', 0.09);
    this.scheduleTone(NOTE_FREQ.E6, now + 0.075, 0.24, 'square', 0.09);
  }

  public playSpring() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.24);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playOverlapWarn() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleTone(220, now, 0.09, 'sawtooth', 0.07);
    this.scheduleTone(155, now + 0.095, 0.14, 'sawtooth', 0.07);
  }

  public playDeath() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const seq: [number, number, number][] = [
      [NOTE_FREQ.B4, 0.0, 0.09],
      [NOTE_FREQ.F5, 0.1, 0.09],
      [NOTE_FREQ.F5, 0.22, 0.09],
      [NOTE_FREQ.E5, 0.33, 0.09],
      [NOTE_FREQ.D5, 0.44, 0.1],
      [NOTE_FREQ.C5, 0.56, 0.24],
    ];

    for (const [freq, offset, dur] of seq) {
      this.scheduleTone(freq, now + offset, dur, 'square', 0.085);
    }
  }

  public playClear() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const fanfare: [number, number, number][] = [
      [NOTE_FREQ.G4, 0.0, 0.09],
      [NOTE_FREQ.C5, 0.09, 0.09],
      [NOTE_FREQ.E5, 0.18, 0.09],
      [NOTE_FREQ.G5, 0.27, 0.09],
      [NOTE_FREQ.C6, 0.36, 0.09],
      [NOTE_FREQ.E6, 0.45, 0.18],
      [NOTE_FREQ.C6, 0.65, 0.14],
      [NOTE_FREQ.D6, 0.82, 0.1],
      [NOTE_FREQ.E6, 0.94, 0.1],
      [NOTE_FREQ.G6, 1.06, 0.38],
    ];

    for (const [freq, offset, dur] of fanfare) {
      this.scheduleTone(freq, now + offset, dur, 'square', 0.085);
      this.scheduleTone(freq / 2, now + offset, dur, 'triangle', 0.055);
    }
  }
}

export const audio = new RetroAudioEngine();
