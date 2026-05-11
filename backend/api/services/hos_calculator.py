"""
HOS (Hours of Service) Trip Planner
FMCSA regulations for property-carrying CMVs, 70hr/8-day schedule.
"""
from collections import defaultdict
from typing import List, Dict

DRIVING_LIMIT = 11.0      # max driving hours per shift
WINDOW_LIMIT = 14.0       # 14-hour driving window from shift start
REST_REQUIRED = 10.0      # consecutive hours off to reset shift
RESTART_HOURS = 34.0      # 34-hour restart resets cycle
BREAK_THRESHOLD = 8.0     # cumulative driving hours before 30-min break required
BREAK_DURATION = 0.5      # 30-minute break
CYCLE_LIMIT = 70.0        # 70-hour/8-day cycle limit
FUEL_INTERVAL = 1000.0    # miles between fuel stops
FUEL_DURATION = 0.5       # 30-minute fuel stop
PICKUP_DURATION = 1.0     # 1 hour for pickup
DROPOFF_DURATION = 1.0    # 1 hour for dropoff
AVG_SPEED = 55.0          # mph average truck speed


class HOSPlanner:
    def __init__(self, cycle_used: float, start_hour: float = 8.0):
        self.abs_time: float = 0.0        # hours from Day 1 midnight
        self.shift_start: float = 0.0    # abs_time when current shift began
        self.driving_this_shift: float = 0.0
        self.driving_since_break: float = 0.0
        self.cycle_hours: float = cycle_used
        self.miles_total: float = 0.0
        self.raw_entries: List[Dict] = []

        # Pre-shift off-duty (midnight to start_hour)
        if start_hour > 0:
            self._record('off_duty', start_hour, 'Start Location', 'Pre-shift rest')
        self.shift_start = self.abs_time  # marks start of first shift

    # ── internal time properties ─────────────────────────────────────────────

    @property
    def window_remaining(self) -> float:
        elapsed_since_shift = self.abs_time - self.shift_start
        return max(0.0, WINDOW_LIMIT - elapsed_since_shift)

    @property
    def driving_remaining(self) -> float:
        return max(0.0, DRIVING_LIMIT - self.driving_this_shift)

    @property
    def cycle_remaining(self) -> float:
        return max(0.0, CYCLE_LIMIT - self.cycle_hours)

    @property
    def break_drive_remaining(self) -> float:
        return max(0.0, BREAK_THRESHOLD - self.driving_since_break)

    # ── recording helpers ─────────────────────────────────────────────────────

    def _record(self, status: str, duration: float, location: str, remarks: str = ''):
        """Append an entry, splitting at midnight boundaries."""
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

    # ── HOS actions ───────────────────────────────────────────────────────────

    def _take_break(self, location: str):
        self._add_off_duty(BREAK_DURATION, location, '30-min rest break')
        self.driving_since_break = 0.0

    def _take_rest(self, location: str):
        """10-hour mandatory rest; resets shift counters."""
        self._add_off_duty(REST_REQUIRED, location, '10-hour mandatory rest')
        self.shift_start = self.abs_time
        self.driving_this_shift = 0.0
        self.driving_since_break = 0.0

    def _take_restart(self, location: str):
        """34-hour restart; resets cycle back to 0."""
        self._add_off_duty(RESTART_HOURS, location, '34-hour cycle restart')
        self.shift_start = self.abs_time
        self.driving_this_shift = 0.0
        self.driving_since_break = 0.0
        self.cycle_hours = 0.0

    # ── driving logic ─────────────────────────────────────────────────────────

    def _drive_miles(self, total_miles: float, from_loc: str, to_loc: str):
        """Process a driving segment respecting all HOS limits."""
        miles_left = total_miles
        guard = 0

        while miles_left > 0.5:
            guard += 1
            if guard > 2000:
                break

            # 1. Take a break if 8-hour driving threshold reached
            if self.driving_since_break >= BREAK_THRESHOLD - 0.01:
                self._take_break(from_loc)

            # 2. Check if cycle is exhausted → take 34-hour restart
            if self.cycle_remaining < 0.5:
                self._take_restart(from_loc)
                continue

            # 3. Calculate available driving time
            avail = min(
                self.driving_remaining,
                self.window_remaining,
                self.cycle_remaining,
            )

            if avail < 0.01:
                self._take_rest(from_loc)
                continue

            # 4. Don't drive past next break threshold
            drive_cap = min(avail, self.break_drive_remaining)

            # 5. Miles to next mandatory fuel stop
            miles_since_fuel = self.miles_total % FUEL_INTERVAL
            miles_to_fuel = (FUEL_INTERVAL - miles_since_fuel
                             if miles_since_fuel > 0.5 else FUEL_INTERVAL)

            # 6. How far can we go this segment?
            max_drive_miles = drive_cap * AVG_SPEED
            miles_to_drive = min(miles_left, max_drive_miles, miles_to_fuel)

            if miles_to_drive < 0.5:
                # At fuel boundary — refuel and continue
                fuel_loc = f'Fuel Stop (mi {self.miles_total:.0f})'
                self._add_on_duty(FUEL_DURATION, fuel_loc, 'Fueling')
                from_loc = fuel_loc
                continue

            drive_hours = miles_to_drive / AVG_SPEED
            progress = ((total_miles - miles_left + miles_to_drive) / total_miles) * 100
            is_last_chunk = miles_to_drive >= miles_left - 0.5
            drive_label = to_loc if is_last_chunk else f'En route to {to_loc} ({progress:.0f}%)'

            self._add_driving(drive_hours, drive_label)
            self.miles_total += miles_to_drive
            miles_left -= miles_to_drive

            # Fuel stop after this segment if we hit the interval (not at destination)
            at_fuel_mark = abs(self.miles_total % FUEL_INTERVAL) < 1.0
            if at_fuel_mark and miles_left > 0.5:
                fuel_loc = f'Fuel Stop (mi {self.miles_total:.0f})'
                self._add_on_duty(FUEL_DURATION, fuel_loc, 'Fueling')
                from_loc = fuel_loc
            else:
                from_loc = drive_label

    # ── main plan entry point ─────────────────────────────────────────────────

    def plan(
        self,
        leg1_miles: float,
        leg2_miles: float,
        current_loc: str,
        pickup_loc: str,
        dropoff_loc: str,
    ) -> List[Dict]:
        # Pre-trip inspection
        self._add_on_duty(0.5, current_loc, 'Pre-trip inspection')

        # Leg 1: current → pickup
        self._drive_miles(leg1_miles, current_loc, pickup_loc)

        # Pickup / loading
        self._add_on_duty(PICKUP_DURATION, pickup_loc, 'Pickup / Loading')

        # Leg 2: pickup → dropoff
        self._drive_miles(leg2_miles, pickup_loc, dropoff_loc)

        # Dropoff / unloading
        self._add_on_duty(DROPOFF_DURATION, dropoff_loc, 'Dropoff / Unloading')

        # Post-trip inspection
        self._add_on_duty(0.5, dropoff_loc, 'Post-trip inspection')

        # End shift with rest
        self._add_off_duty(REST_REQUIRED, dropoff_loc, 'End of trip – rest period')

        return self._build_day_logs()

    # ── log formatting ────────────────────────────────────────────────────────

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
                d = e['end'] - e['start']
                totals[e['status']] = round(totals.get(e['status'], 0.0) + d, 4)

            # Only include days that have actual activity (not pure off-duty placeholders)
            has_activity = any(e['status'] != 'off_duty' for e in filled)
            # Include all days that have content in raw entries
            result.append({
                'day': day_num,
                'entries': filled,
                'totals': {k: round(v, 2) for k, v in totals.items()},
                'has_activity': has_activity,
            })

        return result

    def _fill_gaps(self, entries: List[Dict], day_num: int) -> List[Dict]:
        """Ensure entries cover the full 0–24 hour day."""
        filled = []
        prev = 0.0

        for e in sorted(entries, key=lambda x: x['start']):
            if e['start'] > prev + 0.01:
                filled.append({
                    'day': day_num,
                    'start': round(prev, 4),
                    'end': round(e['start'], 4),
                    'status': 'off_duty',
                    'location': '',
                    'remarks': '',
                })
            filled.append(e)
            prev = e['end']

        if prev < 24.0 - 0.01:
            filled.append({
                'day': day_num,
                'start': round(prev, 4),
                'end': 24.0,
                'status': 'off_duty',
                'location': '',
                'remarks': '',
            })

        return filled
