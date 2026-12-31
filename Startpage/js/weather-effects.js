// Rain, hail, snow, lightning and wind. Clouds, fog and extreme heat are all in css/scene.css and js/scene.js.
const RAIN_SLANT = 0.12;
const WIND_SLANT = 0.5; // Added to the rain in the strongest wind.
const RIPPLE_RINGS = 3;
const LIGHTNING_MIN_GAP_MS = 7000;
const LIGHTNING_MAX_GAP_MS = 20000;

const canvas = document.querySelector(".precipitation");
const brush = canvas.getContext("2d");
const lake = document.querySelector(".rain-ripples");
const lakeBrush = lake.getContext("2d");
const lightning = document.querySelector(".lightning");
const stillness = matchMedia("(prefers-reduced-motion: reduce)");

let particles = [];
let ripples = [];
let stones = [];
let gusts = [];
let leaves = [];
let wind = currentWeather().wind; // 0 to 1, easing towards windTarget.
let windTarget = wind;
let windTime = 0;
let falling = null; // "rain", "snow" or null
let frame = 0;
let lastFrame = 0;
let lightningTimer = 0;
let width = 0;
let height = 0;

const between = (min, max) => min + Math.random() * (max - min);

// "depth" runs from 0 (far, small and slow) to 1 (near).
function makeParticle() {
  return {
    x: Math.random(),
    y: Math.random(),
    depth: Math.random(),
    sway: between(0, Math.PI * 2),
  };
}

// Where a raindrop hit the lake. "y" runs from 0 (far shore) to 1 (near).
function makeRipple(age = 0) {
  return { x: Math.random(), y: between(0.03, 1), age, speed: between(0.45, 0.75), size: between(0.7, 1.2) };
}

// ---- Wind. It always blows to the left, like the clouds and the rain. ----

// A line of wind: a long wave that ends in a curl.
function makeGust(age = 0) {
  return {
    x: between(0.2, 1.25),
    y: between(0.04, 0.9),
    age,
    speed: between(0.22, 0.4),
    run: between(0.25, 0.45),
    wave: between(4, 11),
    curl: Math.random() < 0.6 ? between(9, 20) : 0,
  };
}

function makeLeaf() {
  return {
    x: Math.random(),
    y: between(0.2, 1),
    depth: Math.random(),
    spin: between(0, Math.PI * 2),
  };
}

// The point "s" pixels along a gust.
function gustPoint(gust, s, run) {
  const x = gust.x * width;
  const y = gust.y * height;
  // Level where the curl starts, so they join smoothly.
  if (s <= run) return [x - s, y + gust.wave * (Math.cos((run - s) / 75) - 1)];
  const angle = (s - run) / gust.curl;
  const radius = gust.curl * (1 - angle / 11);
  return [x - run - radius * Math.sin(angle), y - gust.curl + radius * Math.cos(angle)];
}

function drawGusts(seconds, night) {
  const colour = night ? "150, 160, 180" : "255, 255, 255";
  const strength = (night ? 0.3 : 0.75) * Math.min(1, wind * 1.5);
  brush.lineCap = "round";
  brush.lineWidth = 1.5;
  for (const gust of gusts) {
    gust.age += seconds * gust.speed * (0.6 + wind * 0.6);
    if (gust.age > 1) Object.assign(gust, makeGust());
    const run = Math.max(160, gust.run * width);
    const end = run + gust.curl * 6.5;
    const length = run * 0.7;
    const head = gust.age * (end + length);
    const from = Math.max(0, head - length);
    const to = Math.min(end, head);
    brush.strokeStyle = `rgba(${colour}, ${strength * Math.sin(Math.PI * gust.age)})`;
    brush.beginPath();
    for (let s = from; s < to; s += 4) brush.lineTo(...gustPoint(gust, s, run));
    brush.lineTo(...gustPoint(gust, to, run));
    brush.stroke();
  }
  brush.lineCap = "butt";
}

function drawLeaves(seconds, night) {
  brush.fillStyle = `rgba(${night ? "70, 75, 88" : "52, 88, 78"}, ${0.85 * Math.min(1, wind * 1.5)})`;
  for (const leaf of leaves) {
    leaf.x -= seconds * (0.12 + leaf.depth * 0.16) * (0.4 + wind);
    leaf.y += seconds * 0.03;
    leaf.spin += seconds * (2 + leaf.depth * 3);
    if (leaf.x < -0.03 || leaf.y > 1.05) Object.assign(leaf, makeLeaf(), { x: 1.03 });
    const size = 3 + leaf.depth * 4;
    const y = leaf.y * height + Math.sin(leaf.spin * 0.6) * 14;
    brush.beginPath();
    // Narrower and wider again as it tumbles.
    brush.ellipse(leaf.x * width, y, size, size * (0.12 + 0.28 * Math.abs(Math.sin(leaf.spin))),
      leaf.spin * 0.5, 0, Math.PI * 2);
    brush.fill();
  }
}

