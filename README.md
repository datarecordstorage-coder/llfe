# Life Engine

[Explore Life Engine](https://datarecordstorage-coder.github.io/llfe/) with your birth date, or open the sample profile. The 14 chapters cover calendar age, modeled body counters, orbital motion, world statistics, the birth sky, history and future milestones.

## How to explore

- Enter a date from 1900 onward. Add the local birth time and the time zone at birth for more precise results. Open **Birth sky** and choose a city or coordinates for local rise and set times. A city uses its own time zone. Manual coordinates use the time zone from the birth profile.
- Scroll, use the arrow keys, or open **Chapters**. Drag the models to rotate them. Open the caption for a full-screen view with zoom, reset and pause controls. In the solar system chapter, tap a planet to see its orbital age. Select **Close-up** to inspect a textured globe and compare the mean radius and orbital period across all eight planets. The motion control respects the reduced motion preference. Devices without WebGL2 get stills of the 3D scenes. The detailed Earth view also supports a software globe.
- Inspect the charts using touch, a pointer or the arrow keys. Expand a chart to step through individual values and see the sample range. They show estimated beats over 12 seconds, Earth's speed through an orbit, historical population and lunar illumination.
- Drag the chapter control on small screens to move through the story. In Life in weeks, the gold marker picks out one elapsed seven-day interval, beginning at the birth instant. The display covers up to 5,200 weeks. A selected week survives a reload in the same tab.
- On the Moon chart, select a half-day sample to update the 3D terminator, distance and percentage lit. Use **Back to birth** to return to the initial instant. The history timeline selects the event closest to your birth from 33 published spaceflight milestones.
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
- `npm run test:stress` repeats a touch journey in Chrome under 4× CPU throttling. It reports both browser frame ticks and 3D submissions during navigation, plus cold-start tasks. This simulation uses the computer’s GPU. It cannot certify performance on a phone.
- `npm run test:motion` measures WebGL frame submissions in Chrome across all 15 scenes. It logs frame timing and long tasks after date submission, then checks that pausing stops rendering. Set `PHONE=1` for a touch viewport at pixel ratio 2. These are device-specific measurements. They exclude startup and cannot measure physical display scanout.
- Where supported, the cover runs WebGL on a worker and transfers the rendered frames to the page. The build includes a main-thread fallback and still images. A second worker prepares DNA and neuron geometry, lunar observations and the daily orbit integral. Keep `assets/clock.js` and `assets/prep.js` alongside `assets/life.js`.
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

- Monthly global surface temperature anomalies are from [NASA GISTEMP v4](https://data.giss.nasa.gov/gistemp/) and use the 1951–1980 average for each calendar month. The included data begin in 1900. Missing months remain unavailable. The app never interprets a global statistic as local weather.
- The nearest reported fireball is selected by absolute time difference from [JPL CNEOS observations](https://cneos.jpl.nasa.gov/fireballs/). This release includes 1,074 events. Observations are incomplete. The event time is peak brightness UTC, and energy is an estimated TNT equivalent. Results outside the recorded interval remain unavailable. A missing birth time limits the precision of a match.
- Rebuild the snapshots with `node art/observations.mjs <csv-path> <json-path>` using the [NASA monthly global temperature CSV](https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv) and [NASA/JPL Fireball Data API JSON](https://ssd-api.jpl.nasa.gov/fireball.api?sort=date). Rerun the tests, build and standalone commands after an update.
- The world chapter also compares a single calendar month across years. The 573 monthly global carbon dioxide means and uncertainty estimates cover January 1979 to September 2026. Credit goes to Xin Lan and the [NOAA Global Monitoring Laboratory](https://gml.noaa.gov/ccgg/trends/global.html) cooperative network. These are CO₂ mole fractions in dry air in ppm. The measurements may be revised. Rebuild with `node art/atmosphere.mjs <path-to-co2_mm_gl.txt>` using [NOAA’s global series](https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_gl.txt). The archive uses the average and average_unc columns and stores hundredths of a ppm.
- The 55 historical comparisons use published mission dates, including [NASA’s 60 Moments](https://www.nasa.gov/specials/timeline/) and the [ISRO timeline](https://www.isro.gov.in/Timeline.html), and calendar days relative to your birth date. Each event links to its source. This is a curated selection. The telescope model depicts Webb throughout the timeline.
- The Sun and seven planets use [Solar System Scope textures](https://www.solarsystemscope.com/textures/) from INOVE under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The maps are wrapped on spheres with simulated shading and rotation. Ring appearance, relative sizes and camera motion are illustrative. Mean radii use [JPL physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html). The lunar surface uses the NASA CGI Moon Kit albedo and elevation maps with simulated relief. The view illustrates a geocentric phase. Local orientation and libration are approximate.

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

The new view does not put birth data in its URL. Reloads in the same tab restore the main profile, chapter and selected controls through session storage when available. Only the Remember option stores a profile for later visits. **Chapters → Clear my data** removes saved settings and clears the current session. The comparison profile and imported CSV totals stay in memory. Earth Now sends a public feed request without personal fields. The Classic form has separate local storage and its explicit share links contain birth details. The footer can clear both views’ saved settings.
