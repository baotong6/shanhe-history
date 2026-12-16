export function matchesTime(event, {mode, start, end, periodId}) {
  const {startYear, endYear} = event.time;
  if (!Number.isInteger(startYear) || !Number.isInteger(endYear)) return false;
  if (periodId && event.periodId !== periodId) return false;
  return startYear <= end && (mode === 'through' || endYear >= start);
}

export function nextPlaybackYear(year) {
  return year === -1 ? 1 : year + 1;
}

export function nearestHandle(year, start, end) {
  if (start === end) return year < start ? 'start' : 'end';
  return Math.abs(year - start) <= Math.abs(year - end) ? 'start' : 'end';
}
