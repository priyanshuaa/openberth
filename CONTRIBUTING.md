# Contributing to OpenBerth

Contributions, bug reports, and test cases are welcome!

## Local Setup

1. Clone the repository:

```bash
git clone https://github.com/priyanshuaa/openberth.git
cd openberth
```

2. Run the local static server (requires Node.js 18+):

```bash
node scripts/dev-server.mjs
```

3. Run all unit tests before opening a pull request:

```bash
npm test
```

## Guidelines

- Keep the frontend plain, fast, and dependency-free (`public/`).
- Keep pure logic in `public/lib/` so it can be tested offline in Node.js without external network calls.
- Never store or log personal passenger data, PNRs, cookies, or tokens.
- Add or update unit tests in `scripts/` when changing segment matching or the journey planner.
