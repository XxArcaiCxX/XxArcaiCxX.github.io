// Hidden debug menu: F2 opens and closes it.
const PLAY_MINUTES_PER_SECOND = 3;
const FADE_MS = 3000; // Matches the day/night transition in css/scene.css.

const debugMenu = document.createElement("div");
debugMenu.id = "debug-menu";
debugMenu.hidden = true;
debugMenu.innerHTML = `
  <div class="debug-row">
    <output></output>
    <input type="range" min="0" max="1439" step="1" aria-label="Time of day">
    <button type="button" data-action="play">Play</button>
    <button type="button" data-action="live">Live</button>
  </div>
  <div class="debug-row debug-jumps"></div>
  <div class="debug-row debug-weather"></div>
  <p></p>`;
document.body.append(debugMenu);

const debugSlider = debugMenu.querySelector("input");
const playButton = debugMenu.querySelector("[data-action=play]");
let playing = false;

function formatTime(minutes) {
  const pad = (value) => String(Math.floor(value)).padStart(2, "0");
  return `${pad(minutes / 60)}:${pad(minutes % 60)}`;
}

// Names the entries in js/scene.js that produce the colours on screen.
function describePalette(minutes) {
  if (document.documentElement.dataset.theme === "night") return "Colours: NIGHT_PALETTE";
  const hours = DAY_PALETTES.map((palette) => palette.hour);
  const hour = minutes / 60;
  if (hour < DAY_STARTS || hour >= NIGHT_STARTS) return "Colours: day, switched on by hand";
  if (hours.includes(hour)) return `Colours: hour ${hour}`;
  const next = hours.findIndex((value) => value > hour);
  const [from, to] = [hours[next - 1], hours[next]];
  const amount = Math.round(((hour - from) / (to - from)) * 100);
  return `Colours: hour ${from} (${100 - amount}%) + hour ${to} (${amount}%)`;
}

function refreshMenu() {
  if (debugMenu.hidden) return;
  const now = currentTime();
  const minutes = now.getHours() * 60 + now.getMinutes();
  debugSlider.value = minutes;
  debugMenu.querySelector("output").textContent =
    formatTime(minutes) + (previewMinutes === null ? " live" : "");
  const { kind, wind } = currentWeather();
  debugMenu.querySelector("p").textContent =
    `${describePalette(minutes)}. Weather: ${kind}${wind && kind !== "windy" ? " and windy" : ""}${previewWeather ? "" : " live"}`;
}

// Keeps the time and weather in the address, so they survive a reload.
function saveToAddress() {
  const url = new URL(location.href);
  url.searchParams.delete("time");
  if (previewMinutes !== null) url.searchParams.set("time", formatTime(previewMinutes));
  url.searchParams.delete("weather");
  if (previewWeather) url.searchParams.set("weather", previewWeather);
  history.replaceState(null, "", url.href.replace("%3A", ":"));
}

// Colours change instantly here, except when "fade" asks for the real transition.
function showTime(minutes, { fade = false } = {}) {
  document.documentElement.classList.toggle("loaded", fade);
  previewMinutes = minutes;
  applyTheme();
  updateScene();
  refreshMenu();
}

function stopPlaying() {
  playing = false;
  playButton.textContent = "Play";
}

function startPlaying() {
  playing = true;
  playButton.textContent = "Pause";
  let minutes = Number(debugSlider.value);
  let last = performance.now();
  let holdUntil = 0;

  requestAnimationFrame(function step(time) {
    if (!playing) return;
    // Wait at sunrise and sunset while the day/night fade runs.
    if (time >= holdUntil) {
      minutes = (minutes + (Math.max(0, time - last) / 1000) * PLAY_MINUTES_PER_SECOND) % 1440;
      const preview = new Date();
      preview.setHours(0, Math.floor(minutes), 0, 0);
      const switching = scheduledTheme(preview) !== document.documentElement.dataset.theme;
      showTime(Math.floor(minutes), { fade: switching });
      if (switching) holdUntil = time + FADE_MS;
    }
    last = time;
    requestAnimationFrame(step);
  });
}

function jumpTo(minutes) {
  stopPlaying();
  showTime(minutes);
  saveToAddress();
}

const jumpTimes = [...DAY_PALETTES.map((palette) => palette.hour * 60), 23 * 60];
// The last day palette is only reached at the switch itself, so stop a minute short.
for (const minutes of jumpTimes.map((time) => (time === NIGHT_STARTS * 60 ? time - 1 : time))) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = formatTime(minutes);
  button.addEventListener("click", () => jumpTo(minutes));
  debugMenu.querySelector(".debug-jumps").append(button);
}

for (const kind of [...WEATHER_KINDS, null]) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = kind ?? "live weather";
  button.addEventListener("click", () => {
    previewWeather = kind;
    applyWeather();
    refreshWeather();
    refreshMenu();
    saveToAddress();
  });
  debugMenu.querySelector(".debug-weather").append(button);
}

document.addEventListener("weatherchange", refreshMenu);

debugSlider.addEventListener("input", () => jumpTo(Number(debugSlider.value)));

playButton.addEventListener("click", () => {
  if (playing) {
    stopPlaying();
    saveToAddress();
  } else {
    startPlaying();
  }
});

debugMenu.querySelector("[data-action=live]").addEventListener("click", () => {
  stopPlaying();
  showTime(null, { fade: true });
  saveToAddress();
});

// The page's own day/night switch goes back to live time.
// Listening on the document makes this run after the switch's own handler.
document.addEventListener("click", (event) => {
  if (!event.target.closest("#theme-toggle")) return;
  stopPlaying();
  document.documentElement.classList.add("loaded");
  updateScene();
  refreshMenu();
  saveToAddress();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "F2") return;
  event.preventDefault();
  debugMenu.hidden = !debugMenu.hidden;
  refreshMenu();
});

setInterval(refreshMenu, 1000);
