// Three.js Real GLB 3D First-Person Firearms + Tactical Gloved Hands + True ADS Iron Sights + Phone Tilt Physics
// Bundled Assets: Quaternius CC0 viewmodel.glb (Pistol + M4A1 + First-Person Arms), MIT AK-47 & Shotgun GLBs
(function (global) {
  'use strict';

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
          antialias: true,
          powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setClearColor(0x000000, 0);
        if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.18;
        this.ok = true;
      } catch (_) {
        this.ok = false;
        return;
      }

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / Math.max(1, window.innerHeight), 0.015, 25);
      this.camera.position.set(0, 0, 0);

      // Balanced studio + outdoor daylight lighting for real PBR GLB models over live camera
      const hemi = new THREE.HemisphereLight(0xffffff, 0x475569, 1.35);
      this.scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xfff7ed, 1.65);
      sun.position.set(1.8, 3.0, 2.2);
      this.scene.add(sun);

      const frontFill = new THREE.DirectionalLight(0xe2e8f0, 1.05);
      frontFill.position.set(-0.5, 0.7, 2.5);
      this.scene.add(frontFill);

      const rim = new THREE.DirectionalLight(0x93c5fd, 0.75);
      rim.position.set(-2.0, 1.5, -1.6);
      this.scene.add(rim);

      this.muzzleLight = new THREE.PointLight(0xff9d2e, 0, 4.2);
      this.muzzleLight.position.set(0.05, -0.04, -0.7);
      this.scene.add(this.muzzleLight);

      // Hierarchy: swayGroup -> weaponPivot -> per-weapon root
      this.swayGroup = new THREE.Group();
      this.weaponPivot = new THREE.Group();
      this.swayGroup.add(this.weaponPivot);
      this.scene.add(this.swayGroup);

      this.models = {};
      this.lazyStatus = { ak47: 'idle', shotgun: 'idle' };

      // Dynamic brass casings & smoke particles
      this.shells = [];
      this.smokes = [];
      this.shellGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.019, 8);
      this.shotgunShellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.042, 10);
      this.smokeGeo = new THREE.SphereGeometry(0.032, 8, 8);
      this.brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.88, roughness: 0.22 });
      this.redHullMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.15, roughness: 0.55 });

      // State
      this.activeId = 'glock';
      this.ads = 0;
      this.adsTarget = 0;
      this.recoilKick = 0;
      this.recoilPitch = 0;
      this.recoilRoll = 0;
      this.muzzleAlpha = 0;
      this.reloading = false;
      this.reloadProgress = 0;
      this.reloadDuration = 1.3;

      // Phone Tilt & Gyroscope Inertia Physics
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

      // Load real CC0 GLB Viewmodel immediately!
      this.loader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
      this._loadCoreViewmodel(THREE);

      this.resize(window.innerWidth, window.innerHeight);
    }

    _makeMuzzleFlash(THREE, x, y, z, scale) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const outerMat = new THREE.MeshBasicMaterial({ color: 0xff8019, transparent: true, opacity: 0, depthWrite: false });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0, transparent: true, opacity: 0, depthWrite: false });

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.032 * scale, 0.16 * scale, 5), outerMat);
      cone.rotation.x = -Math.PI * 0.5;
      cone.position.z = -0.07 * scale;
      const c1 = new THREE.Mesh(new THREE.PlaneGeometry(0.14 * scale, 0.036 * scale), outerMat.clone());
      const c2 = new THREE.Mesh(new THREE.PlaneGeometry(0.036 * scale, 0.14 * scale), outerMat.clone());
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.026 * scale, 8, 8), coreMat);
      g.add(cone, c1, c2, core);
      g.visible = false;
      return g;
    }

    _styleRealMeshes(root) {
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.frustumCulled = false;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!m) return;
            if (m.roughness !== undefined) m.roughness = Math.min(0.85, Math.max(0.28, m.roughness));
            if (m.metalness !== undefined && m.metalness > 0.4) m.metalness = Math.min(0.82, m.metalness);
            m.needsUpdate = true;
          });
        }
      });
    }

    _loadCoreViewmodel(THREE) {
      if (!this.loader) return;
      this.loader.load(
        './assets/models/viewmodel.glb',
        (gltf) => {
          const src = gltf.scene;
          const pistolNode = src.getObjectByName('VM_PistolRoot');
          const rifleNode = src.getObjectByName('VM_RifleRoot');

          // 1. REAL 3D PISTOL + REAL 3D FIRST-PERSON ARMS/GLOVES (CC0 Quaternius)
          if (pistolNode) {
            const root = new THREE.Group();
            const holder = new THREE.Group();
            // Babylon (+Z forward) -> Three.js (-Z forward): rotate 180 deg around Y
            holder.rotation.y = Math.PI;
            holder.add(pistolNode);
            this._styleRealMeshes(holder);
            root.add(holder);

            // Exact muzzle position after 180° Y flip: (0, -0.031, -0.36)
            const flash = this._makeMuzzleFlash(THREE, 0, -0.028, -0.37, 1.0);
            root.add(flash);

            root.visible = this.activeId === 'glock';
            this.weaponPivot.add(root);
            this.models.glock = {
              root,
              flash,
              ejectPos: new THREE.Vector3(0.035, -0.02, -0.22),
              // Hipfire: realistic right-hand tactical stance with gloved hands framed cleanly
              hipPos: new THREE.Vector3(0.11, -0.01, -0.09),
              hipRot: new THREE.Euler(0.02, 0.1, 0.02),
              // ADS (MIRAR): pulled back cleanly so you aim right over the real 3D iron sights!
              adsPos: new THREE.Vector3(0.0, -0.024, -0.11),
              adsRot: new THREE.Euler(0, 0, 0)
            };
          }

          // 2. REAL 3D M4A1 CARBINE + REAL 3D FIRST-PERSON ARMS/GLOVES (CC0 Quaternius)
          if (rifleNode) {
            const root = new THREE.Group();
            const holder = new THREE.Group();
            holder.rotation.y = Math.PI;
            holder.add(rifleNode);
            this._styleRealMeshes(holder);
            root.add(holder);

            const flash = this._makeMuzzleFlash(THREE, 0, -0.072, -0.65, 1.35);
            root.add(flash);

            root.visible = this.activeId === 'm4a1';
            this.weaponPivot.add(root);
            this.models.m4a1 = {
              root,
              flash,
              ejectPos: new THREE.Vector3(0.045, -0.072, -0.22),
              hipPos: new THREE.Vector3(0.12, -0.02, -0.12),
              hipRot: new THREE.Euler(0.02, 0.08, 0.01),
              // ADS (MIRAR): clean sight picture down the top Picatinny rail & front sight post!
              adsPos: new THREE.Vector3(0.0, -0.022, -0.24),
              adsRot: new THREE.Euler(0, 0, 0)
            };
          }

          this.setWeapon(this.activeId);
          this.onLoaded('core');
        },
        undefined,
        () => {}
      );
    }

    _lazyLoadExtraWeapon(id) {
      if (!this.loader || this.models[id] || this.lazyStatus[id] === 'loading') return;
      this.lazyStatus[id] = 'loading';
      const THREE = global.THREE;
      const file = id === 'ak47' ? './assets/models/ak47.glb' : './assets/models/shotgun.glb';

      this.loader.load(
        file,
        (gltf) => {
          const obj = gltf.scene;
          this._styleRealMeshes(obj);

          // Auto-normalize arbitrary GLB scale & center so barrel points cleanly down -Z
          const box = new THREE.Box3().setFromObject(obj);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const targetLen = id === 'shotgun' ? 0.78 : 0.72;
          const scale = targetLen / maxDim;

          const norm = new THREE.Group();
          obj.position.sub(center);
          norm.add(obj);
          norm.scale.setScalar(scale);

          // Orient longest axis down -Z (away from camera)
          if (size.x >= size.z && size.x >= size.y) {
            norm.rotation.y = Math.PI * 0.5;
          } else if (id === 'shotgun') {
            norm.rotation.y = Math.PI;
          }

          const root = new THREE.Group();
          root.add(norm);

          // Add subtle dark tactical gloved support grip underneath standalone weapon GLBs
          const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.72, metalness: 0.12 });
          const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.095), gloveMat);
          rHand.position.set(0.025, -0.1, 0.18);
          const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.085, 0.105), gloveMat);
          lHand.position.set(-0.032, -0.055, -0.14);
          root.add(rHand, lHand);

          const flash = this._makeMuzzleFlash(THREE, 0, 0.02, -targetLen * 0.54, id === 'shotgun' ? 1.8 : 1.35);
          root.add(flash);

          root.visible = this.activeId === id;
          this.weaponPivot.add(root);

          this.models[id] = {
            root,
            flash,
            ejectPos: new THREE.Vector3(0.04, 0.02, -0.04),
            hipPos: new THREE.Vector3(0.15, -0.14, -0.44),
            hipRot: new THREE.Euler(0.02, 0.1, 0.01),
            adsPos: new THREE.Vector3(0.0, -0.072, -0.32),
            adsRot: new THREE.Euler(0, 0, 0)
          };
          this.lazyStatus[id] = 'ready';
          this.setWeapon(this.activeId);
          this.onLoaded(id);
        },
        undefined,
        () => { this.lazyStatus[id] = 'error'; }
      );
    }

    setWeapon(id) {
      this.activeId = id;
      if (!this.ok) return;
      if ((id === 'ak47' || id === 'shotgun') && !this.models[id]) {
        this._lazyLoadExtraWeapon(id);
      }
      // Show target model if ready, otherwise keep M4/Glock visible while extra GLB streams in
      const showKey = this.models[id] ? id : (this.models.m4a1 ? 'm4a1' : 'glock');
      Object.entries(this.models).forEach(([k, m]) => {
        m.root.visible = k === showKey;
      });
      this.reloading = false;
      this.reloadProgress = 0;
    }

    setAds(active) {
      this.adsTarget = active ? 1 : 0;
    }

    setSlideLocked() {}

    setPhoneTilt(rollRad, pitchRad, swayX, swayY, walkAccel) {
      this.targetRoll = Math.max(-0.9, Math.min(0.9, rollRad));
      this.targetPitch = Math.max(-0.38, Math.min(0.38, pitchRad));
      this.targetSwayX = Math.max(-0.14, Math.min(0.14, swayX));
      this.targetSwayY = Math.max(-0.1, Math.min(0.1, swayY));
      if (walkAccel > 0.5) {
        this.walkEnergy = Math.min(1, this.walkEnergy + walkAccel * 0.16);
      }
    }

    triggerShot() {
      if (!this.ok) return;
      const THREE = global.THREE;
      const m = this.models[this.activeId] || this.models.glock || this.models.m4a1;
      if (!m) return;

      const kickMult = this.activeId === 'shotgun' ? 1.85 : this.activeId === 'ak47' ? 1.3 : this.activeId === 'm4a1' ? 1.1 : 1.0;
      const adsDamp = this.ads > 0.5 ? 0.52 : 1.0;

      this.recoilKick = Math.min(0.14, this.recoilKick + 0.048 * kickMult * adsDamp);
      this.recoilPitch = Math.min(0.42, this.recoilPitch + 0.15 * kickMult * adsDamp);
      this.recoilRoll = (Math.random() - 0.5) * 0.08 * kickMult * adsDamp;

      // Muzzle flash burst
      this.muzzleAlpha = 1.0;
      m.flash.visible = true;
      m.flash.rotation.z = Math.random() * Math.PI * 2;
      this.muzzleLight.intensity = this.activeId === 'shotgun' ? 9.0 : 6.0;

      // Eject 3D brass casing / shotgun hull
      const isShotgun = this.activeId === 'shotgun';
      const shell = new THREE.Mesh(isShotgun ? this.shotgunShellGeo : this.shellGeo, isShotgun ? this.redHullMat : this.brassMat);
      const worldEject = m.ejectPos.clone();
      m.root.localToWorld(worldEject);
      shell.position.copy(worldEject);
      shell.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(shell);
      this.shells.push({
        mesh: shell,
        vx: 0.72 + Math.random() * 0.45,
        vy: 0.62 + Math.random() * 0.42,
        vz: 0.22 + Math.random() * 0.2,
        rx: 12 + Math.random() * 14,
        ry: 10 + Math.random() * 14,
        life: 0.85
      });

      // Gunsmoke puff
      const puffMat = new THREE.MeshBasicMaterial({ color: 0xd1d5db, transparent: true, opacity: 0.24, depthWrite: false });
      const puff = new THREE.Mesh(this.smokeGeo, puffMat);
      const worldFlash = m.flash.position.clone();
      m.root.localToWorld(worldFlash);
      puff.position.copy(worldFlash);
      this.scene.add(puff);
      this.smokes.push({ mesh: puff, vy: 0.24, life: 0.55 });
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
      const m = this.models[this.activeId] || this.models.glock || this.models.m4a1;
      if (!m) {
        this.renderer.clear();
        return;
      }

      // Smooth ADS eye-level aiming transition (MIRAR!)
      const targetAds = this.reloading ? 0 : this.adsTarget;
      this.ads += (targetAds - this.ads) * Math.min(1, dt * 12);

      // Subtle FOV zoom when aiming down sights
      const targetFov = 50 - this.ads * 11;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 12);
        this.camera.updateProjectionMatrix();
      }

      // Phone Tilt & Gyro Sway Springs
      const tiltLerp = Math.min(1, dt * 10);
      this.tiltRoll += (this.targetRoll - this.tiltRoll) * tiltLerp;
      this.tiltPitch += (this.targetPitch - this.tiltPitch) * tiltLerp;
      this.swayX += (this.targetSwayX - this.swayX) * Math.min(1, dt * 9);
      this.swayY += (this.targetSwayY - this.swayY) * Math.min(1, dt * 9);
      this.targetSwayX *= Math.pow(0.08, dt);
      this.targetSwayY *= Math.pow(0.08, dt);
      this.walkEnergy = Math.max(0, this.walkEnergy - dt * 1.6);

      // Natural breathing + footstep bob (steadiest when aiming!)
      const breathAmp = 1 - this.ads * 0.78;
      this.bobPhase += dt * (2.0 + this.walkEnergy * 6.5);
      const bx = Math.sin(this.bobPhase * 0.7) * 0.004 * breathAmp + Math.cos(this.bobPhase * 1.4) * 0.007 * this.walkEnergy;
      const by = Math.cos(this.bobPhase * 1.3) * 0.0032 * breathAmp + Math.abs(Math.sin(this.bobPhase * 1.4)) * 0.01 * this.walkEnergy;

      // Recoil recovery
      this.recoilKick = Math.max(0, this.recoilKick - dt * 0.62);
      this.recoilPitch = Math.max(0, this.recoilPitch - dt * 2.0);
      this.recoilRoll *= Math.pow(0.01, dt);

      // Reload tilt & dip animation
      let relRoll = 0, relPitch = 0, relY = 0;
      if (this.reloading) {
        this.reloadProgress += dt / this.reloadDuration;
        if (this.reloadProgress >= 1) {
          this.reloading = false;
          this.reloadProgress = 0;
        } else {
          const curve = Math.sin(this.reloadProgress * Math.PI);
          relRoll = curve * 0.65;
          relPitch = -curve * 0.25;
          relY = -curve * 0.085;
        }
      }

      // Interpolate Hip <-> ADS position & rotation
      const portraitShift = this.camera.aspect < 0.85 ? -0.045 : 0;
      const hx = m.hipPos.x + portraitShift;
      const px = hx + (m.adsPos.x - hx) * this.ads;
      const py = m.hipPos.y + (m.adsPos.y - m.hipPos.y) * this.ads;
      const pz = m.hipPos.z + (m.adsPos.z - m.hipPos.z) * this.ads;

      const rx = m.hipRot.x + (m.adsRot.x - m.hipRot.x) * this.ads;
      const ry = m.hipRot.y + (m.adsRot.y - m.hipRot.y) * this.ads;
      const rz = m.hipRot.z + (m.adsRot.z - m.hipRot.z) * this.ads;

      this.weaponPivot.position.set(
        px + bx + this.swayX * (1 - this.ads * 0.6),
        py + by + relY + this.swayY * (1 - this.ads * 0.6) - this.recoilKick * 0.1,
        pz + this.recoilKick
      );

      // Apply authentic physical phone tilt canting (inclinação ao virar o celular!)
      const rollEffect = this.tiltRoll * (1 - this.ads * 0.45);
      const pitchEffect = this.tiltPitch * (1 - this.ads * 0.55);

      this.weaponPivot.rotation.set(
        rx + this.recoilPitch + relPitch + pitchEffect + this.swayY * 1.3,
        ry - this.swayX * 1.6,
        rz + rollEffect + relRoll + this.recoilRoll - this.swayX * 1.1
      );

      // Muzzle flash decay
      if (this.muzzleAlpha > 0) {
        this.muzzleAlpha = Math.max(0, this.muzzleAlpha - dt * 24);
        m.flash.children.forEach((c) => { if (c.material) c.material.opacity = this.muzzleAlpha; });
        this.muzzleLight.intensity = this.muzzleAlpha * 6.5;
        if (this.muzzleAlpha <= 0.01) m.flash.visible = false;
      }

      // Ejecting shells physics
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

      // Gunsmoke puffs
      for (let i = this.smokes.length - 1; i >= 0; i--) {
        const p = this.smokes[i];
        p.life -= dt;
        if (p.life <= 0) { this.scene.remove(p.mesh); p.mesh.material.dispose(); this.smokes.splice(i, 1); continue; }
        p.mesh.position.y += p.vy * dt;
        p.mesh.scale.multiplyScalar(1 + dt * 2.1);
        p.mesh.material.opacity = (p.life / 0.55) * 0.22;
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  global.Weapon3DRenderer = Weapon3DRenderer;
})(window);
