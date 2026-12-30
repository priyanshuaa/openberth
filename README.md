# OpenBerth

Find vacant berths on Indian Railways trains after chart preparation for your exact boarding-to-destination segment.

- **Live:** https://openberth.pages.dev
- **GitHub Pages:** https://priyanshuaa.github.io/openberth/

## What it does

IRCTC's chart page doesn't let you filter by destination or see seat-hopping combinations across coaches. OpenBerth runs in your browser and:

- Loads the train's route so you can pick a boarding and destination station.
- Splits results into **Full Journey** (one berth all the way) and **Partial Segment** vacancies.
- Runs an in-browser BFS planner (**Journey Paths**) to suggest minimum-change, same-class seat-hopping options when no single berth is free for the whole trip.
- Includes a **Try Demo** mode with synthetic data so you can test the planner even when charts aren't prepared yet.

## Why there's no backend

IRCTC drops requests coming from cloud datacenter IPs (`HTTP 520` on Cloudflare Workers/Pages), but its chart endpoints allow cross-origin browser requests (`CORS`). Fetching directly from the visitor's browser uses their own IP and keeps the entire app static.

More details on the endpoints and headers are in [docs/irctc-api-notes.md](./docs/irctc-api-notes.md).

## Run locally

Requires Node.js 18+.

```bash
git clone https://github.com/priyanshuaa/openberth.git
cd openberth
node scripts/dev-server.mjs
```

Open `http://127.0.0.1:8788`.

## Tests

```bash
npm test
```

## License

[MIT](./LICENSE)
