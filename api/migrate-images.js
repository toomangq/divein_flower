import { put } from "@vercel/blob";
import { getBlobToken, getRedis, isAuthorizedRequest, KEY_PLANTS, normalizeImageMime } from "../lib/vercel-store.mjs";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB safety cap

function isExternalUrl(u) {
  return typeof u === "string" && /^https?:\/\//i.test(u) && !u.includes("blob.vercel-storage.com");
}

function isInlineUrl(u) {
  return typeof u === "string" && u.startsWith("data:image/");
}

function extFromMime(mime) {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  return "jpg";
}

export async function POST(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ error: "관리자 인증이 필요합니다." }, { status: 401 });
    }
    const redis = getRedis();
    if (!redis) {
      return Response.json({ error: "Upstash Redis가 연결되지 않았습니다." }, { status: 503 });
    }
    const blobToken = getBlobToken();
    if (!blobToken) {
      return Response.json({ error: "Vercel Blob 저장소가 연결되지 않았습니다." }, { status: 503 });
    }

    let body = {};
    try {
      body = await request.json();
    } catch (_) {}
    const includeExternal = body.includeExternal !== false;
    const batchSize = Math.min(Math.max(Number(body.batchSize) || 10, 1), 20);

    const current = await redis.get(KEY_PLANTS);
    if (!Array.isArray(current) || current.length === 0) {
      return Response.json({
        ok: true,
        migratedImages: 0,
        migratedPlants: 0,
        remainingPlants: 0,
        droppedBroken: [],
        failed: [],
        plants: []
      });
    }

    function needsMigration(p) {
      if (!p || typeof p !== "object") return false;
      const imgs = Array.isArray(p.images) && p.images.length > 0 ? p.images : (p.image ? [p.image] : []);
      const checkFn = includeExternal ? (u) => isInlineUrl(u) || isExternalUrl(u) : isInlineUrl;
      return imgs.some(checkFn) || checkFn(p.image);
    }

    const targets = [];
    for (let i = 0; i < current.length; i++) {
      if (needsMigration(current[i])) targets.push(i);
    }

    if (targets.length === 0) {
      return Response.json({
        ok: true,
        migratedImages: 0,
        migratedPlants: 0,
        remainingPlants: 0,
        droppedBroken: [],
        failed: [],
        plants: current
      });
    }

    const batchIndices = targets.slice(0, batchSize);
    const updated = current.slice();
    let migratedImages = 0;
    let migratedPlants = 0;
    const droppedBroken = [];
    const failed = [];

    async function migrateOneImage(rawSrc, plant, idx) {
      if (isInlineUrl(rawSrc)) {
        try {
          const match = /^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i.exec(rawSrc);
          if (!match) return { url: rawSrc };
          const contentType = normalizeImageMime(match[1]);
          const ext = extFromMime(contentType);
          const safeId = String(plant.id || "plant").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "plant";
          const blobPath = `plants/${safeId}_${Date.now()}_${idx}.${ext}`;
          const blob = await put(blobPath, Buffer.from(match[3], "base64"), {
            access: "public",
            contentType,
            token: blobToken
          });
          migratedImages++;
          return { url: blob.url };
        } catch (err) {
          failed.push({ id: plant.id, title: plant.title, idx, error: err.message });
          return { url: rawSrc };
        }
      }

      if (includeExternal && isExternalUrl(rawSrc)) {
        const normalized = rawSrc.trim().replace("/diveinflower/600/", "/diveinflower/");
        try {
          const res = await fetch(normalized, {
            headers: { "User-Agent": "DiveInFlowerBot/1.0" },
            signal: AbortSignal.timeout(12000)
          });
          if (!res.ok) {
            if (res.status === 400 || res.status === 404 || res.status === 410) {
              return { broken: true, status: res.status, url: rawSrc };
            }
            failed.push({ id: plant.id, title: plant.title, idx, status: res.status });
            return { url: rawSrc };
          }
          const rawCt = (res.headers.get("content-type") || "").toLowerCase();
          if (!rawCt.startsWith("image/")) {
            return { broken: true, status: "not_image", url: rawSrc };
          }
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length < 200 || buf.length > MAX_IMAGE_BYTES) {
            return { broken: true, status: buf.length < 200 ? "empty" : "too_large", url: rawSrc };
          }
          const contentType = normalizeImageMime(rawCt);
          const ext = extFromMime(contentType);
          const safeId = String(plant.id || "plant").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "plant";
          const blobPath = `plants/${safeId}_${Date.now()}_${idx}.${ext}`;
          const blob = await put(blobPath, buf, {
            access: "public",
            contentType,
            token: blobToken
          });
          migratedImages++;
          return { url: blob.url };
        } catch (err) {
          failed.push({ id: plant.id, title: plant.title, idx, error: err.message });
          return { url: rawSrc };
        }
      }

      return { url: rawSrc };
    }

    await Promise.all(
      batchIndices.map(async (listIdx) => {
        const p = current[listIdx];
        const rawImgs = Array.isArray(p.images) && p.images.length > 0
          ? p.images.slice()
          : (p.image ? [p.image] : []);

        const results = await Promise.all(
          rawImgs.map((src, idx) => migrateOneImage(src, p, idx))
        );

        const validUrls = results.filter((r) => !r.broken && r.url).map((r) => r.url);
        const brokenItems = results.filter((r) => r.broken);

        if (brokenItems.length > 0 && validUrls.length > 0) {
          brokenItems.forEach((b) =>
            droppedBroken.push({ id: p.id, title: p.title, status: b.status })
          );
        }

        const finalImgs = validUrls.length > 0 ? validUrls : rawImgs;
        migratedPlants++;
        updated[listIdx] = {
          ...p,
          image: finalImgs[0] || "",
          images: finalImgs
        };
      })
    );

    if (migratedImages > 0 || droppedBroken.length > 0) {
      await redis.set(KEY_PLANTS, updated);
    }

    const remainingPlants = updated.filter(needsMigration).length;

    return Response.json({
      ok: true,
      migratedImages,
      migratedPlants,
      remainingPlants,
      droppedBroken,
      failed,
      plants: updated
    });
  } catch (err) {
    console.error("POST /api/migrate-images error:", err);
    return Response.json({ error: err.message || "이미지 이전 중 오류가 발생했습니다." }, { status: 500 });
  }
}
