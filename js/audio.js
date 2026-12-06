/**
 * audio.js — Procedural Web Audio API Nature Ambience & SFX Engine
 * Starts strictly after user gesture; supports independent music & SFX controls.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.initialized = false;
      this.musicEnabled = true;
      this.sfxEnabled = true;
      this.musicVolume = 0.65;
      this.sfxVolume = 0.80;

      this.musicGain = null;
      this.sfxGain = null;
      this.windFilter = null;
      this.ambienceTimer = null;
      this.lastWarningAt = 0;
    }

    applySettings(settings) {
      this.musicEnabled = settings.musicEnabled !== false;
      this.sfxEnabled = settings.sfxEnabled !== false;
      this.musicVolume = typeof settings.musicVolume === 'number' ? settings.musicVolume : 0.65;
      this.sfxVolume = typeof settings.sfxVolume === 'number' ? settings.sfxVolume : 0.80;

      if (this.ctx && this.musicGain && this.sfxGain) {
        const now = this.ctx.currentTime;
        this.musicGain.gain.setTargetAtTime(this.musicEnabled ? this.musicVolume * 0.35 : 0, now, 0.08);
        this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? this.sfxVolume * 0.55 : 0, now, 0.05);
      }
    }

    unlock() {
      if (!this.initialized) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.gain.value = this.musicEnabled ? this.musicVolume * 0.35 : 0;
        this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume * 0.55 : 0;

        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);

        this._startAmbience();
        this.initialized = true;
      }

      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _startAmbience() {
      if (!this.ctx) return;

      // Soft filtered wind noise bed
      const bufferSize = this.ctx.sampleRate * 3;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.04;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 380;
      this.windFilter.Q.value = 1.1;

      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.45;

      noise.connect(this.windFilter);
      this.windFilter.connect(windGain);
      windGain.connect(this.musicGain);
      noise.start();

      // Periodic gentle pentatonic harp/chime & bird chirps
      const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      let step = 0;
      this.ambienceTimer = global.setInterval(() => {
        if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') return;
        step++;
        if (step % 2 === 0) {
          const note = pentatonic[(step + Math.floor(Math.random() * 3)) % pentatonic.length];
          this._playAmbiencePad(note);
        }
        if (Math.random() < 0.65) {
          this.playBirdChirp(true);
        }
      }, 2400);
    }

    _playAmbiencePad(freq) {
      if (!this.ctx || !this.musicEnabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 3.3);
    }

    playBirdChirp(asAmbience = false) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (asAmbience && !this.musicEnabled) return;
      if (!asAmbience && !this.sfxEnabled) return;

      const target = asAmbience ? this.musicGain : this.sfxGain;
      const now = this.ctx.currentTime;
      const baseFreq = 1650 + Math.random() * 900;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, now + 0.14);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(asAmbience ? 0.08 : 0.14, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(g);
      g.connect(target);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    playButton() {
      if (!this.ctx || !this.sfxEnabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.07);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    playWaypoint(count = 1) {
      if (!this.ctx || !this.sfxEnabled) return;
      const now = this.ctx.currentTime;
      const notes = [440, 493.88, 523.25, 587.33, 659.25, 783.99];
      const freq = notes[(count - 1) % notes.length];

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.12);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.23);
    }

    playClear() {
      if (!this.ctx || !this.sfxEnabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.14);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    playWarning() {
      if (!this.ctx || !this.sfxEnabled) return;
      const ms = performance.now();
      if (ms - this.lastWarningAt < 1100) return;
      this.lastWarningAt = ms;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.setValueAtTime(280, now + 0.1);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    playHazardHit() {
      if (!this.ctx || !this.sfxEnabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.25);
      g.gain.setValueAtTime(0.25, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    playWindShift() {
      if (!this.ctx || !this.sfxEnabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.55);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.6);
    }

    playVictory() {
      if (!this.ctx || !this.sfxEnabled) return;
      const now = this.ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.09;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.9);
      });
    }
  }

  global.SoundEngine = new SoundEngine();
})(window);
