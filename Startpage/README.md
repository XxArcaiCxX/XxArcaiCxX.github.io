# DoomerStartPage

A startpage set on a lake, drawn after shin-hanga woodblock prints. The light follows your
local time from dawn to dusk, and at night the landscape almost disappears. Clouds, fog,
wind, rain, thunder, hail, snow and extreme heat show up when they do outside.

Plain HTML, CSS and JS: no framework and no build step. The only thing loaded from another
site is the weather.
To run it, open `index.html` in a browser.

## Using it

- **Search:** just start typing; Enter searches DuckDuckGo.
- **Day/night switch:** the word in the top right corner. Your choice lasts until the next
  scheduled change (07:00 or 19:00), then the page follows the clock again.
- **Weather:** the browser asks for your location once. It's rounded to about 10 km, sent to
  [Open-Meteo](https://open-meteo.com), and kept in the browser for a day. The weather is
  checked every 15 minutes. To choose a city yourself, click the word in the top left corner.
  It's kept in this browser until you press "use my location" or clear the site's data.
  That corner says "no location" or "no weather" when something fails.
- **Debug menu:** F2 opens and closes it. Drag the slider or press Play to see other times.
  The chosen time is kept in the address (`?time=17:30`), so it survives a reload.
  Live goes back to the real time. The bottom buttons preview each kind of weather
  (`?weather=snow`).

## Files

| File | What it does |
|---|---|
| `index.html` | The page text and the landscape, as inline SVG |
| `css/base.css` | Fonts, reset, and the `.day-only` / `.night-only` classes |
| `css/scene.css` | Landscape: layout, layers and the day/night fade |
| `css/page.css` | Title, counter, search and links |
| `css/debug.css` | Debug menu |
| `js/theme.js` | Decides whether it's day or night, and handles the switch |
| `js/weather.js` | Finds your location and the weather there |
| `js/weather-effects.js` | Draws rain, ripples on the lake, hail, snow, lightning and wind, and bends the plants |
| `js/city.js` | The city menu, and the message when the weather fails |
| `js/scene.js` | Colours for each hour, and where the sun and boat are |
| `js/countdown.js` | The seconds counter |
| `js/links.js` | The list of links |
| `js/debug.js` | Debug menu |

`theme.js`, `weather.js` and `scene.js` load before the page is drawn, so it never flashes the
wrong colours. Later scripts use functions from earlier ones, so keep the order in
`index.html`.

## Changing things

### Links

Edit `LINK_GROUPS` in `js/links.js`. Each group is one row (on phones, all links share a
three-column grid):

```js
{ name: "YouTube", url: "https://www.youtube.com" },
```

### Colours

`DAY_PALETTES` in `js/scene.js` lists the colours at certain hours, and everything in
between is blended. `NIGHT_PALETTE` is used all night. The debug menu shows which entries
are on screen.

- `hour` is a decimal: 18.5 is 18:30. Keep the list in order.
- Colours must be written as `#rrggbb`.
- `fog` is how far the hills fade into mist at their base, in percent.
- To add an hour, copy a whole entry; every entry needs every colour.
- Daytime text is always dark blue, so keep the sky and water light enough to read on.

### Weather

`EXTREME_HEAT_C` in `js/weather.js` is the temperature where the heat starts (35 °C).
`HIGH_WIND_KMH` is the wind speed where the wind effect starts (39 km/h), and at `STORM_WIND_KMH`
it's strongest. Wind also blows through the other kinds of weather.
`WEATHER_TINTS` in `js/scene.js` is how each kind of weather changes the colours.
Hail only shows up by itself in Central Europe, because Open-Meteo doesn't report it elsewhere.
The drifting clouds are the `cloud-bank` layers in `index.html`; their speed is in
`css/scene.css`, and so is the fog (`fog-bank`).

### Day and night hours

Change `DAY_STARTS` and `NIGHT_STARTS` in `js/theme.js`. The first and last `hour` in
`DAY_PALETTES` must match them.

### Titles and fonts

The titles are in `index.html`. To keep the font files small, they only contain ASCII, curly
quotes and the characters 我想要留下消失. Anything else shows in a fallback font until you
make new files:

1. Open this address with every character you need after `text=` (URL-encoded):
   `https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@200&text=...`
2. Download the font file it links to and save it as `fonts/noto-serif-sc-200.woff2`.
3. Do the same with `wght@400` for `fonts/noto-serif-sc-400.woff2`.

### Counter

`COUNTDOWN_TARGET_MS` in `js/countdown.js` is the target date, in milliseconds since 1970.

### Fade between day and night

It takes 3 seconds, set in two places in `css/scene.css`. If you change it, change `FADE_MS`
in `js/debug.js` too.

### Removing the debug menu

Delete `js/debug.js` and `css/debug.css`, and their two lines in `index.html`.
`?time=` keeps working without them.

## Credits

Font: [Noto Serif SC](https://fonts.google.com/noto/specimen/Noto+Serif+SC), under the SIL
Open Font License.

Weather data by [Open-Meteo.com](https://open-meteo.com), under CC BY 4.0.
