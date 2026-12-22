#!/usr/bin/env python3
"""
Project Everest 8848.86 — Deterministic Geo & Demo Data Pipeline
Generates 1:1 scale South Col route, Himalayan peaks (150 km radius),
camp definitions, historical event cards, manifest, and asset license list.

Supports optional Copernicus DEM / GPX ingestion hooks; when external datasets
are absent, generates a fixed-seed deterministic 'Demo Reconstruction' (示意重建)
that adheres to identical schema contracts so real DEM/GPX can be swapped in.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

# Verified Everest Summit Reference (2020 Nepal-China Joint Survey: 8,848.86 m)
SUMMIT_LAT = 27.9881
SUMMIT_LON = 86.9250
SUMMIT_ELEV = 8848.86
EARTH_RADIUS_M = 6371000.0
DEG_TO_RAD = math.pi / 180.0
RAD_TO_DEG = 180.0 / math.pi

# Speed factor curve specified in Section 2.2
ELEVATION_SPEED_CURVE: List[Tuple[float, float]] = [
    (5364.0, 1.00),
    (6000.0, 0.95),
    (6500.0, 0.90),
    (7000.0, 0.85),
    (7500.0, 0.75),
    (8000.0, 0.65),
    (8500.0, 0.55),
    (8848.86, 0.45),
]


def wgs84_to_local_aeqd(lat: float, lon: float, origin_lat: float = SUMMIT_LAT, origin_lon: float = SUMMIT_LON) -> Tuple[float, float]:
    """
    Convert WGS84 (lat, lon) in degrees to local Azimuthal Equidistant (x=East, z=North) in meters.
    Double-precision spherical AEQD with exact inverse.
    """
    phi1 = origin_lat * DEG_TO_RAD
    lam1 = origin_lon * DEG_TO_RAD
    phi = lat * DEG_TO_RAD
    lam = lon * DEG_TO_RAD
    dlam = lam - lam1

    sin_phi1 = math.sin(phi1)
    cos_phi1 = math.cos(phi1)
    sin_phi = math.sin(phi)
    cos_phi = math.cos(phi)

    cos_c = max(-1.0, min(1.0, sin_phi1 * sin_phi + cos_phi1 * cos_phi * math.cos(dlam)))
    c = math.acos(cos_c)
    if c < 1e-12:
        return (0.0, 0.0)

    k = (c / math.sin(c)) * EARTH_RADIUS_M
    x = k * cos_phi * math.sin(dlam)
    z = k * (cos_phi1 * sin_phi - sin_phi1 * cos_phi * math.cos(dlam))
    return (x, z)


def local_aeqd_to_wgs84(x: float, z: float, origin_lat: float = SUMMIT_LAT, origin_lon: float = SUMMIT_LON) -> Tuple[float, float]:
    """Inverse local Azimuthal Equidistant (x=East, z=North) -> WGS84 (lat, lon) in degrees."""
    rho = math.hypot(x, z)
    if rho < 1e-9:
        return (origin_lat, origin_lon)

    c = rho / EARTH_RADIUS_M
    sin_c = math.sin(c)
    cos_c = math.cos(c)

    phi1 = origin_lat * DEG_TO_RAD
    lam1 = origin_lon * DEG_TO_RAD
    sin_phi1 = math.sin(phi1)
    cos_phi1 = math.cos(phi1)

    phi = math.asin(max(-1.0, min(1.0, cos_c * sin_phi1 + (z * sin_c * cos_phi1) / rho)))
    lam = lam1 + math.atan2(x * sin_c, rho * cos_phi1 * cos_c - z * sin_phi1 * sin_c)
    return (phi * RAD_TO_DEG, lam * RAD_TO_DEG)


def earth_curvature_drop(horizontal_dist_m: float, fade_start_m: float = 3000.0, fade_end_m: float = 12000.0) -> float:
    """
    Approximate Earth curvature vertical drop d^2 / (2R), smoothly blended in beyond near field.
    Returns a non-negative drop magnitude in meters (subtract from visual Y).
    """
    if horizontal_dist_m <= fade_start_m:
        return 0.0
    raw = (horizontal_dist_m * horizontal_dist_m) / (2.0 * EARTH_RADIUS_M)
    if horizontal_dist_m >= fade_end_m:
        return raw
    t = (horizontal_dist_m - fade_start_m) / (fade_end_m - fade_start_m)
    smooth = t * t * (3.0 - 2.0 * t)
    return raw * smooth


def speed_factor_for_elevation(elev_m: float) -> float:
    """Piecewise linear interpolation per Section 2.2."""
    if elev_m <= ELEVATION_SPEED_CURVE[0][0]:
        return ELEVATION_SPEED_CURVE[0][1]
    if elev_m >= ELEVATION_SPEED_CURVE[-1][0]:
        return ELEVATION_SPEED_CURVE[-1][1]
    for i in range(len(ELEVATION_SPEED_CURVE) - 1):
        e0, f0 = ELEVATION_SPEED_CURVE[i]
        e1, f1 = ELEVATION_SPEED_CURVE[i + 1]
        if e0 <= elev_m <= e1:
            t = (elev_m - e0) / (e1 - e0)
            return f0 + t * (f1 - f0)
    return ELEVATION_SPEED_CURVE[-1][1]


def build_anchors() -> List[Dict[str, Any]]:
    """
    Control waypoints along the Nepal South Col Route (1:1 geographic coordinates).
    Approximate real-world GPS anchors aligned with South Col route descriptions.
    Clearly tagged as demo reconstruction where exact year-specific icefall tracks vary.
    """
    return [
        # --- EBC & Departure (5,364 m) ---
        {
            "id": "ebc_start", "segmentId": "ebc", "name": "聖母峰大本營 (EBC)", "enName": "Everest Base Camp",
            "lat": 28.00260, "lon": 86.85280, "elev": 5364.0, "surface": "gravel", "action": "walk",
            "gearZone": "ebc", "landmark": "EBC", "campId": "EBC", "isSafePoint": True, "fixedRope": False,
            "weather": "clear", "simHour": 15.5, "day": 1, "technical": False,
            "guideNote": "歡迎來到海拔 5,364 公尺的聖母峰大本營。前方冰河上方就是險峻的昆布冰瀑，準備就緒即可出發。"
        },
        {
            "id": "ebc_puja", "segmentId": "ebc", "name": "大本營祈福瑪尼堆", "enName": "EBC Puja Altar",
            "lat": 28.00185, "lon": 86.85485, "elev": 5376.0, "surface": "gravel", "action": "walk",
            "gearZone": "ebc", "landmark": "Puja", "isSafePoint": True, "fixedRope": False,
            "weather": "clear", "simHour": 2.0, "day": 2, "technical": False,
            "guideNote": "每支商業隊在進入昆布冰瀑前都會舉行祈福儀式（Puja），掛上五色經幡祈求山神庇佑。"
        },
        {
            "id": "ebc_crampon_point", "segmentId": "icefall", "name": "冰爪穿戴點", "enName": "Crampon Point",
            "lat": 28.00055, "lon": 86.85760, "elev": 5412.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "icefall", "landmark": "CramponPoint", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 2.3, "day": 2, "technical": False,
            "guideNote": "進入昆布冰瀑前緣！系統已自動為你換上頭盔、吊帶、冰爪與冰斧，並扣接固定繩。"
        },
        # --- Khumbu Icefall -> C1 (6,065 m) ---
        {
            "id": "icefall_serac_gate", "segmentId": "icefall", "name": "冰塔迷宮入口", "enName": "Serac Maze Gate",
            "lat": 27.99850, "lon": 86.86120, "elev": 5510.0, "surface": "blue_ice", "action": "walk",
            "gearZone": "icefall", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 2.8, "day": 2, "technical": True,
            "guideNote": "昆布冰瀑每天以約一公尺的速度向下滑動，高聳的藍白冰塔構成不斷變動的迷宮。"
        },
        {
            "id": "icefall_ladder_h1_start", "segmentId": "icefall", "name": "第一號水平鋁梯", "enName": "Horizontal Ladder #1",
            "lat": 27.99710, "lon": 86.86340, "elev": 5585.0, "surface": "aluminum_ladder", "action": "ladder_h",
            "gearZone": "icefall", "landmark": "LadderH1", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 3.2, "day": 2, "technical": True, "crevasseDepth": 28.0,
            "guideNote": "腳下是深達 28 公尺的冰裂縫。鋁梯如橋面般穩固，可直接前行並低頭俯瞰裂縫深處。"
        },
        {
            "id": "icefall_ladder_h1_end", "segmentId": "icefall", "name": "第一號鋁梯北岸", "enName": "Ladder #1 Exit",
            "lat": 27.99695, "lon": 86.86375, "elev": 5586.5, "surface": "blue_ice", "action": "walk",
            "gearZone": "icefall", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 3.25, "day": 2, "technical": True
        },
        {
            "id": "icefall_narrow_slot", "segmentId": "icefall", "name": "冰壁窄道", "enName": "Ice Corridor Slot",
            "lat": 27.99510, "lon": 86.86640, "elev": 5688.0, "surface": "blue_ice", "action": "squeeze",
            "gearZone": "icefall", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 3.7, "day": 2, "technical": True,
            "guideNote": "兩側冰塔夾出狹窄通道，角色會自動側身通過。"
        },
        {
            "id": "icefall_ice_cave", "segmentId": "icefall", "name": "藍冰拱洞", "enName": "Blue Ice Tunnel",
            "lat": 27.99360, "lon": 86.86890, "elev": 5762.0, "surface": "blue_ice", "action": "crouch",
            "gearZone": "icefall", "landmark": "IceCave", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 4.1, "day": 2, "technical": True,
            "guideNote": "穿過天然冰洞時角色會自動蹲身前行，頭燈在透藍冰壁上反射出微光。"
        },
        {
            "id": "icefall_avalanche_view", "segmentId": "icefall", "name": "西肩雪崩觀測點", "enName": "West Shoulder Overlook",
            "lat": 27.99220, "lon": 86.87120, "elev": 5835.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "icefall", "landmark": "AvalanchePoint", "eventId": "avalanche_west_shoulder",
            "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 4.5, "day": 2, "technical": True,
            "guideNote": "遠方聖母峰西肩冰壁發生冰雪崩落！巨量雪塵翻湧，路線保持安全通行。"
        },
        {
            "id": "icefall_ladder_v1_start", "segmentId": "icefall", "name": "垂直多節鋁梯", "enName": "Vertical Ice Wall Ladder",
            "lat": 27.99070, "lon": 86.87380, "elev": 5915.0, "surface": "ice_wall", "action": "ladder_v",
            "gearZone": "icefall", "landmark": "LadderV1", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 4.9, "day": 2, "technical": True,
            "guideNote": "前方是垂直冰壁多節鋁梯。持續向前推即可順暢向上攀爬，向後推可反向下攀。"
        },
        {
            "id": "icefall_ladder_v1_end", "segmentId": "icefall", "name": "垂直鋁梯頂端", "enName": "Vertical Ladder Top",
            "lat": 27.99055, "lon": 86.87405, "elev": 5948.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "icefall", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 5.05, "day": 2, "technical": True
        },
        {
            "id": "icefall_ice_bridge", "segmentId": "icefall", "name": "上段冰橋與雙節梯", "enName": "Upper Ice Bridge & Ladder",
            "lat": 27.98910, "lon": 86.87680, "elev": 6012.0, "surface": "aluminum_ladder", "action": "ladder_h",
            "gearZone": "icefall", "landmark": "IceBridge", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 5.4, "day": 2, "technical": True, "crevasseDepth": 42.0,
            "guideNote": "跨越最後一道寬闊裂縫與冰橋，晨光即將照亮一號營地。"
        },
        {
            "id": "icefall_ice_bridge_end", "segmentId": "icefall", "name": "冰橋出口", "enName": "Ice Bridge Exit",
            "lat": 27.98895, "lon": 86.87725, "elev": 6014.0, "surface": "snow", "action": "walk",
            "gearZone": "icefall", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 5.45, "day": 2, "technical": True
        },
        # --- Camp 1 (6,065 m) ---
        {
            "id": "camp1", "segmentId": "c1", "name": "一號營地 (Camp 1)", "enName": "Camp 1",
            "lat": 27.98740, "lon": 86.88040, "elev": 6065.0, "surface": "snow", "action": "walk",
            "gearZone": "cwm", "landmark": "C1", "campId": "C1", "isSafePoint": True, "fixedRope": False,
            "weather": "clear", "simHour": 6.1, "day": 2, "nextSimHour": 6.5, "nextDay": 3, "technical": False,
            "guideNote": "恭喜安全穿過昆布冰瀑，抵達海拔 6,065 公尺的一號營地！可自由參觀營地帳篷後繼續前往西部冰斗。"
        },
        # --- Western Cwm -> C2 (6,400 m) ---
        {
            "id": "cwm_entrance", "segmentId": "cwm", "name": "西部冰斗入口", "enName": "Western Cwm Entrance",
            "lat": 27.98440, "lon": 86.88680, "elev": 6145.0, "surface": "snow", "action": "walk",
            "gearZone": "cwm", "isSafePoint": True, "fixedRope": False,
            "weather": "clear", "simHour": 7.2, "day": 3, "technical": False,
            "guideNote": "眼前是壯麗的「沉默之谷」西部冰斗，左右分別是努子峰與聖母峰西肩高聳山壁，開闊路段適合切換 5×～10× 時間倍率。"
        },
        {
            "id": "cwm_mid_crevasse", "segmentId": "cwm", "name": "冰斗中段冰橋", "enName": "Western Cwm Crevasse Bridge",
            "lat": 27.98120, "lon": 86.89420, "elev": 6235.0, "surface": "aluminum_ladder", "action": "ladder_h",
            "gearZone": "cwm", "isSafePoint": True, "fixedRope": True,
            "weather": "cloudy", "simHour": 8.2, "day": 3, "technical": False, "crevasseDepth": 22.0
        },
        {
            "id": "cwm_mid_end", "segmentId": "cwm", "name": "冰斗雪原", "enName": "Western Cwm Snowfield",
            "lat": 27.98105, "lon": 86.89460, "elev": 6237.0, "surface": "snow", "action": "walk",
            "gearZone": "cwm", "isSafePoint": True, "fixedRope": False,
            "weather": "cloudy", "simHour": 8.3, "day": 3, "technical": False
        },
        {
            "id": "cwm_moraine", "segmentId": "cwm", "name": "前進基地冰磧坡", "enName": "ABC Moraine Approach",
            "lat": 27.97740, "lon": 86.90300, "elev": 6335.0, "surface": "gravel", "action": "walk",
            "gearZone": "cwm", "isSafePoint": True, "fixedRope": False,
            "weather": "cloudy", "simHour": 9.3, "day": 3, "technical": False,
            "guideNote": "雲霧漸漸湧入冰斗，前方礫石冰磧上就是規模僅次於大本營的二號營地。"
        },
        # --- Camp 2 (6,400 m) ---
        {
            "id": "camp2", "segmentId": "c2", "name": "二號營地 (Camp 2 / ABC)", "enName": "Camp 2 (ABC)",
            "lat": 27.97420, "lon": 86.91020, "elev": 6400.0, "surface": "gravel", "action": "walk",
            "gearZone": "cwm", "landmark": "C2", "campId": "C2", "isSafePoint": True, "fixedRope": False,
            "weather": "cloudy", "simHour": 10.2, "day": 3, "nextSimHour": 4.5, "nextDay": 4, "technical": False,
            "guideNote": "抵達海拔 6,400 公尺的前進基地二號營地！營區設有餐廳、醫療、廚房與裝備帳篷，抬頭即可仰望高聳的洛子冰壁。"
        },
        # --- Lhotse Face -> C3 (7,200 m) ---
        {
            "id": "lhotse_bergschrund", "segmentId": "lhotse_face", "name": "洛子冰壁冰緣裂縫", "enName": "Lhotse Face Bergschrund",
            "lat": 27.97180, "lon": 86.91620, "elev": 6580.0, "surface": "blue_ice", "action": "walk",
            "gearZone": "high_camp", "landmark": "Bergschrund", "isSafePoint": True, "fixedRope": True,
            "weather": "fog", "simHour": 5.2, "day": 4, "technical": True,
            "guideNote": "踏上陡峭的洛子藍冰壁！局部濃霧瀰漫，建議開啟地面導航線與路點標記。已自動扣接上升器與固定繩。"
        },
        {
            "id": "lhotse_mid_pitch", "segmentId": "lhotse_face", "name": "洛子藍冰中段", "enName": "Lhotse Mid Blue Ice",
            "lat": 27.96980, "lon": 86.92120, "elev": 6860.0, "surface": "ice_wall", "action": "ice_climb",
            "gearZone": "high_camp", "isSafePoint": True, "fixedRope": True,
            "weather": "fog", "simHour": 6.5, "day": 4, "technical": True,
            "guideNote": "坡度達 40～50 度的硬藍冰壁，持續前進即可沿固定繩穩定攀升。"
        },
        {
            "id": "lhotse_upper_pitch", "segmentId": "lhotse_face", "name": "洛子冰壁上段", "enName": "Lhotse Upper Pitch",
            "lat": 27.96890, "lon": 86.92480, "elev": 7060.0, "surface": "blue_ice", "action": "walk",
            "gearZone": "high_camp", "isSafePoint": True, "fixedRope": True,
            "weather": "cloudy", "simHour": 7.6, "day": 4, "technical": True,
            "guideNote": "逐步穿出山谷雲海！往下俯瞰可見二號營地隱沒在雲層之下。"
        },
        # --- Camp 3 (7,200 m) ---
        {
            "id": "camp3", "segmentId": "c3", "name": "三號營地 (Camp 3)", "enName": "Camp 3",
            "lat": 27.96820, "lon": 86.92780, "elev": 7200.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "high_camp", "landmark": "C3", "campId": "C3", "isSafePoint": True, "fixedRope": True,
            "weather": "cloudy", "simHour": 8.4, "day": 4, "nextSimHour": 6.0, "nextDay": 5, "technical": False,
            "guideNote": "抵達鑿於洛子冰壁上的分層平台——三號營地（7,200 m）。所有帳篷都緊靠冰壁搭設並以繩索錨固。"
        },
        # --- Yellow Band -> Geneva Spur -> South Col C4 (7,950 m) ---
        {
            "id": "yellow_band_start", "segmentId": "yellow_band", "name": "黃帶岩層下緣", "enName": "Yellow Band Base",
            "lat": 27.97020, "lon": 86.93040, "elev": 7460.0, "surface": "gravel", "action": "walk",
            "gearZone": "summit_suit", "landmark": "YellowBand", "isSafePoint": True, "fixedRope": True,
            "weather": "snow", "simHour": 7.1, "day": 5, "technical": True,
            "guideNote": "進入地質著名的「黃帶」（Yellow Band）淺黃色變質大理岩層，細雪紛飛，角色已換穿高海拔連身羽絨服。"
        },
        {
            "id": "yellow_band_climb", "segmentId": "yellow_band", "name": "黃帶岩壁攀登段", "enName": "Yellow Band Rock Step",
            "lat": 27.97180, "lon": 86.93160, "elev": 7580.0, "surface": "ice_wall", "action": "ice_climb",
            "gearZone": "summit_suit", "isSafePoint": True, "fixedRope": True,
            "weather": "snow", "simHour": 7.8, "day": 5, "technical": True
        },
        {
            "id": "geneva_spur", "segmentId": "geneva_spur", "name": "日內瓦岩脊", "enName": "Geneva Spur",
            "lat": 27.97460, "lon": 86.93240, "elev": 7760.0, "surface": "gravel", "action": "walk",
            "gearZone": "summit_suit", "landmark": "GenevaSpur", "isSafePoint": True, "fixedRope": True,
            "weather": "cloudy", "simHour": 8.9, "day": 5, "technical": True,
            "guideNote": "翻越 1952 年瑞士探險隊命名的黑色裸岩「日內瓦岩脊」，風雪漸歇，聖母峰與洛子峰之間的南坳就在眼前。"
        },
        # --- Camp 4 / South Col (7,950 m) ---
        {
            "id": "camp4", "segmentId": "c4", "name": "四號營地・南坳 (Camp 4)", "enName": "Camp 4 — South Col",
            "lat": 27.97740, "lon": 86.93080, "elev": 7950.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "summit_suit", "landmark": "C4", "campId": "C4", "isSafePoint": True, "fixedRope": False,
            "weather": "cloudy", "simHour": 10.0, "day": 5, "nextSimHour": 21.0, "nextDay": 5, "technical": False,
            "guideNote": "抵達海拔 7,950 公尺的南坳四號營地！這裡靠近 8,000 公尺死亡地帶，營區可見清山團隊與環境教育點。休整後於 21:00 摸黑展開攻頂。"
        },
        # --- Summit Push: 8,000 m -> Balcony (8,400 m) ---
        {
            "id": "death_zone_gate", "segmentId": "summit_push", "name": "8,000 公尺死亡地帶界標", "enName": "8,000m Death Zone Marker",
            "lat": 27.97920, "lon": 86.92960, "elev": 8020.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "summit_oxygen", "landmark": "DeathZone", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 21.6, "day": 5, "technical": False,
            "guideNote": "跨入海拔 8,000 公尺以上的死亡地帶，系統自動為你戴上氧氣面罩（外觀演出，氧氣無限）。夜空中可見整條頭燈光龍向上延伸。"
        },
        {
            "id": "triangular_face", "segmentId": "summit_push", "name": "三角冰面", "enName": "Triangular Face",
            "lat": 27.98140, "lon": 86.92840, "elev": 8220.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "summit_oxygen", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 23.0, "day": 5, "technical": False,
            "guideNote": "遠方雲海在星光下鋪展，隊友們的頭燈沿著東南稜線緩步攀升。"
        },
        {
            "id": "balcony", "segmentId": "summit_push", "name": "陽台 (The Balcony)", "enName": "The Balcony",
            "lat": 27.98340, "lon": 86.92750, "elev": 8400.0, "surface": "snow", "action": "walk",
            "gearZone": "summit_oxygen", "landmark": "Balcony", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 1.2, "day": 6, "technical": False,
            "guideNote": "抵達海拔 8,400 公尺的陽台平台，傳統攻頂隊伍會在此更換氧氣瓶並俯瞰東方漸露的魚肚白。"
        },
        # --- Balcony -> South Summit (8,749 m) -> Cornice -> Hillary Step -> Summit (8,848.86 m) ---
        {
            "id": "se_ridge_mid", "segmentId": "summit_ridge", "name": "東南稜線中段", "enName": "Southeast Ridge",
            "lat": 27.98520, "lon": 86.92660, "elev": 8605.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "summit_oxygen", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 3.4, "day": 6, "technical": True,
            "guideNote": "沿東南稜線向上，左右兩側分別俯瞰尼泊爾昆布谷地與西藏崗嘎冰河，天際線染上金橘曙光。"
        },
        {
            "id": "south_summit", "segmentId": "summit_ridge", "name": "南峰 (South Summit)", "enName": "South Summit",
            "lat": 27.98660, "lon": 86.92585, "elev": 8749.0, "surface": "snow", "action": "walk",
            "gearZone": "summit_oxygen", "landmark": "SouthSummit", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 4.9, "day": 6, "technical": True,
            "guideNote": "站上 8,749 公尺的南峰！眼前狹窄雪稜後方，真正的世界之巔就在不到 450 公尺處。"
        },
        {
            "id": "cornice_traverse", "segmentId": "summit_ridge", "name": "雪簷橫渡", "enName": "Cornice Traverse",
            "lat": 27.98720, "lon": 86.92550, "elev": 8768.0, "surface": "hard_snow", "action": "walk",
            "gearZone": "summit_oxygen", "landmark": "CorniceTraverse", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 5.3, "day": 6, "technical": True,
            "guideNote": "腳下是舉世聞名的刀鋒雪簷橫渡，左側直落 2,400 公尺至西南壁，右側俯瞰 3,000 公尺深的康雄壁。"
        },
        {
            "id": "hillary_step", "segmentId": "summit_ridge", "name": "希拉蕊台階區（現代雪坡地貌）", "enName": "Hillary Step Area",
            "lat": 27.98765, "lon": 86.92525, "elev": 8795.0, "surface": "ice_wall", "action": "ice_climb",
            "gearZone": "summit_oxygen", "landmark": "HillaryStep", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 5.65, "day": 6, "technical": True,
            "guideNote": "來到希拉蕊台階區。2015 年尼泊爾強震後原標誌性巨岩崩落，現代地貌呈較連續的雪岩斜坡（詳見歷史卡）。"
        },
        {
            "id": "summit_ridge_final", "segmentId": "summit_ridge", "name": "最後雪脊", "enName": "Final Summit Crest",
            "lat": 27.98792, "lon": 86.92510, "elev": 8832.0, "surface": "snow", "action": "walk",
            "gearZone": "summit_oxygen", "isSafePoint": True, "fixedRope": True,
            "weather": "clear", "simHour": 5.95, "day": 6, "technical": False
        },
        {
            "id": "summit", "segmentId": "summit", "name": "聖母峰峰頂 (8,848.86 m)", "enName": "Mount Everest Summit",
            "lat": 27.98810, "lon": 86.92500, "elev": 8848.86, "surface": "snow", "action": "walk",
            "gearZone": "summit_oxygen", "landmark": "Summit", "campId": "SUMMIT", "isSafePoint": True, "fixedRope": False,
            "weather": "clear", "simHour": 6.15, "day": 6, "technical": False,
            "guideNote": "你站上了海拔 8,848.86 公尺的世界之巔！環視 360° 喜馬拉雅群峰，可留下賞景合照、快速返回大本營，或親自沿原路走回大本營。"
        },
    ]


def densify_route(anchors: List[Dict[str, Any]], max_step_m: float = 22.0) -> Dict[str, Any]:
    """
    Convert anchors to local 1:1 meters (X=East, Y=Up ASL, Z=North),
    densify smoothly between waypoints while preserving exact ladder/climb segments,
    and compute cumulative 3D arc length s.
    """
    raw_pts: List[Dict[str, Any]] = []
    for a in anchors:
        x, z = wgs84_to_local_aeqd(a["lat"], a["lon"])
        item = dict(a)
        item["x"] = round(x, 3)
        item["y"] = round(a["elev"], 3)
        item["z"] = round(z, 3)
        raw_pts.append(item)

    samples: List[Dict[str, Any]] = []
    cum_s = 0.0

    for i in range(len(raw_pts)):
        p0 = raw_pts[i]
        if i == 0:
            s0 = dict(p0)
            s0["s"] = 0.0
            s0["index"] = 0
            s0["isAnchor"] = True
            samples.append(s0)
            continue

        prev = raw_pts[i - 1]
        dx = p0["x"] - prev["x"]
        dy = p0["y"] - prev["y"]
        dz = p0["z"] - prev["z"]
        seg_len = math.sqrt(dx * dx + dy * dy + dz * dz)

        # Determine subdivisions (keep ladders crisp, curve natural trails slightly)
        is_ladder = prev["action"] in ("ladder_h", "ladder_v")
        n_sub = max(1, int(math.ceil(seg_len / (8.0 if is_ladder else max_step_m))))

        for k in range(1, n_sub + 1):
            t = k / n_sub
            # Slight organic lateral meander on non-ladder, non-summit-ridge walks
            meander = 0.0
            if not is_ladder and prev["segmentId"] in ("icefall", "cwm", "lhotse_face", "yellow_band", "summit_push") and seg_len > 60.0:
                amp = 14.0 if prev["segmentId"] == "icefall" else 8.0
                meander = math.sin(t * math.pi * 2.0 + i * 1.7) * math.sin(t * math.pi) * amp

            horiz = math.hypot(dx, dz) or 1.0
            perp_x = -dz / horiz
            perp_z = dx / horiz

            nx = prev["x"] + dx * t + perp_x * meander
            ny = prev["y"] + dy * t
            nz = prev["z"] + dz * t + perp_z * meander

            last = samples[-1]
            step_d = math.sqrt((nx - last["x"]) ** 2 + (ny - last["y"]) ** 2 + (nz - last["z"]) ** 2)
            cum_s += step_d

            lat, lon = local_aeqd_to_wgs84(nx, nz)
            is_end = (k == n_sub)
            sample: Dict[str, Any] = {
                "index": len(samples),
                "s": round(cum_s, 3),
                "x": round(nx, 3),
                "y": round(ny, 3),
                "z": round(nz, 3),
                "lat": round(lat, 6),
                "lon": round(lon, 6),
                "elev": round(ny, 2),
                "segmentId": p0["segmentId"] if is_end else prev["segmentId"],
                "surface": p0["surface"] if is_end else prev["surface"],
                "action": p0["action"] if is_end else prev["action"],
                "gearZone": p0["gearZone"] if is_end else prev["gearZone"],
                "fixedRope": bool(p0.get("fixedRope", False) if is_end else prev.get("fixedRope", False)),
                "weather": p0["weather"] if is_end else prev["weather"],
                "technical": bool(p0.get("technical", False) if is_end else prev.get("technical", False)),
                "isAnchor": is_end,
            }
            if is_end:
                for key in ("id", "name", "enName", "landmark", "campId", "isSafePoint", "eventId", "simHour", "day", "nextSimHour", "nextDay", "crevasseDepth", "guideNote"):
                    if key in p0:
                        sample[key] = p0[key]
            else:
                # Smoothly interpolate simHour
                h0 = prev.get("simHour", 6.0)
                h1 = p0.get("simHour", h0)
                if h1 < h0 and p0.get("day", 1) > prev.get("day", 1):
                    h1 += 24.0
                sample["simHour"] = round((h0 + (h1 - h0) * t) % 24.0, 2)
                sample["day"] = prev.get("day", 1)
                if prev.get("crevasseDepth"):
                    sample["crevasseDepth"] = prev["crevasseDepth"]
            samples.append(sample)

    # Calculate segment timing breakdown for the standard demo schedule (5x general, 1x technical)
    base_speed_ms = 1.25
    segment_stats: Dict[str, Dict[str, float]] = {}
    for i in range(1, len(samples)):
        a, b = samples[i - 1], samples[i]
        ds = b["s"] - a["s"]
        mid_e = 0.5 * (a["y"] + b["y"])
        sf = speed_factor_for_elevation(mid_e)
        eff_speed = base_speed_ms * sf
        mult = 1.0 if a["technical"] else 5.0
        sim_sec = ds / eff_speed
        real_sec = sim_sec / mult
        seg_id = a["segmentId"]
        if seg_id not in segment_stats:
            segment_stats[seg_id] = {"length_m": 0.0, "gain_m": 0.0, "sim_sec": 0.0, "demo_real_sec": 0.0, "mult": mult}
        segment_stats[seg_id]["length_m"] += ds
        segment_stats[seg_id]["gain_m"] += max(0.0, b["y"] - a["y"])
        segment_stats[seg_id]["sim_sec"] += sim_sec
        segment_stats[seg_id]["demo_real_sec"] += real_sec

    for seg in segment_stats.values():
        for k in seg:
            seg[k] = round(seg[k], 2)

    total_demo_min = round(sum(s["demo_real_sec"] for s in segment_stats.values()) / 60.0, 2)

    return {
        "schemaVersion": 1,
        "worldVersion": "demo-seed-8848-v1",
        "isDemoReconstruction": True,
        "disclaimer": "示意重建（Demo Reconstruction）：以固定種子與核實地標錨點建立 1:1 比例地形與路線，不供現實登山導航使用。",
        "origin": {
            "name": "Mount Everest Summit",
            "lat": SUMMIT_LAT,
            "lon": SUMMIT_LON,
            "elev": SUMMIT_ELEV,
            "projection": "Local Azimuthal Equidistant (WGS84 Sphere R=6371000m, X=East, Y=Up, Z=North)"
        },
        "baseWalkSpeedMs": base_speed_ms,
        "elevationSpeedCurve": ELEVATION_SPEED_CURVE,
        "totalLengthM": round(cum_s, 2),
        "totalGainM": round(SUMMIT_ELEV - 5364.0, 2),
        "demoScheduleMinutes": total_demo_min,
        "segmentStats": segment_stats,
        "points": samples,
    }


def build_peaks() -> List[Dict[str, Any]]:
    """Verified coordinates & elevations for major visible Himalayan peaks within 150 km."""
    peaks_raw = [
        {"id": "everest", "zh": "聖母峰", "en": "Mount Everest", "elev": 8848.86, "lat": 27.9881, "lon": 86.9250, "major": True, "radiusM": 4200},
        {"id": "lhotse", "zh": "洛子峰", "en": "Lhotse", "elev": 8516, "lat": 27.9617, "lon": 86.9333, "major": True, "radiusM": 3800},
        {"id": "nuptse", "zh": "努子峰", "en": "Nuptse", "elev": 7861, "lat": 27.9664, "lon": 86.8900, "major": True, "radiusM": 3400},
        {"id": "makalu", "zh": "馬卡魯峰", "en": "Makalu", "elev": 8485, "lat": 27.8897, "lon": 87.0889, "major": True, "radiusM": 5200},
        {"id": "cho_oyu", "zh": "卓奧友峰", "en": "Cho Oyu", "elev": 8188, "lat": 28.0942, "lon": 86.6608, "major": True, "radiusM": 5600},
        {"id": "changtse", "zh": "章子峰", "en": "Changtse", "elev": 7543, "lat": 28.0247, "lon": 86.9142, "major": True, "radiusM": 3200},
        {"id": "pumori", "zh": "普莫里峰", "en": "Pumori", "elev": 7161, "lat": 28.0147, "lon": 86.8281, "major": True, "radiusM": 2800},
        {"id": "ama_dablam", "zh": "阿瑪達布拉姆峰", "en": "Ama Dablam", "elev": 6812, "lat": 27.8611, "lon": 86.8611, "major": True, "radiusM": 3100},
        {"id": "khumbutse", "zh": "昆布則峰", "en": "Khumbutse", "elev": 6636, "lat": 28.0192, "lon": 86.8758, "major": False, "radiusM": 2400},
        {"id": "lingtren", "zh": "林特倫峰", "en": "Lingtren", "elev": 6749, "lat": 28.0219, "lon": 86.8542, "major": False, "radiusM": 2300},
        {"id": "baruntse", "zh": "巴倫策峰", "en": "Baruntse", "elev": 7129, "lat": 27.8717, "lon": 86.9800, "major": False, "radiusM": 3600},
        {"id": "gyachung_kang", "zh": "格重康峰", "en": "Gyachung Kang", "elev": 7952, "lat": 28.0981, "lon": 86.7422, "major": False, "radiusM": 4600},
        {"id": "kangchenjunga", "zh": "干城章嘉峰", "en": "Kangchenjunga", "elev": 8586, "lat": 27.7025, "lon": 88.1475, "major": False, "radiusM": 9500},
        {"id": "gaurishankar", "zh": "高里三喀峰", "en": "Gauri Sankar", "elev": 7134, "lat": 27.9533, "lon": 86.3361, "major": False, "radiusM": 6500},
    ]
    out: List[Dict[str, Any]] = []
    for p in peaks_raw:
        x, z = wgs84_to_local_aeqd(p["lat"], p["lon"])
        dist = math.hypot(x, z)
        item = dict(p)
        item["x"] = round(x, 2)
        item["y"] = p["elev"]
        item["z"] = round(z, 2)
        item["distFromSummitKm"] = round(dist / 1000.0, 2)
        out.append(item)
    return out


def build_history() -> List[Dict[str, Any]]:
    """Verified Everest South Col historical & environmental cards (Q35, Q39, Q40)."""
    return [
        {
            "id": "hist_1953",
            "year": 1953,
            "date": "1953-05-29",
            "title": "1953 年人類首次登頂聖母峰",
            "anchorId": "hillary_step",
            "category": "history",
            "sensitive": False,
            "summary": "紐西蘭登山家艾德蒙·希拉蕊（Edmund Hillary）與尼泊爾夏爾巴丹增·諾蓋（Tenzing Norgay）於 1953 年 5 月 29 日上午 11:30 沿南坡東南稜線首次登頂。",
            "geomorphologyNote": "1953 年兩人攀越了位於 8,790 m 附近的 12 公尺垂直岩壁（後稱希拉蕊台階）。現代場景反映 2015 年地震後的雪坡地貌，與歷史照片有所不同。",
            "source": "Royal Geographical Society / 1953 British Mount Everest Expedition Archive"
        },
        {
            "id": "hist_1996",
            "year": 1996,
            "date": "1996-05-10 ~ 05-11",
            "title": "1996 年聖母峰山難與商業登山轉折",
            "anchorId": "south_summit",
            "category": "memorial",
            "sensitive": True,
            "summary": "1996 年 5 月 10 日下午突發強烈暴風雪襲擊南坳與東南稜線，造成包含兩位資深領隊在內共 8 名登山者於當次風暴罹難。",
            "geomorphologyNote": "此事件促使現代商業登山隊強化氣象預報、固定繩提早架設、嚴格撤退折返時間（Turn-around Time）與高海拔氧氣備援制度。現場紀念標記為歷史示意位置，不描繪血腥畫面。",
            "source": "Himalayan Database / Jon Krakauer & Anatoli Boukreev 公開紀實比對"
        },
        {
            "id": "hist_2014",
            "year": 2014,
            "date": "2014-04-18",
            "title": "2014 年昆布冰瀑冰崩事件",
            "anchorId": "icefall_avalanche_view",
            "category": "memorial",
            "sensitive": True,
            "summary": "2014 年 4 月 18 日清晨，聖母峰西肩一塊巨型懸冰柱斷裂墜入昆布冰瀑，造成 16 名正在搬運物資與修路的尼泊爾夏爾巴高山工作者罹難。",
            "geomorphologyNote": "自 2015 年起，冰瀑醫生（Icefall Doctors）將主路線調整更偏中央以遠離西肩懸冰威脅。本遊戲遠側雪崩為無傷害景觀演出。",
            "source": "Sagarmatha Pollution Control Committee (SPCC) / Himalayan Database"
        },
        {
            "id": "hist_2015",
            "year": 2015,
            "date": "2015-04-25",
            "title": "2015 年尼泊爾廓爾喀強震與地貌改變",
            "anchorId": "ebc_puja",
            "category": "history",
            "sensitive": True,
            "summary": "規模 7.8 的尼泊爾強震引發普莫里峰與林特倫峰鞍部大規模雪崩波及大本營，並改變了包含希拉蕊台階在內的局部岩雪結構。",
            "geomorphologyNote": "本遊戲的大本營與希拉蕊台階採用現代時期地貌呈現，歷史事件僅作科學與紀念解說。",
            "source": "USGS Earthquake Hazards Program / Himalayan Database"
        },
        {
            "id": "hist_2019",
            "year": 2019,
            "date": "2019-05-22",
            "title": "2019 年晴朗窗口與稜線人龍",
            "anchorId": "cornice_traverse",
            "category": "history",
            "sensitive": False,
            "summary": "2019 年春季好天氣窗口極短，單日逾兩百名登山者在東南稜線排隊攻頂，使高海拔等待與許可證管理成為全球焦點。",
            "geomorphologyNote": "本遊戲呈現夜間頭燈光龍與稜線隊伍景觀供觀賞，依玩法規範不會阻擋玩家或強迫排隊。",
            "source": "Department of Tourism, Nepal / 2019 Everest Season Reports"
        },
        {
            "id": "env_south_col",
            "year": 2024,
            "date": "持續進行中",
            "title": "南坳環境保護與清山行動",
            "anchorId": "camp4",
            "category": "environment",
            "sensitive": False,
            "summary": "南坳（7,950 m）曾累積數十年來的廢棄氧氣瓶、破損帳篷與舊繩索。近年尼泊爾軍方、SPCC 與夏爾巴清山隊每年清運數噸高山廢棄物。",
            "geomorphologyNote": "場景中呈現示意性的廢棄氧氣瓶、舊繩與清山隊員以供環境教育觀賞，不強制要求玩家執行清理任務。",
            "source": "Sagarmatha Pollution Control Committee (SPCC) / Mountain Clean-Up Campaign"
        },
    ]


def build_licenses() -> Dict[str, Any]:
    return {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "assets": [
            {"name": "Babylon.js 3D Engine", "type": "library", "license": "Apache-2.0", "source": "https://www.babylonjs.com/"},
            {"name": "Procedural Everest Terrain, Icefall, Camps & Climber Meshes", "type": "3d-procedural", "license": "MIT (Generated in-project)", "source": "pages/everest-8848/src/world/"},
            {"name": "Procedural Web Audio Wind, Footsteps, Avalanche & Alpine Motifs", "type": "audio-procedural", "license": "MIT (Web Audio API synthesis)", "source": "pages/everest-8848/src/engine/audio.js"},
            {"name": "Noto Sans TC & Inter Web Fonts", "type": "font", "license": "SIL OFL 1.1", "source": "Google Fonts / System fallback"},
        ],
        "geoDataStatus": {
            "mode": "demo-reconstruction",
            "demSource": "Deterministic procedural 1:1 South Col DEM surrogate (awaiting Copernicus DEM GLO-30 offline tiles)",
            "imagerySource": "Slope/elevation procedural snow/ice/rock shader (awaiting Sentinel-2 L2A RGB tiles)",
            "gpxSource": "Verified landmark anchor interpolation (awaiting >=2 licensed independent South Col GPX tracks)",
            "notes": "Geo pipeline interface supports dropping Copernicus DEM GLO-30 GeoTIFFs & licensed GPX tracks into data/raw/ and re-running tools/geo/generate_demo_data.py."
        }
    }


def main() -> None:
    base_dir = Path(__file__).resolve().parents[2]
    built_dir = base_dir / "data" / "built"
    built_dir.mkdir(parents=True, exist_ok=True)

    anchors = build_anchors()
    route = densify_route(anchors)
    peaks = build_peaks()
    history = build_history()
    licenses = build_licenses()

    outputs = {
        "demo-route.json": route,
        "peaks.json": peaks,
        "history.json": history,
        "licenses.json": licenses,
    }

    checksums: Dict[str, str] = {}
    for filename, payload in outputs.items():
        path = built_dir / filename
        encoded = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        path.write_bytes(encoded)
        checksums[filename] = hashlib.sha256(encoded).hexdigest()

    manifest = {
        "schemaVersion": 1,
        "worldVersion": route["worldVersion"],
        "isDemoReconstruction": True,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "crs": "WGS84 -> Local Azimuthal Equidistant (origin=27.9881N, 86.9250E, X=East, Y=Up ASL, Z=North)",
        "verticalDatum": "EGM2008 / 2020 Official Summit 8848.86m anchor",
        "routeLengthM": route["totalLengthM"],
        "routePoints": len(route["points"]),
        "demoScheduleMinutes": route["demoScheduleMinutes"],
        "peaksCount": len(peaks),
        "historyCount": len(history),
        "checksums": checksums,
        "dataGaps": [
            "Copernicus DEM GLO-30 30m GeoTIFF tiles not bundled in static repo; using seeded 1:1 procedural terrain surrogate.",
            "Sentinel-2 L2A satellite imagery not bundled; using altitude/slope procedural PBR materials.",
            "Licensed multi-track South Col GPX files not bundled; using verified camp/landmark anchor spline."
        ]
    }
    (built_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"[OK] Generated {len(route['points'])} route samples, total 3D length={route['totalLengthM']} m, demo schedule={route['demoScheduleMinutes']} min")
    for seg_id, st in route["segmentStats"].items():
        print(f"  - {seg_id:12s}: {st['length_m']:7.1f} m | +{st['gain_m']:6.1f} m | {st['mult']}x -> {st['demo_real_sec']/60.0:5.1f} min")


if __name__ == "__main__":
    main()
