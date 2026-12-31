# E2E tests

Playwright scenarios for public user journeys live in this directory. Tests use
the production builds of the web application and API and a separate
`kuda_krym_e2e` PostgreSQL database.

Do not point `E2E_DATABASE_URL` at a development or production database because
the E2E setup applies migrations and replaces seed data.

See [web performance](../../docs/development/web-performance.md) for image delivery and tablet regression coverage.

## Covered journeys

- filtering the published beach catalog by region;
- loading coastal forecast locations grouped by region;
- opening a coastal location from the catalog;
- rendering a seven-day coastal forecast;
- rendering verified media and a seven-day forecast on a beach page;
- submitting recommendation preferences and rendering a validated result;
- comparing selected beaches and opening their detail pages;
- selecting the best dates for one coastal location, retaining both search forms and opening the matching forecast date;
- setting and resetting personal air and water temperature, wave, wind and dry-weather limits in both searches, checking their validation, persistence and mobile accessibility;
- detecting WCAG A/AA violations on key public pages;
- skipping repeated navigation with the keyboard and identifying the current section.

External map tiles are blocked during catalog scenarios. The recommendation
scenario intercepts its API response. Weather and marine scenarios use a local
upstream fixture server, so the smoke suite does not depend on Open-Meteo or
OSRM availability.
