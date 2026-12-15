import { ARENA_WIDTH } from './constants';
import { BrickKind, GamePhase, PowerUpKind } from './types';

// Pentatonic D-minor scale intervals (semitones) so rapid brick combos sound musical and crystalline
const COMBO_PENTATONIC_STEPS = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19, 22, 24];

export type BgmMood =
  | 'silent'
  | 'title'
  | 'map'
  | 'rest'
  | 'combat_low'
  | 'combat_high'
  | 'boss'
  | 'boss_frenzy';

export function computeStereoPan(
  worldX: number | undefined,
  arenaWidth = ARENA_WIDTH
): number {
  if (typeof worldX !== 'number' || !Number.isFinite(worldX) || arenaWidth <= 0) {
    return 0;
  }
  const normalized = (worldX / arenaWidth) * 2 - 1;
  return Math.max(-0.78, Math.min(0.78, normalized * 0.78));
}

export function resolveBgmMood(params: {
  phase: GamePhase;
  comboTier: number;
  isBossStage: boolean;
  bossHpRatio?: number;
  isPausedOrMuted?: boolean;
}): BgmMood {
  const { phase, comboTier, isBossStage, bossHpRatio = 1, isPausedOrMuted = false } = params;
  if (isPausedOrMuted || phase === 'paused' || phase === 'gameover' || phase === 'victory') {
    return 'silent';
  }
  if (phase === 'title') return 'title';
  if (phase === 'map' || phase === 'draft') return 'map';
  if (phase === 'event' || phase === 'shop' || phase === 'campfire') return 'rest';
  if (isBossStage) {
    return bossHpRatio <= 0.45 ? 'boss_frenzy' : 'boss';
  }
  return comboTier >= 2 ? 'combat_high' : 'combat_low';
}

interface BgmThemeConfig {
  stepMs: number;
  droneFreq: number;
  bassPattern: number[];
  melodyPattern: number[];
  pulseAccents: boolean[];
  filterHz: number;
  gainLevel: number;
}

