import { put } from "@vercel/blob";
import { getBlobToken, getRedis, isAuthorizedRequest, KEY_PLANTS } from "../lib/vercel-store.mjs";

function compactPlant(p) {
  if (!p || typeof p !== "object") return p;
  const copy = { ...p };
  // Avoid duplicating large inline base64 strings in both `image` and `images[0]`
  if (
    Array.isArray(copy.images) &&
    copy.images.length > 0 &&
    typeof copy.image === "string" &&
    copy.image.startsWith("data:image/") &&
    copy.images[0] === copy.image
  ) {
    copy.image = "";
  }
  return copy;
}

async function offloadInlineImagesIfBlobReady(plant) {
  const blobToken = getBlobToken();
  if (!blobToken || !plant || typeof plant !== "object") {
    return compactPlant(plant);
  }
  const imgs = Array.isArray(plant.images) && plant.images.length > 0
    ? plant.images.slice()
    : (plant.image ? [plant.image] : []);

  let changed = false;
  for (let i = 0; i < imgs.length; i++) {
    const src = imgs[i];
    const match = /^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i.exec(src || "");
    if (!match) continue;
    try {
      const contentType = match[1];
      const ext = match[2].toLowerCase() === "jpeg" ? "jpg" : match[2].toLowerCase();
      const blobPath = `plants/${Date.now()}_${i}.${ext}`;
      const blob = await put(blobPath, Buffer.from(match[3], "base64"), {
        access: "public",
        contentType,
        token: blobToken
      });
      imgs[i] = blob.url;
      changed = true;
    } catch (err) {
      console.error("Blob offload failed:", err);
    }
  }
  if (!changed) return compactPlant(plant);
  return compactPlant({ ...plant, image: imgs[0] || "", images: imgs });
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
      return Response.json([], { headers });
    }
    const plants = await redis.get(KEY_PLANTS);
    return Response.json(Array.isArray(plants) ? plants : [], { headers });
  } catch (err) {
    console.error("GET /api/plants error:", err);
    return Response.json([], { status: 200 });
  }
}

export async function POST(request) {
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
    const incoming = await request.json();
    if (!incoming || typeof incoming !== "object" || !incoming.title) {
      return Response.json({ error: "올바른 식물 데이터가 아닙니다." }, { status: 400 });
    }

    const entry = await offloadInlineImagesIfBlobReady({
      ...incoming,
      id: String(incoming.id || Date.now()),
      createdAt: incoming.createdAt || Date.now()
    });

    const current = await redis.get(KEY_PLANTS);
    const list = Array.isArray(current) ? current.map(compactPlant) : [];
    const existingIdx = list.findIndex((p) => String(p.id) === String(entry.id));
    if (existingIdx >= 0) {
      list[existingIdx] = { ...list[existingIdx], ...entry };
    } else {
      list.unshift(entry);
    }

    await redis.set(KEY_PLANTS, list);
    return Response.json({ ok: true, plant: entry, count: list.length });
  } catch (err) {
    console.error("POST /api/plants error:", err);
    return Response.json({ error: err.message || "서버 저장 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function PATCH(request) {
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
    const { id, updates } = await request.json();
    if (!id || !updates || typeof updates !== "object") {
      return Response.json({ error: "수정할 식물 정보가 올바르지 않습니다." }, { status: 400 });
    }

    const current = await redis.get(KEY_PLANTS);
    const list = Array.isArray(current) ? current.map(compactPlant) : [];
    const idx = list.findIndex((p) => String(p.id) === String(id));
    if (idx === -1) {
      return Response.json({ error: "해당 식물을 찾을 수 없습니다." }, { status: 404 });
    }

    const updated = await offloadInlineImagesIfBlobReady({ ...list[idx], ...updates, id: list[idx].id });
    list[idx] = updated;
    await redis.set(KEY_PLANTS, list);
    return Response.json({ ok: true, plant: updated, count: list.length });
  } catch (err) {
    console.error("PATCH /api/plants error:", err);
    return Response.json({ error: err.message || "수정 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function DELETE(request) {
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
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return Response.json({ error: "삭제할 식물 ID가 필요합니다." }, { status: 400 });
    }

    const current = await redis.get(KEY_PLANTS);
    const list = Array.isArray(current) ? current.map(compactPlant) : [];
    const next = list.filter((p) => String(p.id) !== String(id));
    await redis.set(KEY_PLANTS, next);
    return Response.json({ ok: true, count: next.length });
  } catch (err) {
    console.error("DELETE /api/plants error:", err);
    return Response.json({ error: err.message || "삭제 중 오류가 발생했습니다." }, { status: 500 });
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
    if (!Array.isArray(body)) {
      return Response.json({ error: "올바른 배열 형식이 아닙니다." }, { status: 400 });
    }
    const compacted = body.map(compactPlant);
    await redis.set(KEY_PLANTS, compacted);
    return Response.json({ ok: true, count: compacted.length });
  } catch (err) {
    console.error("PUT /api/plants error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
