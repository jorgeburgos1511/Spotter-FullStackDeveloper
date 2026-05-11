import { useState } from 'react'

// Visual config
const W = 900
const LABEL_W = 145
const TOTAL_W = 52
const GRID_W = W - LABEL_W - TOTAL_W
const ROW_H = 36
const TICK_H = 24
const NUM_ROWS = 4
const GRID_H = NUM_ROWS * ROW_H
const HEADER_H = 22
const SVG_H = HEADER_H + GRID_H

const STATUSES = ['off_duty', 'sleeper_berth', 'driving', 'on_duty']
const ROW_LABELS = ['1. Off Duty', '2. Sleeper Berth', '3. Driving', '4. On Duty\n(Not Driving)']

const COLORS = {
  off_duty:      { fill: '#f3f4f6', stroke: '#d1d5db', text: '#6b7280' },
  sleeper_berth: { fill: '#bfdbfe', stroke: '#93c5fd', text: '#1d4ed8' },
  driving:       { fill: '#1d4ed8', stroke: '#1e40af', text: '#ffffff' },
  on_duty:       { fill: '#f59e0b', stroke: '#d97706', text: '#ffffff' },
}

function toX(hour) {
  return LABEL_W + (hour / 24) * GRID_W
}

function formatHour(h) {
  if (h === 0 || h === 24) return 'Mid'
  if (h === 12) return 'Noon'
  return h > 12 ? `${h - 12}` : `${h}`
}

