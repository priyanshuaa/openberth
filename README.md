# OpenBerth

[![CI](https://github.com/priyanshuaa/openberth/actions/workflows/ci.yml/badge.svg)](https://github.com/priyanshuaa/openberth/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

A **100% static, zero-dependency** web app to find vacant berths on Indian Railways trains after IRCTC chart preparation for your exact **boarding → destination** segment — including multi-leg **seat-hopping** paths when no single berth is free for the entire trip.

**Live Links:**
- **Cloudflare Pages:** https://openberth.pages.dev
- **GitHub Pages:** https://priyanshuaa.github.io/openberth/

---

## Why OpenBerth?

IRCTC's official chart page has no destination filter and only lists raw vacant segments per class. OpenBerth helps you:

- **Filter by your exact segment:** Separates **Full Journey Vacant Berths** from **Partial Segment Vacant Berths**.
- **Find seat-hopping paths:** Uses Breadth-First Search (BFS) in your browser to find minimum-change, same-class berth combinations from boarding to destination.
- **Run with zero backend:** Requests go directly from your browser to `www.irctc.co.in` using your own IP, avoiding cloud datacenter IP blocks (`HTTP 520`).
- **Try Demo anytime:** Includes clearly labeled synthetic demo data so you can test the Journey Paths planner even when charts are not prepared yet.

---

## How It Works

```mermaid
flowchart LR
    A["Visitor Browser (openberth)"] -->|"GET trnscheduleenquiry (CORS)"| B["IRCTC Schedule"]
    A -->|"POST trainComposition (CORS)"| C["IRCTC Chart & Coaches"]
    A -->|"POST vacantBerth per class (CORS)"| D["IRCTC Vacant Segments"]
    B & C & D --> E["In-Browser Segment Filter & BFS Journey Planner"]
    E --> F["Full Journey + Partial + Seat-Hopping Results"]
```

---

## Quick Start (Local)

Requires **Node.js 18+**. No `npm install` needed.

```bash
git clone https://github.com/priyanshuaa/openberth.git
cd openberth
node scripts/dev-server.mjs
```

Open `http://127.0.0.1:8788` in your browser.

---

## Run Tests

```bash
npm test
```

*(On Windows PowerShell, use `npm.cmd test` if `npm` is blocked by execution policy.)*

---

## Project Structure

```text
openberth/
├── .github/workflows/
│   ├── ci.yml                  # Runs unit tests on every push & PR
│   └── pages.yml               # Deploys public/ to GitHub Pages
├── docs/
│   └── irctc-api-notes.md      # Verified IRCTC endpoint & CORS notes
├── public/
│   ├── index.html              # Minimal, responsive UI
│   ├── styles.css              # Plain, clean styles
│   ├── app.js                  # Browser IRCTC client & UI controller
│   └── lib/
│       ├── irctc-utils.js      # Pure segment-matching & validation helpers
│       └── journey-planner.js  # Pure BFS same-class seat-hopping planner
├── scripts/
│   ├── dev-server.mjs          # Zero-dependency local static server
│   ├── test-unit.mjs           # Unit tests for segment matching & validation
│   └── test-journey-planner.mjs# Unit tests for BFS journey planner
├── CONTRIBUTING.md
├── LICENSE
├── package.json
└── wrangler.toml
```

---

## Disclaimer

OpenBerth fetches public reservation chart data directly from IRCTC's web endpoints for informational purposes only. Chart data is typically available ~4 hours before train departure. Always verify availability before boarding or booking Current Reservation.
