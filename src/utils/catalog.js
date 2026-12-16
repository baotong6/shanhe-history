export const SOURCE_TYPES = [
  '正史', '其他历史文献', '地方志', '野史与笔记', '文学演义', '民间传说',
];

export const isLiterary = event => ['文学演义', '民间传说'].includes(event.sourceType);

export function yearText(year) {
  return year < 0 ? `前${-year}` : String(year);
}

export function dateText({startYear, endYear, precision}) {
  const start = yearText(startYear);
  if (startYear !== endYear) return `${start}—${yearText(endYear)} 年`;
  return precision === 'approximate' ? `约 ${start} 年` : `${start} 年`;
}

export function createCatalog({events, places, modern, people, periods}) {
  const byKey = items => new Map(items.map(item => [item.id, item]));
  const placeIndex = byKey(places);
  const personIndex = byKey(people);
  const periodIndex = byKey(periods);
  return {
    places, modern, people, periods,
    events: events.map(event => ({
      ...event,
      place: placeIndex.get(event.placeId),
      people: event.personIds.map(id => personIndex.get(id)),
      period: periodIndex.get(event.periodId),
    })),
  };
}

export async function loadCatalog() {
  const files = {
    events: 'events/three-kingdoms',
    places: 'geography/historical-places',
    modern: 'geography/modern-places',
    people: 'people/three-kingdoms',
    periods: 'dynasties/periods',
  };
  const entries = await Promise.all(Object.entries(files).map(async ([key, file]) => {
    const response = await fetch(new URL(`../../data/${file}.json`, import.meta.url));
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    return [key, await response.json()];
  }));
  return createCatalog(Object.fromEntries(entries));
}