function formatTime(decHour) {
  const h = Math.floor(decHour)
  const m = Math.round((decHour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function ELDGrid({ dayData }) {
  const entries = dayData.entries || []
  const totals = dayData.totals || {}

  return (
    <svg
      viewBox={`0 0 ${W} ${SVG_H}`}
      width="100%"
      className="block"
      style={{ fontFamily: 'monospace' }}
    >
      {/* Grid background */}
      <rect x={LABEL_W} y={HEADER_H} width={GRID_W} height={GRID_H} fill="white" />

      {/* Hour column lines + header labels */}
      {Array.from({ length: 25 }, (_, h) => {
        const x = toX(h)
        const isMajor = h === 0 || h === 12 || h === 24
        const isMid = h % 6 === 0
        return (
          <g key={h}>
            <line
              x1={x} y1={HEADER_H}
              x2={x} y2={HEADER_H + GRID_H}
              stroke={isMajor ? '#374151' : isMid ? '#9ca3af' : '#e5e7eb'}
              strokeWidth={isMajor ? 1.5 : 0.8}
            />
            {h < 24 && (
              <text
                x={x + (GRID_W / 24) / 2}
                y={HEADER_H - 5}
                textAnchor="middle"
                fontSize="9"
                fill={isMajor ? '#374151' : '#6b7280'}
                fontWeight={isMajor ? 'bold' : 'normal'}
              >
                {formatHour(h)}
              </text>
            )}
            {/* 30-min sub-tick */}
            {h < 24 && (
              <line
                x1={toX(h + 0.5)} y1={HEADER_H + GRID_H - 6}
                x2={toX(h + 0.5)} y2={HEADER_H + GRID_H}
                stroke="#d1d5db" strokeWidth="0.6"
              />
            )}
          </g>
        )
      })}

      {/* Row dividers and labels */}
      {STATUSES.map((status, ri) => {
        const y = HEADER_H + ri * ROW_H
        const lines = ROW_LABELS[ri].split('\n')
        return (
          <g key={status}>
            {/* Row background stripe */}
            <rect x={0} y={y} width={LABEL_W} height={ROW_H}
              fill={ri % 2 === 0 ? '#f9fafb' : '#f3f4f6'} />
            {/* Label */}
            {lines.map((line, li) => (
              <text
                key={li}
                x={LABEL_W - 6}
                y={y + ROW_H / 2 + (lines.length === 1 ? 4 : li === 0 ? 0 : 10)}
                textAnchor="end"
                fontSize="9.5"
                fill="#374151"
                fontWeight="500"
              >
                {line}
              </text>
            ))}
            {/* Row horizontal divider */}
            <line x1={0} y1={y} x2={W} y2={y} stroke="#d1d5db" strokeWidth="0.5" />

            {/* Activity fills for this status */}
            {entries
              .filter(e => e.status === status)
              .map((e, ei) => {
                const x1 = toX(e.start)
                const x2 = toX(e.end)
                const bw = Math.max(x2 - x1, 1)
                const col = COLORS[status]
                return (
                  <g key={ei}>
                    <rect
                      x={x1} y={y + 3}
                      width={bw} height={ROW_H - 6}
                      fill={col.fill}
                      stroke={col.stroke}
                      strokeWidth="0.8"
                      rx="2"
                    />
                    {/* Duration label if wide enough */}
                    {bw > 30 && (
                      <text
                        x={x1 + bw / 2} y={y + ROW_H / 2 + 4}
                        textAnchor="middle"
                        fontSize="8"
                        fill={col.text}
                        fontWeight="bold"
                      >
                        {(e.end - e.start).toFixed(1)}h
                      </text>
                    )}
                  </g>
                )
              })}

            {/* Total hours */}
            <rect x={W - TOTAL_W} y={y} width={TOTAL_W} height={ROW_H}
              fill={ri % 2 === 0 ? '#f9fafb' : '#f3f4f6'} />
            <text
              x={W - TOTAL_W / 2} y={y + ROW_H / 2 + 4}
              textAnchor="middle" fontSize="10" fill="#374151" fontWeight="bold"
            >
              {(totals[status] || 0).toFixed(1)}
            </text>
          </g>
        )
      })}

      {/* Bottom border */}
      <line x1={0} y1={HEADER_H + GRID_H} x2={W} y2={HEADER_H + GRID_H} stroke="#374151" strokeWidth="1" />

      {/* Totals header */}
      <text x={W - TOTAL_W / 2} y={HEADER_H - 5} textAnchor="middle" fontSize="8" fill="#6b7280">Hrs</text>

      {/* Left border */}
      <line x1={LABEL_W} y1={HEADER_H} x2={LABEL_W} y2={HEADER_H + GRID_H} stroke="#374151" strokeWidth="1" />
      <line x1={W - TOTAL_W} y1={HEADER_H} x2={W - TOTAL_W} y2={HEADER_H + GRID_H} stroke="#374151" strokeWidth="1" />
      <line x1={0} y1={HEADER_H} x2={0} y2={HEADER_H + GRID_H} stroke="#374151" strokeWidth="1" />
      <line x1={W} y1={HEADER_H} x2={W} y2={HEADER_H + GRID_H} stroke="#374151" strokeWidth="1" />
    </svg>
  )
}

function ELDSheet({ dayData, dayNumber, isExpanded, onToggle }) {
  const totals = dayData.totals || {}
  const totalHrs = Object.values(totals).reduce((a, b) => a + b, 0)
  const drivingHrs = totals.driving || 0
  const onDutyHrs = totals.on_duty || 0

  // Collect remarks from entries with location/remarks
  const remarks = (dayData.entries || [])
    .filter(e => e.location || e.remarks)
    .map(e => ({
      time: formatTime(e.start),
      location: e.location,
      remarks: e.remarks,
      status: e.status,
    }))

  return (
    <div className="eld-sheet bg-white border border-slate-300 rounded-xl overflow-hidden shadow-sm">
      {/* Sheet header */}
      <div
        className="flex items-center justify-between px-4 py-3 bg-slate-800 cursor-pointer select-none"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3">
          <span className="text-white font-bold text-sm">Day {dayNumber}</span>
          <span className="text-slate-400 text-xs">Driver's Daily Log · 24 Hours</span>
        </div>
        <div className="flex items-center gap-4">
          {/* Mini stats */}
          <div className="hidden sm:flex gap-3 text-xs">
            {[
              { label: 'Drive', val: drivingHrs, color: 'text-blue-300' },
              { label: 'On Duty', val: onDutyHrs, color: 'text-amber-300' },
              { label: 'Off', val: (totals.off_duty || 0), color: 'text-slate-400' },
            ].map(({ label, val, color }) => (
              <span key={label} className={`${color} font-mono`}>
                {label}: {val.toFixed(1)}h
              </span>
            ))}
          </div>
          <svg
            className={`w-4 h-4 text-white/60 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {isExpanded && (
        <>
          {/* Log header info */}
          <div className="px-4 pt-3 pb-1 grid grid-cols-3 gap-4 text-xs border-b border-slate-100">
            <div>
              <span className="text-slate-500">Date: </span>
              <span className="font-semibold text-slate-700">Day {dayNumber}</span>
            </div>
            <div>
              <span className="text-slate-500">Total Hours: </span>
              <span className="font-semibold text-slate-700">{totalHrs.toFixed(1)}</span>
            </div>
            <div>
              <span className="text-slate-500">Carrier: </span>
              <span className="font-semibold text-slate-700">Property Carrier</span>
            </div>
          </div>

          {/* Grid */}
          <div className="px-2 pt-3 pb-1 overflow-x-auto">
            <ELDGrid dayData={dayData} />
          </div>

          {/* Color legend */}
          <div className="flex flex-wrap gap-3 px-4 py-2 border-t border-slate-100">
            {STATUSES.map(s => (
              <div key={s} className="flex items-center gap-1.5 text-xs text-slate-600">
                <span
                  className="w-3 h-3 rounded inline-block border"
                  style={{ background: COLORS[s].fill, borderColor: COLORS[s].stroke }}
                />
                {s === 'off_duty' ? 'Off Duty'
                  : s === 'sleeper_berth' ? 'Sleeper Berth'
                  : s === 'driving' ? 'Driving'
                  : 'On Duty (Not Driving)'}
              </div>
            ))}
          </div>

          {/* Remarks */}
          {remarks.length > 0 && (
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50">
              <p className="text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wide">
                Remarks
              </p>
              <div className="space-y-1.5">
                {remarks.map((r, i) => (
                  <div key={i} className="flex gap-3 text-xs">
                    <span className="text-slate-400 font-mono shrink-0 w-12">{r.time}</span>
                    <span
                      className="shrink-0 w-2 h-2 rounded-full mt-0.5"
                      style={{ background: COLORS[r.status]?.fill, border: `1px solid ${COLORS[r.status]?.stroke}` }}
                    />
                    <span className="text-slate-600 font-medium">{r.location}</span>
                    {r.remarks && (
                      <span className="text-slate-400 italic">{r.remarks}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function ELDLog({ logs }) {
  const [expanded, setExpanded] = useState(() => {
    // Expand all by default (up to 4 days)
    const initial = {}
    if (logs) logs.slice(0, 4).forEach((_, i) => { initial[i] = true })
    return initial
  })

  const toggle = (i) => setExpanded(prev => ({ ...prev, [i]: !prev[i] }))

  if (!logs || logs.length === 0) return null

  const totalDriving = logs.reduce((a, d) => a + (d.totals?.driving || 0), 0)
  const totalOnDuty  = logs.reduce((a, d) => a + (d.totals?.on_duty  || 0), 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <span>📋</span> ELD Daily Logs
        </h2>
        <div className="text-xs text-slate-500 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
          {logs.length} day{logs.length > 1 ? 's' : ''} · {totalDriving.toFixed(1)}h driving · {totalOnDuty.toFixed(1)}h on-duty
        </div>
      </div>

      <div className="space-y-4">
        {logs.map((dayData, i) => (
          <ELDSheet
            key={dayData.day}
            dayData={dayData}
            dayNumber={dayData.day}
            isExpanded={!!expanded[i]}
            onToggle={() => toggle(i)}
          />
        ))}
      </div>

      <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700">
        <p className="font-semibold mb-1">FMCSA HOS Compliance Notes</p>
        <ul className="space-y-0.5 text-blue-600">
          <li>• 11-hour driving limit per shift</li>
          <li>• 14-hour driving window from shift start</li>
          <li>• 30-minute break after 8 cumulative driving hours</li>
          <li>• 10-hour rest required between shifts</li>
          <li>• 70-hour/8-day on-duty limit (property carrier)</li>
        </ul>
      </div>
    </div>
  )
}
