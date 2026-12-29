import { getRedis, isAuthorizedRequest, KEY_PLANTS } from "../lib/vercel-store.mjs";

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const isFresh = url.searchParams.has("fresh");
    const headers = isFresh
      ? { "Cache-Control": "no-store" }
      : { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=120" };
    const redis = getRedis();
    if (!redis) {
      return Response.json([], { headers });
    }
    const plants = await redis.get(KEY_PLANTS);
    return Response.json(Array.isArray(plants) ? plants : [], { headers });
  } catch (err) {
    console.error("GET /api/plants error:", err);
    return Response.json([], { status: 200 });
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
    if (!Array.isArray(body)) {
      return Response.json({ error: "올바른 배열 형식이 아닙니다." }, { status: 400 });
    }
    await redis.set(KEY_PLANTS, body);
    return Response.json({ ok: true, count: body.length });
  } catch (err) {
    console.error("PUT /api/plants error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
