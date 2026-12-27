// Counter-Strike style Weapons, 3D First-Person Viewmodels, Tracers & Impact FX
import * as THREE from 'three';

export const WEAPON_DEFS = {
  m4a4: {
    id: 'm4a4',
    name: 'M4A4',
    fullName: 'M4A4 RIFLE',
    dir: 'up',
    magSize: 30,
    reserveMax: 90,
    burstCount: 3,
    burstDelay: 0.085,
    fireCooldown: 0.28,
    reloadTime: 2.0,
    dmgBody: 34,
    dmgHead: 100,
    moveMult: 0.92,
    baseSpread: 0.008,
    runSpread: 0.042,
    recoilKick: 0.032,
    range: 220,
    hasScope: false,
    canAim: true,
    aimFov: 46,
    aimSpreadMult: 0.52,
    aimPos: [0, -0.068, -0.24],
    noAmmo: false,
  },
  deagle: {
    id: 'deagle',
    name: 'DEAGLE',
    fullName: 'DESERT EAGLE',
    dir: 'left',
    magSize: 12,
    reserveMax: 48,
    burstCount: 1,
    burstDelay: 0,
    fireCooldown: 0.22,
    reloadTime: 1.55,
    dmgBody: 40,
    dmgHead: 110,
    moveMult: 1.0,
    baseSpread: 0.006,
    runSpread: 0.032,
    recoilKick: 0.045,
    range: 180,
    hasScope: false,
    canAim: true,
    aimFov: 54,
    aimSpreadMult: 0.52,
    aimPos: [0, -0.056, -0.26],
    noAmmo: false,
  },
  awp: {
    id: 'awp',
    name: 'AWP',
    fullName: 'AWP SNIPER',
    dir: 'right',
    magSize: 5,
    reserveMax: 20,
    burstCount: 1,
    burstDelay: 0,
    fireCooldown: 1.05,
    reloadTime: 2.5,
    dmgBody: 100,
    dmgHead: 250,
    moveMult: 0.82,
    baseSpread: 0.0015,
    hipSpread: 0.035,
    runSpread: 0.075,
    recoilKick: 0.075,
    range: 340,
    hasScope: true,
    canAim: true,
    aimFov: 22,
    aimSpreadMult: 0.52,
    aimPos: [0, -0.086, -0.22],
    noAmmo: false,
  },
  knife: {
    id: 'knife',
    name: 'KNIFE',
    fullName: 'KARAMBIT',
    dir: 'down',
    magSize: 0,
    reserveMax: 0,
    burstCount: 1,
    burstDelay: 0,
    fireCooldown: 0.45,
    reloadTime: 0,
    dmgBody: 65,
    dmgHead: 120,
    moveMult: 1.12,
    baseSpread: 0,
    runSpread: 0,
    recoilKick: 0.015,
    range: 2.8,
    hasScope: false,
    canAim: false,
    aimFov: 72,
    aimSpreadMult: 1.0,
    aimPos: [0.24, -0.19, -0.34],
    noAmmo: true,
  },
};

export const WEAPON_DIR_MAP = {
  up: 'm4a4',
  left: 'deagle',
  right: 'awp',
  down: 'knife',
};

function createGunmetalBump() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 114 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.strokeStyle = 'rgba(218,224,232,0.26)';
  for (let i = 0; i < 48; i++) {
    ctx.beginPath();
    const x = Math.random() * 256, y = Math.random() * 256;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 38, y + (Math.random() - 0.5) * 6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}
const _GUNMETAL_BUMP = createGunmetalBump();

function makeMat(color, rough = 0.42, metal = 0.68) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: metal,
    bumpMap: _GUNMETAL_BUMP,
    bumpScale: metal > 0.3 ? 0.0045 : 0.002,
    envMapIntensity: metal > 0.3 ? 1.55 : 0.75,
  });
}

