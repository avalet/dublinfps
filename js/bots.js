// City-Wide Terrorist Bot AI for "Race to The Spire" across all 6 Dublin tiles.
// Maintains a lively pool of 9 dynamic enemies ahead of the player + 4 Spire Final Defenders!
import * as THREE from 'three';

const BOT_NAMES = ['PHOENIX', 'SHAMROCK', 'DOCKS', 'BARROW', 'RINGSD', 'LIFFEY', 'CANAL', 'HOWTH', 'SPIRE', 'GPO', 'TALBOT', 'QUAY', 'BECKETT'];

const MALE_ADULT_MODELS = [
  'd06_male_adult_01',
  'd07_male_adult_05',
  'd08_male_adult_10',
  'd09_male_adult_15',
  'd10_male_adult_20',
  'd14_business_male_03',
  'd16_construction_male',
  'd18_medical_male_02',
  'd19_pilot_male_01',
];

const MILITARY_PALETTES = [
  [0x3c4a35, 0x2c3626, 0x232820], // Olive Drab / Woodland
  [0x3a4046, 0x282d33, 0x1e2226], // Urban Tactical Charcoal
  [0x56503d, 0x3e3a2c, 0x28251c], // Desert / Ranger Khaki
  [0x2f3c33, 0x434d39, 0x1f2621], // Irish DPM Woodland
];

