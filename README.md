# Life Engine

[Explore Life Engine](https://datarecordstorage-coder.github.io/llfe/) with your birth date, or open the sample profile. The 14 chapters cover calendar age, modeled body counters, orbital motion, world statistics, the birth sky, history and future milestones.

## How to explore

- Enter a date from 1900 onward. Add the local birth time and the time zone at birth for more precise results. Open **Birth sky** and choose a city or coordinates for local rise and set times. A city uses its own time zone. Manual coordinates use the time zone from the birth profile.
- Scroll, use the arrow keys, or open **Chapters**. Drag the models to rotate them. Open the caption for a full-screen view with zoom, reset and pause controls. In the solar system chapter, tap a planet to see its orbital age. The motion control respects the reduced motion preference. Devices without WebGL2 get stills of the 3D scenes. The detailed Earth view also supports a software globe.
- Inspect the charts using touch, a pointer or the arrow keys. Expand a chart to step through individual values and see the sample range. They show estimated beats over 12 seconds, Earth's speed through an orbit, historical population and lunar illumination.
- Open the dashboard for timelines, the planet explorer, adjustable rates, weekly calendar, steps import and CSV download. Classic retains the older dashboard and its illustrative assumptions for legacy links.
- Headlines use locally installed SF Pro Display Bold when available. System fonts and bundled Inter provide fallback typography. The generated landscape is decorative. The hourglass and chapter illustrations are 3D interpretations. Object sizes, separations and playback speed may be exaggerated for readability.

## Build and test

Use Node 24 and an installed Chrome browser. Run these commands from the repository root.

```sh
npm ci
npm run test:all
npm run standalone
```

- `npm run build` produces the GitHub Pages version. Serve `index.html`, `assets/` and `data/` together over HTTP. Keep `.nojekyll` at the root. The published build is checked in.
- Open `standalone.html` directly for the single-file version. Everything except Earth Now refresh and external references works offline.
- `npm run test:all` runs the calculation tests, rebuilds, then runs the reader, rendering and dashboard tests. Browser tests use Playwright Core with a temporary local server under `/llfe/`. Set `CHANNEL=msedge` to use Edge or `SITE` to test a hosted build.
- `npm run posters` renders fallback stills in Chrome and rebuilds both outputs. The animated red blood cells in `data/blood.glb` can be regenerated using `blender --background --factory-startup --python art/blood.py` with Blender 4.5.
- `npm run test:motion` measures WebGL frame submissions in Chrome across all 15 scenes. It logs frame timing and long tasks after date submission, then checks that pausing stops rendering. Set `PHONE=1` for a touch viewport at pixel ratio 2. These are device-specific measurements. They exclude startup and cannot measure physical display scanout.
- The renderer follows browser refresh, reduces resolution under sustained load and keeps adjacent frames during scroll. The GPU lighting cubemap is baked ahead of time. Run `node art/light.mjs` after changing the studio lights, then rebuild the posters.
- With Graphify installed, `npm run graph` updates the dependency graph and report under `src/graphify-out/`.

| Source | Purpose |
| --- | --- |
| `src/journal.*`, `src/trends.mjs` | Cover, chapter navigation, personal facts and charts |
| `src/timepiece.mjs`, `src/sculpture.mjs` | Three.js hourglass and the shared chapter renderer |
| `src/facts.mjs`, `src/model.mjs` | Astronomy, calendar calculations, datasets and validation |
| `src/main.mjs`, `src/page.html`, `src/style.css`, `src/icons.mjs` | User settings, detailed dashboard, controls, data import and export |
| `src/scene.mjs`, `src/models.mjs` | Earth and Moon, software rendering, DNA and planetary views |
| `src/classic.html` | Legacy view with separate settings and a build-time Three.js placeholder |
| `data/`, `art/`, `tests/` | Snapshots, textures, geometry, art generators and reference checks |

## Data and limits

- The annual global estimates in `data/world.json` come from World Bank World Development Indicators. The app shows the year of each observation and leaves missing observations unavailable. The four series are [population](https://data.worldbank.org/indicator/SP.POP.TOTL), [urban population share](https://data.worldbank.org/indicator/SP.URB.TOTL.IN.ZS), [internet use](https://data.worldbank.org/indicator/IT.NET.USER.ZS) and [life expectancy at birth](https://data.worldbank.org/indicator/SP.DYN.LE00.IN). These are population statistics. They cannot predict an individual's lifespan.
- Rise and set estimates assume sea level and an unobstructed horizon. For manual coordinates, select a matching birth time zone. The reference test checks four events against the [US Naval Observatory for New Delhi on 8 April 2024](https://aa.usno.navy.mil/api/rstt/oneday?date=2024-04-08&coords=28.6139,77.2090&tz=5.5). The listed eclipses are global events and may be invisible locally. NASA history milestones use calendar dates.

- Calendar age uses the time zone at birth. The browser supplies the time-zone rules. Elapsed time uses the device clock and ignores leap seconds. An empty time assumes local noon with roughly 12 hours of uncertainty. February 29 is observed on February 28 in shorter years.
- Heartbeats, breaths and sleep are constant-rate examples. The sample heart and breathing rates fall within adult resting ranges listed by [MedlinePlus](https://medlineplus.gov/ency/article/002341.htm). The app does not infer actual medical history.
- Imported steps use only recorded totals, including the whole selected day. Missing days do not contribute to the sum. Use two columns with one unique date per row.

```csv
date,steps
2025-01-01,6250
2025-01-02,7120
```

- [Astronomy Engine](https://github.com/cosinekitty/astronomy) computes vectors and speed. Orbital years use [JPL planetary parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html) and [astronomical units](https://ssd.jpl.nasa.gov/astro_par.html). Distance traveled integrates heliocentric speed with daily midpoint samples.
- tests/horizons.json holds a single [Horizons](https://ssd.jpl.nasa.gov/horizons/) comparison for 2025-01-01 00:00 TDB, using J2000 ecliptic Cartesian AU vectors relative to the Sun. The [Earth query](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27399%27&OBJ_DATA=%27NO%27&MAKE_EPHEM=%27YES%27&EPHEM_TYPE=%27VECTORS%27&CENTER=%27500%4010%27&START_TIME=%272025-01-01%27&STOP_TIME=%272025-01-02%27&STEP_SIZE=%271d%27&OUT_UNITS=%27AU-D%27&VEC_TABLE=%271%27&REF_PLANE=%27ECLIPTIC%27) uses target 399. The other planets use 199, 299, 499, 599, 699, 799 and 899. Maximum angular difference at that one instant was 14.98 arcseconds across the eight planets. This does not establish an error bound for other dates.
- [USGS GeoJSON](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) provides the [M4.5+ past-day feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson). The generated timestamp stays visible, including when the app uses the saved snapshot. Replace data/usgs.json with the raw feed and rebuild to refresh the offline copy.
- Surface and cloud maps come from [NASA Blue Marble](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) by Reto Stöckli and Robert Simmon, NASA GSFC. City lights use [NASA Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). The Moon uses the [NASA CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/) from NASA GSFC, Arizona State University and MIT. These textures are historical composites. Third-party software and font license notices are in assets/NOTICE.txt and embedded in standalone.html.

## Privacy

The new view does not put birth data in its URL. Saving to browser storage is optional. Imported CSV data stays in memory. Earth Now sends a public feed request without personal fields. The Classic form has separate local storage and its explicit share links contain birth details. The footer can clear both views’ saved settings.
