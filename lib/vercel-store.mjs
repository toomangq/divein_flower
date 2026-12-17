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
  await redis.set(KEY_AUTH, record);
}

export async function createSessionToken(authRecord) {
  const redis = getRedis();
  const raw = crypto.randomBytes(24).toString("hex");
  // Sign stateless fallback HMAC too so sessions survive even before Redis session lookup
  const sig = crypto.createHmac("sha256", authRecord.hash).update(raw).digest("hex").slice(0, 24);
  const token = `${raw}.${sig}`;
  if (redis) {
    await redis.set(`${SESSION_PREFIX}${token}`, "1", { ex: 60 * 60 * 24 });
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
  if (!token || !token.includes(".")) return false;
  const redis = getRedis();
  if (redis) {
    const exists = await redis.get(`${SESSION_PREFIX}${token}`);
    if (exists) return true;
  }
  const [raw, sig] = token.split(".");
  if (!raw || !sig) return false;
  const rec = await getAuthRecord();
  const expected = crypto.createHmac("sha256", rec.hash).update(raw).digest("hex").slice(0, 24);
  return sig === expected;
}

export { KEY_PLANTS, KEY_SETTINGS };
