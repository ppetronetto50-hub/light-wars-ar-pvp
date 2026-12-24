// Real Recorded CC0 Firearm Audio Engine (Web Audio API AudioBuffer Pool + Instant Fallback)
// Sources: The Free Firearm Sound Library (CC0), SpringySpringo (CC0), Kenney (CC0)
(function (global) {
  'use strict';

  const SOUND_FILES = {
    pistol_1: './assets/sfx/pistol_fire_1.mp3',
    pistol_2: './assets/sfx/pistol_fire_2.mp3',
    pistol_3: './assets/sfx/pistol_fire_3.mp3',
    pistol_reload: './assets/sfx/pistol_reload.mp3',
    rifle_1: './assets/sfx/rifle_fire_1.mp3',
    rifle_2: './assets/sfx/rifle_fire_2.mp3',
    rifle_reload: './assets/sfx/rifle_reload.mp3',
    ak_1: './assets/sfx/ak_near_1.mp3',
    ak_2: './assets/sfx/ak_near_2.mp3',
    heavy_1: './assets/sfx/epistol_near_1.mp3',
    dry_fire: './assets/sfx/dry_fire.mp3',
    shell_casing: './assets/sfx/shell_casing.mp3',
    hitmarker: './assets/sfx/hitmarker.mp3'
  };

  class BallisticAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.buffers = {};
      this.loadingStarted = false;
      this.noiseBuf = null;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -8;
        this.compressor.knee.value = 10;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.001;
        this.compressor.release.value = 0.12;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.95;
        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);

        // Fallback noise buffer for damage/pump foley
        const len = Math.floor(this.ctx.sampleRate * 1.2);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      if (!this.loadingStarted) {
        this.loadingStarted = true;
        this._preloadAll();
      }
    }

    async _preloadAll() {
      const entries = Object.entries(SOUND_FILES);
      await Promise.all(entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          this.buffers[key] = await this.ctx.decodeAudioData(arr);
        } catch (_) {}
      }));
    }

    _playBuffer(key, opts = {}) {
      if (!this.ctx || !this.buffers[key]) return false;
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers[key];
      const jitter = opts.jitter || 0.04;
      src.playbackRate.value = (opts.rate || 1.0) * (1 + (Math.random() * 2 - 1) * jitter);

      const gain = this.ctx.createGain();
      gain.gain.value = opts.gain !== undefined ? opts.gain : 0.9;

      if (opts.lowpass || opts.bassBoost) {
        const flt = this.ctx.createBiquadFilter();
        if (opts.bassBoost) {
          flt.type = 'lowshelf';
          flt.frequency.value = 220;
          flt.gain.value = opts.bassBoost;
        } else {
          flt.type = 'lowpass';
          flt.frequency.value = opts.lowpass;
        }
        src.connect(flt);
        flt.connect(gain);
      } else {
        src.connect(gain);
      }

      gain.connect(this.compressor);
      src.start(this.ctx.currentTime + (opts.delay || 0));
      return true;
    }

    _synthPunch(delay, f0, f1, dur, vol) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(22, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    }

    _synthNoise(delay, dur, f0, f1, q, vol) {
      if (!this.ctx || !this.noiseBuf) return;
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.Q.value = q;
      flt.frequency.setValueAtTime(f0, t);
      flt.frequency.exponentialRampToValueAtTime(Math.max(80, f1), t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.compressor);
      src.start(t, Math.random() * 0.4, dur + 0.02);
    }

    playGunshot(weaponId) {
      this.unlock();
      if (!this.ctx) return;

      if (weaponId === 'shotgun') {
        // Real heavy gunfire layered & pitched down for booming 12-gauge + pump action
        const played = this._playBuffer('ak_1', { rate: 0.68, gain: 1.05, bassBoost: 9 });
        this._playBuffer('heavy_1', { rate: 0.72, gain: 0.72, bassBoost: 6 });
        this._synthPunch(0, 125, 24, 0.17, 0.85);
        if (!played) this._synthNoise(0, 0.22, 800, 180, 0.7, 0.9);
        // Mechanical pump CHK-CHK
        this._synthNoise(0.28, 0.07, 2100, 1100, 2.2, 0.28);
        this._synthNoise(0.41, 0.075, 2800, 1500, 2.4, 0.34);
        this._playBuffer('shell_casing', { delay: 0.56, rate: 0.72, gain: 0.35 });
      } else if (weaponId === 'm4a1') {
        // Real recorded AR-15 / M4A1 5.56mm shots!
        const key = Math.random() < 0.5 ? 'rifle_1' : 'rifle_2';
        const played = this._playBuffer(key, { rate: 1.0, gain: 1.0, bassBoost: 3 });
        if (!played) {
          this._synthPunch(0, 180, 36, 0.08, 0.75);
          this._synthNoise(0, 0.14, 1500, 320, 0.8, 0.85);
        }
        this._playBuffer('shell_casing', { delay: 0.36, rate: 1.05, gain: 0.28 });
      } else if (weaponId === 'ak47') {
        // Real recorded AK-47 7.62mm shots!
        const key = Math.random() < 0.5 ? 'ak_1' : 'ak_2';
        const played = this._playBuffer(key, { rate: 0.96, gain: 1.05, bassBoost: 5 });
        if (!played) {
          this._synthPunch(0, 160, 30, 0.1, 0.85);
          this._synthNoise(0, 0.16, 1200, 260, 0.75, 0.9);
        }
        this._playBuffer('shell_casing', { delay: 0.38, rate: 0.92, gain: 0.3 });
      } else {
        // Glock 17 9mm: Real recorded Walther PPQ 9mm live-fire shots!
        const keys = ['pistol_1', 'pistol_2', 'pistol_3'];
        const key = keys[Math.floor(Math.random() * keys.length)];
        const played = this._playBuffer(key, { rate: 1.0, gain: 1.0, bassBoost: 2.5 });
        if (!played) {
          this._synthPunch(0, 195, 42, 0.075, 0.75);
          this._synthNoise(0, 0.11, 1600, 360, 0.85, 0.8);
        }
        this._playBuffer('shell_casing', { delay: 0.4, rate: 1.12, gain: 0.3 });
      }
    }

    playDryFire() {
      this.unlock();
      if (!this._playBuffer('dry_fire', { gain: 0.85 })) {
        this._synthNoise(0, 0.025, 4200, 2200, 3.5, 0.4);
      }
    }

    playReload(weaponId) {
      this.unlock();
      const key = weaponId === 'glock' ? 'pistol_reload' : 'rifle_reload';
      if (!this._playBuffer(key, { gain: 0.95 })) {
        this._synthNoise(0.1, 0.06, 2600, 1400, 2.2, 0.3);
        this._synthNoise(0.85, 0.08, 3400, 2000, 2.5, 0.4);
      }
    }

    playAdsToggle(aiming) {
      this.unlock();
      this._synthNoise(0, 0.045, aiming ? 1500 : 1050, 620, 1.4, 0.13);
    }

    playHit(isHeadshot) {
      this.unlock();
      const ok = this._playBuffer('hitmarker', { rate: isHeadshot ? 1.38 : 1.0, gain: isHeadshot ? 1.0 : 0.82 });
      if (!ok && this.ctx) {
        this._synthPunch(0, isHeadshot ? 1700 : 980, 520, 0.08, 0.24);
      }
    }

    playDamage() {
      this.unlock();
      this._synthPunch(0, 125, 38, 0.18, 0.72);
      this._synthNoise(0, 0.12, 620, 170, 0.9, 0.45);
    }

    playKill() {
      this.unlock();
      if (!this.ctx) return;
      [660, 880, 1320].forEach((f, i) => this._synthPunch(i * 0.055, f, f * 0.95, 0.14, 0.18));
    }

    playBeep(high) {
      this.unlock();
      if (!this.ctx) return;
      this._synthPunch(0, high ? 980 : 540, high ? 960 : 520, 0.11, 0.15);
    }
  }

  global.BallisticAudio = BallisticAudio;
})(window);