// The plants bend from the ground up. "bend" is how far the top moves, in SVG units.
// Their paths may only use absolute M, L, C, Q and Z, so every number pair is a point.
const PLANTS = [
  { selector: ".reeds", ground: 300, bend: 85, wavelength: 80 },
  { selector: ".pine", ground: 600, bend: 30, wavelength: 260 },
].map((plant) => {
  const svg = document.querySelector(plant.selector);
  return {
    ...plant,
    paths: [...svg.querySelectorAll(":scope > path")]
      .map((element) => ({ element, shape: element.getAttribute("d") })),
    pads: [...svg.querySelectorAll(":scope > use")].map((element) => {
      const [, x, y, rest] = element.getAttribute("transform").match(/translate\((\S+) (\S+)\)(.*)/);
      return { element, x: Number(x), y: Number(y), rest };
    }),
  };
});
let plantsAtRest = true;

// How hard it blows right now, from about 0.2 to 1. The phase lets gusts travel.
function gustAt(phase) {
  return 0.6 + 0.25 * Math.sin(windTime * 1.3 + phase)
    + 0.1 * Math.sin(windTime * 2.9 + phase * 1.7 + 1)
    + 0.05 * Math.sin(windTime * 6.1 + phase * 2.3);
}

function bendPoint(plant, x, y) {
  const above = Math.max(0, plant.ground - y);
  const shift = plant.bend * wind * gustAt(x / plant.wavelength) * (above / plant.ground) ** 1.6;
  // Leaning over also brings it closer to the ground.
  return [x - shift, y + (above ? (shift * shift) / (2 * above) : 0)];
}

function bendPlants() {
  if (!wind && plantsAtRest) return;
  plantsAtRest = !wind;
  for (const plant of PLANTS) {
    for (const { element, shape } of plant.paths) {
      element.setAttribute("d", wind
        ? shape.replace(/(-?[\d.]+)[ ,]?(-?[\d.]+)/g, (_, x, y) =>
          bendPoint(plant, Number(x), Number(y)).map((value) => value.toFixed(1)).join(" "))
        : shape);
    }
    for (const { element, x, y, rest } of plant.pads) {
      const [padX, padY] = bendPoint(plant, x, y);
      const push = wind * gustAt(x / plant.wavelength + y / 90);
      element.setAttribute("transform", `translate(${padX.toFixed(1)} ${padY.toFixed(1)})`
        + ` rotate(${(-4 * push).toFixed(2)}) skewX(${(20 * push).toFixed(2)})${rest}`);
    }
  }
}

function drawWind(seconds, night) {
  windTime += seconds;
  wind += (windTarget - wind) * Math.min(1, seconds * 1.2);
  if (Math.abs(windTarget - wind) < 0.005) wind = windTarget;
  bendPlants();
  if (!wind) return;
  drawGusts(seconds, night);
  drawLeaves(seconds, night);
}

function drawRain(seconds, night) {
  const slant = RAIN_SLANT + WIND_SLANT * wind;
  const colour = night ? "190, 200, 220" : "38, 48, 74";
  brush.lineWidth = 1;
  for (const drop of particles) {
    drop.y += seconds * (1.1 + drop.depth * 0.9);
    if (drop.y > 1.15) {
      drop.y = -0.15;
      drop.x = Math.random();
    }
    const length = height * (0.05 + drop.depth * 0.08);
    const y = drop.y * height;
    const x = drop.x * (width + height * slant) - drop.y * height * slant;
    brush.strokeStyle = `rgba(${colour}, ${(night ? 0.07 : 0.12) + drop.depth * 0.14})`;
    brush.beginPath();
    brush.moveTo(x, y);
    brush.lineTo(x + length * slant, y - length);
    brush.stroke();
  }
}

