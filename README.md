<div align="center">

<img src="./assets/openberth-mark.svg" alt="OpenBerth mark" width="76" height="76">

# OpenBerth

### Find your next berth.

A lightweight Indian Railways chart-vacancy finder with segment filtering and multi-leg seat-hopping paths.

[**Open the app**](https://openberth.priyanshuaa.indevs.in/) · [How it works](#how-it-works) · [Run locally](#run-locally) · [Contributing](./CONTRIBUTING.md)

[![Live app](https://img.shields.io/badge/Live-App-0f766e?style=flat-square)](https://openberth.priyanshuaa.indevs.in/)
[![Tests](https://img.shields.io/github/actions/workflow/status/priyanshuaa/openberth/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/priyanshuaa/openberth/actions/workflows/ci.yml)
[![Zero dependencies](https://img.shields.io/badge/dependencies-zero-2563eb?style=flat-square)](./package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-64748b?style=flat-square)](./LICENSE)

</div>

---

<p align="center">
  <img src="./docs/openberth-station.webp" alt="Railway platform photographed by the OpenBerth author" width="100%">
</p>

## What is OpenBerth?

After a train's reservation chart is prepared, OpenBerth helps explore vacant berth segments for a specific **boarding-to-destination journey**.

A berth may be available for only part of a train's route. OpenBerth separates full-journey matches from partial segments and can look for a sequence of same-class berths that covers the journey with the fewest changes.

## What it does

| Feature | Description |
| --- | --- |
| **Train and station search** | Look up a train, journey date, boarding station, and destination. |
| **Full / partial segments** | Separate berths that cover the whole selected journey from those available for only part of it. |
| **Journey paths** | Explore same-class berth combinations with the minimum number of changes. |
| **Demo mode** | Try the planner with a synthetic sample dataset without querying live chart data. |
| **Browser-based** | The static frontend makes chart requests from the visitor's browser; there is no application backend. |

## How it works

1. Enter a train number and journey date.
2. Load the train's station list.
3. Choose the boarding and destination stations.
4. OpenBerth checks chart information and vacant berth segments.
5. Results are matched against the selected route. The journey planner then looks for direct or multi-leg berth paths.

The journey planner's route-matching logic is kept in `public/lib/` and can be tested locally without contacting IRCTC.

## Run locally

**Requirements:** Node.js 18 or later. No package installation is required.

```bash
git clone https://github.com/priyanshuaa/openberth.git
cd openberth
npm run dev
```

Open [http://127.0.0.1:8788](http://127.0.0.1:8788).

Run the local test suite:

```bash
npm test
```

## Project structure

```text
openberth/
├── .github/workflows/   # Automated tests
├── docs/                # Project and API research notes
├── public/              # Static application served by Pages
│   ├── lib/             # Route matching and journey planner
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── scripts/             # Local server and tests
├── package.json
└── wrangler.toml        # Cloudflare Pages configuration
```

## Data and availability

OpenBerth currently reads chart and schedule data from endpoints used by the IRCTC website. These are **internal website endpoints, not an official public developer API**. They may change, become unavailable, time out, or reject requests. Live results therefore depend on IRCTC availability and browser access to those endpoints.

The app does not provide a booking service and does not guarantee that a displayed berth will remain available. Always verify information through official railway channels before making travel decisions.

Technical investigation and sanitised endpoint notes are in [docs/irctc-api-notes.md](./docs/irctc-api-notes.md).

## Contributing

Bug reports, ideas, and pull requests are welcome. Start with [CONTRIBUTING.md](./CONTRIBUTING.md).

## Disclaimer

OpenBerth is an independent, community-built project. It is not affiliated with, endorsed by, or officially connected to Indian Railways or IRCTC. Use it responsibly and follow the applicable website terms and policies.

## License

Released under the [MIT License](./LICENSE).

---

<p align="center">
  <sub>Built for curious railway travellers. Open source, lightweight, and browser-based.</sub>
</p>
