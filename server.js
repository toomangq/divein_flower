// DIVE IN FLOWER — Zero-Dependency Local Server + Plant CMS API + Admin Auth
// Run: node server.js  (serves http://localhost:3000)

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const PORT = process.env.PORT || 3000;
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "plants.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const AUTH_FILE = path.join(DATA_DIR, "admin-auth.json");
const UPLOAD_DIR = path.join(ROOT, "uploads");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Active in-memory admin session tokens
const activeTokens = new Set();

function hashPassword(password, salt) {
  return crypto.createHash("sha256").update(`${salt}:${password}`).digest("hex");
}

function getAuthRecord() {
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, "utf8"));
      if (parsed && parsed.salt && parsed.hash) return parsed;
    } catch (_) {}
  }
  // Initialize default password ("divein1234")
  const salt = crypto.randomBytes(16).toString("hex");
  const record = {
    salt,
    hash: hashPassword("divein1234", salt),
    isDefault: true
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), "utf8");
  return record;
}

function isAuthorized(req) {
  const token = req.headers["x-admin-token"];
  return typeof token === "string" && activeTokens.has(token);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};

function readBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  let urlPath = "/";
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch {
    res.writeHead(400);
    res.end("Bad Request");
    return;
  }

  // API: GET /api/auth/status
  if (urlPath === "/api/auth/status" && req.method === "GET") {
    const rec = getAuthRecord();
    sendJson(res, 200, {
      authenticated: isAuthorized(req),
      isDefault: !!rec.isDefault
    });
    return;
  }

  // API: POST /api/auth/login
  if (urlPath === "/api/auth/login" && req.method === "POST") {
    try {
      const { password } = JSON.parse(await readBody(req, 4096));
      const rec = getAuthRecord();
      const attempt = hashPassword(String(password || ""), rec.salt);
      if (attempt !== rec.hash) {
        sendJson(res, 401, { ok: false, error: "비밀번호가 올바르지 않습니다." });
        return;
      }
      const token = crypto.randomBytes(24).toString("hex");
      activeTokens.add(token);
      sendJson(res, 200, { ok: true, token, isDefault: !!rec.isDefault });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  // API: POST /api/auth/logout
  if (urlPath === "/api/auth/logout" && req.method === "POST") {
    const token = req.headers["x-admin-token"];
    if (token) activeTokens.delete(token);
    sendJson(res, 200, { ok: true });
    return;
  }

  // API: POST /api/auth/change-password
  if (urlPath === "/api/auth/change-password" && req.method === "POST") {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { ok: false, error: "인증이 필요합니다." });
      return;
    }
    try {
      const { currentPassword, newPassword } = JSON.parse(await readBody(req, 4096));
      if (!newPassword || String(newPassword).length < 4) {
        sendJson(res, 400, { ok: false, error: "새 비밀번호는 4자 이상이어야 합니다." });
        return;
      }
      const rec = getAuthRecord();
      if (hashPassword(String(currentPassword || ""), rec.salt) !== rec.hash) {
        sendJson(res, 401, { ok: false, error: "현재 비밀번호가 일치하지 않습니다." });
        return;
      }
      const newSalt = crypto.randomBytes(16).toString("hex");
      const updated = {
        salt: newSalt,
        hash: hashPassword(String(newPassword), newSalt),
        isDefault: false
      };
      fs.writeFileSync(AUTH_FILE, JSON.stringify(updated, null, 2), "utf8");
      // Revoke all old sessions and issue a fresh token for this session
      activeTokens.clear();
      const newToken = crypto.randomBytes(24).toString("hex");
      activeTokens.add(newToken);
      sendJson(res, 200, { ok: true, token: newToken });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  // API: GET /api/settings (public read — current site season)
  if (urlPath === "/api/settings" && req.method === "GET") {
    let settings = { season: "auto" };
    if (fs.existsSync(SETTINGS_FILE)) {
      try {
        settings = { ...settings, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")) };
      } catch (_) {}
    }
    sendJson(res, 200, settings);
    return;
  }

  // API: PUT /api/settings (admin protected)
  if (urlPath === "/api/settings" && req.method === "PUT") {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "관리자 인증이 필요합니다." });
      return;
    }
    try {
      const body = JSON.parse(await readBody(req, 65536));
      let existing = { season: "auto" };
      if (fs.existsSync(SETTINGS_FILE)) {
        try { existing = JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")); } catch (_) {}
      }
      const allowed = ["auto", "spring", "summer", "autumn", "winter"];
      const next = { ...existing, updatedAt: Date.now() };
      if (body.season !== undefined) {
        next.season = allowed.includes(body.season) ? body.season : "auto";
      }
      if (body.activeCurationId !== undefined) {
        next.activeCurationId = body.activeCurationId === null ? "" : String(body.activeCurationId);
      }
      if (Array.isArray(body.curations)) {
        next.curations = body.curations;
      }
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2), "utf8");
      sendJson(res, 200, { ok: true, settings: next });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // API: GET /api/plants (public read)
  if (urlPath === "/api/plants" && req.method === "GET") {
    if (fs.existsSync(DATA_FILE)) {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      fs.createReadStream(DATA_FILE).pipe(res);
    } else {
      sendJson(res, 200, []);
    }
    return;
  }

  // API: POST /api/plants (admin protected — create or upsert 1 plant)
  if (urlPath === "/api/plants" && req.method === "POST") {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "관리자 인증이 필요합니다." });
      return;
    }
    try {
      const incoming = JSON.parse(await readBody(req));
      if (!incoming || !incoming.title) return sendJson(res, 400, { error: "올바른 식물 데이터가 아닙니다." });
      const list = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : [];
      const entry = { ...incoming, id: String(incoming.id || Date.now()), createdAt: incoming.createdAt || Date.now() };
      const idx = list.findIndex((p) => String(p.id) === String(entry.id));
      if (idx >= 0) list[idx] = { ...list[idx], ...entry };
      else list.unshift(entry);
      fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), "utf8");
      sendJson(res, 200, { ok: true, plant: entry, count: list.length });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // API: PATCH /api/plants (admin protected — update 1 plant)
  if (urlPath === "/api/plants" && req.method === "PATCH") {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "관리자 인증이 필요합니다." });
      return;
    }
    try {
      const { id, updates } = JSON.parse(await readBody(req));
      const list = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : [];
      const idx = list.findIndex((p) => String(p.id) === String(id));
      if (idx === -1) return sendJson(res, 404, { error: "해당 식물을 찾을 수 없습니다." });
      list[idx] = { ...list[idx], ...updates, id: list[idx].id };
      fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), "utf8");
      sendJson(res, 200, { ok: true, plant: list[idx], count: list.length });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // API: DELETE /api/plants (admin protected — delete 1 plant)
  if (urlPath === "/api/plants" && req.method === "DELETE") {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "관리자 인증이 필요합니다." });
      return;
    }
    try {
      const qUrl = new URL(req.url, "http://localhost");
      const id = qUrl.searchParams.get("id");
      const list = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : [];
      const next = list.filter((p) => String(p.id) !== String(id));
      fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 2), "utf8");
      sendJson(res, 200, { ok: true, count: next.length });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // API: PUT /api/plants (admin protected — bulk replace)
  if (urlPath === "/api/plants" && req.method === "PUT") {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "관리자 인증이 필요합니다." });
      return;
    }
    try {
      const body = await readBody(req);
      const parsed = JSON.parse(body);
      if (!Array.isArray(parsed)) return sendJson(res, 400, { error: "Expected array" });
      fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), "utf8");
      sendJson(res, 200, { ok: true, count: parsed.length });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // API: POST /api/upload (admin protected)
  if (urlPath === "/api/upload" && req.method === "POST") {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "관리자 인증이 필요합니다." });
      return;
    }
    try {
      const body = await readBody(req);
      const { dataUrl, filename } = JSON.parse(body);
      const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl || "");
      if (!match) return sendJson(res, 400, { error: "Invalid image data URL" });
      const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
      const safeBase = String(filename || "plant")
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 28) || "plant";
      const finalName = `${Date.now()}_${safeBase}.${ext}`;
      const fullPath = path.join(UPLOAD_DIR, finalName);
      fs.writeFileSync(fullPath, Buffer.from(match[2], "base64"));
      sendJson(res, 200, { ok: true, url: `uploads/${finalName}` });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // Static file serving (block direct download of sensitive/server files, case-insensitive for Windows NTFS)
  let relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const safePath = path.resolve(ROOT, relPath);
  const relLower = relPath.replace(/\\/g, "/").toLowerCase();
  const baseLower = path.basename(safePath).toLowerCase();
  const blockedNames = new Set([
    "admin-auth.json",
    "server.js",
    "package.json",
    "package-lock.json",
    "vercel.json",
    ".vercelignore",
    ".gitignore"
  ]);
  if (
    (safePath !== ROOT && !safePath.startsWith(ROOT + path.sep)) ||
    blockedNames.has(baseLower) ||
    baseLower.startsWith(".env") ||
    relLower.startsWith("lib/") ||
    relLower.startsWith("api/") ||
    relLower.startsWith(".git/")
  ) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    const stream = fs.createReadStream(safePath);
    stream.on("error", () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    stream.pipe(res);
  } else {
    res.writeHead(404);
    res.end("Not Found");
  }
});

server.listen(PORT, () => {
  console.log(`DIVE IN FLOWER running at http://localhost:${PORT}`);
  console.log(`Admin Publishing Studio: http://localhost:${PORT}/admin.html`);
});
