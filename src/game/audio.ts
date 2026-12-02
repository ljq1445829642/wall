import { BrickKind, PowerUpKind } from './types';

// Pentatonic D-minor scale intervals (semitones) so rapid brick combos sound musical and crystalline
const COMBO_PENTATONIC_STEPS = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19, 22, 24];

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterVolume = 0.78;
  private reverbEnabled = true;
  private unlocked = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.78));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  public setReverbEnabled(enabled: boolean): void {
    this.reverbEnabled = enabled;
    if (this.reverbBus && this.ctx) {
      this.reverbBus.gain.setTargetAtTime(enabled ? 0.32 : 0, this.ctx.currentTime, 0.03);
    }
  }

  public applyAudioSettings(opts: { masterVolume: number; muted: boolean; reverbEnabled: boolean }): void {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(opts.masterVolume) ? opts.masterVolume : 0.78));
    this.muted = opts.muted;
    this.reverbEnabled = opts.reverbEnabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.02);
    }
    if (this.reverbBus && this.ctx) {
      this.reverbBus.gain.setTargetAtTime(this.reverbEnabled ? 0.32 : 0, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureGraph(): {
    ctx: AudioContext;
    dry: GainNode;
    wet: GainNode;
    noise: AudioBuffer;
  } | null {
    if (this.muted || !this.unlocked || typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master compressor prevents harsh clipping during multi-chain explosions & rallies
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.16, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, ctx.currentTime);
      master.connect(compressor);
      compressor.connect(ctx.destination);
      this.masterGain = master;

      const dry = ctx.createGain();
      dry.gain.setValueAtTime(0.95, ctx.currentTime);
      dry.connect(master);
      this.dryBus = dry;

      // Stone sanctuary impulse response reverb (warm darkened cathedral decay)
      const wet = ctx.createGain();
      wet.gain.setValueAtTime(this.reverbEnabled ? 0.32 : 0, ctx.currentTime);
      const preFilter = ctx.createBiquadFilter();
      preFilter.type = 'lowpass';
      preFilter.frequency.setValueAtTime(2600, ctx.currentTime);

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createSanctuaryImpulse(ctx, 1.15, 3.1);

      wet.connect(preFilter);
      preFilter.connect(convolver);
      convolver.connect(master);
      this.reverbBus = wet;

      this.noiseBuffer = this.createNoiseBuffer(ctx, 1.5);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.dryBus || !this.reverbBus || !this.noiseBuffer) return null;
    return {
      ctx: this.ctx,
      dry: this.dryBus,
      wet: this.reverbBus,
      noise: this.noiseBuffer,
    };
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Subtle pink-ish warmth blended with crisp white
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, white * 0.55 + (b0 + b1 + b2) * 0.45));
      }
    }
    return buffer;
  }

  private createSanctuaryImpulse(
    ctx: AudioContext,
    duration: number,
    decayPower: number
  ): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decayPower);
        const raw = (Math.random() * 2 - 1) * env;
        // One-pole air absorption so tail stays warm, never fizzy
        prev = prev * 0.45 + raw * 0.55;
        data[i] = prev;
      }
    }
    return impulse;
  }

  private routeNode(node: AudioNode, dry: GainNode, wet: GainNode, wetAmount = 0.25): void {
    node.connect(dry);
    if (wetAmount > 0 && wet.context) {
      const send = wet.context.createGain();
      send.gain.setValueAtTime(wetAmount, wet.context.currentTime);
      node.connect(send);
      send.connect(wet);
    }
  }

  private playNoiseBurst(
    graph: { ctx: AudioContext; dry: GainNode; wet: GainNode; noise: AudioBuffer },
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q: number,
    peakGain: number,
    wetAmount = 0.22
  ): void {
    const { ctx, dry, wet, noise } = graph;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.playbackRate.setValueAtTime(0.88 + Math.random() * 0.24, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.006, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    this.routeNode(gain, dry, wet, wetAmount);

    const offset = Math.random() * Math.max(0.1, noise.duration - duration - 0.05);
    src.start(startTime, offset, duration + 0.01);
  }

  public unlock(): void {
    this.unlocked = true;
    this.ensureGraph();
  }

  /**
   * Solid shield/greatsword ball deflection: low body thump + crisp steel partial ring + transient snap.
   * Harmonic pitch climbs naturally with rally catches!
   */
  public playPaddleHit(rallyCount = 0, isCharged = false): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;
    const rallyLift = 1 + Math.min(rallyCount, 8) * 0.065;

    // 1. Sub-body thump (heavier charged punch)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime((isCharged ? 195 : 168) * jitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(isCharged ? 44 : 52, now + (isCharged ? 0.13 : 0.095));
    bodyGain.gain.setValueAtTime(isCharged ? 0.34 : 0.27, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + (isCharged ? 0.14 : 0.1));
    bodyOsc.connect(bodyGain);
    this.routeNode(bodyGain, dry, wet, 0.18);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.15);

    // 2. Metallic shield resonance partials
    const partials = isCharged ? [540, 810, 1280] : [435, 705];
    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * rallyLift * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(freq * rallyLift * 0.91, now + 0.12);
      gain.gain.setValueAtTime(idx === 0 ? (isCharged ? 0.15 : 0.12) : 0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (isCharged ? 0.19 : 0.12));
      osc.connect(gain);
      this.routeNode(gain, dry, wet, 0.36);
      osc.start(now);
      osc.stop(now + 0.2);
    });

    // 3. Tight sword-blade contact snap
    this.playNoiseBurst(graph, now, isCharged ? 0.042 : 0.03, 'bandpass', 2800, 1300, 2.0, isCharged ? 0.2 : 0.16, 0.22);
  }

  /**
   * Muted carved-basalt wall rebound thud.
   */
  public playWallHit(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(58 * jitter, now + 0.055);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(filter);
    filter.connect(gain);
    this.routeNode(gain, dry, wet, 0.15);
    osc.start(now);
    osc.stop(now + 0.065);

    this.playNoiseBurst(graph, now, 0.025, 'bandpass', 720, 340, 1.5, 0.075, 0.14);
  }

  /**
   * Multi-layered stone shatter / forged iron strike + pentatonic harmonic chime.
   */
  public playBrickBreak(
    combo: number,
    armoredHitOnly = false,
    kind: BrickKind = 'standard'
  ): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const jitter = 0.95 + Math.random() * 0.1;

    if (armoredHitOnly || kind === 'steel') {
      // Forged iron / bronze clink (inharmonic partials + crisp hammer transient)
      const clinkFreqs = kind === 'steel' ? [820, 1340, 2140] : [640, 1020, 1690];
      clinkFreqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f * jitter, now);
        gain.gain.setValueAtTime(idx === 0 ? 0.095 : 0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (0.09 - idx * 0.015));
        osc.connect(gain);
        this.routeNode(gain, dry, wet, 0.35);
        osc.start(now);
        osc.stop(now + 0.1);
      });
      this.playNoiseBurst(graph, now, 0.026, 'highpass', 2200, 1200, 1.4, 0.12, 0.25);
      return;
    }

    // 1. Crisp stone fracture crack & deep punch
    this.playNoiseBurst(graph, now, 0.11, 'bandpass', 2250 * jitter, 420, 1.2, 0.24, 0.3);

    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(142 * jitter, now);
    thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    thudGain.gain.setValueAtTime(0.22, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    thudOsc.connect(thudGain);
    this.routeNode(thudGain, dry, wet, 0.18);
    thudOsc.start(now);
    thudOsc.stop(now + 0.095);

    // 2. Pentatonic crystal harmonic resonance ascending cleanly with combo
    const stepIdx = Math.min(combo, COMBO_PENTATONIC_STEPS.length - 1);
    const semitones = COMBO_PENTATONIC_STEPS[Math.max(0, stepIdx)];
    const noteFreq = 293.66 * Math.pow(2, semitones / 12); // D4 root

    const chime = ctx.createOscillator();
    const chimeOver = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'triangle';
    chimeOver.type = 'sine';
    chime.frequency.setValueAtTime(noteFreq, now);
    chimeOver.frequency.setValueAtTime(noteFreq * 2, now);
    chimeGain.gain.setValueAtTime(0.085, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    chime.connect(chimeGain);
    chimeOver.connect(chimeGain);
    this.routeNode(chimeGain, dry, wet, 0.36);
    chime.start(now);
    chimeOver.start(now);
    chime.stop(now + 0.16);
    chimeOver.stop(now + 0.16);
  }

  /**
   * Airy greatsword slash & wind dash whoosh (replaces harsh sawtooth beep).
   */
  public playSwordWave(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    // Blade air-cut whoosh
    this.playNoiseBurst(graph, now, 0.11, 'bandpass', 780 * jitter, 2400 * jitter, 2.4, 0.13, 0.24);

    // Whisper-light steel blade sing
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(620 * jitter, now + 0.09);
    gain.gain.setValueAtTime(0.038, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain);
    this.routeNode(gain, dry, wet, 0.25);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Twin crossbow mechanical snap + filtered bolt whistle (when Laser / 连弩 buff active).
   */
  public playLaser(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const jitter = 0.95 + Math.random() * 0.1;

    // Bowstring twang
    const twang = ctx.createOscillator();
    const twangGain = ctx.createGain();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(260 * jitter, now);
    twang.frequency.exponentialRampToValueAtTime(105, now + 0.055);
    twangGain.gain.setValueAtTime(0.11, now);
    twangGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    twang.connect(twangGain);
    this.routeNode(twangGain, dry, wet, 0.2);
    twang.start(now);
    twang.stop(now + 0.065);

    // Crisp filtered bolt whistle
    const bolt = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const boltGain = ctx.createGain();
    bolt.type = 'sawtooth';
    bolt.frequency.setValueAtTime(840 * jitter, now);
    bolt.frequency.exponentialRampToValueAtTime(320 * jitter, now + 0.075);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);
    boltGain.gain.setValueAtTime(0.055, now);
    boltGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    bolt.connect(filter);
    filter.connect(boltGain);
    this.routeNode(boltGain, dry, wet, 0.25);
    bolt.start(now);
    bolt.stop(now + 0.085);

    this.playNoiseBurst(graph, now, 0.024, 'highpass', 1700, 950, 1.5, 0.09, 0.18);
  }

  /**
   * Heroic bronze-steel parry gong + spark transient.
   */
  public playParry(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    const partials = [
      { f: 587.33, g: 0.14, d: 0.28 },
      { f: 885.0, g: 0.1, d: 0.24 },
      { f: 1412.0, g: 0.065, d: 0.18 },
      { f: 2140.0, g: 0.035, d: 0.12 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = p.f < 900 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(p.f, now);
      gain.gain.setValueAtTime(p.g, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
      osc.connect(gain);
      this.routeNode(gain, dry, wet, 0.45);
      osc.start(now);
      osc.stop(now + p.d + 0.02);
    }

    // Impact punch + spark burst
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    sub.connect(subGain);
    this.routeNode(subGain, dry, wet, 0.2);
    sub.start(now);
    sub.stop(now + 0.13);

    this.playNoiseBurst(graph, now, 0.04, 'highpass', 2600, 1600, 1.8, 0.16, 0.3);
  }

  /**
   * Dense iron-bound oak tower shield block thud.
   */
  public playBlock(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(185, now);
    thud.frequency.exponentialRampToValueAtTime(62, now + 0.11);
    thudGain.gain.setValueAtTime(0.24, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    thud.connect(thudGain);
    this.routeNode(thudGain, dry, wet, 0.28);
    thud.start(now);
    thud.stop(now + 0.13);

    const rim = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rim.type = 'sine';
    rim.frequency.setValueAtTime(495, now);
    rim.frequency.exponentialRampToValueAtTime(440, now + 0.09);
    rimGain.gain.setValueAtTime(0.075, now);
    rimGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    rim.connect(rimGain);
    this.routeNode(rimGain, dry, wet, 0.35);
    rim.start(now);
    rim.stop(now + 0.11);

    this.playNoiseBurst(graph, now, 0.055, 'bandpass', 520, 220, 1.4, 0.18, 0.24);
  }

  /**
   * Seismic magma & stone rubble detonation.
   */
  public playExplosion(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    // 1. Sub-bass chest punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(112, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    sub.connect(subGain);
    this.routeNode(subGain, dry, wet, 0.22);
    sub.start(now);
    sub.stop(now + 0.38);

    // 2. Low-passed thunderous blast roar
    this.playNoiseBurst(graph, now, 0.38, 'lowpass', 1100, 130, 0.85, 0.32, 0.45);

    // 3. Delayed stone rubble crackle
    this.playNoiseBurst(graph, now + 0.05, 0.18, 'bandpass', 2200, 620, 1.5, 0.12, 0.35);
  }

  /**
   * Rich harp/bell relic pickup arpeggio.
   */
  public playPowerUp(kind?: PowerUpKind): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    const notes =
      kind === 'wide'
        ? [293.66, 369.99, 440.0, 587.33] // Warm D major chord for shield expansion
        : kind === 'life'
          ? [392.0, 493.88, 587.33, 783.99] // Radiant G major
          : [440.0, 554.37, 659.25, 880.0];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.048;
      const osc = ctx.createOscillator();
      const shimmer = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      shimmer.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      shimmer.frequency.setValueAtTime(freq * 2, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      shimmer.connect(gain);
      this.routeNode(gain, dry, wet, 0.48);
      osc.start(t);
      shimmer.start(t);
      osc.stop(t + 0.24);
      shimmer.stop(t + 0.24);
    });
  }

  /**
   * Ominous abyssal brass war-horn swell before monster/boss strikes.
   */
  public playBossTelegraph(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(2.6, now);
    filter.frequency.setValueAtTime(190, now);
    filter.frequency.linearRampToValueAtTime(840, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.34);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    for (const detune of [-5, 5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.detune.setValueAtTime(detune, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 0.38);
    }

    filter.connect(gain);
    this.routeNode(gain, dry, wet, 0.5);
  }

  /**
   * Heavy armored colossus dent + stone grit.
   */
  public playBossHit(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145 * jitter, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    subGain.gain.setValueAtTime(0.3, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    sub.connect(subGain);
    this.routeNode(subGain, dry, wet, 0.25);
    sub.start(now);
    sub.stop(now + 0.18);

    const clang = ctx.createOscillator();
    const clangGain = ctx.createGain();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(360 * jitter, now);
    clang.frequency.exponentialRampToValueAtTime(205, now + 0.14);
    clangGain.gain.setValueAtTime(0.13, now);
    clangGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    clang.connect(clangGain);
    this.routeNode(clangGain, dry, wet, 0.42);
    clang.start(now);
    clang.stop(now + 0.16);

    this.playNoiseBurst(graph, now, 0.065, 'bandpass', 1400, 380, 1.3, 0.18, 0.26);
  }

  /**
   * Triumphant gilded brass & bell victory fanfare.
   */
  public playStageClear(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const notes = [293.66, 369.99, 440.0, 587.33, 739.99];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      harm.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      harm.frequency.setValueAtTime(freq * 1.5, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain);
      harm.connect(gain);
      this.routeNode(gain, dry, wet, 0.55);
      osc.start(t);
      harm.start(t);
      osc.stop(t + 0.44);
      harm.stop(t + 0.44);
    });
  }

  /**
   * Heavy dread blow when the warrior loses HP.
   */
  public playLifeLost(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    const bell = ctx.createOscillator();
    const tritone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    bell.type = 'sawtooth';
    tritone.type = 'triangle';
    bell.frequency.setValueAtTime(164.8, now);
    bell.frequency.exponentialRampToValueAtTime(62, now + 0.36);
    tritone.frequency.setValueAtTime(233.0, now);
    tritone.frequency.exponentialRampToValueAtTime(88, now + 0.36);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.36);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

    bell.connect(filter);
    tritone.connect(filter);
    filter.connect(gain);
    this.routeNode(gain, dry, wet, 0.42);
    bell.start(now);
    tritone.start(now);
    bell.stop(now + 0.42);
    tritone.stop(now + 0.42);

    this.playNoiseBurst(graph, now, 0.16, 'bandpass', 620, 160, 1.2, 0.2, 0.3);
  }

  /**
   * Dark resonant curse toll when dropping all balls.
   */
  public playCurse(): void {
    this.playLifeLost();
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime + 0.08;
    const toll = ctx.createOscillator();
    const tollGain = ctx.createGain();
    toll.type = 'sine';
    toll.frequency.setValueAtTime(146.83, now);
    toll.frequency.exponentialRampToValueAtTime(138.59, now + 0.45);
    tollGain.gain.setValueAtTime(0.14, now);
    tollGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    toll.connect(tollGain);
    this.routeNode(tollGain, dry, wet, 0.65);
    toll.start(now);
    toll.stop(now + 0.5);
  }

  /**
   * Bright celebratory crystal chord when combat momentum tiers up or combo milestone hits.
   */
  public playMilestoneChime(tier = 1): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const base = tier >= 3 ? 587.33 : tier === 2 ? 493.88 : 440.0;
    const notes = [base, base * 1.25, base * 1.5, base * 2.0];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      over.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      over.frequency.setValueAtTime(freq * 2, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      over.connect(gain);
      this.routeNode(gain, dry, wet, 0.5);
      osc.start(t);
      over.start(t);
      osc.stop(t + 0.3);
      over.stop(t + 0.3);
    });
  }

  /**
   * Crisp twin-coin positive feedback spark on parry/gold bonus.
   */
  public playRewardSpark(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      const t = now + idx * 0.048;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain);
      this.routeNode(gain, dry, wet, 0.38);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }
}
