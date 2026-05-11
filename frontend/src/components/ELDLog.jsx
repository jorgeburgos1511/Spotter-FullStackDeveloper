import { useState } from 'react'

const W = 940
const LABEL_W = 148
const TOTAL_W = 54
const GRID_W = W - LABEL_W - TOTAL_W
const ROW_H = 38
const TICK_H = 26
const NUM_ROWS = 4
const GRID_H = NUM_ROWS * ROW_H
const HEADER_H = 24
const SVG_H = HEADER_H + GRID_H

const STATUSES = ['off_duty', 'sleeper_berth', 'driving', 'on_duty']
const ROW_LABELS = ['1. Off Duty', '2. Sleeper Berth', '3. Driving', '4. On Duty (Not Driving)']

const COLORS = {
  off_duty:      { fill: '#f3f4f6', stroke: '#d1d5db', text: '#374151', row: '#fafafa' },
  sleeper_berth: { fill: '#bfdbfe', stroke: '#60a5fa', text: '#1d4ed8', row: '#eff6ff' },
  driving:       { fill: '#1d4ed8', stroke: '#1e3a8a', text: '#ffffff', row: '#f0f7ff' },
  on_duty:       { fill: '#f59e0b', stroke: '#b45309', text: '#ffffff', row: '#fffbeb' },
}

function toX(h) { return LABEL_W + (h / 24) * GRID_W }

function fmtHour(h) {
  if (h === 0 || h === 24) return 'Mid'
  if (h === 12) return 'Noon'
  return h > 12 ? `${h - 12}` : `${h}`
}

