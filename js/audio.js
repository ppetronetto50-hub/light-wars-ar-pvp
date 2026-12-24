// Realistic Procedural Ballistic Gunshot & Mechanical Foley Engine (Web Audio API)
(function (global) {
  'use strict';

  class BallisticAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.noiseBuf = null;
      this.satCurve = null;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 12;
        this.compressor.ratio.value = 8;
        this.compressor.attack.value = 0.001;
        this.compressor.release.value = 0.14;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.92;
        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);

        // Pre-generate 2 seconds of high-density white noise buffer
        const len = Math.floor(this.ctx.sampleRate * 2.0);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          d[i] = Math.random() * 2 - 1;
        }

        // Pre-generate warm aggressive waveshaper saturation curve
        const samples = 1024;
        this.satCurve = new Float32Array(samples);
        for (let i = 0; i < samples; i++) {
          const x = (i * 2) / samples - 1;
          this.satCurve[i] = Math.tanh(x * 3.8);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _noise(startTime, dur, filterType, freqStart, freqEnd, q, gainPeak, gainEnd, useSat) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.playbackRate.value = 0.96 + Math.random() * 0.08;

      const flt = this.ctx.createBiquadFilter();
      flt.type = filterType;
      flt.Q.value = q;
      flt.frequency.setValueAtTime(freqStart, startTime);
      if (freqEnd && freqEnd !== freqStart) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + dur);
      }

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(gainPeak, startTime + 0.002);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainEnd || 0.0005), startTime + dur);

      src.connect(flt);
      if (useSat) {
        const ws = this.ctx.createWaveShaper();
        ws.curve = this.satCurve;
        ws.oversample = '2x';
        flt.connect(ws);
        ws.connect(g);
      } else {
        flt.connect(g);
      }
      g.connect(this.compressor);

      const offset = Math.random() * 0.8;
      src.start(startTime, offset, dur + 0.02);
    }

    _punch(startTime, fStart, fEnd, dur, peakGain, type) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(fStart, startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), startTime + dur);

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(peakGain, startTime + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, startTime + dur);

      osc.connect(g);
      g.connect(this.compressor);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.01);
    }

    playGunshot(weaponId) {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      if (weaponId === 'shotgun') {
        // M870 12-Gauge: Massive chest-thumping boom + roaring gunpowder tail + mechanical pump
        this._punch(now, 145, 24, 0.16, 1.0, 'sine');
        this._punch(now, 240, 48, 0.09, 0.7, 'triangle');
        // Supersonic crack
        this._noise(now, 0.045, 'highpass', 2400, 1200, 0.7, 0.95, 0.001, true);
        // Heavy gunpowder blast body
        this._noise(now, 0.24, 'bandpass', 720, 190, 0.65, 1.15, 0.001, true);
        // Outdoor reverb echo tail
        this._noise(now + 0.025, 0.62, 'lowpass', 1100, 180, 0.8, 0.42, 0.0005, false);
        // Pump action CHK-CHK after 250ms
        this._playPump(now + 0.26);
        this._playShellDrop(now + 0.56, 2600);
      } else if (weaponId === 'm4a1') {
        // M4A1 5.56mm Rifle: Fierce supersonic rifle crack + tight mid-punch + buffer snap
        this._punch(now, 185, 34, 0.085, 0.82, 'triangle');
        this._noise(now, 0.028, 'highpass', 3600, 1800, 0.8, 0.98, 0.001, true);
        this._noise(now, 0.135, 'bandpass', 1250, 340, 0.75, 0.92, 0.001, true);
        // Metallic bolt cycling
        this._noise(now + 0.022, 0.032, 'bandpass', 4200, 2900, 3.0, 0.28, 0.001, false);
        // Outdoor crisp echo tail
        this._noise(now + 0.02, 0.44, 'lowpass', 1450, 220, 0.7, 0.34, 0.0005, false);
        this._playShellDrop(now + 0.38, 6100);
      } else if (weaponId === 'mp5') {
        // MP5 9mm Tactical SMG: Tight, snappy high-rate burst sound
        this._punch(now, 210, 46, 0.065, 0.68, 'triangle');
        this._noise(now, 0.022, 'highpass', 3200, 1600, 0.9, 0.78, 0.001, true);
        this._noise(now, 0.09, 'bandpass', 1400, 420, 0.9, 0.72, 0.001, true);
        this._noise(now + 0.016, 0.026, 'bandpass', 4800, 3200, 3.5, 0.24, 0.001, false);
        this._noise(now + 0.015, 0.26, 'lowpass', 1200, 240, 0.7, 0.22, 0.0005, false);
      } else {
        // Glock 17 9mm Pistol: Authentic crisp 9mm crack + metallic slide clack + porch reverb
        this._punch(now, 195, 42, 0.078, 0.78, 'triangle');
        // Sharp muzzle crack
        this._noise(now, 0.024, 'highpass', 3800, 1700, 0.75, 0.95, 0.001, true);
        // 9mm gunpowder pop body
        this._noise(now, 0.115, 'bandpass', 1150, 320, 0.8, 0.88, 0.001, true);
        // Steel slide blowback clack
        this._noise(now + 0.024, 0.036, 'bandpass', 3500, 2200, 3.2, 0.32, 0.001, false);
        // Realistic yard/room acoustic tail
        this._noise(now + 0.018, 0.38, 'lowpass', 1350, 230, 0.75, 0.3, 0.0005, false);
        // Brass casing hitting floor
        this._playShellDrop(now + 0.42, 6600);
      }
    }

    _playPump(t) {
      // Back stroke CHK
      this._noise(t, 0.075, 'bandpass', 2200, 1200, 2.2, 0.36, 0.002, false);
      this._punch(t, 320, 140, 0.05, 0.22, 'square');
      // Forward lock CHK
      this._noise(t + 0.12, 0.08, 'bandpass', 2900, 1600, 2.6, 0.42, 0.002, false);
      this._punch(t + 0.12, 420, 180, 0.045, 0.25, 'square');
    }

    _playShellDrop(t, baseFreq) {
      // Tiny brass casing double-bounce clink
      [0, 0.095].forEach((offset, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq + Math.random() * 900, t + offset);
        g.gain.setValueAtTime(0.0001, t + offset);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.028, t + offset + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.045);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t + offset);
        osc.stop(t + offset + 0.05);
      });
    }

    playDryFire() {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._noise(now, 0.022, 'bandpass', 4600, 2800, 4.0, 0.45, 0.001, false);
      this._punch(now, 880, 320, 0.018, 0.2, 'square');
    }

    playReload(weaponId) {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (weaponId === 'shotgun') {
        // Loading 3 shells + final pump
        [0.15, 0.45, 0.75].forEach((d) => {
          this._noise(now + d, 0.055, 'bandpass', 1800, 900, 2.0, 0.26, 0.002, false);
          this._punch(now + d, 260, 130, 0.04, 0.22, 'triangle');
        });
        this._playPump(now + 1.05);
        return;
      }
      // 1. Magazine release click & slide out
      this._noise(now + 0.08, 0.06, 'bandpass', 3200, 1800, 2.8, 0.3, 0.002, false);
      // 2. Fresh mag slam in
      this._punch(now + 0.52, 220, 75, 0.07, 0.42, 'triangle');
      this._noise(now + 0.52, 0.065, 'bandpass', 1600, 900, 1.8, 0.34, 0.002, false);
      // 3. Slide / bolt rack CHK-CLACK
      this._noise(now + 0.92, 0.065, 'bandpass', 3400, 2100, 2.5, 0.38, 0.002, false);
      this._noise(now + 1.04, 0.07, 'bandpass', 4100, 2600, 3.0, 0.44, 0.002, false);
      this._punch(now + 1.04, 480, 190, 0.035, 0.25, 'square');
    }

    playAdsToggle(aiming) {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._noise(now, 0.04, 'bandpass', aiming ? 1600 : 1100, 700, 1.4, 0.14, 0.001, false);
    }

    playHit(isHeadshot) {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // Crisp tactical hitmarker tick + helmet ding on headshot
      this._noise(now, 0.035, 'bandpass', isHeadshot ? 3200 : 1900, 900, 1.8, 0.36, 0.001, false);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isHeadshot ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isHeadshot ? 1850 : 920, now);
      osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 1280 : 480, now + 0.085);
      g.gain.setValueAtTime(isHeadshot ? 0.28 : 0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    playDamage() {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._punch(now, 130, 42, 0.18, 0.65, 'sawtooth');
      this._noise(now, 0.12, 'lowpass', 700, 180, 1.0, 0.45, 0.001, true);
    }

    playKill() {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [660, 880, 1320].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.055);
        g.gain.setValueAtTime(0.16, now + i * 0.055);
        g.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.055 + 0.16);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.17);
      });
    }

    playBeep(high) {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(high ? 980 : 540, now);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.12);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  }

  global.BallisticAudio = BallisticAudio;
})(window);
