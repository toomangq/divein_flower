import { put } from "@vercel/blob";
import { getBlobToken, isAuthorizedRequest } from "../lib/vercel-store.mjs";

export async function POST(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ error: "관리자 인증이 필요합니다." }, { status: 401 });
    }
    const { dataUrl, filename } = await request.json();
    const match = /^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i.exec(dataUrl || "");
    if (!match) {
      return Response.json({ error: "올바른 이미지 형식이 아닙니다." }, { status: 400 });
    }

    // If Vercel Blob is connected, store in Blob CDN; otherwise fallback gracefully to compressed dataUrl
    const blobToken = getBlobToken();
    if (!blobToken) {
      return Response.json({ ok: true, url: dataUrl, storage: "inline" });
    }

    const contentType = match[1];
    const ext = match[2].toLowerCase() === "jpeg" ? "jpg" : match[2].toLowerCase();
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
    return Response.json({ error: err.message }, { status: 500 });
  }
}
