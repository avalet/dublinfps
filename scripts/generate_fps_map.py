"""Generate human-scale FPS collision, waypoint graph, spawns & cover props
from the Dublin 3D OSM data (ENU [x, y] -> glTF [x, -y]).
"""

import json
import math
from pathlib import Path

DUBLIN_3D_OSM = Path(r"C:\Users\user\.gemini\antigravity\scratch\dublin-3d\data\osm")
WALK_DATA_PATH = Path(r"C:\Users\user\.gemini\antigravity\scratch\dublin-web\data\walk_data.json")
OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "fps_map_data.json"


def enu_to_gltf_ring(pts):
    return [[round(float(p[0]), 2), round(-float(p[1]), 2)] for p in pts]


def ring_aabb(pts):
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    return [round(min(xs), 2), round(max(xs), 2), round(min(zs), 2), round(max(zs), 2)]


def point_in_poly(x, z, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / ((zj - zi) + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def dist_to_segment(px, pz, x1, z1, x2, z2):
    dx = x2 - x1
    dz = z2 - z1
    denom = dx * dx + dz * dz
    if denom < 1e-12:
        return math.hypot(px - x1, pz - z1)
    t = max(0.0, min(1.0, ((px - x1) * dx + (pz - z1) * dz) / denom))
    return math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz))


def min_dist_to_ring(x, z, poly):
    n = len(poly)
    best = float("inf")
    for i in range(n):
        p1 = poly[i]
        p2 = poly[(i + 1) % n]
        d = dist_to_segment(x, z, p1[0], p1[1], p2[0], p2[1])
        if d < best:
            best = d
    return best


def is_in_building(x, z, bldg):
    a = bldg["aabb"]
    if x < a[0] or x > a[1] or z < a[2] or z > a[3]:
        return False
    if not point_in_poly(x, z, bldg["poly"]):
        return False
    for hole in bldg["inners"]:
        if point_in_poly(x, z, hole):
            return False
    return True


def is_clear(x, z, buildings, waters, margin=1.2, bounds=None):
    if bounds:
        if (
            x < bounds["x_min"] + 4.0
            or x > bounds["x_max"] - 4.0
            or z < bounds["z_min"] + 4.0
            or z > bounds["z_max"] - 4.0
        ):
            return False
    for b in buildings:
        a = b["aabb"]
        if x + margin < a[0] or x - margin > a[1] or z + margin < a[2] or z - margin > a[3]:
            continue
        if is_in_building(x, z, b):
            return False
        if min_dist_to_ring(x, z, b["poly"]) < margin:
            return False
        for hole in b["inners"]:
            if min_dist_to_ring(x, z, hole) < margin:
                return False
    for w in waters:
        a = w["aabb"]
        if x + margin < a[0] or x - margin > a[1] or z + margin < a[2] or z - margin > a[3]:
            continue
        if point_in_poly(x, z, w["poly"]):
            return False
        if min_dist_to_ring(x, z, w["poly"]) < margin:
            return False
    return True


def nudge_to_clear(x, z, buildings, waters, margin=1.2, bounds=None, max_r=14.0):
    if is_clear(x, z, buildings, waters, margin, bounds):
        return (round(x, 2), round(z, 2))
    step = 1.0
    r = step
    while r <= max_r:
        samples = max(12, int(r * 8))
        for i in range(samples):
            ang = (2.0 * math.pi * i) / samples
            nx = x + math.cos(ang) * r
            nz = z + math.sin(ang) * r
            if is_clear(nx, nz, buildings, waters, margin, bounds):
                return (round(nx, 2), round(nz, 2))
        r += step
    return None


def segments_intersect(ax, az, bx, bz, cx, cz, dx, dz):
    def cross(ox, oz, px, pz):
        return ox * pz - oz * px

    r_x, r_z = bx - ax, bz - az
    s_x, s_z = dx - cx, dz - cz
    denom = cross(r_x, r_z, s_x, s_z)
    if abs(denom) < 1e-9:
        return False
    qpx, qpz = cx - ax, cz - az
    t = cross(qpx, qpz, s_x, s_z) / denom
    u = cross(qpx, qpz, r_x, r_z) / denom
    return 0.0 <= t <= 1.0 and 0.0 <= u <= 1.0


def line_of_sight_2d(x1, z1, x2, z2, buildings):
    minx, maxx = min(x1, x2), max(x1, x2)
    minz, maxz = min(z1, z2), max(z1, z2)
    for b in buildings:
        a = b["aabb"]
        if maxx < a[0] or minx > a[1] or maxz < a[2] or minz > a[3]:
            continue
        rings = [b["poly"]] + b["inners"]
        for ring in rings:
            n = len(ring)
            for i in range(n):
                p1 = ring[i]
                p2 = ring[(i + 1) % n]
                if segments_intersect(x1, z1, x2, z2, p1[0], p1[1], p2[0], p2[1]):
                    return False
    return True


