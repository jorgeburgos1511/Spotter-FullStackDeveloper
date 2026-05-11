import { useState, useRef } from 'react'
import TripForm from './components/TripForm'
import RouteMap from './components/RouteMap'
import ELDLog from './components/ELDLog'
import TripSummary from './components/TripSummary'

const API_URL = import.meta.env.VITE_API_URL || ''

export default function App() {
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState(null)
  const [result, setResult] = useState(null)
  const resultsRef = useRef(null)

  async function handleSubmit(formData) {
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const resp = await fetch(`${API_URL}/api/plan-trip/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })
      const data = await resp.json()

      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'An unexpected error occurred.')
      }

      setResult(data)
      // Scroll to results after render
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-spotter-dark shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-4">
          <div className="flex items-center gap-3">
            {/* Spotter-style dot logo */}
            <div className="flex gap-1">
              <span className="w-3 h-3 rounded-full bg-blue-400 inline-block" />
              <span className="w-3 h-3 rounded-full bg-orange-400 inline-block" />
              <span className="w-3 h-3 rounded-full bg-green-400 inline-block" />
            </div>
            <span className="text-white font-bold text-xl tracking-tight">spotter</span>
          </div>
          <div className="border-l border-white/20 pl-4 ml-1">
            <p className="text-white/90 text-sm font-medium">ELD Trip Planner</p>
            <p className="text-white/50 text-xs">FMCSA HOS Compliant · 70hr/8-day</p>
          </div>
        </div>
      </header>

      {/* Main layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Left: Form (sticky on large screens) */}
          <div className="lg:col-span-1">
            <div className="sticky top-6">
              <TripForm onSubmit={handleSubmit} loading={loading} />

              {error && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl">
                  <div className="flex gap-2 items-start">
                    <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    <p className="text-red-700 text-sm">{error}</p>
                  </div>
                </div>
              )}

              {/* How it works */}
              {!result && !loading && (
                <div className="mt-6 bg-white rounded-xl border border-slate-200 p-5">
                  <h3 className="font-semibold text-slate-700 text-sm mb-3">How it works</h3>
                  <ul className="space-y-2 text-xs text-slate-500">
                    {[
                      ['📍', 'Enter your current location, pickup and dropoff'],
                      ['⏱️', 'Input your current 8-day cycle hours used'],
                      ['🗺️', 'Get a route map with all required stops'],
                      ['📋', 'Receive FMCSA-compliant ELD daily logs'],
                    ].map(([icon, text]) => (
                      <li key={text} className="flex gap-2 items-start">
                        <span>{icon}</span>
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <p className="text-xs text-slate-400 font-medium mb-1">Assumptions</p>
                    <ul className="text-xs text-slate-400 space-y-0.5">
                      <li>• 70hr/8-day property carrier</li>
                      <li>• 55 mph average speed</li>
                      <li>• Fuel every 1,000 miles (30 min)</li>
                      <li>• 1 hr pickup + 1 hr dropoff</li>
                      <li>• No adverse driving conditions</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Results */}
          <div className="lg:col-span-2" ref={resultsRef}>
            {loading && (
              <div className="flex flex-col items-center justify-center h-96 bg-white rounded-2xl border border-slate-200">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-spotter-dark border-t-transparent mb-4" />
                <p className="text-slate-600 font-medium">Calculating your trip plan…</p>
                <p className="text-slate-400 text-sm mt-1">Geocoding locations & routing</p>
              </div>
            )}

            {result && (
              <div className="space-y-8">
                <TripSummary stats={result.trip_stats} route={result.route} />
                <RouteMap route={result.route} stops={result.stops || []} />
                <ELDLog logs={result.eld_logs} />
              </div>
            )}

            {!result && !loading && (
              <div className="flex flex-col items-center justify-center h-96 bg-white rounded-2xl border border-dashed border-slate-300 text-center px-8">
                <div className="text-6xl mb-4">🚛</div>
                <h2 className="text-xl font-bold text-slate-700 mb-2">Plan Your Trip</h2>
                <p className="text-slate-400 text-sm max-w-sm">
                  Fill in the form on the left to generate a fully HOS-compliant route plan with ELD daily log sheets.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="mt-16 border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        Spotter ELD Trip Planner · Built with Django + React · FMCSA HOS §395
      </footer>
    </div>
  )
}
