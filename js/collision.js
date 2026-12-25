// Fast analytic 2D/3D collision, line-of-sight & hitscan raycasting for Dublin 3D FPS
// Zero Three.js mesh raycasts against the 21 MB city GLB -> solid 60fps on mobile.

export class MapCollider {
  constructor(mapData) {
    this.data = mapData;
    this.bounds = mapData.bounds;
    this.groundY = mapData.ground_y;
    this.buildings = mapData.buildings || [];
    this.waters = mapData.water_zones || [];
    this.props = mapData.cover_props || [];
  }

  pointInPoly(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1];
      const xj = poly[j][0], zj = poly[j][1];
      if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / ((zj - zi) + 1e-12) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }

  isPointInBuilding(x, z, bldg) {
    const a = bldg.aabb;
    if (x < a[0] || x > a[1] || z < a[2] || z > a[3]) return false;
    if (!this.pointInPoly(x, z, bldg.poly)) return false;
    const inners = bldg.inners;
    if (inners && inners.length) {
      for (let i = 0; i < inners.length; i++) {
        if (this.pointInPoly(x, z, inners[i])) return false;
      }
    }
    return true;
  }

  _pushOutFromRing(pos, ring, radius) {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const p1 = ring[i];
      const p2 = ring[(i + 1) % n];
      const dx = p2[0] - p1[0];
      const dz = p2[1] - p1[1];
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 1e-9) continue;
      let t = ((pos.x - p1[0]) * dx + (pos.z - p1[1]) * dz) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const cx = p1[0] + t * dx;
      const cz = p1[1] + t * dz;
      const vx = pos.x - cx;
      const vz = pos.z - cz;
      const dSq = vx * vx + vz * vz;
      if (dSq < radius * radius && dSq > 1e-10) {
        const d = Math.sqrt(dSq);
        const push = radius - d;
        pos.x += (vx / d) * push;
        pos.z += (vz / d) * push;
      }
    }
  }

  isBlocked(x, z, radius = 0.45) {
    const b = this.bounds;
    if (x < b.x_min + 3.5 || x > b.x_max - 3.5 || z < b.z_min + 3.5 || z > b.z_max - 3.5) {
      return true;
    }

    // Cover props (3D AABBs projected to ground)
    for (let i = 0; i < this.props.length; i++) {
      const a = this.props[i].aabb;
      if (x + radius > a[0] && x - radius < a[1] && z + radius > a[2] && z - radius < a[3]) {
        return true;
      }
    }

    // Water basins (keep player & bots out of canal)
    for (let i = 0; i < this.waters.length; i++) {
      const w = this.waters[i];
      const a = w.aabb;
      if (x + radius < a[0] || x - radius > a[1] || z + radius < a[2] || z - radius > a[3]) continue;
      if (this.pointInPoly(x, z, w.poly)) return true;
      const n = w.poly.length;
      for (let j = 0; j < n; j++) {
        const p1 = w.poly[j];
        const p2 = w.poly[(j + 1) % n];
        if (this._distToSegSq(x, z, p1[0], p1[1], p2[0], p2[1]) < radius * radius) return true;
      }
    }

    // All ground-level buildings (respecting courtyard inners)
    for (let i = 0; i < this.buildings.length; i++) {
      const bldg = this.buildings[i];
      const a = bldg.aabb;
      if (x + radius < a[0] || x - radius > a[1] || z + radius < a[2] || z - radius > a[3]) continue;
      if (this.isPointInBuilding(x, z, bldg)) return true;
      if (this._nearRing(x, z, bldg.poly, radius)) return true;
      if (bldg.inners) {
        for (let k = 0; k < bldg.inners.length; k++) {
          if (this._nearRing(x, z, bldg.inners[k], radius)) return true;
        }
      }
    }
    return false;
  }

  _distToSegSq(px, pz, x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-10) {
      const ex = px - x1, ez = pz - z1;
      return ex * ex + ez * ez;
    }
    let t = ((px - x1) * dx + (pz - z1) * dz) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = px - (x1 + t * dx);
    const ez = pz - (z1 + t * dz);
    return ex * ex + ez * ez;
  }

  _nearRing(x, z, ring, radius) {
    const rSq = radius * radius;
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const p1 = ring[i];
      const p2 = ring[(i + 1) % n];
      if (this._distToSegSq(x, z, p1[0], p1[1], p2[0], p2[1]) < rSq) return true;
    }
    return false;
  }

  // Smooth axis-split slide + gentle circle push-out
  resolveCircleMove(curX, curZ, targetX, targetZ, radius = 0.45) {
    let x = curX;
    let z = curZ;

    if (!this.isBlocked(targetX, z, radius)) {
      x = targetX;
    }
    if (!this.isBlocked(x, targetZ, radius)) {
      z = targetZ;
    }

    // Clamp to outer bounds just in case
    const b = this.bounds;
    x = Math.max(b.x_min + 4.0, Math.min(b.x_max - 4.0, x));
    z = Math.max(b.z_min + 4.0, Math.min(b.z_max - 4.0, z));

    // Gentle residual push-out if spawned or squeezed near wall
    const pos = { x, z };
    for (let i = 0; i < this.buildings.length; i++) {
      const bldg = this.buildings[i];
      const a = bldg.aabb;
      if (pos.x + radius < a[0] || pos.x - radius > a[1] || pos.z + radius < a[2] || pos.z - radius > a[3]) continue;
      this._pushOutFromRing(pos, bldg.poly, radius);
    }
    return pos;
  }

  // 3D ray vs AABB slab test
  _rayAABB(ox, oy, oz, dx, dy, dz, minX, maxX, minY, maxY, minZ, maxZ, maxDist) {
    let tMin = 0.0;
    let tMax = maxDist;
    let hitNx = 0, hitNy = 0, hitNz = 0;

    // X slab
    if (Math.abs(dx) < 1e-8) {
      if (ox < minX || ox > maxX) return null;
    } else {
      const inv = 1.0 / dx;
      let t1 = (minX - ox) * inv;
      let t2 = (maxX - ox) * inv;
      let nx = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; nx = 1; }
      if (t1 > tMin) { tMin = t1; hitNx = nx; hitNy = 0; hitNz = 0; }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    // Y slab
    if (Math.abs(dy) < 1e-8) {
      if (oy < minY || oy > maxY) return null;
    } else {
      const inv = 1.0 / dy;
      let t1 = (minY - oy) * inv;
      let t2 = (maxY - oy) * inv;
      let ny = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; ny = 1; }
      if (t1 > tMin) { tMin = t1; hitNx = 0; hitNy = ny; hitNz = 0; }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    // Z slab
    if (Math.abs(dz) < 1e-8) {
      if (oz < minZ || oz > maxZ) return null;
    } else {
      const inv = 1.0 / dz;
      let t1 = (minZ - oz) * inv;
      let t2 = (maxZ - oz) * inv;
      let nz = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; nz = 1; }
      if (t1 > tMin) { tMin = t1; hitNx = 0; hitNy = 0; hitNz = nz; }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    if (tMin <= 0.001 || tMin > maxDist) return null;
    return { t: tMin, nx: hitNx, ny: hitNy, nz: hitNz };
  }

  // Analytic 3D raycast against ground, cover props, and all 476 building walls
  raycastWorld(origin, dir, maxDist = 240.0) {
    const ox = origin.x, oy = origin.y, oz = origin.z;
    const dx = dir.x, dy = dir.y, dz = dir.z;

    let bestDist = maxDist;
    let bestHit = null;

    // 1. Ground plane
    if (dy < -1e-6) {
      const t = (this.groundY - oy) / dy;
      if (t > 0.001 && t < bestDist) {
        bestDist = t;
        bestHit = {
          dist: t,
          point: { x: ox + dx * t, y: this.groundY, z: oz + dz * t },
          normal: { x: 0, y: 1, z: 0 },
          material: 'ground',
        };
      }
    }

    // 2. Cover props (3D AABBs)
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      const a = p.aabb;
      const res = this._rayAABB(ox, oy, oz, dx, dy, dz, a[0], a[1], p.minY, p.maxY, a[2], a[3], bestDist);
      if (res) {
        bestDist = res.t;
        bestHit = {
          dist: res.t,
          point: { x: ox + dx * res.t, y: oy + dy * res.t, z: oz + dz * res.t },
          normal: { x: res.nx, y: res.ny, z: res.nz },
          material: p.material || 'wood',
        };
      }
    }

    // 3. Building walls (2D ray-segment intersection + height check)
    const endX = ox + dx * maxDist;
    const endZ = oz + dz * maxDist;
    const rMinX = Math.min(ox, endX);
    const rMaxX = Math.max(ox, endX);
    const rMinZ = Math.min(oz, endZ);
    const rMaxZ = Math.max(oz, endZ);

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const a = b.aabb;
      if (rMaxX < a[0] || rMinX > a[1] || rMaxZ < a[2] || rMinZ > a[3]) continue;

      // Also check fast AABB overlap against current bestDist segment
      const bMaxY = this.groundY + b.h;
      if (oy > bMaxY && dy >= 0) continue;

      const rings = b.inners && b.inners.length ? [b.poly, ...b.inners] : [b.poly];
      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r];
        const n = ring.length;
        for (let k = 0; k < n; k++) {
          const p1 = ring[k];
          const p2 = ring[(k + 1) % n];
          const sx = p2[0] - p1[0];
          const sz = p2[1] - p1[1];
          const denom = dx * sz - dz * sx;
          if (Math.abs(denom) < 1e-8) continue;
          const qpx = p1[0] - ox;
          const qpz = p1[1] - oz;
          const t = (qpx * sz - qpz * sx) / denom;
          if (t <= 0.01 || t >= bestDist) continue;
          const u = (qpx * dz - qpz * dx) / denom;
          if (u < 0 || u > 1) continue;

          const hy = oy + dy * t;
          if (hy < this.groundY || hy > bMaxY) continue;

          // Compute outward wall normal facing ray origin
          const sl = Math.hypot(sx, sz) || 1;
          let nx = -sz / sl;
          let nz = sx / sl;
          if (nx * dx + nz * dz > 0) {
            nx = -nx;
            nz = -nz;
          }

          bestDist = t;
          bestHit = {
            dist: t,
            point: { x: ox + dx * t, y: hy, z: oz + dz * t },
            normal: { x: nx, y: 0, z: nz },
            material: 'wall',
          };
        }
      }
    }

    return bestHit;
  }

  hasLineOfSight(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dz = p2.z - p1.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
    const hit = this.raycastWorld(p1, dir, dist - 0.15);
    return hit === null;
  }

  // Exact headshot sphere + body vertical cylinder check against alive bots
  raycastBots(origin, dir, maxDist, bots) {
    let best = null;
    let bestDist = maxDist;

    const ox = origin.x, oy = origin.y, oz = origin.z;
    const dx = dir.x, dy = dir.y, dz = dir.z;

    for (let i = 0; i < bots.length; i++) {
      const bot = bots[i];
      if (!bot.alive) continue;

      const bx = bot.pos.x;
      const by = bot.pos.y;
      const bz = bot.pos.z;

      // 1. Head sphere (radius 0.24 m at y + 1.56 m)
      const hx = bx;
      const hy = by + 1.56;
      const hz = bz;
      const hr = 0.26;
      const fx = ox - hx;
      const fy = oy - hy;
      const fz = oz - hz;
      const bCoef = fx * dx + fy * dy + fz * dz;
      const cCoef = fx * fx + fy * fy + fz * fz - hr * hr;
      const disc = bCoef * bCoef - cCoef;
      if (disc >= 0) {
        const t = -bCoef - Math.sqrt(disc);
        if (t > 0.1 && t < bestDist) {
          bestDist = t;
          best = {
            bot,
            part: 'head',
            dist: t,
            point: { x: ox + dx * t, y: oy + dy * t, z: oz + dz * t },
          };
        }
      }

      // 2. Body cylinder (radius 0.37 m, y from 0.05 to 1.44 m)
      const br = 0.37;
      const a2 = dx * dx + dz * dz;
      if (a2 > 1e-6) {
        const lx = ox - bx;
        const lz = oz - bz;
        const b2 = 2 * (lx * dx + lz * dz);
        const c2 = lx * lx + lz * lz - br * br;
        const disc2 = b2 * b2 - 4 * a2 * c2;
        if (disc2 >= 0) {
          const t = (-b2 - Math.sqrt(disc2)) / (2 * a2);
          if (t > 0.1 && t < bestDist) {
            const hyHit = oy + dy * t;
            if (hyHit >= by + 0.05 && hyHit <= by + 1.44) {
              bestDist = t;
              best = {
                bot,
                part: 'body',
                dist: t,
                point: { x: ox + dx * t, y: hyHit, z: oz + dz * t },
              };
            }
          }
        }
      }
    }

    return best;
  }
}
