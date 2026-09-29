// Weather (Open-Meteo), place search and soil (ISRIC SoilGrids). All free, no keys.
const cache = new Map();
const TTL = 30 * 60 * 1000;
const UA = { 'User-Agent': 'Verdant-garden-app/1.0' };

async function getJSON(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { ...UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 12000) });
  if (!res.ok) throw new Error(`${new URL(url).host} returned ${res.status}`);
  return res.json();
}

export const WEATHER_CODES = {
  0: ['Clear sky', 'sun'], 1: ['Mostly clear', 'sun'], 2: ['Partly cloudy', 'cloud-sun'], 3: ['Overcast', 'cloud'],
  45: ['Fog', 'fog'], 48: ['Icy fog', 'fog'],
  51: ['Light drizzle', 'drizzle'], 53: ['Drizzle', 'drizzle'], 55: ['Heavy drizzle', 'drizzle'],
  56: ['Freezing drizzle', 'drizzle'], 57: ['Freezing drizzle', 'drizzle'],
  61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'],
  66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
  71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'],
  80: ['Rain showers', 'rain'], 81: ['Rain showers', 'rain'], 82: ['Violent showers', 'rain'],
  85: ['Snow showers', 'snow'], 86: ['Snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm, hail', 'storm'], 99: ['Thunderstorm, hail', 'storm'],
};
const describe = (code) => WEATHER_CODES[code] || ['Unknown', 'cloud'];

/** A local "2026-12-19T06:12" as a real moment in time. */
const moment = (local, offset = 0) => (local ? new Date(Date.parse(`${local}:00Z`) - offset * 1000).toISOString() : null);

export async function getForecast(lat, lon) {
  if (lat == null || lon == null) return null;
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: '7',
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,uv_index_max,wind_speed_10m_max,sunshine_duration,sunrise,sunset,et0_fao_evapotranspiration',
  });
  const raw = await getJSON(url);
  const c = raw.current;
  const data = {
    timezone: raw.timezone,
    current: {
      temp: c.temperature_2m, feelsLike: c.apparent_temperature, humidity: c.relative_humidity_2m,
      precipitation: c.precipitation, wind: c.wind_speed_10m, isDay: !!c.is_day,
      code: c.weather_code, text: describe(c.weather_code)[0], icon: describe(c.weather_code)[1],
    },
    daily: raw.daily.time.map((date, i) => ({
      date,
      sunrise: moment(raw.daily.sunrise?.[i], raw.utc_offset_seconds), sunset: moment(raw.daily.sunset?.[i], raw.utc_offset_seconds),
      code: raw.daily.weather_code[i],
      text: describe(raw.daily.weather_code[i])[0],
      icon: describe(raw.daily.weather_code[i])[1],
      max: raw.daily.temperature_2m_max[i],
      min: raw.daily.temperature_2m_min[i],
      rain: raw.daily.precipitation_sum[i],
      rainChance: raw.daily.precipitation_probability_max[i],
      uv: raw.daily.uv_index_max[i],
      wind: raw.daily.wind_speed_10m_max[i],
      sunHours: Math.round((raw.daily.sunshine_duration[i] || 0) / 360) / 10,
      evaporation: raw.daily.et0_fao_evapotranspiration[i],
    })),
    fetchedAt: new Date().toISOString(),
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}

