// Three.js 3D First-Person Realistic Firearms, Tactical Gloved Hands, Recoil, Ejecting Casings & Phone Tilt Physics
(function (global) {
  'use strict';

  class Weapon3DRenderer {
    constructor(canvasEl) {
      this.canvas = canvasEl;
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
        this.ok = true;
      } catch (_) {
        this.ok = false;
        return;
      }

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(1, window.innerHeight), 0.02, 20);
      this.camera.position.set(0, 0, 0);

      // Realistic daylight + camera-side fill + tactical rim lighting so gunmetal & leather gloves shine over live camera
      const hemi = new THREE.HemisphereLight(0xffffff, 0x475569, 1.35);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff7ed, 1.65);
      key.position.set(1.6, 2.8, 2.5);
      this.scene.add(key);

      const frontFill = new THREE.DirectionalLight(0xe2e8f0, 1.15);
      frontFill.position.set(-0.6, 0.8, 2.8);
      this.scene.add(frontFill);

      const rim = new THREE.DirectionalLight(0x93c5fd, 0.85);
      rim.position.set(-2.2, 1.4, -1.2);
      this.scene.add(rim);

      this.muzzleLight = new THREE.PointLight(0xff9b26, 0, 3.8);
      this.muzzleLight.position.set(0.08, -0.04, -0.75);
      this.scene.add(this.muzzleLight);

      // Shared PBR Materials with procedural leather/metal feel
      this.mats = this._createMaterials(THREE);

      // Root pivot for gyro tilt / sway / recoil / ADS
      this.swayGroup = new THREE.Group();
      this.weaponPivot = new THREE.Group();
      this.swayGroup.add(this.weaponPivot);
      this.scene.add(this.swayGroup);

      // Build all 4 detailed first-person firearms
      this.models = {
        glock: this._buildGlock17(THREE),
        m4a1: this._buildM4A1(THREE),
        shotgun: this._buildM870(THREE),
        mp5: this._buildMP5(THREE)
      };

      Object.values(this.models).forEach((m) => {
        m.root.visible = false;
        this.weaponPivot.add(m.root);
      });

      // Dynamic brass casings & smoke particles
      this.shells = [];
      this.smokes = [];
      this.shellGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.02, 8);
      this.shotgunShellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.042, 10);
      this.smokeGeo = new THREE.SphereGeometry(0.032, 8, 8);

      // Animation state
      this.activeId = 'glock';
      this.ads = 0;          // 0 = hip, 1 = aiming down sights
      this.adsTarget = 0;
      this.recoilKick = 0;
      this.recoilPitch = 0;
      this.slideBack = 0;
      this.slideLockedEmpty = false;
      this.pumpPhase = 0;
      this.muzzleAlpha = 0;
      this.reloadProgress = 0; // 0 = idle, 0..1 = reloading
      this.reloadDuration = 1.35;
      this.reloading = false;

      // Real phone tilt & gyro sway state
      this.tiltRoll = 0;      // smoothed phone roll (radians)
      this.tiltPitch = 0;     // smoothed phone pitch offset (radians)
      this.swayX = 0;         // angular velocity inertial sway
      this.swayY = 0;
      this.targetRoll = 0;
      this.targetPitch = 0;
      this.targetSwayX = 0;
      this.targetSwayY = 0;
      this.bobPhase = 0;
      this.walkEnergy = 0;

      this.setWeapon('glock');
      this.resize(window.innerWidth, window.innerHeight);
    }

    _createMaterials(THREE) {
      // Procedural subtle stippled leather texture for tactical gloves
      const leatherCanvas = document.createElement('canvas');
      leatherCanvas.width = 128;
      leatherCanvas.height = 128;
      const lctx = leatherCanvas.getContext('2d');
      lctx.fillStyle = '#2d333b';
      lctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 1600; i++) {
        const v = 32 + Math.floor(Math.random() * 28);
        lctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
        lctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
      }
      const leatherTex = new THREE.CanvasTexture(leatherCanvas);
      leatherTex.wrapS = leatherTex.wrapT = THREE.RepeatWrapping;
      leatherTex.repeat.set(3, 3);

      return {
        gunmetal: new THREE.MeshStandardMaterial({ color: 0x525c6b, metalness: 0.72, roughness: 0.3 }),
        darkSteel: new THREE.MeshStandardMaterial({ color: 0x2a313b, metalness: 0.75, roughness: 0.34 }),
        polymer: new THREE.MeshStandardMaterial({ color: 0x20262e, metalness: 0.14, roughness: 0.72 }),
        copper: new THREE.MeshStandardMaterial({ color: 0xd9863b, metalness: 0.74, roughness: 0.24 }),
        brass: new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.88, roughness: 0.22 }),
        redHull: new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.15, roughness: 0.55 }),
        glove: new THREE.MeshStandardMaterial({ map: leatherTex, color: 0x353b44, metalness: 0.14, roughness: 0.68 }),
        knuckle: new THREE.MeshStandardMaterial({ color: 0x67707d, metalness: 0.68, roughness: 0.3 }),
        tritium: new THREE.MeshBasicMaterial({ color: 0xd9f99d }),
        redDot: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
        flashCore: new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false }),
        flashOuter: new THREE.MeshBasicMaterial({ color: 0xff7b1a, transparent: true, opacity: 0, depthWrite: false })
      };
    }

    _makeMuzzleFlash(THREE, x, y, z, scale) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const star1 = new THREE.Mesh(new THREE.ConeGeometry(0.032 * scale, 0.16 * scale, 5), this.mats.flashOuter.clone());
      star1.rotation.x = -Math.PI * 0.5;
      star1.position.z = -0.07 * scale;
      g.add(star1);

      const cross1 = new THREE.Mesh(new THREE.PlaneGeometry(0.14 * scale, 0.036 * scale), this.mats.flashOuter.clone());
      const cross2 = new THREE.Mesh(new THREE.PlaneGeometry(0.036 * scale, 0.14 * scale), this.mats.flashOuter.clone());
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.028 * scale, 8, 8), this.mats.flashCore.clone());
      g.add(cross1, cross2, core);
      g.visible = false;
      return g;
    }

    _makeGlovedHandPair(THREE, isRifle) {
      const g = new THREE.Group();
      const { glove, knuckle } = this.mats;

      // Right shooting hand wrapping the pistol grip
      const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.105, 0.105), glove);
      rPalm.position.set(0.036, -0.105, 0.095);
      rPalm.rotation.set(0.28, -0.12, -0.16);
      g.add(rPalm);

      // Right knuckle armor plate (distinctive detail like the screenshot!)
      const rArmor = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.032, 0.048), knuckle);
      rArmor.position.set(0.048, -0.056, 0.082);
      rArmor.rotation.set(0.32, -0.14, -0.2);
      g.add(rArmor);

      // Right forearm / sleeve cuff going down-right
      const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.34, 10), glove);
      rArm.position.set(0.095, -0.24, 0.24);
      rArm.rotation.set(1.05, 0.1, -0.28);
      g.add(rArm);

      // Right thumb along frame
      const rThumb = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.015, 0.048, 4, 8) : new THREE.CylinderGeometry(0.015, 0.015, 0.072, 8), glove);
      rThumb.position.set(-0.022, -0.052, 0.055);
      rThumb.rotation.set(1.25, 0.2, 0.25);
      g.add(rThumb);

      // Left support hand (wraps right hand on pistol OR holds handguard on rifle/shotgun)
      const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.095, 0.11), glove);
      const lArmor = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.03, 0.046), knuckle);
      const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.36, 10), glove);

      if (isRifle) {
        lPalm.position.set(-0.048, -0.068, -0.25);
        lPalm.rotation.set(0.15, 0.25, 0.45);
        lArmor.position.set(-0.072, -0.065, -0.245);
        lArmor.rotation.set(0.15, 0.25, 0.55);
        lArm.position.set(-0.18, -0.23, -0.08);
        lArm.rotation.set(1.1, -0.35, 0.55);
      } else {
        // Two-handed tactical thumbs-forward pistol grip (matches user's reference photo!)
        lPalm.position.set(-0.044, -0.105, 0.078);
        lPalm.rotation.set(0.22, 0.26, 0.24);
        lArmor.position.set(-0.062, -0.058, 0.062);
        lArmor.rotation.set(0.25, 0.35, 0.32);
        lArm.position.set(-0.12, -0.24, 0.23);
        lArm.rotation.set(1.04, -0.18, 0.34);
      }
      g.add(lPalm, lArmor, lArm);
      return g;
    }

    // 1. GLOCK 17 TACTICAL (Matches the screenshot's realistic gunmetal & copper-accented pistol!)
    _buildGlock17(THREE) {
      const root = new THREE.Group();
      const { gunmetal, darkSteel, polymer, copper, tritium } = this.mats;

      // Polymer Lower Frame + Underbarrel Rail
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.038, 0.31), polymer);
      frame.position.set(0, -0.032, -0.07);
      root.add(frame);

      // Stippled Grip Handle
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.145, 0.075), polymer);
      grip.position.set(0, -0.11, 0.065);
      grip.rotation.x = 0.24;
      root.add(grip);

      // Trigger guard + trigger
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.044, 0.072), polymer);
      guard.position.set(0, -0.068, -0.015);
      root.add(guard);

      // Copper/bronze rear beaver-tail / hammer block accent (signature detail from screenshot)
      const rearAccent = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 0.028), copper);
      rearAccent.position.set(0.008, -0.014, 0.095);
      root.add(rearAccent);

      // Copper inner barrel visible through ejection port & front side vents
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 12), copper);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.006, -0.085);
      root.add(barrel);

      // Movable Blowback Slide Group
      const slide = new THREE.Group();
      const slideMain = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.048, 0.33), gunmetal);
      slideMain.position.set(0, 0.008, -0.075);
      slide.add(slideMain);

      // Top chamfer bevel for sleek realistic profile
      const slideTop = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.328), darkSteel);
      slideTop.position.set(0, 0.034, -0.075);
      slide.add(slideTop);

      // Side tactical vents showing orange/copper inner bar (just like screenshot!)
      for (let i = 0; i < 4; i++) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.016), copper);
        vent.position.set(0, 0.008, -0.11 - i * 0.028);
        slide.add(vent);
      }

      // Rear cocking serrations
      for (let i = 0; i < 5; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.036, 0.006), darkSteel);
        rib.position.set(0, 0.008, 0.02 + i * 0.013);
        slide.add(rib);
      }

      // Rear Iron Sight (U-notch with twin glowing tritium dots)
      const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.02), darkSteel);
      rearL.position.set(-0.016, 0.045, 0.068);
      const rearR = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.02), darkSteel);
      rearR.position.set(0.016, 0.045, 0.068);
      const dotL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.004), tritium);
      dotL.position.set(-0.015, 0.046, 0.079);
      const dotR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.004), tritium);
      dotR.position.set(0.015, 0.046, 0.079);
      // Front post sight
      const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.017, 0.016), darkSteel);
      frontPost.position.set(0, 0.046, -0.22);
      const dotF = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.004), tritium);
      dotF.position.set(0, 0.048, -0.211);
      slide.add(rearL, rearR, dotL, dotR, frontPost, dotF);
      root.add(slide);

      // Movable Magazine
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.054), darkSteel);
      mag.position.set(0, -0.12, 0.065);
      mag.rotation.x = 0.24;
      root.add(mag);

      // Gloved Hands
      const hands = this._makeGlovedHandPair(THREE, false);
      root.add(hands);

      const flash = this._makeMuzzleFlash(THREE, 0, 0.01, -0.27, 1.0);
      root.add(flash);

      return {
        root,
        slide,
        mag,
        flash,
        ejectPos: new THREE.Vector3(0.035, 0.022, -0.04),
        hipPos: new THREE.Vector3(0.09, -0.075, -0.44),
        hipRot: new THREE.Euler(0.04, 0.15, 0.02),
        adsPos: new THREE.Vector3(0.0, -0.046, -0.34),
        adsRot: new THREE.Euler(0, 0, 0)
      };
    }

    // 2. M4A1 CARBINE (5.56mm Assault Rifle with glowing Reflex Red-Dot Sight!)
    _buildM4A1(THREE) {
      const root = new THREE.Group();
      const { gunmetal, darkSteel, polymer, copper, redDot } = this.mats;

      // Upper & Lower Receiver
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.068, 0.34), gunmetal);
      upper.position.set(0, 0.0, -0.06);
      root.add(upper);

      // Top Picatinny Rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.54), darkSteel);
      rail.position.set(0, 0.039, -0.17);
      root.add(rail);

      // Quad-Rail Handguard
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.28), darkSteel);
      handguard.position.set(0, 0.002, -0.36);
      root.add(handguard);

      // Extended Rifle Barrel + Flash Hider
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.34, 12), darkSteel);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.005, -0.58);
      root.add(barrel);

      const hider = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.06, 10), gunmetal);
      hider.rotation.x = Math.PI * 0.5;
      hider.position.set(0, 0.005, -0.74);
      root.add(hider);

      // Ejection Bolt (moves back on fire)
      const slide = new THREE.Group();
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.09), copper);
      bolt.position.set(0.002, 0.01, -0.04);
      slide.add(bolt);
      root.add(slide);

      // Holographic Reflex Sight Housing + Real Glowing Red Dot!
      const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.02, 0.095), darkSteel);
      holoBase.position.set(0, 0.054, -0.03);
      const holoL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.052, 0.07), darkSteel);
      holoL.position.set(-0.026, 0.082, -0.03);
      const holoR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.052, 0.07), darkSteel);
      holoR.position.set(0.026, 0.082, -0.03);
      const holoTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.07), darkSteel);
      holoTop.position.set(0, 0.108, -0.03);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 8), redDot);
      dot.position.set(0, 0.082, -0.055);
      root.add(holoBase, holoL, holoR, holoTop, dot);

      // Pistol Grip & Curved STANAG Magazine
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.06), polymer);
      grip.position.set(0, -0.09, 0.06);
      grip.rotation.x = 0.3;
      root.add(grip);

      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.078), darkSteel);
      mag.position.set(0, -0.12, -0.12);
      mag.rotation.x = -0.15;
      root.add(mag);

      // Stock shoulder tube
      const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), polymer);
      stock.rotation.x = Math.PI * 0.5;
      stock.position.set(0, 0.002, 0.2);
      root.add(stock);

      root.add(this._makeGlovedHandPair(THREE, true));
      const flash = this._makeMuzzleFlash(THREE, 0, 0.005, -0.8, 1.35);
      root.add(flash);

      return {
        root,
        slide,
        mag,
        flash,
        ejectPos: new THREE.Vector3(0.045, 0.016, -0.04),
        hipPos: new THREE.Vector3(0.12, -0.11, -0.45),
        hipRot: new THREE.Euler(0.02, 0.12, 0.02),
        adsPos: new THREE.Vector3(0.0, -0.082, -0.28),
        adsRot: new THREE.Euler(0, 0, 0)
      };
    }

    // 3. M870 TACTICAL SHOTGUN (12-Gauge Pump Action!)
    _buildM870(THREE) {
      const root = new THREE.Group();
      const { gunmetal, darkSteel, polymer, tritium } = this.mats;

      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.076, 0.28), gunmetal);
      receiver.position.set(0, -0.005, -0.04);
      root.add(receiver);

      // Top heavy barrel + under tubular mag
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.58, 14), darkSteel);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.016, -0.44);
      root.add(barrel);

      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.5, 12), gunmetal);
      tube.rotation.x = Math.PI * 0.5;
      tube.position.set(0, -0.022, -0.4);
      root.add(tube);

      // Ghost-ring rear sight + glowing front bead
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0032, 8, 18), darkSteel);
      ring.position.set(0, 0.048, 0.05);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), tritium);
      bead.position.set(0, 0.044, -0.7);
      root.add(ring, bead);

      // Movable Ribbed Pump Forend (slides back & forth after each shot!)
      const pump = new THREE.Group();
      const pumpBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 12), polymer);
      pumpBody.rotation.x = Math.PI * 0.5;
      pumpBody.position.set(0, -0.022, -0.34);
      pump.add(pumpBody);
      root.add(pump);

      // Grip & Stock
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.13, 0.072), polymer);
      grip.position.set(0, -0.09, 0.11);
      grip.rotation.x = 0.42;
      root.add(grip);

      root.add(this._makeGlovedHandPair(THREE, true));
      const flash = this._makeMuzzleFlash(THREE, 0, 0.016, -0.77, 1.85);
      root.add(flash);

      return {
        root,
        slide: pump,
        isPump: true,
        mag: null,
        flash,
        ejectPos: new THREE.Vector3(0.042, 0.008, -0.04),
        hipPos: new THREE.Vector3(0.12, -0.1, -0.44),
        hipRot: new THREE.Euler(0.02, 0.12, 0.02),
        adsPos: new THREE.Vector3(0.0, -0.048, -0.3),
        adsRot: new THREE.Euler(0, 0, 0)
      };
    }

    // 4. MP5-A5 TACTICAL SMG (9mm Compact Rapid-Fire)
    _buildMP5(THREE) {
      const root = new THREE.Group();
      const { gunmetal, darkSteel, polymer, tritium } = this.mats;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.068, 0.34), darkSteel);
      body.position.set(0, 0, -0.08);
      root.add(body);

      const upperTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 12), gunmetal);
      upperTube.rotation.x = Math.PI * 0.5;
      upperTube.position.set(0, 0.032, -0.22);
      root.add(upperTube);

      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.054, 0.2), polymer);
      handguard.position.set(0, -0.004, -0.32);
      root.add(handguard);

      const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 12), darkSteel);
      suppressor.rotation.x = Math.PI * 0.5;
      suppressor.position.set(0, 0.002, -0.5);
      root.add(suppressor);

      // Iconic Hooded Front Sight + Drum Rear Sight
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.003, 8, 16), darkSteel);
      hood.position.set(0, 0.056, -0.38);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.016, 0.004), tritium);
      post.position.set(0, 0.052, -0.38);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 10), gunmetal);
      drum.position.set(0, 0.052, 0.03);
      root.add(hood, post, drum);

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.062), polymer);
      grip.position.set(0, -0.09, 0.04);
      grip.rotation.x = 0.26;
      root.add(grip);

      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.052), darkSteel);
      mag.position.set(0, -0.13, -0.14);
      mag.rotation.x = -0.18;
      root.add(mag);

      const slide = new THREE.Group();
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.07), gunmetal);
      bolt.position.set(0, 0.012, -0.07);
      slide.add(bolt);
      root.add(slide);

      root.add(this._makeGlovedHandPair(THREE, true));
      const flash = this._makeMuzzleFlash(THREE, 0, 0.002, -0.62, 0.9);
      root.add(flash);

      return {
        root,
        slide,
        mag,
        flash,
        ejectPos: new THREE.Vector3(0.038, 0.015, -0.07),
        hipPos: new THREE.Vector3(0.11, -0.095, -0.43),
        hipRot: new THREE.Euler(0.02, 0.13, 0.02),
        adsPos: new THREE.Vector3(0.0, -0.054, -0.28),
        adsRot: new THREE.Euler(0, 0, 0)
      };
    }

    setWeapon(id) {
      if (!this.ok || !this.models[id]) return;
      this.activeId = id;
      Object.entries(this.models).forEach(([k, m]) => {
        m.root.visible = k === id;
      });
      this.reloading = false;
      this.reloadProgress = 0;
      this.slideLockedEmpty = false;
      this.slideBack = 0;
      this.pumpPhase = 0;
    }

    setAds(active) {
      this.adsTarget = active ? 1 : 0;
    }

    setSlideLocked(empty) {
      this.slideLockedEmpty = Boolean(empty);
    }

    // Feed real phone tilt (roll in radians, pitch offset in radians, angular sway)
    setPhoneTilt(rollRad, pitchRad, swayX, swayY, walkAccel) {
      this.targetRoll = Math.max(-0.85, Math.min(0.85, rollRad));
      this.targetPitch = Math.max(-0.35, Math.min(0.35, pitchRad));
      this.targetSwayX = Math.max(-0.14, Math.min(0.14, swayX));
      this.targetSwayY = Math.max(-0.1, Math.min(0.1, swayY));
      if (walkAccel > 0.6) {
        this.walkEnergy = Math.min(1, this.walkEnergy + walkAccel * 0.15);
      }
    }

    triggerShot(isLastRound) {
      if (!this.ok) return;
      const THREE = global.THREE;
      const m = this.models[this.activeId];
      if (!m) return;

      const kickMult = this.activeId === 'shotgun' ? 1.85 : this.activeId === 'm4a1' ? 1.15 : this.activeId === 'mp5' ? 0.72 : 1.0;
      const adsDamp = this.ads > 0.5 ? 0.58 : 1.0;

      this.recoilKick = Math.min(0.14, this.recoilKick + 0.052 * kickMult * adsDamp);
      this.recoilPitch = Math.min(0.45, this.recoilPitch + 0.17 * kickMult * adsDamp);
      this.slideBack = 1.0;
      this.slideLockedEmpty = Boolean(isLastRound && this.activeId === 'glock');
      if (m.isPump) this.pumpPhase = 1.0;

      // Muzzle flash burst
      this.muzzleAlpha = 1.0;
      m.flash.visible = true;
      m.flash.rotation.z = Math.random() * Math.PI * 2;
      this.muzzleLight.intensity = this.activeId === 'shotgun' ? 8.5 : 5.5;

      // Eject 3D spinning shell casing!
      const isShotgun = this.activeId === 'shotgun';
      const shell = new THREE.Mesh(
        isShotgun ? this.shotgunShellGeo : this.shellGeo,
        isShotgun ? this.mats.redHull : this.mats.brass
      );
      const worldEject = m.ejectPos.clone();
      m.root.localToWorld(worldEject);
      shell.position.copy(worldEject);
      shell.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(shell);
      this.shells.push({
        mesh: shell,
        vx: 0.75 + Math.random() * 0.45,
        vy: 0.65 + Math.random() * 0.45,
        vz: 0.25 + Math.random() * 0.2,
        rx: 12 + Math.random() * 14,
        ry: 10 + Math.random() * 14,
        life: 0.9
      });

      // Gunsmoke puff
      const puffMat = new THREE.MeshBasicMaterial({ color: 0xd1d5db, transparent: true, opacity: 0.26, depthWrite: false });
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
      this.slideLockedEmpty = false;
    }

    resize(w, h) {
      if (!this.ok) return;
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    update(dt, nowSec) {
      if (!this.ok) return;
      const m = this.models[this.activeId];
      if (!m) return;

      // Smooth ADS blend
      const adsRate = 11;
      const targetAds = this.reloading ? 0 : this.adsTarget;
      this.ads += (targetAds - this.ads) * Math.min(1, dt * adsRate);

      // Smooth phone tilt & gyro sway springs
      const tiltLerp = Math.min(1, dt * 10);
      this.tiltRoll += (this.targetRoll - this.tiltRoll) * tiltLerp;
      this.tiltPitch += (this.targetPitch - this.tiltPitch) * tiltLerp;
      this.swayX += (this.targetSwayX - this.swayX) * Math.min(1, dt * 9);
      this.swayY += (this.targetSwayY - this.swayY) * Math.min(1, dt * 9);
      this.targetSwayX *= Math.pow(0.08, dt);
      this.targetSwayY *= Math.pow(0.08, dt);
      this.walkEnergy = Math.max(0, this.walkEnergy - dt * 1.6);

      // Breathing + walk bob (dampened when ADS)
      const breathAmp = (1 - this.ads * 0.72);
      this.bobPhase += dt * (2.1 + this.walkEnergy * 6.5);
      const breathX = Math.sin(this.bobPhase * 0.7) * 0.0045 * breathAmp + Math.cos(this.bobPhase * 1.4) * 0.008 * this.walkEnergy;
      const breathY = Math.cos(this.bobPhase * 1.3) * 0.0038 * breathAmp + Math.abs(Math.sin(this.bobPhase * 1.4)) * 0.011 * this.walkEnergy;

      // Recoil spring recovery
      this.recoilKick = Math.max(0, this.recoilKick - dt * 0.65);
      this.recoilPitch = Math.max(0, this.recoilPitch - dt * 2.1);

      // Slide blowback / pump animation
      if (m.slide) {
        if (m.isPump) {
          if (this.pumpPhase > 0) {
            this.pumpPhase = Math.max(0, this.pumpPhase - dt * 2.4);
            // Smooth back-and-forward pump between phase 0.75 and 0.15
            const p = this.pumpPhase > 0.15 && this.pumpPhase < 0.8 ? Math.sin(((this.pumpPhase - 0.15) / 0.65) * Math.PI) : 0;
            m.slide.position.z = p * 0.11;
          } else {
            m.slide.position.z = 0;
          }
        } else {
          this.slideBack = Math.max(0, this.slideBack - dt * 15);
          const lockedZ = this.slideLockedEmpty ? 0.068 : 0;
          m.slide.position.z = Math.max(lockedZ, this.slideBack * 0.072);
        }
      }

      // Reload animation (tilt gun left + drop mag + snap mag back in)
      let relRoll = 0, relPitch = 0, relY = 0;
      if (this.reloading) {
        this.reloadProgress += dt / this.reloadDuration;
        if (this.reloadProgress >= 1) {
          this.reloading = false;
          this.reloadProgress = 0;
          if (m.mag) m.mag.position.y = this.activeId === 'glock' ? -0.12 : -0.125;
        } else {
          const p = this.reloadProgress;
          const curve = Math.sin(p * Math.PI);
          relRoll = curve * 0.68;
          relPitch = -curve * 0.24;
          relY = -curve * 0.065;
          if (m.mag) {
            const baseY = this.activeId === 'glock' ? -0.12 : -0.125;
            const drop = p > 0.12 && p < 0.7 ? Math.sin(((p - 0.12) / 0.58) * Math.PI) : 0;
            m.mag.position.y = baseY - drop * 0.22;
          }
        }
      }

      // Interpolate Hip <-> ADS position & rotation
      // On narrow portrait phones pull weapon slightly closer/centered so it looks crisp in both orientations
      const portraitShift = this.camera.aspect < 0.85 ? -0.045 : 0;
      const hx = m.hipPos.x + portraitShift;
      const px = hx + (m.adsPos.x - hx) * this.ads;
      const py = m.hipPos.y + (m.adsPos.y - m.hipPos.y) * this.ads;
      const pz = m.hipPos.z + (m.adsPos.z - m.hipPos.z) * this.ads;

      const rx = m.hipRot.x + (m.adsRot.x - m.hipRot.x) * this.ads;
      const ry = m.hipRot.y + (m.adsRot.y - m.hipRot.y) * this.ads;
      const rz = m.hipRot.z + (m.adsRot.z - m.hipRot.z) * this.ads;

      this.weaponPivot.position.set(
        px + breathX + this.swayX * (1 - this.ads * 0.55),
        py + breathY + relY + this.swayY * (1 - this.ads * 0.55) - this.recoilKick * 0.12,
        pz + this.recoilKick
      );

      // Apply authentic phone tilt canting (inclinação real ao virar o celular!)
      const rollEffect = this.tiltRoll * (1 - this.ads * 0.42);
      const pitchEffect = this.tiltPitch * (1 - this.ads * 0.5);

      this.weaponPivot.rotation.set(
        rx + this.recoilPitch + relPitch + pitchEffect + this.swayY * 1.4,
        ry - this.swayX * 1.8,
        rz + rollEffect + relRoll - this.swayX * 1.2
      );

      // Muzzle flash decay
      if (this.muzzleAlpha > 0) {
        this.muzzleAlpha = Math.max(0, this.muzzleAlpha - dt * 24);
        m.flash.children.forEach((c) => {
          if (c.material) c.material.opacity = this.muzzleAlpha;
        });
        this.muzzleLight.intensity = this.muzzleAlpha * 6.5;
        if (this.muzzleAlpha <= 0.01) m.flash.visible = false;
      }

      // Update ejecting brass shells
      for (let i = this.shells.length - 1; i >= 0; i--) {
        const s = this.shells[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.scene.remove(s.mesh);
          this.shells.splice(i, 1);
          continue;
        }
        s.vy -= 4.8 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.rotation.x += s.rx * dt;
        s.mesh.rotation.y += s.ry * dt;
      }

      // Update gunsmoke puffs
      for (let i = this.smokes.length - 1; i >= 0; i--) {
        const p = this.smokes[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
          p.mesh.material.dispose();
          this.smokes.splice(i, 1);
          continue;
        }
        p.mesh.position.y += p.vy * dt;
        p.mesh.scale.multiplyScalar(1 + dt * 2.2);
        p.mesh.material.opacity = (p.life / 0.55) * 0.24;
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  global.Weapon3DRenderer = Weapon3DRenderer;
})(window);
