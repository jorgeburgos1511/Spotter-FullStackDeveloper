import { useState } from 'react'

function LocationInput({ id, label, placeholder, icon, value, onChange }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg">{icon}</span>
        <input
          id={id}
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm
                     focus:outline-none focus:ring-2 focus:ring-spotter-mid focus:border-transparent
                     placeholder:text-slate-400 transition"
          required
        />
      </div>
    </div>
  )
}

export default function TripForm({ onSubmit, loading }) {
  const [form, setForm] = useState({
    current_location: '',
    pickup_location: '',
    dropoff_location: '',
    current_cycle_used: 0,
  })

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({ ...form, current_cycle_used: Number(form.current_cycle_used) })
  }

  const cycleUsed = Number(form.current_cycle_used)
  const cycleRemaining = Math.max(0, 70 - cycleUsed)
  const cyclePercent = (cycleUsed / 70) * 100

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-800">Trip Details</h2>
        <p className="text-xs text-slate-500 mt-0.5">Enter locations and current HOS status</p>
      </div>

      <LocationInput
        id="current"
        label="Current Location"
        placeholder="e.g. Dallas, TX"
        icon="📍"
        value={form.current_location}
        onChange={v => set('current_location', v)}
      />

      <LocationInput
        id="pickup"
        label="Pickup Location"
        placeholder="e.g. Chicago, IL"
        icon="🟢"
        value={form.pickup_location}
        onChange={v => set('pickup_location', v)}
      />

      <LocationInput
        id="dropoff"
        label="Dropoff Location"
        placeholder="e.g. Los Angeles, CA"
        icon="🔴"
        value={form.dropoff_location}
        onChange={v => set('dropoff_location', v)}
      />

      {/* Cycle Hours */}
      <div>
        <div className="flex justify-between items-center mb-1.5">
          <label htmlFor="cycle" className="text-sm font-medium text-slate-700">
            Current Cycle Used (hrs)
          </label>
          <span className="text-sm font-bold text-spotter-dark">
            {cycleUsed}h <span className="font-normal text-slate-400">/ 70h</span>
          </span>
        </div>

        <input
          id="cycle"
          type="range"
          min="0"
          max="69"
          step="0.5"
          value={form.current_cycle_used}
          onChange={e => set('current_cycle_used', e.target.value)}
          className="w-full accent-spotter-dark"
        />

        {/* Progress bar */}
        <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              cyclePercent > 85 ? 'bg-red-500' : cyclePercent > 70 ? 'bg-amber-400' : 'bg-green-500'
            }`}
            style={{ width: `${cyclePercent}%` }}
          />
        </div>

        <div className="flex justify-between text-xs text-slate-400 mt-1">
          <span>{cycleRemaining.toFixed(1)}h remaining</span>
          <span className={cyclePercent > 85 ? 'text-red-500 font-medium' : ''}>
            {cyclePercent > 85 ? '⚠ Low cycle hours' : cyclePercent > 70 ? '⚡ Limited availability' : '✓ Good to go'}
          </span>
        </div>

        <div className="mt-2 flex gap-2">
          <input
            type="number"
            min="0"
            max="69"
            step="0.5"
            value={form.current_cycle_used}
            onChange={e => set('current_cycle_used', e.target.value)}
            className="w-24 px-2 py-1.5 border border-slate-300 rounded-lg text-sm text-center
                       focus:outline-none focus:ring-2 focus:ring-spotter-mid"
          />
          <span className="text-sm text-slate-500 self-center">hours used in last 8 days</span>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 px-4 bg-spotter-dark hover:bg-spotter-mid text-white font-semibold
                   rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed
                   flex items-center justify-center gap-2 shadow-sm"
      >
        {loading ? (
          <>
            <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            Planning Trip…
          </>
        ) : (
          <>
            <span>Calculate Route + ELD Logs</span>
            <span>→</span>
          </>
        )}
      </button>
    </form>
  )
}