def main():
    raw_buildings = json.loads((DUBLIN_3D_OSM / "tile_google_hq_buildings.json").read_text(encoding="utf-8"))
    raw_waters = json.loads((DUBLIN_3D_OSM / "tile_google_hq_water.json").read_text(encoding="utf-8"))
    raw_roads = json.loads((DUBLIN_3D_OSM / "tile_google_hq_roads.json").read_text(encoding="utf-8"))
    walk_data = json.loads(WALK_DATA_PATH.read_text(encoding="utf-8"))

    bounds = walk_data["bounds"]
    ground_y = walk_data["ground_y"]
    water_y = walk_data["water_y"]
    dart_y = walk_data["dart_y"]
    dart_path = walk_data["dart_path"]

    buildings = []
    skipped_elevated = 0
    for item in raw_buildings:
        btype = str(item.get("building") or "").lower()
        min_h = float(item.get("min_height_m") or 0.0)
        if btype in ("bridge", "roof", "canopy") or min_h >= 2.2:
            skipped_elevated += 1
            continue
        outer = item.get("outer") or []
        if len(outer) < 3:
            continue
        poly = enu_to_gltf_ring(outer)
        inners = [enu_to_gltf_ring(h) for h in (item.get("inners") or []) if len(h) >= 3]
        buildings.append(
            {
                "id": item.get("id", ""),
                "name": item.get("name", "") or "",
                "h": round(float(item.get("height_m") or 10.0), 2),
                "aabb": ring_aabb(poly),
                "poly": poly,
                "inners": inners,
            }
        )

    water_zones = []
    for item in raw_waters:
        outer = item.get("outer") or []
        if len(outer) < 3:
            continue
        poly = enu_to_gltf_ring(outer)
        water_zones.append(
            {
                "id": item.get("id", ""),
                "name": item.get("name", "") or "",
                "aabb": ring_aabb(poly),
                "poly": poly,
            }
        )

    # CT Spawn (Barrow Street south, looking north under the 3-way Skybridge toward Google HQ)
    ct_raw = (-28.5, 108.0)
    ct_pt = nudge_to_clear(ct_raw[0], ct_raw[1], buildings, water_zones, margin=1.5, bounds=bounds)
    assert ct_pt is not None, "Failed to place CT spawn"
    ct_spawn = {"pos": [ct_pt[0], ground_y, ct_pt[1]], "yaw": 0.14}

    # Sites A & B
    sites_raw = [
        {"id": "A", "name": "GOOGLE PLAZA / SKYBRIDGE", "pos": (-21.5, 50.0), "radius": 11.0},
        {"id": "B", "name": "BOLANDS MILLS", "pos": (4.0, -155.0), "radius": 13.0},
    ]
    sites = []
    for s in sites_raw:
        pt = nudge_to_clear(s["pos"][0], s["pos"][1], buildings, water_zones, margin=1.6, bounds=bounds)
        assert pt is not None, f"Failed to place site {s['id']}"
        sites.append(
            {
                "id": s["id"],
                "name": s["name"],
                "pos": [pt[0], ground_y, pt[1]],
                "radius": s["radius"],
            }
        )

    # Candidate T spawns along Barrow Street / Google HQ / Bolands Mills / South Lotts / Grand Canal Quay
    t_candidates = [
        ("google_plaza", (-19.0, 22.0)),
        ("barrow_north_1", (-15.0, -10.0)),
        ("barrow_north_2", (-10.0, -45.0)),
        ("barrow_north_3", (-5.0, -90.0)),
        ("bolands_plaza", (4.0, -155.0)),
        ("south_lotts_1", (32.0, -40.0)),
        ("south_lotts_2", (62.0, -20.0)),
        ("dart_south", (-34.0, 148.0)),
        ("grand_canal_quay_s", (-94.0, 22.0)),
        ("gasworks_rd", (105.0, 130.0)),
    ]
    t_spawns = []
    for label, (cx, cz) in t_candidates:
        pt = nudge_to_clear(cx, cz, buildings, water_zones, margin=1.4, bounds=bounds)
        if pt is not None:
            t_spawns.append({"id": label, "pos": [pt[0], ground_y, pt[1]]})

    # Verify all spawns
    for sp in [ct_spawn] + t_spawns:
        sx, _, sz = sp["pos"]
        assert is_clear(sx, sz, buildings, water_zones, margin=1.2, bounds=bounds), f"Invalid spawn: {sp}"

    # Tactical CS Cover Props along Barrow St, Google Plaza, and Bolands Mills
    prop_specs = [
        # (type, x, z, rotY, sizeX, sizeY, sizeZ, material, stencil)
        ("crate_stack", -24.5, 86.0, 0.14, 2.2, 2.4, 2.2, "wood", ""),
        ("jersey_barrier", -28.0, 74.0, 0.14, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_single", -18.5, 62.0, 0.14, 1.6, 1.35, 1.6, "wood", "A"),
        ("crate_stack", -24.8, 44.0, 0.18, 2.4, 2.5, 2.2, "wood", "A"),
        ("jersey_barrier", -16.5, 34.0, 0.12, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_single", -22.2, 16.0, 0.14, 1.6, 1.35, 1.6, "wood", ""),
        ("jersey_barrier", -12.5, 4.0, 0.14, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_stack", -17.5, -24.0, 0.12, 2.2, 2.4, 2.2, "wood", ""),
        ("jersey_barrier", -8.0, -56.0, 0.10, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_single", -10.0, -76.0, 0.10, 1.7, 1.4, 1.7, "wood", ""),
        ("crate_stack", -1.5, -108.0, 0.08, 2.3, 2.4, 2.3, "wood", ""),
        ("jersey_barrier", 5.5, -134.0, 0.15, 3.2, 1.05, 0.75, "concrete", ""),
        ("crate_stack", -2.5, -148.0, 0.12, 2.4, 2.5, 2.4, "wood", "B"),
        ("crate_single", 10.5, -152.0, -0.25, 1.65, 1.4, 1.65, "wood", "B"),
        ("jersey_barrier", -32.0, 128.0, 0.16, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_single", 35.0, -34.0, -0.45, 1.6, 1.35, 1.6, "wood", ""),
        ("crate_stack", 56.0, -24.0, -0.42, 2.2, 2.4, 2.2, "wood", ""),
        ("jersey_barrier", -86.0, 20.0, 1.45, 3.0, 1.05, 0.75, "concrete", ""),
    ]

    spawn_pts = [(ct_spawn["pos"][0], ct_spawn["pos"][2])] + [
        (s["pos"][0], s["pos"][2]) for s in t_spawns
    ]

    cover_props = []
    for idx, (ptype, px, pz, rot_y, sx, sy, sz, mat, stencil) in enumerate(prop_specs):
        # Compute axis-aligned bounding box accounting for rotation
        c = abs(math.cos(rot_y))
        sn = abs(math.sin(rot_y))
        half_x = (sx * c + sz * sn) * 0.5
        half_z = (sx * sn + sz * c) * 0.5
        req_margin = max(half_x, half_z) + 1.5

        def prop_ok(tx, tz):
            if not is_clear(tx, tz, buildings, water_zones, margin=req_margin, bounds=bounds):
                return False
            # Keep clear of spawns
            for spx, spz in spawn_pts:
                if math.hypot(tx - spx, tz - spz) < max(half_x, half_z) + 2.6:
                    return False
            # Keep clear of other props
            for cp in cover_props:
                if math.hypot(tx - cp["pos"][0], tz - cp["pos"][2]) < 3.5:
                    return False
            return True

        chosen = (px, pz)
        if not prop_ok(px, pz):
            found = None
            for rad in [1.5, 3.0, 4.5, 6.0, 8.0]:
                for k in range(16):
                    ang = (2.0 * math.pi * k) / 16.0
                    tx = px + math.cos(ang) * rad
                    tz = pz + math.sin(ang) * rad
                    if prop_ok(tx, tz):
                        found = (tx, tz)
                        break
                if found:
                    break
            chosen = found

        if chosen is None:
            print(f"SKIP prop {idx} ({ptype}) near ({px}, {pz}): no clear spot")
            continue

        cx, cz = round(chosen[0], 2), round(chosen[1], 2)
        cover_props.append(
            {
                "id": f"prop_{idx}",
                "type": ptype,
                "pos": [cx, ground_y, cz],
                "rotY": round(rot_y, 3),
                "size": [sx, sy, sz],
                "material": mat,
                "stencil": stencil,
                "aabb": [
                    round(cx - half_x, 2),
                    round(cx + half_x, 2),
                    round(cz - half_z, 2),
                    round(cz + half_z, 2),
                ],
                "minY": ground_y,
                "maxY": round(ground_y + sy, 2),
            }
        )

    # Extract walkable street waypoints inside playable combat area
    raw_nodes = []
    min_x, max_x = -120.0, 120.0
    min_z, max_z = -175.0, 155.0

    def try_add_node(x, z):
        if not (min_x <= x <= max_x and min_z <= z <= max_z):
            return
        if not is_clear(x, z, buildings, water_zones, margin=1.25, bounds=bounds):
            return
        for nx, nz in raw_nodes:
            if math.hypot(x - nx, z - nz) < 9.5:
                return
        raw_nodes.append((round(x, 2), round(z, 2)))

    # Seed spawns and sites first so every tactical point connects nicely to the graph
    try_add_node(ct_spawn["pos"][0], ct_spawn["pos"][2])
    for s in sites:
        try_add_node(s["pos"][0], s["pos"][2])
    for sp in t_spawns:
        try_add_node(sp["pos"][0], sp["pos"][2])

    for road in raw_roads:
        if road.get("bridge") or road.get("is_area"):
            continue
        hw = str(road.get("highway") or "").lower()
        if hw in ("steps", "cycleway", "corridor"):
            continue
        coords = road.get("coords") or []
        if len(coords) < 2:
            continue
        gltf_pts = enu_to_gltf_ring(coords)
        for i in range(len(gltf_pts) - 1):
            x0, z0 = gltf_pts[i]
            x1, z1 = gltf_pts[i + 1]
            seg_len = math.hypot(x1 - x0, z1 - z0)
            if seg_len < 0.5:
                continue
            steps = max(1, int(round(seg_len / 14.0)))
            for s_idx in range(steps + 1):
                f = s_idx / steps
                try_add_node(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f)

    # Also keep explicit Barrow St spine nodes for guaranteed crisp north-south flow
    for bx, bz in [
        (-31.0, 130.0), (-26.5, 92.0), (-24.5, 72.0), (-21.5, 50.0),
        (-19.5, 30.0), (-17.5, 10.0), (-14.5, -12.0), (-11.5, -34.0),
        (-8.5, -56.0), (-5.5, -78.0), (-2.5, -104.0), (0.5, -130.0), (4.0, -155.0),
    ]:
        pt = nudge_to_clear(bx, bz, buildings, water_zones, margin=1.3, bounds=bounds, max_r=6.0)
        if pt:
            try_add_node(pt[0], pt[1])

    # Build adjacency graph with clear 2D line of sight
    n_nodes = len(raw_nodes)
    edges = [[] for _ in range(n_nodes)]
    edge_count = 0
    for i in range(n_nodes):
        xi, zi = raw_nodes[i]
        candidates = []
        for j in range(n_nodes):
            if i == j:
                continue
            xj, zj = raw_nodes[j]
            d = math.hypot(xj - xi, zj - zi)
            if 2.0 <= d <= 34.0:
                candidates.append((d, j))
        candidates.sort(key=lambda t: t[0])
        for d, j in candidates:
            if len(edges[i]) >= 6:
                break
            xj, zj = raw_nodes[j]
            if line_of_sight_2d(xi, zi, xj, zj, buildings):
                if j not in edges[i]:
                    edges[i].append(j)
                if i not in edges[j]:
                    edges[j].append(i)
                edge_count += 1

    # Sanity assertions
    invalid_spawns = 0
    for sp in [ct_spawn] + t_spawns:
        sx, _, sz = sp["pos"]
        if not is_clear(sx, sz, buildings, water_zones, margin=1.2, bounds=bounds):
            invalid_spawns += 1

    invalid_props = 0
    for cp in cover_props:
        cx, _, cz = cp["pos"]
        if not is_clear(cx, cz, buildings, water_zones, margin=1.0, bounds=bounds):
            invalid_props += 1

    data = {
        "version": "1.0.0",
        "map_name": "de_dublin_docklands",
        "display_name": "DE_DUBLIN — Grand Canal Dock",
        "bounds": bounds,
        "ground_y": ground_y,
        "water_y": water_y,
        "dart_y": dart_y,
        "dart_path": dart_path,
        "tile_url": "./assets/tiles/tile_google_hq.glb",
        "ct_spawn": ct_spawn,
        "sites": sites,
        "t_spawns": t_spawns,
        "cover_props": cover_props,
        "buildings": buildings,
        "water_zones": water_zones,
        "waypoints": {
            "nodes": [[p[0], p[1]] for p in raw_nodes],
            "edges": edges,
        },
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")

    # Undirected edge count
    unique_edges = sum(len(e) for e in edges) // 2
    isolated = sum(1 for e in edges if len(e) == 0)
    print(f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size / 1024:.1f} KB)")
    print(f"Buildings: {len(buildings)} (skipped {skipped_elevated} elevated bridge/roof/canopy)")
    print(f"Water zones: {len(water_zones)}")
    print(f"CT spawn: {ct_spawn['pos']} yaw={ct_spawn['yaw']}")
    print(f"T spawns: {len(t_spawns)} (invalid: {invalid_spawns})")
    print(f"Sites: {[(s['id'], s['pos']) for s in sites]}")
    print(f"Cover props: {len(cover_props)} (invalid: {invalid_props})")
    print(f"Waypoints: {n_nodes} nodes, {unique_edges} edges (isolated: {isolated})")
    assert invalid_spawns == 0, "Invalid spawns found!"
    assert invalid_props == 0, "Invalid cover props found!"


if __name__ == "__main__":
    main()