const BGM_THEMES: Record<Exclude<BgmMood, 'silent'>, BgmThemeConfig> = {
  title: {
    stepMs: 420,
    droneFreq: 73.42, // D2
    bassPattern: [146.83, 0, 220.0, 0, 174.61, 0, 196.0, 0],
    melodyPattern: [587.33, 0, 523.25, 440.0, 0, 392.0, 440.0, 0],
    pulseAccents: [false, false, false, false, false, false, false, false],
    filterHz: 1150,
    gainLevel: 0.14,
  },
  map: {
    stepMs: 360,
    droneFreq: 82.41, // E2
    bassPattern: [164.81, 0, 196.0, 0, 246.94, 0, 196.0, 0],
    melodyPattern: [659.25, 0, 587.33, 0, 493.88, 587.33, 0, 440.0],
    pulseAccents: [false, false, false, false, false, false, false, false],
    filterHz: 1300,
    gainLevel: 0.13,
  },
  rest: {
    stepMs: 460,
    droneFreq: 98.0, // G2
    bassPattern: [196.0, 0, 0, 220.0, 196.0, 0, 293.66, 0],
    melodyPattern: [587.33, 0, 659.25, 0, 783.99, 0, 659.25, 0],
    pulseAccents: [false, false, false, false, false, false, false, false],
    filterHz: 1050,
    gainLevel: 0.12,
  },
  combat_low: {
    stepMs: 250,
    droneFreq: 73.42, // D2
    bassPattern: [146.83, 0, 146.83, 174.61, 146.83, 0, 196.0, 164.81],
    melodyPattern: [587.33, 0, 440.0, 523.25, 0, 587.33, 659.25, 0],
    pulseAccents: [true, false, false, false, true, false, true, false],
    filterHz: 1450,
    gainLevel: 0.16,
  },
  combat_high: {
    stepMs: 195,
    droneFreq: 73.42,
    bassPattern: [146.83, 146.83, 220.0, 146.83, 174.61, 146.83, 196.0, 220.0],
    melodyPattern: [587.33, 698.46, 880.0, 0, 783.99, 698.46, 659.25, 587.33],
    pulseAccents: [true, false, true, false, true, false, true, true],
    filterHz: 1850,
    gainLevel: 0.19,
  },
  boss: {
    stepMs: 205,
    droneFreq: 65.41, // C2 dread drone
    bassPattern: [130.81, 0, 130.81, 155.56, 130.81, 0, 196.0, 174.61],
    melodyPattern: [523.25, 0, 622.25, 587.33, 0, 466.16, 523.25, 0],
    pulseAccents: [true, false, true, false, true, true, false, true],
    filterHz: 1650,
    gainLevel: 0.2,
  },
  boss_frenzy: {
    stepMs: 160,
    droneFreq: 65.41,
    bassPattern: [130.81, 130.81, 155.56, 196.0, 130.81, 155.56, 207.65, 196.0],
    melodyPattern: [622.25, 783.99, 932.33, 783.99, 698.46, 622.25, 587.33, 523.25],
    pulseAccents: [true, true, false, true, true, false, true, true],
    filterHz: 2150,
    gainLevel: 0.22,
  },
};

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicEnabled = true;
  private masterVolume = 0.78;
  private musicVolume = 0.78;
  private reverbEnabled = true;
  private unlocked = false;

  private bgmMood: BgmMood = 'silent';
  private bgmTimerId: number | null = null;
  private bgmStepIndex = 0;
  private bgmNextNoteTime = 0;
  private lastBrickSfxTime = -1;
  private lastLaserSfxTime = -1;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.015);
    }
    this.syncBgmTransport();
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

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.syncBgmTransport();
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.78));
    if (this.bgmBus && this.ctx) {
      this.bgmBus.gain.setTargetAtTime(0.21 * this.musicVolume, this.ctx.currentTime, 0.03);
    }
  }

  public applyAudioSettings(opts: {
    masterVolume: number;
    musicVolume?: number;
    muted: boolean;
    musicEnabled?: boolean;
    reverbEnabled: boolean;
  }): void {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(opts.masterVolume) ? opts.masterVolume : 0.78));
    if (typeof opts.musicVolume === 'number' && Number.isFinite(opts.musicVolume)) {
      this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
    }
    this.muted = opts.muted;
    if (typeof opts.musicEnabled === 'boolean') {
      this.musicEnabled = opts.musicEnabled;
    }
    this.reverbEnabled = opts.reverbEnabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.02);
    }
    if (this.bgmBus && this.ctx) {
      this.bgmBus.gain.setTargetAtTime(0.21 * this.musicVolume, this.ctx.currentTime, 0.03);
    }
    if (this.reverbBus && this.ctx) {
      this.reverbBus.gain.setTargetAtTime(this.reverbEnabled ? 0.32 : 0, this.ctx.currentTime, 0.03);
    }
    this.syncBgmTransport();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setBgmMood(mood: BgmMood): void {
    if (mood === this.bgmMood) return;
    this.bgmMood = mood;
    this.bgmStepIndex = 0;
    this.syncBgmTransport();
  }

  public destroy(): void {
    this.bgmMood = 'silent';
    if (this.bgmTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
    this.dryBus = null;
    this.reverbBus = null;
    this.bgmBus = null;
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
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(14, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.002, ctx.currentTime);
      compressor.release.setValueAtTime(0.14, ctx.currentTime);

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

      const bgm = ctx.createGain();
      bgm.gain.setValueAtTime(0.21 * this.musicVolume, ctx.currentTime);
      bgm.connect(master);
      this.bgmBus = bgm;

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

  private routeNode(
    node: AudioNode,
    dry: GainNode,
    wet: GainNode,
    wetAmount = 0.25,
    worldX?: number
  ): void {
    let outputNode: AudioNode = node;
    const pan = computeStereoPan(worldX);
    if (
      Math.abs(pan) > 0.02 &&
      dry.context &&
      typeof dry.context.createStereoPanner === 'function'
    ) {
      const panner = dry.context.createStereoPanner();
      panner.pan.setValueAtTime(pan, dry.context.currentTime);
      node.connect(panner);
      outputNode = panner;
    }

    outputNode.connect(dry);
    if (wetAmount > 0 && wet.context) {
      const send = wet.context.createGain();
      send.gain.setValueAtTime(wetAmount, wet.context.currentTime);
      outputNode.connect(send);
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
    wetAmount = 0.22,
    worldX?: number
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
    this.routeNode(gain, dry, wet, wetAmount, worldX);

    const offset = Math.random() * Math.max(0.1, noise.duration - duration - 0.05);
    src.start(startTime, offset, duration + 0.01);
  }

  public unlock(): void {
    this.unlocked = true;
    this.ensureGraph();
    this.syncBgmTransport();
  }

  private syncBgmTransport(): void {
    if (typeof window === 'undefined') return;
    const shouldPlay =
      this.unlocked && !this.muted && this.musicEnabled && this.bgmMood !== 'silent';

    if (!shouldPlay) {
      if (this.bgmTimerId !== null) {
        window.clearInterval(this.bgmTimerId);
        this.bgmTimerId = null;
      }
      if (this.bgmBus && this.ctx) {
        this.bgmBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
      return;
    }

    const graph = this.ensureGraph();
    if (!graph || !this.bgmBus) return;
    const theme = BGM_THEMES[this.bgmMood as Exclude<BgmMood, 'silent'>];
    this.bgmBus.gain.setTargetAtTime(theme.gainLevel, graph.ctx.currentTime, 0.14);

    if (this.bgmTimerId === null) {
      this.bgmNextNoteTime = graph.ctx.currentTime + 0.04;
      this.bgmTimerId = window.setInterval(() => this.tickBgmScheduler(), 110);
    }
  }

  private tickBgmScheduler(): void {
    if (
      !this.unlocked ||
      this.muted ||
      !this.musicEnabled ||
      this.bgmMood === 'silent' ||
      !this.ctx ||
      !this.bgmBus
    ) {
      return;
    }
    const theme = BGM_THEMES[this.bgmMood as Exclude<BgmMood, 'silent'>];
    const stepSec = theme.stepMs / 1000;
    const lookahead = this.ctx.currentTime + 0.24;

    if (this.bgmNextNoteTime < this.ctx.currentTime - 0.5) {
      this.bgmNextNoteTime = this.ctx.currentTime + 0.02;
    }

    while (this.bgmNextNoteTime < lookahead) {
      this.scheduleBgmStep(this.ctx, this.bgmBus, theme, this.bgmStepIndex, this.bgmNextNoteTime, stepSec);
      this.bgmNextNoteTime += stepSec;
      this.bgmStepIndex = (this.bgmStepIndex + 1) % 8;
    }
  }

  private scheduleBgmStep(
    ctx: AudioContext,
    bus: GainNode,
    theme: BgmThemeConfig,
    step: number,
    when: number,
    stepSec: number
  ): void {
    // 1. Subtle low sanctuary drone anchor on beat 0 & 4
    if (step % 4 === 0) {
      const droneOsc = ctx.createOscillator();
      const droneFilter = ctx.createBiquadFilter();
      const droneGain = ctx.createGain();
      droneOsc.type = 'triangle';
      droneOsc.frequency.setValueAtTime(theme.droneFreq, when);
      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(theme.filterHz * 0.45, when);
      droneGain.gain.setValueAtTime(0.0001, when);
      droneGain.gain.linearRampToValueAtTime(0.24, when + 0.08);
      droneGain.gain.exponentialRampToValueAtTime(0.0001, when + stepSec * 3.8);
      droneOsc.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(bus);
      droneOsc.start(when);
      droneOsc.stop(when + stepSec * 3.9);
    }

    // 2. Pluck bass note
    const bassFreq = theme.bassPattern[step];
    if (bassFreq > 0) {
      const bassOsc = ctx.createOscillator();
      const bassFilter = ctx.createBiquadFilter();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(bassFreq, when);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(theme.filterHz * 0.65, when);
      bassFilter.frequency.exponentialRampToValueAtTime(140, when + stepSec * 0.9);
      bassGain.gain.setValueAtTime(0.0001, when);
      bassGain.gain.linearRampToValueAtTime(0.16, when + 0.012);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, when + stepSec * 0.92);
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(bus);
      bassOsc.start(when);
      bassOsc.stop(when + stepSec);
    }

    // 3. Pentatonic koto/chime voice
    const melFreq = theme.melodyPattern[step];
    if (melFreq > 0) {
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      over.type = 'sine';
      osc.frequency.setValueAtTime(melFreq, when);
      over.frequency.setValueAtTime(melFreq * 2, when);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.13, when + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + stepSec * 1.45);
      osc.connect(gain);
      over.connect(gain);
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.sin(step * 1.3) * 0.35, when);
        gain.connect(panner);
        panner.connect(bus);
      } else {
        gain.connect(bus);
      }
      osc.start(when);
      over.start(when);
      osc.stop(when + stepSec * 1.5);
      over.stop(when + stepSec * 1.5);
    }

    // 4. Restrained Taiko pulse in combat / boss themes
    if (theme.pulseAccents[step]) {
      const kick = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(108, when);
      kick.frequency.exponentialRampToValueAtTime(38, when + 0.14);
      kickGain.gain.setValueAtTime(0.24, when);
      kickGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
      kick.connect(kickGain);
      kickGain.connect(bus);
      kick.start(when);
      kick.stop(when + 0.18);
    }
  }

  /**
   * Solid shield/greatsword ball deflection: low body thump + crisp steel partial ring + transient snap.
   * Harmonic pitch climbs naturally with rally catches!
   */
  public playPaddleHit(rallyCount = 0, isCharged = false, worldX?: number): void {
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
    this.routeNode(bodyGain, dry, wet, 0.18, worldX);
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
      this.routeNode(gain, dry, wet, 0.36, worldX);
      osc.start(now);
      osc.stop(now + 0.2);
    });

    // 3. Tight sword-blade contact snap
    this.playNoiseBurst(graph, now, isCharged ? 0.042 : 0.03, 'bandpass', 2800, 1300, 2.0, isCharged ? 0.2 : 0.16, 0.22, worldX);
  }

  /**
   * Muted carved-basalt wall rebound thud.
   */
  public playWallHit(worldX?: number): void {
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
    this.routeNode(gain, dry, wet, 0.15, worldX);
    osc.start(now);
    osc.stop(now + 0.065);

    this.playNoiseBurst(graph, now, 0.025, 'bandpass', 720, 340, 1.5, 0.075, 0.14, worldX);
  }

  /**
   * Multi-layered stone shatter / forged iron strike + pentatonic harmonic chime.
   */
  public playBrickBreak(
    combo: number,
    armoredHitOnly = false,
    kind: BrickKind = 'standard',
    worldX?: number
  ): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    // Soften overlapping same-frame chain shatters to preserve mix clarity
    const dtBrick = this.lastBrickSfxTime >= 0 ? now - this.lastBrickSfxTime : 1;
    if (dtBrick < 0.012) return;
    const chainGainScale = dtBrick < 0.045 ? 0.68 : 1;
    this.lastBrickSfxTime = now;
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
        this.routeNode(gain, dry, wet, 0.35, worldX);
        osc.start(now);
        osc.stop(now + 0.1);
      });
      this.playNoiseBurst(graph, now, 0.026, 'highpass', 2200, 1200, 1.4, 0.12, 0.25, worldX);
      return;
    }

    // 1. Crisp stone fracture crack & deep punch
    this.playNoiseBurst(graph, now, 0.11, 'bandpass', 2250 * jitter, 420, 1.2, 0.24, 0.3, worldX);

    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(142 * jitter, now);
    thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    thudGain.gain.setValueAtTime(0.22, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    thudOsc.connect(thudGain);
    this.routeNode(thudGain, dry, wet, 0.18, worldX);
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
    chimeGain.gain.setValueAtTime(0.085 * chainGainScale, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    chime.connect(chimeGain);
    chimeOver.connect(chimeGain);
    this.routeNode(chimeGain, dry, wet, 0.36, worldX);
    chime.start(now);
    chimeOver.start(now);
    chime.stop(now + 0.16);
    chimeOver.stop(now + 0.16);
  }

  /**
   * Airy greatsword slash & wind dash whoosh (replaces harsh sawtooth beep).
   */
  public playSwordWave(worldX?: number): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    // Blade air-cut whoosh
    this.playNoiseBurst(graph, now, 0.11, 'bandpass', 780 * jitter, 2400 * jitter, 2.4, 0.13, 0.24, worldX);

    // Whisper-light steel blade sing
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(620 * jitter, now + 0.09);
    gain.gain.setValueAtTime(0.038, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain);
    this.routeNode(gain, dry, wet, 0.25, worldX);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Twin crossbow mechanical snap + filtered bolt whistle (when Laser / 连弩 buff active).
   */
  public playLaser(worldX?: number): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;
    if (this.lastLaserSfxTime >= 0 && now - this.lastLaserSfxTime < 0.032) {
      return;
    }
    this.lastLaserSfxTime = now;
    const jitter = 0.95 + Math.random() * 0.1;

    // Bowstring twang
    const twang = ctx.createOscillator();
    const twangGain = ctx.createGain();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(260 * jitter, now);
    twang.frequency.exponentialRampToValueAtTime(105, now + 0.055);
    twangGain.gain.setValueAtTime(0.09, now);
    twangGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    twang.connect(twangGain);
    this.routeNode(twangGain, dry, wet, 0.2, worldX);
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
    boltGain.gain.setValueAtTime(0.048, now);
    boltGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    bolt.connect(filter);
    filter.connect(boltGain);
    this.routeNode(boltGain, dry, wet, 0.25, worldX);
    bolt.start(now);
    bolt.stop(now + 0.085);

    this.playNoiseBurst(graph, now, 0.024, 'highpass', 1700, 950, 1.5, 0.075, 0.18, worldX);
  }

  /**
   * Heroic bronze-steel parry gong + spark transient.
   */
  public playParry(worldX?: number): void {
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
      this.routeNode(gain, dry, wet, 0.45, worldX);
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
    this.routeNode(subGain, dry, wet, 0.2, worldX);
    sub.start(now);
    sub.stop(now + 0.13);

    this.playNoiseBurst(graph, now, 0.04, 'highpass', 2600, 1600, 1.8, 0.16, 0.3, worldX);
  }

  /**
   * Dense iron-bound oak tower shield block thud.
   */
  public playBlock(worldX?: number): void {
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
    this.routeNode(thudGain, dry, wet, 0.28, worldX);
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
    this.routeNode(rimGain, dry, wet, 0.35, worldX);
    rim.start(now);
    rim.stop(now + 0.11);

    this.playNoiseBurst(graph, now, 0.055, 'bandpass', 520, 220, 1.4, 0.18, 0.24, worldX);
  }

  /**
   * Seismic magma & stone rubble detonation.
   */
  public playExplosion(worldX?: number): void {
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
    this.routeNode(subGain, dry, wet, 0.22, worldX);
    sub.start(now);
    sub.stop(now + 0.38);

    // 2. Low-passed thunderous blast roar
    this.playNoiseBurst(graph, now, 0.38, 'lowpass', 1100, 130, 0.85, 0.32, 0.45, worldX);

    // 3. Delayed stone rubble crackle
    this.playNoiseBurst(graph, now + 0.05, 0.18, 'bandpass', 2200, 620, 1.5, 0.12, 0.35, worldX);
  }

  /**
   * Rich harp/bell relic pickup arpeggio.
   */
  public playPowerUp(kind?: PowerUpKind, worldX?: number): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    const notes =
      kind === 'wide'
        ? [293.66, 369.99, 440.0, 587.33]
        : kind === 'life'
          ? [392.0, 493.88, 587.33, 783.99]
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
      this.routeNode(gain, dry, wet, 0.48, worldX);
      osc.start(t);
      shimmer.start(t);
      osc.stop(t + 0.24);
      shimmer.stop(t + 0.24);
    });
  }

  /**
   * Ominous abyssal brass war-horn swell before monster/boss strikes.
   */
  public playBossTelegraph(worldX?: number): void {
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
    this.routeNode(gain, dry, wet, 0.5, worldX);
  }

  /**
   * Heavy armored colossus dent + stone grit.
   */
  public playBossHit(worldX?: number): void {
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
    this.routeNode(subGain, dry, wet, 0.25, worldX);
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
    this.routeNode(clangGain, dry, wet, 0.42, worldX);
    clang.start(now);
    clang.stop(now + 0.16);

    this.playNoiseBurst(graph, now, 0.065, 'bandpass', 1400, 380, 1.3, 0.18, 0.26, worldX);
  }

  /**
   * Resonant armor-shatter gong & deep sub-drop for Boss phase-breaks and finishers.
   */
  public playBossPhaseBreak(worldX?: number): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.55);
    subGain.gain.setValueAtTime(0.38, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    sub.connect(subGain);
    this.routeNode(subGain, dry, wet, 0.3, worldX);
    sub.start(now);
    sub.stop(now + 0.6);

    const gongPartials = [293.66, 440.0, 698.46, 1174.66];
    gongPartials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.52);
      gain.gain.setValueAtTime(0.14 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
      osc.connect(gain);
      this.routeNode(gain, dry, wet, 0.58, worldX);
      osc.start(now);
      osc.stop(now + 0.56);
    });

    this.playNoiseBurst(graph, now, 0.22, 'bandpass', 2400, 320, 1.1, 0.24, 0.42, worldX);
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
