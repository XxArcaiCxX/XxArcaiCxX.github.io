// Rain, snow and lightning. Extreme heat is all in css/scene.css and js/scene.js.
const HORIZON = 0.62; // Matches --horizon in css/scene.css.
const RAIN_SLANT = 0.12;
const LIGHTNING_MIN_GAP_MS = 7000;
const LIGHTNING_MAX_GAP_MS = 20000;

const canvas = document.querySelector(".precipitation");
const brush = canvas.getContext("2d");
const lightning = document.querySelector(".lightning");
const stillness = matchMedia("(prefers-reduced-motion: reduce)");

let particles = [];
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
    // Where a raindrop meets the lake; also used to time its ring.
    ringX: Math.random(),
    ringY: between(HORIZON + 0.02, 1),
    ringAge: Math.random(),
  };
}

function drawRain(seconds, night) {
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
    const x = drop.x * (width + height * RAIN_SLANT) - drop.y * height * RAIN_SLANT;
    brush.strokeStyle = `rgba(${colour}, ${(night ? 0.07 : 0.12) + drop.depth * 0.14})`;
    brush.beginPath();
    brush.moveTo(x, y);
    brush.lineTo(x + length * RAIN_SLANT, y - length);
    brush.stroke();
  }

  // Rings on the lake, wider towards the viewer.
  for (let i = 0; i < particles.length; i += 4) {
    const drop = particles[i];
    drop.ringAge += seconds * 1.3;
    if (drop.ringAge > 1) {
      drop.ringAge = 0;
      drop.ringX = Math.random();
      drop.ringY = between(HORIZON + 0.02, 1);
    }
    const near = (drop.ringY - HORIZON) / (1 - HORIZON);
    const radius = drop.ringAge * (4 + near * 18);
    brush.strokeStyle = `rgba(${colour}, ${(night ? 0.18 : 0.3) * (1 - drop.ringAge)})`;
    brush.beginPath();
    brush.ellipse(drop.ringX * width, drop.ringY * height, radius, radius * 0.25, 0, 0, Math.PI * 2);
    brush.stroke();
  }
}

function drawSnow(seconds, night) {
  for (const flake of particles) {
    flake.y += seconds * (0.035 + flake.depth * 0.06);
    flake.sway += seconds * (0.5 + flake.depth * 0.5);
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
  if (falling === "rain") drawRain(seconds, night);
  if (falling === "snow") drawSnow(seconds, night);
}

function animate(time) {
  // Capped, so nothing jumps after the tab was in the background.
  drawFrame(Math.min(0.05, Math.max(0, time - lastFrame) / 1000));
  lastFrame = time;
  frame = requestAnimationFrame(animate);
}

function resizeCanvas() {
  const scale = Math.min(devicePixelRatio, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  brush.setTransform(scale, 0, 0, scale, 0, 0);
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
  const { kind, intensity } = currentWeather();
  cancelAnimationFrame(frame);
  clearTimeout(lightningTimer);

  falling = { rain: "rain", thunder: "rain", snow: "snow" }[kind] ?? null;
  resizeCanvas();
  // Fewer on small screens, so it's equally dense everywhere.
  const amount = falling
    ? Math.round(Math.min(1.5, (width * height) / 2e6) * (80 + 320 * intensity) * (falling === "snow" ? 1.8 : 1))
    : 0;
  particles = Array.from({ length: amount }, makeParticle);

  if (falling && !stillness.matches) {
    lastFrame = performance.now();
    frame = requestAnimationFrame(animate);
  } else {
    drawFrame(0);
  }
  if (kind === "thunder" && !stillness.matches) scheduleLightning(2000);
}

updateEffects();
document.addEventListener("weatherchange", updateEffects);
document.addEventListener("themechange", () => drawFrame(0));
stillness.addEventListener("change", updateEffects);
window.addEventListener("resize", () => {
  resizeCanvas();
  drawFrame(0);
});
