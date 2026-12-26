// Colours of the landscape at each hour. Anything in between is blended.
// "fog" is how far the hills dissolve into mist at their base, in percent.
const DAY_PALETTES = [
  { hour: 6, skyTop: "#b9c3d6", skyMid: "#f3d2c4", skyLow: "#fbba9c", sun: "#fff3da", cloud: "#fff1e8",
    mountain: "#b3a0b8", snow: "#fdf0e8", hillFar: "#a698b4", hillMid: "#7f86a5", hillNear: "#546687",
    mist: "#fadccb", fog: 85, waterTop: "#f7c8b2", waterLow: "#b9b8cf", shore: "#27334b" },
  { hour: 9, skyTop: "#a3c3d6", skyMid: "#d3e2e0", skyLow: "#f7e4cf", sun: "#fffbe9", cloud: "#fffaf0",
    mountain: "#9db0c6", snow: "#ffffff", hillFar: "#93abb8", hillMid: "#6e9499", hillNear: "#4a7473",
    mist: "#eef0e6", fog: 60, waterTop: "#e2e8dd", waterLow: "#a0c1cd", shore: "#20363f" },
  { hour: 12, skyTop: "#8fbfd8", skyMid: "#c2dfe5", skyLow: "#eaf1e4", sun: "#fffdf0", cloud: "#ffffff",
    mountain: "#8fabc6", snow: "#ffffff", hillFar: "#86aeb0", hillMid: "#6a9f87", hillNear: "#467c62",
    mist: "#e9f3ea", fog: 40, waterTop: "#d2e6e2", waterLow: "#8fbecb", shore: "#1e3a35" },
  { hour: 17, skyTop: "#b5b4c4", skyMid: "#f0cf9f", skyLow: "#f5ae6e", sun: "#fff3cd", cloud: "#fde3bf",
    mountain: "#a48a9c", snow: "#fde3c4", hillFar: "#b08a85", hillMid: "#8b6f74", hillNear: "#5e5363",
    mist: "#f6cd9c", fog: 60, waterTop: "#f3bf86", waterLow: "#c4a8a3", shore: "#2b2636" },
  { hour: 17.5, skyTop: "#9c98b8", skyMid: "#c3a9c0", skyLow: "#e5a89c", sun: "#ffd9bd", cloud: "#d9bccb",
    mountain: "#80779b", snow: "#d9c4cf", hillFar: "#746d92", hillMid: "#595779", hillNear: "#3f4160",
    mist: "#c2a4b8", fog: 50, waterTop: "#c9a3b3", waterLow: "#9b96b7", shore: "#1c1d33" },
  { hour: 18, skyTop: "#9490b2", skyMid: "#ad9cba", skyLow: "#cd9ca3", sun: "#f7c0ac", cloud: "#bfa5bd",
    mountain: "#6f688d", snow: "#bcaabd", hillFar: "#625d82", hillMid: "#4a4a6a", hillNear: "#333553",
    mist: "#a98fab", fog: 45, waterTop: "#b494aa", waterLow: "#938eb0", shore: "#17182b" },
];

const NIGHT_PALETTE = {
  skyTop: "#070708", skyMid: "#09090b", skyLow: "#0f1014", sun: "#0f1014", cloud: "#0b0b0e",
  mountain: "#14151a", snow: "#1d1e24", hillFar: "#101115", hillMid: "#0d0e11", hillNear: "#090a0c",
  mist: "#0f1014", fog: 40, waterTop: "#0d0e11", waterLow: "#070708", shore: "#020203",
};

const cssName = (key) => "--" + key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase());

// Registered properties can be transitioned, which is what fades day into night.
for (const [key, value] of Object.entries(NIGHT_PALETTE)) {
  CSS.registerProperty?.({
    name: cssName(key),
    syntax: key === "fog" ? "<percentage>" : "<color>",
    inherits: true,
    initialValue: key === "fog" ? `${value}%` : value,
  });
}

document.documentElement.style.transitionProperty =
  ["color", ...Object.keys(NIGHT_PALETTE).map(cssName)].join(", ");

function mixColours(from, to, amount) {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2]
    .map((i) => Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * amount))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

function dayPalette(hour) {
  const next = Math.max(1, DAY_PALETTES.findIndex((palette) => palette.hour >= hour));
  const [from, to] = [DAY_PALETTES[next - 1], DAY_PALETTES[next]];
  const amount = (hour - from.hour) / (to.hour - from.hour);
  const palette = {};
  for (const key of Object.keys(NIGHT_PALETTE)) {
    palette[key] = key === "fog"
      ? from.fog + (to.fog - from.fog) * amount
      : mixColours(from[key], to[key], amount);
  }
  return palette;
}

function updateScene() {
  const root = document.documentElement;
  const now = currentTime();
  let hour = now.getHours() + now.getMinutes() / 60;
  // Day picked by hand in the middle of the night: show the morning.
  if (hour < DAY_STARTS || hour >= NIGHT_STARTS) hour = 9;

  const isDay = root.dataset.theme === "day";
  const palette = isDay ? dayPalette(hour) : NIGHT_PALETTE;
  for (const [key, value] of Object.entries(palette)) {
    root.style.setProperty(cssName(key), key === "fog" ? `${value}%` : value);
  }

  // At night they fade out wherever they were.
  if (!isDay) return;

  // The sun follows a low arc; the boat takes the whole day to cross the lake.
  const progress = (hour - DAY_STARTS) / (NIGHT_STARTS - DAY_STARTS);
  root.style.setProperty("--sun-x", `${12 + 76 * progress}%`);
  root.style.setProperty("--sun-height", Math.sin(Math.PI * progress));
  root.style.setProperty("--boat-x", `${74 - 60 * progress}%`);
}

updateScene();
setInterval(updateScene, 60000);
document.addEventListener("themechange", updateScene);
document.addEventListener("visibilitychange", updateScene);
// Only fade between colours after the first paint, not while loading.
window.addEventListener("load", () => {
  requestAnimationFrame(() => document.documentElement.classList.add("loaded"));
});
