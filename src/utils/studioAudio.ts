export type AudioProfile = 'studio' | 'premiere' | 'electronic' | 'talk';

interface ProfileConfig {
  bpm: number;
  chords: number[][];
  waveform: OscillatorType;
  filterFreq: number;
  pulseGain: number;
}

const PROFILES: Record<AudioProfile, ProfileConfig> = {
  studio: {
    bpm: 78,
    chords: [
      [146.83, 220.0, 261.63, 329.63], // Dm7
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [116.54, 174.61, 220.0, 293.66], // Bbmaj7
      [110.0, 164.81, 196.0, 261.63], // Am7
    ],
    waveform: 'triangle',
    filterFreq: 950,
    pulseGain: 0.14,
  },
  premiere: {
    bpm: 106,
    chords: [
      [164.81, 246.94, 329.63, 392.0], // Em7
      [130.81, 196.0, 261.63, 329.63], // C
      [196.0, 246.94, 293.66, 392.0], // G
      [146.83, 220.0, 293.66, 369.99], // D
    ],
    waveform: 'sawtooth',
    filterFreq: 1350,
    pulseGain: 0.11,
  },
  electronic: {
    bpm: 118,
    chords: [
      [110.0, 164.81, 220.0, 261.63], // Am
      [110.0, 164.81, 196.0, 246.94], // Am9
      [87.31, 130.81, 174.61, 220.0], // Fmaj7
      [98.0, 146.83, 196.0, 246.94], // G6
    ],
    waveform: 'sawtooth',
    filterFreq: 1100,
    pulseGain: 0.13,
  },
  talk: {
    bpm: 66,
    chords: [
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [110.0, 164.81, 196.0, 261.63], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 196.0, 246.94, 293.66], // G6/D
    ],
    waveform: 'sine',
    filterFreq: 720,
    pulseGain: 0.12,
  },
};

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private profile: AudioProfile = 'studio';
  private volume = 0.65;
  private muted = false;
  private playing = false;

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.82;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.applyGain();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private applyGain() {
    if (!this.masterGain || !this.ctx) return;
    const target = this.playing && !this.muted ? this.volume * 0.45 : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  public start(profile: AudioProfile) {
    this.profile = profile;
    this.playing = true;
    this.ensureContext();
    this.applyGain();
    this.restartLoop();
  }

  public setProfile(profile: AudioProfile) {
    if (this.profile === profile && this.stepTimer !== null) return;
    this.profile = profile;
    if (this.playing) {
      this.restartLoop();
    }
  }

  public stop() {
    this.playing = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    this.applyGain();
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyGain();
  }

  public setMuted(m: boolean) {
    this.muted = m;
    this.applyGain();
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.playing) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  private restartLoop() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
    }
    const cfg = PROFILES[this.profile];
    const stepMs = Math.round((60 / cfg.bpm / 2) * 1000);
    this.triggerStep();
    this.stepTimer = window.setInterval(() => this.triggerStep(), stepMs);
  }

  private triggerStep() {
    if (!this.ctx || !this.masterGain || !this.playing) return;
    const now = this.ctx.currentTime;
    const cfg = PROFILES[this.profile];
    const barIndex = Math.floor(this.stepIndex / 8) % cfg.chords.length;
    const beatInBar = this.stepIndex % 8;
    const chord = cfg.chords[barIndex];

    // Warm chord pad on beat 0
    if (beatInBar === 0) {
      chord.forEach((freq) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        osc.type = cfg.waveform;
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cfg.filterFreq, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(cfg.pulseGain / chord.length, now + 0.18);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 2.7);
      });
    }

    // Subtle melodic arpeggio pluck
    const noteFreq = chord[beatInBar % chord.length] * (beatInBar % 4 === 3 ? 2 : 1);
    const arpOsc = this.ctx.createOscillator();
    const arpFilter = this.ctx.createBiquadFilter();
    const arpEnv = this.ctx.createGain();

    arpOsc.type = this.profile === 'electronic' ? 'sawtooth' : 'sine';
    arpOsc.frequency.setValueAtTime(noteFreq, now);
    arpFilter.type = 'lowpass';
    arpFilter.frequency.setValueAtTime(cfg.filterFreq * 1.4, now);
    arpFilter.frequency.exponentialRampToValueAtTime(280, now + 0.35);

    const pluckLevel = this.profile === 'talk' ? 0.035 : 0.075;
    arpEnv.gain.setValueAtTime(0.0001, now);
    arpEnv.gain.linearRampToValueAtTime(pluckLevel, now + 0.02);
    arpEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    arpOsc.connect(arpFilter);
    arpFilter.connect(arpEnv);
    arpEnv.connect(this.masterGain);
    arpOsc.start(now);
    arpOsc.stop(now + 0.45);

    // Soft rhythmic sub pulse on electronic / premiere channels
    if ((this.profile === 'electronic' || this.profile === 'premiere') && beatInBar % 2 === 0) {
      const kickOsc = this.ctx.createOscillator();
      const kickEnv = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(110, now);
      kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      kickEnv.gain.setValueAtTime(0.14, now);
      kickEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      kickOsc.connect(kickEnv);
      kickEnv.connect(this.masterGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.2);
    }

    this.stepIndex += 1;
  }
}

export const studioAudio = new StudioAudioEngine();