// Rings spreading over the lake, one after another, wider towards the viewer.
function drawRipples(seconds, night) {
  const lakeWidth = lake.clientWidth;
  const lakeHeight = lake.clientHeight;
  const dark = night ? "120, 130, 150" : "38, 58, 84";
  const light = night ? "190, 200, 220" : "255, 255, 255";
  const strength = night ? 0.3 : 0.55;
  const ring = (x, y, radius, colour, alpha) => {
    lakeBrush.strokeStyle = `rgba(${colour}, ${alpha})`;
    lakeBrush.beginPath();
    lakeBrush.ellipse(x, y, radius, radius * 0.26, 0, 0, Math.PI * 2);
    lakeBrush.stroke();
  };

  lakeBrush.clearRect(0, 0, lakeWidth, lakeHeight);
  for (const ripple of ripples) {
    ripple.age += seconds * ripple.speed;
    if (ripple.age > 1) Object.assign(ripple, makeRipple());
    const x = ripple.x * lakeWidth;
    const y = ripple.y * lakeHeight;
    const reach = (7 + ripple.y * 38) * ripple.size;
    lakeBrush.lineWidth = 0.7 + ripple.y * 0.8;
    for (let i = 0; i < RIPPLE_RINGS; i++) {
      const spread = ripple.age - i * 0.2;
      if (spread <= 0) break;
      const alpha = strength * (1 - ripple.age) * (1 - i * 0.25);
      // A lit crest with its shadow just below.
      ring(x, y + lakeBrush.lineWidth, spread * reach, dark, alpha * 0.6);
      ring(x, y, spread * reach, light, alpha);
    }
  }
}

function makeStone() {
  return { x: Math.random(), y: between(-0.4, 0), depth: Math.random(), splash: 0 };
}

// Hailstones fall onto the lake and throw up a small splash. Drawn after the
// ripples, because those clear the lake.
function drawHail(seconds, night) {
  const slant = RAIN_SLANT + WIND_SLANT * wind;
  const lakeTop = height - lake.clientHeight;
  const alpha = night ? 0.45 : 0.95;
  const colour = night ? "170, 178, 195" : "255, 255, 255";
  for (const stone of stones) {
    // Nearer stones land closer to the viewer.
    const landing = (lakeTop + (0.05 + stone.depth * 0.93) * lake.clientHeight) / height;
    if (stone.y < landing) stone.y = Math.min(landing, stone.y + seconds * (1.3 + stone.depth * 0.6));
    else stone.splash += seconds * 2.6;
    if (stone.splash > 1) Object.assign(stone, makeStone());

    const x = stone.x * (width + height * slant) - stone.y * height * slant;
    const y = stone.y * height;
    const size = 1.3 + stone.depth * 2.2;
    if (stone.y < landing) {
      const tail = size * 5;
      brush.lineWidth = size;
      brush.strokeStyle = `rgba(${colour}, ${alpha * 0.25})`;
      brush.beginPath();
      brush.moveTo(x, y);
      brush.lineTo(x + tail * slant, y - tail);
      brush.stroke();
      brush.fillStyle = `rgba(${colour}, ${alpha})`;
      brush.beginPath();
      brush.arc(x, y, size, 0, Math.PI * 2);
      brush.fill();
      continue;
    }
    // Three drops jump up and fall back.
    const jump = 4 * stone.splash * (1 - stone.splash) * (6 + stone.depth * 14);
    lakeBrush.fillStyle = `rgba(${colour}, ${alpha * (1 - stone.splash)})`;
    for (const side of [-1, 0, 1]) {
      lakeBrush.beginPath();
      lakeBrush.arc(x + side * stone.splash * size * 5, y - lakeTop - jump * (side ? 0.7 : 1),
        size * 0.5, 0, Math.PI * 2);
      lakeBrush.fill();
    }
  }
}

function drawSnow(seconds, night) {
  for (const flake of particles) {
    flake.y += seconds * (0.035 + flake.depth * 0.06);
    flake.sway += seconds * (0.5 + flake.depth * 0.5);
    flake.x -= seconds * wind * (0.1 + flake.depth * 0.18);
    if (flake.x < -0.03) flake.x += 1.06;
    if (flake.y > 1.02) {
      flake.y = -0.02;
      flake.x = Math.random();
    }
    const x = flake.x * width + Math.sin(flake.sway) * (6 + flake.depth * 14);
    brush.fillStyle = night
      ? `rgba(200, 205, 215, ${0.1 + flake.depth * 0.25})`
      : `rgba(255, 255, 255, ${0.55 + flake.depth * 0.4})`;
    brush.beginPath();
    brush.arc(x, flake.y * height, 1 + flake.depth * 2.6, 0, Math.PI * 2);
    brush.fill();
  }
}

function drawFrame(seconds) {
  const night = document.documentElement.dataset.theme === "night";
  brush.clearRect(0, 0, width, height);
  drawWind(seconds, night);
  if (falling === "rain") drawRain(seconds, night);
  drawRipples(seconds, night);
  drawHail(seconds, night);
  if (falling === "snow") drawSnow(seconds, night);
}

