import laughUrl from './assets/sounds/laugh.wav';
import cryUrl from './assets/sounds/cry.wav';

const SR = 22050;

class PetAudio {
  private ctx: AudioContext | null = null;
  private buffers = new Map<'baji' | 'gulp', AudioBuffer>();
  private volume = 80;
  private muted = false;

  private activeAudios = new Set<HTMLAudioElement>();
  private danceTimer: number | null = null;
  private danceStopTimer: number | null = null;
  private danceGain: GainNode | null = null;

  private effectiveGain(): number {
    if (this.muted) return 0;
    return Math.max(0, Math.min(1, this.volume / 100));
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private buildBuffer(ctx: AudioContext, samples: number[], gain: number): AudioBuffer {
    const buf = ctx.createBuffer(1, samples.length, SR);
    const data = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      data[i] = Math.max(-1, Math.min(1, samples[i] * gain));
    }
    return buf;
  }

  private makeBaji(): number[] {
    const s: number[] = [];
    for (let rep = 0; rep < 4; rep++) {
      const n = Math.floor(0.075 * SR);
      for (let k = 0; k < n; k++) {
        const t = k / SR;
        const env = Math.exp(-t * 26) * (1 - Math.exp(-t * 900));
        const noise = (Math.random() * 2 - 1) * 0.45;
        const tone = Math.sin(2 * Math.PI * 190 * t) * 0.55 + Math.sin(2 * Math.PI * 380 * t) * 0.22;
        s.push((noise + tone) * env);
      }
      const gap = Math.floor(0.025 * SR);
      for (let k = 0; k < gap; k++) s.push(0);
    }
    return s;
  }

  private makeGulp(): number[] {
    const s: number[] = [];
    const n = Math.floor(0.28 * SR);
    for (let k = 0; k < n; k++) {
      const t = k / SR;
      const f = 460 * Math.pow(150 / 460, t / 0.28);
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, t / 0.28)), 1.4);
      const val =
        (Math.sin(2 * Math.PI * f * t) * 0.7 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.15 +
          (Math.random() * 2 - 1) * 0.06) *
        env;
      s.push(val);
    }
    return s;
  }

  private playSynth(kind: 'baji' | 'gulp'): void {
    const gain = this.effectiveGain();
    if (gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      let buf = this.buffers.get(kind);
      if (!buf) {
        if (kind === 'baji') buf = this.buildBuffer(ctx, this.makeBaji(), 0.5);
        else buf = this.buildBuffer(ctx, this.makeGulp(), 0.55);
        this.buffers.set(kind, buf);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g);
      g.connect(ctx.destination);
      src.start();
    } catch {
      // Ignore audio errors in restricted environments
    }
  }

  private playWav(url: string): void {
    const gain = this.effectiveGain();
    if (gain <= 0) return;
    try {
      const audio = new Audio(url);
      audio.volume = gain;
      this.activeAudios.add(audio);
      const cleanup = () => {
        this.activeAudios.delete(audio);
      };
      audio.addEventListener('ended', cleanup, { once: true });
      audio.addEventListener('error', cleanup, { once: true });
      void audio.play().catch(cleanup);
    } catch {
      // Ignore audio errors in restricted environments
    }
  }

  public setVolume(pct: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    this.volume = clamped;
    const gain = this.effectiveGain();
    for (const audio of this.activeAudios) {
      audio.volume = gain;
    }
    if (this.danceGain && this.ctx) {
      this.danceGain.gain.setValueAtTime(0.32 * gain, this.ctx.currentTime);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    const gain = this.effectiveGain();
    for (const audio of this.activeAudios) {
      audio.volume = gain;
    }
    if (this.danceGain && this.ctx) {
      this.danceGain.gain.setValueAtTime(0.32 * gain, this.ctx.currentTime);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playLaugh(): void {
    this.playWav(laughUrl);
  }

  public playCry(): void {
    this.playWav(cryUrl);
  }

  public playBaji(): void {
    this.playSynth('baji');
  }

  public playGulp(): void {
    this.playSynth('gulp');
  }

  public playDance(durationMs = 6000): void {
    this.stopDance();
    const dur = Math.max(400, durationMs);
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const master = ctx.createGain();
      const gain = this.effectiveGain();
      master.gain.setValueAtTime(0.32 * gain, ctx.currentTime);
      master.connect(ctx.destination);
      this.danceGain = master;

      const fadeSec = Math.min(1.0, dur / 1000);
      const fadeStart = ctx.currentTime + dur / 1000 - fadeSec;
      master.gain.setValueAtTime(0.32 * gain, Math.max(ctx.currentTime, fadeStart));
      master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + dur / 1000);

      // Bouncy 136 BPM (~110ms per 16th-note step) loop
      const stepMs = 110;
      const bassPattern = [130.81, 0, 130.81, 164.81, 196.0, 0, 164.81, 146.83];
      const leadPattern = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33];
      let step = 0;

      const triggerStep = () => {
        if (!this.danceGain || !this.ctx) return;
        const now = this.ctx.currentTime;
        const idx = step % bassPattern.length;

        // Kick / bouncy bass on even steps
        if (step % 2 === 0) {
          const kickOsc = this.ctx.createOscillator();
          const kickEnv = this.ctx.createGain();
          kickOsc.type = 'sine';
          kickOsc.frequency.setValueAtTime(150, now);
          kickOsc.frequency.exponentialRampToValueAtTime(48, now + 0.085);
          kickEnv.gain.setValueAtTime(0.7, now);
          kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
          kickOsc.connect(kickEnv);
          kickEnv.connect(master);
          kickOsc.start(now);
          kickOsc.stop(now + 0.1);
        }

        const bassFreq = bassPattern[idx];
        if (bassFreq > 0) {
          const bassOsc = this.ctx.createOscillator();
          const bassEnv = this.ctx.createGain();
          bassOsc.type = 'triangle';
          bassOsc.frequency.setValueAtTime(bassFreq, now);
          bassEnv.gain.setValueAtTime(0.45, now);
          bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
          bassOsc.connect(bassEnv);
          bassEnv.connect(master);
          bassOsc.start(now);
          bassOsc.stop(now + 0.1);
        }

        const leadFreq = leadPattern[idx];
        if (leadFreq > 0) {
          const leadOsc = this.ctx.createOscillator();
          const leadEnv = this.ctx.createGain();
          leadOsc.type = 'square';
          leadOsc.frequency.setValueAtTime(leadFreq, now);
          leadEnv.gain.setValueAtTime(0.16, now);
          leadEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
          leadOsc.connect(leadEnv);
          leadEnv.connect(master);
          leadOsc.start(now);
          leadOsc.stop(now + 0.09);
        }

        step++;
      };

      triggerStep();
      this.danceTimer = window.setInterval(triggerStep, stepMs);
      this.danceStopTimer = window.setTimeout(() => {
        this.stopDance();
      }, dur);
    } catch {
      this.stopDance();
    }
  }

  public stopDance(): void {
    if (this.danceTimer !== null) {
      window.clearInterval(this.danceTimer);
      this.danceTimer = null;
    }
    if (this.danceStopTimer !== null) {
      window.clearTimeout(this.danceStopTimer);
      this.danceStopTimer = null;
    }
    if (this.danceGain) {
      try {
        this.danceGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.danceGain = null;
    }
  }
}

export const petAudio = new PetAudio();
