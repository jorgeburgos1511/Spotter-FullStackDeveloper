import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect } from 'react'

// Custom markers using divIcon (no external files needed)
function makeIcon(color, emoji) {
  return L.divIcon({
    html: `<div style="
      background:${color};
      border:2px solid white;
      border-radius:50% 50% 50% 0;
      width:32px;height:32px;
      transform:rotate(-45deg);
      box-shadow:0 2px 6px rgba(0,0,0,0.3);
      display:flex;align-items:center;justify-content:center;
    "><span style="transform:rotate(45deg);font-size:14px;line-height:1">${emoji}</span></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    className: '',
  })
}

const ICONS = {
  start:   makeIcon('#1d4ed8', '📍'),
  pickup:  makeIcon('#16a34a', '🟢'),
  dropoff: makeIcon('#dc2626', '🔴'),
}

function FitBounds({ polyline }) {
  const map = useMap()
  useEffect(() => {
    if (polyline && polyline.length > 0) {
      map.fitBounds(polyline, { padding: [40, 40] })
    }
  }, [polyline, map])
  return null
}

export default function RouteMap({ route }) {
  if (!route) return null

  const { polyline, waypoints } = route
  const center = waypoints[1]
    ? [waypoints[1].lat, waypoints[1].lon]
    : [39.5, -98.35]

  return (
    <div>
      <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span>🗺️</span> Route Map
      </h2>

      <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm" style={{ height: '420px' }}>
        <MapContainer center={center} zoom={5} style={{ height: '100%', width: '100%' }} zoomControl>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Route line */}
          <Polyline
            positions={polyline}
            pathOptions={{ color: '#1d4ed8', weight: 4, opacity: 0.8 }}
          />

          {/* Waypoint markers */}
          {waypoints.map((wp, i) => (
            <Marker
              key={i}
              position={[wp.lat, wp.lon]}
              icon={ICONS[wp.type]}
            >
              <Popup>
                <div className="font-medium">{wp.name}</div>
                <div className="text-xs text-gray-500 capitalize">{wp.type}</div>
              </Popup>
            </Marker>
          ))}

          <FitBounds polyline={polyline} />
        </MapContainer>
      </div>

      {/* Legend */}
      <div className="flex gap-4 mt-3 justify-center flex-wrap">
        {[
          { color: '#1d4ed8', label: 'Start' },
          { color: '#16a34a', label: 'Pickup' },
          { color: '#dc2626', label: 'Dropoff' },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="w-3 h-3 rounded-full inline-block" style={{ background: color }} />
            {label}
          </div>
        ))}
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className="w-6 h-0.5 inline-block bg-blue-600" />
          Route
        </div>
      </div>
    </div>
  )
}