function buildGlovedHand(x, y, z, sx = 0.065, sy = 0.055, sz = 0.095) {
  const g = new THREE.Group();
  const glove = makeMat(0x232824, 0.84, 0.10);
  const sleeve = makeMat(0x364132, 0.92, 0.04);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), glove);
  const wrist = new THREE.Mesh(new THREE.BoxGeometry(sx * 1.1, sy * 1.05, 0.18), sleeve);
  wrist.position.set(0, -0.01, sz * 0.5 + 0.09);
  g.add(palm, wrist);
  g.position.set(x, y, z);
  return g;
}

function buildM4A4Model() {
  const g = new THREE.Group();
  const dark = makeMat(0x22262b, 0.42, 0.72);
  const gunmetal = makeMat(0x3a4048, 0.36, 0.8);
  const tan = makeMat(0x6d614e, 0.68, 0.18);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.072, 0.30), dark);
  receiver.position.set(0, 0, -0.08);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.34), gunmetal);
  rail.position.set(0, 0.042, -0.10);
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.24), gunmetal);
  handguard.position.set(0, 0.002, -0.34);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.24, 10), dark);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.010, -0.56);
  const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.12, 10), dark);
  suppressor.rotation.x = Math.PI / 2;
  suppressor.position.set(0, 0.010, -0.66);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.145, 0.058), tan);
  mag.position.set(0, -0.085, -0.15);
  mag.rotation.x = 0.24;

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.085, 0.20), dark);
  stock.position.set(0, -0.008, 0.14);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.044), dark);
  grip.position.set(0, -0.068, 0.01);
  grip.rotation.x = 0.22;

  // Holographic sight
  const sightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.058), dark);
  sightFrame.position.set(0, 0.068, -0.07);
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.004, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  dot.position.set(0, 0.068, -0.07);

  g.add(receiver, rail, handguard, barrel, suppressor, mag, stock, grip, sightFrame, dot);
  g.add(buildGlovedHand(-0.042, -0.048, -0.32, 0.062, 0.052, 0.085));
  g.add(buildGlovedHand(0.025, -0.068, 0.05, 0.060, 0.055, 0.090));
  g.userData.muzzlePos = new THREE.Vector3(0, 0.012, -0.74);
  g.userData.mag = mag;
  return g;
}

function buildDeagleModel() {
  const g = new THREE.Group();
  const chrome = makeMat(0xcfd6de, 0.20, 0.92);
  const dark = makeMat(0x202428, 0.52, 0.55);

  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.058, 0.25), chrome);
  slide.position.set(0, 0.022, -0.10);
  const barrelTip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.07), chrome);
  barrelTip.position.set(0, 0.020, -0.24);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.036, 0.20), dark);
  frame.position.set(0, -0.016, -0.08);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.058), dark);
  grip.position.set(0, -0.078, 0.0);
  grip.rotation.x = 0.22;
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.012), dark);
  frontSight.position.set(0, 0.056, -0.21);

  g.add(slide, barrelTip, frame, grip, frontSight);
  g.add(buildGlovedHand(0.0, -0.085, 0.04, 0.068, 0.060, 0.095));
  g.userData.muzzlePos = new THREE.Vector3(0, 0.024, -0.30);
  g.userData.slide = slide;
  return g;
}

function buildAWPModel() {
  const g = new THREE.Group();
  const olive = makeMat(0x4b5c3b, 0.62, 0.22);
  const dark = makeMat(0x1f2428, 0.35, 0.8);
  const glass = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.08, metalness: 0.7 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.078, 0.48), olive);
  chassis.position.set(0, -0.006, -0.14);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.56, 10), dark);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.022, -0.58);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.055), dark);
  muzzle.position.set(0, 0.022, -0.87);

  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.30, 12), dark);
  scopeTube.rotation.x = Math.PI / 2;
  scopeTube.position.set(0, 0.086, -0.12);
  const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.09, 12), dark);
  scopeBell.rotation.x = Math.PI / 2;
  scopeBell.position.set(0, 0.086, -0.28);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 12), glass);
  lens.position.set(0, 0.086, -0.326);
  lens.rotation.y = Math.PI;
  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.052, 0.14), dark);
  mount.position.set(0, 0.056, -0.12);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.105, 0.24), olive);
  stock.position.set(0, -0.012, 0.18);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.082, 0.068), dark);
  mag.position.set(0, -0.065, -0.16);

  g.add(chassis, barrel, muzzle, scopeTube, scopeBell, lens, mount, stock, mag);
  g.add(buildGlovedHand(-0.045, -0.052, -0.32, 0.062, 0.052, 0.085));
  g.add(buildGlovedHand(0.028, -0.065, 0.05, 0.060, 0.055, 0.090));
  g.userData.muzzlePos = new THREE.Vector3(0, 0.024, -0.92);
  g.userData.mag = mag;
  return g;
}