function animate(time) {
  // Capped, so nothing jumps after the tab was in the background.
  drawFrame(Math.min(0.05, Math.max(0, time - lastFrame) / 1000));
  lastFrame = time;
  // Stops once the wind has died down, unless something is still falling.
  if (falling || wind || windTarget) frame = requestAnimationFrame(animate);
}

function resizeCanvas() {
  const scale = Math.min(devicePixelRatio, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  for (const context of [brush, lakeBrush]) {
    const target = context.canvas;
    target.width = Math.round(target.clientWidth * scale);
    target.height = Math.round(target.clientHeight * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }
}

// "drift" pulls the bolt sideways, in units per step.
function boltPath(x, y, end, spread, drift = 0) {
  let path = `M${x} ${y}`;
  while (y < end) {
    x += drift + between(-spread, spread);
    y += between(18, 46);
    path += `L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return path;
}

function strike() {
  // Left or right of the title, never behind it.
  const x = Math.random() < 0.5 ? between(80, 420) : between(1180, 1520);
  const fork = between(150, 260);
  const trunk = boltPath(x, 0, 560, 34);
  const points = trunk.slice(1).split("L").map((point) => point.split(" ").map(Number));
  const [forkX, forkY] = points.find(([, y]) => y >= fork);
  lightning.querySelector(".bolt").setAttribute("d", trunk);
  lightning.querySelector(".bolt-fork").setAttribute("d", boltPath(forkX, forkY, forkY + 150, 26, x < 800 ? -22 : 22));
  lightning.style.setProperty("--bolt-x", `${x / 16}%`);
  // One flash with a soft echo; kept well under three flashes a second.
  lightning.animate(
    { opacity: [0, 1, 0.25, 0.6, 0], offset: [0, 0.06, 0.3, 0.45, 1] },
    { duration: 1100, easing: "ease-out" },
  );
}

function scheduleLightning(delay) {
  lightningTimer = setTimeout(() => {
    if (!document.hidden) strike();
    scheduleLightning(between(LIGHTNING_MIN_GAP_MS, LIGHTNING_MAX_GAP_MS));
  }, delay);
}

function updateEffects() {
  const { kind, intensity, wind: newWind } = currentWeather();
  cancelAnimationFrame(frame);
  clearTimeout(lightningTimer);

  const stormy = kind === "thunder" || kind === "hail";
  falling = { rain: "rain", thunder: "rain", hail: "rain", snow: "snow" }[kind] ?? null;
  resizeCanvas();
  // Fewer on small screens, so it's equally dense everywhere.
  const amount = falling
    ? Math.round(Math.min(1.5, (width * height) / 2e6) * (80 + 320 * intensity) * (falling === "snow" ? 1.8 : 1))
    : 0;
  particles = Array.from({ length: amount }, makeParticle);
  const stoneAmount = kind === "hail" ? Math.round(amount * 0.45) : 0;
  stones = Array.from({ length: stoneAmount }, () => ({ ...makeStone(), y: between(-0.4, 0.6) }));
  // A thunderstorm stirs up the lake more than plain rain.
  const rippleAmount = falling === "rain" ? Math.round(amount * (stormy ? 0.6 : 0.35)) : 0;
  ripples = Array.from({ length: rippleAmount }, () => makeRipple(Math.random()));

  windTarget = newWind;
  if (stillness.matches) wind = windTarget;
  // While the wind dies down, the last gusts fade with it.
  const windAmount = Math.max(wind, windTarget) * Math.min(1.5, 0.35 + (width * height) / 2e6);
  gusts = Array.from({ length: Math.round(windAmount * 12) }, () => makeGust(Math.random()));
  leaves = Array.from({ length: Math.round(windAmount * 18) }, makeLeaf);
  for (const clouds of document.querySelectorAll(".cloud-bank, .fog-bank")) {
    for (const drift of clouds.getAnimations()) {
      if (drift.animationName === "drift") drift.playbackRate = 1 + 3 * windTarget;
    }
  }

  if ((falling || wind || windTarget) && !stillness.matches) {
    lastFrame = performance.now();
    frame = requestAnimationFrame(animate);
  } else {
    drawFrame(0);
  }
  if (stormy && !stillness.matches) scheduleLightning(2000);
}

updateEffects();
document.addEventListener("weatherchange", updateEffects);
document.addEventListener("themechange", () => drawFrame(0));
stillness.addEventListener("change", updateEffects);
window.addEventListener("resize", () => {
  resizeCanvas();
  drawFrame(0);
});
