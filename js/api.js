// 数据访问层：Open-Meteo 天气/地理编码 + BigDataCloud 逆地理编码。
// 所有请求均无需 API Key，浏览器直接调用。

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const REVERSE_GEOCODING_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const CACHE_PREFIX = 'weather:forecast:';
const LAST_CITY_KEY = 'weather:last-city';
const UNITS_KEY = 'weather:units';

export const CACHE_TTL = 10 * 60 * 1000; // 10 分钟
export const DEFAULT_CITY = {
  name: '北京',
  region: '北京市',
  country: '中国',
  lat: 39.9,
  lon: 116.41,
  isCurrent: false,
};

async function requestJSON(url, { signal, timeout = 8000 } = {}) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);

  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      const error = new Error(`请求失败（HTTP ${response.status}）`);
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error('请求超时');
      timeoutError.code = 'timeout';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', forwardAbort);
  }
}

export async function searchCities(query, signal) {
  const url = new URL(GEOCODING_URL);
  url.searchParams.set('name', query);
  url.searchParams.set('count', '8');
  url.searchParams.set('language', 'zh');
  url.searchParams.set('format', 'json');

  const data = await requestJSON(url, { signal, timeout: 6000 });
  return (data.results || []).map((item) => ({
    id: `${item.id ?? 'city'}-${item.latitude},${item.longitude}`,
    name: item.name,
    region: item.admin1 || '',
    country: item.country || '',
    lat: item.latitude,
    lon: item.longitude,
  }));
}

export async function fetchForecast(lat, lon, signal) {
  const url = new URL(FORECAST_URL);
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set(
    'current',
    [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'pressure_msl',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(',')
  );
  url.searchParams.set(
    'hourly',
    ['temperature_2m', 'precipitation_probability', 'weather_code', 'visibility', 'uv_index'].join(',')
  );
  url.searchParams.set(
    'daily',
    [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'precipitation_probability_max',
      'uv_index_max',
    ].join(',')
  );
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '7');
  url.searchParams.set('temperature_unit', 'celsius');
  url.searchParams.set('wind_speed_unit', 'kmh');
  url.searchParams.set('precipitation_unit', 'mm');

  return requestJSON(url, { signal, timeout: 8000 });
}

export async function reverseGeocode(lat, lon, signal) {
  const url = new URL(REVERSE_GEOCODING_URL);
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set('localityLanguage', 'zh');

  const data = await requestJSON(url, { signal, timeout: 5000 });
  const name = data.locality || data.city || data.principalSubdivision || '';
  const region = data.principalSubdivision || '';
  return {
    name,
    region: region && region !== name ? region : '',
    country: data.countryName || '',
  };
}

export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      const error = new Error('浏览器不支持定位');
      error.code = 'unsupported';
      reject(error);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        }),
      (error) => reject(error),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 }
    );
  });
}

function cacheKey(lat, lon) {
  return `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;
}

export function readCache(lat, lon) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + cacheKey(lat, lon));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.data || !parsed.savedAt) return null;
    return {
      data: parsed.data,
      savedAt: parsed.savedAt,
      fresh: Date.now() - parsed.savedAt < CACHE_TTL,
    };
  } catch {
    return null;
  }
}

export function writeCache(lat, lon, data) {
  try {
    localStorage.setItem(
      CACHE_PREFIX + cacheKey(lat, lon),
      JSON.stringify({ data, savedAt: Date.now() })
    );
    pruneCache();
  } catch {
    // 存储不可用或已满时忽略，页面仍能正常工作
  }
}

function pruneCache() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) keys.push(key);
    }
    if (keys.length <= 6) return;

    const entries = keys
      .map((key) => {
        try {
          const parsed = JSON.parse(localStorage.getItem(key));
          return { key, savedAt: parsed?.savedAt || 0 };
        } catch {
          return { key, savedAt: 0 };
        }
      })
      .sort((a, b) => a.savedAt - b.savedAt);

    entries.slice(0, entries.length - 5).forEach((entry) => localStorage.removeItem(entry.key));
  } catch {
    // 忽略清理失败
  }
}

export function saveLastCity(place) {
  try {
    localStorage.setItem(
      LAST_CITY_KEY,
      JSON.stringify({
        name: place.name,
        region: place.region || '',
        country: place.country || '',
        lat: Number(place.lat.toFixed(2)),
        lon: Number(place.lon.toFixed(2)),
        isCurrent: false,
      })
    );
  } catch {
    // 忽略
  }
}

export function loadLastCity() {
  try {
    const raw = localStorage.getItem(LAST_CITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.lat !== 'number' || typeof parsed.lon !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadUnits() {
  try {
    return localStorage.getItem(UNITS_KEY) === 'f' ? 'f' : 'c';
  } catch {
    return 'c';
  }
}

export function saveUnits(units) {
  try {
    localStorage.setItem(UNITS_KEY, units === 'f' ? 'f' : 'c');
  } catch {
    // 忽略
  }
}
