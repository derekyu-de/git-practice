// 应用入口：状态管理、事件绑定、加载与降级流程。

import * as api from './api.js';
import * as ui from './ui.js';

const state = {
  place: null,
  data: null,
  stale: false,
  units: api.loadUnits(),
  requestSeq: 0,
  lastFetchedAt: 0,
  loadController: null,
  results: [],
  activeIndex: -1,
  searchSeq: 0,
  searchController: null,
  debounceTimer: null,
  bannerKind: null,
};

const input = document.getElementById('city-input');
const searchEl = document.querySelector('.search');
const locateBtn = document.getElementById('locate-btn');
const refreshBtn = document.getElementById('refresh-btn');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function makePlace({ name, region = '', country = '', lat, lon, isCurrent = false }) {
  return {
    name,
    region,
    country,
    lat: Number(Number(lat).toFixed(2)),
    lon: Number(Number(lon).toFixed(2)),
    isCurrent,
  };
}

function render() {
  if (!state.data || !state.place) return;
  ui.renderWeather({
    data: state.data,
    place: state.place,
    units: state.units,
    stale: state.stale,
  });
}

function showBanner(message, kind, variant = 'info') {
  state.bannerKind = kind;
  ui.showBanner(message, variant);
}

function clearBanner(kind) {
  if (kind && state.bannerKind !== kind) return;
  state.bannerKind = null;
  ui.hideBanner();
}

async function loadPlace(place, { quiet = false, force = false } = {}) {
  const seq = (state.requestSeq += 1);
  if (state.loadController) state.loadController.abort();
  const controller = new AbortController();
  state.loadController = controller;

  state.place = place;
  const cached = api.readCache(place.lat, place.lon);

  if (cached) {
    state.data = cached.data;
    state.stale = !cached.fresh;
    state.lastFetchedAt = cached.savedAt;
    render();
    ui.hideSkeleton();
    ui.hideError();
    ui.showContent();

    if (cached.fresh && !force) {
      clearBanner('stale');
      return true;
    }
  } else if (!quiet) {
    ui.showSkeleton();
    ui.hideContent();
    ui.hideError();
  }

  try {
    const data = await api.fetchForecast(place.lat, place.lon, controller.signal);
    if (seq !== state.requestSeq) return false;

    state.data = data;
    state.stale = false;
    state.lastFetchedAt = Date.now();
    api.writeCache(place.lat, place.lon, data);

    render();
    ui.hideSkeleton();
    ui.hideError();
    ui.showContent();
    if (state.bannerKind === 'stale' || state.bannerKind === 'network') {
      clearBanner(state.bannerKind);
    }
    return true;
  } catch (error) {
    if (controller.signal.aborted) return false;
    if (seq !== state.requestSeq) return false;

    if (cached) {
      state.stale = true;
      render();
      ui.hideSkeleton();
      ui.showContent();
      showBanner('暂时无法更新天气数据，正在显示上次缓存的结果。', 'stale', 'warning');
      return true;
    }

    ui.hideSkeleton();
    ui.showError(friendlyError(error), () => loadPlace(place));
    return false;
  }
}

async function placeFromPosition(position) {
  let name = '当前位置';
  let region = '';
  let country = '';

  try {
    const reverse = await api.reverseGeocode(position.lat, position.lon);
    if (reverse?.name) name = reverse.name;
    region = reverse?.region || '';
    country = reverse?.country || '';
  } catch {
    // 逆地理编码失败时保留“当前位置”
  }

  if (region === name) region = '';
  return makePlace({
    name,
    region,
    country,
    lat: position.lat,
    lon: position.lon,
    isCurrent: true,
  });
}

async function locate({ initial = false } = {}) {
  locateBtn.disabled = true;
  if (!initial) showBanner('正在获取你的位置…', 'locate', 'info');

  try {
    const position = await api.getPosition();
    const place = await placeFromPosition(position);
    clearBanner('locate');
    await loadPlace(place);
  } catch (error) {
    const denied = error && (error.code === 1 || error.code === 'unsupported');

    // 页面已有城市内容时保留当前城市，避免定位失败把用户切回默认城市
    if (ui.isContentVisible() && state.place) {
      showBanner(
        denied ? '无法获取定位，已保留当前城市。' : '定位超时，已保留当前城市。',
        'locate',
        'warning'
      );
      return;
    }

    const message = denied
      ? '无法获取定位，已显示默认城市。你可以在上方搜索其他城市。'
      : '定位超时，已显示默认城市。你可以搜索其他城市，或点击定位按钮重试。';

    const loaded = await loadPlace(makePlace(api.DEFAULT_CITY), { quiet: !initial });
    if (!loaded) {
      showBanner('无法获取定位，且天气数据加载失败。请检查网络后重试。', 'locate', 'error');
    } else {
      const cacheNote = state.bannerKind === 'stale' ? ' 当前显示的是缓存数据。' : '';
      showBanner(`${message}${cacheNote}`, 'locate', 'warning');
    }
  } finally {
    locateBtn.disabled = false;
  }
}

// ---- 城市搜索 ----

