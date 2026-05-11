"""
Routing and geocoding using free APIs (no key required).
- Geocoding: Nominatim (OpenStreetMap)
- Routing:   OSRM public demo server
"""
import requests
import time
from typing import Optional, Tuple, List, Dict

NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
OSRM_URL = 'http://router.project-osrm.org/route/v1/driving'
HEADERS = {'User-Agent': 'SpotterELDTripPlanner/1.0 (contact@spotter.ai)'}


def geocode(location: str) -> Optional[Tuple[float, float]]:
    """Return (lat, lon) for a location string, or None on failure."""
    params = {
        'q': location,
        'format': 'json',
        'limit': 1,
        'addressdetails': 0,
    }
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
    """
    Calculate a driving route through the given (lat, lon) waypoints.
    Returns distance in miles, duration in hours, geometry and per-leg distances.
    """
    # OSRM expects lon,lat order
    coord_str = ';'.join(f'{lon},{lat}' for lat, lon in coords)
    url = f'{OSRM_URL}/{coord_str}'
    params = {
        'overview': 'full',
        'geometries': 'geojson',
        'steps': 'false',
    }

    try:
        resp = requests.get(url, params=params, timeout=30)
        resp.raise_for_status()
        data = resp.json()

        if data.get('code') != 'Ok' or not data.get('routes'):
            print(f'OSRM error: {data.get("code")} {data.get("message")}')
            return None

        route = data['routes'][0]
        legs = route.get('legs', [])

        leg_distances = [leg['distance'] / 1609.344 for leg in legs]  # meters → miles

        # Geometry is [[lon, lat], ...] — flip to [[lat, lon]] for Leaflet
        raw_coords = route['geometry']['coordinates']
        polyline = [[c[1], c[0]] for c in raw_coords]

        return {
            'total_distance_miles': route['distance'] / 1609.344,
            'total_duration_hours': route['duration'] / 3600,
            'polyline': polyline,
            'leg_distances_miles': leg_distances,
        }
    except Exception as exc:
        print(f'Routing error: {exc}')
    return None
