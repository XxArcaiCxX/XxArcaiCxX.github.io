// Seconds remaining until the target date, refreshed every second.
// Night shows the bare number; day groups the digits.
const COUNTDOWN_TARGET_MS = 3367650000000;

function updateCountdown() {
  const secondsLeft = Math.floor((COUNTDOWN_TARGET_MS - Date.now()) / 1000);
  const isDay = document.documentElement.dataset.theme === "day";
  document.getElementById("counter").textContent =
    isDay ? secondsLeft.toLocaleString("en-US") : secondsLeft;
}

updateCountdown();
setInterval(updateCountdown, 1000);
document.addEventListener("themechange", updateCountdown);
