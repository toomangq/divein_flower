import { getClientIp, getRedis, isAuthorizedRequest } from "../lib/vercel-store.mjs";

const KEY_STATS_TOTAL = "divein:stats:total";
const KEY_STATS_DAY_PREFIX = "divein:stats:day:";
const BOT_UA_PATTERN = /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|kakaotalk-scrap|headless|lighthouse|pingdom|uptime|curl|wget|python-requests/i;

function getKstDateKey() {
  // Korea Standard Time (UTC+9, no DST)
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function GET(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ ok: false, error: "관리자 인증이 필요합니다." }, { status: 401 });
    }
    const redis = getRedis();
    const todayKey = getKstDateKey();
    if (!redis) {
      return Response.json(
        { ok: true, total: 0, today: 0, date: todayKey },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const [totalRaw, todayRaw] = await Promise.all([
      redis.get(KEY_STATS_TOTAL),
      redis.get(`${KEY_STATS_DAY_PREFIX}${todayKey}`)
    ]);

    return Response.json(
      {
        ok: true,
        total: Number(totalRaw) || 0,
        today: Number(todayRaw) || 0,
        date: todayKey
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/stats error:", err);
    return Response.json({ ok: false, error: "방문자 통계 조회 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const ua = request.headers.get("user-agent") || "";
    if (!ua || BOT_UA_PATTERN.test(ua)) {
      return Response.json({ ok: true, counted: false }, { headers: { "Cache-Control": "no-store" } });
    }

    const redis = getRedis();
    if (!redis) {
      return Response.json({ ok: true, counted: false }, { headers: { "Cache-Control": "no-store" } });
    }

    // Light anti-spam guard per IP (max 30 counted visits per hour)
    const ip = getClientIp(request);
    if (ip && ip !== "unknown") {
      const rlKey = `divein:rl:visit:${ip}`;
      const hits = await redis.incr(rlKey);
      if (hits === 1) {
        await redis.expire(rlKey, 3600);
      } else if (hits > 30) {
        const ttl = await redis.ttl(rlKey);
        if (ttl < 0) await redis.expire(rlKey, 3600);
        return Response.json({ ok: true, counted: false }, { headers: { "Cache-Control": "no-store" } });
      }
    }

    const todayKey = getKstDateKey();
    const dayRedisKey = `${KEY_STATS_DAY_PREFIX}${todayKey}`;
    const [, dayCount] = await Promise.all([
      redis.incr(KEY_STATS_TOTAL),
      redis.incr(dayRedisKey)
    ]);
    if (dayCount === 1) {
      await redis.expire(dayRedisKey, 60 * 60 * 24 * 45);
    }

    return Response.json({ ok: true, counted: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("POST /api/stats error:", err);
    return Response.json({ ok: false }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
