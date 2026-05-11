function Stat({ label, value, sub, color = 'text-spotter-dark' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs font-medium text-slate-600 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  )
}

export default function TripSummary({ stats, route }) {
  if (!stats || !route) return null

  const totalMiles = route.total_distance_miles
  const days = stats.total_days
  const drivingHrs = stats.total_driving_hours
  const onDutyHrs = stats.total_on_duty_hours

  return (
    <div>
      <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span>📊</span> Trip Summary
      </h2>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <Stat
          label="Total Distance"
          value={`${totalMiles.toLocaleString(undefined, { maximumFractionDigits: 0 })} mi`}
          sub={`${(totalMiles * 1.609).toFixed(0)} km`}
        />
        <Stat
          label="Log Days"
          value={days}
          sub="ELD sheets"
        />
        <Stat
          label="Drive Time"
          value={`${drivingHrs}h`}
          sub="actual driving"
          color="text-blue-700"
        />
        <Stat
          label="On-Duty Time"
          value={`${onDutyHrs}h`}
          sub="not driving"
          color="text-amber-600"
        />
      </div>

      {/* Legs */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Route Legs</h3>
        <div className="flex items-center gap-0 text-sm flex-wrap">
          <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <span className="text-blue-600 text-xs font-semibold uppercase tracking-wide">Start</span>
            <span className="text-slate-700 font-medium">{route.waypoints[0].name}</span>
          </div>
          <div className="text-center px-2 text-slate-400">
            <div className="text-xs">{route.leg1_miles.toFixed(0)} mi →</div>
          </div>
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <span className="text-green-600 text-xs font-semibold uppercase tracking-wide">Pickup</span>
            <span className="text-slate-700 font-medium">{route.waypoints[1].name}</span>
          </div>
          <div className="text-center px-2 text-slate-400">
            <div className="text-xs">{route.leg2_miles.toFixed(0)} mi →</div>
          </div>
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <span className="text-red-600 text-xs font-semibold uppercase tracking-wide">Dropoff</span>
            <span className="text-slate-700 font-medium">{route.waypoints[2].name}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
