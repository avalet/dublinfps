// Tactical CS Cover Props (shipping crates, jersey barriers, Site A/B ground beacons)
// plus the animated elevated Dublin DART train along the Grand Canal Dock viaduct.
import * as THREE from 'three';

function makeCrateTexture(stencil = '') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Warm CS wooden crate base
  ctx.fillStyle = '#9c7447';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal planks
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#a67d4f' : '#8f693e';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#5c4124';
    ctx.fillRect(0, y + 30, 256, 2);
  }

  // Diagonal cross brace + outer frame
  ctx.strokeStyle = '#73532f';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 234, 234);

  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(234, 234);
  ctx.strokeStyle = '#7a5832';
  ctx.lineWidth = 16;
  ctx.stroke();

  // Corner nail bolts
  ctx.fillStyle = '#3b2c1d';
  for (const x of [16, 240]) {
    for (const y of [16, 240]) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Site A/B red spray stencil
  if (stencil) {
    ctx.save();
    ctx.fillStyle = 'rgba(210, 42, 32, 0.85)';
    ctx.font = 'bold 118px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stencil, 128, 134);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeConcreteTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b9296';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1600; i++) {
    const v = 115 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 3, 3);
  }
  // Caution hazard stripe band along top
  ctx.fillStyle = '#d9a425';
  ctx.fillRect(0, 8, 256, 14);
  ctx.fillStyle = '#202427';
  for (let x = -20; x < 280; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x + 12, 8);
    ctx.lineTo(x + 4, 22);
    ctx.lineTo(x - 8, 22);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDartTrain() {
  const group = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x0b7a4b, roughness: 0.35, metalness: 0.25 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.32, metalness: 0.2 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc9d0d6, roughness: 0.35, metalness: 0.55 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x162936, roughness: 0.1, metalness: 0.55 });

  for (let c = -1; c <= 1; c++) {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.75, 16.5), green);
    body.position.y = 1.65;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.38, 16.4), silver);
    roof.position.y = 3.16;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.42, 16.56), yellow);
    stripe.position.y = 1.05;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.92, 14.8), glass);
    win.position.y = 2.02;
    car.add(body, roof, stripe, win);
    car.position.z = c * 17.6;
    group.add(car);
  }
  return group;
}

export class TacticalPropsManager {
  constructor(scene, mapData) {
    this.scene = scene;
    this.mapData = mapData;
    this.group = new THREE.Group();
    this.beacons = [];
    this.dart = null;
    this.dartT = 0.22;
    this.dartDir = 1;
    this._buildProps();
    this._buildSiteBeacons();
    this._buildDart();
    scene.add(this.group);
  }

  _buildProps() {
    const woodPlain = new THREE.MeshStandardMaterial({
      map: makeCrateTexture(''),
      roughness: 0.85,
      metalness: 0.04,
    });
    const woodA = new THREE.MeshStandardMaterial({
      map: makeCrateTexture('A'),
      roughness: 0.85,
      metalness: 0.04,
    });
    const woodB = new THREE.MeshStandardMaterial({
      map: makeCrateTexture('B'),
      roughness: 0.85,
      metalness: 0.04,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: makeConcreteTexture(),
      roughness: 0.9,
      metalness: 0.05,
    });

    for (const p of this.mapData.cover_props || []) {
      const [sx, sy, sz] = p.size;
      const mat =
        p.material === 'concrete'
          ? concreteMat
          : p.stencil === 'A'
            ? woodA
            : p.stencil === 'B'
              ? woodB
              : woodPlain;

      if (p.type === 'crate_stack') {
        const g = new THREE.Group();
        const lowerH = sy * 0.54;
        const upperH = sy - lowerH;
        const low = new THREE.Mesh(new THREE.BoxGeometry(sx, lowerH, sz), mat);
        low.position.y = lowerH * 0.5;
        low.castShadow = true;
        low.receiveShadow = true;
        const up = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.72, upperH, sz * 0.72), woodPlain);
        up.position.set(sx * 0.08, lowerH + upperH * 0.5, -sz * 0.06);
        up.rotation.y = 0.22;
        up.castShadow = true;
        up.receiveShadow = true;
        g.add(low, up);
        g.position.set(p.pos[0], p.pos[1], p.pos[2]);
        g.rotation.y = p.rotY || 0;
        this.group.add(g);
      } else {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
        mesh.position.set(p.pos[0], p.pos[1] + sy * 0.5, p.pos[2]);
        mesh.rotation.y = p.rotY || 0;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
  }

  _buildSiteBeacons() {
    for (const s of this.mapData.sites || []) {
      const ringGeo = new THREE.RingGeometry(2.6, 3.2, 32);
      ringGeo.rotateX(-Math.PI / 2);
      const color = s.id === 'A' ? 0xf59e0b : 0x38bdf8;
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(s.pos[0], s.pos[1] + 0.08, s.pos[2]);
      this.group.add(ring);

      // Subtle floating site label sprite
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d');
      ctx.fillStyle = s.id === 'A' ? 'rgba(245, 158, 11, 0.90)' : 'rgba(56, 189, 248, 0.90)';
      ctx.beginPath();
      ctx.arc(80, 80, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f1720';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = '#0f1720';
      ctx.font = 'bold 82px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.id, 80, 85);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthTest: true })
      );
      sprite.position.set(s.pos[0], s.pos[1] + 5.8, s.pos[2]);
      sprite.scale.set(2.1, 2.1, 1);
      this.group.add(sprite);
      this.beacons.push({ ring, sprite, baseY: s.pos[1] + 5.8 });
    }
  }

  _buildDart() {
    if (!this.mapData.dart_path || this.mapData.dart_path.length < 2) return;
    this.dart = createDartTrain();
    this.group.add(this.dart);
    this._updateDartPos();
  }

  _updateDartPos() {
    const dp = this.mapData.dart_path;
    if (!this.dart || !dp || dp.length < 2) return;
    const x0 = dp[0][0], z0 = dp[0][1];
    const x1 = dp[1][0], z1 = dp[1][1];
    const x = x0 + (x1 - x0) * this.dartT;
    const z = z0 + (z1 - z0) * this.dartT;
    this.dart.position.set(x, this.mapData.dart_y || 10.48, z);
    this.dart.rotation.y = Math.atan2(x1 - x0, z1 - z0);
  }

  update(dt, elapsed) {
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      b.sprite.position.y = b.baseY + Math.sin(elapsed * 2.2 + i * 1.4) * 0.28;
      const s = 1 + Math.sin(elapsed * 3.0 + i) * 0.05;
      b.ring.scale.set(s, 1, s);
    }

    if (this.dart) {
      this.dartT += dt * 0.032 * this.dartDir;
      if (this.dartT > 1.05) { this.dartT = 1.05; this.dartDir = -1; }
      if (this.dartT < -0.05) { this.dartT = -0.05; this.dartDir = 1; }
      this._updateDartPos();
    }
  }
}
