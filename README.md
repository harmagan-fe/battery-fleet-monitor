# Battery Fleet Monitor

A small full-stack dashboard that watches a fleet of 36 batteries: live temperature, voltage, state of charge and state of health, with history charts and alerts.

**The data is simulated.** There is no real hardware behind it, and the alert limits are demo values, not taken from a datasheet.

![Fleet overview with status counts, filters and a sortable list](docs/fleet.png)

| Battery detail                                                | Alerts                                                     |
| ------------------------------------------------------------- | ---------------------------------------------------------- |
| ![Charts with alert limits for one battery](docs/battery.png) | ![Active alerts with acknowledge buttons](docs/alerts.png) |

## Run it

With Docker:

```sh
docker compose up --build
```

Open <http://localhost:3000>. The first start creates 24 hours of history, so the charts are not empty.

For development, you need Node.js 22.18 or newer:

```sh
docker compose up -d db   # or any PostgreSQL 14+, see .env.example
npm install
npm run dev               # open http://localhost:5173
```

## What it does

- **Fleet overview:** status counts, search, filters and sorting. The view is stored in the URL.
- **Battery detail:** four charts over 1, 6 or 24 hours with the alert limits drawn in. Each chart has a table with the same data.
- **Alerts:** opened when a value crosses a limit, raised to critical if it gets worse, resolved when it recovers. Users can acknowledge them.
- **Live updates:** the header shows the connection state. The app reconnects by itself, and updates can be paused.

## How it works

```mermaid
flowchart LR
  S[Simulator] -->|reading per battery, every 3 s| I[Ingest and alert rules]
  I -->|one transaction| P[(PostgreSQL)]
  P --> A[REST API]
  P --> E[Live stream]
  A --> W[React app]
  E -->|Server-Sent Events| W
```

| Folder   | Content                                              |
| -------- | ---------------------------------------------------- |
| `shared` | TypeScript types of the API, used by both sides      |
| `server` | Fastify API, simulator, alert rules, SQL migrations  |
| `web`    | React app built with Vite                            |
| `e2e`    | Playwright tests, including axe accessibility checks |

### API

| Method and path                                     | Purpose                                      |
| --------------------------------------------------- | -------------------------------------------- |
| `GET /api/batteries`                                | All batteries with status and latest reading |
| `GET /api/batteries/:id`                            | One battery and its alert limits             |
| `GET /api/batteries/:id/readings?range=1h\|6h\|24h` | Averaged history                             |
| `GET /api/alerts?state=&batteryId=&limit=`          | Alerts, newest first                         |
| `POST /api/alerts/:id/acknowledge`                  | Acknowledge an alert, safe to repeat         |
| `GET /api/stream`                                   | Live events                                  |
| `GET /api/health`                                   | Checks the database connection               |

Errors always look like `{ "error": { "code": "...", "message": "..." } }`.

## Decisions

**Fastify instead of Express.** It validates requests from a schema, derives the TypeScript types from the same schema, and can be tested without opening a port. With Express, each of these needs an extra library.

**Server-Sent Events instead of WebSocket.** Data only flows from server to browser. The one user action, acknowledging, is a normal POST. SSE is plain HTTP, so it needs no extra protocol or library. WebSocket would be the better choice if the browser also had to send a stream of messages.

**Own reconnect logic.** The browser's `EventSource` reconnects after a dropped connection, but gives up after an HTTP error such as a 502 during a restart. The app retries with growing delays, detects silent connections, and reloads its data after a reconnect because missed events are gone.

**Status comes from alerts.** A battery's status is its worst unresolved alert, so the list and the alerts page cannot disagree. An alert resolves only once the value is clearly back in range, which stops it from flickering around the limit. A partial unique index guarantees one unresolved alert per battery and metric.

**Plain SQL instead of an ORM.** There are few queries, and the interesting ones (latest row per battery, averages per time bucket) are clearer in SQL.

**Averages are calculated in the database.** A chart gets around 70 to 120 points for any range, instead of up to 28,800 raw rows for 24 hours. The cost: a short spike can disappear in an average. The alert rules check every raw reading, so they still catch it.

**A hand-written SVG chart.** The app needs one chart type, so a small component replaces a chart library.

## Accessibility

- Every action works with the keyboard, with visible focus. Focus moves to the heading after navigation and to the result after acknowledging.
- Status is shown with text and a distinct icon shape, not only color.
- Live updates can be paused, because moving content can be hard to read or use.
- axe runs on all three pages in light and dark mode. Automated checks find only part of all problems, and the app has not been tested with a screen reader yet.

## Tests

```sh
npm run lint
npm run typecheck
npm test                          # Vitest: rules, simulator, API with a real database, React
npx playwright install chromium   # once
npm run build && npm run test:e2e
```

The tests need PostgreSQL. `docker compose up -d db` creates the databases `bfm_test` and `bfm_e2e` for them. Both are wiped on every run.

## Known limits

- No login. Anyone who can open the app can acknowledge alerts, so do not put it on a public server as it is.
- The simulator runs inside the API process, so only one server instance can run. Real devices would send data through a message broker to a separate service.
- Readings are deleted after 24 hours. A larger fleet would need table partitions or a time-series extension.

## About this project

Built as a portfolio project with an AI assistant (Claude), which wrote the first version of the code.

## License

[MIT](LICENSE)
