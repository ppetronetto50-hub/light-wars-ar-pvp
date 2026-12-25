// Three.js 10-Weapon Tactical 3D Firearms Engine (User's 17-Weapon Pack GLBs + True Iron Sights ADS + Phone Tilt Physics)
(function (global) {
  'use strict';

  const V = '?v=6';

  // Exact per-weapon orientation (verified against Blender Z-up -> Three.js Y-up), PBR tactical finishes, iron-sight specs & ADS placement
  const MODEL_SPECS = {
    usp: {
      file: './assets/models/pack/usp.glb' + V,
      len: 0.29,
      flipY: false,
      hipPos: [0.115, -0.095, -0.35],
      hipRot: [0.03, 0.14, 0.02],
      adsZ: -0.28,
      rearOffset: 0.025,
      frontOffset: 0.018,
      sightDip: 0.004,
      sightScale: 0.88,
      flashScale: 0.92,
      kickMult: 0.95,
      // Dark polymer lower + parkerized gunmetal slide
      palette: { body: 0x20252e, metal: 0x3b4452, accent: 0x15181e, metalness: 0.72, roughness: 0.36 }
    },
    m1911: {
      file: './assets/models/pack/m1911.glb' + V,
      len: 0.31,
      flipY: false,
      hipPos: [0.115, -0.095, -0.35],
      hipRot: [0.03, 0.14, 0.02],
      adsZ: -0.29,
      rearOffset: 0.026,
      frontOffset: 0.018,
      sightDip: 0.004,
      sightScale: 0.9,
      flashScale: 1.05,
      kickMult: 1.15,
      // Classic brushed steel slide + warm dark walnut grip panels
      palette: { body: 0x4b5563, metal: 0x94a3b8, accent: 0x5c341d, metalness: 0.82, roughness: 0.28 }
    },
    mp5: {
      file: './assets/models/pack/mp5.glb' + V,
      len: 0.56,
      flipY: true,
      hipPos: [0.135, -0.115, -0.41],
      hipRot: [0.02, 0.11, 0.01],
      adsZ: -0.34,
      rearOffset: 0.16,
      frontOffset: 0.04,
      sightDip: 0.012,
      sightScale: 0.96,
      flashScale: 1.05,
      kickMult: 0.85,
      // Satin black H&K stamped steel + matte polymer grip
      palette: { body: 0x1f242c, metal: 0x333c48, accent: 0x13161b, metalness: 0.68, roughness: 0.4 }
    },
    vector: {
      file: './assets/models/pack/vector.glb' + V,
      len: 0.52,
      flipY: false,
      hipPos: [0.135, -0.115, -0.4],
      hipRot: [0.02, 0.11, 0.01],
      adsZ: -0.34,
      rearOffset: 0.15,
      frontOffset: 0.045,
      sightDip: 0.012,
      sightScale: 0.96,
      flashScale: 1.0,
      kickMult: 0.78,
      // Tactical charcoal + dark tungsten polymer
      palette: { body: 0x2d343e, metal: 0x4b5563, accent: 0x181c22, metalness: 0.42, roughness: 0.52 }
    },
    shotgun: {
      file: './assets/models/pack/mossberg.glb' + V,
      len: 0.76,
      flipY: false,
      hipPos: [0.14, -0.11, -0.44],
      hipRot: [0.02, 0.1, 0.01],
      adsZ: -0.36,
      rearOffset: 0.26,
      frontOffset: 0.04,
      sightDip: 0.008,
      sightScale: 0.95,
      flashScale: 1.75,
      kickMult: 1.85,
      isShotgun: true,
      // Blued shotgun barrel/receiver + classic walnut stock & pump forend
      palette: { body: 0x262d36, metal: 0x3f4a59, accent: 0x6b3d20, metalness: 0.76, roughness: 0.34 }
    },
    autoshotgun: {
      file: './assets/models/pack/autoshotgun.glb' + V,
      len: 0.74,
      flipY: false,
      hipPos: [0.14, -0.11, -0.44],
      hipRot: [0.02, 0.1, 0.01],
      adsZ: -0.36,
      rearOffset: 0.24,
      frontOffset: 0.04,
      sightDip: 0.008,
      sightScale: 0.96,
      flashScale: 1.65,
      kickMult: 1.6,
      isShotgun: true,
      // Matte tactical gunmetal + carbon polymer
      palette: { body: 0x1e242c, metal: 0x475569, accent: 0x12161b, metalness: 0.66, roughness: 0.42 }
    },
    m4a1: {
      file: './assets/models/pack/m4a1.glb' + V,
      len: 0.72,
      flipY: true,
      hipPos: [0.145, -0.12, -0.45],
      hipRot: [0.02, 0.1, 0.01],
      adsZ: -0.36,
      rearOffset: 0.23,
      frontOffset: 0.06,
      sightDip: 0.01,
      sightScale: 1.0,
      flashScale: 1.3,
      kickMult: 1.05,
      // Mil-spec anodized black aluminum + matte rails
      palette: { body: 0x1f252e, metal: 0x3b4454, accent: 0x14181f, metalness: 0.72, roughness: 0.38 }
    },
    ak47: {
      file: './assets/models/pack/ak47.glb' + V,
      len: 0.74,
      flipY: false,
      hipPos: [0.145, -0.115, -0.45],
      hipRot: [0.02, 0.1, 0.01],
      adsZ: -0.36,
      rearOffset: 0.24,
      frontOffset: 0.05,
      sightDip: 0.01,
      sightScale: 1.0,
      flashScale: 1.35,
      kickMult: 1.25,
      // Stamped steel AK receiver + classic reddish Russian hardwood stock/handguard
      palette: { body: 0x222730, metal: 0x3b424f, accent: 0x7c3f1d, metalness: 0.74, roughness: 0.38 }
    },
    scar: {
      file: './assets/models/pack/scar.glb' + V,
      len: 0.75,
      flipY: true,
      hipPos: [0.145, -0.118, -0.45],
      hipRot: [0.02, 0.1, 0.01],
      adsZ: -0.36,
      rearOffset: 0.23,
      frontOffset: 0.055,
      sightDip: 0.01,
      sightScale: 1.0,
      flashScale: 1.45,
      kickMult: 1.38,
      // Iconic FN SCAR-H FDE Desert Tan chassis + matte black barrel/furniture
      palette: { body: 0xb6976c, metal: 0x262c34, accent: 0x8f734e, metalness: 0.28, roughness: 0.56 }
    },
    sniper: {
      file: './assets/models/pack/awp.glb' + V,
      len: 0.86,
      flipY: true,
      hipPos: [0.155, -0.12, -0.46],
      hipRot: [0.02, 0.09, 0.01],
      adsZ: -0.22,
      hideWhenScoped: true,
      flashScale: 1.9,
      kickMult: 2.05,
      isSniper: true,
      // Iconic AWP OD Olive tactical chassis + matte black heavy barrel & optic scope
      palette: { body: 0x41533b, metal: 0x1e242c, accent: 0x2d3a29, metalness: 0.32, roughness: 0.54 }
    }
  };

  class Weapon3DRenderer {
    constructor(canvasEl, onLoaded) {
      this.canvas = canvasEl;
      this.onLoaded = onLoaded || (() => {});
      this.ok = false;
      if (!global.THREE) return;

      const THREE = global.THREE;
      try {
        this.renderer = new THREE.WebGLRenderer({
          canvas: canvasEl,
          alpha: true,
          antialias: false,
          powerPreference: 'high-performance',
          stencil: false
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        this.renderer.setClearColor(0x000000, 0);
        if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.ok = true;
      } catch (_) {
        this.ok = false;
        return;
      }

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(1, window.innerHeight), 0.02, 20);
      this.camera.position.set(0, 0, 0);

      // Clean 2-light PBR rig (60 FPS mobile-friendly + realistic metallic sheen on slides/barrels)
      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.45);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff7ed, 1.55);
      key.position.set(1.4, 2.5, 2.2);
      this.scene.add(key);

      this.muzzleLight = new THREE.PointLight(0xff9d2e, 0, 3.8);
      this.muzzleLight.position.set(0.05, -0.04, -0.6);
      this.scene.add(this.muzzleLight);

      this.swayGroup = new THREE.Group();
      this.weaponPivot = new THREE.Group();
      this.swayGroup.add(this.weaponPivot);
      this.scene.add(this.swayGroup);

      this.models = {};
      this.loadStatus = {};

      // Reusable shell casing pool
      this.shells = [];
      this.shellGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.019, 6);
      this.sniperShellGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.032, 6);
      this.shotgunShellGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.04, 8);
      this.brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.85, roughness: 0.25 });
      this.redHullMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.15, roughness: 0.55 });

      // State
      this.activeId = 'usp';
      this.ads = 0;
      this.adsTarget = 0;
      this.recoilKick = 0;
      this.recoilPitch = 0;
      this.recoilRoll = 0;
      this.muzzleAlpha = 0;
      this.reloading = false;
      this.reloadProgress = 0;
      this.reloadDuration = 1.3;

      // Phone Tilt & Gyroscope Physics
      this.tiltRoll = 0;
      this.tiltPitch = 0;
      this.swayX = 0;
      this.swayY = 0;
      this.targetRoll = 0;
      this.targetPitch = 0;
      this.targetSwayX = 0;
      this.targetSwayY = 0;
      this.bobPhase = 0;
      this.walkEnergy = 0;

      this.loader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
      this.resize(window.innerWidth, window.innerHeight);

      // Load default starter pistol immediately
      this._loadWeapon('usp');
    }

    _makeMuzzleFlash(THREE, x, y, z, scale) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const outerMat = new THREE.MeshBasicMaterial({ color: 0xff8019, transparent: true, opacity: 0, depthWrite: false });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0, transparent: true, opacity: 0, depthWrite: false });
      const c1 = new THREE.Mesh(new THREE.PlaneGeometry(0.14 * scale, 0.036 * scale), outerMat);
      const c2 = new THREE.Mesh(new THREE.PlaneGeometry(0.036 * scale, 0.14 * scale), outerMat);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.024 * scale, 6, 6), coreMat);
      g.add(c1, c2, core);
      g.visible = false;
      return g;
    }

    // Apply rich, distinctive PBR firearm finishes to each submesh of the converted FBX->GLB model
    _applyTacticalMaterials(THREE, id, sceneObj, palette) {
      const bodyMat = new THREE.MeshStandardMaterial({
        color: palette.body,
        metalness: palette.metalness,
        roughness: palette.roughness
      });
      const metalMat = new THREE.MeshStandardMaterial({
        color: palette.metal,
        metalness: Math.min(0.88, palette.metalness + 0.16),
        roughness: Math.max(0.22, palette.roughness - 0.08)
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: palette.accent,
        metalness: (id === 'ak47' || id === 'mossberg' || id === 'shotgun' || id === 'm1911') ? 0.12 : 0.25,
        roughness: (id === 'ak47' || id === 'mossberg' || id === 'shotgun' || id === 'm1911') ? 0.68 : 0.58
      });

      sceneObj.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.frustumCulled = false;
        const name = (obj.name || '').toLowerCase();

        if (name.includes('cylinder')) {
          // Barrels, scopes, bolts, muzzle tubes
          obj.material = metalMat;
        } else if (id === 'm1911' && (name === 'cube.001' || name === 'cube.005')) {
          // Walnut grip panels on 1911
          obj.material = accentMat;
        } else if (id === 'm1911' && name === 'cube.002') {
          // Brushed stainless slide on 1911
          obj.material = metalMat;
        } else if (id === 'usp' && name === 'cube') {
          // Gunmetal slide on USP
          obj.material = metalMat;
        } else if (id === 'ak47' && name === 'cube.002') {
          // Classic Russian wood stock & handguard on AK-47
          obj.material = accentMat;
        } else if (id === 'shotgun' && (name === 'cube.005' || name === 'cube.002')) {
          // Walnut stock & pump forend on Mossberg 500
          obj.material = accentMat;
        } else if (id === 'scar' && (name === 'cube.002' || name === 'cube.001')) {
          // Matte black magazine & rail accents on SCAR-H
          obj.material = metalMat;
        } else if (id === 'sniper' && (name === 'cube.004' || name === 'cube.006' || name === 'cube.002')) {
          // Matte black mag, mount rings & hardware on AWP
          obj.material = metalMat;
        } else if (name.endsWith('.001') || name.endsWith('.004') || name.endsWith('.006')) {
          obj.material = accentMat;
        } else {
          obj.material = bodyMat;
        }
      });
    }

    // Adds crisp 3D tactical 3-dot iron sights (rear U-notch + glowing tritium green front post) directly on top of the slide/rail!
    _addIronSights(THREE, root, rearZ, frontZ, topY, widthScale) {
      const s = widthScale || 1.0;
      const sightMat = new THREE.MeshStandardMaterial({ color: 0x0f131a, metalness: 0.72, roughness: 0.34 });
      const rearDotMat = new THREE.MeshBasicMaterial({ color: 0xe2f8ff });
      const frontDotMat = new THREE.MeshBasicMaterial({ color: 0x39ff14 });

      const g = new THREE.Group();
      const notchHalf = 0.0062 * s;
      const postW = 0.0048 * s;
      const postH = 0.0074 * s;
      const postD = 0.009 * s;
      const rearL = new THREE.Mesh(new THREE.BoxGeometry(postW, postH, postD), sightMat);
      rearL.position.set(-notchHalf - postW * 0.5, topY + postH * 0.42, rearZ);
      const rearR = new THREE.Mesh(new THREE.BoxGeometry(postW, postH, postD), sightMat);
      rearR.position.set(notchHalf + postW * 0.5, topY + postH * 0.42, rearZ);

      const dotGeo = new THREE.BoxGeometry(0.0022 * s, 0.0022 * s, 0.0012);
      const rDotL = new THREE.Mesh(dotGeo, rearDotMat);
      rDotL.position.set(-notchHalf - postW * 0.5, topY + postH * 0.48, rearZ + postD * 0.52);
      const rDotR = new THREE.Mesh(dotGeo, rearDotMat);
      rDotR.position.set(notchHalf + postW * 0.5, topY + postH * 0.48, rearZ + postD * 0.52);

      const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.0032 * s, 0.0086 * s, 0.009 * s), sightMat);
      frontPost.position.set(0, topY + 0.0041 * s, frontZ);
      const fDot = new THREE.Mesh(new THREE.BoxGeometry(0.0024 * s, 0.0024 * s, 0.0014), frontDotMat);
      fDot.position.set(0, topY + 0.0056 * s, frontZ + 0.0048 * s);

      g.add(rearL, rearR, rDotL, rDotR, frontPost, fDot);
      root.add(g);
      return topY + 0.0053 * s;
    }

    _loadWeapon(id) {
      const key = MODEL_SPECS[id] ? id : 'usp';
      if (!this.loader || this.models[key] || this.loadStatus[key] === 'loading') return;
      this.loadStatus[key] = 'loading';
      const spec = MODEL_SPECS[key];
      const THREE = global.THREE;

      this.loader.load(
        spec.file,
        (gltf) => {
          const raw = gltf.scene;
          this._applyTacticalMaterials(THREE, key, raw, spec.palette);

          // Step 1: Assimp GLB node matrices already convert Blender Z-up -> Three.js Y-up (+Y up, -Z forward).
          // Only apply 180 deg Y flip for models whose barrel points toward +Z!
          const oriented = new THREE.Group();
          oriented.add(raw);
          if (spec.flipY) oriented.rotation.y = Math.PI;

          // Step 2: Center & normalize exact length along Z so every firearm has realistic real-world scale!
          oriented.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(oriented);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const scale = spec.len / maxDim;

          const norm = new THREE.Group();
          oriented.position.sub(center);
          norm.add(oriented);
          norm.scale.setScalar(scale);

          const root = new THREE.Group();
          root.add(norm);
          root.updateMatrixWorld(true);

          const fBox = new THREE.Box3().setFromObject(norm);
          const topY = fBox.max.y - (spec.sightDip || 0.008);

          let sightY = topY;
          if (!spec.hideWhenScoped) {
            sightY = this._addIronSights(
              THREE,
              root,
              fBox.max.z - (spec.rearOffset || 0.16),
              fBox.min.z + (spec.frontOffset || 0.04),
              topY,
              spec.sightScale || 1.0
            );
          }

          const flash = this._makeMuzzleFlash(THREE, 0, topY - 0.02, fBox.min.z - 0.04, spec.flashScale || 1.2);
          root.add(flash);

          root.visible = this.activeId === key;
          this.weaponPivot.add(root);

          this.models[key] = {
            root,
            flash,
            spec,
            ejectPos: new THREE.Vector3(0.036, topY - 0.015, -0.02),
            hipPos: new THREE.Vector3(spec.hipPos[0], spec.hipPos[1], spec.hipPos[2]),
            hipRot: new THREE.Euler(spec.hipRot[0], spec.hipRot[1], spec.hipRot[2]),
            adsPos: new THREE.Vector3(0.0, -sightY, spec.adsZ || -0.34),
            adsRot: new THREE.Euler(0, 0, 0),
            hideWhenScoped: Boolean(spec.hideWhenScoped)
          };

          this.loadStatus[key] = 'ready';
          this.setWeapon(this.activeId);
          this.onLoaded(key);
        },
        undefined,
        () => {
          this.loadStatus[key] = 'error';
        }
      );
    }

    preloadAll() {
      Object.keys(MODEL_SPECS).forEach((id) => this._loadWeapon(id));
    }

    setWeapon(id) {
      const key = MODEL_SPECS[id] ? id : 'usp';
      this.activeId = key;
      if (!this.ok) return;
      if (!this.models[key]) this._loadWeapon(key);

      const showKey = this.models[key] ? key : (this.models.usp ? 'usp' : Object.keys(this.models)[0]);
      Object.entries(this.models).forEach(([k, m]) => {
        m.root.visible = k === showKey;
      });
      this.reloading = false;
      this.reloadProgress = 0;
    }

    setAds(active) { this.adsTarget = active ? 1 : 0; }
    setSlideLocked() {}

    // Tactical Cover Lean / Peek (LEFT/RIGHT ONLY — zero vertical pitch tilt!)
    // leanRad > 0 = lean/peek RIGHT (clockwise); leanRad < 0 = lean/peek LEFT (counter-clockwise)
    setPhoneTilt(leanRad, _unusedPitch, swayX, _unusedSwayY, walkAccel) {
      this.targetRoll = Math.max(-0.85, Math.min(0.85, leanRad || 0));
      this.targetPitch = 0; // Never tilt weapon vertically up/down!
      this.targetSwayX = Math.max(-0.08, Math.min(0.08, swayX || 0));
      this.targetSwayY = 0;
      if (walkAccel > 0.5) this.walkEnergy = Math.min(1, this.walkEnergy + walkAccel * 0.14);
    }

    triggerShot() {
      if (!this.ok) return;
      const THREE = global.THREE;
      const m = this.models[this.activeId] || this.models.usp || Object.values(this.models)[0];
      if (!m) return;

      const spec = m.spec || {};
      const kickMult = spec.kickMult || 1.0;
      const adsDamp = this.ads > 0.5 ? 0.5 : 1.0;

      this.recoilKick = Math.min(0.14, this.recoilKick + 0.042 * kickMult * adsDamp);
      this.recoilPitch = Math.min(0.42, this.recoilPitch + 0.135 * kickMult * adsDamp);
      this.recoilRoll = (Math.random() - 0.5) * 0.065 * kickMult * adsDamp;

      this.muzzleAlpha = 1.0;
      m.flash.visible = true;
      m.flash.rotation.z = Math.random() * Math.PI * 2;
      this.muzzleLight.intensity = (spec.isShotgun || spec.isSniper) ? 8.5 : 5.5;

      if (this.shells.length < 5) {
        const geo = spec.isShotgun ? this.shotgunShellGeo : (spec.isSniper ? this.sniperShellGeo : this.shellGeo);
        const shell = new THREE.Mesh(geo, spec.isShotgun ? this.redHullMat : this.brassMat);
        const worldEject = m.ejectPos.clone();
        m.root.localToWorld(worldEject);
        shell.position.copy(worldEject);
        shell.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        this.scene.add(shell);
        this.shells.push({ mesh: shell, vx: 0.72 + Math.random() * 0.4, vy: 0.62 + Math.random() * 0.35, vz: 0.2, rx: 12, ry: 10, life: 0.65 });
      }
    }

    triggerReload(durationSec) {
      if (!this.ok) return;
      this.reloading = true;
      this.reloadProgress = 0;
      this.reloadDuration = durationSec || 1.35;
    }

    resize(w, h) {
      if (!this.ok) return;
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    update(dt) {
      if (!this.ok) return;
      const m = this.models[this.activeId] || this.models.usp || Object.values(this.models)[0];
      if (!m) { this.renderer.clear(); return; }

      const targetAds = this.reloading ? 0 : this.adsTarget;
      this.ads += (targetAds - this.ads) * Math.min(1, dt * 13);

      if (m.hideWhenScoped) {
        m.root.visible = this.ads < 0.72;
      }

      const targetFov = 46 - this.ads * 10;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 13);
        this.camera.updateProjectionMatrix();
      }

      // Responsive proportional cover lean smoothing (LEFT/RIGHT only!)
      const tiltLerp = Math.min(1, dt * 12);
      this.tiltRoll += (this.targetRoll - this.tiltRoll) * tiltLerp;
      this.tiltPitch = 0;
      this.swayX += (this.targetSwayX - this.swayX) * Math.min(1, dt * 10);
      this.targetSwayX *= Math.pow(0.08, dt);
      this.walkEnergy = Math.max(0, this.walkEnergy - dt * 1.6);

      const breathAmp = 1 - this.ads * 0.8;
      this.bobPhase += dt * (2.0 + this.walkEnergy * 6.0);
      const bx = Math.sin(this.bobPhase * 0.7) * 0.0032 * breathAmp + Math.cos(this.bobPhase * 1.4) * 0.0055 * this.walkEnergy;
      const by = Math.cos(this.bobPhase * 1.3) * 0.0028 * breathAmp + Math.abs(Math.sin(this.bobPhase * 1.4)) * 0.0085 * this.walkEnergy;

      this.recoilKick = Math.max(0, this.recoilKick - dt * 0.62);
      this.recoilPitch = Math.max(0, this.recoilPitch - dt * 2.0);
      this.recoilRoll *= Math.pow(0.01, dt);

      let relRoll = 0, relPitch = 0, relY = 0;
      if (this.reloading) {
        this.reloadProgress += dt / this.reloadDuration;
        if (this.reloadProgress >= 1) { this.reloading = false; this.reloadProgress = 0; }
        else {
          const curve = Math.sin(this.reloadProgress * Math.PI);
          relRoll = curve * 0.65;
          relPitch = -curve * 0.24;
          relY = -curve * 0.08;
        }
      }

      const portraitShift = this.camera.aspect < 0.85 ? -0.04 : 0;
      const hx = m.hipPos.x + portraitShift;
      const px = hx + (m.adsPos.x - hx) * this.ads;
      const py = m.hipPos.y + (m.adsPos.y - m.hipPos.y) * this.ads;
      const pz = m.hipPos.z + (m.adsPos.z - m.hipPos.z) * this.ads;

      const rx = m.hipRot.x + (m.adsRot.x - m.hipRot.x) * this.ads;
      const ry = m.hipRot.y + (m.adsRot.y - m.hipRot.y) * this.ads;
      const rz = m.hipRot.z + (m.adsRot.z - m.hipRot.z) * this.ads;

      // Apply tactical cover lean on swayGroup (pivots around optical center (0,0,0)!):
      // +tiltRoll = lean/peek RIGHT (clockwise Z rotation + slight right shift);
      // -tiltRoll = lean/peek LEFT (counter-clockwise Z rotation + slight left shift).
      // Works proportionally in BOTH hipfire AND ADS (iron sight dot stays centered on target while gun cants!).
      const leanAngle = this.tiltRoll * (1 - this.ads * 0.15);
      const leanPeekX = this.tiltRoll * (0.085 * (1 - this.ads * 0.65));
      this.swayGroup.position.set(leanPeekX, 0, 0);
      this.swayGroup.rotation.set(0, 0, -leanAngle);

      const swayDamp = 1 - this.ads * 0.86;
      this.weaponPivot.position.set(
        px + bx + this.swayX * swayDamp,
        py + by + relY - this.recoilKick * 0.08,
        pz + this.recoilKick
      );

      this.weaponPivot.rotation.set(
        rx + this.recoilPitch + relPitch,
        ry - this.swayX * 1.2 * swayDamp,
        rz + relRoll + this.recoilRoll - this.swayX * 0.6 * swayDamp
      );

      if (this.muzzleAlpha > 0) {
        this.muzzleAlpha = Math.max(0, this.muzzleAlpha - dt * 26);
        m.flash.children.forEach((c) => { if (c.material) c.material.opacity = this.muzzleAlpha; });
        this.muzzleLight.intensity = this.muzzleAlpha * 5.8;
        if (this.muzzleAlpha <= 0.01) m.flash.visible = false;
      }

      for (let i = this.shells.length - 1; i >= 0; i--) {
        const s = this.shells[i];
        s.life -= dt;
        if (s.life <= 0) { this.scene.remove(s.mesh); this.shells.splice(i, 1); continue; }
        s.vy -= 4.8 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.rotation.x += s.rx * dt;
        s.mesh.rotation.y += s.ry * dt;
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  global.Weapon3DRenderer = Weapon3DRenderer;
})(window);