function buildKnifeModel() {
  const g = new THREE.Group();
  const bladeMat = makeMat(0xc8d4df, 0.16, 0.96);
  const handleMat = makeMat(0x20262e, 0.72, 0.22);
  const ringMat = makeMat(0x1f8a5b, 0.45, 0.55);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.12), handleMat);
  handle.position.set(0, 0, -0.04);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.005, 8, 16), ringMat);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(0, -0.004, 0.032);

  // Curved karambit blade
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.034, 0.11), bladeMat);
  b1.position.set(0, 0.016, -0.145);
  b1.rotation.x = -0.34;
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.024, 0.08), bladeMat);
  b2.position.set(0, 0.052, -0.215);
  b2.rotation.x = -0.78;

  g.add(handle, ring, b1, b2);
  g.add(buildGlovedHand(0.025, -0.028, 0.02, 0.068, 0.062, 0.095));
  g.rotation.set(0.08, 0.35, -0.28);
  g.userData.muzzlePos = new THREE.Vector3(0, 0.04, -0.24);
  return g;
}

export class WeaponSystem {
  constructor(worldScene, camera) {
    this.worldScene = worldScene;
    this.camera = camera;

    // Separate overlay scene for crisp zero-clipping first-person viewmodels!
    this.vmScene = new THREE.Scene();
    this.vmScene.environment = worldScene.environment;
    this.vmScene.add(new THREE.HemisphereLight(0xeef4ff, 0x4b5563, 1.85));
    const vmKey = new THREE.DirectionalLight(0xfff8ee, 2.6);
    vmKey.position.set(1.8, 3.2, 2.4);
    this.vmScene.add(vmKey);
    const vmRim = new THREE.DirectionalLight(0x9ec5ff, 1.8);
    vmRim.position.set(-2.2, 1.6, -1.8);
    this.vmScene.add(vmRim);

    this.vmCamera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.02, 10);
    this.vmScene.add(this.vmCamera);

    this.rig = new THREE.Group();
    this.vmCamera.add(this.rig);

    this.models = {
      m4a4: buildM4A4Model(),
      deagle: buildDeagleModel(),
      awp: buildAWPModel(),
      knife: buildKnifeModel(),
    };
    for (const id of Object.keys(this.models)) {
      this.models[id].visible = false;
      this.rig.add(this.models[id]);
    }

