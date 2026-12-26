// The header counter, refreshed every second.
// Night counts down the seconds to the target date as a bare number;
// day counts up the seconds since the start date, with grouped digits.
const COUNTDOWN_TARGET_MS = 3367650000000;
const COUNTUP_START_S = 895496086; // Unix seconds: 1998-05-18 12:54:46 UTC

function updateCounter() {
  const isDay = document.documentElement.dataset.theme === "day";
  document.getElementById("counter").textContent = isDay
    ? Math.floor(Date.now() / 1000 - COUNTUP_START_S).toLocaleString("en-US")
    : Math.floor((COUNTDOWN_TARGET_MS - Date.now()) / 1000);
}

updateCounter();
setInterval(updateCounter, 1000);
document.addEventListener("themechange", updateCounter);
