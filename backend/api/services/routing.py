"""
Routing and geocoding using free APIs (no key required).
- Geocoding: Nominatim (OpenStreetMap)
- Routing:   OSRM public demo server
"""
import math
import requests
from typing import Optional, Tuple, List, Dict

NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
OSRM_URL = 'http://router.project-osrm.org/route/v1/driving'
HEADERS = {'User-Agent': 'SpotterELDTripPlanner/1.0 (contact@spotter.ai)'}


def geocode(location: str) -> Optional[Tuple[float, float]]:
    params = {'q': location, 'format': 'json', 'limit': 1, 'addressdetails': 0}
    try:
        resp = requests.get(NOMINATIM_URL, params=params, headers=HEADERS, timeout=10)
        resp.raise_for_status()
        results = resp.json()
        if results:
            return float(results[0]['lat']), float(results[0]['lon'])
    except Exception as exc:
        print(f'Geocoding error for "{location}": {exc}')
    return None


def get_route(coords: List[Tuple[float, float]]) -> Optional[Dict]:
    coord_str = ';'.join(f'{lon},{lat}' for lat, lon in coords)
    url = f'{OSRM_URL}/{coord_str}'
    params = {'overview': 'full', 'geometries': 'geojson', 'steps': 'false'}

    try:
        resp = requests.get(url, params=params, timeout=30)
        resp.raise_for_status()
        data = resp.json()

        if data.get('code') != 'Ok' or not data.get('routes'):
            return None

        route = data['routes'][0]
        legs = route.get('legs', [])
        leg_distances = [leg['distance'] / 1609.344 for leg in legs]
        raw_coords = route['geometry']['coordinates']
        polyline = [[c[1], c[0]] for c in raw_coords]   # flip to [lat, lon]

        return {
            'total_distance_miles': route['distance'] / 1609.344,
            'total_duration_hours': route['duration'] / 3600,
            'polyline': polyline,
            'leg_distances_miles': leg_distances,
        }
    except Exception as exc:
        print(f'Routing error: {exc}')
    return None


# ── Stop interpolation ────────────────────────────────────────────────────────

def _haversine(p1: List[float], p2: List[float]) -> float:
    """Distance in miles between two [lat, lon] points."""
    R = 3958.8
    lat1, lon1 = math.radians(p1[0]), math.radians(p1[1])
    lat2, lon2 = math.radians(p2[0]), math.radians(p2[1])
    a = (math.sin((lat2 - lat1) / 2) ** 2
         + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2)
    return 2 * R * math.asin(math.sqrt(a))


def interpolate_stop_positions(polyline: List, stops: List[Dict], total_miles: float) -> List[Dict]:
    """
    Add lat/lon to each stop dict by interpolating along the route polyline.
    stop['miles'] is the cumulative trip miles when the stop occurs.
    """
    if not polyline or total_miles <= 0:
        return stops

    # Build cumulative distance array along polyline
    cumulative = [0.0]
    for i in range(1, len(polyline)):
        cumulative.append(cumulative[-1] + _haversine(polyline[i - 1], polyline[i]))

    poly_total = cumulative[-1]

    result = []
    for stop in stops:
        frac = min(stop['miles'] / total_miles, 1.0)
        target = frac * poly_total

        lat, lon = polyline[-1]
        for i in range(1, len(cumulative)):
            if cumulative[i] >= target - 1e-6:
                seg_len = cumulative[i] - cumulative[i - 1]
                if seg_len > 0:
                    t = (target - cumulative[i - 1]) / seg_len
                    p1, p2 = polyline[i - 1], polyline[i]
                    lat = p1[0] + t * (p2[0] - p1[0])
                    lon = p1[1] + t * (p2[1] - p1[1])
                else:
                    lat, lon = polyline[i][0], polyline[i][1]
                break

        result.append({**stop, 'lat': round(lat, 6), 'lon': round(lon, 6)})

    return result
