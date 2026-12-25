// Three.js Real GLB 3D Firearms (Pistola 9mm, M4A1, AK-47, Shotgun 12, Bolt-Action Sniper) + True ADS + Phone Tilt Physics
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

      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.35);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff7ed, 1.45);
      key.position.set(1.2, 2.4, 2.2);
      this.scene.add(key);

      this.muzzleLight = new THREE.PointLight(0xff9d2e, 0, 3.6);
      this.muzzleLight.position.set(0.05, -0.04, -0.6);
      this.scene.add(this.muzzleLight);

      this.swayGroup = new THREE.Group();
      this.weaponPivot = new THREE.Group();
      this.swayGroup.add(this.weaponPivot);
      this.scene.add(this.swayGroup);

      this.models = {};
      this.lazyStatus = { ak47: 'idle', shotgun: 'idle' };

      // Reusable shell & muzzle materials
      this.shells = [];
      this.shellGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.019, 6);
      this.sniperShellGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.032, 6);
      this.shotgunShellGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.04, 8);
      this.brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.85, roughness: 0.25 });
      this.redHullMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.15, roughness: 0.55 });

      // State
      this.activeId = 'glock';
      this.ads = 0;
      this.adsTarget = 0;
      this.recoilKick = 0;
      this.recoilPitch = 0;
      this.recoilRoll = 0;
      this.boltPhase = 0;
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

      // Build Bolt-Action Tactical Sniper immediately (zero extra network wait!)
      this.models.sniper = this._buildBoltActionSniper(THREE);
      this.models.sniper.root.visible = false;
      this.weaponPivot.add(this.models.sniper.root);

      this.loader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
      this._loadCoreViewmodel(THREE);
      this.resize(window.innerWidth, window.innerHeight);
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

    // High-detail Bolt-Action Tactical Sniper Rifle (AWP / M24 style with elevated optical scope & moving bolt handle)
    _buildBoltActionSniper(THREE) {
      const root = new THREE.Group();
      const chassisMat = new THREE.MeshStandardMaterial({ color: 0x3a4738, metalness: 0.18, roughness: 0.68 });
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.78, roughness: 0.3 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x161a20, metalness: 0.45, roughness: 0.55 });
      const lensMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.9, roughness: 0.12 });

      // Tactical rifle chassis & forend
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.056, 0.48), chassisMat);
      chassis.position.set(0, -0.022, -0.06);
      root.add(chassis);

      // Rear stock + cheek rest
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.075, 0.24), chassisMat);
      stock.position.set(0, -0.034, 0.24);
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.022, 0.14), darkMat);
      cheek.position.set(0, 0.008, 0.21);
      root.add(stock, cheek);

      // Grip & detachable 5-round box magazine
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.054), darkMat);
      grip.position.set(0, -0.095, 0.11);
      grip.rotation.x = 0.25;
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.095, 0.078), steelMat);
      mag.position.set(0, -0.088, -0.04);
      root.add(grip, mag);

      // Steel receiver & long heavy fluted barrel + muzzle brake
      const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), steelMat);
      receiver.rotation.x = Math.PI * 0.5;
      receiver.position.set(0, 0.012, -0.02);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.58, 10), steelMat);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.012, -0.43);
      const brake = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.068), darkMat);
      brake.position.set(0, 0.012, -0.73);
      root.add(receiver, barrel, brake);

      // Animated Bolt Handle (cycles up & back after every shot!)
      const bolt = new THREE.Group();
      bolt.position.set(0.02, 0.012, 0.05);
      const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.045, 6), steelMat);
      boltStem.rotation.z = -Math.PI * 0.42;
      boltStem.position.set(0.022, -0.006, 0);
      const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), darkMat);
      boltKnob.position.set(0.042, -0.012, 0);
      bolt.add(boltStem, boltKnob);
      root.add(bolt);

      // Elevated Telescopic Sniper Scope (mount rings + tube + ocular/objective bells + turrets + glass)
      const ring1 = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.018), darkMat);
      ring1.position.set(0, 0.044, 0.02);
      const ring2 = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.018), darkMat);
      ring2.position.set(0, 0.044, -0.11);
      const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.28, 12), darkMat);
      scopeTube.rotation.x = Math.PI * 0.5;
      scopeTube.position.set(0, 0.064, -0.045);
      const ocular = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.019, 0.07, 12), darkMat);
      ocular.rotation.x = Math.PI * 0.5;
      ocular.position.set(0, 0.064, 0.11);
      const objBell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.019, 0.095, 12), darkMat);
      objBell.rotation.x = Math.PI * 0.5;
      objBell.position.set(0, 0.064, -0.21);
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.018, 8), steelMat);
      turret.position.set(0, 0.086, -0.045);
      const rearLens = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), lensMat);
      rearLens.position.set(0, 0.064, 0.146);
      root.add(ring1, ring2, scopeTube, ocular, objBell, turret, rearLens);

      // Folded front bipod legs
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), darkMat);
      legL.rotation.x = Math.PI * 0.5; legL.position.set(-0.028, -0.04, -0.32);
      const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), darkMat);
      legR.rotation.x = Math.PI * 0.5; legR.position.set(0.028, -0.04, -0.32);
      root.add(legL, legR);

      const flash = this._makeMuzzleFlash(THREE, 0, 0.012, -0.79, 1.9);
      root.add(flash);

      return {
        root,
        bolt,
        flash,
        ejectPos: new THREE.Vector3(0.04, 0.02, 0.02),
        hipPos: new THREE.Vector3(0.15, -0.115, -0.44),
        hipRot: new THREE.Euler(0.02, 0.09, 0.01),
        // When scoped (ADS >= 0.72), the 3D sniper smoothly hides into the authentic 2D telescopic scope lens!
        adsPos: new THREE.Vector3(0.0, -0.064, -0.18),
        adsRot: new THREE.Euler(0, 0, 0),
        hideWhenScoped: true
      };
    }

    _styleRealMeshes(root) {
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.frustumCulled = false;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!m) return;
            if (m.roughness !== undefined) m.roughness = Math.min(0.82, Math.max(0.28, m.roughness));
            if (m.metalness !== undefined && m.metalness > 0.4) m.metalness = Math.min(0.8, m.metalness);
            m.needsUpdate = true;
          });
        }
      });
    }

    _wrapNormalizedGun(THREE, meshObj, targetLen, flipY) {
      this._styleRealMeshes(meshObj);
      const wrap = new THREE.Group();
      wrap.add(meshObj);
      wrap.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(wrap);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = targetLen / maxDim;
      const norm = new THREE.Group();
      meshObj.position.sub(center);
      norm.add(meshObj);
      norm.scale.setScalar(scale);

      if (size.x > size.z && size.x >= size.y) {
        norm.rotation.y = flipY ? -Math.PI * 0.5 : Math.PI * 0.5;
      } else if (flipY) {
        norm.rotation.y = Math.PI;
      }
      return norm;
    }

    // Adds crisp 3D tactical 3-dot iron sights (rear U-notch + front sight post) directly on top of the slide/barrel
    // Returns the exact sight-line Y height so ADS aligns dead-straight down the iron sights ("ferrolho da arma")!
    _addIronSights(THREE, root, rearZ, frontZ, topY, widthScale) {
      const s = widthScale || 1.0;
      const sightMat = new THREE.MeshStandardMaterial({ color: 0x11151c, metalness: 0.7, roughness: 0.35 });
      const rearDotMat = new THREE.MeshBasicMaterial({ color: 0xe2f8ff });
      const frontDotMat = new THREE.MeshBasicMaterial({ color: 0x39ff14 }); // crisp tactical tritium green front post

      const g = new THREE.Group();
      // Rear sight left & right posts forming a clean U-notch
      const notchHalf = 0.0062 * s;
      const postW = 0.0048 * s;
      const postH = 0.0072 * s;
      const postD = 0.009 * s;
      const rearL = new THREE.Mesh(new THREE.BoxGeometry(postW, postH, postD), sightMat);
      rearL.position.set(-notchHalf - postW * 0.5, topY + postH * 0.42, rearZ);
      const rearR = new THREE.Mesh(new THREE.BoxGeometry(postW, postH, postD), sightMat);
      rearR.position.set(notchHalf + postW * 0.5, topY + postH * 0.42, rearZ);

      // Luminous tritium rear dots facing the shooter (+Z)
      const dotGeo = new THREE.BoxGeometry(0.0022 * s, 0.0022 * s, 0.0012);
      const rDotL = new THREE.Mesh(dotGeo, rearDotMat);
      rDotL.position.set(-notchHalf - postW * 0.5, topY + postH * 0.48, rearZ + postD * 0.52);
      const rDotR = new THREE.Mesh(dotGeo, rearDotMat);
      rDotR.position.set(notchHalf + postW * 0.5, topY + postH * 0.48, rearZ + postD * 0.52);

      // Front sight blade + crisp luminous tritium center dot
      const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.0032 * s, 0.0085 * s, 0.009 * s), sightMat);
      frontPost.position.set(0, topY + 0.004 * s, frontZ);
      const fDot = new THREE.Mesh(new THREE.BoxGeometry(0.0024 * s, 0.0024 * s, 0.0014), frontDotMat);
      fDot.position.set(0, topY + 0.0056 * s, frontZ + 0.0048 * s);

      g.add(rearL, rearR, rDotL, rDotR, frontPost, fDot);
      root.add(g);

      // Return exact sight-line Y (the center of the tritium dot alignment!)
      return topY + 0.0052 * s;
    }

    _loadCoreViewmodel(THREE) {
      if (!this.loader) return;
      this.loader.load(
        './assets/models/viewmodel.glb',
        (gltf) => {
          const src = gltf.scene;
          const pistolMesh = src.getObjectByName('VM_Pistol');
          const rifleMesh = src.getObjectByName('VM_M4');

          if (pistolMesh) {
            const root = new THREE.Group();
            const gun = this._wrapNormalizedGun(THREE, pistolMesh, 0.32, true);
            gun.rotation.set(0, Math.PI, 0);
            gun.position.set(0, 0.0, -0.02);
            root.add(gun);

            // Compute exact top of slide so ADS looks dead-straight down the pistol slide ("ferrolho")!
            root.updateMatrixWorld(true);
            const pBox = new THREE.Box3().setFromObject(gun);
            const slideTopY = pBox.max.y - 0.005;
            const sightY = this._addIronSights(THREE, root, pBox.max.z - 0.028, pBox.min.z + 0.022, slideTopY, 0.92);

            const flash = this._makeMuzzleFlash(THREE, 0, slideTopY - 0.014, pBox.min.z - 0.04, 0.95);
            root.add(flash);

            root.visible = this.activeId === 'glock';
            this.weaponPivot.add(root);
            this.models.glock = {
              root,
              flash,
              ejectPos: new THREE.Vector3(0.032, slideTopY - 0.01, -0.03),
              hipPos: new THREE.Vector3(0.115, -0.095, -0.37),
              hipRot: new THREE.Euler(0.03, 0.14, 0.02),
              // Exact iron-sight eye alignment: camera looks straight through rear notch onto front post at (0,0)!
              adsPos: new THREE.Vector3(0.0, -sightY, -0.29),
              adsRot: new THREE.Euler(0, 0, 0)
            };
          }

          if (rifleMesh) {
            const root = new THREE.Group();
            const gun = this._wrapNormalizedGun(THREE, rifleMesh, 0.72, true);
            gun.rotation.set(0, Math.PI, 0);
            gun.position.set(0, 0.0, -0.06);
            root.add(gun);

            root.updateMatrixWorld(true);
            const rBox = new THREE.Box3().setFromObject(gun);
            const railTopY = rBox.max.y - 0.012;
            const sightY = this._addIronSights(THREE, root, rBox.max.z - 0.22, rBox.min.z + 0.06, railTopY, 1.05);

            const flash = this._makeMuzzleFlash(THREE, 0, railTopY - 0.045, rBox.min.z - 0.05, 1.3);
            root.add(flash);

            root.visible = this.activeId === 'm4a1';
            this.weaponPivot.add(root);
            this.models.m4a1 = {
              root,
              flash,
              ejectPos: new THREE.Vector3(0.04, railTopY - 0.03, -0.04),
              hipPos: new THREE.Vector3(0.14, -0.115, -0.45),
              hipRot: new THREE.Euler(0.02, 0.1, 0.01),
              adsPos: new THREE.Vector3(0.0, -sightY, -0.36),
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
          const root = new THREE.Group();
          const sceneObj = gltf.scene;

          // Strip detached floating showcase attachments in ak47.glb so the rifle body centers cleanly on X=0
          if (id === 'ak47') {
            ['wrap', 'Mag_Big', 'Sillencer', 'Aim'].forEach((n) => {
              const part = sceneObj.getObjectByName(n);
              if (part && part.parent) part.parent.remove(part);
            });
          }

          const targetLen = id === 'shotgun' ? 0.76 : 0.72;
          const gun = this._wrapNormalizedGun(THREE, sceneObj, targetLen, id === 'shotgun');
          root.add(gun);

          root.updateMatrixWorld(true);
          const gBox = new THREE.Box3().setFromObject(gun);

          // Add a clean curved banana magazine under AK-47 receiver since detached showcase mag was removed
          if (id === 'ak47') {
            const magMat = new THREE.MeshStandardMaterial({ color: 0x222730, metalness: 0.72, roughness: 0.42 });
            const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.135, 0.056), magMat);
            mag.position.set(0, gBox.min.y + 0.035, -0.02);
            mag.rotation.x = -0.22;
            root.add(mag);
          }

          const topY = gBox.max.y - (id === 'shotgun' ? 0.01 : 0.008);
          const sightY = this._addIronSights(
            THREE,
            root,
            gBox.max.z - (id === 'shotgun' ? 0.24 : 0.22),
            gBox.min.z + 0.045,
            topY,
            1.0
          );

          const flash = this._makeMuzzleFlash(THREE, 0, topY - 0.025, gBox.min.z - 0.05, id === 'shotgun' ? 1.7 : 1.3);
          root.add(flash);

          root.visible = this.activeId === id;
          this.weaponPivot.add(root);

          this.models[id] = {
            root,
            flash,
            ejectPos: new THREE.Vector3(0.04, topY - 0.02, -0.04),
            hipPos: new THREE.Vector3(0.14, -0.115, -0.45),
            hipRot: new THREE.Euler(0.02, 0.1, 0.01),
            adsPos: new THREE.Vector3(0.0, -sightY, -0.35),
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

    preloadAll() {
      this._lazyLoadExtraWeapon('ak47');
      this._lazyLoadExtraWeapon('shotgun');
    }

    setWeapon(id) {
      this.activeId = id;
      if (!this.ok) return;
      if ((id === 'ak47' || id === 'shotgun') && !this.models[id]) {
        this._lazyLoadExtraWeapon(id);
      }
      const showKey = this.models[id] ? id : (this.models.m4a1 ? 'm4a1' : 'glock');
      Object.entries(this.models).forEach(([k, m]) => {
        m.root.visible = k === showKey;
      });
      this.reloading = false;
      this.reloadProgress = 0;
      this.boltPhase = 0;
    }

    setAds(active) { this.adsTarget = active ? 1 : 0; }
    setSlideLocked() {}

    setPhoneTilt(rollRad, pitchRad, swayX, swayY, walkAccel) {
      this.targetRoll = Math.max(-0.85, Math.min(0.85, rollRad));
      this.targetPitch = Math.max(-0.35, Math.min(0.35, pitchRad));
      this.targetSwayX = Math.max(-0.12, Math.min(0.12, swayX));
      this.targetSwayY = Math.max(-0.09, Math.min(0.09, swayY));
      if (walkAccel > 0.5) this.walkEnergy = Math.min(1, this.walkEnergy + walkAccel * 0.14);
    }

    triggerShot() {
      if (!this.ok) return;
      const THREE = global.THREE;
      const m = this.models[this.activeId] || this.models.glock || this.models.m4a1;
      if (!m) return;

      const kickMult = this.activeId === 'sniper' ? 2.0 : this.activeId === 'shotgun' ? 1.8 : this.activeId === 'ak47' ? 1.25 : this.activeId === 'm4a1' ? 1.08 : 1.0;
      const adsDamp = this.ads > 0.5 ? 0.5 : 1.0;

      this.recoilKick = Math.min(0.14, this.recoilKick + 0.044 * kickMult * adsDamp);
      this.recoilPitch = Math.min(0.42, this.recoilPitch + 0.14 * kickMult * adsDamp);
      this.recoilRoll = (Math.random() - 0.5) * 0.07 * kickMult * adsDamp;
      if (m.bolt) this.boltPhase = 1.0;

      this.muzzleAlpha = 1.0;
      m.flash.visible = true;
      m.flash.rotation.z = Math.random() * Math.PI * 2;
      this.muzzleLight.intensity = (this.activeId === 'shotgun' || this.activeId === 'sniper') ? 8.5 : 5.5;

      if (this.shells.length < 5) {
        const isShotgun = this.activeId === 'shotgun';
        const isSniper = this.activeId === 'sniper';
        const geo = isShotgun ? this.shotgunShellGeo : (isSniper ? this.sniperShellGeo : this.shellGeo);
        const shell = new THREE.Mesh(geo, isShotgun ? this.redHullMat : this.brassMat);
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
      const m = this.models[this.activeId] || this.models.glock || this.models.m4a1;
      if (!m) { this.renderer.clear(); return; }

      const targetAds = this.reloading ? 0 : this.adsTarget;
      this.ads += (targetAds - this.ads) * Math.min(1, dt * 13);

      // Hide 3D sniper body cleanly once fully zoomed into telescopic scope lens
      if (m.hideWhenScoped) {
        m.root.visible = this.ads < 0.72;
      }

      const targetFov = 46 - this.ads * 10;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 13);
        this.camera.updateProjectionMatrix();
      }

      const tiltLerp = Math.min(1, dt * 11);
      this.tiltRoll += (this.targetRoll - this.tiltRoll) * tiltLerp;
      this.tiltPitch += (this.targetPitch - this.tiltPitch) * tiltLerp;
      this.swayX += (this.targetSwayX - this.swayX) * Math.min(1, dt * 10);
      this.swayY += (this.targetSwayY - this.swayY) * Math.min(1, dt * 10);
      this.targetSwayX *= Math.pow(0.08, dt);
      this.targetSwayY *= Math.pow(0.08, dt);
      this.walkEnergy = Math.max(0, this.walkEnergy - dt * 1.6);

      const breathAmp = 1 - this.ads * 0.78;
      this.bobPhase += dt * (2.0 + this.walkEnergy * 6.0);
      const bx = Math.sin(this.bobPhase * 0.7) * 0.0035 * breathAmp + Math.cos(this.bobPhase * 1.4) * 0.006 * this.walkEnergy;
      const by = Math.cos(this.bobPhase * 1.3) * 0.003 * breathAmp + Math.abs(Math.sin(this.bobPhase * 1.4)) * 0.009 * this.walkEnergy;

      this.recoilKick = Math.max(0, this.recoilKick - dt * 0.62);
      this.recoilPitch = Math.max(0, this.recoilPitch - dt * 2.0);
      this.recoilRoll *= Math.pow(0.01, dt);

      // Sniper bolt cycle animation
      if (m.bolt) {
        if (this.boltPhase > 0) {
          this.boltPhase = Math.max(0, this.boltPhase - dt * 1.45);
          const p = this.boltPhase > 0.1 && this.boltPhase < 0.75 ? Math.sin(((this.boltPhase - 0.1) / 0.65) * Math.PI) : 0;
          m.bolt.rotation.z = p * 0.95;
          m.bolt.position.z = 0.05 + p * 0.065;
        } else {
          m.bolt.rotation.z = 0;
          m.bolt.position.z = 0.05;
        }
      }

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

      const swayDamp = 1 - this.ads * 0.86;
      this.weaponPivot.position.set(
        px + bx + this.swayX * swayDamp,
        py + by + relY + this.swayY * swayDamp - this.recoilKick * 0.08,
        pz + this.recoilKick
      );

      // Keep full responsive phone canting during hipfire; stabilize tightly around sight-line during ADS!
      const rollEffect = this.tiltRoll * (1 - this.ads * 0.82);
      const pitchEffect = this.tiltPitch * (1 - this.ads * 0.85);

      this.weaponPivot.rotation.set(
        rx + this.recoilPitch + relPitch + pitchEffect + this.swayY * 1.1 * swayDamp,
        ry - this.swayX * 1.4 * swayDamp,
        rz + rollEffect + relRoll + this.recoilRoll - this.swayX * 0.9 * swayDamp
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
