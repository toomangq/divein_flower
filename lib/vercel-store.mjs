import crypto from "node:crypto";
import { Redis } from "@upstash/redis";

const KEY_PLANTS = "divein:plants:v1";
const KEY_SETTINGS = "divein:settings:v1";
const KEY_AUTH = "divein:auth:v1";
const SESSION_PREFIX = "divein:session:";

let _redis = null;

export function getRedis() {
  if (_redis) return _redis;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  _redis = new Redis({ url, token });
  return _redis;
}

export function hashPassword(password, salt) {
  return crypto.createHash("sha256").update(`${salt}:${password}`).digest("hex");
}

export function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
  } catch {
    return false;
  }
}

export async function getAuthRecord() {
  const redis = getRedis();
  if (redis) {
    const saved = await redis.get(KEY_AUTH);
    if (saved && saved.salt && saved.hash) return saved;
  }
  const envDefault = process.env.ADMIN_INITIAL_PASSWORD || "divein1234";
  const salt = "divein-initial-salt";
  const record = {
    salt,
    hash: hashPassword(envDefault, salt),
    version: 1,
    isDefault: !process.env.ADMIN_INITIAL_PASSWORD
  };
  if (redis) {
    await redis.set(KEY_AUTH, record);
  }
  return record;
}

export async function saveAuthRecord(record) {
  const redis = getRedis();
  if (!redis) throw new Error("Upstash Redis 저장소가 아직 연결되지 않았습니다.");
  const next = { ...record, version: Date.now() };
  await redis.set(KEY_AUTH, next);
  return next;
}

export async function createSessionToken(authRecord) {
  const redis = getRedis();
  const raw = crypto.randomBytes(24).toString("hex");
  const ver = String(authRecord.version || 1);
  const exp = String(Date.now() + 1000 * 60 * 60 * 24);
  const payload = `${raw}.${ver}.${exp}`;
  const sig = crypto.createHmac("sha256", authRecord.hash).update(payload).digest("hex").slice(0, 24);
  const token = `${payload}.${sig}`;
  if (redis) {
    await redis.set(`${SESSION_PREFIX}${token}`, ver, { ex: 60 * 60 * 24 });
  }
  return token;
}

export async function revokeSessionToken(token) {
  const redis = getRedis();
  if (redis && token) {
    await redis.del(`${SESSION_PREFIX}${token}`);
  }
}

export async function isAuthorizedRequest(request) {
  const token = request.headers.get("x-admin-token") || "";
  const parts = token.split(".");
  if (parts.length !== 4) return false;
  const [raw, ver, expStr, sig] = parts;
  if (!raw || !ver || !expStr || !sig) return false;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const rec = await getAuthRecord();
  const currentVer = String(rec.version || 1);
  if (ver !== currentVer) return false;

  const expected = crypto
    .createHmac("sha256", rec.hash)
    .update(`${raw}.${ver}.${expStr}`)
    .digest("hex")
    .slice(0, 24);
  if (!safeEqualHex(sig, expected)) return false;

  // When Redis is connected, require an active session key (enforces logout revocation!)
  const redis = getRedis();
  if (redis) {
    const storedVer = await redis.get(`${SESSION_PREFIX}${token}`);
    return String(storedVer || "") === currentVer;
  }

  return true;
}

export function getBlobToken() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  const key = Object.keys(process.env).find((k) => k.endsWith("_READ_WRITE_TOKEN") && process.env[k]);
  return key ? process.env[key] : "";
}

export { KEY_PLANTS, KEY_SETTINGS };
