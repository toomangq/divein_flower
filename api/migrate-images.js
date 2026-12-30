import { put } from "@vercel/blob";
import { getBlobToken, getRedis, isAuthorizedRequest, KEY_PLANTS } from "../lib/vercel-store.mjs";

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

    const current = await redis.get(KEY_PLANTS);
    if (!Array.isArray(current) || current.length === 0) {
      return Response.json({ ok: true, migratedImages: 0, migratedPlants: 0, plants: [] });
    }

    let migratedImages = 0;
    let migratedPlants = 0;

    async function uploadDataUrl(src, plantId, idx) {
      const match = /^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i.exec(src || "");
      if (!match) return src;
      const contentType = match[1];
      const ext = match[2].toLowerCase() === "jpeg" ? "jpg" : match[2].toLowerCase();
      const safeId = String(plantId || "plant").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "plant";
      const blobPath = `plants/${safeId}_${Date.now()}_${idx}.${ext}`;
      const blob = await put(blobPath, Buffer.from(match[3], "base64"), {
        access: "public",
        contentType,
        token: blobToken
      });
      migratedImages++;
      return blob.url;
    }

    const updated = [];
    for (const p of current) {
      if (!p || typeof p !== "object") {
        updated.push(p);
        continue;
      }

      const rawImgs = Array.isArray(p.images) && p.images.length > 0
        ? p.images.slice()
        : (p.image ? [p.image] : []);

      const hasInline =
        rawImgs.some((s) => typeof s === "string" && s.startsWith("data:image/")) ||
        (typeof p.image === "string" && p.image.startsWith("data:image/"));

      if (!hasInline) {
        updated.push(p);
        continue;
      }

      const nextImgs = await Promise.all(
        rawImgs.map((src, idx) => uploadDataUrl(src, p.id, idx))
      );
      migratedPlants++;
      updated.push({
        ...p,
        image: nextImgs[0] || "",
        images: nextImgs
      });
    }

    if (migratedImages > 0) {
      await redis.set(KEY_PLANTS, updated);
    }

    return Response.json({
      ok: true,
      migratedImages,
      migratedPlants,
      plants: updated
    });
  } catch (err) {
    console.error("POST /api/migrate-images error:", err);
    return Response.json({ error: err.message || "이미지 이전 중 오류가 발생했습니다." }, { status: 500 });
  }
}
