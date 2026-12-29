import { getRedis, isAuthorizedRequest, KEY_SETTINGS } from "../lib/vercel-store.mjs";

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const isFresh = url.searchParams.has("fresh");
    const headers = isFresh
      ? { "Cache-Control": "no-store" }
      : { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=120" };
    const redis = getRedis();
    if (!redis) {
      return Response.json({ season: "auto" }, { headers });
    }
    const settings = await redis.get(KEY_SETTINGS);
    return Response.json(settings && settings.season ? settings : { season: "auto" }, { headers });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return Response.json({ season: "auto" });
  }
}

export async function PUT(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ error: "관리자 인증이 필요합니다." }, { status: 401 });
    }
    const redis = getRedis();
    if (!redis) {
      return Response.json(
        { error: "Vercel Storage에서 Upstash Redis를 먼저 연결해 주세요." },
        { status: 503 }
      );
    }
    const body = await request.json();
    const allowed = ["auto", "spring", "summer", "autumn", "winter"];
    const season = allowed.includes(body.season) ? body.season : "auto";
    const next = { season, updatedAt: Date.now() };
    await redis.set(KEY_SETTINGS, next);
    return Response.json({ ok: true, settings: next });
  } catch (err) {
    console.error("PUT /api/settings error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
