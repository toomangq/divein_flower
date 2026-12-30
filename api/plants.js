import { put } from "@vercel/blob";
import {
  deleteBlobUrls,
  getBlobToken,
  getRedis,
  isAuthorizedRequest,
  KEY_PLANTS,
  KEY_SETTINGS,
  normalizeImageMime
} from "../lib/vercel-store.mjs";

// Blob URLs statically referenced by index.html (never auto-delete these when plants are edited/removed)
const PROTECTED_BLOB_URLS = new Set([
  "https://wxyunv7ztfcs6rfc.public.blob.vercel-storage.com/plants/6395636_1798608550122_0.jpg"
]);

function filterDeletableBlobs(candidateUrls, remainingPlants) {
  const stillReferenced = new Set(PROTECTED_BLOB_URLS);
  for (const p of remainingPlants || []) {
    for (const u of extractPlantImages(p)) stillReferenced.add(u);
  }
  return candidateUrls.filter((u) => !stillReferenced.has(u));
}

function compactPlant(p) {
  if (!p || typeof p !== "object") return p;
  const copy = { ...p };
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

function extractPlantImages(p) {
  if (!p || typeof p !== "object") return [];
  const list = [];
  if (Array.isArray(p.images)) {
    p.images.forEach((u) => { if (typeof u === "string" && u) list.push(u); });
  }
  if (typeof p.image === "string" && p.image && !list.includes(p.image)) {
    list.push(p.image);
  }
  return list;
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
    const contentType = normalizeImageMime(match[1]);
    const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const blobPath = `plants/${Date.now()}_${i}.${ext}`;
    const blob = await put(blobPath, Buffer.from(match[3], "base64"), {
      access: "public",
      contentType,
      token: blobToken
    });
    imgs[i] = blob.url;
    changed = true;
  }
  if (!changed) return compactPlant(plant);
  return compactPlant({ ...plant, image: imgs[0] || "", images: imgs });
}

async function pruneDeletedPlantFromCurations(redis, deletedId) {
  try {
    const settings = await redis.get(KEY_SETTINGS);
    if (!settings || !Array.isArray(settings.curations)) return;
    let changed = false;
    const nextCurations = settings.curations.map((c) => {
      if (!c || !Array.isArray(c.plantIds)) return c;
      const filtered = c.plantIds.filter((pid) => String(pid) !== String(deletedId));
      if (filtered.length !== c.plantIds.length) changed = true;
      return { ...c, plantIds: filtered };
    });
    if (changed) {
      await redis.set(KEY_SETTINGS, { ...settings, curations: nextCurations, updatedAt: Date.now() });
    }
  } catch (err) {
    console.error("Failed to prune deleted plant from curations:", err);
  }
}

export async function GET(request) {
  try {
    const headers = { "Cache-Control": "no-store" };
    const redis = getRedis();
    if (!redis) {
      return Response.json([], { headers });
    }
    const plants = await redis.get(KEY_PLANTS);
    return Response.json(Array.isArray(plants) ? plants : [], { headers });
  } catch (err) {
    console.error("GET /api/plants error:", err);
    return Response.json({ error: "데이터베이스 조회 중 오류가 발생했습니다." }, { status: 503 });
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
    if (!incoming || typeof incoming !== "object" || !String(incoming.title || "").trim()) {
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
      list[existingIdx] = { ...list[existingIdx], ...entry, createdAt: list[existingIdx].createdAt || entry.createdAt };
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

    // Offload any new inline images BEFORE reading Redis to minimize read-modify-write window
    const preparedUpdates = await offloadInlineImagesIfBlobReady(updates);

    const current = await redis.get(KEY_PLANTS);
    const list = Array.isArray(current) ? current.map(compactPlant) : [];
    const idx = list.findIndex((p) => String(p.id) === String(id));
    if (idx === -1) {
      return Response.json({ error: "해당 식물을 찾을 수 없습니다." }, { status: 404 });
    }

    const oldImages = extractPlantImages(list[idx]);
    const updated = compactPlant({ ...list[idx], ...preparedUpdates, id: list[idx].id });
    const newImages = new Set(extractPlantImages(updated));
    const removedBlobs = oldImages.filter((u) => !newImages.has(u));

    list[idx] = updated;
    await redis.set(KEY_PLANTS, list);

    const safeToDelete = filterDeletableBlobs(removedBlobs, list);
    if (safeToDelete.length > 0) {
      await deleteBlobUrls(safeToDelete);
    }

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
    const target = list.find((p) => String(p.id) === String(id));
    const next = list.filter((p) => String(p.id) !== String(id));
    await redis.set(KEY_PLANTS, next);

    if (target) {
      const safeToDelete = filterDeletableBlobs(extractPlantImages(target), next);
      await Promise.all([
        deleteBlobUrls(safeToDelete),
        pruneDeletedPlantFromCurations(redis, id)
      ]);
    }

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
    const compacted = body.filter((p) => p && typeof p === "object").map(compactPlant);
    await redis.set(KEY_PLANTS, compacted);
    return Response.json({ ok: true, count: compacted.length });
  } catch (err) {
    console.error("PUT /api/plants error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
