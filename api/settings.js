import { getRedis, isAuthorizedRequest, KEY_SETTINGS } from "../lib/vercel-store.mjs";

function sanitizeCurations(list) {
  if (!Array.isArray(list)) return undefined;
  return list
    .filter((c) => c && typeof c === "object")
    .slice(0, 20)
    .map((c) => ({
      id: String(c.id || Date.now()).slice(0, 64),
      eyebrow: String(c.eyebrow || "").trim().slice(0, 80),
      title: String(c.title || "").trim().slice(0, 120),
      desc: String(c.desc || "").trim().slice(0, 600),
      ctaText: String(c.ctaText || "큐레이션 식물 보러가기 →").trim().slice(0, 80),
      plantIds: Array.isArray(c.plantIds)
        ? c.plantIds.map((id) => String(id).trim()).filter(Boolean).slice(0, 40)
        : []
    }));
}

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
    return Response.json(settings && typeof settings === "object" ? settings : { season: "auto" }, { headers });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return Response.json({ error: "설정 조회 중 오류가 발생했습니다." }, { status: 503 });
  }
}

export async function PUT(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ error: "관리자 인증이 만료되었습니다. 다시 로그인해 주세요." }, { status: 401 });
    }
    const redis = getRedis();
    if (!redis) {
      return Response.json(
        { error: "Vercel Storage에서 Upstash Redis를 먼저 연결해 주세요." },
        { status: 503 }
      );
    }
    const body = await request.json();
    const existing = (await redis.get(KEY_SETTINGS)) || { season: "auto" };
    const allowed = ["auto", "spring", "summer", "autumn", "winter"];
    const next = {
      ...existing,
      updatedAt: Date.now()
    };
    if (body.season !== undefined) {
      next.season = allowed.includes(body.season) ? body.season : "auto";
    }
    if (body.activeCurationId !== undefined) {
      next.activeCurationId = body.activeCurationId === null ? "" : String(body.activeCurationId).slice(0, 64);
    }
    const cleanCurations = sanitizeCurations(body.curations);
    if (cleanCurations !== undefined) {
      next.curations = cleanCurations;
    }
    await redis.set(KEY_SETTINGS, next);
    return Response.json({ ok: true, settings: next });
  } catch (err) {
    console.error("PUT /api/settings error:", err);
    return Response.json({ error: err.message || "설정 저장 중 서버 오류가 발생했습니다." }, { status: 500 });
  }
}
