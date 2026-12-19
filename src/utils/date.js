export const isLiterary = event => event.kind === 'literary';

export function yearText(year) {
  return year < 0 ? `前${-year}` : String(year);
}

export function dateText({startYear, endYear, precision, original, inferredWindow}) {
  if (startYear === null) return precision === 'sequence' ? '仅知先后' : '年代未详';
  if (['day','month'].includes(precision)) return `${yearText(startYear)} 年 · ${original}`;
  const start = yearText(startYear);
  if (inferredWindow && startYear !== endYear) return `${start}—${yearText(endYear)} 年间某时（推定）`;
  if (startYear !== endYear) return `${start}—${yearText(endYear)} 年`;
  return precision === 'approximate' ? `约 ${start} 年` : `${start} 年`;
}

