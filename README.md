<div align="center">

# OpenBerth

**Find vacant berths on Indian Railways after chart preparation — including seat-hopping paths.**

[![Live App](https://img.shields.io/badge/Live_App-openberth.pages.dev-2563eb?style=flat-square)](https://openberth.pages.dev)
[![CI](https://img.shields.io/github/actions/workflow/status/priyanshuaa/openberth/ci.yml?style=flat-square&label=Tests)](https://github.com/priyanshuaa/openberth/actions/workflows/ci.yml)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-059669?style=flat-square)](./package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-d97706?style=flat-square)](./LICENSE)

[Open Live App](https://openberth.pages.dev) · [GitHub Pages](https://priyanshuaa.github.io/openberth/) · [API Notes](./docs/irctc-api-notes.md)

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

> [!NOTE]
> **Why there's no backend:** Cloud datacenter IPs (like Cloudflare Workers) get dropped by IRCTC's firewall (`HTTP 520`), whereas IRCTC's chart endpoints allow cross-origin browser requests (`CORS`). Fetching directly from the visitor's browser uses their own IP and keeps the entire app static.

## Run locally

Requires **Node.js 18+**. No `npm install` needed.

```bash
git clone https://github.com/priyanshuaa/openberth.git
cd openberth
node scripts/dev-server.mjs
```

Open `http://127.0.0.1:8788` in your browser, or run `npm test`.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).
