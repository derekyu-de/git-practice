// WMO 天气代码 → 中文描述、图标与视觉主题的映射。
// 参考：https://open-meteo.com/en/docs（Weather variable documentation）

const CODES = {
  0: { label: '晴', iconDay: 'sun', iconNight: 'moon', themeDay: 'clear-day', themeNight: 'clear-night' },
  1: { label: '晴间多云', iconDay: 'partly-day', iconNight: 'partly-night', themeDay: 'clear-day', themeNight: 'clear-night' },
  2: { label: '多云', iconDay: 'partly-day', iconNight: 'partly-night', themeDay: 'cloudy', themeNight: 'cloudy' },
  3: { label: '阴', icon: 'cloud', theme: 'cloudy' },
  45: { label: '雾', icon: 'fog', theme: 'fog' },
  48: { label: '冻雾', icon: 'fog', theme: 'fog' },
  51: { label: '小毛毛雨', icon: 'drizzle', theme: 'rain' },
  53: { label: '毛毛雨', icon: 'drizzle', theme: 'rain' },
  55: { label: '大毛毛雨', icon: 'rain', theme: 'rain' },
  56: { label: '冻毛毛雨', icon: 'drizzle', theme: 'rain' },
  57: { label: '强冻毛毛雨', icon: 'rain', theme: 'rain' },
  61: { label: '小雨', icon: 'rain', theme: 'rain' },
  63: { label: '中雨', icon: 'rain', theme: 'rain' },
  65: { label: '大雨', icon: 'rain', theme: 'rain' },
  66: { label: '冻雨', icon: 'rain', theme: 'rain' },
  67: { label: '强冻雨', icon: 'rain', theme: 'rain' },
  71: { label: '小雪', icon: 'snow', theme: 'snow' },
  73: { label: '中雪', icon: 'snow', theme: 'snow' },
  75: { label: '大雪', icon: 'snow', theme: 'snow' },
  77: { label: '米雪', icon: 'snow', theme: 'snow' },
  80: { label: '小阵雨', icon: 'rain', theme: 'rain' },
  81: { label: '阵雨', icon: 'rain', theme: 'rain' },
  82: { label: '强阵雨', icon: 'rain', theme: 'rain' },
  85: { label: '小阵雪', icon: 'snow', theme: 'snow' },
  86: { label: '强阵雪', icon: 'snow', theme: 'snow' },
  95: { label: '雷阵雨', icon: 'thunder', theme: 'thunder' },
  96: { label: '雷阵雨伴冰雹', icon: 'thunder', theme: 'thunder' },
  99: { label: '强雷暴伴冰雹', icon: 'thunder', theme: 'thunder' },
};

export function describeWeather(code, isDay = 1) {
  const entry = CODES[code];
  if (!entry) {
    return { label: '未知', icon: 'cloud', theme: 'cloudy' };
  }
  const day = Boolean(Number(isDay));
  return {
    label: entry.label,
    icon: day ? entry.iconDay || entry.icon || 'cloud' : entry.iconNight || entry.icon || 'cloud',
    theme: day
      ? entry.themeDay || entry.theme || 'cloudy'
      : entry.themeNight || entry.theme || entry.themeDay || 'cloudy',
  };
}

const WIND_DIRECTIONS = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];

export function windDirection(degrees) {
  const value = Number(degrees);
  if (!Number.isFinite(value)) return '';
  const index = Math.round((((value % 360) + 360) % 360) / 45) % 8;
  return WIND_DIRECTIONS[index];
}

export function uvLevel(uv) {
  const value = Number(uv);
  if (!Number.isFinite(value)) return '';
  if (value < 3) return '低';
  if (value < 6) return '中等';
  if (value < 8) return '高';
  if (value < 11) return '很高';
  return '极高';
}
