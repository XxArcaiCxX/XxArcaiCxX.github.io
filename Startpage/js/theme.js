// Day mode between these local hours, night mode for the rest.
const DAY_STARTS = 6;
const NIGHT_STARTS = 18;
const OVERRIDE_KEY = "theme-override";

// Open the page with ?time=17:30 to preview another time of day, or press F2
// for the debug menu (js/debug.js). Minutes since midnight; null means live.
let previewMinutes = readPreviewTime();

function readPreviewTime() {
  const match = /^(\d{1,2}):(\d{2})$/.exec(new URLSearchParams(location.search).get("time"));
  return match ? (match[1] * 60 + Number(match[2])) % 1440 : null;
}

function currentTime() {
  const now = new Date();
  if (previewMinutes !== null) now.setHours(0, previewMinutes, 0, 0);
  return now;
}

function scheduledTheme(now) {
  const hour = now.getHours();
  return hour >= DAY_STARTS && hour < NIGHT_STARTS ? "day" : "night";
}

function nextSwitch(now) {
  const next = new Date(now);
  if (scheduledTheme(now) === "day") {
    next.setHours(NIGHT_STARTS, 0, 0, 0);
  } else {
    if (now.getHours() >= NIGHT_STARTS) next.setDate(next.getDate() + 1);
    next.setHours(DAY_STARTS, 0, 0, 0);
  }
  return next.getTime();
}

// A manual choice only lasts until the next scheduled switch.
function readOverride(now) {
  if (previewMinutes !== null) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(OVERRIDE_KEY));
    return saved && saved.until > now.getTime() ? saved.theme : null;
  } catch {
    return null;
  }
}

function applyTheme() {
  const now = currentTime();
  const theme = readOverride(now) || scheduledTheme(now);
  if (document.documentElement.dataset.theme === theme) return;
  document.documentElement.dataset.theme = theme;
  document.dispatchEvent(new Event("themechange"));
}

function toggleTheme() {
  previewMinutes = null;
  const theme = document.documentElement.dataset.theme === "day" ? "night" : "day";
  const until = nextSwitch(new Date());
  localStorage.setItem(OVERRIDE_KEY, JSON.stringify({ theme, until }));
  applyTheme();
}

applyTheme();
setInterval(applyTheme, 30000);
document.addEventListener("visibilitychange", applyTheme);
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
});
