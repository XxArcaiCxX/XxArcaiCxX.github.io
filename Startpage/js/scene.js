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

// What the weather does to those colours: each one is mixed with "colour" by
// "amount" (0 to 1). Colours that aren't listed stay as they are.
const tint = (colour, amount, keys) => ({ colour, amount, keys });
const SKY_AND_WATER = ["skyTop", "skyMid", "skyLow", "waterTop", "waterLow", "mist"];
const HILLS = ["mountain", "hillFar", "hillMid", "hillNear"];
const WEATHER_TINTS = {
  day: {
    cloudy: [tint("#bcc5cd", 0.65, SKY_AND_WATER), tint("#e6e9ec", 0.7, ["cloud"]),
      tint("#87939c", 0.35, HILLS), tint("#dde2e6", 0.5, ["snow"])],
    fog: [tint("#ccd3d6", 0.7, SKY_AND_WATER), tint("#dde1e3", 0.8, ["cloud"]),
      tint("#b4bfc4", 0.6, HILLS), tint("#dfe4e6", 0.7, ["snow"])],
    windy: [tint("#c6d3d6", 0.3, SKY_AND_WATER)],
    rain: [tint("#b3bcc6", 0.7, SKY_AND_WATER), tint("#98a3b0", 0.8, ["cloud"]),
      tint("#75828f", 0.5, HILLS), tint("#c3cad2", 0.6, ["snow"])],
    thunder: [tint("#98a2b2", 0.8, SKY_AND_WATER), tint("#737e92", 0.85, ["cloud"]),
      tint("#4e596d", 0.6, HILLS), tint("#a9b2c0", 0.7, ["snow"])],
    hail: [tint("#94a1ad", 0.8, SKY_AND_WATER), tint("#707d8b", 0.85, ["cloud"]),
      tint("#53626f", 0.6, HILLS), tint("#b4bec8", 0.7, ["snow"])],
    snow: [tint("#c9d1da", 0.75, SKY_AND_WATER), tint("#dfe4ea", 0.8, ["cloud"]),
      tint("#e6ebf0", 0.55, HILLS), tint("#ffffff", 0.7, ["snow"])],
    heat: [tint("#f7cf8a", 0.6, SKY_AND_WATER), tint("#fff0cf", 0.6, ["cloud", "sun"]),
      tint("#c98f62", 0.45, HILLS)],
  },
  // Night stays nearly black. Only snow, clouds and fog are bright enough to show.
  night: {
    cloudy: [tint("#25272f", 0.6, ["cloud"])],
    fog: [tint("#2a2c34", 0.7, ["mist"])],
    snow: [tint("#3a3d47", 0.45, HILLS), tint("#4a4e5a", 0.7, ["snow"])],
  },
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

function addWeather(palette, theme) {
  const tinted = { ...palette };
  const { kind, intensity } = currentWeather();
  // A partly cloudy sky keeps more of its own colour than an overcast one.
  const strength = kind === "cloudy" ? intensity : 1;
  for (const { colour, amount, keys } of WEATHER_TINTS[theme][kind] ?? []) {
    for (const key of keys) tinted[key] = mixColours(palette[key], colour, amount * strength);
  }
  return tinted;
}

function updateScene() {
  const root = document.documentElement;
  const now = currentTime();
  let hour = now.getHours() + now.getMinutes() / 60;
  // Day picked by hand in the middle of the night: show the morning.
  if (hour < DAY_STARTS || hour >= NIGHT_STARTS) hour = 9;

  const isDay = root.dataset.theme === "day";
  const palette = addWeather(isDay ? dayPalette(hour) : NIGHT_PALETTE, root.dataset.theme);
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
document.addEventListener("weatherchange", updateScene);
document.addEventListener("visibilitychange", updateScene);
// Only fade between colours after the first paint, not while loading.
window.addEventListener("load", () => {
  requestAnimationFrame(() => document.documentElement.classList.add("loaded"));
});