    // Muzzle flash sprite + point light
    const fCanvas = document.createElement('canvas');
    fCanvas.width = 64; fCanvas.height = 64;
    const fCtx = fCanvas.getContext('2d');
    const grad = fCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,220,1)');
    grad.addColorStop(0.35, 'rgba(255,190,65,0.92)');
    grad.addColorStop(1, 'rgba(255,120,20,0)');
    fCtx.fillStyle = grad; fCtx.fillRect(0, 0, 64, 64);
    this.muzzleFlash = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fCanvas), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.muzzleFlash.visible = false;
    this.rig.add(this.muzzleFlash);
    this.muzzleTimer = 0;

    // Ammo state
    this.state = {};
    this.resetAmmo();

    this.currentId = 'm4a4';
    this.aiming = false;
    this.aimBlend = 0;
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.reloadDuration = 0;
    this.reloadStage = 0;
    this.equipTimer = 0;
    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.knifeSwing = 0;
    this.bobPhase = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;

    // World FX pools
    this.tracers = [];
    this.particles = [];
    this.decals = [];
    this._decalGeo = new THREE.CircleGeometry(0.055, 8);
    this._decalMat = new THREE.MeshBasicMaterial({ color: 0x161616, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
    this._sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);

    this.equip('m4a4', true);
  }

  onResize(aspect) {
    this.vmCamera.aspect = aspect;
    this.vmCamera.updateProjectionMatrix();
  }

  resetAmmo() {
    for (const id of Object.keys(WEAPON_DEFS)) {
      const def = WEAPON_DEFS[id];
      this.state[id] = { ammo: def.magSize, reserve: def.reserveMax };
    }
    this.reloadTimer = 0;
    this.reloadStage = 0;
    this.burstRemaining = 0;
    this.aiming = false;
    this.aimBlend = 0;
  }

  get scoped() {
    return this.aiming && this.def.hasScope;
  }

  get def() {
    return WEAPON_DEFS[this.currentId];
  }

  get ammoState() {
    return this.state[this.currentId];
  }

  get isReloading() {
    return this.reloadTimer > 0;
  }

  get reloadProgress() {
    if (!this.isReloading || this.reloadDuration <= 0) return 0;
    return 1 - this.reloadTimer / this.reloadDuration;
  }

  get needsReload() {
    const d = this.def;
    const s = this.ammoState;
    return !d.noAmmo && s.ammo < d.magSize && s.reserve > 0;
  }

  get needsAnyAmmo() {
    for (const id of Object.keys(WEAPON_DEFS)) {
      const d = WEAPON_DEFS[id];
      if (d.noAmmo) continue;
      if (this.state[id].reserve < d.reserveMax) return true;
    }
    return false;
  }

  addAmmo(m4 = 30, deagle = 12, awp = 5) {
    const grants = { m4a4: m4, deagle, awp };
    let added = false;
    for (const [id, amt] of Object.entries(grants)) {
      const d = WEAPON_DEFS[id];
      const s = this.state[id];
      if (!d || !s) continue;
      const next = Math.min(d.reserveMax, s.reserve + amt);
      if (next > s.reserve) {
        s.reserve = next;
        added = true;
      }
    }
    return added;
  }

  equip(id, silent = false) {
    if (!WEAPON_DEFS[id]) return false;
    const changed = this.currentId !== id || silent;
    this.currentId = id;
    this.aiming = false;
    this.aimBlend = 0;
    this.reloadTimer = 0;
    this.reloadStage = 0;
    this.burstRemaining = 0;
    this.equipTimer = silent ? 0 : 0.24;
    for (const key of Object.keys(this.models)) {
      this.models[key].visible = key === id;
    }
    return changed;
  }

  setAim(on) {
    if (!this.def.canAim || this.isReloading) {
      this.aiming = false;
      return false;
    }
    this.aiming = !!on;
    return this.aiming;
  }

  toggleAim() {
    return this.setAim(!this.aiming);
  }

  toggleScope() {
    return this.toggleAim();
  }

  startReload(audio) {
    const d = this.def;
    const s = this.ammoState;
    if (d.noAmmo || this.isReloading || s.ammo >= d.magSize || s.reserve <= 0) return false;
    this.aiming = false;
    this.burstRemaining = 0;
    this.reloadDuration = d.reloadTime;
    this.reloadTimer = d.reloadTime;
    this.reloadStage = 0;
    if (audio) audio.playReloadStep('out');
    return true;
  }

  // Trigger a shot or burst. Returns { fired, empty, burstFire }
  tryTrigger() {
    const d = this.def;
    const s = this.ammoState;
    if (this.isReloading || this.cooldown > 0 || this.equipTimer > 0.05) {
      return { fired: false, empty: false };
    }
    if (!d.noAmmo && s.ammo <= 0) {
      this.cooldown = 0.22;
      return { fired: false, empty: true };
    }
    this.cooldown = d.fireCooldown;
    if (d.burstCount > 1) {
      this.burstRemaining = d.burstCount - 1;
      this.burstTimer = d.burstDelay;
    }
    return { fired: true, empty: false };
  }

  consumeRound() {
    const d = this.def;
    const s = this.ammoState;
    if (d.noAmmo) return true;
    if (s.ammo <= 0) return false;
    s.ammo -= 1;
    return true;
  }

  triggerMuzzleFX() {
    const m = this.models[this.currentId];
    if (!m) return;
    if (this.currentId === 'knife') {
      this.knifeSwing = 1.0;
      return;
    }
    this.recoilZ = this.currentId === 'awp' ? 0.14 : this.currentId === 'deagle' ? 0.095 : 0.068;
    this.recoilPitch = this.currentId === 'awp' ? 0.16 : this.currentId === 'deagle' ? 0.12 : 0.065;
    if (!this.scoped) {
      this.muzzleFlash.position.copy(m.userData.muzzlePos);
      const sc = this.currentId === 'awp' ? 0.28 : this.currentId === 'deagle' ? 0.18 : 0.16;
      this.muzzleFlash.scale.set(sc, sc, 1);
      this.muzzleFlash.material.rotation = Math.random() * Math.PI * 2;
      this.muzzleFlash.visible = true;
      this.muzzleTimer = 0.045;
    }
  }

  spawnTracer(start, end, color = 0xffe484, life = 0.085) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(start.x, start.y, start.z),
      new THREE.Vector3(end.x, end.y, end.z),
    ]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const line = new THREE.Line(geo, mat);
    this.worldScene.add(line);
    this.tracers.push({ line, geo, mat, t: 0, life });
  }

  spawnImpact(point, normal, kind = 'wall') {
    const color = kind === 'blood' ? 0xef4444 : kind === 'head' ? 0xfbbf24 : kind === 'wood' ? 0xd9a05b : 0xffe6a3;
    const count = kind === 'head' ? 10 : kind === 'blood' ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1.0 });
      const m = new THREE.Mesh(this._sparkGeo, mat);
      m.position.set(point.x, point.y, point.z);
      const speed = kind === 'head' ? 5.5 : 3.6;
      const vx = ((normal ? normal.x : 0) * 1.4 + (Math.random() - 0.5) * 2.2) * speed;
      const vy = ((normal ? normal.y : 0.4) * 1.4 + Math.random() * 1.8) * speed;
      const vz = ((normal ? normal.z : 0) * 1.4 + (Math.random() - 0.5) * 2.2) * speed;
      this.worldScene.add(m);
      this.particles.push({ mesh: m, mat, vx, vy, vz, t: 0, life: 0.28 + Math.random() * 0.16 });
    }

    // Bullet hole decal on walls/props
    if (normal && (kind === 'wall' || kind === 'wood' || kind === 'concrete')) {
      const d = new THREE.Mesh(this._decalGeo, this._decalMat);
      d.position.set(point.x + normal.x * 0.025, point.y + normal.y * 0.025, point.z + normal.z * 0.025);
      d.lookAt(point.x + normal.x, point.y + normal.y, point.z + normal.z);
      this.worldScene.add(d);
      this.decals.push(d);
      if (this.decals.length > 48) {
        const old = this.decals.shift();
        this.worldScene.remove(old);
      }
    }
  }

  getMuzzleWorldPos(fallbackCamera) {
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(fallbackCamera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(fallbackCamera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(fallbackCamera.quaternion);
    return fallbackCamera.position
      .clone()
      .addScaledVector(fwd, 0.72)
      .addScaledVector(right, 0.18)
      .addScaledVector(up, -0.14);
  }

  update(dt, moveSpeed, isRunning, audio, onBurstShot) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.equipTimer > 0) this.equipTimer = Math.max(0, this.equipTimer - dt);

    // Burst fire queue (M4A4 crisp 3-round burst per tap)
    if (this.burstRemaining > 0 && !this.isReloading) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstRemaining -= 1;
        this.burstTimer = this.def.burstDelay;
        if (onBurstShot) onBurstShot();
      }
    }

    // Reload timer + staged audio clicks
    if (this.isReloading) {
      this.reloadTimer -= dt;
      const prog = this.reloadProgress;
      if (this.reloadStage === 0 && prog >= 0.48) {
        this.reloadStage = 1;
        if (audio) audio.playReloadStep('in');
      } else if (this.reloadStage === 1 && prog >= 0.80) {
        this.reloadStage = 2;
        if (audio) audio.playReloadStep('rack');
      }
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const d = this.def;
        const s = this.ammoState;
        const take = Math.min(d.magSize - s.ammo, s.reserve);
        s.ammo += take;
        s.reserve -= take;
      }
    }

    // Muzzle flash timer
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleFlash.visible = false;
    }

    // Recoil & knife swing recovery
    this.recoilZ = Math.max(0, this.recoilZ - dt * 0.65);
    this.recoilPitch = Math.max(0, this.recoilPitch - dt * 0.85);
    this.knifeSwing = Math.max(0, this.knifeSwing - dt * 4.2);

    // Viewmodel bobbing + offsets
    const speedNorm = Math.min(1.0, moveSpeed / 6.5);
    if (speedNorm > 0.08) {
      this.bobPhase += dt * (isRunning ? 12.5 : 7.5);
    } else {
      this.bobPhase += dt * 1.4;
    }
    const bobX = Math.cos(this.bobPhase) * (speedNorm > 0.08 ? (isRunning ? 0.018 : 0.008) : 0.0018);
    const bobY = Math.abs(Math.sin(this.bobPhase)) * (speedNorm > 0.08 ? (isRunning ? 0.022 : 0.009) : 0.002);

    const equipDrop = this.equipTimer * 0.72;
    const reloadDip = this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.14 : 0;
    const reloadTilt = this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.55 : 0;

    // Hide viewmodel when looking down AWP sniper scope
    this.rig.visible = !this.scoped;

    // Smooth ADS/aim blend (0 = hip, 1 = aiming down sights)
    const targetAim = this.aiming && !this.isReloading ? 1 : 0;
    this.aimBlend += (targetAim - this.aimBlend) * Math.min(1, dt * 15);
    const ab = this.aimBlend;

    const baseX = this.currentId === 'knife' ? 0.24 : 0.22;
    const baseY = this.currentId === 'deagle' ? -0.17 : -0.19;
    const baseZ = this.currentId === 'knife' ? -0.34 : -0.30;
    const aimPos = this.def.aimPos || [baseX, baseY, baseZ];
    const bobScale = 1 - ab * 0.78;
    const recoilScale = 1 - ab * 0.45;

    this.rig.position.set(
      baseX + (aimPos[0] - baseX) * ab + bobX * bobScale - Math.sin(this.knifeSwing * Math.PI) * 0.18,
      baseY + (aimPos[1] - baseY) * ab - bobY * bobScale - equipDrop - reloadDip,
      baseZ + (aimPos[2] - baseZ) * ab + this.recoilZ * recoilScale - Math.sin(this.knifeSwing * Math.PI) * 0.12
    );
    this.rig.rotation.set(
      this.recoilPitch * recoilScale - reloadTilt * 0.45 - Math.sin(this.knifeSwing * Math.PI) * 0.35,
      Math.sin(this.knifeSwing * Math.PI) * 0.85,
      reloadTilt * 0.6
    );

    // Update world tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.t += dt;
      if (tr.t >= tr.life) {
        this.worldScene.remove(tr.line);
        tr.geo.dispose();
        tr.mat.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.mat.opacity = 1 - tr.t / tr.life;
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += dt;
      if (p.t >= p.life) {
        this.worldScene.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(i, 1);
      } else {
        p.vy -= 14.0 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mat.opacity = 1 - p.t / p.life;
      }
    }
  }

  renderOverlay(renderer) {
    renderer.clearDepth();
    renderer.render(this.vmScene, this.vmCamera);
  }
}
