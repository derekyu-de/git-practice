// 渲染层：只负责把数据写进 DOM，不发起请求、不保存业务状态。
// 所有来自接口的文本均通过 textContent 写入，避免 XSS。

import { describeWeather, windDirection, uvLevel } from './weather-codes.js';
import { weatherIcon, uiIcon } from './icons.js';

const $ = (id) => document.getElementById(id);

const el = {
  main: $('main'),
  banner: $('banner'),
  skeleton: $('skeleton'),
  error: $('error'),
  errorMessage: $('error-message'),
  retryBtn: $('retry-btn'),
  content: $('content'),
  placeName: $('place-name'),
  placeSub: $('place-sub'),
  updatedAt: $('updated-at'),
  heroIcon: $('hero-icon'),
  tempNow: $('temp-now'),
  tempUnit: $('temp-unit'),
  weatherDesc: $('weather-desc'),
  feelsLike: $('feels-like'),
  todayRange: $('today-range'),
  precipProb: $('precip-prob'),
  humidity: $('m-humidity'),
  humiditySub: $('m-humidity-sub'),
  wind: $('m-wind'),
  windSub: $('m-wind-sub'),
  pressure: $('m-pressure'),
  pressureSub: $('m-pressure-sub'),
  visibility: $('m-visibility'),
  visibilitySub: $('m-visibility-sub'),
  uv: $('m-uv'),
  uvSub: $('m-uv-sub'),
  sun: $('m-sun'),
  sunSub: $('m-sun-sub'),
  hourlyList: $('hourly-list'),
  dailyList: $('daily-list'),
  tz: $('tz'),
  footerUpdated: $('footer-updated'),
  searchResults: $('search-results'),
  searchStatus: $('search-status'),
  cityInput: $('city-input'),
};

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function text(node, value) {
  node.textContent = value ?? '';
}

