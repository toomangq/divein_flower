import { put } from "@vercel/blob";
import { getBlobToken, getRedis, isAuthorizedRequest, normalizeImageMime } from "../lib/vercel-store.mjs";

export async function POST(request) {
  try {
    if (!getRedis()) {
      return Response.json({ error: "데이터베이스가 연결되지 않았습니다." }, { status: 503 });
    }
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ error: "관리자 인증이 만료되었습니다. 다시 로그인해 주세요." }, { status: 401 });
    }
    const { dataUrl, filename } = await request.json();
    const match = /^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i.exec(dataUrl || "");
    if (!match) {
      return Response.json({ error: "지원하지 않는 이미지 형식입니다. (JPG/PNG/WebP만 가능)" }, { status: 400 });
    }

    const blobToken = getBlobToken();
    if (!blobToken) {
      return Response.json({ ok: true, url: dataUrl, storage: "inline" });
    }

    const contentType = normalizeImageMime(match[1]);
    const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const safeBase =
      String(filename || "plant")
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 28) || "plant";
    const blobPath = `plants/${Date.now()}_${safeBase}.${ext}`;
    const buffer = Buffer.from(match[3], "base64");

    const blob = await put(blobPath, buffer, {
      access: "public",
      contentType,
      token: blobToken
    });

    return Response.json({ ok: true, url: blob.url, storage: "blob" });
  } catch (err) {
    console.error("POST /api/upload error:", err);
    return Response.json({ error: err.message || "이미지 업로드 중 서버 오류가 발생했습니다." }, { status: 500 });
  }
}
