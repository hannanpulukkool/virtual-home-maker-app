class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.65;

  public configure(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak * this.volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.tone(540, 420, 0.055, 'triangle', 0.14);
  }

  public playBuild() {
    this.tone(175, 78, 0.14, 'triangle', 0.28);
    this.tone(360, 220, 0.08, 'sine', 0.1, 0.02);
  }

  public playPlaceFurniture() {
    this.tone(240, 120, 0.12, 'sine', 0.24);
    this.tone(520, 620, 0.09, 'triangle', 0.12, 0.04);
  }

  public playPaint() {
    this.tone(420, 680, 0.09, 'sine', 0.11);
    this.tone(600, 460, 0.08, 'triangle', 0.08, 0.05);
  }

  public playSell() {
    this.tone(587, 587, 0.1, 'sine', 0.15, 0);
    this.tone(880, 880, 0.16, 'sine', 0.18, 0.06);
  }

  public playDelete() {
    this.tone(220, 110, 0.11, 'sawtooth', 0.12);
  }

  public playError() {
    this.tone(180, 130, 0.14, 'square', 0.1);
  }

  public playMissionComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.005, 0.26, 'triangle', 0.16, i * 0.08);
    });
  }
}

export const soundEngine = new SoundEngine();
