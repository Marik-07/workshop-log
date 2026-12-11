/* Workshop Log — backend.
   A small REST API with no dependencies, built on the node:http module.
   It also serves the frontend, so one deployed service covers both.

   Endpoints:
     GET    /api/health
     GET    /api/entries            (optional ?workshop=Frontend)
     POST   /api/entries            { workshop, title, tags[], status }
     DELETE /api/entries/:id
*/

const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data.json");
const PUBLIC_DIR = path.join(__dirname, "..", "frontend");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

/* ---------- data ---------- */

async function readEntries() {
  try {
    return JSON.parse(await fsp.readFile(DATA_FILE, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

async function writeEntries(entries) {
  await fsp.writeFile(DATA_FILE, JSON.stringify(entries, null, 2) + "\n");
}

/* ---------- helpers ---------- */

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(body);
}

function readBody(req, limit = 100 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > limit) {
        reject(new Error("body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error("body is not valid json"));
      }
    });
    req.on("error", reject);
  });
}

function validate(input) {
  const errors = [];
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const workshop = typeof input.workshop === "string" ? input.workshop.trim() : "";

  if (!workshop) errors.push("workshop is required");
  if (!title) errors.push("title is required");
  if (title.length > 200) errors.push("title must be 200 characters or fewer");

  const status = input.status === "in-progress" ? "in-progress" : "done";
  const tags = Array.isArray(input.tags)
    ? input.tags
        .filter((t) => typeof t === "string")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12)
    : [];

  return { errors, entry: { workshop, title, tags, status } };
}

/* ---------- static files ---------- */

function serveStatic(req, res, urlPath) {
  const relative = urlPath === "/" ? "index.html" : decodeURIComponent(urlPath.slice(1));
  const target = path.join(PUBLIC_DIR, relative);

  // keep requests inside the public directory
  if (!target.startsWith(PUBLIC_DIR + path.sep) && target !== PUBLIC_DIR) {
    return sendJson(res, 403, { error: "forbidden" });
  }

  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("not found");
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(target)] || "application/octet-stream",
      "Content-Length": stat.size,
    });
    fs.createReadStream(target).pipe(res);
  });
}

/* ---------- router ---------- */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const { pathname } = url;

  if (req.method === "OPTIONS") return sendJson(res, 204, {});

  try {
    if (pathname === "/api/health") {
      return sendJson(res, 200, { status: "ok", uptime: Math.round(process.uptime()) });
    }

    if (pathname === "/api/entries" && req.method === "GET") {
      const entries = await readEntries();
      const workshop = url.searchParams.get("workshop");
      return sendJson(res, 200, workshop ? entries.filter((e) => e.workshop === workshop) : entries);
    }

    if (pathname === "/api/entries" && req.method === "POST") {
      const input = await readBody(req);
      const { errors, entry } = validate(input);
      if (errors.length) return sendJson(res, 400, { errors });

      const saved = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...entry };
      const entries = await readEntries();
      entries.unshift(saved);
      await writeEntries(entries);
      return sendJson(res, 201, saved);
    }

    if (pathname.startsWith("/api/entries/") && req.method === "DELETE") {
      const id = decodeURIComponent(pathname.slice("/api/entries/".length));
      const entries = await readEntries();
      const left = entries.filter((e) => e.id !== id);
      if (left.length === entries.length) return sendJson(res, 404, { error: "no such entry" });
      await writeEntries(left);
      return sendJson(res, 200, { deleted: id });
    }

    if (pathname.startsWith("/api/")) {
      return sendJson(res, 404, { error: "unknown endpoint" });
    }

    return serveStatic(req, res, pathname);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Workshop Log API listening on http://localhost:${PORT}`);
});
