// The word in the top left corner: the chosen city, or what went wrong with the weather.
// Clicking it opens a menu to choose a city. js/weather.js keeps the choice.
const cityToggle = document.getElementById("city-toggle");
const cityMenu = document.getElementById("city-menu");
const cityInput = cityMenu.querySelector("input");
const cityStatus = cityMenu.querySelector("[role=status]");
const cityResults = cityMenu.querySelector("ul");
const cityClear = document.getElementById("city-clear");
let citySearch = 0; // Only the latest search may show its results.

function updateCityLabel() {
  cityToggle.textContent = weatherProblem ?? city?.name ?? "weather";
  cityClear.hidden = !city;
}

function clearCitySearch() {
  citySearch++;
  cityStatus.textContent = "";
  cityResults.replaceChildren();
}

function chooseCity(newCity) {
  setCity(newCity);
  cityMenu.hidePopover();
}

function renderCity({ name, admin1, country, latitude, longitude }) {
  const item = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = [name, admin1, country].filter(Boolean).join(", ");
  button.addEventListener("click", () => chooseCity({ name, latitude, longitude }));
  item.append(button);
  return item;
}

// Open-Meteo only knows a city by its name in the language asked for, so "Lisboa" needs
// Portuguese. Tries the browser's languages and English, and puts the biggest places first.
async function findCities(name) {
  const languages = new Set([...navigator.languages.map((code) => code.split("-")[0]), "en"]);
  const answers = await Promise.all([...languages].map(async (language) => {
    const query = new URLSearchParams({ name, language, count: 10 });
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${query}`);
    if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
    return (await response.json()).results ?? [];
  }));
  const places = new Map();
  for (const place of answers.flat()) if (!places.has(place.id)) places.set(place.id, place);
  return [...places.values()]
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
    .slice(0, 5);
}

cityMenu.querySelector("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = cityInput.value.trim();
  if (!name) return;
  clearCitySearch();
  const search = citySearch;
  cityStatus.textContent = "Searching...";
  try {
    const results = await findCities(name);
    if (search !== citySearch) return;
    cityStatus.textContent = results.length ? "" : "No city found. Try its English name.";
    cityResults.replaceChildren(...results.map(renderCity));
  } catch (error) {
    if (search !== citySearch) return;
    console.warn("No cities:", error);
    cityStatus.textContent = "The search failed. Try again.";
  }
});

cityClear.addEventListener("click", () => chooseCity(null));

cityMenu.addEventListener("toggle", ({ newState }) => {
  if (newState === "open") {
    cityInput.focus();
  } else {
    cityInput.value = "";
    clearCitySearch();
  }
});

updateCityLabel();
document.addEventListener("weatherchange", updateCityLabel);
