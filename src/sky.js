// What time is it where the visitor is, and what's the weather like?
// The time comes from their clock. The weather is looked up once, from the rough
// area their connection is in. If either lookup fails, it's simply a clear day.

// Rough sunrise and sunset for a date, in local clock hours
export function sunTimes(date = new Date(), latitude = 36) {
  const day = (date - new Date(date.getFullYear(), 0, 0)) / 864e5;
  const tilt = 0.4093 * Math.sin((2 * Math.PI * (day - 81)) / 365), lat = (latitude * Math.PI) / 180;
  const half = (12 / Math.PI) * Math.acos(Math.min(1, Math.max(-1, -Math.tan(lat) * Math.tan(tilt))));
  const summer = date.getTimezoneOffset() < Math.max(new Date(date.getFullYear(), 0, 1).getTimezoneOffset(), new Date(date.getFullYear(), 6, 1).getTimezoneOffset());
  const noon = summer ? 13.1 : 12.1;
  return { rise: noon - half, set: noon + half };
}

// Which of the four skies to use, and how far along the sun is (0 sunrise, 1 sunset)
export function timeOfDay(date = new Date(), sun = sunTimes(date)) {
  const h = date.getHours() + date.getMinutes() / 60;
  const name = h < sun.rise - 0.7 || h > sun.set + 0.8 ? 'night' : h < sun.rise + 1.1 ? 'dawn' : h > sun.set - 1.1 ? 'dusk' : 'day';
  return { name, along: Math.min(1, Math.max(0, (h - sun.rise) / (sun.set - sun.rise))) };
}

const SNOW = [71, 73, 75, 77, 85, 86];
const RAIN = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 97, 99];
const kind = (code) => (SNOW.includes(code) ? 'snow' : RAIN.includes(code) ? 'rain' : 'clear');
const hours = (iso) => { const [h, m] = iso.split('T')[1].split(':').map(Number); return h + m / 60; };

// { weather: 'clear' | 'rain' | 'snow', sun: { rise, set } } or null
export async function lookUp() {
  try {
    const kept = JSON.parse(sessionStorage.getItem('sky') ?? 'null');
    if (kept && Date.now() - kept.at < 30 * 60e3) return kept;
  } catch { /* private window */ }
  try {
    const get = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
    const where = await get('https://get.geojs.io/v1/ip/geo.json');
    // One decimal is about 7 miles: close enough for weather, and no more than it needs
    const lat = Number(where.latitude).toFixed(1), lon = Number(where.longitude).toFixed(1);
    if (lat === 'NaN' || lon === 'NaN') return null;
    const now = await get(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code&daily=sunrise,sunset&timezone=auto&forecast_days=1`);
    const found = { at: Date.now(), weather: kind(now.current.weather_code), sun: { rise: hours(now.daily.sunrise[0]), set: hours(now.daily.sunset[0]) } };
    try { sessionStorage.setItem('sky', JSON.stringify(found)); } catch { /* private window */ }
    return found;
  } catch { return null; }
}