function applyMilitaryClothes(mesh, palIdx, animUniforms) {
  if (!mesh.isMesh || !mesh.material) return;
  const pal = MILITARY_PALETTES[palIdx % MILITARY_PALETTES.length];
  const mat = mesh.material.clone();
  mat.roughness = 0.86;
  mat.metalness = 0.06;
  const c1 = new THREE.Color(pal[0]);
  const c2 = new THREE.Color(pal[1]);
  const c3 = new THREE.Color(pal[2]);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMilC1 = { value: c1 };
    shader.uniforms.uMilC2 = { value: c2 };
    shader.uniforms.uMilC3 = { value: c3 };
    shader.uniforms.uWalkPhase = animUniforms.uWalkPhase;
    shader.uniforms.uWalkAmp = animUniforms.uWalkAmp;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWalkPhase;\nuniform float uWalkAmp;\nvarying vec3 vMilPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMilPos = position;
        // Dublin 3D GPU vertex-shader walk cycle (leg stride, knee lift, opposite arm swing & torso bounce)
        float legMask = (1.0 - smoothstep(0.10, 0.88, transformed.y)) * smoothstep(0.012, 0.048, abs(transformed.x));
        float armMask = smoothstep(0.68, 1.32, transformed.y) * smoothstep(0.142, 0.225, abs(transformed.x));
        float side = transformed.x >= 0.0 ? 1.0 : -1.0;
        transformed.z += sin(uWalkPhase) * 0.16 * uWalkAmp * legMask * side;
        transformed.z -= sin(uWalkPhase) * 0.11 * uWalkAmp * armMask * side;
        transformed.y += abs(sin(uWalkPhase)) * 0.042 * uWalkAmp;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uMilC1;\nuniform vec3 uMilC2;\nuniform vec3 uMilC3;\nvarying vec3 vMilPos;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Apply military camo/tactical uniform below neck (y < 1.44m), preserving natural face/hair above
        float milMask = 1.0 - smoothstep(1.38, 1.48, vMilPos.y);
        float p1 = sin(vMilPos.x * 16.0 + vMilPos.z * 11.0) * cos(vMilPos.y * 14.0 - vMilPos.x * 8.0);
        float p2 = sin(vMilPos.z * 23.0 - vMilPos.y * 19.0);
        vec3 camo = mix(uMilC1, uMilC2, smoothstep(-0.25, 0.35, p1));
        camo = mix(camo, uMilC3, smoothstep(0.35, 0.75, p2));
        // Darker tactical plate carrier on chest (0.95m - 1.35m)
        float vestMask = smoothstep(0.92, 0.98, vMilPos.y) * (1.0 - smoothstep(1.32, 1.38, vMilPos.y));
        camo = mix(camo, uMilC3 * 0.82, vestMask * 0.55);
        // Dark combat boots (y < 0.22m)
        float bootMask = 1.0 - smoothstep(0.18, 0.24, vMilPos.y);
        camo = mix(camo, vec3(0.08, 0.08, 0.09), bootMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, camo * (0.72 + 0.35 * dot(diffuseColor.rgb, vec3(0.333))), milMask);`
      );
  };
  mat.customProgramCacheKey = () => `mil_uniform_anim_${palIdx % MILITARY_PALETTES.length}`;
  mat.needsUpdate = true;
  mesh.material = mat;
}

function createHumanMilitaryBot(template, idx) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const animUniforms = {
    uWalkPhase: { value: Math.random() * Math.PI * 2 },
    uWalkAmp: { value: 0.0 },
  };

  const clone = template.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, Math.PI, 0);
  const materials = [];
  const baseColors = [];
  clone.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
      applyMilitaryClothes(c, idx, animUniforms);
      materials.push(c.material);
      baseColors.push(c.material.color ? c.material.color.getHex() : 0xffffff);
    }
  });
  bodyGroup.add(clone);

  // Tactical rifle + muzzle flash
  const rifleMat = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.36, metalness: 0.78 });
  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.72), rifleMat);
  rifle.position.set(0.22, 1.18, -0.34);
  const mf = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  mf.position.set(0.22, 1.19, -0.74);
  mf.visible = false;
  bodyGroup.add(rifle, mf);

  // Dummy leg refs so walk bobbing code works cleanly
  const legL = new THREE.Object3D();
  const legR = new THREE.Object3D();
  return { root, bodyGroup, legL, legR, mf, materials, baseColors, animUniforms };
}

function createBotModel() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x3b4239, roughness: 0.85, metalness: 0.08 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.78, metalness: 0.18 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x4b4338, roughness: 0.88, metalness: 0.05 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdab090, roughness: 0.72 });
  const bandanaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, emissive: 0x450a0a, emissiveIntensity: 0.35 });
  const rifleMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.38, metalness: 0.72 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.78 });

  const legGeo = new THREE.BoxGeometry(0.18, 0.72, 0.20);
  const legL = new THREE.Mesh(legGeo, pantsMat); legL.position.set(-0.13, 0.36, 0); legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, pantsMat); legR.position.set(0.13, 0.36, 0); legR.castShadow = true;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), jacketMat);
  torso.position.set(0, 1.03, 0); torso.castShadow = true;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.44, 0.30), vestMat);
  vest.position.set(0, 1.05, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), skinMat);
  head.position.set(0, 1.56, 0); head.castShadow = true;
  const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.178, 0.10, 12), bandanaMat);
  bandana.position.set(0, 1.63, 0);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.08), vestMat);
  visor.position.set(0, 1.56, -0.135);

  const armGeo = new THREE.BoxGeometry(0.13, 0.48, 0.14);
  const armR = new THREE.Mesh(armGeo, jacketMat); armR.position.set(0.28, 1.12, -0.14); armR.rotation.x = 1.25;
  const armL = new THREE.Mesh(armGeo, jacketMat); armL.position.set(-0.22, 1.10, -0.22); armL.rotation.x = 1.32; armL.rotation.z = -0.35;

  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.68), rifleMat);
  rifle.position.set(0.16, 1.14, -0.36);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.22), woodMat);
  stock.position.set(0.16, 1.12, -0.02);

  const mf = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  mf.position.set(0.16, 1.15, -0.74);
  mf.visible = false;

  bodyGroup.add(legL, legR, torso, vest, head, bandana, visor, armR, armL, rifle, stock, mf);

  return {
    root,
    bodyGroup,
    legL,
    legR,
    mf,
    materials: [jacketMat, vestMat, pantsMat, bandanaMat],
    baseColors: [0x3b4239, 0x26292d, 0x4b4338, 0xdc2626],
  };
}

export class BotManager {
  constructor(scene, mapData, collider) {
    this.scene = scene;
    this.mapData = mapData;
    this.collider = collider;
    this.nodes = mapData.waypoints.nodes || [];
    this.edges = mapData.waypoints.edges || [];
    this.bots = [];
    this.spireDefendersSpawned = false;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.humanTemplates = [];
  }

  async loadHumanModels(loader) {
    try {
      const gltf = await new Promise((res, rej) =>
        loader.load('./assets/models/dublin_people_21diverse.glb', res, undefined, rej)
      );
      for (const name of MALE_ADULT_MODELS) {
        const node = gltf.scene.getObjectByName(name);
        if (node) this.humanTemplates.push(node);
      }
    } catch (e) {
      console.warn('Could not load dublin_people_21diverse.glb, using fallback bots:', e);
    }
  }

  _clearBots() {
    for (const b of this.bots) this.group.remove(b.visual.root);
    this.bots = [];
    this.spireDefendersSpawned = false;
  }

  _nearestWaypoint(x, z) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const dx = this.nodes[i][0] - x;
      const dz = this.nodes[i][1] - z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  _pickAheadWaypoint(playerPos, minDist = 48, maxDist = 138, preferSpire = true) {
    const spire = this.mapData.spire_goal.pos;
    const toSx = spire[0] - playerPos.x;
    const toSz = spire[2] - playerPos.z;
    const toSLen = Math.hypot(toSx, toSz) || 1;
    const dirX = toSx / toSLen;
    const dirZ = toSz / toSLen;

    const preferred = [];
    const fallback = [];
    for (let i = 0; i < this.nodes.length; i++) {
      const [nx, nz] = this.nodes[i];
      const dx = nx - playerPos.x;
      const dz = nz - playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist || d > maxDist) continue;
      const dot = (dx / d) * dirX + (dz / d) * dirZ;
      if (preferSpire && dot > 0.15) preferred.push(i);
      else fallback.push(i);
    }
    const pool = preferred.length > 0 ? preferred : fallback;
    if (pool.length === 0) return Math.floor(Math.random() * this.nodes.length);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  _makeBot(idx, nodeIdx, isDefender = false) {
    const visual = this.humanTemplates.length > 0
      ? createHumanMilitaryBot(this.humanTemplates[idx % this.humanTemplates.length], idx)
      : createBotModel();
    const [px, pz] = this.nodes[nodeIdx] || [-20, 40];
    const py = this.mapData.ground_y;
    visual.root.position.set(px, py, pz);
    this.group.add(visual.root);

    return {
      id: idx,
      name: BOT_NAMES[idx % BOT_NAMES.length],
      visual,
      pos: new THREE.Vector3(px, py, pz),
      yaw: 0,
      hp: isDefender ? 120 : 100,
      alive: true,
      isDefender,
      deathTimer: 0,
      respawnCooldown: 0,
      hitFlash: 0,
      state: 'patrol',
      curNode: nodeIdx,
      targetNode: nodeIdx,
      investigatePos: null,
      losTimer: Math.random() * 0.25,
      hasLos: false,
      reactionTimer: 0.45,
      fireTimer: 0.5 + Math.random() * 0.6,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.5,
      spottedTimer: 0,
      mfTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      skill: isDefender ? 0.68 : 0.48,
    };
  }

  _relocateBot(bot, nodeIdx) {
    const [px, pz] = this.nodes[nodeIdx] || [-20, 40];
    bot.pos.set(px, this.mapData.ground_y, pz);
    bot.hp = 100;
    bot.alive = true;
    bot.deathTimer = 0;
    bot.respawnCooldown = 0;
    bot.state = 'patrol';
    bot.curNode = nodeIdx;
    bot.targetNode = nodeIdx;
    bot.investigatePos = null;
    bot.hasLos = false;
    bot.spottedTimer = 0;
    bot.visual.mf.visible = false;
    bot.visual.bodyGroup.rotation.x = 0;
    bot.visual.bodyGroup.position.y = 0;
    bot.visual.root.visible = true;
    bot.visual.root.position.copy(bot.pos);
  }

  startMission(poolCount = 9) {
    this._clearBots();
    const start = this.mapData.ct_spawn.pos;
    const pVec = new THREE.Vector3(start[0], start[1], start[2]);

    // First 2 bots guaranteed up Barrow St (35-90m away) for immediate action
    for (let i = 0; i < poolCount; i++) {
      const minD = i < 2 ? 36 : 55;
      const maxD = i < 2 ? 92 : 175;
      const nIdx = this._pickAheadWaypoint(pVec, minD, maxD, true);
      this.bots.push(this._makeBot(i, nIdx, false));
    }
  }

  spawnSpireDefenders() {
    if (this.spireDefendersSpawned) return;
    this.spireDefendersSpawned = true;
    const spire = this.mapData.spire_goal.pos;
    const candidates = [];
    for (let i = 0; i < this.nodes.length; i++) {
      const [nx, nz] = this.nodes[i];
      const d = Math.hypot(nx - spire[0], nz - spire[2]);
      if (d >= 16 && d <= 85) candidates.push(i);
    }
    for (let k = 0; k < 4; k++) {
      const nIdx = candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : this._nearestWaypoint(spire[0], spire[2]);
      this.bots.push(this._makeBot(this.bots.length, nIdx, true));
    }
  }

  get aliveCount() {
    let n = 0;
    for (const b of this.bots) if (b.alive) n++;
    return n;
  }

  alertAt(pos, radius = 48) {
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) <= radius) {
        if (b.state !== 'combat') {
          b.state = 'investigate';
          b.investigatePos = { x: pos.x, z: pos.z };
        }
        b.spottedTimer = Math.max(b.spottedTimer, 2.5);
      }
    }
  }

  damageBot(bot, amount, part) {
    if (!bot.alive) return { killed: false };
    bot.hp -= amount;
    bot.hitFlash = 0.14;
    bot.spottedTimer = 4.5;
    bot.state = 'combat';

    if (bot.hp <= 0) {
      bot.hp = 0;
      bot.alive = false;
      bot.deathTimer = 0.001;
      bot.respawnCooldown = 5.5;
      bot.visual.mf.visible = false;
      return { killed: true, headshot: part === 'head' };
    }
    return { killed: false, headshot: part === 'head' };
  }

  _pickNextNode(bot, towardPos = null) {
    const nbrs = this.edges[bot.curNode] || [];
    if (nbrs.length === 0) return bot.curNode;
    if (towardPos) {
      let best = nbrs[0];
      let bestD = Infinity;
      for (const n of nbrs) {
        const pt = this.nodes[n];
        const d = Math.hypot(pt[0] - towardPos.x, pt[1] - towardPos.z);
        if (d < bestD) { bestD = d; best = n; }
      }
      return best;
    }
    return nbrs[Math.floor(Math.random() * nbrs.length)];
  }

  update(dt, playerPos, playerSpeed, playerIsRunning, onBotShot) {
    const eyeY = this.mapData.ground_y + 1.56;
    const spire = this.mapData.spire_goal.pos;
    const distToSpire = Math.hypot(spire[0] - playerPos.x, spire[2] - playerPos.z);

    // Spawn 4 Final Defenders around O'Connell St when approaching The Spire!
    if (distToSpire <= 260 && !this.spireDefendersSpawned) {
      this.spawnSpireDefenders();
    }

    for (const bot of this.bots) {
      if (bot.hitFlash > 0) {
        bot.hitFlash = Math.max(0, bot.hitFlash - dt);
        for (let i = 0; i < bot.visual.materials.length; i++) {
          bot.visual.materials[i].color.setHex(bot.hitFlash > 0 ? 0xffffff : bot.visual.baseColors[i]);
        }
      }

      if (!bot.alive) {
        if (bot.deathTimer > 0 && bot.deathTimer < 1.0) {
          bot.deathTimer = Math.min(1.0, bot.deathTimer + dt * 2.8);
          bot.visual.bodyGroup.rotation.x = bot.deathTimer * (Math.PI * 0.48);
          bot.visual.bodyGroup.position.y = -bot.deathTimer * 0.14;
        }
        // Recycle non-defender bots ahead toward The Spire
        if (!bot.isDefender && distToSpire > 90) {
          bot.respawnCooldown -= dt;
          if (bot.respawnCooldown <= 0) {
            const nextNode = this._pickAheadWaypoint(playerPos, 62, 145, true);
            this._relocateBot(bot, nextNode);
          }
        }
        continue;
      }

      const dxP = playerPos.x - bot.pos.x;
      const dzP = playerPos.z - bot.pos.z;
      const distP = Math.hypot(dxP, dzP);

      // Recycle alive non-defender bots left far behind (> 195m) ahead toward The Spire
      if (!bot.isDefender && distP > 195 && distToSpire > 95) {
        const nextNode = this._pickAheadWaypoint(playerPos, 58, 140, true);
        this._relocateBot(bot, nextNode);
        continue;
      }

      // Cull rendering for very distant bots
      bot.visual.root.visible = distP <= 165;

      if (bot.spottedTimer > 0) bot.spottedTimer = Math.max(0, bot.spottedTimer - dt);
      if (bot.mfTimer > 0) {
        bot.mfTimer -= dt;
        if (bot.mfTimer <= 0) bot.visual.mf.visible = false;
      }

      // Sound awareness: running (outer ring) heard from 38m; walking/crouching stays quiet
      if (playerSpeed > 0.5) {
        const hearDist = playerIsRunning ? 38.0 : 6.0;
        if (distP <= hearDist && bot.state === 'patrol') {
          bot.state = 'investigate';
          bot.investigatePos = { x: playerPos.x, z: playerPos.z };
          bot.spottedTimer = Math.max(bot.spottedTimer, 1.5);
        }
      }

      // LOS check every 0.25s
      bot.losTimer -= dt;
      if (bot.losTimer <= 0) {
        bot.losTimer = 0.25;
        if (distP <= 85.0) {
          bot.hasLos = this.collider.hasLineOfSight(
            { x: bot.pos.x, y: eyeY, z: bot.pos.z },
            { x: playerPos.x, y: playerPos.y, z: playerPos.z }
          );
        } else {
          bot.hasLos = false;
        }

        if (bot.hasLos) {
          if (bot.state !== 'combat') {
            bot.state = 'combat';
            bot.reactionTimer = Math.max(0.28, 0.72 - bot.skill * 0.35);
          }
          bot.investigatePos = { x: playerPos.x, z: playerPos.z };
          bot.spottedTimer = Math.max(bot.spottedTimer, 2.8);
        } else if (bot.state === 'combat' && distP > 12.0) {
          bot.state = 'investigate';
        }
      }

      let moveX = 0, moveZ = 0, moveSpeed = 0;

      if (bot.state === 'combat' && bot.hasLos) {
        bot.yaw = Math.atan2(-dxP, -dzP);
        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeTimer = 1.0 + Math.random() * 1.4;
          bot.strafeDir = -bot.strafeDir;
        }
        const nx = distP > 0.01 ? dxP / distP : 0;
        const nz = distP > 0.01 ? dzP / distP : -1;
        moveX = -nz * bot.strafeDir;
        moveZ = nx * bot.strafeDir;
        moveSpeed = 2.0;

        bot.reactionTimer -= dt;
        bot.fireTimer -= dt;
        if (bot.reactionTimer <= 0 && bot.fireTimer <= 0) {
          bot.fireTimer = 0.62 + Math.random() * 0.58 - bot.skill * 0.16;
          bot.visual.mf.visible = true;
          bot.mfTimer = 0.055;
          bot.spottedTimer = 3.5;

          const start = { x: bot.pos.x, y: bot.pos.y + 1.18, z: bot.pos.z };
          const spread = (0.11 - bot.skill * 0.04) * (1 + distP / 85);
          const end = {
            x: playerPos.x + (Math.random() - 0.5) * spread * distP,
            y: playerPos.y - 0.25 + (Math.random() - 0.5) * spread * distP * 0.6,
            z: playerPos.z + (Math.random() - 0.5) * spread * distP,
          };
          const hitProb = Math.max(0.08, Math.min(0.44, 0.40 * bot.skill - distP * 0.0042));
          const hitsPlayer = Math.random() < hitProb;
          const dmg = hitsPlayer ? Math.round(8 + Math.random() * 7) : 0;
          if (onBotShot) onBotShot(bot, start, end, hitsPlayer, dmg);
        }
      } else {
        const tgt = this.nodes[bot.targetNode];
        if (tgt) {
          const tdx = tgt[0] - bot.pos.x;
          const tdz = tgt[1] - bot.pos.z;
          const td = Math.hypot(tdx, tdz);
          if (td < 2.5) {
            bot.curNode = bot.targetNode;
            bot.targetNode = this._pickNextNode(bot, bot.state === 'investigate' ? bot.investigatePos : null);
          } else {
            moveX = tdx / td;
            moveZ = tdz / td;
            moveSpeed = bot.state === 'investigate' ? 3.8 : 2.5;
            bot.yaw = Math.atan2(-moveX, -moveZ);
          }
        }
      }

      if (moveSpeed > 0.1) {
        const res = this.collider.resolveCircleMove(
          bot.pos.x, bot.pos.z,
          bot.pos.x + moveX * moveSpeed * dt,
          bot.pos.z + moveZ * moveSpeed * dt,
          0.45
        );
        const moved = Math.hypot(res.x - bot.pos.x, res.z - bot.pos.z);
        bot.pos.x = res.x;
        bot.pos.z = res.z;
        if (moved < 0.005 && bot.state !== 'combat') {
          bot.targetNode = this._pickNextNode(bot, null);
        }
        bot.walkPhase += dt * (moveSpeed * 2.9);
        bot.visual.legL.rotation.x = Math.sin(bot.walkPhase) * 0.45;
        bot.visual.legR.rotation.x = -Math.sin(bot.walkPhase) * 0.45;
        if (bot.visual.animUniforms) {
          bot.visual.animUniforms.uWalkPhase.value = bot.walkPhase;
          bot.visual.animUniforms.uWalkAmp.value += (1.15 - bot.visual.animUniforms.uWalkAmp.value) * Math.min(1, dt * 8);
        }
      } else {
        bot.visual.legL.rotation.x *= 0.85;
        bot.visual.legR.rotation.x *= 0.85;
        if (bot.visual.animUniforms) {
          bot.visual.animUniforms.uWalkPhase.value += dt * 1.4;
          bot.visual.animUniforms.uWalkAmp.value *= 0.86;
        }
      }

      bot.visual.root.position.copy(bot.pos);
      bot.visual.root.rotation.y = bot.yaw;
    }
  }
}
