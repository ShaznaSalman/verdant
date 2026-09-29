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

export async function searchPlaces(q) {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name: q, count: '6', language: 'en', format: 'json' });
  const raw = await getJSON(url);
  return (raw.results || []).map((r) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude, lon: r.longitude, timezone: r.timezone,
  }));
}

export async function reversePlace(lat, lon) {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.search = new URLSearchParams({ lat, lon, format: 'jsonv2', zoom: '10' });
    const r = await getJSON(url, { timeout: 8000 });
    const a = r.address || {};
    return [a.city || a.town || a.village || a.suburb || a.county, a.state, a.country].filter(Boolean).join(', ') || null;
  } catch { return null; }
}

// USDA soil texture triangle (percentages of sand, silt, clay).
export function textureClass(sand, silt, clay) {
  if (silt + 1.5 * clay < 15) return 'Sand';
  if (silt + 1.5 * clay >= 15 && silt + 2 * clay < 30) return 'Loamy sand';
  if ((clay >= 7 && clay < 20 && sand > 52 && silt + 2 * clay >= 30) || (clay < 7 && silt < 50 && silt + 2 * clay >= 30)) return 'Sandy loam';
  if (clay >= 7 && clay < 27 && silt >= 28 && silt < 50 && sand <= 52) return 'Loam';
  if ((silt >= 50 && clay >= 12 && clay < 27) || (silt >= 50 && silt < 80 && clay < 12)) return 'Silt loam';
  if (silt >= 80 && clay < 12) return 'Silt';
  if (clay >= 20 && clay < 35 && silt < 28 && sand > 45) return 'Sandy clay loam';
  if (clay >= 27 && clay < 40 && sand > 20 && sand <= 45) return 'Clay loam';
  if (clay >= 27 && clay < 40 && sand <= 20) return 'Silty clay loam';
  if (clay >= 35 && sand > 45) return 'Sandy clay';
  if (clay >= 40 && silt >= 40) return 'Silty clay';
  return 'Clay';
}

const SOIL_SIMPLE = {
  'Sand': 'sandy', 'Loamy sand': 'sandy', 'Sandy loam': 'loam', 'Loam': 'loam', 'Silt loam': 'silt',
  'Silt': 'silt', 'Sandy clay loam': 'loam', 'Clay loam': 'clay', 'Silty clay loam': 'clay',
  'Sandy clay': 'clay', 'Silty clay': 'clay', 'Clay': 'clay',
};

export async function getSoil(lat, lon) {
  // Cities, coasts and water have no data, so also try points ~2-4 km away.
  const offsets = [[0, 0], [0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02], [0.04, 0.04]];
  for (const [dy, dx] of offsets) {
    const r = await soilAt(lat + dy, lon + dx).catch(() => null);
    if (r) return { ...r, nearby: dy !== 0 || dx !== 0 };
  }
  return null;
}

async function soilAt(lat, lon) {
  const url = new URL('https://rest.isric.org/soilgrids/v2.0/properties/query');
  const p = new URLSearchParams({ lon, lat, depth: '0-5cm', value: 'mean' });
  for (const prop of ['clay', 'sand', 'silt', 'phh2o', 'soc']) p.append('property', prop);
  url.search = p;
  const raw = await getJSON(url, { timeout: 20000 });
  const val = {};
  for (const layer of raw.properties.layers) {
    const v = layer.depths[0]?.values?.mean;
    val[layer.name] = v == null ? null : v / (layer.unit_measure?.d_factor || 1);
  }
  if (val.clay == null || val.sand == null) return null; // water, city centre or no data
  // After the d_factor, clay/sand/silt are in %, pH is pH and SOC is g/kg.
  const { clay, sand, silt } = val;
  const texture = textureClass(sand, silt, clay);
  return {
    texture, type: SOIL_SIMPLE[texture],
    clay: Math.round(clay), sand: Math.round(sand), silt: Math.round(silt),
    ph: val.phh2o != null ? Math.round(val.phh2o * 10) / 10 : null,
    organicCarbon: val.soc != null ? Math.round(val.soc) : null,
    source: 'ISRIC SoilGrids (estimate for the top 5 cm at this spot)',
  };
}

/**
 * Monthly climate normals for a place from the last 3 full years of Open-Meteo's historical weather:
 * [{ month: 1..12, tmax, tmin, mean, rain (mm per month) }]. Cached for 90 days in the settings table.
 */
export async function getClimate(lat, lon) {
  const { getSetting, setSetting } = await import('./db.js');
  const key = `climate:${lat.toFixed(1)}:${lon.toFixed(1)}`;
  const hit = getSetting(key);
  if (hit && Date.now() - hit.at < 90 * 86400000) return hit.months;
  const year = new Date().getUTCFullYear() - 1;
  const url = new URL('https://archive-api.open-meteo.com/v1/archive');
  url.search = new URLSearchParams({
    latitude: lat, longitude: lon, start_date: `${year - 2}-01-01`, end_date: `${year}-12-31`,
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum', timezone: 'auto',
  });
  const raw = await getJSON(url, { timeout: 30000 });
  const sums = Array.from({ length: 12 }, () => ({ tmax: 0, tmin: 0, rain: 0, n: 0 }));
  raw.daily.time.forEach((date, i) => {
    const m = Number(date.slice(5, 7)) - 1;
    const tx = raw.daily.temperature_2m_max[i], tn = raw.daily.temperature_2m_min[i];
    if (tx == null || tn == null) return;
    sums[m].tmax += tx; sums[m].tmin += tn; sums[m].rain += raw.daily.precipitation_sum[i] || 0; sums[m].n++;
  });
  const months = sums.map((s, i) => {
    const tmax = s.tmax / s.n, tmin = s.tmin / s.n;
    return { month: i + 1, tmax: Math.round(tmax * 10) / 10, tmin: Math.round(tmin * 10) / 10, mean: Math.round(((tmax + tmin) / 2) * 10) / 10, rain: Math.round(s.rain / 3) };
  });
  setSetting(key, { at: Date.now(), months });
  return months;
}
