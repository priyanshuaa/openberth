<div align="center">

# OpenBerth

**Find vacant berths on Indian Railways after chart preparation — including seat-hopping paths.**

[Live App](https://openberth.pages.dev) · [GitHub Pages](https://priyanshuaa.github.io/openberth/) · [API Notes](./docs/irctc-api-notes.md) · [MIT License](./LICENSE)

</div>

---

IRCTC's chart page only shows raw vacant segments from a boarding station. OpenBerth adds destination filtering and finds minimum-change **seat-hopping** combinations across coaches when no single berth is free end-to-end.

```text
Train 12951 (MMCT → NDLS)
├── Direct:      1A · H1 #8 (U)              MMCT → NDLS
└── 1 Change:    3A · B11 #26 (MMCT → ST)  →  B3 #44 (ST → NDLS)
```

## Features

| Feature | How it helps |
| :--- | :--- |
| **Segment filtering** | Splits results into **Full Journey** and **Partial Segment** berths |
| **Journey Paths (BFS)** | Suggests same-class berth combinations with the fewest seat changes |
| **Zero backend** | Runs 100% static in your browser using your own IP via IRCTC CORS |
| **Try Demo** | Built-in synthetic dataset to test the planner anytime |

## Run locally

Requires **Node.js 18+**. No dependencies to install.

```bash
git clone https://github.com/priyanshuaa/openberth.git
cd openberth
node scripts/dev-server.mjs
```

Open `http://127.0.0.1:8788` in your browser, or run the unit tests with `npm test`.

## How it stays static

Cloud datacenter IPs (like Cloudflare Workers) get dropped by IRCTC's firewall (`HTTP 520`), whereas IRCTC's chart endpoints allow cross-origin browser requests (`CORS`). OpenBerth fetches schedules and charts directly from the visitor's browser and runs the BFS planner locally in `public/lib/journey-planner.js`.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).
