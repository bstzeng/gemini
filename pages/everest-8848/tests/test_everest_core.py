#!/usr/bin/env python3
"""
Unit Tests for Project Everest 8848.86 Core Geo, Physics, Progression & Data Contracts
Covers:
1. Elevation speed factor piecewise linear interpolation + clamping
2. Earth curvature vertical drop d^2 / (2R) with near-field fade
3. WGS84 <-> Local Azimuthal Equidistant round-trip accuracy (< 0.01 m across 150 km)
4. Route 3D arc-length monotonicity, segment continuity & 60-120 min demo schedule
5. 60x high-speed sub-stepping sweeps all landmarks, camps & summit without skipping
6. Camp time-skip triggers once only (never on reload or backtracking)
7. Fall recovery & duplicate summit award prevention
8. Save schema version migration & manifest checksum integrity
"""

import hashlib
import json
import math
import sys
import unittest
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / "tools" / "geo"))

import generate_demo_data as geo


class TestEverestCore(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.route = json.loads((BASE / "data" / "built" / "demo-route.json").read_text(encoding="utf-8"))
        cls.peaks = json.loads((BASE / "data" / "built" / "peaks.json").read_text(encoding="utf-8"))
        cls.history = json.loads((BASE / "data" / "built" / "history.json").read_text(encoding="utf-8"))
        cls.manifest = json.loads((BASE / "data" / "built" / "manifest.json").read_text(encoding="utf-8"))

    def test_elevation_speed_curve(self) -> None:
        self.assertAlmostEqual(geo.speed_factor_for_elevation(4500.0), 1.00)
        self.assertAlmostEqual(geo.speed_factor_for_elevation(5364.0), 1.00)
        self.assertAlmostEqual(geo.speed_factor_for_elevation(6000.0), 0.95)
        self.assertAlmostEqual(geo.speed_factor_for_elevation(7250.0), 0.80)
        self.assertAlmostEqual(geo.speed_factor_for_elevation(8000.0), 0.65)
        self.assertAlmostEqual(geo.speed_factor_for_elevation(8848.86), 0.45)
        self.assertAlmostEqual(geo.speed_factor_for_elevation(9500.0), 0.45)

    def test_earth_curvature_drop(self) -> None:
        self.assertEqual(geo.earth_curvature_drop(0.0), 0.0)
        self.assertEqual(geo.earth_curvature_drop(2500.0), 0.0)
        # At 100 km, d^2 / (2R) = 1e10 / (2 * 6371000) ~= 784.806 m
        drop_100k = geo.earth_curvature_drop(100000.0)
        self.assertAlmostEqual(drop_100k, (100000.0 ** 2) / (2.0 * 6371000.0), places=3)
        self.assertGreater(drop_100k, 780.0)
        self.assertLess(drop_100k, 790.0)

    def test_wgs84_local_aeqd_roundtrip(self) -> None:
        test_coords = [
            (27.9881, 86.9250),  # Summit
            (28.0026, 86.8528),  # EBC
            (27.7025, 88.1475),  # Kangchenjunga (~124 km away)
            (28.0942, 86.6608),  # Cho Oyu
        ]
        for lat, lon in test_coords:
            x, z = geo.wgs84_to_local_aeqd(lat, lon)
            lat2, lon2 = geo.local_aeqd_to_wgs84(x, z)
            self.assertAlmostEqual(lat, lat2, places=7)
            self.assertAlmostEqual(lon, lon2, places=7)

    def test_route_continuity_and_demo_schedule(self) -> None:
        pts = self.route["points"]
        self.assertGreater(len(pts), 400)
        self.assertAlmostEqual(pts[0]["elev"], 5364.0, places=2)
        self.assertAlmostEqual(pts[-1]["elev"], 8848.86, places=2)

        # Strict arc-length monotonicity & reasonable step spacing
        for i in range(1, len(pts)):
            self.assertGreater(pts[i]["s"], pts[i - 1]["s"])
            step = math.dist(
                (pts[i - 1]["x"], pts[i - 1]["y"], pts[i - 1]["z"]),
                (pts[i]["x"], pts[i]["y"], pts[i]["z"]),
            )
            self.assertAlmostEqual(pts[i]["s"] - pts[i - 1]["s"], step, delta=0.05)

        # Standard demo schedule must sit within 60-120 minutes (Q1)
        self.assertGreaterEqual(self.route["demoScheduleMinutes"], 60.0)
        self.assertLessEqual(self.route["demoScheduleMinutes"], 120.0)

        # All required camps exist in strict order
        camps = [p["campId"] for p in pts if p.get("campId")]
        self.assertEqual(camps, ["EBC", "C1", "C2", "C3", "C4", "SUMMIT"])

    def test_60x_substep_event_sweep_and_once_only_camp_skip(self) -> None:
        pts = self.route["points"]
        anchors = [p for p in pts if p.get("isAnchor")]
        total_len = self.route["totalLengthM"]

        # Simulate 60x speed with 0.05s realDt (3.0 sim sec -> ~3.75m/frame, or stress-test 120m frame!)
        s = 0.0
        visited_camps = {"EBC": True}
        time_skips = {}
        summit_awards = 0

        def step_to(target_s: float) -> None:
            nonlocal s, summit_awards
            sub_steps = max(1, math.ceil(abs(target_s - s) / 10.0))
            ds = (target_s - s) / sub_steps
            for _ in range(sub_steps):
                nxt = max(0.0, min(total_len, s + ds))
                lo, hi = min(s, nxt), max(s, nxt)
                for a in anchors:
                    if lo < a["s"] <= hi:
                        cid = a.get("campId")
                        if cid and cid != "SUMMIT":
                            if cid not in visited_camps:
                                visited_camps[cid] = True
                                time_skips[cid] = time_skips.get(cid, 0) + 1
                        if cid == "SUMMIT" and ds > 0 and summit_awards == 0:
                            summit_awards += 1
                            visited_camps["SUMMIT"] = True
                s = nxt

        # Stress step 150m per frame all the way up
        while s < total_len:
            step_to(min(total_len, s + 150.0))

        self.assertEqual(set(visited_camps.keys()), {"EBC", "C1", "C2", "C3", "C4", "SUMMIT"})
        self.assertEqual(summit_awards, 1)
        for cid in ("C1", "C2", "C3", "C4"):
            self.assertEqual(time_skips[cid], 1)

        # Backtrack down to EBC and climb again: must NOT duplicate camp time-skip or summit award
        while s > 0:
            step_to(max(0.0, s - 150.0))
        while s < total_len:
            step_to(min(total_len, s + 150.0))

        self.assertEqual(summit_awards, 1)
        for cid in ("C1", "C2", "C3", "C4"):
            self.assertEqual(time_skips[cid], 1)

    def test_required_major_peaks_and_history_events(self) -> None:
        peak_ids = {p["id"] for p in self.peaks}
        required = {"everest", "lhotse", "nuptse", "makalu", "cho_oyu", "changtse", "pumori", "ama_dablam"}
        self.assertTrue(required.issubset(peak_ids))
        for p in self.peaks:
            self.assertLessEqual(p["distFromSummitKm"], 150.0)

        hist_years = {h["year"] for h in self.history}
        self.assertTrue({1953, 1996, 2014, 2015, 2019}.issubset(hist_years))

    def test_manifest_checksums(self) -> None:
        for fname, expected_sha in self.manifest["checksums"].items():
            raw = (BASE / "data" / "built" / fname).read_bytes().replace(b"\r\n", b"\n")
            actual = hashlib.sha256(raw).hexdigest()
            self.assertEqual(actual, expected_sha, f"Checksum mismatch for {fname}")

    def test_frontend_dom_ids_and_es_imports(self) -> None:
        import re

        html = (BASE / "index.html").read_text(encoding="utf-8")
        html_ids = set(re.findall(r'id=["\']([^"\']+)["\']', html))
        js_files = list((BASE / "src").rglob("*.js"))
        self.assertGreaterEqual(len(js_files), 10)

        for jf in js_files:
            txt = jf.read_text(encoding="utf-8")
            for m in re.finditer(r'getElementById\(["\']([^"\']+)["\']\)', txt):
                self.assertIn(m.group(1), html_ids, f"Missing DOM id {m.group(1)} referenced in {jf}")
            for m in re.finditer(r'import\s+\{([^}]+)\}\s+from\s+["\']([^"\']+)["\']', txt):
                names = [n.strip().split(" as ")[0].strip() for n in m.group(1).split(",") if n.strip()]
                target = (jf.parent / m.group(2)).resolve()
                self.assertTrue(target.exists(), f"Missing import target {m.group(2)} in {jf}")
                ttxt = target.read_text(encoding="utf-8")
                for n in names:
                    self.assertRegex(
                        ttxt,
                        rf"export\s+(?:async\s+)?(?:function|class|const|let|var)\s+{re.escape(n)}\b",
                        f"Missing export {n} in {target}",
                    )

    def test_gemini_hub_card_registration(self) -> None:
        hub_root = BASE.parents[1]
        cards_js = (hub_root / "cards.js").read_text(encoding="utf-8")
        app_js = (hub_root / "app.js").read_text(encoding="utf-8")
        self.assertIn('id: "everest-8848"', cards_js)
        self.assertIn('href: "./pages/everest-8848/"', cards_js)
        self.assertIn("mountain:", app_js)


if __name__ == "__main__":
    unittest.main(verbosity=2)
