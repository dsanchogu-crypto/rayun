'use strict';

const STORAGE_KEY = 'clima.locations.v1';
const SETTINGS_KEY = 'clima.settings.v1';
const CACHE_KEY_PREFIX = 'clima.cache.';

const state = {
  locations: [],
  activeIndex: 0,
  settings: { tempUnit: 'celsius', windUnit: 'kmh', precipUnit: 'mm', theme: 'auto' },
  data: null,
  currentView: 'hourly',
};

// ---------- persistence ----------

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) Object.assign(state.settings, JSON.parse(raw));
  } catch (e) { /* ignore corrupt storage */ }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}

function loadLocations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state.locations = JSON.parse(raw);
  } catch (e) { state.locations = []; }
}

function saveLocations() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.locations));
}

function cacheWeather(loc, data) {
  try {
    localStorage.setItem(CACHE_KEY_PREFIX + loc.id, JSON.stringify({ data, ts: Date.now() }));
  } catch (e) { /* storage full — non-fatal */ }
}

function readCachedWeather(loc) {
  try {
    const raw = localStorage.getItem(CACHE_KEY_PREFIX + loc.id);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

// ---------- API ----------

async function geocode(query) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=es&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('geocode failed');
  const json = await res.json();
  return json.results || [];
}

async function fetchWeather(loc) {
  const params = new URLSearchParams({
    latitude: loc.lat,
    longitude: loc.lon,
    timezone: 'auto',
    forecast_days: 16,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure',
    hourly: 'temperature_2m,precipitation_probability,weather_code,wind_speed_10m,uv_index',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset,wind_speed_10m_max',
    temperature_unit: state.settings.tempUnit,
    wind_speed_unit: state.settings.windUnit,
    precipitation_unit: state.settings.precipUnit,
  });
  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('weather fetch failed');
  return res.json();
}

async function fetchAirQuality(loc) {
  const params = new URLSearchParams({
    latitude: loc.lat,
    longitude: loc.lon,
    timezone: 'auto',
    current: 'us_aqi',
  });
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = await res.json();
    return json.current ? json.current.us_aqi : null;
  } catch (e) {
    return null;
  }
}

