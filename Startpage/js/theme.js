// Day look between these local hours, night look for the rest.
const DAY_STARTS = 7;
const NIGHT_STARTS = 19;
const OVERRIDE_KEY = "theme-override";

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
  try {
    const saved = JSON.parse(localStorage.getItem(OVERRIDE_KEY));
    return saved && saved.until > now.getTime() ? saved.theme : null;
  } catch {
    return null;
  }
}

function applyTheme() {
  const now = new Date();
  const theme = readOverride(now) || scheduledTheme(now);
  if (document.documentElement.dataset.theme === theme) return;
  document.documentElement.dataset.theme = theme;
  document.dispatchEvent(new Event("themechange"));
}

function toggleTheme() {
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
