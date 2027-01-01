// Finds the local weather. js/scene.js tints the landscape with it, and
// js/weather-effects.js draws what falls from the sky.
const WEATHER_KINDS = ["clear", "cloudy", "fog", "windy", "rain", "thunder", "hail", "snow", "heat"];
const EXTREME_HEAT_C = 35;
const HIGH_WIND_KMH = 39; // Beaufort 6: large branches move.
const STORM_WIND_KMH = 75; // Beaufort 9: the effect is at its strongest.
const WEATHER_KEY = "weather";
const LOCATION_KEY = "weather-location";
const CITY_KEY = "weather-city"; // Picked by hand in js/city.js. Never expires.
const WEATHER_REFRESH_MS = 15 * 60 * 1000;
const WEATHER_EXPIRES_MS = 2 * 60 * 60 * 1000; // Offline for longer than this: clear sky.
const LOCATION_EXPIRES_MS = 24 * 60 * 60 * 1000;

// Open the page with ?weather=snow to preview, or use the debug menu. Null means live.
let previewWeather = readPreviewWeather();
let locationDenied = false;
let refreshingWeather = false;
let weatherRequest = 0; // Goes up when the city changes, so older answers are ignored.
let weatherProblem = null; // "no location", "no weather" or null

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
function describeSky(code, temperature) {
  // Thunderstorms with hail. Open-Meteo only reports these for Central Europe.
  if (code === 96 || code === 99) return { kind: "hail", intensity: code === 99 ? 1 : 0.5 };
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
  if (code === 45 || code === 48) return { kind: "fog", intensity: 1 };
  // Partly cloudy, then overcast.
  if (code === 2) return { kind: "cloudy", intensity: 0.4 };
  if (code === 3) return { kind: "cloudy", intensity: 1 };
  return { kind: "clear", intensity: 0 };
}

// 0 below high wind, then 0.5 to 1. Gusts count too, as they're about 1.5 times
// the average speed in a steady wind.
function windStrength(speed, gusts) {
  const wind = Math.max(speed ?? 0, (gusts ?? 0) / 1.5);
  if (wind < HIGH_WIND_KMH) return 0;
  return Math.min(1, 0.5 + 0.5 * (wind - HIGH_WIND_KMH) / (STORM_WIND_KMH - HIGH_WIND_KMH));
}

// Wind comes on top of any other weather. It's only its own kind under a clear sky.
function describeWeather(current) {
  const sky = describeSky(current.weather_code, current.temperature_2m);
  const wind = windStrength(current.wind_speed_10m, current.wind_gusts_10m);
  return { ...sky, kind: wind && sky.kind === "clear" ? "windy" : sky.kind, wind };
}

function currentWeather() {
  if (previewWeather) {
    return { kind: previewWeather, intensity: 0.8, wind: previewWeather === "windy" ? 0.8 : 0 };
  }
  return { kind: "clear", intensity: 0, wind: 0, ...liveWeather };
}

function applyWeather() {
  const { kind, intensity } = currentWeather();
  document.documentElement.dataset.weather = kind;
  document.documentElement.style.setProperty("--weather-intensity", intensity);
  document.dispatchEvent(new Event("weatherchange"));
}

// Null goes back to the browser's location.
function setCity(newCity) {
  try {
    if (newCity) save(CITY_KEY, newCity);
    else localStorage.removeItem(CITY_KEY);
    localStorage.removeItem(WEATHER_KEY);
    localStorage.removeItem(LOCATION_KEY);
  } catch {
    // Storage is blocked: the city only lasts until the page closes.
  }
  changeCity(newCity);
}

function changeCity(newCity) {
  city = newCity;
  liveWeather = readSaved(WEATHER_KEY, WEATHER_EXPIRES_MS);
  weatherProblem = null;
  locationDenied = false;
  refreshingWeather = false;
  weatherRequest++;
  applyWeather();
  refreshWeather();
}

// Rounded to 0.1 degrees (about 10 km): enough for weather, and not a home address.
async function findLocation() {
  if (city) return city;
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
  const request = weatherRequest;
  let problem = "no location";
  try {
    const { latitude, longitude } = await findLocation();
    if (request !== weatherRequest) return;
    problem = "no weather";
    const query = new URLSearchParams({
      latitude,
      longitude,
      current: "temperature_2m,weather_code,wind_speed_10m,wind_gusts_10m", // Wind is in km/h.
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
    if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
    const { current } = await response.json();
    if (request !== weatherRequest) return;
    problem = null;
    liveWeather = describeWeather(current);
    save(WEATHER_KEY, liveWeather);
  } catch (error) {
    if (request !== weatherRequest) return;
    // Don't ask again on this page after a refusal. Anything else is retried.
    if (error?.code === 1) locationDenied = true;
    console.warn("No weather:", error?.message ?? error);
    liveWeather = readSaved(WEATHER_KEY, WEATHER_EXPIRES_MS);
  } finally {
    if (request === weatherRequest) refreshingWeather = false;
  }
  weatherProblem = problem;
  applyWeather();
}

let city = readSaved(CITY_KEY, Infinity);
// The last known weather, so the first paint already has it.
let liveWeather = readSaved(WEATHER_KEY, WEATHER_EXPIRES_MS);
applyWeather();
window.addEventListener("load", refreshWeather);
setInterval(refreshWeather, 60000); // Only fetches once the saved weather is stale.
document.addEventListener("visibilitychange", refreshWeather);
// Another tab changed the city or fetched newer weather.
window.addEventListener("storage", ({ key, newValue }) => {
  if (key === CITY_KEY) changeCity(readSaved(CITY_KEY, Infinity));
  if (key === WEATHER_KEY && newValue) {
    liveWeather = readSaved(WEATHER_KEY, WEATHER_EXPIRES_MS);
    weatherProblem = null;
    applyWeather();
  }
});
