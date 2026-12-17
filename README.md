# Climact: Japan

**Interactive climate education and awareness for sustainable behaviour.**

Climact turns real weather and climate data for Japan into short, visual lessons and small everyday actions. It looks and feels like the apps people already use every day: a streaming-style home with Stories, rows of episodes, a 3D Earth, a quiz, and progress you can keep up day after day.

No account, no build step and no API key are needed.

---

## Contents

1. [What it does](#what-it-does)
2. [What is new about it](#what-is-new-about-it)
3. [Quick start](#quick-start)
4. [Pages](#pages)
5. [How it encourages sustainable behaviour](#how-it-encourages-sustainable-behaviour)
6. [Data and where every number comes from](#data-and-where-every-number-comes-from)
7. [The experimental machine-learning forecast](#the-experimental-machine-learning-forecast)
8. [Accessibility](#accessibility)
9. [Languages](#languages)
10. [Privacy and progress without an account](#privacy-and-progress-without-an-account)
11. [Project structure](#project-structure)
12. [Refreshing the data](#refreshing-the-data)
13. [Credits and licences](#credits-and-licences)
14. [Known limits](#known-limits)

---

## What it does

- **Live weather for 18 places** from Hokkaido to Ishigaki, from the Japan Meteorological Agency (JMA) model via Open-Meteo, with a saved snapshot when offline.
- **A 3D Earth and a terrain map of Japan:** day and night by the selected hour, temperature, rain, wind, cloud and pressure layers, animated wind and isobars.
- **A timeline** that moves from one week in the past to one week ahead.
- **Detailed charts:** hour-by-hour forecast, daily highs across Japan, a wind rose, this week against 15 years of normal, a year in each city, and 128 years of Japan's temperature.
- **Climate insights:** headline figures computed from the JMA record, interactive warming stripes, a "zoom out from weather to climate" chart and eight short explainers.
- **A weather quiz:** 10 new questions every time, built from today's data and the long-term records.
- **Weather-triggered nudges:** today's forecast picks a matching sustainable action and shows its estimated CO₂ saving, with the formula and the source.
- **My Impact:** a weekly action planner with editable, sourced emission factors.
- **My Report:** a one-page summary to download as HTML or CSV, or copy as text.
- **Eight languages**, light and dark themes, and a full set of accessibility settings.

## What is new about it

| Idea | What it means for the user |
|---|---|
| **Weather-triggered nudges** | The forecast for your city decides today's action: rain suggests the train, a hot day suggests Cool Biz settings, a cold night suggests Warm Biz. Every saving shows how it was worked out. |
| **Learn like you stream** | Stories, rows of short episodes, a Top 10, XP, badges and a daily streak turn climate learning into something people come back to. |
| **Honest, live data** | Real forecasts and 128 years of records. Models are labelled as models, the machine-learning forecast shows its own error, and decorative effects are labelled as illustrations. |

How it compares with other kinds of sites:

| Feature | Climact | Weather map sites (e.g. Windy, Zoom Earth) | Climate education sites (e.g. NASA Climate Kids) | Carbon footprint calculators | Gamified learning apps (e.g. Duolingo) |
|---|:-:|:-:|:-:|:-:|:-:|
| Live weather maps and forecasts | ✓ | ✓ | – | – | – |
| Long-term climate records explained | ✓ | – | ✓ | – | – |
| Bite-size lessons | ✓ | – | ✓ | – | ✓ |
| Personal actions with CO₂ estimates | ✓ | – | partly | ✓ | – |
| Actions picked from today's weather | ✓ | – | – | – | – |
| XP, badges and streaks | ✓ | – | partly | – | ✓ |
| Free to use without an account | ✓ | ✓ | ✓ | partly | partly |

This compares each type of site's main purpose as of December 2026; individual sites differ and change. Where others are stronger: weather map sites offer more models, radar and live satellite imagery; education sites have deeper material for schools; footprint calculators cover a whole lifestyle; learning apps have years of polish.

## Quick start

The site is plain HTML, CSS and JavaScript modules. It must be served over `http(s)`; opening `index.html` directly as a file will not work.

**Option 1: the included Node server (Node 18 or later)**

```
node tools/serve.mjs . 8787
```

**Option 2: any static server**

```
npx serve .
```

```
python -m http.server 8787
```

Then open <http://localhost:8787>.

When the browser can reach `api.open-meteo.com`, the status chip says **Live · Open-Meteo**. Without a connection, the site uses the snapshot in `data/` and shows when it was taken.

## Pages

| Page | What is on it |
|---|---|
| **Overview** | Stories bar, a full-screen photo of the selected city with live weather and sky effects, then rows: today's nudges, Continue learning, Japan right now, Top 10 warmest years, Quick challenges, Your progress. |
| **Japan Weather** | 3D globe or terrain map with weather layers, the 15-day timeline, the selected place's forecast, detailed charts, the machine-learning comparison, a past-date look-up and a table of every place. |
| **Climate Insights** | Headline figures, warming stripes, the weather-to-climate zoom chart, eight explainers, the quiz, and long-term charts. |
| **Discover** | A seasonal calendar, five stories linking weather to daily life in Japan, and a network diagram of how weather, climate, culture, energy and transport connect. |
| **My Impact** | A weekly planner for rail, bus, home electricity and plant-forward meals, with sourced, editable factors and a weekly streak. |
| **My Report** | A one-page forecast and impact summary to download or copy. |

## How it encourages sustainable behaviour

Climact follows the **Fogg Behavior Model** ([behaviormodel.org](https://behaviormodel.org/)): a behaviour happens when motivation, ability and a prompt come together at the same moment.

| Part | How Climact provides it |
|---|---|
| **Motivation** | Real warming in Japan's 128-year record and in each city's own data. |
| **Ability** | Small, specific actions with the saving already worked out. |
| **Prompt** | Today's weather brings up the right nudge at the right time. |
| **Behaviour** | Add it to your week, keep your streak, and watch your total grow. |

Progress rewards: +5 XP for a story, +10 for an episode or a correct quiz answer, +15 for a nudge, +20 for finishing the quiz, +25 for saving a week. A new level every 100 XP, 9 badges, and a daily streak.

## Data and where every number comes from

Model output is always labelled as model output. Nothing on the site is presented as satellite imagery or radar.

| Data | Source |
|---|---|
| Forecast and past week | [Open-Meteo JMA API](https://open-meteo.com/en/docs/jma-api) (CC BY 4.0), based on JMA models. Gusts and chance of precipitation come from Open-Meteo's best-match blend because the JMA model does not publish them; the page says so. |
| Weather grids for the globe and map | Open-Meteo: JMA 1° grid around Japan and a global 7.5° grid, interpolated between grid points. |
| 15 years of daily history | [ERA5 reanalysis](https://open-meteo.com/en/docs/historical-weather-api) (Copernicus Climate Change Service) via Open-Meteo, 2011–2025. |
| Japan's temperature since 1898 | [JMA, annual temperature anomalies in Japan](https://www.data.jma.go.jp/cpdinfo/temp/an_jpn.html). The trend shown (about +1.44 °C per century) is calculated on the page from this series. |
| Elevation | Copernicus DEM GLO-90 via the Open-Meteo Elevation API. |
| Coastlines | [Natural Earth](https://www.naturalearthdata.com/) (public domain). |
| Globe images | [NASA Blue Marble](https://visibleearth.nasa.gov/collection/1484/blue-marble) (December) and [NASA Black Marble 2016](https://earthobservatory.nasa.gov/features/NightLights); cloud texture from [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0), marked as illustrative. |
| Emission factors | MLIT FY2024 passenger CO₂ by mode (car 125, aviation 91, bus 57, rail 17 g per passenger-km); TEPCO Energy Partner FY2024 adjusted factor (0.421 kg CO₂/kWh); Poore & Nemecek (2018) via Our World in Data, per 100 g protein (beef 49.89, poultry 5.7, tofu 1.98 kg CO₂e). |
| Energy-saving settings in nudges | Japan Ministry of the Environment campaigns: Cool Biz (28 °C) and Warm Biz (20 °C). |

Decorative layers are not data: the sky effects over photos, the drifting background particles and the blurred background photo are illustrations chosen from the forecast's weather code. They never show real satellite, radar or camera images.

## The experimental machine-learning forecast

`js/ml.js` trains in the browser, separately for each city, on ERA5 daily highs and lows.

- **Model:** ridge regression on anomalies from a harmonic climatology, blended with an analog ensemble of the 25 most similar past 3-day patterns within ±30 days of the season.
- **Split:** trained on 2011–2022, tested on 2023–2025 (never seen in training), compared with two baselines: persistence ("tomorrow equals today") and climatology.

Measured mean absolute error of the next-day high:

| City | ML | Persistence | Climatology |
|---|:-:|:-:|:-:|
| Tokyo | 2.23 °C | 2.32 °C | 3.06 °C |
| Sapporo | 2.28 °C | 2.48 °C | – |
| Kanazawa | 2.05 °C | 2.32 °C | – |
| Naha | 1.12 °C | 1.10 °C | – |

At 2 and 3 days ahead the model beat both baselines in every city tested; in Naha, one day ahead, it was slightly worse than persistence. The model cannot see fronts or typhoons, so the page tells readers to use the JMA forecast for decisions and shows the model's typical error with every prediction.

## Accessibility

Built towards WCAG 2.2 AA.

- Skip link, landmarks, one main heading per page; changing page moves focus to the main content.
- Everything works by keyboard: the globe (arrow keys, + and −), the timeline (native slider), Stories (arrow keys, Escape), the cursor picker (radio group) and the settings drawer (focus trap, Escape).
- Every chart has a written summary and a data table; the globe and map have a table alternative.
- Colour is never the only cue: legends carry numbers, lines are named, warnings have an icon and text. Chart palettes were checked for colour-vision deficiency and contrast in both themes.
- Settings, saved in the browser:
  - language, units (°C/°F, km/h, mph or m/s, mm/in), theme (match my device, light, dark)
  - text size 100–150%, high contrast, reduce motion (follows the system setting by default), reduce flashing, simplified interface
  - weather effects on or off, custom cursor, cursor size and cursor trail (cursor options off by default)
- The lightning effect is a soft glow at most every 7–12 seconds and is removed by Reduce flashing or Reduce motion.
- Reflows at 200% zoom and on phones without sideways scrolling.
- Loading, offline, error and no-data states are announced to screen readers.

Not yet done: testing with real screen readers (NVDA, VoiceOver, TalkBack).

## Languages

English, 日本語, 简体中文, 繁體中文（台灣）, 한국어, Tiếng Việt, हिन्दी and ಕನ್ನಡ.

- `locales/en.json` is the reference. Every other file has exactly the same keys and placeholders; any missing key falls back to English.
- Dates, times and numbers use `Intl` for the chosen language and the place's own time zone.
- The language is picked from the browser on the first visit and can be changed in Settings.
- The translations were written with AI assistance. **Have native speakers review them before wider release.**

## Privacy and progress without an account

- There is no login, no account and no server-side storage. The only network requests are to Open-Meteo for weather and to Google Fonts for typefaces.
- Settings, XP, badges, the daily streak and saved weeks are stored in the browser's `localStorage`.
- Streaks continue as long as the same browser on the same device is used and its site data is not cleared. A private window, another browser or another device starts fresh.

## Project structure

```
index.html            page shell, all views, settings drawer
css/app.css           design system: themes, layout, components, accessibility modes
js/
  app.js              routing, overview, weather explorer, timeline, insights
  home.js             streaming-style home: Stories, rows, nudges, episodes
  progress.js         XP, levels, badges, daily streak
  earth.js            three.js globe: day/night shader, weather layers, wind
  map.js              d3 terrain map: hillshade, isobars, wind, places
  charts.js           all charts (themed colours)
  insights.js         climate insights page and the quiz
  ml.js               machine-learning forecast and skill test
  pages.js            Discover, My Impact, My Report, footer
  fx.js               sky effects over photos
  bgfx.js             decorative background photo and particles
  settings.js         settings and accessibility preferences
  cursors.js          optional custom cursors
  i18n.js units.js util.js scales.js data.js
  vendor/             d3 v7.8.5, three.js r128 (local copies)
locales/              en, ja, zh-CN, zh-TW, ko, vi, hi, kn
data/                 forecast snapshot, grids, history, JMA series, coastlines, elevation
assets/earth/         globe textures
assets/photos/        32 photos and credits.json
tools/
  serve.mjs           small static server for local use
  fetch-data.mjs      rebuilds the data snapshot
  commons-search.mjs  finds openly licensed photos on Wikimedia Commons
  contact-sheet.mjs   previews photo candidates
```

## Refreshing the data

```
node tools/fetch-data.mjs all
```

Steps can also run one at a time: `cities`, `grid`, `global`, `history`, `jma`. The script calls only free, key-less endpoints and retries politely when rate-limited.

| File | Contents |
|---|---|
| `data/cities.json` | The 18 places: names, coordinates, region |
| `data/cities-forecast.json` | Hourly forecast, 7 days back to 7 days ahead |
| `data/grid-japan.json` | JMA model, 1° grid around Japan, every 3 hours |
| `data/grid-global.json` | Global 7.5° grid for the globe |
| `data/history-daily.json` | ERA5 daily history for the 18 places, 2011–2025 |
| `data/jma-an-jpn.csv` | JMA annual temperature anomaly, 1898–2025 |
| `data/elev.json` | Elevation samples |
| `data/jp.json`, `data/land110.geo.json` | Coastlines |

**API keys:** none are used. Open-Meteo is free without a key for non-commercial use. For its commercial plan, set `CONFIG.API_KEY` in `js/data.js` from your own server or build step, and never commit a real key.

## Credits and licences

- **Weather data:** Open-Meteo (CC BY 4.0), Japan Meteorological Agency, Copernicus Climate Change Service (ERA5), Copernicus DEM.
- **Maps and images:** Natural Earth (public domain), NASA (public domain), Solar System Scope (CC BY 4.0).
- **Photos:** 32 photos from Wikimedia Commons under CC0, CC BY or CC BY-SA. The title, artist, licence and link for each one are in `assets/photos/credits.json` and in the site footer. If you reuse a CC BY-SA photo, keep its credit and licence.
- **Libraries:** [d3](https://d3js.org) v7.8.5 (ISC licence) and [three.js](https://threejs.org) r128 (MIT licence), included in `js/vendor/`.
- **Fonts:** Instrument Serif, Manrope, Unbounded, Shippori Mincho, Zen Kaku Gothic New, Be Vietnam Pro and Noto Sans (SC, TC, KR, Devanagari, Kannada), all from Google Fonts under the SIL Open Font License.

The project's own code has no licence file yet. Add one (for example MIT) if you want others to be able to reuse it.

## Known limits

- This is an educational site, not an official warning service. For warnings, follow the Japan Meteorological Agency and local authorities.
- Forecast values are model grid points near each city, not weather-station readings.
- Emission figures are averages; real savings depend on vehicle, occupancy, time of day, electricity supplier and recipe. The TEPCO factor came from a search result and the Poore & Nemecek values should be checked against the published table before quoting.
- Translations need native-speaker review, and screen-reader testing is still to do.
