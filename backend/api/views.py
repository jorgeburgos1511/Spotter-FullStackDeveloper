import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from .services.routing import geocode, get_route, interpolate_stop_positions
from .services.hos_calculator import HOSPlanner


@csrf_exempt
@require_http_methods(['POST', 'OPTIONS'])
def plan_trip(request):
    if request.method == 'OPTIONS':
        return JsonResponse({}, status=200)

    try:
        body = json.loads(request.body)
    except (json.JSONDecodeError, ValueError):
        return JsonResponse({'error': 'Invalid JSON body'}, status=400)

    current_loc = body.get('current_location', '').strip()
    pickup_loc  = body.get('pickup_location', '').strip()
    dropoff_loc = body.get('dropoff_location', '').strip()
    cycle_used  = body.get('current_cycle_used', 0)

    if not all([current_loc, pickup_loc, dropoff_loc]):
        return JsonResponse({'error': 'All three location fields are required.'}, status=400)

    try:
        cycle_used = float(cycle_used)
    except (TypeError, ValueError):
        return JsonResponse({'error': 'current_cycle_used must be a number.'}, status=400)

    if not (0 <= cycle_used < 70):
        return JsonResponse({'error': 'Current cycle used must be between 0 and 69.9 hours.'}, status=400)

    # Geocode
    coords = {}
    for key, loc in [('current', current_loc), ('pickup', pickup_loc), ('dropoff', dropoff_loc)]:
        result = geocode(loc)
        if result is None:
            return JsonResponse(
                {'error': f'Could not find location: "{loc}". Try being more specific (e.g. "Chicago, IL").'},
                status=400,
            )
        coords[key] = result

    # Route
    route_data = get_route([coords['current'], coords['pickup'], coords['dropoff']])
    if not route_data:
        return JsonResponse({'error': 'Could not calculate route between these locations.'}, status=500)

    leg1_miles = route_data['leg_distances_miles'][0]
    leg2_miles = route_data['leg_distances_miles'][1]
    total_miles = leg1_miles + leg2_miles

    # HOS planning
    planner = HOSPlanner(cycle_used=cycle_used, start_hour=8.0)
    plan = planner.plan(
        leg1_miles=leg1_miles,
        leg2_miles=leg2_miles,
        current_loc=current_loc,
        pickup_loc=pickup_loc,
        dropoff_loc=dropoff_loc,
    )

    eld_logs = plan['eld_logs']
    raw_stops = plan['stops']

    # Attach lat/lon to each stop by interpolating along the route polyline
    stops_with_coords = interpolate_stop_positions(
        route_data['polyline'], raw_stops, total_miles
    )

    total_driving = sum(d['totals']['driving'] for d in eld_logs)
    total_on_duty  = sum(d['totals']['on_duty']  for d in eld_logs)

    # Miles driven per day (for ELD header)
    day_miles = {}
    miles_acc = 0.0
    prev_day = 1
    for log in eld_logs:
        driving_hrs = log['totals']['driving']
        miles_today = round(driving_hrs * 55.0, 1)  # approx
        day_miles[log['day']] = miles_today

    # Enrich ELD logs with daily miles
    for log in eld_logs:
        log['miles_today'] = day_miles.get(log['day'], 0)

    waypoints = [
        {'name': current_loc, 'lat': coords['current'][0], 'lon': coords['current'][1], 'type': 'start'},
        {'name': pickup_loc,  'lat': coords['pickup'][0],  'lon': coords['pickup'][1],  'type': 'pickup'},
        {'name': dropoff_loc, 'lat': coords['dropoff'][0], 'lon': coords['dropoff'][1], 'type': 'dropoff'},
    ]

    return JsonResponse({
        'success': True,
        'route': {
            'total_distance_miles': round(total_miles, 1),
            'total_duration_hours': round(route_data['total_duration_hours'], 1),
            'polyline': route_data['polyline'],
            'waypoints': waypoints,
            'leg1_miles': round(leg1_miles, 1),
            'leg2_miles': round(leg2_miles, 1),
        },
        'stops': stops_with_coords,
        'eld_logs': eld_logs,
        'trip_stats': {
            'total_days': len(eld_logs),
            'total_driving_hours': round(total_driving, 1),
            'total_on_duty_hours': round(total_on_duty, 1),
            'total_miles': round(total_miles, 1),
            'cycle_hours_after': round(cycle_used + total_driving + total_on_duty, 1),
        },
    })


@require_http_methods(['GET'])
def health(request):
    return JsonResponse({'status': 'ok'})
