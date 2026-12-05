// Real-world (Google Photorealistic 3D Tiles) settings: place + API key. Tiny on purpose: main.js imports it
// eagerly, while realworld.js (and the tile/BVH libraries) are only loaded when a key is present.
// The default place: one constant. The phone settings can override it (stored in localStorage) and so can ?loc=lat,lon,heading
export const REAL_PLACE = { lat: 31.90131, lon: 34.81181, heading: 80, name: 'אהרון אייזנברג 15, רחובות' }; // heading: compass degrees the player faces (0 = north, 90 = east)
export const REAL_OX = 3000;              // metres east of the procedural world where the real world's origin sits
export const K_KEY = 'real-life-gkey', K_PLACE = 'real-life-place', K_SPOTS = 'real-life-spots';

export const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v == null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};
export function readKey() { // ?gkey= is accepted once, kept in localStorage, and removed from the address bar
  const p = new URLSearchParams(location.search), g = p.get('gkey');
  if (g) {
    ls.set(K_KEY, g.trim()); p.delete('gkey');
    try { history.replaceState(null, '', location.pathname + (p.toString() ? `?${p}` : '') + location.hash); } catch { /* */ }
  }
  return (ls.get(K_KEY) || '').trim();
}
export function saveKey(k) { ls.set(K_KEY, (k || '').trim()); }
const okPlace = (pl) => pl && isFinite(pl.lat) && isFinite(pl.lon) && Math.abs(pl.lat) <= 85 && Math.abs(pl.lon) <= 180;
export function readPlace() {
  const q = new URLSearchParams(location.search).get('loc');
  if (q) {
    const [lat, lon, heading] = q.split(',').map(Number);
    const pl = { lat, lon, heading: isFinite(heading) ? heading : 0, name: `${lat}, ${lon}` };
    if (okPlace(pl)) { savePlace(pl); return pl; }
  }
  try { const pl = JSON.parse(ls.get(K_PLACE) || 'null'); if (okPlace(pl)) return { heading: 0, name: '', ...pl }; } catch { /* */ }
  return { ...REAL_PLACE };
}
export function savePlace(pl) { ls.set(K_PLACE, pl ? JSON.stringify(pl) : null); }
export const placeId = (pl) => `${(+pl.lat).toFixed(5)},${(+pl.lon).toFixed(5)}`;


// which outdoor world to use without a Google key: 'osm' (the real neighbourhood from OpenStreetMap, default) or 'proc' (the invented city)
const K_WORLD = 'real-life-world';
export function readWorldPref() { const q = new URLSearchParams(location.search).get('world'); if (q === 'osm' || q === 'proc') return q; return ls.get(K_WORLD) === 'proc' ? 'proc' : 'osm'; }
export function saveWorldPref(v) { ls.set(K_WORLD, v === 'proc' ? 'proc' : null); }
