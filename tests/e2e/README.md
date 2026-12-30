# E2E tests

Playwright scenarios for public user journeys live in this directory. Tests use
the production builds of the web application and API and a separate
`kuda_krym_e2e` PostgreSQL database.

Do not point `E2E_DATABASE_URL` at a development or production database because
the E2E setup applies migrations and replaces seed data.

See docs/web-performance.md for image delivery and tablet regression coverage.

## Covered journeys

- filtering the published beach catalog by region;
- loading coastal forecast locations grouped by region;
- opening a coastal location from the catalog;
- rendering a seven-day coastal forecast;
- rendering verified media and a seven-day forecast on a beach page;
- submitting recommendation preferences and rendering a validated result;
- comparing selected beaches and opening their detail pages;
- selecting the best dates for one coastal location, retaining both search forms and opening the matching forecast date;
- setting and resetting personal water, wave and wind limits in both searches, checking their validation, persistence and mobile accessibility;
- detecting WCAG A/AA violations on key public pages;
- skipping repeated navigation with the keyboard and identifying the current section.

External map tiles are blocked during catalog scenarios. The recommendation
scenario intercepts its API response. Weather and marine scenarios use a local
upstream fixture server, so the smoke suite does not depend on Open-Meteo or
OSRM availability.

## Local run

Create the `kuda_krym_e2e` database in the local PostgreSQL instance, then run:

```powershell
npm run test:e2e:install
npm run test:e2e
```

The default connection is
`postgresql://postgres:postgres@127.0.0.1:5432/kuda_krym_e2e?schema=public`.
Set `E2E_DATABASE_URL` when the local credentials or port differ. The database
name must end with `_e2e`; otherwise the safety check stops the run.

Playwright builds both applications, applies migrations, replaces seed data,
starts the production API and web servers, and runs Chromium plus tablet regressions
in Chromium and WebKit. Set NEXT_PUBLIC_YANDEX_MAPS_API_KEY=e2e-test-key before
building to also verify provider initialization using the intercepted map fixture. Open the latest
HTML report with:

```powershell
npm run test:e2e:report
```

CI also starts separate fixture modes after the main suite (without rebuilding):

```powershell
$env:E2E_CURRENT_UNAVAILABLE="1"
npm exec -- playwright test current-weather-fallback.spec.ts --project=chromium
Remove-Item Env:E2E_CURRENT_UNAVAILABLE
$env:E2E_MARINE_UNAVAILABLE="1"
npm exec -- playwright test marine-outage.spec.ts --project=chromium
Remove-Item Env:E2E_MARINE_UNAVAILABLE
```

Run modes sequentially: each starts its own fixture/API/web servers. Keep both
flags unset for the normal suite. Real upstream availability is checked separately
by `npm run validate:weather`, not by these deterministic scenarios.

Custom sea-condition warnings can be checked with a five-metre wave fixture:

```powershell
$env:E2E_STRONG_WAVES="1"
npm exec -- playwright test sea-conditions.spec.ts --grep "five-metre" --workers=1
Remove-Item Env:E2E_STRONG_WAVES
```

Run the normal personal-condition scenarios with this flag unset.