function reverseLabel(lat, lon) {
  return `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
}

async function locateGPS() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('no geolocation'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

// ---------- rendering ----------

const el = (id) => document.getElementById(id);

function unitSuffix() {
  return state.settings.tempUnit === 'fahrenheit' ? '°F' : '°C';
}
function windSuffix() {
  return { kmh: 'km/h', ms: 'm/s', mph: 'mph' }[state.settings.windUnit];
}
function precipSuffix() {
  return state.settings.precipUnit === 'inch' ? 'in' : 'mm';
}

function applyTheme() {
  const t = state.settings.theme;
  let nightmode = false;
  if (t === 'dark') nightmode = true;
  else if (t === 'light') nightmode = false;
  else {
    const d = state.data;
    nightmode = d ? d.current.is_day === 0 : false;
  }
  document.body.dataset.nightmode = nightmode ? '1' : '0';
}

function renderLocationHeader(loc) {
  el('loc-name').textContent = loc.name;
}

function renderUpdated(ts) {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const txt = `Actualizado ${hh}:${mm}`;
  el('loc-updated').textContent = txt;
  el('footer-updated').textContent = txt;
}

function renderDots() {
  const wrap = el('loc-dots');
  if (state.locations.length <= 1) { wrap.classList.add('hidden'); wrap.innerHTML = ''; return; }
  wrap.classList.remove('hidden');
  wrap.innerHTML = '';
  state.locations.forEach((loc, i) => {
    const b = document.createElement('button');
    if (i === state.activeIndex) b.classList.add('active');
    b.addEventListener('click', () => switchLocation(i));
    wrap.appendChild(b);
  });
}

function renderNow(data) {
  const c = data.current;
  const meta = weatherMeta(c.weather_code);
  document.body.dataset.group = meta.group;
  el('now-icon').textContent = meta.icon;
  el('now-temp').textContent = `${Math.round(c.temperature_2m)}${unitSuffix()}`;
  el('now-label').textContent = meta.label;

  const today = data.daily;
  const max = Math.round(today.temperature_2m_max[0]);
  const min = Math.round(today.temperature_2m_min[0]);
  el('now-sub').textContent = `Sensación ${Math.round(c.apparent_temperature)}${unitSuffix()} · Máx ${max}° Mín ${min}°`;

  const chips = el('now-chips');
  chips.innerHTML = '';
  const uv = uvLabel(today.uv_index_max[0]);
  const chipData = [
    { icon: '💧', text: `${c.relative_humidity_2m}%` },
    { icon: '🌬️', text: `${Math.round(c.wind_speed_10m)} ${windSuffix()} ${windDir(c.wind_direction_10m)}` },
    { icon: '🔆', text: `UV ${Math.round(today.uv_index_max[0] ?? 0)} · ${uv.text}` },
    { icon: '🌧️', text: `${today.precipitation_probability_max[0] ?? 0}% lluvia` },
  ];
  chipData.forEach((c2) => {
    const d = document.createElement('div');
    d.className = 'chip';
    d.innerHTML = `<span>${c2.icon}</span><span>${c2.text}</span>`;
    chips.appendChild(d);
  });
}

function renderRainBanner(data) {
  const banner = el('rain-banner');
  const times = data.hourly.time;
  const probs = data.hourly.precipitation_probability;
  const now = new Date();
  let startIdx = times.findIndex((t) => new Date(t) >= now);
  if (startIdx < 0) startIdx = 0;
  const next6 = probs.slice(startIdx, startIdx + 6);
  const maxProb = Math.max(0, ...next6);
  if (maxProb >= 40) {
    banner.textContent = `☔ Probabilidad de lluvia de hasta ${maxProb}% en las próximas horas`;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

function renderHourly(data) {
  const scroll = el('hourly-scroll');
  scroll.innerHTML = '';
  const times = data.hourly.time;
  const temps = data.hourly.temperature_2m;
  const codes = data.hourly.weather_code;
  const probs = data.hourly.precipitation_probability;
  const now = new Date();
  let startIdx = times.findIndex((t) => new Date(t) >= now);
  if (startIdx < 0) startIdx = 0;

  for (let i = startIdx; i < Math.min(startIdx + 48, times.length); i++) {
    const d = new Date(times[i]);
    const item = document.createElement('div');
    item.className = 'hour-item' + (i === startIdx ? ' now-hour' : '');
    const label = i === startIdx ? 'Ahora' : `${d.getHours()}h`;
    const meta = weatherMeta(codes[i]);
    item.innerHTML = `
      <span>${label}</span>
      <span class="hi">${meta.icon}</span>
      <span class="ht">${Math.round(temps[i])}°</span>
      <span class="hp">${probs[i] ?? 0}%</span>
    `;
    scroll.appendChild(item);
  }

  const chart = el('precip-chart');
  chart.innerHTML = '';
  for (let i = startIdx; i < Math.min(startIdx + 24, times.length); i += 1) {
    const d = new Date(times[i]);
    const p = probs[i] ?? 0;
    const bar = document.createElement('div');
    bar.className = 'precip-bar';
    bar.style.height = Math.max(2, p) + '%';
    if (i === startIdx || d.getHours() % 6 === 0) {
      const label = i === startIdx ? 'Ahora' : `${d.getHours()}h`;
      bar.innerHTML = `<span>${p}%</span>`;
      bar.title = label;
    }
    chart.appendChild(bar);
  }
}

function renderDayList(containerId, data, dayCount) {
  const container = el(containerId);
  container.innerHTML = '';
  const days = data.daily;
  const allMax = Math.max(...days.temperature_2m_max.slice(0, dayCount));
  const allMin = Math.min(...days.temperature_2m_min.slice(0, dayCount));
  const span = Math.max(1, allMax - allMin);

  for (let i = 0; i < Math.min(dayCount, days.time.length); i++) {
    const d = new Date(days.time[i] + 'T00:00:00');
    const dayName = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : DIAS_SEMANA[d.getDay()];
    const meta = weatherMeta(days.weather_code[i]);
    const max = Math.round(days.temperature_2m_max[i]);
    const min = Math.round(days.temperature_2m_min[i]);
    const left = ((min - allMin) / span) * 100;
    const width = Math.max(6, ((max - min) / span) * 100);
    const row = document.createElement('div');
    row.className = 'day-row';
    row.innerHTML = `
      <span class="day-name">${dayName}</span>
      <span class="day-icon">${meta.icon}</span>
      <span class="day-precip">${days.precipitation_probability_max[i] ?? 0}%</span>
      <span class="day-range">
        <span class="day-min">${min}°</span>
        <span class="day-bar-track"><span class="day-bar-fill" style="left:${left}%;width:${width}%"></span></span>
        <span class="day-max">${max}°</span>
      </span>
    `;
    container.appendChild(row);
  }
}

function renderDetails(data, aqi) {
  const grid = el('detail-grid');
  const today = data.daily;
  const c = data.current;
  const sunrise = new Date(today.sunrise[0]);
  const sunset = new Date(today.sunset[0]);
  const fmt = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const aq = aqiLabel(aqi);

  const cards = [
    { label: 'Amanecer', value: fmt(sunrise), sub: `Atardecer ${fmt(sunset)}` },
    { label: 'Índice UV', value: Math.round(today.uv_index_max[0] ?? 0), sub: uvLabel(today.uv_index_max[0]).text },
    { label: 'Presión', value: `${Math.round(c.surface_pressure)} hPa`, sub: '' },
    { label: 'Calidad del aire', value: aqi != null ? aqi : '—', sub: aq.text },
    { label: 'Viento máx. hoy', value: `${Math.round(today.wind_speed_10m_max[0])} ${windSuffix()}`, sub: '' },
    { label: 'Precipitación', value: `${today.precipitation_probability_max[0] ?? 0}%`, sub: `probabilidad hoy` },
  ];
  grid.innerHTML = '';
  cards.forEach((c2) => {
    const d = document.createElement('div');
    d.className = 'detail-card';
    d.innerHTML = `<div class="dc-label">${c2.label}</div><div class="dc-value">${c2.value}</div><div class="dc-sub">${c2.sub}</div>`;
    grid.appendChild(d);
  });
}

function renderAll(data, aqi) {
  state.data = data;
  applyTheme();
  renderNow(data);
  renderRainBanner(data);
  renderHourly(data);
  renderDayList('day-list-weekly', data, 7);
  renderDayList('day-list-fortnight', data, 16);
  renderDetails(data, aqi);
  renderUpdated(Date.now());
}

// ---------- view switching ----------

function setView(view) {
  state.currentView = view;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === view));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
}

// ---------- location flow ----------

async function loadActiveLocation({ silent = false } = {}) {
  const loc = state.locations[state.activeIndex];
  if (!loc) return;
  renderLocationHeader(loc);
  renderDots();

  const cached = readCachedWeather(loc);
  if (cached) {
    renderAll(cached.data.weather, cached.data.aqi);
    renderUpdated(cached.ts);
  } else if (!silent) {
    el('now-label').textContent = 'Cargando…';
  }

  try {
    const [weather, aqi] = await Promise.all([fetchWeather(loc), fetchAirQuality(loc)]);
    cacheWeather(loc, { weather, aqi });
    renderAll(weather, aqi);
    el('offline-banner').classList.add('hidden');
  } catch (e) {
    if (!cached) {
      el('now-label').textContent = 'Sin conexión';
    }
    el('offline-banner').classList.remove('hidden');
  }
}

function switchLocation(i) {
  state.activeIndex = i;
  saveLocations();
  loadActiveLocation();
  closeOverlays();
}

function addLocation(loc, { activate = true } = {}) {
  const exists = state.locations.find((l) => l.id === loc.id);
  if (!exists) {
    state.locations.push(loc);
    saveLocations();
  }
  if (activate) {
    state.activeIndex = state.locations.findIndex((l) => l.id === loc.id);
    saveLocations();
    loadActiveLocation();
  }
  renderSavedList();
}

function removeLocation(id) {
  const idx = state.locations.findIndex((l) => l.id === id);
  if (idx < 0) return;
  state.locations.splice(idx, 1);
  if (state.activeIndex >= state.locations.length) state.activeIndex = Math.max(0, state.locations.length - 1);
  saveLocations();
  renderSavedList();
  if (state.locations.length) loadActiveLocation();
  else { el('loc-name').textContent = 'Sin ubicaciones'; }
}

// ---------- search overlay ----------

function openSearch() {
  el('search-overlay').classList.remove('hidden');
  el('search-input').value = '';
  el('search-results').innerHTML = '';
  renderSavedList();
  setTimeout(() => el('search-input').focus(), 50);
}

function renderSavedList() {
  const wrap = el('saved-list');
  wrap.innerHTML = '';
  state.locations.forEach((loc) => {
    const row = document.createElement('div');
    row.className = 'saved-item';
    row.innerHTML = `
      <button class="go-btn">
        <div>${loc.name}</div>
        <div class="saved-sub">${loc.admin1 ? loc.admin1 + ', ' : ''}${loc.country || ''}</div>
      </button>
      <button class="remove-btn">✕</button>
    `;
    row.querySelector('.go-btn').addEventListener('click', () => switchLocation(state.locations.findIndex((l) => l.id === loc.id)));
    row.querySelector('.remove-btn').addEventListener('click', (ev) => { ev.stopPropagation(); removeLocation(loc.id); });
    wrap.appendChild(row);
  });
}

let searchDebounce = null;
function onSearchInput(e) {
  clearTimeout(searchDebounce);
  const q = e.target.value.trim();
  if (q.length < 2) { el('search-results').innerHTML = ''; return; }
  searchDebounce = setTimeout(async () => {
    try {
      const results = await geocode(q);
      const wrap = el('search-results');
      wrap.innerHTML = '';
      results.forEach((r) => {
        const row = document.createElement('div');
        row.className = 'result-item';
        row.innerHTML = `<button><div>${r.name}</div><div class="result-sub">${[r.admin1, r.country].filter(Boolean).join(', ')}</div></button>`;
        row.querySelector('button').addEventListener('click', () => {
          addLocation({ id: `${r.id}`, name: r.name, admin1: r.admin1, country: r.country, lat: r.latitude, lon: r.longitude });
          closeOverlays();
        });
        wrap.appendChild(row);
      });
    } catch (e2) {
      el('search-results').innerHTML = '<div class="result-item">Error de búsqueda</div>';
    }
  }, 350);
}

async function useGPS() {
  const btn = el('btn-use-gps');
  const original = btn.textContent;
  btn.textContent = 'Ubicando…';
  try {
    const { lat, lon } = await locateGPS();
    addLocation({ id: `gps-${lat.toFixed(3)}-${lon.toFixed(3)}`, name: 'Mi ubicación', admin1: '', country: reverseLabel(lat, lon), lat, lon });
    closeOverlays();
  } catch (e) {
    btn.textContent = 'No se pudo obtener la ubicación';
    setTimeout(() => { btn.textContent = original; }, 2500);
  }
}

// ---------- settings overlay ----------

function openSettings() { el('settings-overlay').classList.remove('hidden'); }

function initSettingsUI() {
  document.querySelectorAll('.segmented').forEach((seg) => {
    const key = seg.dataset.setting;
    seg.querySelectorAll('button').forEach((b) => {
      if (b.dataset.value === state.settings[key]) b.classList.add('active'); else b.classList.remove('active');
      b.addEventListener('click', () => {
        state.settings[key] = b.dataset.value;
        seg.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        saveSettings();
        applyTheme();
        if (key !== 'theme') loadActiveLocation({ silent: true });
      });
    });
  });
}

function closeOverlays() {
  el('search-overlay').classList.add('hidden');
  el('settings-overlay').classList.add('hidden');
}

// ---------- install prompt ----------

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  el('btn-add-home').classList.remove('hidden');
});
el('btn-add-home')?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  el('btn-add-home').classList.add('hidden');
});

// ---------- wire up ----------

function init() {
  loadSettings();
  loadLocations();
  initSettingsUI();

  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => setView(t.dataset.view)));
  el('btn-menu').addEventListener('click', openSearch);
  el('btn-location-name').addEventListener('click', openSearch);
  el('btn-close-search').addEventListener('click', closeOverlays);
  el('btn-settings').addEventListener('click', openSettings);
  el('btn-close-settings').addEventListener('click', closeOverlays);
  el('search-input').addEventListener('input', onSearchInput);
  el('btn-use-gps').addEventListener('click', useGPS);
  ['search-overlay', 'settings-overlay'].forEach((id) => {
    el(id).addEventListener('click', (e) => { if (e.target.id === id) closeOverlays(); });
  });

  window.addEventListener('online', () => loadActiveLocation({ silent: true }));
  window.addEventListener('offline', () => el('offline-banner').classList.remove('hidden'));

  if (state.locations.length) {
    loadActiveLocation();
  } else {
    locateGPS()
      .then(({ lat, lon }) => addLocation({ id: `gps-${lat.toFixed(3)}-${lon.toFixed(3)}`, name: 'Mi ubicación', admin1: '', country: reverseLabel(lat, lon), lat, lon }))
      .catch(() => {
        addLocation({ id: 'default-vina', name: 'Viña del Mar', admin1: 'Valparaíso', country: 'Chile', lat: -33.0245, lon: -71.5518 });
      });
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  setInterval(() => { if (navigator.onLine) loadActiveLocation({ silent: true }); }, 15 * 60 * 1000);
}

document.addEventListener('DOMContentLoaded', init);