function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function splitISO(iso) {
  const [date = '1970-01-01', time = '00:00'] = String(iso).split('T');
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return { year, month, day, hour, minute };
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatDateTime(iso) {
  const { month, day, hour, minute } = splitISO(iso);
  return `${month}月${day}日 ${pad(hour)}:${pad(minute)}`;
}

function formatClock(iso) {
  const { hour, minute } = splitISO(iso);
  return `${pad(hour)}:${pad(minute)}`;
}

function dayLabel(iso, index) {
  if (index === 0) return '今天';
  if (index === 1) return '明天';
  const { year, month, day } = splitISO(iso);
  return `周${WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]}`;
}

function tempValue(celsius, units) {
  const value = num(celsius);
  if (value === null) return '--';
  const converted = units === 'f' ? (value * 9) / 5 + 32 : value;
  return String(Math.round(converted));
}

function formatVisibility(meters) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

function findNowIndex(data) {
  const times = data.hourly.time;
  const now = data.current.time;
  let index = 0;
  for (let i = 0; i < times.length; i += 1) {
    if (times[i] <= now) index = i;
    else break;
  }
  return index;
}

function buildDayMap(daily) {
  const map = new Map();
  daily.time.forEach((date, index) => {
    map.set(date, {
      sunrise: daily.sunrise?.[index]?.slice(11, 16),
      sunset: daily.sunset?.[index]?.slice(11, 16),
    });
  });
  return map;
}

function hourlyIsDay(iso, dayMap) {
  const time = iso.slice(11, 16);
  const sun = dayMap.get(iso.slice(0, 10));
  if (!sun || !sun.sunrise || !sun.sunset) return true;
  return time >= sun.sunrise && time < sun.sunset;
}

export function initIcons() {
  document.querySelectorAll('[data-icon]').forEach((node) => {
    node.innerHTML = uiIcon(node.dataset.icon);
  });
}

export function setTheme(theme) {
  document.body.dataset.theme = theme;
}

export function setUnitsUI(units) {
  document.querySelectorAll('.unit-toggle button').forEach((button) => {
    const active = button.dataset.unit === units;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

export function showSkeleton() {
  el.skeleton.hidden = false;
  el.main.setAttribute('aria-busy', 'true');
}

export function hideSkeleton() {
  el.skeleton.hidden = true;
  el.main.removeAttribute('aria-busy');
}

export function showContent() {
  el.content.hidden = false;
}

export function hideContent() {
  el.content.hidden = true;
}

export function isContentVisible() {
  return !el.content.hidden;
}

export function showError(message, onRetry) {
  text(el.errorMessage, message);
  el.retryBtn.onclick = onRetry;
  el.error.hidden = false;
}

export function hideError() {
  el.error.hidden = true;
  el.retryBtn.onclick = null;
}

export function showBanner(message, variant = 'info') {
  text(el.banner, message);
  el.banner.className = `banner banner--${variant}`;
  el.banner.hidden = false;
}

export function hideBanner() {
  el.banner.hidden = true;
}

export function renderWeather({ data, place, units, stale }) {
  const { current, hourly, daily } = data;
  const nowIndex = findNowIndex(data);
  const weather = describeWeather(current.weather_code, current.is_day);

  setTheme(weather.theme);

  text(el.placeName, place.name || '当前位置');
  const sub = [place.region, place.country].filter(Boolean).join(' · ');
  text(el.placeSub, sub || (place.isCurrent ? '当前位置' : ''));
  text(el.updatedAt, `更新于 ${formatDateTime(current.time)}${stale ? ' · 缓存' : ''}`);

  el.heroIcon.innerHTML = weatherIcon(weather.icon);
  el.heroIcon.setAttribute('role', 'img');
  el.heroIcon.setAttribute('aria-label', weather.label);

  text(el.tempNow, tempValue(current.temperature_2m, units));
  text(el.tempUnit, units === 'f' ? '°F' : '°C');
  text(el.weatherDesc, weather.label);
  text(el.feelsLike, `${tempValue(current.apparent_temperature, units)}°`);
  text(
    el.todayRange,
    `${tempValue(daily.temperature_2m_max?.[0], units)}° / ${tempValue(daily.temperature_2m_min?.[0], units)}°`
  );

  const chanceNow = num(hourly.precipitation_probability?.[nowIndex]);
  text(el.precipProb, chanceNow === null ? '—' : `${Math.round(chanceNow)}%`);

  renderMetrics({ current, hourly, daily, nowIndex });
  renderHourly({ hourly, daily, nowIndex, units });
  renderDaily({ daily, units });

  text(
    el.tz,
    data.timezone_abbreviation
      ? `${data.timezone}（${data.timezone_abbreviation}）`
      : data.timezone || '—'
  );
  text(el.footerUpdated, formatDateTime(current.time));
}

function renderMetrics({ current, hourly, daily, nowIndex }) {
  const humidity = num(current.relative_humidity_2m);
  text(el.humidity, humidity === null ? '—' : `${Math.round(humidity)}%`);
  const precipitation = num(current.precipitation);
  text(
    el.humiditySub,
    precipitation !== null && precipitation > 0
      ? `当前降水 ${precipitation.toFixed(1)} mm`
      : '相对湿度'
  );

  const windSpeed = num(current.wind_speed_10m);
  text(el.wind, windSpeed === null ? '—' : `${Math.round(windSpeed)} km/h`);
  const gust = num(current.wind_gusts_10m);
  text(
    el.windSub,
    [
      windDirection(current.wind_direction_10m),
      gust === null ? '' : `阵风 ${Math.round(gust)}`,
    ]
      .filter(Boolean)
      .join(' · ')
  );

  const pressure = num(current.pressure_msl);
  text(el.pressure, pressure === null ? '—' : `${Math.round(pressure)} hPa`);
  text(el.pressureSub, '海平面气压');

  const visibility = num(hourly.visibility?.[nowIndex]);
  text(el.visibility, visibility === null ? '—' : formatVisibility(visibility));
  text(el.visibilitySub, '水平能见度');

  const uv = num(hourly.uv_index?.[nowIndex]);
  text(el.uv, uv === null ? '—' : uv.toFixed(1));
  text(el.uvSub, uv === null ? '' : uvLevel(uv));

  const sunrise = daily.sunrise?.[0];
  const sunset = daily.sunset?.[0];
  text(el.sun, sunrise && sunset ? `${formatClock(sunrise)} / ${formatClock(sunset)}` : '—');
  text(el.sunSub, '日出 / 日落');
}

function renderHourly({ hourly, daily, nowIndex, units }) {
  const fragment = document.createDocumentFragment();
  const dayMap = buildDayMap(daily);
  const end = Math.min(nowIndex + 24, hourly.time.length);

  for (let i = nowIndex; i < end; i += 1) {
    const iso = hourly.time[i];
    const weather = describeWeather(
      hourly.weather_code[i],
      hourlyIsDay(iso, dayMap) ? 1 : 0
    );

    const item = document.createElement('li');
    item.className = 'hourly-item';

    const time = document.createElement('p');
    time.className = 'hourly-time';
    time.textContent = i === nowIndex ? '现在' : `${iso.slice(11, 13)}时`;

    const icon = document.createElement('span');
    icon.className = 'hourly-icon';
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', weather.label);
    icon.innerHTML = weatherIcon(weather.icon);

    const temp = document.createElement('p');
    temp.className = 'hourly-temp';
    temp.textContent = `${tempValue(hourly.temperature_2m[i], units)}°`;

    const rain = document.createElement('p');
    rain.className = 'hourly-rain';
    const chance = num(hourly.precipitation_probability?.[i]);
    if (chance !== null && chance > 0) rain.textContent = `${Math.round(chance)}%`;

    item.append(time, icon, temp, rain);
    fragment.append(item);
  }

  el.hourlyList.replaceChildren(fragment);
}

function renderDaily({ daily, units }) {
  const highs = (daily.temperature_2m_max || []).map(Number);
  const lows = (daily.temperature_2m_min || []).map(Number);
  const globalMin = Math.min(...lows);
  const globalMax = Math.max(...highs);
  const span = Math.max(globalMax - globalMin, 1);
  const fragment = document.createDocumentFragment();

  (daily.time || []).forEach((iso, index) => {
    const weather = describeWeather(daily.weather_code?.[index], 1);

    const item = document.createElement('li');
    item.className = 'daily-item';

    const day = document.createElement('div');
    day.className = 'daily-day';
    const dayName = document.createElement('span');
    dayName.textContent = dayLabel(iso, index);
    const date = document.createElement('span');
    date.className = 'daily-date';
    date.textContent = `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
    day.append(dayName, date);

    const icon = document.createElement('span');
    icon.className = 'daily-icon';
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', weather.label);
    icon.innerHTML = weatherIcon(weather.icon);

    const rain = document.createElement('span');
    rain.className = 'daily-rain';
    const drop = document.createElement('span');
    drop.className = 'daily-rain-icon';
    drop.innerHTML = uiIcon('drop');
    const chance = num(daily.precipitation_probability_max?.[index]);
    const chanceText = document.createElement('span');
    chanceText.textContent = chance === null ? '—' : `${Math.round(chance)}%`;
    rain.append(drop, chanceText);

    const range = document.createElement('div');
    range.className = 'daily-range';
    const low = document.createElement('span');
    low.className = 'range-low';
    low.textContent = `${tempValue(lows[index], units)}°`;
    const track = document.createElement('span');
    track.className = 'range-track';
    const fill = document.createElement('span');
    fill.className = 'range-fill';

    let left = ((lows[index] - globalMin) / span) * 100;
    let width = ((highs[index] - lows[index]) / span) * 100;
    width = Math.max(width, 8);
    left = Math.max(0, Math.min(left, 100 - width));
    fill.style.left = `${left}%`;
    fill.style.width = `${width}%`;
    track.append(fill);

    const high = document.createElement('span');
    high.className = 'range-high';
    high.textContent = `${tempValue(highs[index], units)}°`;
    range.append(low, track, high);

    item.append(day, icon, rain, range);
    fragment.append(item);
  });

  el.dailyList.replaceChildren(fragment);
}

// ---- 搜索下拉 ----

export function setSearchStatus(message) {
  text(el.searchStatus, message || '');
}

export function closeSearch() {
  el.searchResults.hidden = true;
  el.searchResults.replaceChildren();
  el.cityInput.setAttribute('aria-expanded', 'false');
  el.cityInput.removeAttribute('aria-activedescendant');
}

export function showSearchNotice(message) {
  const item = document.createElement('li');
  item.className = 'search-empty';
  item.setAttribute('role', 'presentation');
  item.textContent = message;

  el.searchResults.replaceChildren(item);
  el.searchResults.hidden = false;
  el.cityInput.setAttribute('aria-expanded', 'true');
  setSearchStatus(message);
}

export function renderSearchResults(results, activeIndex, { onSelect, onHover } = {}) {
  if (!results.length) {
    showSearchNotice('未找到匹配的城市，换个关键词试试');
    return;
  }

  const fragment = document.createDocumentFragment();

  results.forEach((result, index) => {
    const option = document.createElement('li');
    option.id = `search-option-${index}`;
    option.className = `search-option${index === activeIndex ? ' is-active' : ''}`;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(index === activeIndex));

    const name = document.createElement('span');
    name.className = 'search-option-name';
    name.textContent = result.name;

    const meta = document.createElement('span');
    meta.className = 'search-option-meta';
    meta.textContent = [result.region, result.country].filter(Boolean).join(' · ');

    option.append(name, meta);
    option.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      onSelect?.(result);
    });
    option.addEventListener('mouseenter', () => onHover?.(index));

    fragment.append(option);
  });

  el.searchResults.replaceChildren(fragment);
  el.searchResults.hidden = false;
  el.cityInput.setAttribute('aria-expanded', 'true');
  setSearchStatus(`找到 ${results.length} 个城市`);
}

export function setActiveOption(index) {
  const options = el.searchResults.querySelectorAll('.search-option');
  options.forEach((option, i) => {
    const active = i === index;
    option.classList.toggle('is-active', active);
    option.setAttribute('aria-selected', String(active));
  });

  if (index >= 0 && options[index]) {
    el.cityInput.setAttribute('aria-activedescendant', options[index].id);
    options[index].scrollIntoView({ block: 'nearest' });
  } else {
    el.cityInput.removeAttribute('aria-activedescendant');
  }
}
