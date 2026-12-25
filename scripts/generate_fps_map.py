"""Generate full 6-tile Dublin FPS collision, bridges, waypoint graph,
Spire goal, cover props & pickup spots from Dublin 3D OSM data.
ENU [x, y] -> glTF [x, -y].
"""

import json
import math
from pathlib import Path

DUBLIN_3D_OSM = Path(r"C:\Users\user\.gemini\antigravity\scratch\dublin-3d\data\osm")
WALK_DATA_PATH = Path(r"C:\Users\user\.gemini\antigravity\scratch\dublin-web\data\walk_data.json")
OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "fps_map_data.json"

TILE_ORDER = [
    ("tile_google_hq", 1),
    ("tile_grand_canal_square", 2),
    ("tile_liffey_beckett", 2),
    ("tile_custom_house_ifsc", 2),
    ("tile_oconnell_temple_bar", 2),
    ("tile_grafton_stephens_green", 2),
]


def round1(v):
    return round(float(v), 1)


def enu_to_gltf_ring(pts):
    return [[round1(p[0]), round1(-p[1])] for p in pts]


def simplify_ring(poly, tol=0.18):
    if len(poly) <= 4:
        return poly
    out = []
    n = len(poly)
    for i in range(n):
        prev = poly[(i - 1) % n]
        cur = poly[i]
        nxt = poly[(i + 1) % n]
        # Skip duplicate consecutive points
        if math.hypot(cur[0] - prev[0], cur[1] - prev[1]) < 0.08:
            continue
        dx = nxt[0] - prev[0]
        dz = nxt[1] - prev[1]
        seg_len = math.hypot(dx, dz)
        if seg_len < 1e-4:
            continue
        # Perpendicular distance from cur to prev-nxt
        dist = abs(dx * (prev[1] - cur[1]) - (prev[0] - cur[0]) * dz) / seg_len
        if dist >= tol:
            out.append(cur)
    return out if len(out) >= 3 else poly


def ring_aabb(pts):
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    return [round1(min(xs)), round1(max(xs)), round1(min(zs)), round1(max(zs))]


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


class SpatialIndex:
    def __init__(self, cell_size=60.0):
        self.cell = cell_size
        self.grid = {}

    def insert(self, aabb, idx):
        cx0 = int(math.floor(aabb[0] / self.cell))
        cx1 = int(math.floor(aabb[1] / self.cell))
        cz0 = int(math.floor(aabb[2] / self.cell))
        cz1 = int(math.floor(aabb[3] / self.cell))
        for cx in range(cx0, cx1 + 1):
            for cz in range(cz0, cz1 + 1):
                key = (cx, cz)
                self.grid.setdefault(key, []).append(idx)

    def query(self, x, z, margin):
        cx0 = int(math.floor((x - margin) / self.cell))
        cx1 = int(math.floor((x + margin) / self.cell))
        cz0 = int(math.floor((z - margin) / self.cell))
        cz1 = int(math.floor((z + margin) / self.cell))
        seen = set()
        out = []
        for cx in range(cx0, cx1 + 1):
            for cz in range(cz0, cz1 + 1):
                for idx in self.grid.get((cx, cz), ()):
                    if idx not in seen:
                        seen.add(idx)
                        out.append(idx)
        return out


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


def is_in_water_raw(x, z, waters, water_idx):
    for wi in water_idx.query(x, z, 0.5):
        w = waters[wi]
        a = w["aabb"]
        if x < a[0] or x > a[1] or z < a[2] or z > a[3]:
            continue
        if point_in_poly(x, z, w["poly"]):
            return True
    return False


def is_on_bridge(x, z, bridges, bridge_idx):
    for bi in bridge_idx.query(x, z, 1.0):
        x1, z1, x2, z2, hw = bridges[bi]
        if dist_to_segment(x, z, x1, z1, x2, z2) <= hw:
            return True
    return False


def is_clear(x, z, buildings, b_idx, waters, w_idx, bridges, br_idx, margin=1.2, bounds=None):
    if bounds:
        if (
            x < bounds["x_min"] + 4.0
            or x > bounds["x_max"] - 4.0
            or z < bounds["z_min"] + 4.0
            or z > bounds["z_max"] - 4.0
        ):
            return False
    for bi in b_idx.query(x, z, margin):
        b = buildings[bi]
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

    on_br = is_on_bridge(x, z, bridges, br_idx)
    if not on_br:
        for wi in w_idx.query(x, z, margin):
            w = waters[wi]
            a = w["aabb"]
            if x + margin < a[0] or x - margin > a[1] or z + margin < a[2] or z - margin > a[3]:
                continue
            if point_in_poly(x, z, w["poly"]):
                return False
            if min_dist_to_ring(x, z, w["poly"]) < margin:
                return False
    return True


