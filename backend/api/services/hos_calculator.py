"""
HOS (Hours of Service) Trip Planner
FMCSA regulations for property-carrying CMVs, 70hr/8-day schedule.
"""
from collections import defaultdict
from typing import List, Dict

DRIVING_LIMIT = 11.0
WINDOW_LIMIT = 14.0
REST_REQUIRED = 10.0
RESTART_HOURS = 34.0
BREAK_THRESHOLD = 8.0
BREAK_DURATION = 0.5
CYCLE_LIMIT = 70.0
FUEL_INTERVAL = 1000.0
FUEL_DURATION = 0.5
PICKUP_DURATION = 1.0
DROPOFF_DURATION = 1.0
AVG_SPEED = 55.0


class HOSPlanner:
    def __init__(self, cycle_used: float, start_hour: float = 8.0):
        self.abs_time: float = 0.0
        self.shift_start: float = 0.0
        self.driving_this_shift: float = 0.0
        self.driving_since_break: float = 0.0
        self.cycle_hours: float = cycle_used
        self.miles_total: float = 0.0
        self.raw_entries: List[Dict] = []
        self.stops: List[Dict] = []          # for map markers

        if start_hour > 0:
            self._record('off_duty', start_hour, 'Start Location', 'Pre-shift rest')
        self.shift_start = self.abs_time

    # ── properties ────────────────────────────────────────────────────────────

    @property
    def window_remaining(self) -> float:
        return max(0.0, WINDOW_LIMIT - (self.abs_time - self.shift_start))

    @property
    def driving_remaining(self) -> float:
        return max(0.0, DRIVING_LIMIT - self.driving_this_shift)

    @property
    def cycle_remaining(self) -> float:
        return max(0.0, CYCLE_LIMIT - self.cycle_hours)

    @property
    def break_drive_remaining(self) -> float:
        return max(0.0, BREAK_THRESHOLD - self.driving_since_break)

    # ── recording ─────────────────────────────────────────────────────────────

    def _record(self, status: str, duration: float, location: str, remarks: str = ''):
        remaining = duration
        while remaining > 1e-6:
            tod = self.abs_time % 24
            chunk = min(remaining, 24.0 - tod)
            day = int(self.abs_time / 24) + 1
            self.raw_entries.append({
                'day': day,
                'start': round(tod, 4),
                'end': round(tod + chunk, 4),
                'status': status,
                'location': location,
                'remarks': remarks,
            })
            self.abs_time += chunk
            remaining -= chunk

    def _add_driving(self, hours: float, location: str):
        self._record('driving', hours, location)
        self.driving_this_shift += hours
        self.driving_since_break += hours
        self.cycle_hours += hours

    def _add_on_duty(self, hours: float, location: str, remarks: str = ''):
        self._record('on_duty', hours, location, remarks)
        self.cycle_hours += hours

    def _add_off_duty(self, hours: float, location: str, remarks: str = ''):
        self._record('off_duty', hours, location, remarks)

    def _add_stop(self, stop_type: str, label: str):
        self.stops.append({
            'type': stop_type,
            'label': label,
            'miles': round(self.miles_total, 1),
            'day': int(self.abs_time / 24) + 1,
            'time': round(self.abs_time % 24, 2),
        })

    # ── HOS actions ───────────────────────────────────────────────────────────

    def _take_break(self, location: str):
        self._add_stop('break', f'Rest Break at mi {self.miles_total:.0f}')
        self._add_off_duty(BREAK_DURATION, location, '30-min rest break')
        self.driving_since_break = 0.0

    def _take_rest(self, location: str):
        self._add_stop('rest', f'10-hr Rest at mi {self.miles_total:.0f}')
        self._add_off_duty(REST_REQUIRED, location, '10-hour mandatory rest')
        self.shift_start = self.abs_time
        self.driving_this_shift = 0.0
        self.driving_since_break = 0.0

    def _take_restart(self, location: str):
        self._add_stop('restart', f'34-hr Restart at mi {self.miles_total:.0f}')
        self._add_off_duty(RESTART_HOURS, location, '34-hour cycle restart')
        self.shift_start = self.abs_time
        self.driving_this_shift = 0.0
        self.driving_since_break = 0.0
        self.cycle_hours = 0.0

    # ── driving logic ─────────────────────────────────────────────────────────

    def _drive_miles(self, total_miles: float, from_loc: str, to_loc: str):
        miles_left = total_miles
        guard = 0

        while miles_left > 0.5:
            guard += 1
            if guard > 2000:
                break

            if self.driving_since_break >= BREAK_THRESHOLD - 0.01:
                self._take_break(from_loc)

            if self.cycle_remaining < 0.5:
                self._take_restart(from_loc)
                continue

            avail = min(self.driving_remaining, self.window_remaining, self.cycle_remaining)

            if avail < 0.01:
                self._take_rest(from_loc)
                continue

            drive_cap = min(avail, self.break_drive_remaining)

            miles_since_fuel = self.miles_total % FUEL_INTERVAL
            miles_to_fuel = (FUEL_INTERVAL - miles_since_fuel
                             if miles_since_fuel > 0.5 else FUEL_INTERVAL)

            max_drive_miles = drive_cap * AVG_SPEED
            miles_to_drive = min(miles_left, max_drive_miles, miles_to_fuel)

            if miles_to_drive < 0.5:
                fuel_loc = f'Fuel Stop (mi {self.miles_total:.0f})'
                self._add_stop('fuel', fuel_loc)
                self._add_on_duty(FUEL_DURATION, fuel_loc, 'Fueling')
                from_loc = fuel_loc
                continue

            drive_hours = miles_to_drive / AVG_SPEED
            progress = ((total_miles - miles_left + miles_to_drive) / total_miles) * 100
            is_last = miles_to_drive >= miles_left - 0.5
            drive_label = to_loc if is_last else f'En route to {to_loc} ({progress:.0f}%)'

            self._add_driving(drive_hours, drive_label)
            self.miles_total += miles_to_drive
            miles_left -= miles_to_drive

            at_fuel_mark = abs(self.miles_total % FUEL_INTERVAL) < 1.0
            if at_fuel_mark and miles_left > 0.5:
                fuel_loc = f'Fuel Stop (mi {self.miles_total:.0f})'
                self._add_stop('fuel', fuel_loc)
                self._add_on_duty(FUEL_DURATION, fuel_loc, 'Fueling')
                from_loc = fuel_loc
            else:
                from_loc = drive_label

    # ── main ─────────────────────────────────────────────────────────────────

    def plan(self, leg1_miles, leg2_miles, current_loc, pickup_loc, dropoff_loc) -> Dict:
        self._add_on_duty(0.5, current_loc, 'Pre-trip inspection')

        self._drive_miles(leg1_miles, current_loc, pickup_loc)

        self._add_stop('pickup', pickup_loc)
        self._add_on_duty(PICKUP_DURATION, pickup_loc, 'Pickup / Loading')

        self._drive_miles(leg2_miles, pickup_loc, dropoff_loc)

        self._add_stop('dropoff', dropoff_loc)
        self._add_on_duty(DROPOFF_DURATION, dropoff_loc, 'Dropoff / Unloading')
        self._add_on_duty(0.5, dropoff_loc, 'Post-trip inspection')
        self._add_off_duty(REST_REQUIRED, dropoff_loc, 'End of trip – rest period')

        return {
            'eld_logs': self._build_day_logs(),
            'stops': self.stops,
            'total_miles': round(self.miles_total, 1),
        }

    # ── formatting ────────────────────────────────────────────────────────────

    def _build_day_logs(self) -> List[Dict]:
        by_day: Dict[int, List] = defaultdict(list)
        for e in self.raw_entries:
            by_day[e['day']].append(e)

        result = []
        for day_num in sorted(by_day.keys()):
            entries = by_day[day_num]
            filled = self._fill_gaps(entries, day_num)
            totals = {'off_duty': 0.0, 'sleeper_berth': 0.0, 'driving': 0.0, 'on_duty': 0.0}
            for e in filled:
                totals[e['status']] = round(totals.get(e['status'], 0.0) + (e['end'] - e['start']), 4)
            result.append({
                'day': day_num,
                'entries': filled,
                'totals': {k: round(v, 2) for k, v in totals.items()},
            })
        return result

    def _fill_gaps(self, entries, day_num):
        filled = []
        prev = 0.0
        for e in sorted(entries, key=lambda x: x['start']):
            if e['start'] > prev + 0.01:
                filled.append({'day': day_num, 'start': round(prev, 4), 'end': round(e['start'], 4),
                               'status': 'off_duty', 'location': '', 'remarks': ''})
            filled.append(e)
            prev = e['end']
        if prev < 24.0 - 0.01:
            filled.append({'day': day_num, 'start': round(prev, 4), 'end': 24.0,
                           'status': 'off_duty', 'location': '', 'remarks': ''})
        return filled