function resetSearch({ keepInput = true } = {}) {
  state.results = [];
  state.activeIndex = -1;
  state.searchSeq += 1;
  if (state.searchController) {
    state.searchController.abort();
    state.searchController = null;
  }
  clearTimeout(state.debounceTimer);
  ui.closeSearch();
  ui.setSearchStatus('');
  if (!keepInput) input.value = '';
}

function selectCity(result) {
  const place = makePlace(result);
  input.value = result.name;

  resetSearch();
  clearBanner('locate');
  api.saveLastCity(place);
  input.blur();
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  loadPlace(place);
}

function hoverOption(index) {
  state.activeIndex = index;
  ui.setActiveOption(index);
}

async function runSearch(query) {
  const seq = (state.searchSeq += 1);
  const controller = new AbortController();
  state.searchController = controller;

  try {
    const results = await api.searchCities(query, controller.signal);
    if (seq !== state.searchSeq || controller.signal.aborted) return;

    state.results = results;
    state.activeIndex = -1;
    ui.renderSearchResults(results, -1, {
      onSelect: selectCity,
      onHover: hoverOption,
    });
  } catch (error) {
    if (controller.signal.aborted || seq !== state.searchSeq) return;
    state.results = [];
    state.activeIndex = -1;
    ui.showSearchNotice(friendlySearchError(error));
  } finally {
    if (state.searchController === controller) state.searchController = null;
  }
}

function onSearchInput() {
  const query = input.value.trim();

  if (state.searchController) {
    state.searchController.abort();
    state.searchController = null;
  }
  clearTimeout(state.debounceTimer);

  if (!query) {
    state.results = [];
    state.activeIndex = -1;
    state.searchSeq += 1;
    ui.closeSearch();
    ui.setSearchStatus('');
    return;
  }

  ui.setSearchStatus('正在搜索…');
  state.debounceTimer = setTimeout(() => runSearch(query), 300);
}

function onSearchKeyDown(event) {
  if (event.isComposing) return;

  if (event.key === 'ArrowDown') {
    if (!state.results.length) return;
    event.preventDefault();
    state.activeIndex =
      state.activeIndex + 1 >= state.results.length ? 0 : state.activeIndex + 1;
    ui.setActiveOption(state.activeIndex);
  } else if (event.key === 'ArrowUp') {
    if (!state.results.length) return;
    event.preventDefault();
    state.activeIndex =
      state.activeIndex <= 0 ? state.results.length - 1 : state.activeIndex - 1;
    ui.setActiveOption(state.activeIndex);
  } else if (event.key === 'Enter') {
    if (!state.results.length) return;
    event.preventDefault();
    const result = state.results[state.activeIndex >= 0 ? state.activeIndex : 0];
    if (result) selectCity(result);
  } else if (event.key === 'Escape') {
    resetSearch();
  }
}

// ---- 单位 ----

function setUnits(units) {
  if (units !== 'c' && units !== 'f') return;
  state.units = units;
  api.saveUnits(units);
  ui.setUnitsUI(units);
  render();
}

function friendlyError(error) {
  if (error && error.code === 'timeout') return '请求超时，请检查网络后重试。';
  if (error && error.status === 429) return '请求过于频繁，请稍后再试。';
  if (error && error.status >= 500) return '天气服务暂时不可用，请稍后重试。';
  return '无法获取天气数据，请检查网络后重试。';
}

function friendlySearchError(error) {
  if (error && error.code === 'timeout') return '搜索超时，请检查网络后重试';
  if (error && error.status === 429) return '搜索过于频繁，请稍后再试';
  return '搜索失败，请稍后重试';
}

function bindEvents() {
  input.addEventListener('input', onSearchInput);
  input.addEventListener('keydown', onSearchKeyDown);

  document.addEventListener('pointerdown', (event) => {
    if (!searchEl.contains(event.target)) {
      resetSearch();
    }
  });

  locateBtn.addEventListener('click', () => locate());

  refreshBtn.addEventListener('click', async () => {
    if (!state.place) return;
    refreshBtn.disabled = true;
    try {
      await loadPlace(state.place, { force: true });
    } finally {
      refreshBtn.disabled = false;
    }
  });

  document.querySelectorAll('.unit-toggle button').forEach((button) => {
    button.addEventListener('click', () => setUnits(button.dataset.unit));
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !state.place) return;
    if (Date.now() - state.lastFetchedAt < api.CACHE_TTL) return;
    loadPlace(state.place, { quiet: true });
  });

  window.addEventListener('offline', () => {
    showBanner('网络已断开，正在显示缓存数据（如有）。', 'network', 'warning');
  });

  window.addEventListener('online', () => {
    if (state.bannerKind === 'network') clearBanner('network');
    if (state.place) loadPlace(state.place, { quiet: true });
  });
}

function init() {
  ui.initIcons();
  ui.setUnitsUI(state.units);
  bindEvents();

  const lastCity = api.loadLastCity();
  if (lastCity) {
    loadPlace(lastCity);
  } else {
    locate({ initial: true });
  }
}

init();
