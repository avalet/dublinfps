// Randomized Health Syringes & Ammunition Crates across Dublin 3D
import * as THREE from 'three';

function createSyringeMesh() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.set(0.35, 0, -0.52);

  // Translucent emerald liquid barrel
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd1fae5, transparent: true, opacity: 0.72, roughness: 0.15, metalness: 0.1,
  });
  const liquidMat = new THREE.MeshStandardMaterial({
    color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.45, roughness: 0.2,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.92 });

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 12), glassMat);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.44, 10), liquidMat);
  liquid.position.y = -0.05;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 12), whiteMat);
  collar.position.y = 0.31;
  const flange = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.14), whiteMat);
  flange.position.y = 0.32;
  const plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.32, 8), whiteMat);
  plungerRod.position.y = 0.48;
  const plungerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.04, 10), whiteMat);
  plungerCap.position.y = 0.64;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.10, 10), steelMat);
  hub.position.y = -0.36;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.32, 8), steelMat);
  needle.position.y = -0.56;

  body.add(barrel, liquid, collar, flange, plungerRod, plungerCap, hub, needle);
  body.position.y = 0.92;

  // Ground emerald halo ring
  const ringGeo = new THREE.RingGeometry(0.55, 0.72, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.06;

  g.add(body, ring);
  g.userData.floatGroup = body;
  g.userData.ring = ring;
  return g;
}

function createAmmoBoxMesh() {
  const g = new THREE.Group();
  const boxGroup = new THREE.Group();

  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x3f5233, roughness: 0.58, metalness: 0.25,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.95, roughness: 0.32, metalness: 0.4,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24, roughness: 0.25, metalness: 0.85,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2428, roughness: 0.5, metalness: 0.7 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.46), oliveMat);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.11, 0.50), oliveMat);
  lid.position.y = 0.23;
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.54), darkMat);
  latch.position.y = 0.14;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.09, 0.48), stripeMat);
  stripe.position.y = -0.02;

  // Mini brass cartridge icons on top
  for (const xOff of [-0.16, 0, 0.16]) {
    const bullet = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 8), brassMat);
    bullet.rotation.z = Math.PI / 2;
    bullet.position.set(xOff, 0.33, 0);
    boxGroup.add(bullet);
  }
  boxGroup.add(base, lid, latch, stripe);
  boxGroup.position.y = 0.72;

  // Ground amber halo ring
  const ringGeo = new THREE.RingGeometry(0.58, 0.76, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.06;

  g.add(boxGroup, ring);
  g.userData.floatGroup = boxGroup;
  g.userData.ring = ring;
  return g;
}

export class PickupManager {
  constructor(scene, mapData) {
    this.scene = scene;
    this.mapData = mapData;
    this.group = new THREE.Group();
    this.items = [];
    scene.add(this.group);
  }

  clear() {
    for (const it of this.items) {
      this.group.remove(it.mesh);
    }
    this.items = [];
  }

  spawnRandom(healthCount = 46, ammoCount = 46) {
    this.clear();
    const spots = (this.mapData.pickup_spots || []).slice();
    const start = this.mapData.ct_spawn.pos;
    const spire = this.mapData.spire_goal.pos;
    const groundY = this.mapData.ground_y;

    // Shuffle randomly every match
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = spots[i]; spots[i] = spots[j]; spots[j] = tmp;
    }

    const used = [];
    const pickOk = (pt, minSep = 26.0) => {
      if (Math.hypot(pt[0] - start[0], pt[1] - start[2]) < 14.0) return false;
      if (Math.hypot(pt[0] - spire[0], pt[1] - spire[2]) < 14.0) return false;
      for (let i = 0; i < used.length; i++) {
        if (Math.hypot(pt[0] - used[i][0], pt[1] - used[i][1]) < minSep) return false;
      }
      return true;
    };

    const addItem = (type, pt) => {
      used.push(pt);
      const mesh = type === 'health' ? createSyringeMesh() : createAmmoBoxMesh();
      mesh.position.set(pt[0], groundY, pt[1]);
      mesh.visible = false;
      this.group.add(mesh);
      this.items.push({
        type,
        x: pt[0],
        z: pt[1],
        mesh,
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
    };

    let hLeft = healthCount;
    let aLeft = ammoCount;

    // Guarantee early loot near Barrow St start (first 165m)
    const earlySpots = spots.filter((p) => {
      const d = Math.hypot(p[0] - start[0], p[1] - start[2]);
      return d >= 18 && d <= 165;
    });
    for (const pt of earlySpots) {
      if (hLeft > healthCount - 2 && pickOk(pt, 22)) { addItem('health', pt); hLeft--; }
      else if (aLeft > ammoCount - 2 && pickOk(pt, 22)) { addItem('ammo', pt); aLeft--; }
    }

    // Guarantee late-game loot near O'Connell St / Spire approaches (within 260m of Spire)
    const lateSpots = spots.filter((p) => Math.hypot(p[0] - spire[0], p[1] - spire[2]) <= 260);
    for (const pt of lateSpots) {
      if (hLeft > healthCount - 5 && pickOk(pt, 24)) { addItem('health', pt); hLeft--; }
      else if (aLeft > ammoCount - 5 && pickOk(pt, 24)) { addItem('ammo', pt); aLeft--; }
    }

    // Fill remainder randomly across all 6 Dublin districts
    for (const pt of spots) {
      if (hLeft <= 0 && aLeft <= 0) break;
      if (!pickOk(pt, 28.0)) continue;
      if (hLeft >= aLeft && hLeft > 0) {
        addItem('health', pt);
        hLeft--;
      } else if (aLeft > 0) {
        addItem('ammo', pt);
        aLeft--;
      }
    }
  }

  update(dt, elapsed, playerPos, canTakeHealth, canTakeAmmo, onCollect) {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.collected) continue;
      const dist = Math.hypot(it.x - playerPos.x, it.z - playerPos.z);

      // Cull far pickup meshes for crisp mobile performance
      const vis = dist <= 145;
      if (it.mesh.visible !== vis) it.mesh.visible = vis;
      if (!vis) continue;

      const fg = it.mesh.userData.floatGroup;
      const ring = it.mesh.userData.ring;
      fg.position.y = (it.type === 'health' ? 0.94 : 0.74) + Math.sin(elapsed * 2.8 + it.phase) * 0.14;
      fg.rotation.y += dt * 1.45;
      const rs = 1 + Math.sin(elapsed * 3.5 + it.phase) * 0.10;
      ring.scale.set(rs, 1, rs);

      if (dist <= 2.2) {
        if (it.type === 'health' && canTakeHealth) {
          it.collected = true;
          it.mesh.visible = false;
          if (onCollect) onCollect(it);
        } else if (it.type === 'ammo' && canTakeAmmo) {
          it.collected = true;
          it.mesh.visible = false;
          if (onCollect) onCollect(it);
        }
      }
    }
  }
}