function fmtTime(dec) {
  const h = Math.floor(dec)
  const m = Math.round((dec % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// ── SVG Grid ─────────────────────────────────────────────────────────────────
function ELDGrid({ entries, totals }) {
  return (
    <svg viewBox={`0 0 ${W} ${SVG_H}`} width="100%" style={{ fontFamily: 'monospace, Courier New' }}>
      {/* outer border */}
      <rect x={0} y={HEADER_H} width={W} height={GRID_H} fill="white" stroke="#374151" strokeWidth="1" />

      {/* hour grid lines + labels */}
      {Array.from({ length: 25 }, (_, h) => {
        const x = toX(h)
        const major = h === 0 || h === 12 || h === 24
        const mid6  = h % 6 === 0
        return (
          <g key={h}>
            <line x1={x} y1={HEADER_H} x2={x} y2={HEADER_H + GRID_H}
              stroke={major ? '#1f2937' : mid6 ? '#9ca3af' : '#e5e7eb'}
              strokeWidth={major ? 1.5 : mid6 ? 0.8 : 0.5}
            />
            {h < 24 && (
              <text x={x + GRID_W / 48} y={HEADER_H - 6} textAnchor="middle"
                fontSize={major ? '9.5' : '8.5'} fontWeight={major ? 'bold' : 'normal'}
                fill={major ? '#1f2937' : '#6b7280'}>
                {fmtHour(h)}
              </text>
            )}
            {/* 30-min sub mark */}
            {h < 24 && (
              <line x1={toX(h + 0.5)} y1={HEADER_H + GRID_H - 8}
                    x2={toX(h + 0.5)} y2={HEADER_H + GRID_H}
                stroke="#d1d5db" strokeWidth="0.5" />
            )}
          </g>
        )
      })}

      {/* rows */}
      {STATUSES.map((status, ri) => {
        const y = HEADER_H + ri * ROW_H
        const col = COLORS[status]
        const rowEntries = (entries || []).filter(e => e.status === status)
        return (
          <g key={status}>
            {/* label bg */}
            <rect x={0} y={y} width={LABEL_W} height={ROW_H} fill={col.row} />
            <text x={LABEL_W - 8} y={y + ROW_H / 2 + 4} textAnchor="end"
              fontSize="9.5" fill="#1f2937" fontWeight="600">
              {ROW_LABELS[ri]}
            </text>

            {/* row horizontal line */}
            <line x1={0} y1={y} x2={W} y2={y} stroke="#d1d5db" strokeWidth="0.6" />

            {/* activity blocks */}
            {rowEntries.map((e, ei) => {
              const x1 = toX(e.start)
              const bw = Math.max(toX(e.end) - x1, 1.5)
              const dur = e.end - e.start
              return (
                <g key={ei}>
                  <rect x={x1} y={y + 4} width={bw} height={ROW_H - 8}
                    fill={col.fill} stroke={col.stroke} strokeWidth="0.8" rx="2" />
                  {bw > 28 && (
                    <text x={x1 + bw / 2} y={y + ROW_H / 2 + 4} textAnchor="middle"
                      fontSize="7.5" fill={col.text} fontWeight="bold">
                      {dur.toFixed(1)}h
                    </text>
                  )}
                </g>
              )
            })}

            {/* total col */}
            <rect x={W - TOTAL_W} y={y} width={TOTAL_W} height={ROW_H} fill={col.row} />
            <line x1={W - TOTAL_W} y1={y} x2={W - TOTAL_W} y2={y + ROW_H} stroke="#9ca3af" strokeWidth="0.6" />
            <text x={W - TOTAL_W / 2} y={y + ROW_H / 2 + 4} textAnchor="middle"
              fontSize="11" fill="#1f2937" fontWeight="bold">
              {(totals?.[status] ?? 0).toFixed(1)}
            </text>
          </g>
        )
      })}

      {/* bottom border of last row */}
      <line x1={0} y1={HEADER_H + GRID_H} x2={W} y2={HEADER_H + GRID_H} stroke="#1f2937" strokeWidth="1" />

      {/* dividers */}
      <line x1={LABEL_W} y1={HEADER_H} x2={LABEL_W} y2={HEADER_H + GRID_H} stroke="#374151" strokeWidth="1" />
      <line x1={W - TOTAL_W} y1={HEADER_H} x2={W - TOTAL_W} y2={HEADER_H + GRID_H} stroke="#374151" strokeWidth="1" />

      {/* header: "TOTAL HOURS" */}
      <text x={W - TOTAL_W / 2} y={HEADER_H - 6} textAnchor="middle" fontSize="7" fill="#6b7280">TOTAL</text>
    </svg>
  )
}

// ── FMCSA-style log header ────────────────────────────────────────────────────
function LogHeader({ dayData, dayNumber }) {
  const miles = dayData.miles_today ?? 0
  const drivingTotal = dayData.totals?.driving ?? 0

  return (
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
      {/* top title bar */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">U.S. Dept of Transportation</p>
          <p className="text-sm font-bold text-slate-800">Driver's Daily Log</p>
          <p className="text-[10px] text-slate-400">One Calendar Day – 24 Hours</p>
        </div>
        <div className="text-right text-[10px] text-slate-400 leading-relaxed">
          <p>ORIGINAL – Submit to carrier within 13 days</p>
          <p>DUPLICATE – Driver retains for 8 days</p>
        </div>
      </div>

      {/* fields grid */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-x-6 gap-y-2 text-xs">
        <Field label="Date" value={`Day ${dayNumber}`} />
        <Field label="Total Miles Driving Today" value={`${miles.toFixed(0)} mi`} />
        <Field label="Vehicle Numbers" value="CMV-001" />
        <Field label="Name of Carrier" value="Property Carrier" />
        <Field label="Main Office Address" value="Home Terminal" />
        <Field label="Driver Signature" value="____________________" mono />
        <Field label="Co-Driver" value="None" />
        <Field label="Shipping Doc #" value="BOL-00001" />
        <Field label="24-hr Period Start" value="Midnight" />
        <Field label="Home Terminal Time Zone" value="CST" />
      </div>
    </div>
  )
}

function Field({ label, value, mono }) {
  return (
    <div className="border-b border-dotted border-slate-300 pb-1">
      <p className="text-[9px] text-slate-400 uppercase tracking-wide leading-none mb-0.5">{label}</p>
      <p className={`text-slate-700 font-medium text-xs ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  )
}

// ── Single ELD Sheet ──────────────────────────────────────────────────────────
function ELDSheet({ dayData, dayNumber, isOpen, onToggle }) {
  const totals = dayData.totals ?? {}
  const remarks = (dayData.entries ?? [])
    .filter(e => e.location || e.remarks)
    .map(e => ({ time: fmtTime(e.start), location: e.location, remarks: e.remarks, status: e.status }))

  return (
    <div className="eld-sheet rounded-xl overflow-hidden border border-slate-300 shadow-sm bg-white">
      {/* collapse header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-800 hover:bg-slate-700 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="text-white font-bold text-sm">Day {dayNumber}</span>
          <span className="hidden sm:inline text-slate-400 text-xs">Driver's Daily Log – 24 Hours</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex gap-3 text-xs font-mono">
            <span className="text-blue-300">Drive {totals.driving?.toFixed(1)}h</span>
            <span className="text-amber-300">On-Duty {totals.on_duty?.toFixed(1)}h</span>
            <span className="text-slate-400">Off {totals.off_duty?.toFixed(1)}h</span>
          </div>
          <svg className={`w-4 h-4 text-white/60 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {isOpen && (
        <>
          <LogHeader dayData={dayData} dayNumber={dayNumber} />

          {/* Grid */}
          <div className="px-3 pt-4 pb-2 overflow-x-auto bg-white">
            <ELDGrid entries={dayData.entries} totals={totals} />
          </div>

          {/* Color legend */}
          <div className="flex flex-wrap gap-4 px-4 py-2 border-t border-slate-100 bg-slate-50">
            {STATUSES.map(s => {
              const col = COLORS[s]
              const labels = { off_duty: 'Off Duty', sleeper_berth: 'Sleeper Berth', driving: 'Driving', on_duty: 'On Duty (Not Driving)' }
              return (
                <div key={s} className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span className="w-3 h-3 rounded border inline-block"
                    style={{ background: col.fill, borderColor: col.stroke }} />
                  {labels[s]}
                </div>
              )
            })}
          </div>

          {/* Remarks section */}
          {remarks.length > 0 && (
            <div className="px-4 py-3 border-t border-slate-200 bg-white">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Remarks</p>
              <div className="space-y-1.5 text-xs">
                {remarks.map((r, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="text-slate-400 font-mono shrink-0 w-11">{r.time}</span>
                    <span className="w-2 h-2 rounded-full mt-0.5 shrink-0"
                      style={{ background: COLORS[r.status]?.fill, border: `1px solid ${COLORS[r.status]?.stroke}` }} />
                    <span className="text-slate-700 font-medium">{r.location}</span>
                    {r.remarks && <span className="text-slate-400 italic">{r.remarks}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Totals row */}
          <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 flex flex-wrap gap-6 text-xs">
            <span className="font-semibold text-slate-500">Daily Totals:</span>
            {STATUSES.map(s => {
              const labels2 = { off_duty: 'Off Duty', sleeper_berth: 'Sleeper', driving: 'Driving', on_duty: 'On Duty' }
              const col = COLORS[s]
              return (
                <div key={s} className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm" style={{ background: col.fill, border: `1px solid ${col.stroke}` }} />
                  <span className="text-slate-600">{labels2[s]}:</span>
                  <span className="font-bold text-slate-800">{(totals[s] ?? 0).toFixed(1)}h</span>
                </div>
              )
            })}
            <div className="flex items-center gap-1">
              <span className="text-slate-600">Total:</span>
              <span className="font-bold text-slate-800">
                {Object.values(totals).reduce((a, b) => a + b, 0).toFixed(1)}h
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function ELDLog({ logs }) {
  const [expanded, setExpanded] = useState(() => {
    const init = {}
    if (logs) logs.slice(0, 3).forEach((_, i) => { init[i] = true })
    return init
  })

  if (!logs?.length) return null

  const totalDriving = logs.reduce((a, d) => a + (d.totals?.driving ?? 0), 0)
  const totalOnDuty  = logs.reduce((a, d) => a + (d.totals?.on_duty  ?? 0), 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <span>📋</span> ELD Daily Logs
        </h2>
        <div className="text-xs text-slate-500 bg-white border border-slate-200 rounded-lg px-3 py-1.5 font-mono">
          {logs.length} days · {totalDriving.toFixed(1)}h driving · {totalOnDuty.toFixed(1)}h on-duty
        </div>
      </div>

      <div className="space-y-4">
        {logs.map((dayData, i) => (
          <ELDSheet
            key={dayData.day}
            dayData={dayData}
            dayNumber={dayData.day}
            isOpen={!!expanded[i]}
            onToggle={() => setExpanded(p => ({ ...p, [i]: !p[i] }))}
          />
        ))}
      </div>

      {/* Expand/collapse all */}
      <div className="flex gap-3 mt-3">
        <button onClick={() => {
          const all = {}; logs.forEach((_, i) => { all[i] = true }); setExpanded(all)
        }} className="text-xs text-spotter-mid hover:underline">Expand all</button>
        <span className="text-slate-300">|</span>
        <button onClick={() => setExpanded({})} className="text-xs text-slate-400 hover:underline">Collapse all</button>
      </div>

      <div className="mt-5 p-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700">
        <p className="font-bold mb-1.5">FMCSA HOS Rules Applied (§395, 70hr/8-day Property Carrier)</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0.5 text-blue-600">
          <span>• 11-hour driving limit per shift</span>
          <span>• 14-hour driving window from shift start</span>
          <span>• 30-min break after 8 cumulative drive hours</span>
          <span>• 10-hour mandatory rest between shifts</span>
          <span>• 70-hour/8-day on-duty cycle limit</span>
          <span>• Fuel stop every 1,000 miles (30 min)</span>
        </div>
      </div>
    </div>
  )
}
