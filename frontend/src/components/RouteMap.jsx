import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect } from 'react'

function pin(bg, border, emoji, size = 30) {
  return L.divIcon({
    html: `<div style="
      background:${bg};border:2.5px solid ${border};
      border-radius:50% 50% 50% 0;transform:rotate(-45deg);
      width:${size}px;height:${size}px;
      box-shadow:0 2px 8px rgba(0,0,0,0.35);
      display:flex;align-items:center;justify-content:center;
    "><span style="transform:rotate(45deg);font-size:${size * 0.45}px;line-height:1">${emoji}</span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
    className: '',
  })
}

function dot(bg, border, size = 18) {
  return L.divIcon({
    html: `<div style="
      background:${bg};border:2px solid ${border};
      border-radius:50%;width:${size}px;height:${size}px;
      box-shadow:0 1px 4px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    className: '',
  })
}

const WAYPOINT_ICONS = {
  start:   pin('#1d4ed8', '#1e40af', '📍', 34),
  pickup:  pin('#16a34a', '#15803d', '🟢', 34),
  dropoff: pin('#dc2626', '#b91c1c', '🔴', 34),
}

const STOP_ICONS = {
  fuel:    dot('#f59e0b', '#d97706', 20),
  rest:    dot('#8b5cf6', '#7c3aed', 20),
  break:   dot('#06b6d4', '#0891b2', 16),
  restart: dot('#ef4444', '#dc2626', 22),
  pickup:  null,   // handled as waypoint
  dropoff: null,
}

const STOP_LABELS = {
  fuel: '⛽ Fuel Stop',
  rest: '😴 10-hr Rest',
  break: '☕ 30-min Break',
  restart: '🔄 34-hr Restart',
}

function FitBounds({ polyline }) {
  const map = useMap()
  useEffect(() => {
    if (polyline?.length > 0) map.fitBounds(polyline, { padding: [50, 50] })
  }, [polyline, map])
  return null
}

function formatTime(decHour) {
  const h = Math.floor(decHour)
  const m = Math.round((decHour % 1) * 60)
  const ampm = h < 12 ? 'AM' : 'PM'
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`
}

export default function RouteMap({ route, stops = [] }) {
  if (!route) return null

  const { polyline, waypoints } = route
  const center = waypoints[1] ? [waypoints[1].lat, waypoints[1].lon] : [39.5, -98.35]

  const mapStops = stops.filter(s => STOP_ICONS[s.type])

  // Legend items
  const stopTypes = [...new Set(mapStops.map(s => s.type))]

  return (
    <div>
      <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span>🗺️</span> Route Map
        <span className="text-sm font-normal text-slate-500 ml-1">
          ({stops.length} stops plotted)
        </span>
      </h2>

      <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm" style={{ height: '460px' }}>
        <MapContainer center={center} zoom={5} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Polyline positions={polyline} pathOptions={{ color: '#1d4ed8', weight: 4, opacity: 0.75 }} />

          {/* Waypoint markers */}
          {waypoints.map((wp, i) => (
            <Marker key={`wp-${i}`} position={[wp.lat, wp.lon]} icon={WAYPOINT_ICONS[wp.type]}>
              <Popup>
                <div className="font-semibold">{wp.name}</div>
                <div className="text-xs text-gray-500 capitalize mt-0.5">{wp.type}</div>
              </Popup>
            </Marker>
          ))}

          {/* Intermediate stop markers */}
          {mapStops.map((stop, i) => (
            <Marker
              key={`stop-${i}`}
              position={[stop.lat, stop.lon]}
              icon={STOP_ICONS[stop.type]}
            >
              <Popup>
                <div className="font-semibold text-sm">{STOP_LABELS[stop.type]}</div>
                <div className="text-xs text-gray-600 mt-1">{stop.label}</div>
                <div className="text-xs text-gray-400 mt-0.5">
                  Day {stop.day} · {formatTime(stop.time)} · mi {stop.miles}
                </div>
              </Popup>
            </Marker>
          ))}

          <FitBounds polyline={polyline} />
        </MapContainer>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3 px-1">
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className="w-3 h-3 rounded-full bg-blue-700" /> Start
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className="w-3 h-3 rounded-full bg-green-600" /> Pickup
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className="w-3 h-3 rounded-full bg-red-600" /> Dropoff
        </div>
        {stopTypes.includes('fuel') && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="w-3 h-3 rounded-full bg-amber-400 border border-amber-600" /> ⛽ Fuel Stop
          </div>
        )}
        {stopTypes.includes('rest') && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="w-3 h-3 rounded-full bg-violet-500 border border-violet-700" /> 😴 10-hr Rest
          </div>
        )}
        {stopTypes.includes('break') && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="w-3 h-3 rounded-full bg-cyan-400 border border-cyan-600" /> ☕ 30-min Break
          </div>
        )}
        {stopTypes.includes('restart') && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="w-3 h-3 rounded-full bg-red-400 border border-red-600" /> 🔄 34-hr Restart
          </div>
        )}
      </div>
    </div>
  )
}