def nudge_to_clear(x, z, buildings, b_idx, waters, w_idx, bridges, br_idx, margin=1.2, bounds=None, max_r=18.0):
    if is_clear(x, z, buildings, b_idx, waters, w_idx, bridges, br_idx, margin, bounds):
        return (round1(x), round1(z))
    r = 1.0
    while r <= max_r:
        samples = max(12, int(r * 8))
        for i in range(samples):
            ang = (2.0 * math.pi * i) / samples
            nx = x + math.cos(ang) * r
            nz = z + math.sin(ang) * r
            if is_clear(nx, nz, buildings, b_idx, waters, w_idx, bridges, br_idx, margin, bounds):
                return (round1(nx), round1(nz))
        r += 1.0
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


def line_of_sight_2d(x1, z1, x2, z2, buildings, b_idx):
    minx, maxx = min(x1, x2), max(x1, x2)
    minz, maxz = min(z1, z2), max(z1, z2)
    cx = 0.5 * (minx + maxx)
    cz = 0.5 * (minz + maxz)
    rad = 0.5 * math.hypot(maxx - minx, maxz - minz) + 2.0
    for bi in b_idx.query(cx, cz, rad):
        b = buildings[bi]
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
    walk_data = json.loads(WALK_DATA_PATH.read_text(encoding="utf-8"))
    bounds = walk_data["bounds"]
    ground_y = walk_data["ground_y"]
    water_y = walk_data["water_y"]
    dart_y = walk_data["dart_y"]
    dart_path = walk_data["dart_path"]

    # Tiles list (Google HQ immediate priority=1, rest stream progressively toward Spire)
    wd_tiles_map = {t["id"]: t for t in walk_data.get("tiles", [])}
    tiles = []
    for tid, prio in TILE_ORDER:
        t = wd_tiles_map.get(tid)
        if not t:
            continue
        tiles.append(
            {
                "id": tid,
                "name": t.get("name", tid),
                "url": t.get("url", f"./assets/tiles/{tid}.glb"),
                "bounds": t.get("bounds"),
                "size_bytes": t.get("size_bytes", 24000000),
                "priority": prio,
            }
        )

    # 1. Load & deduplicate all ground-level buildings across all 6 tiles
    buildings = []
    b_idx = SpatialIndex(60.0)
    seen_b = set()
    skipped_elevated = 0

    for tid, _ in TILE_ORDER:
        bf = DUBLIN_3D_OSM / f"{tid}_buildings.json"
        if not bf.exists():
            continue
        for item in json.loads(bf.read_text(encoding="utf-8")):
            bid = item.get("id", "")
            if bid in seen_b:
                continue
            seen_b.add(bid)
            btype = str(item.get("building") or "").lower()
            min_h = float(item.get("min_height_m") or 0.0)
            if btype in ("bridge", "roof", "canopy") or min_h >= 2.2:
                skipped_elevated += 1
                continue
            outer = item.get("outer") or []
            if len(outer) < 3:
                continue
            poly = simplify_ring(enu_to_gltf_ring(outer), tol=0.22)
            inners = [
                simplify_ring(enu_to_gltf_ring(h), tol=0.22)
                for h in (item.get("inners") or [])
                if len(h) >= 3
            ]
            aabb = ring_aabb(poly)
            idx = len(buildings)
            buildings.append(
                {
                    "id": bid,
                    "h": round1(item.get("height_m") or 10.0),
                    "aabb": aabb,
                    "poly": poly,
                    "inners": inners,
                }
            )
            b_idx.insert(aabb, idx)

    # 2. Load water zones directly from walk_data (already merged & in glTF coords!)
    water_zones = []
    w_idx = SpatialIndex(100.0)
    for w in walk_data.get("water_zones", []):
        poly = [[round1(p[0]), round1(p[1])] for p in w.get("poly", [])]
        if len(poly) < 3:
            continue
        aabb = ring_aabb(poly)
        idx = len(water_zones)
        water_zones.append({"id": w.get("id", ""), "name": w.get("name", ""), "aabb": aabb, "poly": poly})
        w_idx.insert(aabb, idx)

    # 3. Extract all bridge corridors (OSM bridges + any road segment crossing a water zone)
    bridges = []
    br_idx = SpatialIndex(60.0)
    seen_road_segs = set()

    def add_bridge(x1, z1, x2, z2, hw):
        key = (round(x1), round(z1), round(x2), round(z2))
        if key in seen_road_segs:
            return
        seen_road_segs.add(key)
        seg = [round1(x1), round1(z1), round1(x2), round1(z2), round1(hw)]
        aabb = [
            min(x1, x2) - hw,
            max(x1, x2) + hw,
            min(z1, z2) - hw,
            max(z1, z2) + hw,
        ]
        idx = len(bridges)
        bridges.append(seg)
        br_idx.insert(aabb, idx)

    for tid, _ in TILE_ORDER:
        rf = DUBLIN_3D_OSM / f"{tid}_roads.json"
        if not rf.exists():
            continue
        for road in json.loads(rf.read_text(encoding="utf-8")):
            coords = road.get("coords") or []
            if len(coords) < 2:
                continue
            pts = enu_to_gltf_ring(coords)
            is_br = bool(road.get("bridge"))
            hw = max(5.2, float(road.get("width_m") or 6.5) * 0.78)
            for i in range(len(pts) - 1):
                x1, z1 = pts[i]
                x2, z2 = pts[i + 1]
                mx = 0.5 * (x1 + x2)
                mz = 0.5 * (z1 + z2)
                if (
                    is_br
                    or is_in_water_raw(x1, z1, water_zones, w_idx)
                    or is_in_water_raw(mx, mz, water_zones, w_idx)
                    or is_in_water_raw(x2, z2, water_zones, w_idx)
                ):
                    add_bridge(x1, z1, x2, z2, hw)

    # Explicit safety corridors for landmark pedestrian/road bridges
    safety_bridges = [
        (-118.0, -192.0, -106.0, -220.0, 10.0),  # Bolands Twin Bridges
        (-346.0, -630.0, -346.0, -735.0, 11.5),  # Samuel Beckett Bridge
        (-789.0, -710.0, -789.0, -790.0, 8.5),   # Seán O'Casey Bridge
        (-1526.0, -785.0, -1526.0, -890.0, 16.0),  # O'Connell Bridge
        (-1752.0, -640.0, -1752.0, -715.0, 7.5),   # Ha'penny Bridge
    ]
    for x1, z1, x2, z2, hw in safety_bridges:
        add_bridge(x1, z1, x2, z2, hw)

    # 4. Start (Google HQ / Barrow St) & Goal (The Spire on O'Connell St)
    ct_pt = nudge_to_clear(-28.5, 108.0, buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=1.5, bounds=bounds)
    assert ct_pt is not None, "Failed to place CT spawn"
    ct_spawn = {"pos": [ct_pt[0], ground_y, ct_pt[1]], "yaw": 0.14}

    spire_pt = nudge_to_clear(-1578.0, -1012.0, buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=1.5, bounds=bounds)
    assert spire_pt is not None, "Failed to place Spire goal"
    spire_goal = {
        "name": "THE SPIRE (O'CONNELL ST)",
        "pos": [spire_pt[0], ground_y, spire_pt[1]],
        "radius": 16.0,
    }

    # 5. Tactical CS Cover Props along Barrow St -> Grand Canal Sq -> Beckett -> Custom House -> O'Connell -> Spire
    prop_specs = [
        ("crate_stack", -24.5, 86.0, 0.14, 2.2, 2.4, 2.2, "wood", ""),
        ("jersey_barrier", -28.0, 74.0, 0.14, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_single", -18.5, 62.0, 0.14, 1.6, 1.35, 1.6, "wood", ""),
        ("crate_stack", -24.8, 44.0, 0.18, 2.4, 2.5, 2.2, "wood", ""),
        ("jersey_barrier", -16.5, 34.0, 0.12, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_single", -22.2, 16.0, 0.14, 1.6, 1.35, 1.6, "wood", ""),
        ("crate_stack", -17.5, -24.0, 0.12, 2.2, 2.4, 2.2, "wood", ""),
        ("jersey_barrier", -8.0, -56.0, 0.10, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_stack", -2.5, -148.0, 0.12, 2.4, 2.5, 2.4, "wood", ""),
        ("crate_stack", -172.0, -408.0, 0.2, 2.3, 2.4, 2.3, "wood", ""),
        ("jersey_barrier", -196.0, -424.0, 0.6, 3.0, 1.05, 0.75, "concrete", ""),
        ("jersey_barrier", -346.0, -615.0, 0.0, 3.2, 1.05, 0.75, "concrete", ""),
        ("crate_stack", -352.0, -760.0, 0.1, 2.2, 2.4, 2.2, "wood", ""),
        ("jersey_barrier", -785.0, -695.0, 0.0, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_stack", -1120.0, -785.0, 0.2, 2.4, 2.5, 2.2, "wood", ""),
        ("jersey_barrier", -1526.0, -772.0, 0.0, 3.2, 1.05, 0.75, "concrete", ""),
        ("crate_stack", -1566.0, -965.0, 0.15, 2.4, 2.4, 2.2, "wood", "S"),
        ("jersey_barrier", -1590.0, -982.0, 0.25, 3.0, 1.05, 0.75, "concrete", ""),
        ("crate_single", -1564.0, -1028.0, -0.2, 1.8, 1.4, 1.8, "wood", "S"),
    ]
    cover_props = []
    for idx, (ptype, px, pz, rot_y, sx, sy, sz, mat, stencil) in enumerate(prop_specs):
        c = abs(math.cos(rot_y))
        sn = abs(math.sin(rot_y))
        half_x = (sx * c + sz * sn) * 0.5
        half_z = (sx * sn + sz * c) * 0.5
        req_margin = max(half_x, half_z) + 1.4

        def prop_ok(tx, tz):
            if not is_clear(tx, tz, buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=req_margin, bounds=bounds):
                return False
            if math.hypot(tx - ct_pt[0], tz - ct_pt[1]) < 4.5:
                return False
            if math.hypot(tx - spire_pt[0], tz - spire_pt[1]) < 9.0:
                return False
            for cp in cover_props:
                if math.hypot(tx - cp["pos"][0], tz - cp["pos"][2]) < 4.0:
                    return False
            return True

        chosen = (px, pz) if prop_ok(px, pz) else None
        if chosen is None:
            for rad in [2.0, 4.0, 6.0, 9.0, 12.0]:
                for k in range(16):
                    ang = (2.0 * math.pi * k) / 16.0
                    tx = px + math.cos(ang) * rad
                    tz = pz + math.sin(ang) * rad
                    if prop_ok(tx, tz):
                        chosen = (tx, tz)
                        break
                if chosen:
                    break
        if chosen is None:
            continue
        cx, cz = round1(chosen[0]), round1(chosen[1])
        cover_props.append(
            {
                "id": f"prop_{idx}",
                "type": ptype,
                "pos": [cx, ground_y, cz],
                "rotY": round(rot_y, 3),
                "size": [sx, sy, sz],
                "material": mat,
                "stencil": stencil,
                "aabb": [round1(cx - half_x), round1(cx + half_x), round1(cz - half_z), round1(cz + half_z)],
                "minY": ground_y,
                "maxY": round1(ground_y + sy),
            }
        )

    # 6. Full-city street waypoint graph (used for dynamic bot patrols AND random pickups!)
    nodes = []
    node_idx = SpatialIndex(40.0)

    def try_add_node(x, z, min_sep=26.0):
        if not is_clear(x, z, buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=1.35, bounds=bounds):
            return False
        for ni in node_idx.query(x, z, min_sep):
            nx, nz = nodes[ni]
            if math.hypot(x - nx, z - nz) < min_sep:
                return False
        idx = len(nodes)
        pt = [round1(x), round1(z)]
        nodes.append(pt)
        node_idx.insert([pt[0], pt[0], pt[1], pt[1]], idx)
        return True

    # Seed key spine nodes first so Barrow St, Grand Canal Sq, Bridges, Custom House & Spire are densely covered
    try_add_node(ct_pt[0], ct_pt[1], min_sep=10.0)
    try_add_node(spire_pt[0], spire_pt[1], min_sep=10.0)
    for lm in walk_data.get("landmarks", []):
        p = lm.get("pos") or [0, 0, 0]
        pt = nudge_to_clear(p[0], p[2], buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=1.4, bounds=bounds, max_r=14.0)
        if pt:
            try_add_node(pt[0], pt[1], min_sep=18.0)

    for tid, _ in TILE_ORDER:
        rf = DUBLIN_3D_OSM / f"{tid}_roads.json"
        if not rf.exists():
            continue
        for road in json.loads(rf.read_text(encoding="utf-8")):
            if road.get("is_area"):
                continue
            hw = str(road.get("highway") or "").lower()
            if hw in ("steps", "corridor"):
                continue
            coords = road.get("coords") or []
            if len(coords) < 2:
                continue
            pts = enu_to_gltf_ring(coords)
            for i in range(len(pts) - 1):
                x0, z0 = pts[i]
                x1, z1 = pts[i + 1]
                seg_len = math.hypot(x1 - x0, z1 - z0)
                if seg_len < 1.0:
                    continue
                steps = max(1, int(round(seg_len / 28.0)))
                for s_i in range(steps + 1):
                    f = s_i / steps
                    # Tighter spacing near start (Barrow St) and Spire finish
                    tx = x0 + (x1 - x0) * f
                    tz = z0 + (z1 - z0) * f
                    sep = 22.0 if (math.hypot(tx - ct_pt[0], tz - ct_pt[1]) < 220 or math.hypot(tx - spire_pt[0], tz - spire_pt[1]) < 260) else 34.0
                    try_add_node(tx, tz, min_sep=sep)

    # Extra pickup/combat nodes right near Barrow Street start so action & loot start immediately
    for bx, bz in [
        (-25.0, 82.0), (-22.0, 56.0), (-19.0, 26.0), (-14.0, -8.0),
        (-9.0, -48.0), (-3.0, -96.0), (2.0, -142.0),
    ]:
        pt = nudge_to_clear(bx, bz, buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=1.4, bounds=bounds, max_r=8.0)
        if pt:
            try_add_node(pt[0], pt[1], min_sep=14.0)

    # Build sparse street graph adjacency edges using spatial hash LOS check
    edges = [[] for _ in range(len(nodes))]
    for i, (xi, zi) in enumerate(nodes):
        cands = []
        for j in node_idx.query(xi, zi, 68.0):
            if i == j:
                continue
            xj, zj = nodes[j]
            d = math.hypot(xj - xi, zj - zi)
            if 4.0 <= d <= 68.0:
                cands.append((d, j))
        cands.sort(key=lambda t: t[0])
        for d, j in cands:
            if len(edges[i]) >= 5:
                break
            xj, zj = nodes[j]
            if line_of_sight_2d(xi, zi, xj, zj, buildings, b_idx):
                if j not in edges[i]:
                    edges[i].append(j)
                if i not in edges[j]:
                    edges[j].append(i)

    # Verify landmarks (compact subset for HUD district labels)
    landmarks = [
        {"id": lm["id"], "title": lm["title"], "pos": [round1(lm["pos"][0]), round1(lm["pos"][2])]}
        for lm in walk_data.get("landmarks", [])
    ]

    # Verify start, goal & cover props
    assert is_clear(ct_pt[0], ct_pt[1], buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=1.2, bounds=bounds)
    assert is_clear(spire_pt[0], spire_pt[1], buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=1.2, bounds=bounds)
    for cp in cover_props:
        assert is_clear(cp["pos"][0], cp["pos"][2], buildings, b_idx, water_zones, w_idx, bridges, br_idx, margin=0.8, bounds=bounds)

    # Test major bridge crossings!
    bridge_checks = [
        ("Bolands Twin Bridge", -112.0, -206.0),
        ("Samuel Beckett Bridge", -346.0, -680.0),
        ("Sean OCasey Bridge", -789.0, -750.0),
        ("OConnell Bridge", -1526.0, -838.0),
        ("Hapenny Bridge", -1752.0, -674.0),
    ]
    for bname, bx, bz in bridge_checks:
        on_b = is_on_bridge(bx, bz, bridges, br_idx)
        print(f"Bridge check {bname:24s} ({bx:7.1f}, {bz:6.1f}): on_bridge={on_b}")

    data = {
        "version": "2.0.0",
        "map_name": "dublin_spire_run",
        "display_name": "DE_DUBLIN — Race to The Spire",
        "bounds": bounds,
        "ground_y": ground_y,
        "water_y": water_y,
        "dart_y": dart_y,
        "dart_path": dart_path,
        "tiles": tiles,
        "ct_spawn": ct_spawn,
        "spire_goal": spire_goal,
        "landmarks": landmarks,
        "cover_props": cover_props,
        "buildings": buildings,
        "water_zones": water_zones,
        "bridge_corridors": bridges,
        "waypoints": {
            "nodes": nodes,
            "edges": edges,
        },
        "pickup_spots": nodes,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")

    size_kb = OUT_PATH.stat().st_size / 1024
    unique_edges = sum(len(e) for e in edges) // 2
    dist_goal = math.hypot(spire_pt[0] - ct_pt[0], spire_pt[1] - ct_pt[1])
    print(f"Wrote {OUT_PATH} ({size_kb:.1f} KB)")
    print(f"Tiles: {len(tiles)} | Buildings: {len(buildings)} (skipped {skipped_elevated}) | Water: {len(water_zones)} | Bridges: {len(bridges)}")
    print(f"CT Start: {ct_spawn['pos']} -> Spire Goal: {spire_goal['pos']} ({dist_goal:.0f} m straight line)")
    print(f"Cover props: {len(cover_props)} | Waypoints/Pickup spots: {len(nodes)} | Edges: {unique_edges}")


if __name__ == "__main__":
    main()
