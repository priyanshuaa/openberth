/**
 * Zero-dependency static local dev server for OpenBerth.
 * Serves files from public/ for local browser testing.
 * Usage: node scripts/dev-server.mjs [port]
 */

import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");
const PORT = Number(process.argv[2] || 8788);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    const relPath = reqUrl.pathname === "/" ? "index.html" : reqUrl.pathname.replace(/^\/+/, "");
    const safePath = path.normalize(path.join(PUBLIC_DIR, relPath));

    if (!safePath.startsWith(PUBLIC_DIR)) {
      res.statusCode = 403;
      res.end("Forbidden");
      return;
    }

    const content = await fs.readFile(safePath);
    const ext = path.extname(safePath);
    res.statusCode = 200;
    res.setHeader("content-type", MIME_TYPES[ext] || "application/octet-stream");
    res.end(content);
  } catch (err) {
    res.statusCode = err?.code === "ENOENT" ? 404 : 500;
    res.end(err?.code === "ENOENT" ? "Not Found" : "Internal Server Error");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`OpenBerth static server running at http://127.0.0.1:${PORT}`);
});
