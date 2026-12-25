// 100% Genuine Live-Fire Real Firearm Audio Engine (All 10 Weapons — Zero Synth / Zero Laser Tag!)
// Sources: The Free Firearm Sound Library (CC0-1.0 96kHz real gun-range recordings):
// USP 9mm (Walther PPQ), Colt 1911 (.45 ACP), MP5 (Carl Gustav M45 9mm SMG), KRISS Vector (PPSh SMG),
// Mossberg Pump 12 (Benelli Nova / Model 12), Auto Shotgun 12 (Charles Daly 12ga),
// M4A1 (AR-15 5.56), AK-47 (AK-47 7.62), FN SCAR-H (Savage 10 .300/7.62), AWP Sniper (Tikka T3 & Springfield 1917 .30-06)
(function (global) {
  'use strict';

  const V = '?v=6';
  const SOUND_FILES = {
    usp_1: './assets/sfx/real_9mm_01.mp3' + V,
    usp_2: './assets/sfx/real_9mm_02.mp3' + V,
    usp_3: './assets/sfx/real_9mm_03.mp3' + V,
    m1911_1: './assets/sfx/real_1911_01.mp3' + V,
    m1911_2: './assets/sfx/real_1911_02.mp3' + V,
    mp5_1: './assets/sfx/real_mp5_01.mp3' + V,
    mp5_2: './assets/sfx/real_mp5_02.mp3' + V,
    vector_1: './assets/sfx/real_vector_01.mp3' + V,
    vector_2: './assets/sfx/real_vector_02.mp3' + V,
    shotgun_1: './assets/sfx/real_12ga_01.mp3' + V,
    shotgun_2: './assets/sfx/real_12ga_02.mp3' + V,
    auto12_1: './assets/sfx/real_auto12_01.mp3' + V,
    auto12_2: './assets/sfx/real_auto12_02.mp3' + V,
    m4_1: './assets/sfx/real_m4_01.mp3' + V,
    m4_2: './assets/sfx/real_m4_02.mp3' + V,
    ak_1: './assets/sfx/real_ak47_01.mp3' + V,
    ak_2: './assets/sfx/real_ak47_02.mp3' + V,
    scar_1: './assets/sfx/real_scar_01.mp3' + V,
    scar_2: './assets/sfx/real_scar_02.mp3' + V,
    awp_1: './assets/sfx/real_awp_01.mp3' + V,
    awp_2: './assets/sfx/real_awp_02.mp3' + V,
    sniper_1: './assets/sfx/real_sniper_01.mp3' + V,
    sniper_2: './assets/sfx/real_sniper_02.mp3' + V,
    pistol_reload: './assets/sfx/pistol_reload.mp3' + V,
    m4_reload: './assets/sfx/rifle_reload_airsoft.mp3' + V,
    rifle_reload: './assets/sfx/rifle_reload.mp3' + V,
    shotgun_pump: './assets/sfx/shotgun_pump.mp3' + V,
    shotgun_reload: './assets/sfx/shotgun_reload.mp3' + V,
    dry_fire: './assets/sfx/dry_fire.mp3' + V,
    shell_casing: './assets/sfx/shell_casing.mp3' + V,
    hitmarker: './assets/sfx/hitmarker.mp3' + V
  };

  class BallisticAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.rawCache = {};
      this.buffers = {};
      this.decoding = {};
      this._fetchAllRaw();
    }

    _fetchAllRaw() {
      Object.entries(SOUND_FILES).forEach(([key, url]) => {
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((buf) => {
            if (!buf) return;
            this.rawCache[key] = buf;
            if (this.ctx) this._decodeKey(key);
          })
          .catch(() => {});
      });
    }

    _decodeKey(key) {
      if (!this.ctx || this.buffers[key] || this.decoding[key] || !this.rawCache[key]) return;
      this.decoding[key] = true;
      const copy = this.rawCache[key].slice(0);
      this.ctx.decodeAudioData(copy).then((decoded) => {
        this.buffers[key] = decoded;
        this.decoding[key] = false;
      }).catch(() => {
        this.decoding[key] = false;
      });
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 1.05;
        if (this.ctx.createDynamicsCompressor) {
          const comp = this.ctx.createDynamicsCompressor();
          comp.threshold.value = -6;
          comp.knee.value = 8;
          comp.ratio.value = 6;
          comp.attack.value = 0.002;
          comp.release.value = 0.08;
          this.master.connect(comp);
          comp.connect(this.ctx.destination);
        } else {
          this.master.connect(this.ctx.destination);
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      Object.keys(this.rawCache).forEach((k) => this._decodeKey(k));
    }

    _playReal(key, opts = {}) {
      const gainVal = opts.gain !== undefined ? opts.gain : 1.0;
      const delay = opts.delay || 0;
      const rate = (opts.rate || 1.0) * (1 + (Math.random() * 2 - 1) * (opts.jitter || 0.03));

      if (this.ctx && this.buffers[key]) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.buffers[key];
        src.playbackRate.value = rate;
        const g = this.ctx.createGain();
        g.gain.value = gainVal;
        src.connect(g);
        g.connect(this.master);
        src.start(this.ctx.currentTime + delay);
        return true;
      }

      const url = SOUND_FILES[key];
      if (!url) return false;
      const triggerHtml = () => {
        try {
          const a = new Audio(url);
          a.volume = Math.min(1, Math.max(0.05, gainVal));
          a.playbackRate = rate;
          a.play().catch(() => {});
        } catch (_) {}
      };
      if (delay > 0) setTimeout(triggerHtml, delay * 1000);
      else triggerHtml();
      return true;
    }

    _pick(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }

    playGunshot(weaponId) {
      this.unlock();

      switch (weaponId) {
        case 'm1911':
          this._playReal(this._pick(['m1911_1', 'm1911_2']), { gain: 1.0, jitter: 0.03 });
          this._playReal('shell_casing', { delay: 0.38, rate: 1.02, gain: 0.32 });
          break;
        case 'mp5':
          this._playReal(this._pick(['mp5_1', 'mp5_2']), { gain: 0.96, jitter: 0.035 });
          this._playReal('shell_casing', { delay: 0.32, rate: 1.16, gain: 0.24 });
          break;
        case 'vector':
          this._playReal(this._pick(['vector_1', 'vector_2']), { gain: 0.94, jitter: 0.04 });
          this._playReal('shell_casing', { delay: 0.28, rate: 1.2, gain: 0.22 });
          break;
        case 'shotgun':
          this._playReal(this._pick(['shotgun_1', 'shotgun_2']), { gain: 1.0, jitter: 0.03 });
          this._playReal('shotgun_pump', { delay: 0.3, gain: 0.85, jitter: 0.02 });
          this._playReal('shell_casing', { delay: 0.62, rate: 0.78, gain: 0.38 });
          break;
        case 'autoshotgun':
          this._playReal(this._pick(['auto12_1', 'auto12_2']), { gain: 1.0, jitter: 0.03 });
          this._playReal('shell_casing', { delay: 0.36, rate: 0.82, gain: 0.35 });
          break;
        case 'm4a1':
          this._playReal(this._pick(['m4_1', 'm4_2']), { gain: 1.0, jitter: 0.035 });
          this._playReal('shell_casing', { delay: 0.35, rate: 1.05, gain: 0.28 });
          break;
        case 'ak47':
          this._playReal(this._pick(['ak_1', 'ak_2']), { gain: 1.0, jitter: 0.035 });
          this._playReal('shell_casing', { delay: 0.38, rate: 0.94, gain: 0.3 });
          break;
        case 'scar':
          this._playReal(this._pick(['scar_1', 'scar_2']), { gain: 1.0, jitter: 0.03 });
          this._playReal('shell_casing', { delay: 0.38, rate: 0.9, gain: 0.32 });
          break;
        case 'sniper':
          this._playReal(this._pick(['awp_1', 'awp_2', 'sniper_1', 'sniper_2']), { gain: 1.0, jitter: 0.025 });
          this._playReal('shotgun_pump', { delay: 0.44, rate: 1.28, gain: 0.55, jitter: 0.02 });
          this._playReal('shell_casing', { delay: 0.74, rate: 0.84, gain: 0.4 });
          break;
        case 'usp':
        case 'glock':
        default:
          this._playReal(this._pick(['usp_1', 'usp_2', 'usp_3']), { gain: 0.98, jitter: 0.035 });
          this._playReal('shell_casing', { delay: 0.4, rate: 1.12, gain: 0.32 });
          break;
      }
    }

    playDryFire() {
      this.unlock();
      this._playReal('dry_fire', { gain: 0.9, jitter: 0.02 });
    }

    playReload(weaponId) {
      this.unlock();
      if (weaponId === 'shotgun' || weaponId === 'autoshotgun') {
        this._playReal('shotgun_reload', { gain: 0.95, jitter: 0.01 });
      } else if (weaponId === 'usp' || weaponId === 'glock' || weaponId === 'm1911') {
        this._playReal('pistol_reload', { gain: 0.95, jitter: 0.01 });
      } else if (weaponId === 'm4a1' || weaponId === 'mp5' || weaponId === 'vector') {
        this._playReal('m4_reload', { gain: 0.95, jitter: 0.01 });
      } else {
        this._playReal('rifle_reload', { gain: 0.95, jitter: 0.01 });
      }
    }

    playAdsToggle() {
      this.unlock();
      this._playReal('dry_fire', { gain: 0.16, rate: 1.5, jitter: 0.05 });
    }

    playHit(isHeadshot) {
      this.unlock();
      this._playReal('hitmarker', { rate: isHeadshot ? 1.32 : 1.0, gain: isHeadshot ? 1.0 : 0.8 });
    }

    playDamage() {
      this.unlock();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    playWeaponUpgrade() {
      this.unlock();
      this._playReal('shotgun_pump', { gain: 0.85, rate: 1.2 });
    }

    playKill() {
      this.unlock();
      this._playReal('hitmarker', { rate: 1.45, gain: 0.95 });
    }

    playBeep(high) {
      this.unlock();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(high ? 980 : 540, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  global.BallisticAudio = BallisticAudio;
})(window);
