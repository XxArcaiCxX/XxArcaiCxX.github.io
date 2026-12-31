// Finds the local weather. js/scene.js tints the landscape with it, and
// js/weather-effects.js draws what falls from the sky.
const WEATHER_KINDS = ["clear", "rain", "thunder", "snow", "heat"];
const EXTREME_HEAT_C = 35;
const WEATHER_KEY = "weather";
const LOCATION_KEY = "weather-location";
const WEATHER_REFRESH_MS = 15 * 60 * 1000;
const WEATHER_EXPIRES_MS = 2 * 60 * 60 * 1000; // Offline for longer than this: clear sky.
const LOCATION_EXPIRES_MS = 24 * 60 * 60 * 1000;

// Open the page with ?weather=snow to preview, or use the debug menu. Null means live.
let previewWeather = readPreviewWeather();
let locationDenied = false;
let refreshingWeather = false;

function readPreviewWeather() {
  const kind = new URLSearchParams(location.search).get("weather");
  return WEATHER_KINDS.includes(kind) ? kind : null;
}

function readSaved(key, maxAge) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return saved && Date.now() - saved.savedAt < maxAge ? saved : null;
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify({ ...value, savedAt: Date.now() }));
  } catch {
    // Storage is blocked or full.
  }
}

// WMO weather codes, as listed on https://open-meteo.com/en/docs.
// Intensity runs from 0 to 1.
function describeWeather(code, temperature) {
  if (code >= 95) return { kind: "thunder", intensity: 1 };
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { kind: "snow", intensity: { 73: 0.65, 75: 1, 86: 1 }[code] ?? 0.35 };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    const heavy = [65, 67, 82].includes(code);
    const moderate = [55, 57, 63, 81].includes(code);
    return { kind: "rain", intensity: heavy ? 1 : moderate ? 0.65 : 0.35 };
  }
  if (temperature >= EXTREME_HEAT_C) return { kind: "heat", intensity: 1 };
  return { kind: "clear", intensity: 0 };
}

function currentWeather() {
  if (previewWeather) return { kind: previewWeather, intensity: 0.8 };
  return liveWeather ?? { kind: "clear", intensity: 0 };
}

function applyWeather() {
  document.documentElement.dataset.weather = currentWeather().kind;
  document.dispatchEvent(new Event("weatherchange"));
}

// Rounded to 0.1 degrees (about 10 km): enough for weather, and not a home address.
async function findLocation() {
  const saved = readSaved(LOCATION_KEY, LOCATION_EXPIRES_MS);
  if (saved) return saved;
  const { coords } = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      maximumAge: 60 * 60 * 1000,
      timeout: 60000,
    });
  });
  const place = { latitude: coords.latitude.toFixed(1), longitude: coords.longitude.toFixed(1) };
  save(LOCATION_KEY, place);
  return place;
}

async function refreshWeather() {
  if (previewWeather || locationDenied || refreshingWeather || document.hidden) return;
  if (readSaved(WEATHER_KEY, WEATHER_REFRESH_MS)) return;
  refreshingWeather = true;
  try {
    const { latitude, longitude } = await findLocation();
    const query = new URLSearchParams({ latitude, longitude, current: "temperature_2m,weather_code" });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
    if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
    const { current } = await response.json();
    liveWeather = describeWeather(current.weather_code, current.temperature_2m);
    save(WEATHER_KEY, liveWeather);
  } catch (error) {
    // Don't ask again on this page after a refusal. Anything else is retried.
    if (error?.code === 1) locationDenied = true;
    console.warn("No weather:", error?.message ?? error);
    liveWeather = readSaved(WEATHER_KEY, WEATHER_EXPIRES_MS);
  } finally {
    refreshingWeather = false;
  }
  applyWeather();
}

// The last known weather, so the first paint already has it.
let liveWeather = readSaved(WEATHER_KEY, WEATHER_EXPIRES_MS);
applyWeather();
window.addEventListener("load", refreshWeather);
setInterval(refreshWeather, 60000); // Only fetches once the saved weather is stale.
document.addEventListener("visibilitychange", refreshWeather);
