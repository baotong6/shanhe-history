export function matchesTime(event, {mode, start, end, periodId, startMonth, endMonth}) {
  const {startYear, endYear} = event.time;
  if (!Number.isInteger(startYear) || !Number.isInteger(endYear)) return false;
  if (periodId && event.periodId !== periodId) return false;
  if (startMonth == null || endMonth == null) return startYear <= end && (mode === 'through' || endYear >= start);
  const [a,b] = eventMonthBounds(event.time);
  return monthIndex(startYear,a) <= monthIndex(end,endMonth) &&
    (mode === 'through' || monthIndex(endYear,b) >= monthIndex(start,startMonth));
}

export function nextPlaybackYear(year) {
  return year === -1 ? 1 : year + 1;
}

export function nearestHandle(year, start, end) {
  if (start === end) return year < start ? 'start' : 'end';
  return Math.abs(year - start) <= Math.abs(year - end) ? 'start' : 'end';
}

// Month indices are nominal lunar months, not Gregorian dates.
export const monthIndex = (year, month) => year * 12 + month - 1;
export const fromMonthIndex = index => ({year:Math.floor(index / 12),month:index % 12 + 1});
const lunarMonths = ['正','二','三','四','五','六','七','八','九','十','十一','十二'];
export const monthLabel = month => `${lunarMonths[month-1]}月`;
export function eventMonthBounds(time) {
  const valid = n => Number.isInteger(n) && n >= 1 && n <= 12;
  if (valid(time.monthStart) || valid(time.monthEnd) || valid(time.month)) {
    return [valid(time.monthStart) ? time.monthStart : valid(time.month) ? time.month : 1,
      valid(time.monthEnd) ? time.monthEnd : valid(time.month) ? time.month : 12];
  }
  if (time.startYear !== time.endYear) return [1,12];
  const original = (time.original ?? '').split(/[（(；;]/)[0];
  const names = ['正','一','二','三','四','五','六','七','八','九','十','十一','十二','冬','腊'];
  const values = [1,1,2,3,4,5,6,7,8,9,10,11,12,11,12];
  const months = [...original.matchAll(/(十二|十一|十|正|一|二|三|四|五|六|七|八|九|冬|腊)月/g)].map(m=>values[names.indexOf(m[1])]);
  if (months.length && months.every((m,i)=>!i || m>=months[i-1]) && !/之前|以后|之后|以来|不详|未详|前后|至今|以前|月后|月前/.test(original)) return [months[0],months.at(-1)];
  return [1,12];
}
