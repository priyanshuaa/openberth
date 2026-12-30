# OpenBerth

A 100% static, zero-dependency web app to find vacant berths on Indian Railways trains after IRCTC chart preparation for a specific **boarding → destination** segment — including multi-leg **seat-hopping** combinations when no single berth is free for the entire trip.

**Live Site:** https://openberth.pages.dev

## How It Works (No Backend Required)

- **100% Client-Side Static App (`public/`):** Runs entirely in the visitor's browser with plain HTML, CSS, and vanilla ES modules.
- **Direct IRCTC Requests (Visitor's Own IP):** Your browser fetches train schedules, chart compositions, and vacant berths directly from `www.irctc.co.in` (using CORS with `bmirak` and `greq` headers), avoiding cloud datacenter IP blocks.
- **In-Browser Journey Planner (`public/lib/journey-planner.js`):** Uses Breadth-First Search (BFS) in the browser to find minimum-change, same-class seat-hopping combinations across vacant segments.
- **Try Demo:** Includes synthetic demo data so anyone can test the interface even when no active chart is prepared.

## Features

- Enter a 5-digit train number to load its route and ordered station list.
- Pick journey date, boarding station, and destination station.
- Separates **Full Journey Vacant Berths** from **Partial Segment Vacant Berths**.
- **Journey Paths** section finds direct berths or same-class seat-hopping legs.
- Queries one class at a time with automatic retry + per-class **Retry** button if IRCTC is slow.

## Run Locally

Requires **Node.js 18+**.

```bash
node scripts/dev-server.mjs
```

Open `http://127.0.0.1:8788` in your browser.

## Run Tests

```bash
npm test
```

*(On Windows PowerShell, use `npm.cmd test` if `npm` is blocked by script execution policy.)*

## Project Structure

- `public/index.html`, `public/styles.css`, `public/app.js` — plain HTML, CSS, and ES module frontend.
- `public/lib/irctc-utils.js` — pure segment-matching and validation helpers.
- `public/lib/journey-planner.js` — segment merging and BFS seat-hopping planner.
- `scripts/dev-server.mjs` — zero-dependency local static server.
- `scripts/test-unit.mjs`, `scripts/test-journey-planner.mjs` — offline unit test suites.
- `docs/irctc-api-notes.md` — documented behaviour of the IRCTC endpoints.

## Deploy Anywhere (Static Hosting)

Because OpenBerth has no backend, you can host the `public/` folder on **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or **Vercel**:

```bash
npx wrangler pages deploy public --project-name openberth
```
