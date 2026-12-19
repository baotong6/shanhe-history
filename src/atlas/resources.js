const pending = new Map();
export const catalogURL = new URL('../../data/catalog.json', import.meta.url);

export function readJSON(url) {
  const key = url.href;
  if (!pending.has(key)) {
    pending.set(key, fetch(url).then(response => {
      if (!response.ok) throw Error(`${url.pathname} HTTP ${response.status}`);
      return response.json();
    }).catch(error => { pending.delete(key); throw error; }));
  }
  return pending.get(key);
}
